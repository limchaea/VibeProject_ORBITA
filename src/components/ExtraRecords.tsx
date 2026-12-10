import {useState} from 'react'
import {WorkspaceProps,RecordItem,Page} from '../lib/types'
import {PageTitle,AsyncForm,Empty} from './UI'
import {Icon} from './Icon'
import {Modal} from './Modal'
import {today,shortDate} from '../lib/dates'
export function ExtraRecords({kind,records,save,remove}:{kind:'strength'|'activity'}&WorkspaceProps){
 const [edit,setEdit]=useState<RecordItem|'new'|null>(null)
 const isStrength=kind==='strength',name=isStrength?'핵심 강점':'활동 기록',list=records.filter(r=>r.kind===kind)
 return <><PageTitle title={name} sub={isStrength?'나를 설명하는 강점을 구체적인 경험과 연결하세요.':'교육, 자격증, 대외활동 등 내가 걸어온 과정을 기록하세요.'} action={<button className="btn primary" onClick={()=>setEdit('new')}><Icon name="plus" size={16}/>{isStrength?'강점':'활동'} 추가</button>}/>
 <div className="section-label">{isStrength?'CORE STRENGTHS':'ACTIVITY LOG'}<span>{list.length}개의 기록</span></div>
 <div className="extra-grid">{list.map(r=><button className="tile extra-record" key={r.id} onClick={()=>setEdit(r)}><div className={`section-icon ${isStrength?'purple':'green'}`}><Icon name={isStrength?'sparkles':'flag'}/></div>
 <small>{isStrength?'나의 강점':r.data.category}</small><h2>{r.title}</h2><p>{r.data.description||'설명을 추가해 주세요.'}</p><div className="extra-record-foot">{isStrength?`연결된 경험 ${r.data.experienceIds?.length||0}개`:shortDate(r.data.date)}<Icon name="edit" size={14}/></div></button>)}</div>
 {!list.length&&<section className="tile"><Empty text={`아직 등록한 ${name}이 없어요.`} action={`첫 ${isStrength?'강점':'활동'} 기록하기`} onClick={()=>setEdit('new')}/></section>}
 {edit&&<ExtraEditor item={edit==='new'?undefined:edit} kind={kind} records={records} save={save} remove={remove} onClose={()=>setEdit(null)}/>}</>
}
function ExtraEditor({item,kind,records,save,remove,onClose}:{item?:RecordItem;kind:'strength'|'activity';onClose:()=>void}&Pick<WorkspaceProps,'save'|'remove'|'records'>){
 const [title,setTitle]=useState(item?.title||''),[description,setDesc]=useState(item?.data.description||'')
 const [category,setCategory]=useState(item?.data.category||'교육'),[date,setDate]=useState(item?.data.date||today())
 const [ids,setIds]=useState<number[]>(item?.data.experienceIds||[])
 const exp=records.filter(r=>r.kind==='experience')
 return <Modal title={`${kind==='strength'?'핵심 강점':'활동 기록'} ${item?'수정':'추가'}`} onClose={onClose}>
 <AsyncForm onClose={onClose} onDelete={item?()=>remove(item.id):undefined} submit={async()=>{
 if(!title.trim())throw Error('이름을 입력해 주세요.')
 await save({kind,title:title.trim(),data:kind==='strength'?{description,experienceIds:ids}:{category,date,description}},item?.id)
 }}><label className="field">{kind==='strength'?'강점 이름':'활동 이름'}<input value={title} required maxLength={120} onChange={e=>setTitle(e.target.value)} placeholder={kind==='strength'?'예: 문제 해결':'예: 사용자 경험 디자인 스터디'}/></label>
 {kind==='activity'&&<div className="form-grid"><label className="field">활동 분류<select value={category} onChange={e=>setCategory(e.target.value)}>{['교육','자격증','스터디','세미나','공모전','대외활동','봉사활동','기타'].map(c=><option key={c}>{c}</option>)}</select></label><label className="field">활동 날짜<input required type="date" value={date} onChange={e=>setDate(e.target.value)}/></label></div>}
 <label className="field">{kind==='strength'?'강점의 근거':'내용 및 성과'}<textarea rows={4} value={description} onChange={e=>setDesc(e.target.value)}/></label>
 {kind==='strength'&&<fieldset className="form-fieldset"><legend>연결할 경험</legend>{exp.length?exp.map(r=><label className="check-label" key={r.id}><input type="checkbox" checked={ids.includes(r.id)} onChange={()=>setIds(ids.includes(r.id)?ids.filter(n=>n!==r.id):[...ids,r.id])}/>{r.title}</label>):<p className="muted">경험 보관함에 먼저 경험을 등록해 주세요.</p>}</fieldset>}
 </AsyncForm></Modal>
}
