import { useId } from 'react'
import { Icon } from '../components/Icon'
import { fieldNames, postingKeys, type DraftValues, type PostingKey } from '../lib/posting-draft'
import { EditField, SafeLink, safeUrl } from './feature-ui'
import type { Lookup } from './use-posting-draft'
import './posting-import.css'

interface Props {
  form: DraftValues; lookup: Lookup; error?: string
  change: (url: string) => void; retry: () => void; cancel: () => void
  apply: (key: PostingKey, value: string) => void
}
export function PostingLinkField({ form, lookup, error, change, retry, cancel, apply }: Props) {
  const id = useId()
  const result = lookup.phase === 'ready' ? lookup.result : null
  const missing = result && postingKeys.filter(key => !result.fields[key]).map(key => fieldNames[key])
  const valid = safeUrl(form.url)
  return <section className="posting-link-panel" aria-labelledby={id}>
    <div className="posting-link-heading"><Icon name="link" size={17}/><h3 id={id}>공고 링크 자동 입력</h3></div>
    <p>공개 링크를 입력하면 빈 항목을 채워요. 직접 작성한 내용은 그대로 유지해요.</p>
    <EditField label="공고 링크" value={form.url} onChange={change} inputMode="url" maxLength={2048}
      placeholder="https://로 시작하는 공고 주소" error={error}/>
    <div className="posting-actions">
      {valid && <SafeLink url={valid}>원문 열기</SafeLink>}
      {lookup.phase === 'loading' ? <button type="button" onClick={cancel}>중단하고 직접 입력</button>
        : valid && <button type="button" onClick={retry}>{result || lookup.phase === 'error' ? '다시 불러오기' : '정보 불러오기'}</button>}
    </div>
    <div role="status" aria-live="polite">
      {lookup.phase === 'loading' && <p className="posting-note"><Icon name="clock" size={14}/>원문에서 공고 정보를 읽고 있어요…</p>}
      {lookup.phase === 'error' && <p className="posting-note"><Icon name="info" size={15}/>{lookup.message} 직접 입력하거나 링크만 저장할 수 있어요.</p>}
      {result && <p className="posting-note"><Icon name="check" size={15}/><span>{result.sourceHost}에서 정보를 확인했어요.
        {missing?.length ? ` 원문에서 확인되지 않은 항목: ${missing.join(', ')}.` : ' 저장 전 내용을 확인해 주세요.'}</span></p>}
    </div>
    {result && <details className="posting-source"><summary>가져온 원문 값 보기</summary><dl>
      {postingKeys.map(key => result.fields[key] && <div key={key}><dt>{fieldNames[key]}</dt><dd>{result.fields[key]}</dd>
        {form[key] !== result.fields[key] && <button type="button" onClick={() => apply(key, result.fields[key]!)}>{fieldNames[key]} 적용</button>}</div>)}
    </dl></details>}
  </section>
}
