"""Fetch one public job posting without browser credentials or proxy configuration."""
import codecs
import http.client
import ipaddress
import queue
import re
import socket
import ssl
import threading
import time
import zlib
from contextlib import contextmanager
from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import parse_qs, quote, urlencode, urljoin, urlsplit, urlunsplit
class PostingFetchError(Exception):
    def __init__(self, message: str, status: int = 422):
        super().__init__(message)
        self.message = message
        self.status = status
_MAX_URL = 4096
_MAX_HTML = 2 * 1024 * 1024
_MAX_ROBOTS = 512 * 1024
_MAX_REDIRECTS = 3
_TOTAL_TIMEOUT = 12.0
_IO_TIMEOUT = 3.0
_DNS_TIMEOUT = 2.0
_DNS_SLOTS = threading.BoundedSemaphore(8)
_AGENT = 'RoleoryPostingPreview'
_PORTS = {'http': 80, 'https': 443}
_REDIRECTS = {301, 302, 303, 307, 308}
_HTML_TYPES = {'text/html', 'application/xhtml+xml', 'text/plain'}
_LOCAL_SUFFIXES = ('localhost', 'local', 'localdomain', 'internal', 'lan', 'home', 'home.arpa',
                   'intranet', 'corp', 'invalid', 'test', 'example', 'onion', 'alt')
_LABEL = re.compile(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?')
_PERCENT = re.compile(r'%([0-9a-fA-F]{2})')
_BAD_PERCENT = re.compile(r'%(?![0-9a-fA-F]{2})')
_UNRESERVED = frozenset(b'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~')
_AUTH_QUERY_KEYS = {'token', 'access_token', 'auth_token', 'id_token', 'refresh_token', 'oauth_token',
                    'authorization', 'api_key', 'apikey', 'session_id', 'sessionid', 'jwt',
                    'x-amz-credential', 'x-amz-signature', 'x-goog-signature'}
_V4_SPECIAL = tuple(map(ipaddress.ip_network, ('192.0.0.0/24', '192.88.99.0/24')))
_V6_GLOBAL = ipaddress.ip_network('2000::/3')
_V6_SPECIAL = tuple(map(ipaddress.ip_network, ('2001::/23', '2002::/16', '3fff::/20')))
_INVALID_LINK = '올바른 공개 HTTP 또는 HTTPS 공고 링크를 입력해 주세요.'
_NOT_PUBLIC = '공개 인터넷 주소의 공고만 불러올 수 있어요.'
_BLOCKED = '공고 사이트의 접근 제한으로 불러올 수 없어요. 정보를 직접 입력해 주세요.'
_UNAVAILABLE = '공고 사이트의 응답을 확인할 수 없어요. 링크를 확인하거나 직접 입력해 주세요.'
_TIMEOUT = '공고 사이트의 응답 시간이 길어 불러오지 못했어요.'
_TOO_LARGE = '공고 원문이 너무 커서 불러올 수 없어요.'
@dataclass(frozen=True)
class _Target:
    scheme: str
    host: str
    authority: str
    path: str
    query: str
    ip: ipaddress.IPv4Address | ipaddress.IPv6Address | None
    @property
    def port(self) -> int:
        return _PORTS[self.scheme]
    @property
    def origin(self) -> str:
        return f'{self.scheme}://{self.authority}'
    @property
    def url(self) -> str:
        return urlunsplit((self.scheme, self.authority, self.path, self.query, ''))
    @property
    def request_target(self) -> str:
        return self.path + ('?' + self.query if self.query else '')
def _safe_url_chars(value: str) -> bool:
    return (0 < len(value) <= _MAX_URL and '\\' not in value and
            not any(c.isspace() or ord(c) < 32 or 127 <= ord(c) <= 159 for c in value))
def _normalize_octets(value: str) -> str:
    quoted = quote(value, safe="/%?:@!$&'()*+,;=[]-._~")
    return _PERCENT.sub(lambda m: chr(int(m[1], 16)) if int(m[1], 16) in _UNRESERVED
                        else '%' + m[1].upper(), quoted)
def _parse_target(url: str) -> _Target:
    if not isinstance(url, str) or len(url) > _MAX_URL or not _safe_url_chars(url.strip(' ')):
        raise PostingFetchError(_INVALID_LINK)
    try:
        parts = urlsplit(url.strip(' '))
        authority = parts.netloc
        if (parts.scheme not in _PORTS or not parts.hostname or '@' in authority or
                '%' in authority or not re.fullmatch(r'(?:\[[^\[\]]+\]|[^:\[\]]+)(?::[0-9]+)?', authority) or
                parts.port not in (None, _PORTS[parts.scheme])):
            raise ValueError
        host = parts.hostname
        ip = None
        if authority.startswith('['):
            ip = ipaddress.IPv6Address(host)
            host = str(ip)
            authority = f'[{host}]'
        else:
            host = host.encode('idna').decode('ascii').lower()
            host = host.removesuffix('.')
            if len(host) > 253 or not all(_LABEL.fullmatch(label) for label in host.split('.')):
                raise ValueError
            try:
                ip = ipaddress.IPv4Address(host)
            except ValueError:
                # Refuse ambiguous numeric forms rather than passing them to the OS resolver.
                try:
                    socket.inet_aton(host)
                except OSError:
                    pass
                else:
                    raise ValueError from None
                if '.' not in host or any(host == suffix or host.endswith('.' + suffix) for suffix in _LOCAL_SUFFIXES):
                    raise PostingFetchError(_NOT_PUBLIC)
            authority = host
        if _BAD_PERCENT.search(parts.path) or _BAD_PERCENT.search(parts.query):
            raise ValueError
        path = quote(parts.path or '/', safe="/%:@!$&'()*+,;=-._~")
        query = quote(parts.query, safe="/%?:@!$&'()*+,;=[]-._~")
        if any(_normalize_octets(pair.partition('=')[0]).lower() in _AUTH_QUERY_KEYS
               for pair in re.split('[&;]', query)):
            raise PostingFetchError(_BLOCKED, 403)
        # Avoid ambiguous path forms whose server interpretation may differ from robots rules.
        if ('//' in path or re.search(r'%(?:2f|5c)', path, re.IGNORECASE) or
                any(part in {'.', '..'} for part in _normalize_octets(path).split('/'))):
            raise ValueError
    except (ValueError, UnicodeError):
        raise PostingFetchError(_INVALID_LINK) from None
    target = _Target(parts.scheme, host, authority, path, query, ip)
    if len(target.url) > _MAX_URL:
        raise PostingFetchError(_INVALID_LINK)
    return target

def _canonical_posting_url(url: str) -> str:
    """Turn JobKorea's mobile app handoff link into its public posting URL."""
    try:
        parts = urlsplit(url.strip(' '))
        if (parts.scheme.lower() != 'https' or (parts.hostname or '').lower() != 'm.jobkorea.co.kr' or
                parts.path.lower() != '/info/app_down.asp'):
            return url
        query = parse_qs(parts.query, keep_blank_values=True, strict_parsing=False)
        numbers = query.get('Gno', []) + query.get('gno', [])
        if len(numbers) != 1 or not re.fullmatch(r'\d{1,16}', numbers[0]):
            return url
        target = f'https://www.jobkorea.co.kr/Recruit/GI_Read/{numbers[0]}'
        positions = query.get('positionId', []) + query.get('PositionId', [])
        if len(positions) == 1 and re.fullmatch(r'[A-Za-z0-9_-]{1,80}', positions[0]):
            target += '?' + urlencode({'positionId': positions[0]})
        return target
    except (ValueError, UnicodeError):
        return url
def _public(ip: ipaddress.IPv4Address | ipaddress.IPv6Address) -> bool:
    if not ip.is_global or ip.is_multicast or ip.is_reserved or ip.is_loopback or ip.is_link_local:
        return False
    if ip.version == 4:
        return not any(ip in net for net in _V4_SPECIAL)
    return ip in _V6_GLOBAL and not any(ip in net for net in _V6_SPECIAL)
def _remaining(deadline: float) -> float:
    seconds = deadline - time.monotonic()
    if seconds <= 0:
        raise PostingFetchError(_TIMEOUT, 504)
    return seconds
def _dns_records(host: str, port: int, deadline: float) -> list:
    # The OS resolver has no per-call timeout. Bound the wait and the number of
    # outstanding resolver calls, including those still running after timeout.
    _remaining(deadline)
    if not _DNS_SLOTS.acquire(blocking=False):
        raise PostingFetchError('지금은 공고 사이트를 확인하는 요청이 많아요. 잠시 뒤 다시 시도해 주세요.', 503)
    result = queue.Queue(maxsize=1)
    def lookup():
        try:
            result.put(socket.getaddrinfo(host + '.', port, type=socket.SOCK_STREAM, proto=socket.IPPROTO_TCP))
        except OSError as error:
            result.put(error)
        finally:
            _DNS_SLOTS.release()
    worker = threading.Thread(target=lookup, daemon=True)
    try:
        worker.start()
    except RuntimeError:
        _DNS_SLOTS.release()
        raise PostingFetchError(_UNAVAILABLE, 503) from None
    try:
        records = result.get(timeout=min(_DNS_TIMEOUT, _remaining(deadline)))
    except queue.Empty:
        raise PostingFetchError(_TIMEOUT, 504) from None
    if isinstance(records, OSError):
        raise PostingFetchError(_UNAVAILABLE, 502) from None
    return records
def _endpoints(target: _Target, deadline: float) -> list[tuple[int, tuple]]:
    if target.ip is not None:
        if not _public(target.ip):
            raise PostingFetchError(_NOT_PUBLIC)
        if target.ip.version == 4:
            return [(socket.AF_INET, (str(target.ip), target.port))]
        return [(socket.AF_INET6, (str(target.ip), target.port, 0, 0))]
    endpoints = []
    for family, _, _, _, address in _dns_records(target.host, target.port, deadline):
        try:
            ip = ipaddress.ip_address(address[0])
        except ValueError:
            raise PostingFetchError(_NOT_PUBLIC) from None
        if not _public(ip) or '%' in address[0]:
            raise PostingFetchError(_NOT_PUBLIC)
        if family == socket.AF_INET and ip.version == 4:
            endpoint = (family, (str(ip), target.port))
        elif family == socket.AF_INET6 and ip.version == 6 and address[3] == 0:
            endpoint = (family, (str(ip), target.port, 0, 0))
        else:
            raise PostingFetchError(_NOT_PUBLIC)
        if endpoint not in endpoints:
            endpoints.append(endpoint)
    if not endpoints:
        raise PostingFetchError(_UNAVAILABLE, 502)
    return endpoints
@lru_cache(maxsize=1)
def _tls_context() -> ssl.SSLContext:
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.load_default_certs()
    return context
def _connect(target: _Target, deadline: float) -> socket.socket:
    endpoints = _endpoints(target, deadline)
    # Only try addresses from this validated DNS answer. Connect accepts the numeric
    # sockaddr directly; the hostname is used exclusively for TLS and HTTP Host.
    last_timeout = False
    for family, address in endpoints[:4]:
        _remaining(deadline)
        conn = socket.socket(family, socket.SOCK_STREAM, socket.IPPROTO_TCP)
        try:
            conn.settimeout(min(_IO_TIMEOUT, _remaining(deadline)))
            conn.connect(address)
            if target.scheme == 'https':
                conn.settimeout(min(_IO_TIMEOUT, _remaining(deadline)))
                conn = _tls_context().wrap_socket(conn, server_hostname=target.host)
            return conn
        except BaseException as error:
            conn.close()
            if isinstance(error, ssl.SSLCertVerificationError):
                raise PostingFetchError('공고 사이트의 보안 인증서를 확인할 수 없어요.', 502) from None
            if not isinstance(error, OSError):
                raise
            last_timeout = isinstance(error, TimeoutError)
    _remaining(deadline)
    raise PostingFetchError(_TIMEOUT if last_timeout else _UNAVAILABLE, 504 if last_timeout else 502)
def _interrupt(sock: socket.socket) -> None:
    try:
        sock.shutdown(socket.SHUT_RDWR)
    except OSError:
        pass
@contextmanager
def _request(target: _Target, deadline: float, *, robots: bool = False):
    sock = None
    conn = None
    response = None
    timer = None
    try:
        sock = _connect(target, deadline)
        # Also enforce a total deadline when an upstream sends headers or body
        # slowly enough to avoid the socket's idle timeout.
        timeout = _remaining(deadline)
        timer = threading.Timer(timeout, _interrupt, args=(sock,))
        timer.daemon = True
        timer.start()
        sock.settimeout(min(_IO_TIMEOUT, timeout))
        conn = http.client.HTTPConnection(target.host, target.port)
        conn.auto_open = 0
        conn.sock = sock
        conn.request('GET', target.request_target, headers={
            'Host': target.authority,
            'User-Agent': _AGENT + '/1.0',
            'Accept': 'text/plain' if robots else 'text/html, application/xhtml+xml, text/plain;q=0.5',
            'Accept-Encoding': 'gzip, deflate',
            'Connection': 'close',
        })
        response = conn.getresponse()
        _remaining(deadline)
        yield response
        _remaining(deadline)
    except TimeoutError:
        raise PostingFetchError(_TIMEOUT, 504) from None
    except (OSError, http.client.HTTPException):
        _remaining(deadline)
        raise PostingFetchError(_UNAVAILABLE, 502) from None
    finally:
        if timer is not None:
            timer.cancel()
        if response is not None:
            response.close()
        if conn is not None:
            conn.close()
        if sock is not None:
            sock.close()
def _redirect(target: _Target, response: http.client.HTTPResponse, count: int) -> _Target:
    locations = response.headers.get_all('Location', [])
    if count >= _MAX_REDIRECTS or len(locations) != 1 or not _safe_url_chars(locations[0].strip(' ')):
        raise PostingFetchError('공고 링크의 이동 경로를 확인할 수 없어요.', 422)
    location = locations[0].strip(' ')
    try:
        # urljoin treats certain malformed absolute URLs as relative. Validate
        # absolute and scheme-relative Locations before joining.
        reference = urlsplit(location)
        if reference.scheme:
            next_target = _parse_target(location)
        elif location.startswith('//'):
            next_target = _parse_target(target.scheme + ':' + location)
        else:
            next_target = _parse_target(urljoin(target.url, location))
    except ValueError:
        raise PostingFetchError(_INVALID_LINK) from None
    if target.scheme == 'https' and next_target.scheme != 'https':
        raise PostingFetchError('보안 연결이 유지되는 공고 링크만 불러올 수 있어요.')
    return next_target
def _status_error(status: int) -> PostingFetchError:
    if status in (401, 403, 407, 451):
        return PostingFetchError(_BLOCKED, 403)
    if status == 429:
        return PostingFetchError('공고 사이트가 요청을 제한하고 있어요. 잠시 뒤 다시 시도해 주세요.', 429)
    if status in (404, 410):
        return PostingFetchError('공고 페이지를 찾을 수 없어요. 링크를 확인해 주세요.', 404)
    return PostingFetchError(_UNAVAILABLE, 502)
def _content_type(response: http.client.HTTPResponse) -> tuple[str, str | None]:
    values = response.headers.get_all('Content-Type', [])
    if len(values) > 1:
        raise PostingFetchError(_UNAVAILABLE, 502)
    header = values[0] if values else ''
    return header.partition(';')[0].strip().lower(), response.headers.get_content_charset()
def _read_body(response: http.client.HTTPResponse, limit: int, deadline: float) -> bytes:
    headers = response.headers
    lengths = headers.get_all('Content-Length', [])
    transfers = headers.get_all('Transfer-Encoding', [])
    encodings = headers.get_all('Content-Encoding', [])
    if (len(lengths) > 1 or len(encodings) > 1 or
            (transfers and (len(transfers) > 1 or transfers[0].strip().lower() != 'chunked' or lengths))):
        raise PostingFetchError(_UNAVAILABLE, 502)
    if lengths:
        length = lengths[0].strip()
        if not re.fullmatch(r'[0-9]+', length):
            raise PostingFetchError(_UNAVAILABLE, 502)
        significant = length.lstrip('0') or '0'
        if len(significant) > len(str(limit)) or int(significant) > limit:
            raise PostingFetchError(_TOO_LARGE, 413)
    encoding = encodings[0].strip().lower() if encodings else 'identity'
    if encoding in ('', 'identity'):
        decoder = None
    elif encoding == 'gzip':
        decoder = zlib.decompressobj(zlib.MAX_WBITS + 16)
    elif encoding == 'deflate':
        decoder = zlib.decompressobj()
    else:
        raise PostingFetchError('공고 원문의 압축 형식을 읽을 수 없어요.', 415)
    raw_size = 0
    body = bytearray()
    try:
        while True:
            _remaining(deadline)
            chunk = response.read1(min(65536, limit - raw_size + 1))
            if not chunk:
                break
            raw_size += len(chunk)
            if raw_size > limit:
                raise PostingFetchError(_TOO_LARGE, 413)
            body.extend(decoder.decompress(chunk, limit - len(body) + 1) if decoder else chunk)
            if len(body) > limit:
                raise PostingFetchError(_TOO_LARGE, 413)
            if decoder and decoder.unused_data:
                raise PostingFetchError(_UNAVAILABLE, 502)
        _remaining(deadline)
        if response.length not in (None, 0) or (decoder and not decoder.eof):
            raise PostingFetchError(_UNAVAILABLE, 502)
    except zlib.error:
        raise PostingFetchError(_UNAVAILABLE, 502) from None
    return bytes(body)
_META = re.compile(rb'<meta\b[^>]{0,512}?[;\s]charset\s*=\s*[\'"]?\s*([a-z0-9._:-]+)', re.I)
_CHARSETS = {'utf-8', 'utf-8-sig', 'utf-16', 'utf-16-le', 'utf-16-be', 'cp949', 'cp1252', 'iso8859-1',
             'ascii', 'johab', 'shift_jis', 'cp932', 'gb18030', 'gbk', 'big5'}
def _charset(label: str | None) -> str | None:
    if not label:
        return None
    label = label.strip().lower().replace('_', '-')
    if label in {'windows-949', 'x-windows-949', 'cp-949', 'x-uhc', 'x-euc-kr'}:
        return 'cp949'
    try:
        name = codecs.lookup(label).name
    except (LookupError, ValueError):
        return None
    if name == 'euc_kr':
        return 'cp949'
    return name if name in _CHARSETS else None
def _decode(body: bytes, charset: str | None) -> str:
    if body.startswith(codecs.BOM_UTF8):
        return body.decode('utf-8-sig', errors='replace')
    if body.startswith((codecs.BOM_UTF16_LE, codecs.BOM_UTF16_BE)):
        return body.decode('utf-16', errors='replace')
    meta = _META.search(body[:4096])
    encodings = [_charset(charset), _charset(meta[1].decode('ascii')) if meta else None, 'utf-8', 'cp949']
    for encoding in dict.fromkeys(encodings):
        if encoding is None:
            continue
        try:
            return body.decode(encoding)
        except UnicodeDecodeError:
            continue
    return body.decode('utf-8', errors='replace')
def _robots_rules(content: str) -> list[tuple[bool, str]]:
    groups: dict[str, list[tuple[bool, str]]] = {}
    agents: set[str] = set()
    seen_rule = False
    for line in content.lstrip('\ufeff').splitlines():
        name, _, value = line.partition('#')[0].partition(':')
        name, value = name.strip().lower(), value.strip()
        if name == 'user-agent' and value:
            if seen_rule:
                agents.clear()
                seen_rule = False
            agent = value.lower()
            agents.add(agent)
            if agent in ('*', _AGENT.lower()):
                groups.setdefault(agent, [])
        elif name in ('allow', 'disallow') and agents:
            seen_rule = True
            if value.startswith('/'):
                rule = (name == 'allow', _normalize_octets(value))
                for agent in agents.intersection(('*', _AGENT.lower())):
                    groups[agent].append(rule)
    return groups.get(_AGENT.lower(), groups.get('*', []))
def _matches_rule(pattern: str, path: str) -> bool:
    # Bounded literal matching avoids backtracking on long wildcard patterns.
    anchored = pattern.endswith('$')
    if anchored:
        pattern = pattern[:-1]
    first, *tail = pattern.split('*')
    if not path.startswith(first):
        return False
    if not tail:
        return not anchored or path == first
    start, end = len(first), len(path)
    if anchored:
        last = tail.pop()
        if not path.endswith(last):
            return False
        end -= len(last)
        if start > end:
            return False
    for piece in tail:
        index = path.find(piece, start, end)
        if index == -1:
            return False
        start = index + len(piece)
    return True
def _read_robots(target: _Target, deadline: float) -> list[tuple[bool, str]]:
    robots = _parse_target(target.origin + '/robots.txt')
    for hop in range(_MAX_REDIRECTS + 1):
        with _request(robots, deadline, robots=True) as response:
            if response.status in _REDIRECTS:
                robots = _redirect(robots, response, hop)
                if robots.host != target.host:
                    raise PostingFetchError(_BLOCKED, 403)
                continue
            if response.status in (204, 404, 410):
                return []
            if response.status != 200:
                raise _status_error(response.status)
            mime, charset = _content_type(response)
            if mime not in ('text/plain', ''):
                raise PostingFetchError(_BLOCKED, 403)
            content = _decode(_read_body(response, _MAX_ROBOTS, deadline), charset)
            if '\x00' in content or content.lstrip().startswith('<'):
                raise PostingFetchError(_BLOCKED, 403)
            return _robots_rules(content)
    raise PostingFetchError(_BLOCKED, 403)
def fetch_posting(url: str) -> tuple[str, str]:
    """Return (decoded HTML/text, final URL), or a safe Korean PostingFetchError."""
    deadline = time.monotonic() + _TOTAL_TIMEOUT
    target = _parse_target(_canonical_posting_url(url))
    policies = {}
    for hop in range(_MAX_REDIRECTS + 1):
        if target.origin not in policies:
            policies[target.origin] = _read_robots(target, deadline)
        path = _normalize_octets(target.request_target)
        matched = max(((len(pattern), allow) for allow, pattern in policies[target.origin]
                       if _matches_rule(pattern, path)), default=(0, True))
        _remaining(deadline)
        if not matched[1]:
            raise PostingFetchError(_BLOCKED, 403)
        with _request(target, deadline) as response:
            if response.status in _REDIRECTS:
                target = _redirect(target, response, hop)
                continue
            if response.status != 200:
                raise _status_error(response.status)
            mime, charset = _content_type(response)
            if mime not in _HTML_TYPES:
                raise PostingFetchError('HTML 또는 텍스트 형식의 공고만 불러올 수 있어요.', 415)
            html = _decode(_read_body(response, _MAX_HTML, deadline), charset)
            if not html.strip() or '\x00' in html:
                raise PostingFetchError('공고 페이지에서 읽을 수 있는 내용을 찾지 못했어요.')
            return html, target.url
    raise PostingFetchError(_UNAVAILABLE, 502)
