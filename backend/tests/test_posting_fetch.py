"""Offline posting fetch tests (no real DNS, sockets, or HTTP requests)."""
import gzip
import http.client
import io
import socket
import ssl
import time
import unittest
from email.message import Message
from unittest.mock import patch
from backend import posting_fetch as fetcher
_TLS_FACTORY = fetcher._tls_context
def dns_answer(ip):
    if ':' in ip:
        return (socket.AF_INET6, socket.SOCK_STREAM, socket.IPPROTO_TCP, '', (ip, 443, 0, 0))
    return (socket.AF_INET, socket.SOCK_STREAM, socket.IPPROTO_TCP, '', (ip, 443))
class Response:
    def __init__(self, status=200, content=b'', **headers):
        self.status = status
        self.body = io.BytesIO(content)
        self.headers = Message()
        self.length = None
        for name, value in headers.items():
            self.headers[name.replace('_', '-')] = value
        self.closed = False
    def read1(self, size):
        return self.body.read(size)
    def close(self):
        self.closed = True
class PostingFetchTests(unittest.TestCase):
    def mock(self, obj, name, **kwargs):
        patcher = patch.object(obj, name, **kwargs)
        self.addCleanup(patcher.stop)
        return patcher.start()
    def setUp(self):
        self.dns = self.mock(fetcher.socket, 'getaddrinfo', return_value=[dns_answer('8.8.4.4')])
        self.socket = self.mock(fetcher.socket, 'socket')
        self.tls = self.mock(fetcher, '_tls_context')
        self.timer = self.mock(fetcher.threading, 'Timer')
        self.http = self.mock(fetcher.http.client, 'HTTPConnection')
        self.request = self.http.return_value.request
        self.responses = self.http.return_value.getresponse
    def fetch_error(self, url, status):
        with self.assertRaises(fetcher.PostingFetchError) as ctx:
            fetcher.fetch_posting(url)
        self.assertEqual(ctx.exception.status, status)
        self.assertRegex(str(ctx.exception), '[가-힣]')
        return ctx.exception
    def test_public_korean_document_uses_pinned_socket_and_original_host(self):
        html = '<html><title>채용 공고</title></html>'
        robots = Response(404)
        page = Response(200, gzip.compress(html.encode()), Content_Type='text/html; charset=UTF-8',
                        Content_Encoding='gzip', Set_Cookie='remote=secret; Path=/')
        self.responses.side_effect = [robots, page]
        self.assertEqual(fetcher.fetch_posting(' https://Jobs.Example.com:443/채용?id=12#note '),
                         (html, 'https://jobs.example.com/%EC%B1%84%EC%9A%A9?id=12'))
        self.assertEqual([args.args[:2] for args in self.dns.call_args_list], [('jobs.example.com.', 443)] * 2)
        self.assertEqual([args.args[0] for args in self.socket.return_value.connect.call_args_list], [('8.8.4.4', 443)] * 2)
        self.assertEqual(self.tls.return_value.wrap_socket.call_args.kwargs, {'server_hostname': 'jobs.example.com'})
        self.assertIs(self.http.return_value.sock, self.tls.return_value.wrap_socket.return_value)
        self.assertEqual([call.args for call in self.request.call_args_list],
                         [('GET', '/robots.txt'), ('GET', '/%EC%B1%84%EC%9A%A9?id=12')])
        for call in self.request.call_args_list:
            headers = call.kwargs['headers']
            self.assertEqual(headers['Host'], 'jobs.example.com')
            self.assertFalse({'cookie', 'authorization', 'proxy-authorization', 'referer'} & {name.lower() for name in headers})
        self.assertTrue(robots.closed and page.closed)
        self.assertEqual(self.timer.return_value.cancel.call_count, 2)
    def test_invalid_urls_do_not_open_socket(self):
        for url in (
            'file:///documents/posting', 'https://person@jobs.example.com/post',
            'http://jobs.example.com:443/post', 'https://jobs.example.com:80/post',
            'https://jobs.example.com:4430/post', 'https://jobs.example.com:/post',
            'https://jobs.example.com\n/post', 'https://jobs.example.com\\post',
            'https://jobs.example.com/%not-escaped', 'http://localhost/post',
            'http://test.internal/post', 'http://127.0.0.1/post',
            'http://169.254.169.254/post', 'http://100.64.0.1/post',
            'http://192.0.2.1/post', 'http://224.0.0.1/post', 'http://127.1/post',
            'http://2130706433/post', 'http://[::1]/post', 'http://[::ffff:8.8.8.8]/post',
            'http://[2002:7f00:1::1]/post', 'http://[3fff::1]/post',
            'http://[fe80::1%25eth0]/post', 'https://jobs.example.com/%2e%2e/post',
        ):
            with self.subTest(url=url):
                self.fetch_error(url, 422)
        self.socket.assert_not_called()
        self.dns.assert_not_called()
    def test_rejects_mixed_dns_even_when_first_address_is_public(self):
        self.dns.return_value = [dns_answer('8.8.4.4'), dns_answer('10.0.0.9')]
        self.fetch_error('https://jobs.example.com/post', 422)
        self.socket.assert_not_called()
    def test_dns_is_checked_again_between_robots_and_document(self):
        self.dns.side_effect = [[dns_answer('8.8.4.4')], [dns_answer('fd00::5')]]
        self.responses.side_effect = [Response(404)]
        self.fetch_error('https://jobs.example.com/post', 422)
        self.socket.return_value.connect.assert_called_once_with(('8.8.4.4', 443))
        self.assertEqual(self.request.call_args.args, ('GET', '/robots.txt'))
    def test_public_ipv6_literal_uses_bracketed_http_authority(self):
        host = '2606:4700:4700::1111'
        self.responses.side_effect = [Response(404), Response(200, b'posting', Content_Type='text/plain')]
        self.assertEqual(fetcher.fetch_posting(f'http://[{host}]:80/post'), ('posting', f'http://[{host}]/post'))
        self.dns.assert_not_called()
        self.tls.assert_not_called()
        self.socket.return_value.connect.assert_called_with((host, 80, 0, 0))
        self.assertEqual(self.request.call_args.kwargs['headers']['Host'], f'[{host}]')
    def test_public_redirect_checks_new_origin_without_cookies(self):
        self.responses.side_effect = [
            Response(404), Response(302, Location='//careers.example.org/new?job=5', Set_Cookie='do-not-forward=yes'),
            Response(404), Response(200, b'<title>Job</title>', Content_Type='application/xhtml+xml'),
        ]
        self.assertEqual(fetcher.fetch_posting('https://jobs.example.com/post'),
                         ('<title>Job</title>', 'https://careers.example.org/new?job=5'))
        self.assertEqual([call.args for call in self.request.call_args_list],
                         [('GET', '/robots.txt'), ('GET', '/post'), ('GET', '/robots.txt'), ('GET', '/new?job=5')])
        self.assertNotIn('Cookie', self.request.call_args.kwargs['headers'])
        self.assertEqual(self.tls.return_value.wrap_socket.call_args.kwargs['server_hostname'], 'careers.example.org')
    def test_private_redirect_is_never_opened(self):
        self.responses.side_effect = [Response(404), Response(302, Location='https://[::1]/post')]
        self.fetch_error('https://jobs.example.com/post', 422)
        self.assertEqual(self.request.call_count, 2)
        self.assertEqual(self.socket.call_count, 2)

    def test_authentication_query_is_not_sent_even_on_redirect(self):
        self.fetch_error('https://jobs.example.com/post?%61ccess_token=secret', 403)
        self.socket.assert_not_called()
        self.responses.side_effect = [Response(404), Response(302, Location='/login?token=secret')]
        error = self.fetch_error('https://jobs.example.com/post', 403)
        self.assertNotIn('secret', str(error))
        self.assertEqual(self.request.call_count, 2)
    def test_fourth_redirect_is_refused(self):
        self.responses.side_effect = [Response(404)] + [Response(302, Location=f'/job/{i}') for i in range(4)]
        self.fetch_error('https://jobs.example.com/post', 422)
        self.assertEqual(self.request.call_count, 5)
    def test_robots_blocks_paths_with_wildcards_and_query(self):
        rules = b'User-agent: *\nDisallow: /*?preview=private$\n'
        self.responses.side_effect = [Response(200, rules, Content_Type='text/plain')]
        self.fetch_error('https://jobs.example.com/post?preview=private', 403)
        self.request.assert_called_once()
    def test_robots_merges_specific_groups_and_prefers_longer_allow(self):
        rules = b'''User-agent: *
Disallow: /
User-agent: RoleoryPostingPreview
Disallow: /jobs/
User-agent: roleorypostingpreview
Allow: /jobs/public$
'''
        self.responses.side_effect = [Response(200, rules, Content_Type='text/plain'),
                                      Response(200, b'public job', Content_Type='text/plain')]
        self.assertEqual(fetcher.fetch_posting('https://jobs.example.com/jobs/%70ublic')[0], 'public job')
    def test_robots_redirect_is_validated_and_policy_is_respected(self):
        self.responses.side_effect = [Response(301, Location='/preview-robots.txt'),
                                      Response(200, b'User-agent: *\nDisallow: /post', Content_Type='text/plain')]
        self.fetch_error('https://jobs.example.com/post', 403)
        self.assertEqual(self.request.call_args.args, ('GET', '/preview-robots.txt'))
    def test_restricted_or_unavailable_sources_are_not_retried(self):
        for status, mapped in [(401, 403), (403, 403), (429, 429), (503, 502)]:
            with self.subTest(status=status):
                self.request.reset_mock()
                self.responses.side_effect = [Response(status)]
                self.fetch_error('https://jobs.example.com/post', mapped)
                self.request.assert_called_once()
        self.request.reset_mock()
        self.responses.side_effect = [Response(404), Response(403)]
        self.fetch_error('https://jobs.example.com/post', 403)
        self.assertEqual(self.request.call_count, 2)
    def test_non_html_oversize_and_corrupt_documents_are_rejected(self):
        with patch.object(fetcher, '_MAX_HTML', 200):
            for page, status in [
                (Response(200, b'%PDF', Content_Type='application/pdf'), 415),
                (Response(200, b'a' * 201, Content_Type='text/html'), 413),
                (Response(200, b'', Content_Type='text/html', Content_Length='201'), 413),
                (Response(200, gzip.compress(b'a' * 1000), Content_Type='text/html', Content_Encoding='gzip'), 413),
                (Response(200, gzip.compress(b'valid')[:-4], Content_Type='text/html', Content_Encoding='gzip'), 502),
            ]:
                with self.subTest(status=status):
                    self.responses.side_effect = [Response(404), page]
                    self.fetch_error('https://jobs.example.com/post', status)
                    self.assertTrue(page.closed)
    def test_legacy_korean_from_meta_and_http_charset(self):
        title = '<title>똠방 채용</title>'
        meta = '<meta http-equiv="Content-Type" content="text/html; charset=euc-kr">'
        for header, html in [('text/html', meta + title), ('text/html; charset=windows-949', title)]:
            with self.subTest(header=header):
                self.responses.side_effect = [Response(404), Response(200, html.encode('cp949'), Content_Type=header)]
                self.assertEqual(fetcher.fetch_posting('https://jobs.example.com/post')[0], html)
    def test_chunked_gzip_body_via_stdlib_http_response(self):
        html = '<title>채용 공고</title>'
        body = gzip.compress(html.encode())
        class Wire:
            def makefile(self, *_):
                chunks = [body[:8], body[8:]]
                return io.BytesIO(
                    b'HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nContent-Encoding: gzip\r\n'
                    b'Transfer-Encoding: chunked\r\n\r\n' +
                    b''.join(f'{len(chunk):x}\r\n'.encode() + chunk + b'\r\n' for chunk in chunks) + b'0\r\n\r\n')
        page = http.client.HTTPResponse(Wire())
        page.begin()
        self.responses.side_effect = [Response(404), page]
        self.assertEqual(fetcher.fetch_posting('https://jobs.example.com/post')[0], html)
    def test_timeout_and_tls_cert_failure_return_safe_messages(self):
        self.responses.side_effect = TimeoutError('internal connection detail')
        timeout = self.fetch_error('https://jobs.example.com/post', 504)
        self.assertNotIn('internal connection detail', str(timeout))
        self.request.reset_mock()
        self.tls.return_value.wrap_socket.side_effect = ssl.SSLCertVerificationError('internal certificate detail')
        failure = self.fetch_error('https://jobs.example.com/post', 502)
        self.assertNotIn('internal certificate detail', str(failure))
        self.request.assert_not_called()
    def test_expired_deadline_cannot_start_dns(self):
        with self.assertRaises(fetcher.PostingFetchError) as ctx:
            fetcher._dns_records('jobs.example.com', 443, time.monotonic() - 1)
        self.assertEqual(ctx.exception.status, 504)
        self.dns.assert_not_called()
    def test_default_tls_context_enforces_certificates_and_hostname(self):
        self.addCleanup(_TLS_FACTORY.cache_clear)
        context = _TLS_FACTORY()
        self.assertEqual(context.verify_mode, ssl.CERT_REQUIRED)
        self.assertTrue(context.check_hostname)
if __name__ == '__main__':
    unittest.main()
