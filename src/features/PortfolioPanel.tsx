import { useEffect, useId, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { request } from '../lib/store'
import type { RecordItem } from '../lib/types'
import { dateLabel, FeatureEmpty, SafeLink, safeUrl } from './feature-ui'
import { PortfolioLinkEditor, type PortfolioInput, type PortfolioLink } from './PortfolioLinkEditor'
import './portfolio.css'
type Props = { experiences: RecordItem[]; experienceId?: number }
export function PortfolioPanel(props: Props) {
  return <PortfolioContent key={props.experienceId ?? 'portfolio'} {...props} />
}
function PortfolioContent({ experiences, experienceId }: Props) {
  const embedded = experienceId != null
  const id = useId()
  const [links, setLinks] = useState<PortfolioLink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [notice, setNotice] = useState('')
  const [editor, setEditor] = useState<{ link?: PortfolioLink } | null>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const experienceList = experiences.filter(item => item.kind === 'experience')
  const experienceNames = new Map(experienceList.map(item => [item.id, item.title]))
  useEffect(() => {
    let current = true
    request<PortfolioLink[]>(embedded ? `portfolio?experienceId=${experienceId}` : 'portfolio')
      .then(rows => { if (current) setLinks(rows) })
      .catch(cause => { if (current) setError(cause instanceof Error ? cause.message : '공유 링크를 불러오지 못했어요.') })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [embedded, experienceId, retry])
  function retryList() {
    setError('')
    setLoading(true)
    setRetry(value => value + 1)
  }
  function openEditor(link?: PortfolioLink) {
    setNotice('')
    setEditor({ link })
  }
  async function saveLink(input: PortfolioInput) {
    const old = editor?.link
    const saved = await request<PortfolioLink>(old ? `portfolio/${old.id}` : 'portfolio', old ? 'PUT' : 'POST', input)
    setLinks(rows => rows.some(row => row.id === saved.id) ? rows.map(row => row.id === saved.id ? saved : row) : [saved, ...rows])
    setNotice(old ? '공유 링크를 수정했어요.' : '공유 링크를 저장했어요.')
  }
  async function deleteLink(link: PortfolioLink) {
    await request(`portfolio/${link.id}`, 'DELETE')
    setLinks(rows => rows.filter(row => row.id !== link.id))
    setNotice('보관함에서 공유 링크를 삭제했어요.')
    requestAnimationFrame(() => addButton.current?.focus())
  }
  const pending = loading ? <p className="portfolio-state" role="status">공유 링크를 불러오는 중이에요…</p>
    : error ? <div className="portfolio-load-error"><p className="error-note" role="alert">{error}</p>
      <button className="btn" type="button" onClick={retryList}>다시 불러오기</button></div> : null
  if (embedded) return <section className="portfolio-embedded" aria-labelledby={id}>
    <h3 id={id}><Icon name="link" size={16} /> 연결된 포트폴리오 자료</h3>
    {pending || (links.length ? <ul className="portfolio-compact-list">{links.map(link => <li key={link.id}>
      <SafeLink url={link.url}>{link.title}</SafeLink>
    </li>)}</ul> : <p className="portfolio-state">연결된 공유 링크가 없어요.</p>)}
    <p className="portfolio-state">링크 추가·수정은 나의 커리어의 <strong>포트폴리오 자료</strong> 탭에서 할 수 있어요.</p>
  </section>
  return <section className="portfolio-panel" aria-labelledby={id}>
    <header className="portfolio-header">
      <span className="portfolio-header-icon"><Icon name="link" size={24} /></span>
      <div className="portfolio-header-text">
        <div className="portfolio-kicker">PORTFOLIO LIBRARY</div>
        <h2 id={id}>Portfolio</h2>
        <p>파일은 직접 올릴 수 없어요. 문서나 완성한 작업물의 공유 링크를 보관하고 경험에 연결해 보세요.</p>
      </div>
      <button ref={addButton} className="btn primary" type="button" disabled={loading || Boolean(error)} onClick={() => openEditor()}>
        <Icon name="plus" size={16} /> 공유 링크 추가
      </button>
    </header>
    <div>
      <div className="portfolio-privacy"><Icon name="shield" size={16} /><p>보관함은 본인만 볼 수 있어요. 원본 열람은 링크를 만든 서비스의 공유 설정을 따릅니다.</p></div>
      <div role="status">{notice && <p className="success-note portfolio-notice">{notice}</p>}</div>
    </div>
    {pending || (links.length ? <ul className="portfolio-list" aria-label="저장된 공유 링크">{links.map(link => {
      const href = safeUrl(link.url)
      const date = dateLabel(link.created_at)
      const connected = link.experienceId != null ? experienceNames.get(link.experienceId) : null
      return <li className="portfolio-card" key={link.id}>
        <div className="portfolio-card-top">
          <span className="portfolio-card-icon"><Icon name="link" size={18} /></span>
          <div className="portfolio-card-name"><h3>{link.title}</h3>{href && <p>{new URL(href).host}</p>}</div>
        </div>
        <p className="portfolio-card-meta"><span><Icon name="folder" size={13} />{connected || '연결된 경험 없음'}</span>
          {date && <time dateTime={link.created_at}>{date} 등록</time>}</p>
        <div className="portfolio-card-actions">
          <SafeLink url={link.url}>원본 열기<span className="rf-sr-only">: {link.title}</span></SafeLink>
          <button type="button" className="btn" aria-label={`${link.title} 링크 편집`} onClick={() => openEditor(link)}><Icon name="edit" size={15} /> 편집</button>
        </div>
      </li>
    })}</ul> : <FeatureEmpty icon="link" title="아직 보관한 공유 링크가 없어요" detail="첫 자료를 추가하고, 원한다면 관련 경험을 함께 연결해 보세요." />)}
    {editor && <PortfolioLinkEditor link={editor.link} experiences={experienceList} onSave={saveLink}
      onDelete={editor.link ? () => deleteLink(editor.link) : undefined} onClose={() => setEditor(null)} />}
  </section>
}
