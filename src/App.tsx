import {lazy,Suspense,useEffect,useState} from 'react'
import {Address,Editor,Page,Navigate} from './lib/types'
import {Schedule,schedules,today,shortDate} from './lib/dates'
import {useWorkspace} from './lib/store'
import {Sidebar,Topbar,QuickAdd} from './components/Shell'
import {Brand,Icon} from './components/Icon'
const Dashboard=lazy(()=>import('./components/Dashboard').then(m=>({default:m.Dashboard})))
const Calendar=lazy(()=>import('./components/Calendar').then(m=>({default:m.Calendar})))
const Todos=lazy(()=>import('./components/Todos').then(m=>({default:m.Todos})))
const EntryEditor=lazy(()=>import('./components/EntryEditor').then(m=>({default:m.EntryEditor})))
const ExtraRecords=lazy(()=>import('./components/ExtraRecords').then(m=>({default:m.ExtraRecords})))
const Settings=lazy(()=>import('./components/Settings').then(m=>({default:m.Settings})))
import {Modal} from './components/Modal'
const CareerPage=lazy(()=>import('./features/CareerPage'))
const ApplicationsPage=lazy(()=>import('./features/ApplicationsPage'))
import './index.css'
import {APP_NAME} from './lib/brand'
const NotesPage=lazy(()=>import('./components/NotesPage').then(m=>({default:m.NotesPage})))
const OurOrbit=lazy(()=>import('./features/OurOrbit'))
const labels:Record<Page,string>={home:'Home',todos:'My Tasks',calendar:'Calendar',notes:'Notes',career:'My Career',applications:'Applications',strength:'Core Strengths',activity:'Activity Log',settings:'Settings',orbit:'OUR ORBIT'}
const tabLabels:Record<string,string>={'프로필':'Career Profile','경험 보관함':'Experiences','역량 매트릭스':'Skills','포트폴리오 자료':'Portfolio','관심 공고 분석':'Job Fit',profile:'Career Profile',experience:'Experiences',skill:'Skills',strengths:'Core Strengths','Core Strengths':'Core Strengths',activity:'Activity Log','Activity Log':'Activity Log',portfolio:'Portfolio',groups:'Study Groups',calendar:'Shared Calendar'}
function readAddress():Address{
 try{const [page,tab]=decodeURIComponent(location.hash.slice(1)).split('/');return {page:Object.prototype.hasOwnProperty.call(labels,page)?page as Page:'home',tab}}
 catch{return {page:'home'}}
}
export default function App(){
 const {workspace,save,remove,updateProfile,reload,error,setError}=useWorkspace()
 const [address,setAddress]=useState<Address>(readAddress),[mobile,setMobile]=useState(false)
 const [editor,setEditor]=useState<Editor>(null),[agenda,setAgenda]=useState(false)
 const navigate:Navigate=(page,options={})=>{
  const a={page,...options};setAddress(a);setMobile(false);setAgenda(false);setEditor(null)
  history.pushState(a,'',`#${page}${a.tab?'/'+encodeURIComponent(a.tab):''}`);window.scrollTo(0,0)
 }
 useEffect(()=>{const fn=()=>{setAddress(readAddress());setEditor(null);setAgenda(false);setMobile(false)}
  window.addEventListener('popstate',fn);return()=>window.removeEventListener('popstate',fn)
 },[])
 useEffect(()=>{document.title=`${tabLabels[address.tab||'']||labels[address.page]} · ${APP_NAME}`},[address.page,address.tab])
 useEffect(()=>{if(!mobile)return;const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')setMobile(false)};document.addEventListener('keydown',fn);return()=>document.removeEventListener('keydown',fn)},[mobile])
 if(!workspace)return <div className="loadingScreen"><Brand/>{error?<><p role="alert">{error}</p><button className="btn primary" onClick={()=>{setError('');reload().catch(e=>setError(e.message))}}>다시 불러오기</button></>:<p>나의 워크스페이스를 불러오고 있어요…</p>}</div>
 const data={...workspace,save,remove,updateProfile}
 const onSchedule=(s:Schedule)=>{setAgenda(false);if(s.item.kind==='application')navigate('applications',{id:s.item.id});else setEditor({kind:s.item.kind==='todo'?'todo':'event',item:s.item})}
 const quick=<QuickAdd onPick={kind=>{if(kind==='todo'||kind==='event')setEditor({kind});else if(kind==='experience')navigate('career',{tab:'경험 보관함',create:true});else navigate('applications',{create:true})}}/>
 const upcoming=schedules(workspace.records).filter(x=>x.date>=today())
 const key=address.page+(address.tab||'')+(address.id||'')+(address.create?'create':'')
 return <div className="appShell"><a className="skipMain" href="#main-content">본문으로 이동</a>
 <Sidebar {...workspace} address={address} navigate={navigate} mobile={mobile} close={()=>setMobile(false)}/>
 <div className="workspaceMain"><Topbar address={address} label={tabLabels[address.tab||'']||labels[address.page]} openMenu={()=>setMobile(true)} onAgenda={()=>setAgenda(true)} onCalendar={()=>navigate('calendar')}/>
 <main id="main-content" className="workspaceContent" key={key}>
 <Suspense fallback={<p className="muted" role="status">화면을 불러오는 중…</p>}>
 {address.page==='home'&&<Dashboard {...data} navigate={navigate} setEditor={setEditor} onSchedule={onSchedule} quick={quick}/>}
 {address.page==='todos'&&<Todos {...data} full edit={item=>setEditor({kind:'todo',item})} open={()=>navigate('todos')}/>}
 {address.page==='calendar'&&<Calendar full events={schedules(workspace.records)} add={date=>setEditor({kind:'event',date})} onEdit={onSchedule}/>}
 {address.page==='career'&&<CareerPage {...data} initialTab={address.tab} initialId={address.id} create={address.create} onTabChange={tab=>navigate('career',{tab})}/>}
 {address.page==='applications'&&<ApplicationsPage {...data} refresh={reload} initialTab={address.tab} initialId={address.id} create={address.create}/>}
 {(address.page==='activity'||address.page==='strength')&&<ExtraRecords {...data} kind={address.page}/>}
 {address.page==='notes'&&<NotesPage key={workspace.workspaceId}/>}
 {address.page==='settings'&&<Settings profile={workspace.profile} navigate={navigate} refresh={reload}/>}
 {address.page==='orbit'&&(!workspace.profile.isDemo?<OurOrbit tab={address.tab} name={workspace.profile.name}/>:<div className="tile orbitLoginGate"><h2>로그인 후 이용할 수 있어요</h2><p className="muted">OUR ORBIT은 Firebase 계정과 연결된 친구 및 스터디 기능이에요. 계정으로 로그인한 뒤 다시 열어 주세요.</p><button className="btn primary" onClick={()=>navigate('settings')}>계정 설정</button></div>)}
 </Suspense></main></div>
 {editor&&<Suspense fallback={null}><EntryEditor editor={editor} {...data} onClose={()=>setEditor(null)}/></Suspense>}
 {agenda&&<Modal title="예정 일정 알림" onClose={()=>setAgenda(false)}><p className="muted">워크스페이스에 등록된 가까운 일정이에요. 자동 발송 알림은 연결되어 있지 않아요.</p>
 <div className="agendaList">{upcoming.slice(0,6).map(e=><button className="dayEvent" key={e.key} onClick={()=>onSchedule(e)}><span className="badge blue">{e.category}</span><span>{e.title}<small>{shortDate(e.date)} {e.time}</small></span><Icon name="right" size={14}/></button>)}{!upcoming.length&&<p className="muted">예정된 일정이 없어요.</p>}</div>
 <button className="btn" onClick={()=>navigate('calendar')}>캘린더 열기<Icon name="arrow" size={14}/></button></Modal>}
 </div>
}
