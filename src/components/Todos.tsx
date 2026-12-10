import { useRef,useState } from 'react'
import { RecordItem,WorkspaceProps } from '../lib/types'
import { today,shortDate } from '../lib/dates'
import { Icon } from './Icon'
import { Empty,PageTitle,SectionTitle } from './UI'
import { Modal } from './Modal'
interface TodoProps extends Pick<WorkspaceProps,'records'|'save'|'remove'> {edit:(item?:RecordItem)=>void;full?:boolean;open:()=>void}
export function Todos({records,save,remove,edit,full,open}:TodoProps){
 const items=records.filter(r=>r.kind==='todo'&&(full||!r.data.due||r.data.due===today()||(!r.data.done&&r.data.due<today())))
 const done=items.filter(t=>t.data.done).length
 const [filter,setFilter]=useState('전체'),[busy,setBusy]=useState<number|null>(null),[error,setError]=useState('')
 const [search,setSearch]=useState('')
 const touch=useRef({x:0,y:0})
 const [deleting,setDeleting]=useState<RecordItem|null>(null)
 let list=items.filter(i=>(!full||filter==='전체'||(filter==='완료')===!!i.data.done)&&i.title.includes(search))
 list=list.sort((a,b)=>Number(!!a.data.done)-Number(!!b.data.done)||(a.data.due||'9999').localeCompare(b.data.due||'9999'))
 if(!full)list=list.slice(0,4)
 const add=<button className={full?'btn primary':'icon-btn small bordered'} onClick={()=>edit()} aria-label="할 일 추가"><Icon name="plus" size={16}/>{full&&'할 일 추가'}</button>
 const toggle=async(item:RecordItem)=>{if(busy!==null)return;setBusy(item.id);setError('');try{await save({...item,data:{...item.data,done:!item.data.done}},item.id)}catch(e){setError((e as Error).message)}finally{setBusy(null)}}
 return <>{full&&<PageTitle title="My Tasks" sub="작은 실천을 모아, 오늘의 목표에 가까워져요." action={add}/>}
 <section className={`tile todo-tile ${full?'full-todos':''}`}>
  <SectionTitle label="TO-DO LIST" title={full?'할 일 목록':'오늘의 할 일'} icon="todo" tone="green" action={full?<span className="count-pill">{items.length}개</span>:add}/>
  {full&&<div className="list-controls"><div className="tabs">{['전체','진행 중','완료'].map(f=><button key={f} className={f===filter?'active':''} onClick={()=>setFilter(f)}>{f} <small>{f==='전체'?items.length:f==='완료'?done:items.length-done}</small></button>)}</div>
  <label className="search-field"><Icon name="search" size={16}/><input placeholder="할 일 검색" value={search} onChange={e=>setSearch(e.target.value)}/></label></div>}
  <div className="todo-rows">{list.map(t=><div key={t.id} className={`todo-row ${t.data.done?'done':''}`} onTouchStart={e=>{touch.current={x:e.touches[0].clientX,y:e.touches[0].clientY}}} onTouchEnd={e=>{const point=e.changedTouches[0];if(touch.current.x-point.clientX>70&&Math.abs(touch.current.y-point.clientY)<35)setDeleting(t)}}>
   <button className="checkbox" role="checkbox" aria-checked={!!t.data.done} aria-label={`${t.title} 완료`} disabled={busy!==null} onClick={()=>void toggle(t)}>{t.data.done&&<Icon name="check" size={13}/>}</button>
   <button className="todo-label" onClick={()=>edit(t)}><span>{t.title}</span>{full&&<small>{t.data.due===today()?'오늘 마감':shortDate(t.data.due)}{t.data.applicationId?' · 지원 건 연결':''}</small>}</button>
   <span className={`badge ${t.data.done?'gray':t.data.priority==='높음'?'red':t.data.priority==='낮음'?'blue':'amber'}`}>{t.data.done?'완료':t.data.priority||'보통'}</span>
  </div>)}</div>
  {!list.length&&<Empty text={items.length?'조건에 맞는 할 일이 없어요.':'아직 등록한 할 일이 없어요.'} action="할 일 추가" onClick={()=>edit()}/>}
  {error&&<p className="error-note">{error}</p>}
  {!full&&<div className="todo-summary"><span>완료 <b>{done}</b> / {items.length}</span><div className="tiny-track"><i style={{width:`${items.length?done/items.length*100:0}%`}}/></div><button className="text-btn" onClick={open}>전체 보기<Icon name="right" size={12}/></button></div>}
 </section>{deleting&&<Modal title="할 일을 삭제할까요?" onClose={()=>{if(busy===null)setDeleting(null)}}>
 <p className="muted">‘{deleting.title}’이 할 일 목록과 캘린더에서 삭제돼요.</p>
 {error&&<p className="error-note" role="alert">{error}</p>}
 <div className="modal-footer"><button className="btn" disabled={busy!==null} onClick={()=>setDeleting(null)}>취소</button>
 <button className="btn primary" disabled={busy!==null} onClick={async()=>{setBusy(deleting.id);setError('');try{await remove(deleting.id);setDeleting(null)}catch(e){setError((e as Error).message)}finally{setBusy(null)}}}>삭제 확인</button></div>
 </Modal>}</>
}
