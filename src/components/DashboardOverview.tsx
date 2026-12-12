import { Icon } from './Icon'
import { careerMetrics, percentage } from '../lib/metrics'
import type { Navigate, Workspace } from '../lib/types'

/* Original orbital linework, drawn for the profile overview rather than embedding the reference. */
function OrbitalField() {
  return <svg className="orbitalField" viewBox="0 0 240 190" aria-hidden="true" focusable="false">
    <g fill="none" stroke="white" strokeWidth="1">
      <circle cx="142" cy="95" r="83" opacity=".65" />
      <circle cx="142" cy="95" r="64" opacity=".9" />
      <circle cx="142" cy="95" r="45" opacity=".8" strokeDasharray="226 9 35 13" />
      <ellipse cx="142" cy="95" rx="112" ry="20" transform="rotate(-32 142 95)" opacity=".55"/>
    </g>
    <g fill="white">
      <path d="M142 67c3 22 6 25 28 28-22 3-25 6-28 28-3-22-6-25-28-28 22-3 25-6 28-28Z"/>
      <circle cx="207" cy="43.4" r="5.5"/><circle cx="90" cy="132.4" r="3.8"/>
      <circle cx="172" cy="172.4" r="2.8"/><circle cx="70" cy="54" r="2"/>
      <path d="m53 18 1.3 4.7L59 24l-4.7 1.3L53 30l-1.3-4.7L47 24l4.7-1.3Z" opacity=".8"/>
      <path d="m225 134 1.4 4.6 4.6 1.4-4.6 1.4-1.4 4.6-1.4-4.6-4.6-1.4 4.6-1.4Z"/>
      <circle cx="45" cy="99" r="1.5"/><circle cx="99" cy="15" r="1.3"/>
    </g>
  </svg>
}

export function DashboardOverview({profile, records, navigate}: Workspace & {navigate:Navigate}) {
  const metric = careerMetrics(profile, records)[0]
  const pct = percentage(metric.count, metric.total) ?? 0
  const cards = [
    {kind:'skill', title:'보유 역량', label:'MY SKILLS', icon:'layers', tab:'역량 매트릭스', unit:'개'},
    {kind:'experience', title:'경험 보관함', label:'EXPERIENCES', icon:'folder', tab:'경험 보관함', unit:'개'},
    {kind:'application', title:'지원 기록', label:'APPLICATIONS', icon:'briefcase', tab:'', unit:'건'},
  ]
  return <section className="overviewGrid" aria-label="나의 커리어 요약">
    <button className="orbitHero" onClick={() => navigate('career', {tab:'프로필'})}>
      <OrbitalField/>
      <span className="heroEyebrow"><span className="miniStar"/>CAREER ORBIT</span>
      <span className="heroLabel">커리어 프로필 완성도</span>
      <b className="heroPercent">{pct}<small>%</small></b>
      <span className="heroMeter"><i style={{width:`${pct}%`}} /></span>
      <span className="heroDetail">{profile.roles[0] || '희망 직무 설정하기'}<Icon name="arrow" size={13}/></span>
    </button>
    {cards.map(card => <button key={card.kind} className={`tile overviewStat stat${card.kind[0].toUpperCase()}${card.kind.slice(1)}`}
      onClick={() => card.tab ? navigate('career', {tab:card.tab}) : navigate('applications')}>
      <span className="statIcon"><Icon name={card.icon} size={21} /></span>
      <span className="statCaption">{card.label}</span><span className="statTitle">{card.title}</span>
      <span className="statTotal"><strong>{String(records.filter(r => r.kind === card.kind).length).padStart(2,'0')}</strong>
        <small>{card.unit}</small></span>
      <Icon name="upRight" className="statCorner" size={15}/>
    </button>)}
  </section>
}
