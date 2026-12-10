import { useId, useState } from 'react'
import type { RecordItem } from '../lib/types'
import { EditField, RecordEditor, safeUrl } from './feature-ui'

export type PortfolioInput = { title: string; url: string; experienceId: number | null }
export type PortfolioLink = PortfolioInput & { id: number; created_at: string; updated_at: string }

type Props = {
  link?: PortfolioLink
  experiences: RecordItem[]
  onSave: (input: PortfolioInput) => Promise<void>
  onDelete?: () => Promise<void>
  onClose: () => void
}

export function PortfolioLinkEditor({ link, experiences, onSave, onDelete, onClose }: Props) {
  const id = useId()
  const [title, setTitle] = useState(link?.title ?? '')
  const [url, setUrl] = useState(link?.url ?? '')
  const [experience, setExperience] = useState(link?.experienceId?.toString() ?? '')
  const [errors, setErrors] = useState<{ title?: string; url?: string; experience?: string }>({})
  const original = url.trim()
  const normalized = /[\s\\\p{Cc}\p{Cf}\p{Cs}]/u.test(original) ? '' : safeUrl(original)

  function validate() {
    const next: typeof errors = {}
    if (!title.trim()) next.title = '자료 이름을 입력해 주세요.'
    else if (title.trim().length > 150 || /[\p{Cc}\p{Cs}]/u.test(title.trim())) next.title = '자료 이름을 1~150자로 입력해 주세요.'
    if (!normalized) next.url = '사용자 이름이나 비밀번호가 없는 http:// 또는 https:// 주소를 입력해 주세요.'
    else if (normalized.length > 2048) next.url = '주소는 2,048자 이하로 입력해 주세요.'
    if (experience && !experiences.some(item => String(item.id) === experience)) {
      next.experience = '이 경험은 더 이상 연결할 수 없어요. 다른 경험을 선택하거나 연결하지 않음을 선택해 주세요.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  return <RecordEditor title={link ? '공유 링크 편집' : '공유 링크 추가'}
    subtitle="자료 이름과 공유 링크를 저장해요. 원본 열람 권한은 링크를 만든 서비스에서 설정해 주세요."
    validate={validate} onClose={onClose} onDelete={onDelete}
    deleteWarning="보관함의 링크와 경험 연결만 삭제돼요. 원본 자료와 공유 설정은 변경되지 않아요."
    onSave={() => onSave({ title: title.trim(), url: normalized, experienceId: experience ? Number(experience) : null })}>
    <EditField label="자료 이름" value={title} required maxLength={150} error={errors.title}
      placeholder="예: 프로젝트 사례 정리" onChange={value => { setTitle(value); setErrors(previous => ({ ...previous, title: undefined })) }} />
    <EditField label="공유 링크" value={url} required maxLength={2048} type="url" inputMode="url" error={errors.url}
      placeholder="https://" onChange={value => { setUrl(value); setErrors(previous => ({ ...previous, url: undefined })) }} />
    <div className="field rf-field">
      <label htmlFor={id}>연결할 경험 <span className="portfolio-optional">(선택)</span></label>
      <select id={id} value={experience} aria-invalid={errors.experience ? true : undefined}
        aria-describedby={errors.experience ? `${id}-help ${id}-error` : `${id}-help`}
        onChange={event => { setExperience(event.target.value); setErrors(previous => ({ ...previous, experience: undefined })) }}>
        <option value="">연결하지 않음</option>
        {experience && !experiences.some(item => String(item.id) === experience) && <option value={experience}>이미 삭제된 경험</option>}
        {experiences.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      <small id={`${id}-help`} className="rf-help">연결하면 경험 편집 화면에서도 이 자료를 볼 수 있어요.</small>
      {errors.experience && <small className="rf-input-error" id={`${id}-error`} role="alert">{errors.experience}</small>}
    </div>
  </RecordEditor>
}
