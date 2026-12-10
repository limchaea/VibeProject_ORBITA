import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../components/Icon'
import { Modal } from '../components/Modal'
import type { RecordItem, WorkspaceProps } from '../lib/types'
export type FeatureProps = WorkspaceProps & { initialTab?: string; initialId?: number; create?: boolean }
export function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}
export function safeUrl(value: unknown): string {
  const source = text(value).trim()
  if (!/^https?:\/\//i.test(source)) return ''
  try {
    const url = new URL(source)
    return url.hostname && !url.username && !url.password && ['https:', 'http:'].includes(url.protocol) ? url.href : ''
  } catch {
    return ''
  }
}
const isDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export const validDate = (value: string) => !value || isDate(value)
export function dateLabel(value: unknown, showTime = false) {
  const raw = text(value)
  const date = raw.slice(0, 10)
  if (!isDate(date)) return ''
  const [year, month, day] = date.split('-')
  const time = showTime ? raw.match(/[T ](\d{2}:\d{2})/)?.[1] : ''
  return `${year}. ${Number(month)}. ${Number(day)}.${time ? ` ${time}` : ''}`
}
export function shortDate(value: unknown) {
  const raw = text(value).slice(0, 10)
  if (!isDate(raw)) return ''
  return `${Number(raw.slice(5, 7))}월 ${Number(raw.slice(8, 10))}일`
}
export function useFeatureEntry({ initialTab, initialId, create, match, onOpen, onMissing }: {
  initialTab?: string; initialId?: number; create?: boolean; match?: RecordItem
  onOpen: (match?: RecordItem) => void; onMissing?: () => void
}) {
  const handled = useRef('')
  const entry = JSON.stringify([initialTab, initialId, Boolean(create)])
  useEffect(() => {
    if (handled.current === entry) return
    if (initialId != null && !match) { onMissing?.(); return }
    handled.current = entry
    onOpen(match)
  }, [entry, initialId, match, onOpen, onMissing])
}
export function FeatureHeader({ label, title, description, action }: { label: string; title: string; description: string; action?: ReactNode }) {
  return <header className="rf-header">
    <div><div className="rf-kicker"><span />{label}</div><h1>{title}</h1><p>{description}</p></div>
    {action && <div className="rf-header-action">{action}</div>}
  </header>
}
export function FeatureEmpty({ icon, title, detail, action }: { icon: string; title: string; detail: string; action?: ReactNode }) {
  return <div className="rf-empty"><span className="rf-empty-illustration" aria-hidden="true"><Icon name={icon} size={23} /></span><h3>{title}</h3><p>{detail}</p>{action}</div>
}
export function FeatureButton({ children, onClick, icon, primary = false }: { children: ReactNode; onClick: () => void; icon?: string; primary?: boolean }) {
  return <button type="button" className={`btn rf-btn${primary ? ' primary rf-btn-primary' : ''}`} onClick={onClick}>{icon && <Icon name={icon} size={16} />}{children}</button>
}
export function SafeLink({ url, children }: { url: string; children: ReactNode }) {
  const href = safeUrl(url)
  return href ? <a className="rf-link" target="_blank" rel="noopener noreferrer" href={href}>{children}<Icon name="external-link" size={14} /><span className="rf-sr-only">(새 탭)</span></a> : null
}
type FieldProps = {
  label: string; value: string; onChange: (value: string) => void; error?: string; help?: string;
  placeholder?: string; type?: string; rows?: number; options?: readonly string[];
  required?: boolean; maxLength?: number; disabled?: boolean; inputMode?: 'url' | 'text';
}
export function EditField({ label, value, onChange, error, help, placeholder, type = 'text', rows, options, required, maxLength, disabled, inputMode }: FieldProps) {
  const id = useId()
  const fieldProps = {
    id, value, placeholder, disabled, 'aria-invalid': error ? true : undefined,
    'aria-required': required ? true : undefined,
    'aria-describedby': [help ? `${id}-help` : '', error ? `${id}-error` : ''].filter(Boolean).join(' ') || undefined,
  }
  return <div className="field rf-field">
    <label htmlFor={id}>{label}{required && <span className="rf-required" aria-hidden="true"> *</span>}</label>
    {options ? <select {...fieldProps} onChange={event => onChange(event.target.value)}>{options.map(option => <option key={option}>{option}</option>)}</select>
      : rows ? <textarea {...fieldProps} rows={rows} maxLength={maxLength} onChange={event => onChange(event.target.value)} />
      : <input {...fieldProps} type={type} maxLength={maxLength} inputMode={inputMode} onChange={event => onChange(event.target.value)} />}
    {help && <small id={`${id}-help`} className="rf-help">{help}</small>}
    {error && <small id={`${id}-error`} className="rf-input-error" role="alert">{error}</small>}
  </div>
}
export function RecordEditor({ title, subtitle, children, validate, onSave, onDelete, deleteWarning, onClose, saveBlocked = false }: {
  title: string; subtitle?: string; children: ReactNode; validate: () => boolean; saveBlocked?: boolean;
  onSave: () => Promise<void>; onDelete?: () => Promise<void>; deleteWarning?: string; onClose: () => void;
}) {
  const [confirm, setConfirm] = useState(false)
  const [working, setWorking] = useState<'save' | 'delete' | null>(null)
  const inFlight = useRef(false)
  const [error, setError] = useState('')
  const formRef = useRef<HTMLFormElement>(null)
  const confirmRef = useRef<HTMLButtonElement>(null)
  const deleteRef = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (confirm) confirmRef.current?.focus() }, [confirm])
  async function commit(action: 'save' | 'delete') {
    if (inFlight.current || (action === 'save' && saveBlocked)) return
    setError('')
    if (action === 'save' && !validate()) {
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    inFlight.current = true
    setWorking(action)
    try {
      if (action === 'save') await onSave()
      else if (onDelete) await onDelete()
      onClose()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : '연결 상태를 확인해 주세요.'
      setError(`${message} 입력은 그대로 있으니 다시 시도할 수 있어요.`)
    } finally {
      inFlight.current = false
      setWorking(null)
    }
  }
  return <Modal title={title} onClose={() => { if (!inFlight.current) onClose() }}>
    <form className="rf-editor" ref={formRef} noValidate aria-busy={working ? true : undefined} onSubmit={e => { e.preventDefault(); if (!confirm) void commit('save') }}>
      {subtitle && <p className="rf-editor-intro">{subtitle}</p>}
      <fieldset className="rf-fields" disabled={Boolean(working) || confirm}><legend className="rf-sr-only">{title} 입력 항목</legend>{children}</fieldset>
      {error && <p className="rf-error-note" role="alert">{error}</p>}
      {confirm ? <div className="rf-confirm">
        <strong>이 기록을 삭제할까요?</strong><p>{deleteWarning || '삭제한 기록은 복구할 수 없어요.'}</p>
        <div className="rf-confirm-actions">
          <button className="btn rf-btn" type="button" ref={confirmRef} disabled={Boolean(working)} onClick={() => { setConfirm(false); setError(''); requestAnimationFrame(() => deleteRef.current?.focus()) }}>삭제 취소</button>
          <button className="btn rf-btn rf-btn-danger" type="button" disabled={Boolean(working)} onClick={() => void commit('delete')}>{working === 'delete' ? '삭제 중…' : '기록 삭제'}</button>
        </div>
      </div> : <div className="modal-footer rf-editor-footer">
        {onDelete && <button className="rf-delete-btn" type="button" disabled={Boolean(working)} ref={deleteRef} onClick={() => { setError(''); setConfirm(true) }}><Icon name="trash" size={16} />삭제</button>}
        <div className="rf-confirm-actions">
          <button className="btn rf-btn" type="button" disabled={Boolean(working)} onClick={onClose}>취소</button>
          <button className="btn primary rf-btn rf-btn-primary" type="submit" disabled={Boolean(working) || saveBlocked}>{working === 'save' ? '저장 중…' : '저장하기'}</button>
        </div>
      </div>}
    </form>
  </Modal>
}
