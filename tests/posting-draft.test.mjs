import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
const source = readFileSync(new URL('../src/lib/posting-draft.ts', import.meta.url), 'utf8')
const {outputText} = ts.transpileModule(source, {
  compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ES2020},
})
const {initialDraft, editDraft, applyPosting} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const a = 'https://jobs.example.test/posting/1'
const b = 'https://jobs.example.test/posting/2'
const fields = {title: '연구원 채용', company: '시험 기관', role: '연구원', deadline: '2027-02-03'}
const empty = () => initialDraft({url: a, title: '', company: '', role: '', deadline: '', stage: '지원 예정'})
test('확인된 값만 초안에 채우고 전형 단계는 보존', () => {
  const next = applyPosting(empty(), a, {title: fields.title, company: fields.company})
  assert.equal(next.values.title, fields.title)
  assert.equal(next.values.company, fields.company)
  assert.equal(next.values.deadline, '')
  assert.equal(next.values.role, '')
  assert.equal(next.values.stage, '지원 예정')
})
test('기존 값, 조회 중 입력한 값, 직접 지운 값은 덮어쓰지 않음', () => {
  const saved = initialDraft({...empty().values, company: '내 회사명'})
  let draft = editDraft(saved, 'role', '직접 작성')
  draft = editDraft(draft, 'role', '')
  const result = applyPosting(draft, a, fields)
  assert.equal(result.values.company, '내 회사명')
  assert.equal(result.values.role, '')
  assert.equal(result.values.deadline, fields.deadline)
})
test('다른 링크로 변경하면 이전 자동 값만 지우고 뒤늦은 응답은 무시', () => {
  let draft = applyPosting(empty(), a, fields)
  draft = editDraft(draft, 'company', '직접 정리한 회사명')
  draft = editDraft(draft, 'url', b)
  const result = applyPosting(draft, a, fields)
  assert.equal(result, draft)
  assert.equal(result.values.company, '직접 정리한 회사명')
  assert.equal(result.values.deadline, '')
  assert.equal(result.values.title, '')
  assert.equal(applyPosting(result, b, {role: '기획'}).values.role, '기획')
})

const {outputText: linksOutput} = ts.transpileModule(readFileSync(new URL('../src/lib/scrap-links.ts', import.meta.url), 'utf8'), {compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ES2020}})
const {postingDetailLinks} = await import(`data:text/javascript;base64,${Buffer.from(linksOutput).toString('base64')}`)
test('복사한 목록에서 중복·탐색 링크를 빼고 개별 공고 주소만 선택', () => {
  const j = 'https://www.jobkorea.co.kr/Recruit/GIRead/123'
  const s = 'https://www.saramin.co.kr/zf_user/jobs/relay/view?rec_idx=123'
  assert.deepEqual(postingDetailLinks([j,s,j,'https://www.jobkorea.co.kr/User','/','https://other.example.test/wd/123']), [j,s])
})
