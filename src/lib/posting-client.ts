import { api } from './api'
import type { PostingResult } from './posting-draft'

export async function readPosting(url: string, signal: AbortSignal): Promise<PostingResult> {
  let response: Response
  try {
    response = await api('applications/import-link', {
      method: 'POST', credentials: 'same-origin', cache: 'no-store',
      headers: {'Content-Type': 'application/json'}, body: JSON.stringify({url}), signal,
    })
  } catch {
    throw new Error('공고 조회 서버에 연결하지 못했어요. 연결 상태를 확인해 주세요.')
  }
  let body
  try { body = await response.json() }
  catch { throw new Error('공고 응답을 읽지 못했어요. 잠시 후 다시 시도해 주세요.') }
  if (!response.ok || !body?.fields || !body?.sourceHost) {
    throw new Error(typeof body?.detail === 'string' ? body.detail : '공고 정보를 읽지 못했어요.')
  }
  return body as PostingResult
}
