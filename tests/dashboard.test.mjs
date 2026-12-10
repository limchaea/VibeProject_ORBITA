import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

async function moduleFromSource(name) {
  const source = readFileSync(new URL(`../src/lib/${name}.ts`, import.meta.url), 'utf8')
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020 },
  })
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
}
const { schedules } = await moduleFromSource('dates')
const { careerMetrics, percentage } = await moduleFromSource('metrics')
const sample = [
  { id: 1, kind: 'todo', title: '준비', data: { due: '2026-12-09', done: false } },
  { id: 2, kind: 'event', title: '학습', data: { date: '2026-12-10', time: '19:00', category: '학습' } },
  { id: 3, kind: 'application', title: '지원', data: {
    company: '테스트 조직', role: '연구원', stage: '면접 예정',
    deadline: '2026-12-11', interview: '2026-12-12T10:30',
  } },
]

test('원본에서만 일정을 투영하며 일정 키는 중복되지 않음', () => {
  const events = schedules(sample)
  assert.equal(events.length, 4)
  assert.equal(new Set(events.map(e => e.key)).size, 4)
  assert.deepEqual(events.map(e => e.date), ['2026-12-09','2026-12-10','2026-12-11','2026-12-12'])
  assert.equal(events[3].time, '10:30')
})
test('지원 면접일 변경은 기존 키 유지, 원본 삭제는 파생 일정 제거', () => {
  const next = structuredClone(sample)
  next[2].data.interview = '2026-12-18T14:00'
  const old = schedules(sample).find(e => e.category === '면접')
  const updated = schedules(next).find(e => e.category === '면접')
  assert.equal(old.key, updated.key)
  assert.equal(updated.date, '2026-12-18')
  assert.equal(updated.time, '14:00')
  assert.equal(schedules(next.filter(r => r.id !== 3)).length, 2)
})
test('개인 일정 수정 및 할 일 완료가 즉시 반영', () => {
  const next = structuredClone(sample)
  next[0].data.done = true
  next[1].data.date = '2026-12-17'
  const events = schedules(next)
  assert.equal(events.length, 3)
  assert.equal(events.filter(e => e.category === '할 일').length, 0)
  assert.equal(events.find(e => e.item.id === 2).date, '2026-12-17')
})
test('분모가 없는 준비 현황은 0% 대신 미설정', () => {
  assert.equal(percentage(0,0), null)
  assert.equal(percentage(2,3), 67)
  const metrics = careerMetrics({ name: '회원', roles: [] }, [])
  assert.deepEqual(metrics.map(m => [m.count,m.total]), [[1,8],[0,0],[0,0],[0,0]])
})
test('STAR·숙련도·지원 단계 분자가 실제 값에서 계산됨', () => {
  const metrics = careerMetrics({ name: '회원', roles: ['연구'] }, [
    ...sample,
    { kind:'experience', data:{ situation:'배경',task:'과제',action:'행동',result:'결과' } },
    { kind:'experience', data:{ result:'결과만 입력' } },
    { kind:'skill', data:{ level:'학습 중' } },
    { kind:'skill', data:{ level:'활용 가능' } },
    { kind:'application', data:{ stage:'서류 준비 중' } },
  ])
  assert.deepEqual(metrics.map(m => [m.count,m.total]), [[2,8],[1,2],[1,2],[1,2]])
})
