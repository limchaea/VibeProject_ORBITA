import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import ts from 'typescript'
const code = readFileSync(new URL('../src/lib/job-fit.ts', import.meta.url), 'utf8')
const {outputText} = ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.ES2020}})
const {analyzeFit} = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`)
const roles = {roles:['연구원','기획자']}
const skill = {id:9,kind:'skill',title:'데이터 분석',data:{level:'숙련'}}
const exp = {id:11,kind:'experience',title:'관찰 프로젝트',data:{skillIds:[9],action:'인터뷰 분석',result:'개선안 발표'}}
test('요건이 없거나 근거가 없는 경우 산정 보류',()=>{
 assert.equal(analyzeFit({role:'연구원'},roles,[skill]).score,null)
 assert.equal(analyzeFit({role:'연구원',requiredSkills:'신규 기술'},roles,[]).score,null)
})
test('성과 있는 경험 연결과 실제 역량에 따라 자동 갱신',()=>{
 const data={requiredSkills:'데이터 분석',role:'기획자'}
 assert.equal(analyzeFit(data,roles,[skill]).score,50)
 const fit=analyzeFit(data,roles,[skill,exp]);assert.equal(fit.score,100);assert.equal(fit.rolePriority,2)
 assert.match(fit.rows[0].evidence,/관찰 프로젝트/)
})
test('중복 요건은 한 번만 세며 미확인과 우대 비중을 구별',()=>{
 const fit=analyzeFit({requiredSkills:'데이터 분석,데이터 분석',preferredSkills:'데이터 분석\n연구 설계'},roles,[skill,exp])
 assert.equal(fit.score,67);assert.equal(fit.rows.length,2);assert.equal(fit.rows[1].status,'미확인')
})
test('문장 속 부분 키워드나 학력·연차 조건만으로 충족하지 않음',()=>{
 for (const r of ['데이터 분석 5년 이상','데이터 분석 석사 학위','데이터 분석가']) {
  assert.equal(analyzeFit({requiredSkills:r},roles,[skill,exp]).score,null)
 }
})
test('프로젝트 기술과 단일 결과 입력값을 사용',()=>{
 const project = {...exp,data:{tools:'Figma, Excel',result:'정산 시간 단축'}}
 assert.equal(analyzeFit({requiredSkills:'excel'},roles,[project]).score,100)
 assert.equal(analyzeFit({requiredSkills:'Excel'},roles,[{...project,data:{tools:'Excel'}}]).score,50)
})
