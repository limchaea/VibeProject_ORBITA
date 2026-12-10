import { useState } from 'react'
import type { RecordItem, WorkspaceProps } from '../lib/types'
import { dateLabel, EditField, RecordEditor, safeUrl, text, validDate } from './feature-ui'
import { PostingLinkField } from './PostingLinkField'
import { usePostingDraft } from './use-posting-draft'
import { AIJobAnalysis, FitDetail } from './JobFit'
import { analyzeFit } from '../lib/job-fit'
export const STAGES = ['관심 공고', '지원 예정', '서류 준비 중', '지원 완료', '서류 합격', '면접 예정', '최종 합격', '불합격', '지원 취소'] as const
type Stage = typeof STAGES[number]
export const getStage = (value: unknown): Stage => STAGES.find(stage => stage === value) || STAGES[0]
export const isClosedStage = (value: unknown) => STAGES.slice(6).some(stage => stage === value)
export function stageTone(stage: Stage) {
  switch (stage) {
    case '관심 공고': case '지원 취소': return 'slate'
    case '지원 예정': case '지원 완료': return 'blue'
    case '서류 준비 중': case '면접 예정': return 'amber'
    case '서류 합격': return 'violet'
    case '최종 합격': return 'green'
    case '불합격': return 'rose'
  }
}
function historyEntries(history: unknown) {
  if (!Array.isArray(history)) return []
  const entries = history.flatMap(value => {
    if (typeof value === 'string' && value.trim()) return [{ from: '', to: value, at: '' }]
    if (!value || typeof value !== 'object') return []
    const to = text(value.to || value.stage)
    return to ? [{ from: text(value.from), to, at: text(value.at || value.date || value.created_at || value.changed_at || value.timestamp) }] : []
  })
  return entries.map((entry, index) => ({ ...entry, from: entry.from || entries[index - 1]?.to || '' }))
}
function History({ history }: { history: unknown }) {
  const entries = historyEntries(history).reverse()
  return <section className="rf-history"><h3>단계 이력</h3>
    {entries.length ? <ol>{entries.map((entry, index) => <li key={`${entry.at}-${entry.to}-${index}`}>
      <span className="rf-history-mark" />
      <div>{entry.from && <><span>{entry.from}</span> <span aria-label="에서 다음 단계로">→</span> </>}<strong>{entry.to}</strong></div>
      {dateLabel(entry.at, true) && <time dateTime={entry.at}>{historyDate(entry.at)}</time>}
    </li>)}</ol> : <p>아직 저장된 단계 이력이 없어요.</p>}
  </section>
}
function historyDate(value: string) {
  if (!/(Z|[+-]\d{2}:\d{2})$/.test(value)) return dateLabel(value, true)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return dateLabel(value, true)
  return new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
export function ApplicationEditor({ record, records, initialStage, roles, education, career, save, remove, onClose, onNotice }: Pick<WorkspaceProps, 'save' | 'remove' | 'records'> & {
  record?: RecordItem; initialStage?: Stage; roles: string[]; education?:string; career?:string; onClose: () => void; onNotice: (notice: string) => void;
}) {
  const data = record?.data || {}
  const oldStage = getStage(data.stage)
  const { form, change, lookup, retry, cancel } = usePostingDraft({
    title: record?.title || '', company: text(data.company), role: text(data.role), stage: record ? oldStage : initialStage || STAGES[0],
    applied: text(data.applied).slice(0, 10), deadline: text(data.deadline).slice(0, 10),
    interviewDay: text(data.interview).slice(0, 10), interviewTime: text(data.interview).match(/[T ](\d{2}:\d{2})/)?.[1] || '',
    url: text(data.url), memo: text(data.memo),
    requiredSkills: text(data.requiredSkills), preferredSkills: text(data.preferredSkills),
    employmentType: text(data.employmentType), location: text(data.location), experienceCondition: text(data.experienceCondition),
    responsibilities: text(data.responsibilities), technologies: text(data.technologies), jobDescription: text(data.jobDescription),
  }, false)
  type ErrorKey = 'title' | 'url' | 'applied' | 'deadline' | 'interviewDay' | 'interviewTime'
  const [errors, setErrors] = useState<Partial<Record<ErrorKey, string>>>({})
  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    change(key, value)
    if (key === 'title' || key === 'url') setErrors(previous => ({ ...previous, title: '', url: '' }))
    else if (key === 'interviewDay' || key === 'interviewTime') setErrors(previous => ({ ...previous, interviewDay: '', interviewTime: '' }))
    else if (key === 'applied' || key === 'deadline') setErrors(previous => ({ ...previous, [key]: '' }))
  }
  function validate() {
    const next: Partial<Record<ErrorKey, string>> = {}
    if (!form.title.trim() && !form.url.trim()) next.title = '공고명이나 공고 링크 중 하나를 입력해 주세요.'
    if (form.url.trim() && !safeUrl(form.url)) next.url = 'https:// 또는 http://로 시작하는 올바른 링크를 입력해 주세요.'
    if (!validDate(form.applied)) next.applied = '올바른 지원일을 입력해 주세요.'
    if (!validDate(form.deadline)) next.deadline = '올바른 마감일을 입력해 주세요.'
    if (!validDate(form.interviewDay) || (!form.interviewDay && form.interviewTime)) next.interviewDay = '면접 날짜를 입력해 주세요.'
    if (form.interviewTime && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(form.interviewTime)) next.interviewTime = '올바른 시간을 입력해 주세요.'
    setErrors(next)
    return Object.keys(next).length === 0
  }
  async function submit() {
    const url = safeUrl(form.url)
    const title = form.title.trim() || (url ? `${new URL(url).hostname} 공고`.slice(0, 120) : '')
    const history = Array.isArray(data.history) ? [...data.history] : []
    if (record && oldStage !== form.stage && !history.length) history.push({ stage: oldStage })
    if (!record || oldStage !== form.stage) history.push({ stage: form.stage, at: new Date().toISOString() })
    await save({ kind: 'application', title, data: {
      ...data, company: form.company.trim(), role: form.role.trim(), stage: form.stage,
      applied: form.applied, deadline: form.deadline,
      interview: form.interviewDay && form.interviewTime ? `${form.interviewDay}T${form.interviewTime}` : form.interviewDay,
      url, memo: form.memo.trim(), history,
      requiredSkills:form.requiredSkills.trim(), preferredSkills:form.preferredSkills.trim(),
      employmentType:form.employmentType.trim(), location:form.location.trim(), experienceCondition:form.experienceCondition.trim(),
      responsibilities:form.responsibilities.trim(), technologies:form.technologies.trim(), jobDescription:form.jobDescription.trim(),
    } }, record?.id)
    onNotice(record ? '지원 건을 수정했어요.' : '지원 건을 추가했어요.')
  }
  return <RecordEditor title={record ? '지원 상세 및 편집' : '지원 건 추가'}
    subtitle={record ? '현재 단계, 일정, 메모를 확인하고 업데이트하세요.' : '공고명 또는 링크만으로 시작하고, 지원 정보는 나중에 보완할 수 있어요.'}
    onClose={onClose} saveBlocked={lookup.phase === 'loading'} validate={validate} onSave={submit} deleteWarning="삭제하면 이 지원 건의 단계 이력과 캘린더에 표시되는 관련 일정도 사라져요."
    onDelete={record ? async () => { await remove(record.id); onNotice('지원 건을 삭제했어요.') } : undefined}>
    <PostingLinkField form={form} lookup={lookup} change={url => set('url', url)} error={errors.url}
      retry={retry} cancel={cancel} apply={set}/>
    <EditField label="공고명" value={form.title} onChange={value => set('title', value)} placeholder="예: 서비스 기획 신입 채용" maxLength={120} error={errors.title} />
    <div className="form-grid rf-form-grid">
      <EditField label="회사명" value={form.company} onChange={value => set('company', value)} maxLength={100} placeholder="예: 회사 또는 조직 이름" />
      <EditField label="지원 직무" value={form.role} onChange={value => set('role', value)} maxLength={80} placeholder="예: 서비스 기획자" />
    </div>
    {roles.length > 0 && <div className="rf-picks"><span>희망 직무에서 선택</span>{roles.map(role => <button type="button" className="rf-tag" key={role} aria-pressed={form.role === role} onClick={() => set('role', role)}>{role}</button>)}</div>}
    <EditField label="지원 단계" value={form.stage} onChange={value => set('stage', getStage(value))} options={STAGES} required />
    <details className="fit-requirements" open={form.stage === '관심 공고' || undefined}>
      <summary>공고 요건 · 역량 적합도</summary>
      <div className="form-grid rf-form-grid">
        <EditField label="고용 형태" value={form.employmentType} onChange={v=>set('employmentType',v)} maxLength={80} placeholder="예: 정규직, 인턴"/>
        <EditField label="근무 지역" value={form.location} onChange={v=>set('location',v)} maxLength={120} placeholder="예: 서울, 원격"/>
        <EditField label="경력 조건" value={form.experienceCondition} onChange={v=>set('experienceCondition',v)} maxLength={240} placeholder="예: 신입, 경력 3년 이상"/>
      </div>
      <EditField label="담당 업무" value={form.responsibilities} onChange={v=>set('responsibilities',v)} rows={3} maxLength={5000} placeholder="공고의 주요 업무를 입력해 주세요."/>
      <EditField label="요구 역량·조건" value={form.requiredSkills} onChange={v=>set('requiredSkills',v)} rows={2}
        maxLength={4000} placeholder="원문에 명시된 요건을 줄바꿈으로 구분해 주세요."/>
      <EditField label="우대 역량·조건" value={form.preferredSkills} onChange={v=>set('preferredSkills',v)} rows={2}
        maxLength={4000} placeholder="예: 사용자 리서치, 데이터 분석"/>
      <EditField label="요구 기술 스택" value={form.technologies} onChange={v=>set('technologies',v)} rows={2} maxLength={2000} placeholder="예: Python, Figma, SQL"/>
      <EditField label="채용공고 원문 (선택)" value={form.jobDescription} onChange={v=>set('jobDescription',v)} rows={6} maxLength={12000} placeholder="AI 분석에 사용할 공고 원문을 입력해 주세요."/>
      {record?.fitSource && form.url === data.url && !form.requiredSkills && !form.preferredSkills && <p className="muted">분석 원문: {record.fitSource.sourceHost} · {record.fitSource.checkedAt.slice(0,10)}. 직접 입력한 요건이 있으면 우선 반영해요.</p>}
      <FitDetail fit={analyzeFit(record?.fitSource && form.url === data.url && !form.requiredSkills && !form.preferredSkills
        ? {...form,requiredSkills:record.fitSource.requiredSkills, preferredSkills:record.fitSource.preferredSkills}
        : form,{roles},records)}/>
      {record && <AIJobAnalysis recordId={record.id} job={{title:form.title,company:form.company,role:form.role,employmentType:form.employmentType,location:form.location,experienceCondition:form.experienceCondition,responsibilities:form.responsibilities,requiredSkills:form.requiredSkills,preferredSkills:form.preferredSkills,technologies:form.technologies,jobDescription:form.jobDescription,deadline:form.deadline}} fit={analyzeFit(form,{roles},records)} profile={{roles,education:education||'',career:career||''}} records={records}/>}
    </details>
    <div className="rf-editor-divider"><h3>지원 일정</h3><p>마감과 면접 일정은 저장하면 HOME 캘린더에 반영돼요.</p></div>
    <div className="form-grid rf-form-grid">
      <EditField label="지원일" value={form.applied} onChange={value => set('applied', value)} type="date" error={errors.applied} />
      <EditField label="마감일" value={form.deadline} onChange={value => set('deadline', value)} type="date" error={errors.deadline} />
      <EditField label="면접일" value={form.interviewDay} onChange={value => set('interviewDay', value)} type="date" error={errors.interviewDay} />
      <EditField label="면접 시간 (선택)" value={form.interviewTime} onChange={value => set('interviewTime', value)} type="time" error={errors.interviewTime} />
    </div>
    <EditField label="메모" value={form.memo} onChange={value => set('memo', value)} rows={3} maxLength={4000} placeholder="준비할 내용, 면접 장소, 다음 행동 등을 기록해 보세요." />
    {record && <History history={data.history} />}
  </RecordEditor>
}
