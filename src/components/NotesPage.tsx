import { FormEvent, useRef, useState } from 'react'
import { Icon } from './Icon'
import { SectionTitle } from './UI'
import { FeatureHeader } from '../features/feature-ui'
import { request } from '../lib/store'
import { MemoList, MEMO_LIMIT, type Note } from './MemoList'
import '../styles/memo.css'

export function NotesPage() {
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [revision, setRevision] = useState(0)
  const busy = useRef(false)
  const pending = useRef<{ body: string; key: string } | null>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy.current) return
    const body = draft.trim()
    if (!body) { setError('저장할 내용을 입력해 주세요.'); input.current?.focus(); return }
    if (pending.current?.body !== body) {
      const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
      pending.current = { body, key }
    }
    busy.current = true
    setSaving(true); setError(''); setNotice('')
    try {
      await request<Note>('notes', 'POST', { body }, pending.current.key)
      pending.current = null
      setDraft(''); setNotice('메모를 저장했어요.'); setRevision(v => v + 1)
    } catch (cause) {
      setError(`${(cause as Error).message} 작성한 내용은 그대로 있어요.`)
    } finally { busy.current = false; setSaving(false) }
  }
  return <section className="rf-page notes-page">
    <FeatureHeader label="PERSONAL NOTES" title="개인 메모" description="떠오른 아이디어와 커리어 여정의 작은 기록을 모아 두세요."/>
    <div className="notes-layout">
      <form className="tile note-composer" onSubmit={submit} aria-busy={saving}>
        <SectionTitle label="QUICK NOTE" title="새 메모" icon="edit"/>
        <label className="field note-paper"><span className="visually-hidden">메모 내용</span>
          <textarea ref={input} value={draft} maxLength={MEMO_LIMIT} rows={7} readOnly={saving}
            placeholder="오늘 기억하고 싶은 생각을 적어 보세요…" onChange={e=>{setDraft(e.target.value);setError('');setNotice('')}}/>
        </label>
        <div className="note-submit"><span>{draft.length.toLocaleString()} / 4,000</span>
          <button className="btn primary" disabled={saving} type="submit"><Icon name="check" size={15}/>{saving?'저장 중…':'메모 저장'}</button></div>
        {error && <p className="error-note" role="alert">{error}</p>}
        {notice && <p className="success-note" role="status">{notice}</p>}
        <div className="note-private"><Icon name="shield" size={14}/>이 워크스페이스에만 저장되는 개인 기록이에요.</div>
      </form>
      <MemoList revision={revision} onWrite={()=>input.current?.focus()}/>
    </div>
  </section>
}
