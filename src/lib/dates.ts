import { RecordItem } from './types'
export const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
export const asDate=(s:string)=>new Date(s.slice(0,10)+'T12:00:00')
export const shortDate=(s:string)=>s ? asDate(s).toLocaleDateString('ko-KR',{month:'long',day:'numeric'}) : '기한 없음'
export const daysBetween=(s:string)=>Math.round((asDate(s).getTime()-asDate(today()).getTime())/86400000)
export interface Schedule {key:string;date:string;title:string;category:string;time:string;item:RecordItem;detail:string}
export function schedules(records:RecordItem[]):Schedule[]{
 const out:Schedule[]=[]
 records.forEach(item=>{
  const d=item.data
  function add(date:string|undefined,category:string,suffix:string,title:string,detail:string,time=''){
   if(date) out.push({key:`${item.kind}:${item.id}:${suffix}`,date:date.slice(0,10),category,title,detail,time:time||date.slice(11,16),item})
  }
  if(item.kind==='event')add(d.date,d.category||'개인','date',item.title,d.memo||'개인 일정',d.time)
  if(item.kind==='todo'&&!d.done)add(d.due,'할 일','due',item.title,'할 일 마감')
  if(item.kind==='application'&&!['지원 취소','불합격','최종 합격'].includes(d.stage)){
   add(d.deadline,'마감','deadline',`${d.company||item.title} 지원 마감`,d.role)
   add(d.interview,'면접','interview',`${d.company} 면접`,d.role)
  }
 })
 return out.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)||a.key.localeCompare(b.key))
}
export const categoryColor=(c:string)=>c==='면접'?'purple':c==='마감'?'orange':c==='학습'?'green':'blue'
