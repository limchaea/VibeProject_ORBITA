export const fieldNames = {
  title: '공고명', company: '회사명', role: '직무명', deadline: '마감일',
  requiredSkills: '요구 역량', preferredSkills: '우대 역량',
} as const
export type PostingKey = keyof typeof fieldNames
export const postingKeys = Object.keys(fieldNames) as PostingKey[]
export type PostingFields = Partial<Record<PostingKey, string>>
export interface PostingResult { fields: PostingFields; sourceHost: string }
export interface DraftValues extends Record<PostingKey, string> { url: string }
export interface Draft<F extends DraftValues> {
  values: F
  // Manually cleared fields are intentional as well: never refill them in the background.
  manual: Partial<Record<PostingKey, boolean>>
  imported: PostingFields
}
export function initialDraft<F extends DraftValues>(values: F): Draft<F> {
  return { values, manual: {}, imported: {} }
}
export function editDraft<F extends DraftValues, K extends keyof F>(draft: Draft<F>, key: K, value: F[K]): Draft<F> {
  const values = { ...draft.values, [key]: value }
  const manual = { ...draft.manual }
  let imported = { ...draft.imported }
  if (key === 'url' && value !== draft.values.url) {
    for (const part of postingKeys) {
      if (imported[part] && !manual[part]) values[part] = ''
    }
    imported = {}
  } else if (postingKeys.includes(key as PostingKey)) {
    manual[key as PostingKey] = true
    delete imported[key as PostingKey]
  }
  return { values, manual, imported }
}
export function applyPosting<F extends DraftValues>(draft: Draft<F>, url: string, fields: PostingFields): Draft<F> {
  if (draft.values.url.trim() !== url.trim()) return draft
  const values = { ...draft.values }
  const imported = { ...draft.imported }
  for (const key of postingKeys) {
    const value = fields[key]
    if (value && !draft.manual[key] && (!values[key].trim() || imported[key])) {
      values[key] = value
      imported[key] = value
    }
  }
  return { ...draft, values, imported }
}
