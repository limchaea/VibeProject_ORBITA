import {useState} from 'react'
import {Schedule,asDate,categoryColor,shortDate,today} from '../lib/dates'
import {Icon} from './Icon'
import {SectionTitle,PageTitle,Empty} from './UI'
import {Modal} from './Modal'
interface CalendarProps {events:Schedule[];onEdit:(s:Schedule)=>void;add:(date:string)=>void;full?:boolean}
export function Calendar({events,onEdit,add,full=false}:CalendarProps){
 const now=today()
 const [month,setMonth]=useState(now.slice(0,7)+'-01'),[selected,setSelected]=useState(now),[detail,setDetail]=useState(false)
 const date=asDate(month),y=date.getFullYear(),m=date.getMonth()
 const start=date.getDay(),days=new Date(y,m+1,0).getDate()
 const weeks=Math.ceil((start+days)/7)
 function move(n:number){const v=new Date(y,m+n,1);setMonth(`${v.getFullYear()}-${String(v.getMonth()+1).padStart(2,'0')}-01`)}
 const selectedList=events.filter(e=>e.date===selected)
 const detailList=<div className="day-details"><div className="date-detail-heading"><strong>{shortDate(selected)} 일정</strong><span>{selectedList.length}개</span></div>
 {selectedList.length?selectedList.map(e=><button className="day-event" key={e.key} onClick={()=>{setDetail(false);onEdit(e)}}><span className={`badge ${categoryColor(e.category)}`}>{e.category}</span><span>{e.title}<small>{e.time||'종일'} · {e.detail}</small></span><Icon name="right" size={14}/></button>):<Empty text="이날은 등록된 일정이 없어요."/>}
 <button className="btn add-day" onClick={()=>{setDetail(false);add(selected)}}><Icon name="plus" size={15}/>이 날짜에 일정 추가</button></div>
 return <>{full&&<PageTitle title="Calendar" sub="할 일과 지원 일정, 개인 일정을 한곳에서 관리하세요." action={<button className="btn primary" onClick={()=>add(selected)}><Icon name="plus" size={16}/>일정 추가</button>}/>}
 <section className={`tile calendar-tile ${full?'large-calendar':''}`}>
 <SectionTitle label="MY CALENDAR" title="Calendar" icon="calendar" tone="purple" action={<button className="today-btn" onClick={()=>{setMonth(now.slice(0,7)+'-01');setSelected(now);if(!full)setDetail(true)}}>오늘</button>}/>
 <div className="month-switch"><b>{y}년 {m+1}월</b><div><button className="icon-btn mini" onClick={()=>move(-1)} aria-label="이전 달"><Icon name="left" size={14}/></button><button className="icon-btn mini" onClick={()=>move(1)} aria-label="다음 달"><Icon name="right" size={14}/></button></div></div>
 <div className="calendar-grid">{'일월화수목금토'.split('').map(x=><span className="day-name" key={x}>{x}</span>)}
 {Array.from({length:weeks*7},(_,i)=>{const d=new Date(y,m,i-start+1),v=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
 const ds=events.filter(e=>e.date===v)
 return <button className={`calendar-day ${d.getMonth()!==m?'off':''} ${v===now?'current':''} ${full&&selected===v?'selected':''}`} key={v} aria-label={`${shortDate(v)} 일정 ${ds.length}개`} onClick={()=>{setSelected(v);if(!full)setDetail(true)}}>
 <span>{d.getDate()}</span><div className="event-dots">{ds.slice(0,full?2:3).map(e=><i key={e.key} className={categoryColor(e.category)}>{full?e.title:''}</i>)}</div></button>})}</div>
 {full&&detailList}</section>
 {detail&&<Modal title={`${shortDate(selected)} · 일정 확인`} onClose={()=>setDetail(false)}>{detailList}</Modal>}</>
}
