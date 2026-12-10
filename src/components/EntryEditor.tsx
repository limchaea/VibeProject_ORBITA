import { useState } from 'react'
import { Editor,RecordItem,WorkspaceProps } from '../lib/types'
import { today } from '../lib/dates'
import { Modal } from './Modal'
import { AsyncForm } from './UI'
import { Icon } from './Icon'
export function EntryEditor({editor,onClose,save,remove,records}:{editor:NonNullable<Editor>;onClose:()=>void}&Pick<WorkspaceProps,'save'|'remove'|'records'>){
 const item=editor.item,d=item?.data||{},isTodo=editor.kind==='todo'
 const [title,setTitle]=useState(item?.title||'')
 const [date,setDate]=useState((isTodo?d.due:d.date)||editor.date||today())
 const [priority,setPriority]=useState(d.priority||'보통')
 const [app,setApp]=useState(d.applicationId||0)
 const [category,setCategory]=useState(d.category||'개인')
 const [time,setTime]=useState(d.time||'')
 const [memo,setMemo]=useState(d.memo||'')
 return <Modal title={`${isTodo?'할 일':'개인 일정'} ${item?'수정':'추가'}`} onClose={onClose}>
  <AsyncForm onClose={onClose} onDelete={item?()=>remove(item.id):undefined} submit={async()=>{
   if(!title.trim())throw Error('제목을 입력해 주세요.')
   const data=isTodo?{done:!!d.done,priority,due:date,applicationId:app||null}:{date,time,category,memo}
   await save({kind:editor.kind,title:title.trim(),data},item?.id)
  }}><label className="field">{isTodo?'어떤 일을 할까요?':'일정 이름'}<input required maxLength={150} value={title} onChange={e=>setTitle(e.target.value)} placeholder={isTodo?'예: 포트폴리오 소개 문장 정리':'예: 커리어 스터디'}/></label>
   <div className="form-grid"><label className="field">{isTodo?'마감일':'날짜'}<input type="date" required={!isTodo} value={date} onChange={e=>setDate(e.target.value)}/></label>
   {isTodo?<label className="field">우선순위<select value={priority} onChange={e=>setPriority(e.target.value)}>{['높음','보통','낮음'].map(p=><option key={p}>{p}</option>)}</select></label>
    :<label className="field">시간<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>}</div>
   {isTodo?<label className="field">관련 지원 건<select value={app} onChange={e=>setApp(+e.target.value)}><option value={0}>연결하지 않음</option>{records.filter(i=>i.kind==='application').map(r=><option key={r.id} value={r.id}>{r.data.company} · {r.data.role}</option>)}</select></label>
    :<><label className="field">일정 분류<select value={category} onChange={e=>setCategory(e.target.value)}>{['개인','학습','면접','마감'].map(c=><option key={c}>{c}</option>)}</select></label>
    <label className="field">메모<textarea value={memo} onChange={e=>setMemo(e.target.value)} placeholder="필요한 내용을 남겨 보세요." rows={3}/></label></>}
   <p className="form-tip"><Icon name="calendar" size={14}/> 저장한 날짜는 캘린더에 함께 표시돼요. (한국 시간)</p>
  </AsyncForm></Modal>
}
export function GoalEditor({value,onSave,onClose}:{value:string;onSave:(v:string)=>Promise<void>;onClose:()=>void}){
 const [v,set]=useState(value)
 return <Modal title="오늘의 커리어 목표" onClose={onClose}><AsyncForm onClose={onClose} submit={()=>onSave(v.trim())}>
  <label className="field">오늘 이루고 싶은 한 가지<input maxLength={140} required value={v} onChange={e=>set(e.target.value)} placeholder="작은 목표를 적어 보세요"/></label>
 </AsyncForm></Modal>
}
export function RecordButton({item,onClick}:{item:RecordItem;onClick:()=>void}){return <button className="text-btn" onClick={onClick}>{item.title}<Icon name="right" size={14}/></button>}
