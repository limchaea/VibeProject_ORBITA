import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { Empty, SectionTitle } from './UI'
import { request } from '../lib/store'
export const MEMO_LIMIT = 4000
export interface Note { id: number; body: string; createdAt: string; updatedAt: string }
function when(iso: string) {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('ko-KR', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
}
function MemoItem({ note, onSaved, onDeleted }: { note: Note; onSaved: (n: Note) => void; onDeleted: (id: number) => void }) {
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm'>('view')
  const [text, setText] = useState(note.body)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError('')
    try { await fn() } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }
  const save = () => run(async () => {
    const body = text.trim()
    if (!body) { setError('메모 내용을 입력해 주세요.'); return }
    if (body === note.body) { setMode('view'); return }
    const saved = await request<Note>(`notes/${note.id}`, 'PUT', { body })
    onSaved(saved); setMode('view')
  })
  const remove = () => run(async () => {
    await request(`notes/${note.id}`, 'DELETE')
    onDeleted(note.id)
  })
  const edited = note.updatedAt !== note.createdAt
  return <li className={`memoItem ${mode === 'edit' ? 'editing' : ''}`} aria-busy={busy}>
    {mode === 'edit'
      ? <label className="field"><span className="memoSr">메모 수정</span>
          <textarea value={text} maxLength={MEMO_LIMIT} rows={4} autoFocus disabled={busy}
            onChange={e => { setText(e.target.value); setError('') }} /></label>
      : <p className="memoBody">{note.body}</p>}
    {mode === 'confirm' && <p className="confirmNote">이 메모를 삭제할까요? 삭제한 메모는 복구할 수 없어요.</p>}
    {error && <p className="errorNote" role="alert">{error}</p>}
    <div className="memoMeta">
      <time dateTime={note.createdAt}>{when(note.createdAt)}{edited ? ' · 수정됨' : ''}</time>
      <span className="memoActions">
        {mode === 'view' && <>
          <button type="button" className="textBtn" onClick={() => { setText(note.body); setMode('edit') }}><Icon name="edit" size={13} />수정</button>
          <button type="button" className="textBtn danger" onClick={() => setMode('confirm')}><Icon name="trash" size={13} />삭제</button>
        </>}
        {mode === 'edit' && <>
          <button type="button" className="textBtn" disabled={busy} onClick={() => { setMode('view'); setError('') }}>취소</button>
          <button type="button" className="btn primary memoSmall" disabled={busy} onClick={() => void save()}>{busy ? '저장 중…' : '저장'}</button>
        </>}
        {mode === 'confirm' && <>
          <button type="button" className="textBtn" disabled={busy} onClick={() => { setMode('view'); setError('') }}>취소</button>
          <button type="button" className="btn memoSmall memoDanger" disabled={busy} onClick={() => void remove()}>{busy ? '삭제 중…' : '삭제 확인'}</button>
        </>}
      </span>
    </div>
  </li>
}
export function MemoList({ revision, onWrite }: { revision: number; onWrite: () => void }) {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [error, setError] = useState('')
  const [retry,setRetry] = useState(0)
  useEffect(() => {
    let current = true
    setError('')
    request<Note[]>('notes').then(value => { if(current) setNotes(value) })
      .catch(e => { if(current) setError(e.message) })
    return () => { current = false }
  }, [revision,retry])
  return <section className="tile noteLibrary">
    <SectionTitle title="저장한 메모" label="NOTE LIBRARY" icon="note" tone="purple"
      action={notes && <span className="countPill">{notes.length}개</span>}/>
    {error && <div className="memoLoadError"><p className="errorNote" role="alert">{error}</p>
      <button type="button" className="btn" onClick={() => setRetry(x=>x+1)}>다시 불러오기</button></div>}
    {!error && !notes && <p className="muted" role="status">메모를 불러오고 있어요…</p>}
    {!error && notes && !notes.length && <Empty text="아직 저장한 메모가 없어요." action="첫 메모 작성하기" onClick={onWrite}/>}
    {notes && notes.length > 0 && <>
      <p className="memoListMeta">최근 작성 순</p>
      <ul className="memoItems">{notes.map(n => <MemoItem key={n.id} note={n}
        onSaved={saved => setNotes(list => list && list.map(x => x.id === saved.id ? saved : x))}
        onDeleted={id => setNotes(list => list && list.filter(x => x.id !== id))} />)}</ul>
    </>}
  </section>
}
