import { Profile, RecordItem } from './types'

export function careerMetrics(profile: Profile, records: RecordItem[]) {
  const experiences = records.filter(record => record.kind === 'experience')
  const skills = records.filter(record => record.kind === 'skill')
  const applications = records.filter(record => record.kind === 'application')
  const fields = [
    profile.name, profile.roles[0], profile.purpose, profile.education,
    profile.career, profile.bio, profile.link, profile.goal,
  ]
  const starFields = ['situation', 'task', 'action', 'result'] as const
  const submitted = ['지원 완료', '서류 합격', '면접 예정', '최종 합격', '불합격']
  return [
    {
      name: '커리어 프로필', count: fields.filter(Boolean).length, total: fields.length, unit: '항목',
      reason: '이름·희망 직무·목적·학력·경력·소개·링크·목표 중 입력한 항목',
      tab: '프로필',
    },
    {
      name: '경험 정리',
      count: experiences.filter(record => starFields.every(field => record.data[field]?.trim())).length,
      total: experiences.length, unit: '개', reason: '등록한 경험 중 STAR 네 항목을 모두 작성한 경험',
      tab: '경험 보관함',
    },
    {
      name: '역량 개발', count: skills.filter(record => ['활용 가능','숙련'].includes(record.data.level)).length,
      total: skills.length, unit: '개', reason: '보유 역량 중 활용 가능 또는 숙련 상태로 설정한 역량',
      tab: '역량 매트릭스',
    },
    {
      name: '지원 진행', count: applications.filter(record => submitted.includes(record.data.stage)).length,
      total: applications.length, unit: '건', reason: '전체 지원 기록 중 지원을 완료하거나 결과를 받은 건',
      tab: '',
    },
  ]
}

export function percentage(count: number, total: number) {
  return total ? Math.round(count / total * 100) : null
}
