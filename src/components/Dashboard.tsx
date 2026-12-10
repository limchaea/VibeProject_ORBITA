import {useState} from 'react'
import type {WorkspaceProps,Navigate,RecordItem,Editor} from '../lib/types'
import {today,schedules,Schedule,daysBetween,asDate,categoryColor} from '../lib/dates'
import {APP_NAME, BRAND_LINE} from '../lib/brand'
import {Icon} from './Icon'
import {SectionTitle,Empty} from './UI'
import {Calendar} from './Calendar'
import {Todos} from './Todos'
import {ProgressTile} from './ProgressTile'
import {GoalEditor} from './EntryEditor'
import {DashboardOverview} from './DashboardOverview'

export function Upcoming({events,onEdit,open}:{events:Schedule[];onEdit:(e:Schedule)=>void;open:()=>void}){
  const list=events.filter(e=>e.date>=today()&&e.item.kind!=='todo').sort((a,b)=>a.date.localeCompare(b.date)).slice(0,3)
  return <section className="tile upcoming-tile">
    <SectionTitle label="UPCOMING" title="다가오는 일정" icon="clock" tone="orange" action={
      <button className="icon-btn mini" onClick={open} aria-label="전체 일정"><Icon name="upRight" size={15}/></button>}/>
    <div className="upcoming-list">{list.map(e=>{
      const n=daysBetween(e.date), d=asDate(e.date)
      return <button key={e.key} className="upcoming-row" onClick={()=>onEdit(e)}>
        <span className={`date-block ${categoryColor(e.category)}`}>
          <small>{d.toLocaleString('en-US',{month:'short'}).toUpperCase()}</small><b>{d.getDate()}</b>
        </span>
        <span className="upcoming-desc"><span className="event-kicker">
          <span className={`category-text ${categoryColor(e.category)}`}>{e.category}</span>
          <span className="d-day">{n===0?'D-DAY':`D-${n}`}</span></span>
          <strong>{e.title}</strong><small>{e.time?`${e.time} · `:''}{e.detail}</small>
        </span>
      </button>
    })}</div>
    {!list.length&&<Empty text="다가오는 일정이 없어요." action="캘린더 열기" onClick={open}/>}
  </section>
}
function DailyFocus({goal,edit,records,navigate}:{goal:string;edit:()=>void;records:RecordItem[];navigate:Navigate}){
  const unfinished=records.find(r=>r.kind==='experience'&&!r.data.result?.trim())
  return <section className="tile focus-tile">
    <SectionTitle title="오늘의 포커스" label="DAILY FOCUS" icon="target" action={
      <button className="icon-btn mini" onClick={edit} aria-label="오늘의 목표 수정"><Icon name="edit" size={15}/></button>}/>
    <button className="focus-box" onClick={edit}>
      <span className="focus-kicker"><Icon name="flag" size={12}/>오늘의 목표</span>
      <strong>{goal || '오늘의 커리어 목표를 설정해 보세요'}</strong>
    </button>
    <button className="next-link" onClick={()=>navigate('career',{tab:'경험 보관함',id:unfinished?.id,create:!unfinished})}>
      <span><span className="next-prefix"><Icon name="sparkles" size={13}/> NEXT STEP</span>
      {unfinished?'아직 작성하지 않은 경험에 성과 더하기':'오늘의 새로운 경험 기록하기'}</span><Icon name="arrow" size={15}/>
    </button>
  </section>
}
interface Props extends WorkspaceProps {
  navigate:Navigate;setEditor:(v:Editor)=>void;onSchedule:(e:Schedule)=>void;quick:React.ReactNode
}
export function Dashboard({profile,records,save,remove,updateProfile,navigate,setEditor,onSchedule,quick}:Props){
  const [goal,setGoal]=useState(false)
  const events=schedules(records)
  const name=profile.name.length===3&&/^[가-힣]{3}$/.test(profile.name)?profile.name.slice(1):profile.name
  return <div className="orbit-home">
    <header className="home-heading">
      <div><span className="home-eyebrow"><i/>PERSONAL WORKSPACE</span>
        <h1>반가워요, {name}님<span className="greeting-star" aria-hidden="true">✦</span></h1>
        <p>나만의 궤도를 따라, 오늘도 한 걸음 성장해요.</p></div>
      {quick}
    </header>
    <DashboardOverview profile={profile} records={records} navigate={navigate}/>
    <div className="orbit-middle">
      <Todos records={records} save={save} remove={remove} edit={item=>setEditor({kind:'todo',item})}
        open={()=>navigate('todos')}/>
      <Upcoming events={events} onEdit={onSchedule} open={()=>navigate('calendar')}/>
      <Calendar events={events} onEdit={onSchedule} add={date=>setEditor({kind:'event',date})}/>
    </div>
    <div className="orbit-lower">
      <ProgressTile profile={profile} records={records} navigate={navigate}/>
      <DailyFocus goal={profile.goal} edit={()=>setGoal(true)} records={records} navigate={navigate}/>
    </div>
    <footer className="dashboard-footer"><span className="footer-brand">{APP_NAME}</span>
      <span>{BRAND_LINE}</span>{profile.isDemo&&<span className="demo-foot">체험용 예시 데이터</span>}
    </footer>
    {goal&&<GoalEditor value={profile.goal} onSave={goal=>updateProfile({goal})} onClose={()=>setGoal(false)}/>}
  </div>
}
