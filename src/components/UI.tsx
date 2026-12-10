import { useState } from 'react'
import { Icon } from './Icon'
export function SectionTitle({label,title,icon,tone='blue',action}:{label:string;title:string;icon:string;tone?:string;action?:React.ReactNode}){
 return <div className="section-head"><div className={`section-icon ${tone}`}><Icon name={icon} size={19}/></div>
  <div className="section-names"><h2>{title}</h2><span className="eyebrow">{label}</span></div>{action&&<div className="section-action">{action}</div>}</div>
}
export function PageTitle({title,sub,action}:{title:string;sub:string;action?:React.ReactNode}){
 return <div className="page-title"><div><h1>{title}</h1><p>{sub}</p></div>{action}</div>
}
export function Empty({text,action,onClick}:{text:string;action?:string;onClick?:()=>void}){
 return <div className="empty-state"><Icon name="folder" size={28}/><p>{text}</p>{action&&<button className="btn" onClick={onClick}>{action}</button>}</div>
}
export function AsyncForm({submit,children,submitText='저장하기',onClose,onDelete}:{submit:()=>Promise<void>;children:React.ReactNode;submitText?:string;onClose:()=>void;onDelete?:()=>Promise<void>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(false)
 async function run(fn:()=>Promise<void>){if(busy)return;setBusy(true);setError('');try{await fn();onClose()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <form className="edit-form" aria-busy={busy} onSubmit={e=>{e.preventDefault();void run(submit)}}>
  {children}{error&&<p className="error-note" role="alert">{error}</p>}
  {confirm&&<p className="confirm-note">이 기록을 삭제할까요? 삭제한 기록은 복구할 수 없어요.</p>}
  <div className="modal-footer">{onDelete&&<button type="button" className="text-btn danger" disabled={busy} onClick={()=>confirm?void run(onDelete):setConfirm(true)}><Icon name="trash" size={15}/>{confirm?'삭제 확인':'삭제'}</button>}
  <button type="button" className="btn" disabled={busy} onClick={onClose}>취소</button><button className="btn primary" disabled={busy}>{busy?'저장 중…':submitText}</button></div>
 </form>
}
