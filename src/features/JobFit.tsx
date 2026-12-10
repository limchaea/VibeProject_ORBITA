import { Icon } from '../components/Icon'
import { useEffect, useRef, useState } from 'react'
import { request } from '../lib/store'
import type { JobFit } from '../lib/job-fit'
import { analyzeFit, fitData } from '../lib/job-fit'
import type { RecordItem, Workspace } from '../lib/types'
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
