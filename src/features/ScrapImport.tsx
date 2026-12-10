import { useEffect, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
import { Icon } from '../components/Icon'
import { readPosting } from '../lib/posting-client'
import type { PostingFields } from '../lib/posting-draft'
import { request } from '../lib/store'
import { postingDetailLinks } from '../lib/scrap-links'
import { safeUrl } from './feature-ui'
import type { Workspace } from '../lib/types'
import { analyzeFit } from '../lib/job-fit'
import { FitTag } from './JobFit'
type Item = {
  url: string; fields: PostingFields; state: 'pending' | 'ready' | 'error' | 'existing'
  message: string; selected: boolean
}
interface Props extends Workspace {
  existing: string[]; onClose: () => void; onSaved: (message: string) => void; refresh: () => Promise<void>
}
export function ScrapImport({ records, profile, existing, refresh, onClose, onSaved }: Props) {
  const [source, setSource] = useState('')
  const [rows, setRows] = useState<Item[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dupes, setDupes] = useState(0)
  const [pasteNote, setPasteNote] = useState('')
  const [saved, setSaved] = useState('')
  const session = useRef<AbortController | null>(null)
  const lock = useRef(false)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; session.current?.abort() } }, [])
  const selected = rows.filter(row => row.selected)
  const known = new Set(existing.map(safeUrl))
  function patch(url: string, update: Partial<Item>) {
    setRows(current => current.map(row => row.url === url ? { ...row, ...update } : row))
  }
  async function inspect() {
    if (busy) return
    setError('')
    const urls = source.trim().split(/\s+/).filter(Boolean).map(safeUrl)
    if (!urls.length || urls.some(url => !url || url.length > 2048)) {
      setError('각 공고의 전체 주소를 입력해 주세요. 링크 사이는 줄바꿈이나 공백으로 구분해요.'); return
    }
    const unique = [...new Set(urls)]
    if (unique.length > 10) { setError('서로 다른 공고 링크는 한 번에 최대 10개까지 가져올 수 있어요.'); return }
    setDupes(urls.length - unique.length)
    const initial = unique.map((url): Item => ({url, state: known.has(url) ? 'existing' : 'pending',
      message: known.has(url) ? '이미 등록된 공고' : '원문 확인 중…', fields: {}, selected: false}))
    setRows(initial)
    setBusy(true)
    const abort = new AbortController()
    session.current = abort
    const queue = initial.filter(row => row.state !== 'existing')
    async function next() {
      while (queue.length && !abort.signal.aborted) {
        const row = queue.shift()!
        try {
          const result = await readPosting(row.url, abort.signal)
          if (!abort.signal.aborted) patch(row.url, {fields: result.fields, state: 'ready', selected: true,
            message: [result.fields.company || '회사 미확인', result.fields.role || '직무 미확인',
              result.fields.deadline ? `${result.fields.deadline} 마감` : '마감일 미확인'].join(' · ')})
        } catch (cause) {
          if (!abort.signal.aborted) patch(row.url, {state: 'error', message: (cause as Error).message})
        }
      }
    }
    await Promise.all([next(), next()])
    if (!abort.signal.aborted) setBusy(false)
  }
  function stop() {
    session.current?.abort()
    setBusy(false)
    setRows(current => current.map(row => row.state === 'pending' ?
      {...row, state: 'error', message: '원문 조회를 중단했어요.'} : row))
  }
  async function save() {
    if (lock.current || busy || (!selected.length && !saved)) return
    lock.current = true; setSaving(true); setError('')
    let message = saved
    try {
      if (!message) {
        const result = await request<{added: number; skipped: number}>('applications/import-batch', 'POST', {
          items: selected.map(row => ({url: row.url, ...row.fields})),
        })
        message = `관심 공고 ${result.added}건을 등록했어요.`
        const skipped = result.skipped + dupes + rows.filter(row => row.state === 'existing').length
        if (skipped) message += ` 중복 ${skipped}건은 제외했어요.`
        setSaved(message)
      }
      await refresh()
      if (alive.current) onSaved(message)
    } catch (cause) {
      setError(message ? `공고는 저장됐어요. 목록 새로고침을 다시 시도해 주세요.` : (cause as Error).message)
    } finally { lock.current = false; if (alive.current) setSaving(false) }
  }
  return <Modal title="스크랩 공고 가져오기" onClose={() => { if (!lock.current) onClose() }}>
    <div className="scrap-dialog rf-editor" aria-busy={saving}>
      <p className="scrap-lead">구직 사이트의 <b>스크랩 목록을 선택해 복사</b>한 뒤 붙여넣어 보세요. 목록의 링크를 인식하지 못하면 개별 공고 주소를 입력해 주세요.</p>
      <div className="scrap-step"><span className="eyebrow">{rows.length ? '02 / 02' : '01 / 02'}</span>
        <h3>{rows.length ? '등록할 공고 확인' : '스크랩 링크 입력'}</h3></div>
      {!rows.length ? <div className="field rf-field"><label htmlFor="scrap-urls">공고 링크 목록</label>
        <textarea id="scrap-urls" rows={5} value={source} maxLength={22000} spellCheck={false}
          aria-invalid={Boolean(error)} aria-describedby="scrap-help scrap-alert"
          placeholder={'스크랩 목록 또는 공고 링크 붙여넣기'}
          onPaste={e => {
            const html = e.clipboardData.getData('text/html')
            if (!html || html.length > 1_000_000) return
            // Template contents stay inert: no scripts execute or remote resources load.
            const template = document.createElement('template')
            template.innerHTML = html
            const hrefs = Array.from(template.content.querySelectorAll('a[href]'), a => a.getAttribute('href') || '')
            const urls = postingDetailLinks(hrefs)
            if (!urls.length) return
            e.preventDefault()
            const input = e.currentTarget
            const next = [source.slice(0,input.selectionStart).trim(), urls.join('\n'), source.slice(input.selectionEnd).trim()].filter(Boolean).join('\n')
            if (next.length > 22000) {setError('붙여넣은 목록이 너무 길어요. 공고를 10개 이하로 나누어 주세요.');return}
            setSource(next);setError('');setPasteNote(`복사한 목록에서 공고 링크 ${urls.length}개를 찾았어요.`)
          }}
          onChange={e => {setSource(e.target.value);setError('');setPasteNote('')}}/>
        <small id="scrap-help">한 줄에 링크 하나씩, 최대 10개까지 입력해요. 이미 저장한 링크는 건너뛰어요.</small>
        {pasteNote && <small role="status">{pasteNote}</small>}
      </div> : <>
        <p className="scrap-help" role="status">{busy ? `확인 중 ${rows.filter(r => r.state !== 'pending').length} / ${rows.length}`
          : `링크 ${rows.length}개 확인 · ${selected.length}개 선택`}{dupes > 0 && ` · 입력 중복 ${dupes}개 제외`}</p>
        <div className="scrap-results">{rows.map(row => <label className="scrap-result" key={row.url}>
          <input type="checkbox" checked={row.selected} disabled={saving || !!saved || row.state === 'pending' || row.state === 'existing'}
            onChange={e => patch(row.url, {selected: e.target.checked})}/>
          <span><strong>{row.fields.title || row.fields.role || new URL(row.url).hostname}</strong>
            <small className="scrap-origin" title={row.url}>{row.url}</small><small>{row.message}</small>
            {row.state === 'ready' && <FitTag fit={analyzeFit(row.fields,profile,records)}/>}
            {row.state === 'error' && <em>선택하면 링크만 등록해요. 공고 요건을 입력하면 적합도를 비교할 수 있어요.</em>}</span></label>)}</div>
        {!busy && <p className="scrap-help">마감일이 있는 공고는 저장하면 캘린더에도 표시돼요.</p>}
      </>}
      <div id="scrap-alert" role="alert">{error && <p className="rf-error-note">{error}</p>}</div>
      <div className="modal-footer">{rows.length ? <>
        {busy ? <button type="button" className="btn" onClick={stop}>조회 중단</button>
          : <button type="button" className="btn" disabled={saving || !!saved} onClick={() => {setRows([]);setError('')}}>링크 다시 입력</button>}
        <button type="button" className="btn primary" disabled={busy || saving || !selected.length} onClick={() => void save()}>
          {saved ? '목록 새로고침' : saving ? '등록 중…' : `관심 공고 ${selected.length}개 등록`}</button></>
        : <><button type="button" className="btn" onClick={onClose}>취소</button>
          <button type="button" className="btn primary" onClick={() => void inspect()}>공고 확인하기<Icon name="arrow" size={14}/></button></>}
      </div>
      <p className="scrap-foot"><Icon name="info" size={13}/>링크를 가져오는 방식이며, 사이트 계정과 자동 동기화되지는 않아요.</p>
    </div>
  </Modal>
}
