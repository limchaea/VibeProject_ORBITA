import { useId, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import type { RecordItem, WorkspaceProps } from '../lib/types'
import { dateLabel, EditField, RecordEditor, safeUrl, text, validDate } from './feature-ui'
import { PortfolioPanel } from './PortfolioPanel'
export const LEVELS = ['학습 중', '활용 가능', '숙련'] as const
export const getLevel = (value: unknown) => LEVELS.find(level => level === value) || LEVELS[0]
export const levelTone = (value: unknown) => getLevel(value) === '숙련' ? 'green' : getLevel(value) === '활용 가능' ? 'blue' : 'amber'
export function skillIds(value: unknown): number[] {
  return Array.isArray(value) ? value.filter(id => typeof id === 'number' && Number.isInteger(id)) : []
}
export const STAR = [
  { key: 'situation', letter: 'S', label: '상황', english: 'Situation', placeholder: '어떤 배경에서 일이 시작됐나요?' },
  { key: 'task', letter: 'T', label: '과제', english: 'Task', placeholder: '해결해야 할 과제나 맡은 역할은 무엇이었나요?' },
  { key: 'action', letter: 'A', label: '행동', english: 'Action', placeholder: '문제를 해결하기 위해 어떤 행동을 했나요?' },
  { key: 'result', letter: 'R', label: '결과', english: 'Result', placeholder: '어떤 변화, 성과 또는 배움이 있었나요?' },
] as const
type CommonEditor = Pick<WorkspaceProps, 'save' | 'remove'> & { record?: RecordItem; onClose: () => void; onNotice: (notice: string) => void }
export function ProfileEditor({ profile, updateProfile, onClose, onNotice }: Pick<WorkspaceProps, 'profile' | 'updateProfile'> & { onClose: () => void; onNotice: (notice: string) => void }) {
  const [form, setForm] = useState({ name: profile.name, purpose: profile.purpose, education: profile.education,
    career: profile.career, bio: profile.bio, link: profile.link, roles: [...profile.roles] })
  const [draft, setDraft] = useState('')
  const [roleError, setRoleError] = useState('')
  const [errors, setErrors] = useState({ name: '', link: '' })
  const roleId = useId()
  const roleInput = useRef<HTMLInputElement>(null)
  const set = (key: Exclude<keyof typeof form, 'roles'>, value: string) => {
    setForm(previous => ({ ...previous, [key]: value }))
    if (key === 'name' || key === 'link') setErrors(previous => ({ ...previous, [key]: '' }))
  }
  function addRole() {
    const role = draft.trim()
    if (!role) { setRoleError('추가할 직무를 입력해 주세요.'); roleInput.current?.focus(); return }
    if (form.roles.some(item => item.toLowerCase() === role.toLowerCase())) { setRoleError('이미 추가한 직무예요.'); roleInput.current?.focus(); return }
    setForm(previous => ({ ...previous, roles: [...previous.roles, role] }))
    setRoleError(''); setDraft(''); roleInput.current?.focus()
  }
  function move(index: number, by: number) {
    const next = index + by
    if (next < 0 || next >= form.roles.length) return
    setForm(previous => {
      const roles = [...previous.roles]
      const [role] = roles.splice(index, 1)
      roles.splice(next, 0, role)
      return { ...previous, roles }
    })
  }
  function validate() {
    const name = text(form.name).trim() ? '' : '이름 또는 닉네임을 입력해 주세요.'
    const link = text(form.link).trim() && !safeUrl(form.link) ? 'https:// 또는 http://로 시작하는 링크를 입력해 주세요.' : ''
    const role = draft.trim() ? '입력한 직무를 추가하거나 입력 칸을 비운 뒤 저장해 주세요.' : ''
    setErrors({ name, link }); setRoleError(role)
    return !name && !link && !role
  }
  return <RecordEditor title="커리어 프로필 편집" subtitle="프로필과 희망 직무를 정리하세요. 직무를 바꿔도 경험과 역량은 보관함에 남아요."
    onClose={onClose} validate={validate} onSave={async () => {
      await updateProfile({ name: text(form.name).trim(), purpose: text(form.purpose).trim(), education: text(form.education).trim(),
        career: text(form.career).trim(), bio: text(form.bio).trim(), link: safeUrl(form.link), roles: form.roles })
      onNotice('커리어 프로필을 저장했어요.')
    }}>
    <div className="form-grid rf-form-grid">
      <EditField label="이름 또는 닉네임" value={text(form.name)} onChange={value => set('name', value)} error={errors.name} maxLength={50} required />
      <EditField label="커리어 준비 목적" value={text(form.purpose)} onChange={value => set('purpose', value)} maxLength={80} placeholder="예: 직무 전환" />
    </div>
    <EditField label="자기소개" value={text(form.bio)} onChange={value => set('bio', value)} rows={3} maxLength={1200} placeholder="나의 강점, 관심사, 방향성을 소개해 보세요." />
    <div className="form-grid rf-form-grid">
      <EditField label="학력 및 전공" value={text(form.education)} onChange={value => set('education', value)} rows={3} maxLength={1600} placeholder="학교, 전공, 재학 또는 졸업 여부" />
      <EditField label="경력 및 활동" value={text(form.career)} onChange={value => set('career', value)} rows={3} maxLength={1600} placeholder="회사, 프로젝트, 자격증, 교육 등" />
    </div>
    <EditField label="포트폴리오·외부 링크" value={text(form.link)} onChange={value => set('link', value)} error={errors.link} inputMode="url" placeholder="https://" maxLength={2048} />
    <div className="rf-editor-divider"><h3>희망 직무</h3><p>직접 작성한 직무를 여러 개 추가할 수 있고, 위에서부터 우선순위가 적용돼요.</p></div>
    {form.roles.length > 0 && <ol className="rf-role-editor-list" aria-label="희망 직무 우선순위">{form.roles.map((role, index) => <li key={`${role}-${index}`}>
      <span className="rf-order">{index + 1}</span><strong>{role}</strong>
      <button className="rf-icon-button" type="button" disabled={index === 0} aria-label={`${role} 우선순위 높이기`} onClick={() => move(index, -1)}>↑</button>
      <button className="rf-icon-button" type="button" disabled={index === form.roles.length - 1} aria-label={`${role} 우선순위 낮추기`} onClick={() => move(index, 1)}>↓</button>
      <button className="rf-icon-button" type="button" aria-label={`${role} 제거`} onClick={() => {
        setForm(previous => ({ ...previous, roles: previous.roles.filter((_, i) => i !== index) })); setRoleError(''); requestAnimationFrame(() => roleInput.current?.focus())
      }}>×</button>
    </li>)}</ol>}
    <div className="field rf-field"><label htmlFor={roleId}>희망 직무 추가</label><div className="rf-role-add">
      <input id={roleId} ref={roleInput} value={draft} aria-invalid={roleError ? true : undefined} aria-describedby={roleError ? `${roleId}-error` : undefined} maxLength={50} placeholder="예: 프로덕트 디자이너"
        onChange={event => { setDraft(event.target.value); setRoleError('') }} onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); addRole() } }} />
      <button className="btn rf-btn" type="button" onClick={addRole}>추가</button>
    </div>{roleError && <small id={`${roleId}-error`} className="rf-input-error" role="alert">{roleError}</small>}</div>
  </RecordEditor>
}
export function ExperienceEditor({ record, skills, save, remove, onClose, onNotice, project = false }: CommonEditor & {
  skills: RecordItem[]; project?: boolean
}) {
  const data = record?.data || {}
  const [projectView, setProjectView] = useState(project || !record || !!data.projectRole || !!data.tools)
  const [form, setForm] = useState({ title: record?.title || '', date: text(data.date).slice(0, 10), situation: text(data.situation),
    task: text(data.task), action: text(data.action), result: text(data.result), skillIds: skillIds(data.skillIds),
    projectRole: text(data.projectRole), tools: text(data.tools) })
  const [errors, setErrors] = useState({ title: '', date: '' })
  const set = (key: Exclude<keyof typeof form, 'skillIds'>, value: string) => {
    setForm(previous => ({ ...previous, [key]: value }))
    if (key === 'title' || key === 'date') setErrors(previous => ({ ...previous, [key]: '' }))
  }
  function validate() {
    const title = form.title.trim() ? '' : '이 경험을 찾기 쉬운 제목을 입력해 주세요.'
    const date = validDate(form.date) ? '' : '올바른 날짜를 입력해 주세요.'
    setErrors({ title, date }); return !title && !date
  }
  return <RecordEditor title={`${projectView ? '프로젝트 경험' : 'STAR 경험'} ${record ? '편집' : '추가'}`}
    subtitle="하나의 경험을 두 가지 방식으로 정리하세요. 작성한 내용은 화면을 바꿔도 유지돼요."
    onClose={onClose} validate={validate} onSave={async () => {
      await save({ kind: 'experience', title: form.title.trim(), data: { ...data, date: form.date, situation: form.situation.trim(), task: form.task.trim(),
        projectRole: form.projectRole.trim(), tools: form.tools.trim(), action: form.action.trim(),
        result: form.result.trim(), skillIds: [...new Set(form.skillIds)].filter(id => skills.some(skill => skill.id === id)) } }, record?.id)
      onNotice(record ? '경험을 수정했어요.' : '새 경험을 저장했어요.')
    }} onDelete={record ? async () => { await remove(record.id); onNotice('경험을 삭제했어요.') } : undefined}
    deleteWarning="이 경험만 보관함과 연결 목록에서 사라져요. 연결된 역량은 삭제되지 않아요.">
    <div className="form-grid rf-form-grid">
      <EditField label="경험 제목" value={form.title} onChange={value => set('title', value)} placeholder="예: 사용자 인터뷰를 토대로 서비스 개선" maxLength={120} required error={errors.title} />
      <EditField label="경험 날짜" value={form.date} onChange={value => set('date', value)} type="date" error={errors.date} />
    </div>
    <div className="project-view-switch" role="group" aria-label="경험 작성 방식">
      <button type="button" aria-pressed={projectView} onClick={() => setProjectView(true)}><Icon name="layers" size={15}/>프로젝트 정보</button>
      <button type="button" aria-pressed={!projectView} onClick={() => setProjectView(false)}><Icon name="book" size={15}/>STAR 기록</button>
    </div>
    {projectView ? <section className="project-facts">
      <div className="project-section-heading"><span className="eyebrow">PROJECT BRIEF</span><h3>프로젝트 정보</h3></div>
      <div className="form-grid rf-form-grid">
        <EditField label="역할" value={form.projectRole} onChange={v=>set('projectRole',v)} maxLength={160} placeholder="내가 맡은 역할"/>
        <EditField label="기술" value={form.tools} onChange={v=>set('tools',v)} maxLength={600} placeholder="사용한 기술·도구"/>
      </div>
      <EditField label="결과" value={form.result} onChange={v=>set('result',v)} rows={3} maxLength={4000}
        placeholder="어떤 변화나 성과를 만들었나요?" help="STAR 기록의 결과와 함께 저장돼요."/>
    </section> : <div className="rf-star-form">{STAR.map(part => <div key={part.key} className="rf-star-field"><span className="rf-star-letter" data-letter={part.letter} aria-hidden="true">{part.letter}</span>
      <EditField label={`${part.label} · ${part.english}`} value={form[part.key]} onChange={value => set(part.key, value)} placeholder={part.placeholder} rows={2} maxLength={3000} />
    </div>)}</div>}
    <fieldset className="rf-skill-picker"><legend>이 경험에 연결할 역량</legend>
      <p>{skills.length ? '이 경험에서 사용한 역량을 여러 개 선택할 수 있어요.' : '아직 등록한 역량이 없어요. 역량 매트릭스에 역량을 추가한 뒤 연결할 수 있어요.'}</p>
      {skills.length > 0 && <div className="rf-picks">{skills.map(skill => <label className="rf-check-tag" key={skill.id}>
        <input type="checkbox" checked={form.skillIds.includes(skill.id)} onChange={event => {
          const checked = event.target.checked
          setForm(previous => ({ ...previous, skillIds: checked ? [...previous.skillIds, skill.id] : previous.skillIds.filter(id => id !== skill.id) }))
        }} /><span>{skill.title}</span>
      </label>)}</div>}
    </fieldset>
    {record && <PortfolioPanel experiences={[record]} experienceId={record.id}/>}
  </RecordEditor>
}
export function SkillEditor({ record, skills, experiences, save, remove, onClose, onNotice, onOpenExperience }: CommonEditor & {
  skills: RecordItem[]; experiences: RecordItem[]; onOpenExperience: (record: RecordItem) => void
}) {
  const data = record?.data || {}
  const [form, setForm] = useState({ title: record?.title || '', category: text(data.category), level: getLevel(data.level) })
  const [error, setError] = useState('')
  const linked = record ? experiences.filter(experience => skillIds(experience.data.skillIds).includes(record.id)) : []
  function validate() {
    const title = form.title.trim()
    const problem = !title ? '역량 이름을 입력해 주세요.' : skills.some(skill => skill.id !== record?.id && skill.title.trim().toLowerCase() === title.toLowerCase()) ? '이미 등록한 역량 이름이에요.' : ''
    setError(problem); return !problem
  }
  return <RecordEditor title={record ? '역량 상세 및 편집' : '역량 추가'} subtitle="나의 역량을 추가하고, 지금 활용할 수 있는 수준을 직접 설정하세요."
    onClose={onClose} validate={validate} onSave={async () => {
      await save({ kind: 'skill', title: form.title.trim(), data: { ...data, category: form.category.trim(), level: form.level } }, record?.id)
      onNotice(record ? '역량을 수정했어요.' : '새 역량을 추가했어요.')
    }} onDelete={record ? async () => { await remove(record.id); onNotice('역량을 삭제했어요.') } : undefined}
    deleteWarning="이 역량과 경험의 연결은 사라지지만, 경험 자체는 보관함에 남아요.">
    <EditField label="역량 이름" value={form.title} onChange={title => { setForm(previous => ({ ...previous, title })); setError('') }} placeholder="예: 데이터 분석" required maxLength={80} error={error} />
    <div className="form-grid rf-form-grid">
      <EditField label="분류" value={form.category} onChange={category => setForm(previous => ({ ...previous, category }))} placeholder="예: 기술, 협업, 언어" maxLength={50} />
      <EditField label="숙련 상태" value={form.level} onChange={level => setForm(previous => ({ ...previous, level: getLevel(level) }))} options={LEVELS} required />
    </div>
    {record && <section className="rf-linked"><h3>연결된 경험 <span className="rf-count">{linked.length}</span></h3>
      {linked.length ? <ul>{linked.map(experience => <li key={experience.id}><button type="button" className="rf-linked-open" onClick={() => {
        const dirty = form.title !== record.title || form.category !== text(data.category) || form.level !== getLevel(data.level)
        if (!dirty || window.confirm('저장하지 않은 역량 변경 사항이 있어요. 경험을 열면 변경 사항이 사라져요. 계속할까요?')) onOpenExperience(experience)
      }}><Icon name="folder" size={17} /><span><strong>{experience.title}</strong>{dateLabel(experience.data.date) && <small>{dateLabel(experience.data.date)}</small>}</span><Icon name="chevron-right" size={16} /></button></li>)}</ul>
        : <p>아직 연결된 경험이 없어요. 경험을 편집할 때 이 역량을 선택할 수 있어요.</p>}
    </section>}
  </RecordEditor>
}
