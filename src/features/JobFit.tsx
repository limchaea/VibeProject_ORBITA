import { Icon } from '../components/Icon'
import { useEffect, useMemo, useRef, useState } from 'react'
import { request } from '../lib/store'
import type { JobFit } from '../lib/job-fit'
import { analyzeFit, fitData } from '../lib/job-fit'
import type { JobAnalysis, RecordData, RecordItem, Workspace } from '../lib/types'
import './job-fit.css'
export function FitTag({fit}: {fit:JobFit}) {
  return <span className={`fit-tag ${fit.score === null ? 'fit-unknown' : ''}`}>
    <Icon name="target" size={13}/>{fit.score === null ? '분석 근거 부족' : `역량 적합도 ${fit.score}%`}
  </span>
}
export function FitDetail({fit}: {fit:JobFit}) {
  return <section className="fit-detail">
    <div className="fit-detail-head"><div><span className="eyebrow">JOB FIT</span><h3>내 기록과의 적합도</h3></div>
      <b className="fit-total">{fit.score === null ? '산정 보류' : `${fit.score}%`}</b></div>
    <p>{fit.explanation} {fit.rolePriority ? `희망 직무 ${fit.rolePriority}순위와 일치해요.` : ''}</p>
    {fit.score !== null && <meter min={0} max={100} value={fit.score} aria-label="역량 적합도"/>}
    {fit.rows.length > 0 && <details className="fit-evidence"><summary>항목별 근거 보기 · {fit.rows.length}개</summary>
      <ul>{fit.rows.map(row=><li key={row.type + row.label}><span>{row.type}</span><div>
        <strong>{row.label}</strong><p>{row.evidence}</p></div><b>{row.status}</b></li>)}</ul></details>}
    <details className="fit-method"><summary>산정 기준과 한계</summary><p>공고의 요구 항목은 2, 우대 항목은 1의 비중으로 계산해요. 활용 가능한 역량과 실행·결과가 있는 연결 경험, 또는 성과가 있는 프로젝트에 명시된 기술은 충족으로 봐요. 활용 기록만 있으면 절반, 학습 중인 역량만 있으면 ¼을 반영해요.</p>
      <p>같은 이름의 항목만 비교하며 복합 조건·연차·자격은 자동으로 추정하지 않아요. 미확인 항목은 분모에 포함하고, 모든 근거가 없으면 점수를 표시하지 않아요. 자기 기록을 비교한 규칙 기반 지표이며 채용 합격 확률이 아니에요.</p></details>
  </section>
}
export function AIJobAnalysis({recordId, job, fit, profile, records}: {
  recordId:number; job:RecordData & {title:string}; fit:JobFit; profile:Pick<Workspace['profile'],'roles'|'education'|'career'>; records:RecordItem[]
}) {
  const [history,setHistory] = useState<JobAnalysis[]>([])
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const career = useMemo(() => {
    const terms = `${job.title} ${job.role||''} ${job.requiredSkills||''} ${job.preferredSkills||''} ${job.technologies||''}`
      .toLocaleLowerCase().split(/[\s,;·/]+/).filter(term=>term.length>1)
    const eligible = records.filter(row=>['skill','experience','strength','activity'].includes(row.kind))
    const score=(row:RecordItem)=>{const text=`${row.title} ${row.data.category||''} ${row.data.tools||''} ${row.data.description||''} ${row.data.situation||''} ${row.data.task||''} ${row.data.action||''} ${row.data.result||''}`.toLocaleLowerCase();return terms.reduce((n,term)=>n+(text.includes(term)?1:0),0)}
    const relevant = eligible.map(row=>({row,score:score(row)})).sort((a,b)=>b.score-a.score || a.row.id-b.row.id).slice(0,16).map(item=>item.row)
    return [{kind:'프로필',roles:profile.roles,education:profile.education,career:profile.career},...relevant.map(row=>({kind:row.kind,title:row.title,level:row.data.level||'',category:row.data.category||'',
      description:row.data.description||'',situation:row.data.situation||'',task:row.data.task||'',action:row.data.action||'',
      result:row.data.result||'',tools:row.data.tools||'',projectRole:row.data.projectRole||''}))]
  },[records,profile,job])
  const load = async () => setHistory(await request<JobAnalysis[]>(`applications/${recordId}/ai-analysis`))
  useEffect(()=>{void load().catch(cause=>setError(cause instanceof Error?cause.message:'이력을 불러오지 못했어요.'))},[recordId])
  async function run(reanalyze:boolean) {
    if(busy)return
    setBusy(true);setError('')
    try {
      const result=await request<JobAnalysis>(`applications/${recordId}/ai-analysis`,'POST',{job,career,fit,force:reanalyze})
      setHistory(previous=>[result,...previous.filter(item=>item.id!==result.id)])
    } catch(cause) {setError(cause instanceof Error?cause.message:'분석 요청에 실패했어요.')}
    finally {setBusy(false)}
  }
  const current=history[0]
  return <section className="fit-ai">
    <div className="fit-ai-head"><div><span className="eyebrow">GROQ AI</span><h3>AI 공고 분석 및 지원 전략</h3></div>
      <button type="button" className="btn rf-btn" disabled={busy} onClick={()=>void run(Boolean(current))}>{busy?'분석 중…':current?'다시 분석':'AI 분석하기'}</button></div>
    <p className="muted">직접 요청할 때만 실행돼요. 이름·이메일 등 계정 개인정보는 보내지 않으며, 기존 규칙 기반 점수는 AI가 변경하지 않아요.</p>
    <p className="fit-ai-skills"><b>분석에 포함할 내 역량</b> · {records.filter(item=>item.kind==='skill').map(item=>`${item.title} (${item.data.level||'수준 미설정'})`).join(', ')||'아직 등록한 역량이 없어요.'}<br/><small>역량 추가·수정: My Career → Skills</small></p>
    {career.length<=1&&<p className="fit-ai-empty">공고와 연결되는 경험·역량 기록이 아직 적어요. Skills나 Experiences에 기록을 추가하면 분석 근거가 더 구체적이에요.</p>}
    {error&&<p className="fit-ai-error" role="alert">{error}</p>}
    {!current&&!busy&&<p className="fit-ai-empty">AI가 공고 핵심 요건과 등록된 경험을 비교해 지원 전략을 정리해요.</p>}
    {current&&<>
      <small className="fit-source-caption">{current.createdAt.slice(0,16).replace('T',' ')} · {current.model}{current.inputTokens!=null?` · 토큰 ${current.inputTokens}/${current.outputTokens??0}`:''}</small>
      <p>{current.analysis.summary}</p>
      {([['공고 핵심 업무',current.analysis.responsibilities],['필수 역량',current.analysis.requiredSkills],['우대 역량',current.analysis.preferredSkills],['기술 스택',current.analysis.technologies],['핵심 키워드',current.analysis.keywords],['주요 조건',current.analysis.conditions],['평가 예상 역량',current.analysis.evaluationStrengths],['연관된 경험 및 프로젝트',current.analysis.relatedExperiences],['내 강점',current.analysis.strengths],['보완할 점',current.analysis.gaps],['지원 전략',current.analysis.strategy],['면접 준비 질문',current.analysis.interviewQuestions]] as [string,string[]][]).filter(([,items])=>items?.length).map(([label,items])=><div className="fit-ai-group" key={label}><b>{label}</b><ul>{items.map((item,index)=><li key={`${label}-${index}`}>{item}</li>)}</ul></div>)}
      {history.length>1&&<details className="fit-ai-history"><summary>이전 분석 기록 · {history.length-1}개</summary><ol>{history.slice(1).map(item=><li key={item.id}><time>{item.createdAt.slice(0,16).replace('T',' ')}</time><p>{item.analysis.summary}</p></li>)}</ol></details>}
      <button type="button" className="rf-text-btn" disabled={busy} onClick={()=>void run(true)}>새 분석 이력 추가</button>
    </>}
  </section>
}
interface Props extends Workspace { onOpen: (r:RecordItem)=>void; onImport:()=>void; refresh:()=>Promise<void> }
export function FitCollection({records, profile, onOpen, onImport, refresh}:Props) {
  const [round,setRound] = useState(0)
  const [status,setStatus] = useState('')
  const [problem,setProblem] = useState('')
  const [checking,setChecking] = useState(false)
  const attempted = useRef(new Set<number>())
  const candidates = records.filter(r => r.kind === 'application' && r.data.stage === '관심 공고' && r.data.url &&
    !(r.data.requiredSkills || r.data.preferredSkills) && (!r.fitSource ||
      Date.now() - Date.parse(r.fitSource.checkedAt) >= 86400000))
  const ids = candidates.map(r=>r.id).join(',')
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      const pending = ids.split(',').filter(Boolean).map(Number).filter(n=>!attempted.current.has(n)).slice(0,10)
      if (!pending.length) {setChecking(false);return}
      setChecking(true);setProblem('')
      let finished = 0
      try {
        for (const id of pending) {
          if (!active) return
          setStatus(`저장한 원문에서 요건을 확인하고 있어요 · ${finished+1}/${pending.length}`)
          await request(`applications/${id}/fit-source`, 'POST')
          attempted.current.add(id);finished++
        }
      } catch (e) { if (active) setProblem((e as Error).message) }
      finally {
        if (active) {
          try {if (finished) await refresh()} catch (e) {if(active)setProblem((e as Error).message)}
          if (active) {setChecking(false);setStatus('')}
        }
      }
    },150)
    return () => {active = false;clearTimeout(timer)}
  },[ids,round,refresh])
  const saved = records.filter(r=>r.kind === 'application' && r.data.stage === '관심 공고')
    .map(record=>({record, fit:analyzeFit(fitData(record),profile,records)}))
    .sort((a,b)=>(b.fit.score ?? -1) - (a.fit.score ?? -1) || b.record.id-a.record.id)
  return <section className="fit-collection">
    <div className="rf-panel-heading"><div><h2>스크랩한 관심 공고 <span className="rf-count">{saved.length}</span></h2>
      <p>저장한 공고와 나의 역량·경험을 자동 비교해요. 기록을 수정하면 분석도 갱신돼요.</p></div></div>
    {checking && <p className="fit-source-status" role="status">{status}</p>}
    {problem && <div className="fit-source-status" role="alert">{problem} <button type="button" className="rf-text-btn" onClick={()=>{attempted.current.clear();setRound(v=>v+1)}}>다시 확인</button></div>}
    {!saved.length ? <div className="rf-empty"><span className="rf-empty-illustration"><Icon name="target" size={24}/></span>
      <h3>비교할 관심 공고를 모아 보세요</h3><p>공고에 요구 역량이 있으면 등록과 동시에 비교 결과를 볼 수 있어요.</p>
      <button className="btn primary" onClick={onImport}><Icon name="plus" size={15}/>스크랩 가져오기</button></div>
      : <div className="fit-card-grid">{saved.map(({record,fit})=><article key={record.id} className="rf-panel fit-card">
        <header><span className="rf-company-tile">{record.data.company?.[0] || <Icon name="briefcase" size={16}/>}</span>
          <span>{record.data.company || '회사 미입력'}</span><span className="fit-saved">관심 공고</span></header>
        <h3>{record.title}</h3><FitDetail fit={fit}/>
        {record.fitSource?.message && <p className="muted">{record.fitSource.message}</p>}
        {record.fitSource && <small className="fit-source-caption">원문: {record.fitSource.sourceHost} · {record.fitSource.checkedAt.slice(0,10)}</small>}
        <button type="button" className="rf-text-btn" onClick={()=>onOpen(record)}>공고 요건·지원 정보 편집 <Icon name="right" size={14}/></button>
      </article>)}</div>}
  </section>
}
