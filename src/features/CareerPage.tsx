import { useId, useRef, useState, type KeyboardEvent } from 'react'
import { Icon } from '../components/Icon'
import type { RecordItem, WorkspaceProps } from '../lib/types'
import { ExperienceEditor, ProfileEditor, SkillEditor, STAR, LEVELS, getLevel, levelTone, skillIds } from './career-editors'
import { dateLabel, FeatureButton, FeatureEmpty, FeatureHeader, SafeLink, safeUrl, text, useFeatureEntry, type FeatureProps } from './feature-ui'
import './feature.css'
import { PortfolioPanel } from './PortfolioPanel'
import { ExtraRecords } from '../components/ExtraRecords'
import './project.css'
const TABS = [
  { id: 'profile', label: 'Career Profile', icon: 'user' },
  { id: 'experience', label: 'Experiences', icon: 'folder' },
  { id: 'skill', label: 'Skills', icon: 'layers' },
  { id: 'strengths', label: 'Core Strengths', icon: 'sparkles' },
  { id: 'activity', label: 'Activity Log', icon: 'flag' },
  { id: 'portfolio', label: 'Portfolio', icon: 'archive' },
] as const
type Tab = typeof TABS[number]['id']
type Editor = { kind: Tab; record?: RecordItem; project?:boolean }
function requestedTab(tab?: string): Tab {
  const value = (tab || '').toLowerCase().trim()
  if (['포트폴리오 자료', 'portfolio'].includes(value)) return 'portfolio'
  if (['experience', 'experiences', 'vault', '경험', '경험 보관함','experience vault'].includes(value)) return 'experience'
  if (['skill', 'skills', 'matrix', 'competencies', '역량', '역량 매트릭스','skills matrix'].includes(value)) return 'skill'
  if (['career profile'].includes(value)) return 'profile'
  if (['activity','activity log'].includes(value)) return 'activity'
  if (['strengths','strength','core strengths'].includes(value)) return 'strengths'
  return 'profile'
}
function ProfilePanel({ profile, experienceCount, skillCount, onEdit, onSwitch }: {
  profile: WorkspaceProps['profile']; experienceCount: number; skillCount: number; onEdit: () => void; onSwitch: (tab: Tab) => void
}) {
  const name = text(profile.name).trim()
  const external = safeUrl(profile.link)
  return <div className="rf-profile-grid">
    <div className="rf-profile-primary">
      <article className="rf-panel rf-profile-card">
        <div className="rf-panel-title"><h2>기본 정보</h2><span className="rf-panel-caption">PROFILE</span></div>
        <div className="rf-identity">
          <div className="rf-avatar" aria-hidden="true">{name ? Array.from(name)[0].toUpperCase() : <Icon name="user" size={25} />}</div>
          <div><h3>{name || '이름을 추가해 주세요'}</h3><p>{profile.roles[0] || '희망 직무 미설정'}{profile.purpose ? ` · ${profile.purpose}` : ''}</p></div>
        </div>
        <dl className="rf-profile-fields">
          <div><dt>이메일</dt><dd>{text(profile.email) || <span className="rf-missing">미입력</span>}</dd></div>
          <div><dt>준비 목적</dt><dd>{text(profile.purpose) || <span className="rf-missing">미입력</span>}</dd></div>
          <div className="rf-profile-bio"><dt>자기소개</dt><dd>{text(profile.bio) || <span className="rf-missing">나의 관심사나 강점을 소개해 보세요.</span>}</dd></div>
        </dl>
      </article>
      <article className="rf-panel">
        <div className="rf-panel-title"><h2>학력·커리어</h2><span className="rf-panel-caption">BACKGROUND</span></div>
        <dl className="rf-profile-fields">
          <div><dt>학력 및 전공</dt><dd>{text(profile.education) || <span className="rf-missing">미입력</span>}</dd></div>
          <div><dt>경력 및 활동</dt><dd>{text(profile.career) || <span className="rf-missing">미입력</span>}</dd></div>
          <div className="rf-profile-bio"><dt>포트폴리오·외부 링크</dt><dd>{external ? <SafeLink url={external}>{new URL(external).hostname}</SafeLink> : <span className="rf-missing">등록한 링크가 없어요.</span>}</dd></div>
        </dl>
      </article>
    </div>
    <div className="rf-profile-aside">
      <article className="rf-panel">
        <div className="rf-panel-title"><h2>희망 직무</h2><button type="button" className="rf-text-btn" onClick={onEdit}>편집</button></div>
        {profile.roles.length ? <ol className="rf-roles">{profile.roles.map((role, index) => <li key={`${role}-${index}`}><span className="rf-order">{String(index + 1).padStart(2, '0')}</span><strong>{role}</strong>{index === 0 && <span className="rf-priority">1순위</span>}</li>)}</ol>
          : <p className="rf-panel-empty">희망 직무를 추가하면 여기에서 우선순위를 확인할 수 있어요.</p>}
        <p className="rf-panel-tip"><Icon name="info" size={16} />희망 직무를 바꿔도 경험과 역량은 그대로 남아요.</p>
      </article>
      <article className="rf-panel">
        <div className="rf-panel-title"><h2>나의 커리어 기록</h2><span className="rf-panel-caption">LIBRARY</span></div>
        <ul className="rf-library">
          <li><button className="rf-library-link" type="button" onClick={() => onSwitch('experience')}><Icon name="folder" size={17} /><span>저장한 경험</span><strong>{experienceCount}건</strong><Icon name="chevron-right" size={15} /></button></li>
          <li><button className="rf-library-link" type="button" onClick={() => onSwitch('skill')}><Icon name="layers" size={17} /><span>등록한 역량</span><strong>{skillCount}개</strong><Icon name="chevron-right" size={15} /></button></li>
        </ul>
      </article>
    </div>
  </div>
}
function ExperiencePanel({ experiences, skills, onOpen, onAdd }: { experiences: RecordItem[]; skills: RecordItem[]; onOpen: (record: RecordItem) => void; onAdd: () => void }) {
  if (!experiences.length) return <FeatureEmpty icon="folder" title="아직 저장한 경험이 없어요" detail="프로젝트, 협업, 학습에서 배운 점을 STAR 형식으로 정리해 보세요."
    action={<FeatureButton primary icon="plus" onClick={onAdd}>첫 경험 추가</FeatureButton>} />
  return <div className="rf-experience-grid">{experiences.map(experience => {
    const ids = skillIds(experience.data.skillIds)
    const linked = skills.filter(skill => ids.includes(skill.id))
    const summary = [experience.data.result, experience.data.action, experience.data.task, experience.data.situation].map(text).find(value => value.trim())
    const date = dateLabel(experience.data.date)
    const written = STAR.filter(part => text(experience.data[part.key]).trim()).length
    return <button type="button" className="rf-experience-card" key={experience.id} onClick={() => onOpen(experience)} aria-label={`${experience.title} 경험 편집`}>
      <span className="rf-exp-top"><span className="rf-light-icon"><Icon name="folder" size={18} /></span><span className="rf-exp-date">{date || '날짜 미입력'}</span><Icon name="chevron-right" size={17} /></span>
      <strong>{experience.title}</strong>
      {(experience.data.projectRole || experience.data.tools) && <span className="rf-project-meta">
        <Icon name="layers" size={13}/>{[experience.data.projectRole, experience.data.tools].filter(Boolean).join(' · ')}
      </span>}
      <span className="rf-exp-summary">{summary || '상황, 과제, 행동, 결과를 채워 보세요.'}</span>
      <span className="rf-exp-bottom"><span className="rf-star-progress" role="img" aria-label={`STAR 항목 4개 중 ${written}개 작성`}>{STAR.map(part => <span key={part.key} data-filled={Boolean(text(experience.data[part.key]).trim())} aria-hidden="true">{part.letter}</span>)}</span><span className="rf-star-count">{written}/4</span>
        {linked.length > 0 && <span className="rf-exp-linked">역량 {linked.length}개 연결</span>}</span>
      {linked.length > 0 && <span className="rf-exp-tags">{linked.slice(0, 3).map(skill => <span key={skill.id}>{skill.title}</span>)}{linked.length > 3 && <span>+{linked.length - 3}</span>}</span>}
    </button>
  })}</div>
}
function SkillsPanel({ skills, experiences, onOpen, onAdd }: { skills: RecordItem[]; experiences: RecordItem[]; onOpen: (record: RecordItem) => void; onAdd: () => void }) {
  if (!skills.length) return <FeatureEmpty icon="layers" title="아직 등록한 역량이 없어요" detail="나의 기술과 강점을 추가하고, 이를 활용한 경험을 연결해 보세요."
    action={<FeatureButton primary icon="plus" onClick={onAdd}>첫 역량 추가</FeatureButton>} />
  return <div className="rf-skill-grid">{LEVELS.map(level => {
    const items = skills.filter(skill => getLevel(skill.data.level) === level)
    return <section className="rf-skill-column" key={level}>
      <h3><span className={`rf-stage rf-stage-${levelTone(level)}`}><span />{level}</span><span className="rf-count">{items.length}</span></h3>
      {items.length ? items.map(item => {
        const count = experiences.filter(experience => skillIds(experience.data.skillIds).includes(item.id)).length
        return <button type="button" className="rf-skill-card" key={item.id} onClick={() => onOpen(item)} aria-label={`${item.title} 역량과 연결된 경험 보기`}>
          <span className="rf-skill-info"><strong>{item.title}</strong><small>{text(item.data.category) || '분류 없음'}</small></span>
          <span className="rf-skill-evidence"><Icon name="folder" size={14} />경험 {count}개</span><Icon name="chevron-right" size={14} />
        </button>
      }) : <p className="rf-column-empty">이 단계의 역량이 없어요.</p>}
    </section>
  })}</div>
}
export default function CareerPage({ profile, records, save, remove, updateProfile, initialTab, initialId, create, onTabChange }: FeatureProps & {onTabChange?:(label:string)=>void}) {
  const [tab, setTab] = useState<Tab>(() => requestedTab(initialTab))
  const [editor, setEditor] = useState<Editor | null>(null)
  const [notice, setNotice] = useState('')
  const [jumpPending, setJumpPending] = useState(false)
  const tabsRef = useRef<Array<HTMLButtonElement | null>>([])
  const prefix = useId()
  const match = records.find(item => item.id === initialId && (item.kind === 'skill' || item.kind === 'experience'))
  const experiences = records.filter(item => item.kind === 'experience')
  const skills = records.filter(item => item.kind === 'skill')
  useFeatureEntry({ initialTab, initialId, create, match, onMissing: () => setJumpPending(true), onOpen: record => {
    setJumpPending(false)
    const nextTab = record?.kind === 'skill' || record?.kind === 'experience' ? record.kind : requestedTab(initialTab)
    setTab(nextTab)
    if (record || create) setEditor({ kind: nextTab, record })
  } })
  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % TABS.length : event.key === 'ArrowLeft' ? (index + TABS.length - 1) % TABS.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? TABS.length - 1 : -1
    if (next < 0) return
    event.preventDefault()
    setTab(TABS[next].id)
    onTabChange?.(TABS[next].label)
    tabsRef.current[next]?.focus()
  }
  const close = () => setEditor(null)
  const openExperience = (record: RecordItem) => { setTab('experience'); setEditor({ kind: 'experience', record }) }
  const action = tab === 'profile' ? '프로필 편집' : tab === 'experience' ? '경험 추가' : '역량 추가'
  return <section className="rf-page rf-career">
    <FeatureHeader label="MY CAREER" title={TABS.find(option=>option.id===tab)?.label||'Career Profile'} description="희망 직무가 달라져도 사라지지 않는, 나만의 경험과 역량을 쌓아 보세요."
    action={!['portfolio','activity','strengths'].includes(tab) && <FeatureButton primary icon={tab === 'profile' ? 'edit' : 'plus'} onClick={() => setEditor({ kind: tab })}>{action}</FeatureButton>} />
    <div className="rf-tabs" role="tablist" aria-label="커리어 관리 메뉴">
      {TABS.map((option, index) => <button id={`${prefix}-${option.id}`} aria-controls={`${prefix}-${option.id}-panel`} role="tab" type="button" key={option.id}
        ref={element => { tabsRef.current[index] = element }} tabIndex={tab === option.id ? 0 : -1} aria-selected={tab === option.id}
        onKeyDown={event => onTabKey(event, index)} onClick={() => {setTab(option.id);onTabChange?.(option.label)}}><Icon name={option.icon} size={16} />{option.label}</button>)}
    </div>
    {TABS.map(option => <div className="rf-tab-panel" key={option.id} id={`${prefix}-${option.id}-panel`} role="tabpanel" aria-labelledby={`${prefix}-${option.id}`} tabIndex={0} hidden={tab !== option.id}>
      {tab === option.id && (tab === 'profile' ? <ProfilePanel profile={profile} experienceCount={experiences.length} skillCount={skills.length} onEdit={() => setEditor({ kind: 'profile' })} onSwitch={next => {
        setTab(next); tabsRef.current[TABS.findIndex(item => item.id === next)]?.focus()
      }} /> : tab === 'portfolio' ? <PortfolioPanel experiences={experiences}/> : tab === 'activity' ? <ExtraRecords embedded kind="activity" {...{profile,records,save,remove,updateProfile}} /> : tab === 'strengths' ? <ExtraRecords embedded kind="strength" {...{profile,records,save,remove,updateProfile}} /> : tab === 'experience' ? <>
        <div className="rf-panel-heading"><div><h2>Experiences <span className="rf-count">{experiences.length}</span></h2><p>STAR 기록과 프로젝트의 역할·기술·결과를 모아 보세요.</p></div>
          <FeatureButton icon="plus" onClick={()=>setEditor({kind:'experience',project:true})}>프로젝트 추가</FeatureButton></div>
        <ExperiencePanel experiences={experiences} skills={skills} onOpen={openExperience} onAdd={() => setEditor({ kind: 'experience' })} />
      </> : <>
        <div className="rf-panel-heading"><div><h2>Skills <span className="rf-count">{skills.length}</span></h2><p>직접 설정한 숙련 상태를 보고, 각 역량을 활용한 경험을 확인하세요.</p></div></div>
        <SkillsPanel skills={skills} experiences={experiences} onOpen={record => setEditor({ kind: 'skill', record })} onAdd={() => setEditor({ kind: 'skill' })} />
      </>)}
    </div>)}
    <div className="rf-status" role="status">{jumpPending ? '요청한 커리어 기록이 아직 표시되지 않았어요. 보관함에서 다른 기록을 확인할 수 있어요.' : notice}</div>
    {editor?.kind === 'profile' && <ProfileEditor profile={profile} updateProfile={updateProfile} onClose={close} onNotice={setNotice} />}
    {editor?.kind === 'experience' && <ExperienceEditor key={editor.record?.id ?? 'new-experience'} record={editor.record} skills={skills} project={editor.project} save={save} remove={remove} onClose={close} onNotice={setNotice} />}
    {editor?.kind === 'skill' && <SkillEditor key={editor.record?.id ?? 'new-skill'} record={editor.record} experiences={experiences} skills={skills} save={save} remove={remove} onClose={close} onNotice={setNotice} onOpenExperience={openExperience} />}
  </section>
}
