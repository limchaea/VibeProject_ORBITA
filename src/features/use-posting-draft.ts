import { useEffect, useRef, useState } from 'react'
import { readPosting } from '../lib/posting-client'
import { safeUrl } from './feature-ui'
import { applyPosting, editDraft, initialDraft, type DraftValues, type PostingResult } from '../lib/posting-draft'
export type Lookup =
  | { phase: 'idle' | 'loading' }
  | { phase: 'error'; message: string }
  | { phase: 'ready'; result: PostingResult }
export function usePostingDraft<F extends DraftValues>(initial: F, lookupOnMount: boolean) {
  const [draft, setDraft] = useState(() => initialDraft(initial))
  const [lookup, setLookup] = useState<Lookup>({ phase: lookupOnMount ? 'loading' : 'idle' })
  const sequence = useRef(0)
  const controller = useRef<AbortController | null>(null)
  const [job, setJob] = useState<{url: string; delay: number; id: number} | null>(
    lookupOnMount ? {url: initial.url.trim(), delay: 0, id: 0} : null,
  )
  function schedule(url: string, delay = 0) {
    const id = ++sequence.current
    controller.current?.abort()
    const valid = safeUrl(url)
    setJob(valid ? {url: url.trim(), delay, id} : null)
    setLookup({phase: valid ? 'loading' : 'idle'})
  }
  useEffect(() => {
    if (!job) return
    const abort = new AbortController()
    controller.current = abort
    const current = () => sequence.current === job.id && !abort.signal.aborted
    async function read() {
      try {
        const result = await readPosting(job.url, abort.signal)
        if (!current()) return
        setDraft(prev => applyPosting(prev, job.url, result.fields))
        setLookup({phase: 'ready', result})
      } catch (cause) {
        if (current()) setLookup({phase: 'error', message: cause instanceof TypeError || cause instanceof SyntaxError
          ? '연결이 원활하지 않아요. 잠시 후 다시 시도해 주세요.'
          : cause instanceof Error ? cause.message : '공고 정보를 읽지 못했어요.'})
      }
    }
    const timer = window.setTimeout(() => void read(), job.delay)
    return () => { clearTimeout(timer); abort.abort() }
  }, [job])
  function change<K extends keyof F>(key: K, value: F[K]) {
    setDraft(prev => editDraft(prev, key, value))
    if (key === 'url') schedule(String(value), 850)
  }
  return {
    form: draft.values, imported: draft.imported, lookup, change,
    retry: () => schedule(draft.values.url), cancel: () => schedule(''),
  }
}
