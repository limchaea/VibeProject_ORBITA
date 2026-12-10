import {careerMetrics,percentage} from '../lib/metrics'
import { useState } from 'react'
import { Profile,RecordItem,Navigate } from '../lib/types'
import { SectionTitle } from './UI'
import { Modal } from './Modal'
import { Icon } from './Icon'
export function ProgressTile({profile,records,navigate}:{profile:Profile;records:RecordItem[];navigate:Navigate}){
 const [details,setDetails]=useState(false)
 const m=careerMetrics(profile,records)
 const view=(tab:string)=>tab?navigate('career',{tab}):navigate('applications')
 return <section className="tile progress-tile"><SectionTitle label="CAREER PROGRESS" title="커리어 준비 현황" icon="skill" action={<button className="icon-btn small" onClick={()=>setDetails(true)} aria-label="진행률 산정 기준"><Icon name="info" size={16}/></button>}/>
 <div className="rings">{m.map((v,i)=>{const pct=percentage(v.count,v.total)
  return <button key={v.name} className="ring-item" onClick={()=>view(v.tab)} aria-label={`${v.name} ${pct===null?'등록 전':pct+'퍼센트'}`}>
   <div className="ring"><svg viewBox="0 0 100 100"><circle className="ring-back" cx="50" cy="50" r="42"/><circle cx="50" cy="50" r="42" pathLength="100" stroke={`var(--chart-${i+1})`} strokeDasharray={`${pct||0} 100`} transform="rotate(-90 50 50)"/></svg>
   <strong>{pct??'–'}{pct!==null&&<small>%</small>}</strong></div><b>{v.name}</b><span>{v.total?`${v.count} / ${v.total}${v.unit}`:'기록 추가'}</span>
  </button>})}</div>
 <div className="progress-foot"><span className="live-dot"/>내 커리어 기록과 연결되어 있어요<button className="text-btn" onClick={()=>setDetails(true)}>집계 기준<Icon name="right" size={12}/></button></div>
 {details&&<Modal title="커리어 준비 현황 집계 기준" onClose={()=>setDetails(false)}><p className="muted">현재 워크스페이스에 저장된 전체 기록을 기준으로 계산해요.</p><div className="metric-explain">{m.map(v=><div key={v.name}><b>{v.name}</b><span>{v.count} / {v.total}{v.unit}</span><p>{v.reason}의 비율이에요.</p></div>)}</div></Modal>}
 </section>
}
