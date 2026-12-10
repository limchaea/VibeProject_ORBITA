import {Address,Navigate,Workspace} from '../lib/types'
import {today,asDate} from '../lib/dates'
import {Brand,Icon} from './Icon'
import {useState} from 'react'
import {APP_NAME,BRAND_LINE} from '../lib/brand'
interface Props extends Workspace {address:Address;navigate:Navigate;mobile:boolean;close:()=>void}
export function Sidebar({profile,records,address,navigate,mobile,close}:Props){
 const normalizeTab=(tab?:string)=>({프로필:'profile','경험 보관함':'experience','역량 매트릭스':'skill','포트폴리오 자료':'portfolio','관심 공고 분석':'job-fit',profile:'profile',experience:'experience',Experiences:'experience',skill:'skill',portfolio:'portfolio',activity:'activity','Activity Log':'activity',strengths:'strengths','Core Strengths':'strengths','Job Fit':'job-fit','Career Profile':'profile','Experience Vault':'experience','Skills Matrix':'skill',Skills:'skill',Portfolio:'portfolio'} as Record<string,string>)[tab||'']||tab||''
 function item(page:Address['page'],icon:string,label:string,tab?:string,count?:number){
  const active=address.page===page&&(tab?normalizeTab(tab)===(normalizeTab(address.tab)||'profile'):!address.tab)
  return <button className={`nav-item ${active?'selected':''}`} aria-current={active?'page':undefined} onClick={()=>{navigate(page,tab?{tab}:{});close()}}>
    <Icon name={icon} size={18}/><span>{label}</span>{!!count&&<small>{count}</small>}
  </button>
 }
 return <>{mobile&&<button className="side-scrim" aria-label="메뉴 닫기" onClick={close}/>}
 <aside className={`sidebar ${mobile?'mobile-open':''}`}>
 <button className="brand-home" aria-label={`${APP_NAME} 홈`} onClick={()=>{navigate('home');close()}}><Brand/><span>{BRAND_LINE}</span></button>
 <nav className="side-nav"><div className="nav-group"><div className="nav-caption">WORKSPACE</div>
  {item('home','grid','Home')}{item('todos','todo','My Tasks',undefined,records.filter(r=>r.kind==='todo'&&!r.data.done).length)}{item('calendar','calendar','Calendar')}{item('notes','note','Notes')}</div>
  <div className="nav-group"><div className="nav-caption">MY CAREER</div>{item('career','profile','Career Profile','profile')}{item('career','folder','Experiences','experience')}{item('career','skill','Skills','skill')}{item('career','sparkles','Core Strengths','strengths')}{item('career','flag','Activity Log','activity')}{item('career','archive','Portfolio','portfolio')}</div>
  <div className="nav-group"><div className="nav-caption">APPLICATIONS</div>{item('applications','board','Applications')}{item('applications','target','Job Fit','Job Fit')}</div>
  <div className="nav-group"><div className="nav-caption">OUR ORBIT</div>{item('orbit','profile','Friends')}{item('orbit','sparkles','Study Groups','groups')}{item('orbit','calendar','Shared Calendar','calendar')}</div>
 </nav>
 <div className="sidebar-bottom">{item('settings','settings','Settings')}
 <button className="account-tile" onClick={()=>{navigate('settings');close()}}><span className="avatar">{profile.name.slice(-2,-1)||profile.name[0]}</span><span><b>{profile.name}</b><small>{profile.isDemo?'체험 워크스페이스':'개인 워크스페이스'}</small></span><Icon name="down" size={13}/></button></div>
 </aside></>
}
export function Topbar({address,label,openMenu,onAgenda,onCalendar}:{address:Address;label:string;openMenu:()=>void;onAgenda:()=>void;onCalendar:()=>void}){
 return <header className="topbar"><button className="icon-btn mobile-menu" onClick={openMenu} aria-label="메뉴 열기"><Icon name="menu"/></button>
 <div className="breadcrumb"><Icon name="panel" size={15}/><span className="crumb-brand">{APP_NAME}</span><i>/</i><b>{label}</b></div>
 <div className="topbar-actions"><button className="topbar-date" onClick={onCalendar}><Icon name="calendar" size={14}/>{asDate(today()).toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'long'})}</button><i/>
 <button className="icon-btn notify" aria-label="예정 일정 확인" onClick={onAgenda}><Icon name="bell" size={18}/><span/></button></div></header>
}
export function QuickAdd({onPick}:{onPick:(kind:string)=>void}){
 const [open,setOpen]=useState(false)
 return <div className="quick-add"><button className="btn primary" aria-expanded={open} onClick={()=>setOpen(!open)}><Icon name="plus" size={16}/>빠른 추가<Icon name="down" size={12}/></button>
 {open&&<><button className="menu-dismiss" aria-label="빠른 추가 닫기" onClick={()=>setOpen(false)}/><div className="quick-menu">{[['todo','todo','할 일'],['event','calendar','개인 일정'],['experience','folder','경험'],['application','briefcase','지원 건']].map(([k,i,t])=><button key={k} onClick={()=>{setOpen(false);onPick(k)}}><Icon name={i} size={16}/>{t} 추가</button>)}</div></>}</div>
}
