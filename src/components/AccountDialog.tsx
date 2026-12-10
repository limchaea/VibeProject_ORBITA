import {useState} from 'react'
import {Modal} from './Modal'
import {request} from '../lib/store'
import {Icon} from './Icon'
type Mode='register'|'login'|'recover'
export function AccountDialog({initial,onClose,refresh}:{initial:Mode;onClose:()=>void;refresh:()=>Promise<void>}){
 const [mode,setMode]=useState<Mode>(initial),[step,setStep]=useState(1)
 const [email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState('')
 const [purpose,setPurpose]=useState('취업 준비'),[roles,setRoles]=useState(''),[code,setCode]=useState('')
 const [recovery,setRecovery]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [success,setSuccess]=useState('')
 function change(v:Mode){setMode(v);setStep(1);setError('');setPassword('');setSuccess('')}
 async function submit(e:React.FormEvent){e.preventDefault();if(busy)return;setError('');setSuccess('')
  if(mode==='register'&&step===1){setStep(2);return}
  setBusy(true)
  try{
   if(mode==='register'){
    if(!name.trim())throw Error('이름을 입력해 주세요.')
    const ordered=[...new Set(roles.split(',').map(x=>x.trim()).filter(Boolean))]
    const result=await request<{recoveryCode:string}>('auth/register','POST',{name:name.trim(),email,password,roles:ordered,purpose})
    setRecovery(result.recoveryCode);await refresh()
   }else if(mode==='login'){await request('auth/login','POST',{email,password});await refresh();onClose()}
   else {const result=await request<{recoveryCode?:string}>('auth/recover','POST',{email,code:code.trim(),password});
    change('login');setSuccess('비밀번호를 변경했어요. 새 비밀번호로 로그인해 주세요.');if(result.recoveryCode)setRecovery(result.recoveryCode)}
  }catch(err){setError((err as Error).message)}finally{setBusy(false)}
 }
 const title=recovery?'복구 코드를 보관해 주세요':mode==='register'?(step===1?'나의 워크스페이스 만들기':'커리어 시작하기'):mode==='login'?'워크스페이스 로그인':'비밀번호 복구'
 return <Modal title={title} onClose={()=>{if(!busy&&!recovery)onClose()}}>
 {recovery?<div className="recovery-done"><div className="section-icon green"><Icon name="shield" size={22}/></div><p>이 코드는 한 번만 표시돼요. 비밀번호를 잊었을 때 사용할 수 있도록 안전한 곳에 보관해 주세요.</p><code>{recovery}</code><button className="btn primary" onClick={()=>{if(mode==='login')setRecovery('');else onClose()}}>코드를 보관했어요<Icon name="check" size={15}/></button></div>:
 <form className="edit-form" onSubmit={submit}>
  <p className="muted">{mode==='register'?(step===1?'체험 데이터와 분리된 나만의 빈 공간에서 시작해요.':'희망 직무는 자유롭게 추가하고 나중에 바꿀 수 있어요.'):mode==='login'?'이메일과 비밀번호로 저장한 기록을 불러오세요.':'가입할 때 받은 복구 코드로 새 비밀번호를 설정하세요.'}</p>
  {mode==='register'&&<div className="form-step"><i className="filled"/><i className={step===2?'filled':''}/><span>{step} / 2</span></div>}
  {step===1?<><label className="field">이메일<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" required maxLength={254}/></label>
  {mode==='recover'&&<label className="field">복구 코드<input value={code} onChange={e=>setCode(e.target.value)} required/></label>}
  <label className="field">{mode==='recover'?'새 비밀번호':'비밀번호'}<input type="password" autoComplete={mode==='login'?'current-password':'new-password'} value={password} minLength={mode==='login'?1:8} maxLength={128} required onChange={e=>setPassword(e.target.value)} placeholder={mode==='login'?'비밀번호 입력':'8자 이상 입력'}/></label></>:
  <><label className="field">이름 또는 닉네임<input required maxLength={40} value={name} onChange={e=>setName(e.target.value)} placeholder="어떻게 불러드릴까요?"/></label>
  <label className="field">희망 직무<input value={roles} maxLength={200} onChange={e=>setRoles(e.target.value)} placeholder="예: 서비스 기획, 마케팅"/><small>쉼표로 구분해 주세요. 입력한 순서대로 우선순위를 정해요.</small></label>
  <label className="field">준비 목적<select value={purpose} onChange={e=>setPurpose(e.target.value)}>{['취업 준비','이직 준비','직무 전환','자기계발','커리어 기록'].map(p=><option key={p}>{p}</option>)}</select></label></>}
  {error&&<p className="error-note" role="alert">{error}</p>}{success&&<p className="success-note" role="status">{success}</p>}
  <div className="modal-footer">{step===2&&<button className="btn" type="button" disabled={busy} onClick={()=>setStep(1)}>이전</button>}<button className="btn primary" disabled={busy}>{busy?'처리 중…':mode==='register'?(step===1?'다음':'워크스페이스 만들기'):mode==='recover'?'비밀번호 변경':'로그인'}<Icon name="arrow" size={15}/></button></div>
  <div className="auth-links">{mode!=='login'&&<button type="button" onClick={()=>change('login')}>로그인으로 이동</button>}{mode==='login'&&<><button type="button" onClick={()=>change('register')}>새 계정 만들기</button><button type="button" onClick={()=>change('recover')}>비밀번호 복구</button></>}</div>
 </form>}</Modal>
}
