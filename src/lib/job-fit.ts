import type { Profile, RecordData, RecordItem } from './types'
const normalize = (s: string) => s.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ')
const entries = (s = '') => s.split(/[\n,;•]+/).map(v => v.trim().replace(/^[-·]\s+/, '')).filter(Boolean)
// Strip only unqualified usage suffixes; conditions such as years or certification must remain intact.
const skillName = (s: string) => normalize(s).replace(/\s+(활용|사용)(?:\s*가능)?(?:자)?$/, '')
export type FitRequirement = {
  label: string; type: '요구' | '우대'; status: '충족' | '부분 충족' | '미확인';
  evidence: string; credit: number; weight: number
}
export interface JobFit {
  score: number | null; rolePriority: number; rows: FitRequirement[];
  explanation: string; covered: number
}
export function fitData(record: RecordItem): RecordData {
  return record.data.requiredSkills || record.data.preferredSkills || !record.fitSource ? record.data : {
    ...record.data, requiredSkills: record.fitSource.requiredSkills, preferredSkills: record.fitSource.preferredSkills,
  }
}
export function analyzeFit(data: RecordData, profile: Pick<Profile,'roles'>, records: RecordItem[]): JobFit {
  const skills = records.filter(r => r.kind === 'skill')
  const experiences = records.filter(r => r.kind === 'experience')
  const rows: FitRequirement[] = []
  const seen = new Set<string>()
  for (const [type, raw] of [['요구', data.requiredSkills], ['우대', data.preferredSkills]] as const) {
    for (const label of entries(raw)) {
      const key = skillName(label)
      if (!key || seen.has(key)) continue
      seen.add(key)
      const skill = skills.find(r => normalize(r.title) === key)
      const related = experiences.filter(r => (skill && r.data.skillIds?.includes(skill.id)) ||
        entries(r.data.tools).some(tool => normalize(tool) === key))
      const proof = related.find(r => r.data.result?.trim() && (r.data.action?.trim() || r.data.tools?.trim()))
      const ready = skill && ['숙련', '활용 가능'].includes(skill.data.level || '')
      let credit = 0
      let evidence = '동일한 역량이나 프로젝트 근거를 확인하지 못했어요.'
      if (proof && (ready || !skill)) {
        credit = 1
        evidence = `${skill ? `${skill.title} · ${skill.data.level} / ` : ''}프로젝트 「${proof.title}」: ${proof.data.result}`
      } else if (related.length || ready) {
        credit = 0.5
        evidence = related.length ? `연결 경험 「${related[0].title}」 · 활용 수준과 실행 결과를 함께 확인해 주세요.`
          : `등록 역량 「${skill!.title}」 · ${skill!.data.level}. 활용한 경험과 성과는 아직 연결되지 않았어요.`
      } else if (skill) {
        credit = 0.25
        evidence = `등록 역량 「${skill.title}」 · 학습 중. 실제 활용 경험이 더 필요해요.`
      }
      rows.push({label, type, status: credit === 1 ? '충족' : credit ? '부분 충족' : '미확인',
        evidence, credit, weight: type === '요구' ? 2 : 1})
    }
  }
  const covered = rows.filter(row => row.credit > 0).length
  const totalWeight = rows.reduce((n,row) => n + row.weight, 0)
  const score = covered ? Math.round(100 * rows.reduce((n,row) => n + row.weight * row.credit, 0) / totalWeight) : null
  const rolePriority = profile.roles.findIndex(r => normalize(r) === normalize(data.role || '')) + 1
  const explanation = !rows.length ? '공고의 요구·우대 역량을 확인할 수 없어요.' : !covered
    ? '공고 요건과 비교할 수 있는 근거가 아직 없어요.' : `${rows.length}개 요건 중 ${covered}개에 관련 기록이 있어요.`
  return {score, rolePriority, rows, explanation, covered}
}
