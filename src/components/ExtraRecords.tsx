import { useState } from 'react'
import { WorkspaceProps, RecordItem } from '../lib/types'
import { PageTitle, AsyncForm, Empty } from './UI'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { today, shortDate } from '../lib/dates'

const ACTIVITY_CATEGORIES = ['교육', '자격증', '스터디', '세미나', '공모전', '대외활동', '봉사활동', '기타'] as const
const CATEGORY_LABELS: Record<string, string> = {
  all: '전체', '교육': '교육', '자격증': '자격증', '스터디': '스터디', '세미나': '세미나',
  '공모전': '공모전', '대외활동': '대외활동', '봉사활동': '봉사활동', '기타': '기타',
}

function activityDates(record: RecordItem) {
  const start = record.data.startDate || record.data.date || ''
  const end = record.data.endDate || ''
  return `${shortDate(start)}${end && end !== start ? ` – ${shortDate(end)}` : ''}`
}

export function ExtraRecords({ kind, records, save, remove, embedded = false }: { kind: 'strength' | 'activity'; embedded?: boolean } & WorkspaceProps) {
  const [edit, setEdit] = useState<RecordItem | 'new' | null>(null)
  const [activityTab, setActivityTab] = useState<string>('all')
  const isStrength = kind === 'strength'
  const name = isStrength ? 'Core Strengths' : 'Activity Log'
  const list = records.filter(record => record.kind === kind)
  const visible = list.filter(record => isStrength || activityTab === 'all' || record.data.category === activityTab)
  const initialCategory = activityTab === 'all' ? '교육' : activityTab

  return <>
    {!embedded && <PageTitle title={name}
      sub={isStrength ? '나를 설명하는 강점을 구체적인 경험과 연결하세요.' : '교육, 자격증, 대외활동을 분류하고 참여 기간까지 기록하세요.'}
      action={<button className="btn primary" onClick={() => setEdit('new')}><Icon name="plus" size={16} />{isStrength ? '강점' : '활동'} 추가</button>} />}
    <div className="section-label">{isStrength ? 'CORE STRENGTHS' : 'ACTIVITY LOG'}<span>{visible.length}개의 기록</span>
      {embedded && <button type="button" className="btn primary activity-add-button" onClick={() => setEdit('new')}><Icon name="plus" size={15} />{isStrength ? '강점 추가' : '활동 추가'}</button>}
    </div>
    {!isStrength && <div className="activity-tabs" role="tablist" aria-label="활동 분류">
      {['all', ...ACTIVITY_CATEGORIES].map(category => {
        const count = category === 'all' ? list.length : list.filter(item => item.data.category === category).length
        return <button type="button" role="tab" aria-selected={activityTab === category} className={activityTab === category ? 'active' : ''}
          key={category} onClick={() => setActivityTab(category)}>{CATEGORY_LABELS[category]}<small>{count}</small></button>
      })}
    </div>}
    <div className="extra-grid">{visible.map(record => <button className="tile extra-record" key={record.id} onClick={() => setEdit(record)}>
      <div className={`section-icon ${isStrength ? 'purple' : 'green'}`}><Icon name={isStrength ? 'sparkles' : 'flag'} /></div>
      <small>{isStrength ? '나의 강점' : CATEGORY_LABELS[record.data.category || '기타'] || record.data.category}</small>
      <h2>{record.title}</h2><p>{record.data.description || '설명을 추가해 주세요.'}</p>
      <div className="extra-record-foot">{isStrength ? `연결된 경험 ${record.data.experienceIds?.length || 0}개` : activityDates(record)}<Icon name="edit" size={14} /></div>
    </button>)}</div>
    {!visible.length && <section className="tile"><Empty
      text={isStrength ? '아직 등록한 Core Strengths가 없어요.' : activityTab === 'all' ? '아직 등록한 활동이 없어요.' : `아직 ${CATEGORY_LABELS[activityTab]} 기록이 없어요.`}
      action={`첫 ${isStrength ? '강점' : '활동'} 기록하기`} onClick={() => setEdit('new')} /></section>}
    {edit && <ExtraEditor item={edit === 'new' ? undefined : edit} kind={kind} initialCategory={initialCategory} records={records}
      save={save} remove={remove} onClose={() => setEdit(null)} />}
  </>
}

function ExtraEditor({ item, kind, initialCategory, records, save, remove, onClose }: {
  item?: RecordItem; kind: 'strength' | 'activity'; initialCategory: string; onClose: () => void
} & Pick<WorkspaceProps, 'save' | 'remove' | 'records'>) {
  const [title, setTitle] = useState(item?.title || '')
  const [description, setDesc] = useState(item?.data.description || '')
  const [category, setCategory] = useState(item?.data.category || initialCategory)
  const [startDate, setStartDate] = useState(item?.data.startDate || item?.data.date || today())
  const [endDate, setEndDate] = useState(item?.data.endDate || '')
  const [ids, setIds] = useState<number[]>(item?.data.experienceIds || [])
  const experiences = records.filter(record => record.kind === 'experience')

  return <Modal title={`${kind === 'strength' ? '핵심 강점' : '활동 기록'} ${item ? '수정' : '추가'}`} onClose={onClose}>
    <AsyncForm onClose={onClose} onDelete={item ? () => remove(item.id) : undefined} submit={async () => {
      if (!title.trim()) throw Error('이름을 입력해 주세요.')
      if (kind === 'activity' && endDate && endDate < startDate) throw Error('종료일은 시작일보다 빠를 수 없어요.')
      await save({ kind, title: title.trim(), data: kind === 'strength'
        ? { description, experienceIds: ids }
        : { category, startDate, endDate, date: startDate, description } }, item?.id)
    }}>
      <label className="field">{kind === 'strength' ? '강점 이름' : '활동 이름'}
        <input value={title} required maxLength={120} onChange={event => setTitle(event.target.value)}
          placeholder={kind === 'strength' ? '예: 문제 해결' : '예: 서비스 기획 부트캠프'} />
      </label>
      {kind === 'activity' && <>
        <label className="field">활동 분류<select value={category} onChange={event => setCategory(event.target.value)}>
          {ACTIVITY_CATEGORIES.map(value => <option key={value}>{value}</option>)}
        </select></label>
        <div className="form-grid">
          <label className="field">{category === '자격증' ? '취득일' : '시작일'}
            <input required type="date" value={startDate} onChange={event => setStartDate(event.target.value)} />
          </label>
          <label className="field">{category === '자격증' ? '유효기간 만료일 (선택)' : '종료일 (선택)'}
            <input type="date" value={endDate} min={startDate} onChange={event => setEndDate(event.target.value)} />
          </label>
        </div>
        <small className="muted">하루 활동이면 종료일을 비워 두고, 교육처럼 기간이 있으면 시작일과 종료일을 모두 입력하세요.</small>
      </>}
      <label className="field">{kind === 'strength' ? '강점의 근거' : '내용 및 성과'}
        <textarea rows={4} value={description} onChange={event => setDesc(event.target.value)} />
      </label>
      {kind === 'strength' && <fieldset className="form-fieldset"><legend>연결할 경험</legend>
        {experiences.length ? experiences.map(record => <label className="check-label" key={record.id}>
          <input type="checkbox" checked={ids.includes(record.id)} onChange={() => setIds(ids.includes(record.id) ? ids.filter(id => id !== record.id) : [...ids, record.id])} />{record.title}
        </label>) : <p className="muted">경험 보관함에 먼저 경험을 등록해 주세요.</p>}
      </fieldset>}
    </AsyncForm>
  </Modal>
}
