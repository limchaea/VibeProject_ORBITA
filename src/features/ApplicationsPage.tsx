import { useState } from 'react'
import { Icon } from '../components/Icon'
import type { RecordItem } from '../lib/types'
import { ApplicationEditor, STAGES, getStage, stageTone, isClosedStage } from './application-editor'
import { dateLabel, FeatureButton, FeatureEmpty, FeatureHeader, shortDate, text, useFeatureEntry, type FeatureProps } from './feature-ui'
import './feature.css'
import { ScrapImport } from './ScrapImport'
import { FitTag, FitCollection } from './JobFit'
import { analyzeFit, fitData, type JobFit } from '../lib/job-fit'
type View = 'board' | 'list'
type Editor = { record?: RecordItem; stage?: typeof STAGES[number] }
function requestedView(tab?: string): View {
  return ['list', 'table', '목록', '리스트'].includes((tab || '').trim().toLowerCase()) ? 'list' : 'board'
}
function StageBadge({ stage }: { stage: ReturnType<typeof getStage> }) {
  return <span className={`rfStage rfStage${stageTone(stage)[0].toUpperCase()}${stageTone(stage).slice(1)}`}><span />{stage}</span>
}
function ApplicationCard({ record, fit, onOpen }: { record: RecordItem; fit?:JobFit; onOpen: () => void }) {
  const company = text(record.data.company)
  const role = text(record.data.role)
  const deadline = shortDate(record.data.deadline)
  const interview = shortDate(record.data.interview)
  return <button type="button" className="rfAppCard" onClick={onOpen} aria-label={`${record.title} 상세 및 편집`}>
    <span className="rfAppCardTop"><span className="rfCompanyTile" aria-hidden="true">{company ? Array.from(company)[0].toUpperCase() : <Icon name="briefcase" size={16} />}</span><Icon name="chevron-right" size={16} /></span>
    <strong>{record.title}</strong>
    {(company || role) && <span className="rfAppCompany">{[company, role].filter(Boolean).join(' · ')}</span>}
    {fit && <FitTag fit={fit}/>}
    <span className="rfAppMeta">
      {deadline && <span><Icon name="calendar" size={14} />마감 {deadline}</span>}
      {interview && <span><Icon name="clock" size={14} />면접 {interview}</span>}
      {!deadline && !interview && <span>등록된 일정 없음</span>}
    </span>
  </button>
}
export default function ApplicationsPage({ records, profile, save, remove, initialTab, initialId, create, refresh }: FeatureProps & {refresh: () => Promise<void>}) {
  const [scrap, setScrap] = useState(false)
  const [view, setView] = useState<View>(() => requestedView(initialTab))
  const [editor, setEditor] = useState<Editor | null>(null)
  const [query, setQuery] = useState('')
  const [stageFilter, setStageFilter] = useState('')
  const [notice, setNotice] = useState('')
  const [jumpPending, setJumpPending] = useState(false)
  const applications = records.filter(record => record.kind === 'application')
  const analysisView = initialTab === '관심 공고 분석' || initialTab === 'Job Fit'
  const fitFor = (r:RecordItem) => analyzeFit(fitData(r), profile, records)
  const match = applications.find(record => record.id === initialId)
  useFeatureEntry({ initialTab, initialId, create, match, onMissing: () => setJumpPending(true), onOpen: record => {
    setJumpPending(false)
    setView(requestedView(initialTab))
    if (record) setEditor({ record })
    else if (create) setEditor({})
  } })
  const keyword = query.trim().toLowerCase()
  const visible = applications.filter(record => (!stageFilter || getStage(record.data.stage) === stageFilter) &&
    (!keyword || [record.title, text(record.data.company), text(record.data.role)].some(value => value.toLowerCase().includes(keyword))))
  const columns = stageFilter ? STAGES.filter(stage => stage === stageFilter) : STAGES
  const clearFilters = () => { setQuery(''); setStageFilter('') }
  const metrics = [
    { title: '전체 지원 건', count: applications.length, detail: '관심 공고부터 결과까지', icon: 'briefcase', tone: 'blue' },
    { title: '진행 중', count: applications.filter(item => !isClosedStage(item.data.stage) && getStage(item.data.stage) !== '관심 공고').length, detail: '지원 예정부터 면접 예정까지', icon: 'clock', tone: 'violet' },
    { title: '면접 예정 단계', count: applications.filter(item => getStage(item.data.stage) === '면접 예정').length, detail: '현재 단계 기준', icon: 'calendar', tone: 'amber' },
    { title: '최종 합격', count: applications.filter(item => getStage(item.data.stage) === '최종 합격').length, detail: '현재 단계 기준', icon: 'check', tone: 'green' },
  ]
  return <section className="rfPage rfApplications">
    <FeatureHeader label={analysisView ? 'JOB FIT' : 'APPLICATIONS'} title={analysisView ? 'Job Fit' : 'Applications'}
      description={analysisView ? '내 경험과 역량을 기준으로, 지원할 기회를 살펴보세요.' : '관심 공고부터 최종 결과까지, 지원 여정과 일정을 한곳에서 관리하세요.'}
      action={<FeatureButton primary icon="plus" onClick={() => analysisView ? setScrap(true) : setEditor({})}>{analysisView ? '스크랩 가져오기' : '지원 건 추가'}</FeatureButton>} />
    {analysisView ? <FitCollection profile={profile} records={records} refresh={refresh} onOpen={record=>setEditor({record})} onImport={()=>setScrap(true)}/> : <><div className="rfStats" aria-label="지원 현황">{metrics.map(metric => <div className="rfStat" key={metric.title}>
      <span className={`rfStatIcon rfStage${metric.tone[0].toUpperCase()}${metric.tone.slice(1)}`} aria-hidden="true"><Icon name={metric.icon} size={18} /></span>
      <div><span className="rfStatLabel">{metric.title}</span><strong>{metric.count}<small>건</small></strong><span className="rfStatDetail">{metric.detail}</span></div>
    </div>)}</div>
    <section className="scrapEntry" aria-label="스크랩 공고 등록">
      <span className="scrapEntryIcon"><Icon name="link" size={21}/></span>
      <div><h2>스크랩한 공고, 한 번에 모으기</h2><p>공고 링크를 등록하면 나의 역량과 자동으로 비교해요.</p></div>
      <button type="button" className="btn" onClick={() => setScrap(true)}>스크랩 가져오기<Icon name="arrow" size={15}/></button>
    </section>
    <section className="rfAppMain" aria-labelledby="rf-app-main-title">
      <header className="rfAppToolbar">
        <div><h2 id="rf-app-main-title">지원 현황 <span className="rfCount">{applications.length}</span></h2><p>지원 건을 선택하면 상세 정보와 단계 이력을 볼 수 있어요.</p></div>
        <div className="rfViewToggle" role="group" aria-label="지원 현황 보기 방식">
          <button type="button" aria-pressed={view === 'board'} onClick={() => setView('board')}><Icon name="board" size={16} />칸반</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => setView('list')}><Icon name="list" size={16} />목록</button>
        </div>
      </header>
      {applications.length > 0 && <div className="rfFilters">
        <div className="rfSearch"><Icon name="search" size={17} /><input type="search" value={query} placeholder="공고, 회사, 직무 검색" aria-label="공고, 회사, 직무 검색" onChange={event => setQuery(event.target.value)} /></div>
        <select className="rfFilterSelect" value={stageFilter} aria-label="지원 단계 필터" onChange={event => setStageFilter(event.target.value)}><option value="">전체 단계</option>{STAGES.map(stage => <option key={stage}>{stage}</option>)}</select>
        {(keyword || stageFilter) && <span className="rfFilterCount" role="status">{visible.length}건 표시</span>}
      </div>}
      {!applications.length ? <FeatureEmpty icon="briefcase" title="아직 등록한 지원 건이 없어요" detail="관심 있는 공고의 링크만으로도 지원 기록을 시작할 수 있어요."
        action={<FeatureButton primary icon="plus" onClick={() => setEditor({})}>첫 지원 건 추가</FeatureButton>} />
        : !visible.length ? <FeatureEmpty icon="search" title="조건에 맞는 지원 건이 없어요" detail="검색어 또는 지원 단계 필터를 바꿔 보세요."
          action={<FeatureButton onClick={clearFilters}>필터 초기화</FeatureButton>} />
        : view === 'board' ? <div className="rfBoard" role="region" aria-label="지원 단계별 칸반 보드">
          {columns.map(stage => {
            const items = visible.filter(record => getStage(record.data.stage) === stage)
            return <section className="rfBoardColumn" key={stage} aria-label={stage}>
              <header><h3><StageBadge stage={stage} /></h3><span className="rfColumnCount">{items.length}</span><button type="button" className="rfIconButton rfColumnAdd" aria-label={`${stage} 단계에 지원 건 추가`} onClick={() => setEditor({ stage })}><Icon name="plus" size={16} /></button></header>
              {items.length ? items.map(record => <ApplicationCard key={record.id} record={record} fit={stage==='관심 공고'?fitFor(record):undefined} onOpen={() => setEditor({ record })} />) : <p className="rfColumnEmpty">이 단계의 지원 건이 없어요.</p>}
            </section>
          })}
        </div> : <div className="rfTableWrap" role="region" aria-label="지원 건 목록 표">
          <table className="rfTable"><caption className="rfSrOnly">지원 건 목록</caption><thead><tr><th scope="col">공고명</th><th scope="col">지원 단계</th><th scope="col">지원일</th><th scope="col">마감일</th><th scope="col">면접</th></tr></thead>
            <tbody>{visible.map(record => <tr key={record.id}>
              <th scope="row"><button className="rfTableOpen" type="button" onClick={() => setEditor({ record })}><strong>{record.title}</strong><small>{[text(record.data.company), text(record.data.role)].filter(Boolean).join(' · ') || '회사·직무 미입력'}</small></button></th>
              <td data-label="단계"><StageBadge stage={getStage(record.data.stage)} />{record.data.stage==='관심 공고'&&<FitTag fit={fitFor(record)}/>}</td>
              <td data-label="지원일">{dateLabel(record.data.applied) || '—'}</td>
              <td data-label="마감일">{dateLabel(record.data.deadline) || '—'}</td>
              <td data-label="면접">{dateLabel(record.data.interview, true) || '—'}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </section></>}
    <div className="rfStatus" role="status">{jumpPending ? '요청한 지원 건이 아직 표시되지 않았어요. 목록에서 다른 지원 건을 확인할 수 있어요.' : notice}</div>
    {scrap && <ScrapImport records={records} profile={profile} existing={applications.map(item => text(item.data.url)).filter(Boolean)} refresh={refresh}
      onClose={() => setScrap(false)} onSaved={message => { setScrap(false); setNotice(message); clearFilters() }}/>}
    {editor && <ApplicationEditor key={editor.record?.id ?? `new-${editor.stage || ''}`} record={editor.record} initialStage={editor.stage}
      roles={profile.roles} education={profile.education} career={profile.career} records={records} save={save} remove={remove} onClose={() => setEditor(null)} onNotice={setNotice} />}
  </section>
}
