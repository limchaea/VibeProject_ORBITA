import {useState} from 'react'
import {Profile,Navigate} from '../lib/types'
import {request} from '../lib/store'
import {AccountDialog} from './AccountDialog'
import {PageTitle,SectionTitle} from './UI'
import {Icon} from './Icon'
import {Modal} from './Modal'
import {firebaseConfigured} from '../lib/firebase'
export function Settings({profile,navigate,refresh}:{profile:Profile;navigate:Navigate;refresh:()=>Promise<void>}){
 const [auth,setAuth]=useState<'register'|'login'|null>(null),[logout,setLogout]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('')
 return <><PageTitle title="워크스페이스 설정" sub="나의 계정과 기록의 저장 환경을 확인하세요."/>
 <div className="settings-grid"><section className="tile"><SectionTitle label="MY WORKSPACE" title="계정 및 프로필" icon="user"/>
 <div className="settings-id"><span className="avatar">{profile.name[0]}</span><div><h3>{profile.name}</h3><p>{profile.isDemo?'체험용 예시 워크스페이스':profile.email}</p></div></div>
 <p className="setting-text">{profile.isDemo?'현재 예시 기록을 자유롭게 편집할 수 있어요. 개인 계정을 만들면 빈 워크스페이스에서 나만의 기록을 시작해요.':'이 계정에서 작성한 경험과 역량은 희망 직무를 바꿔도 유지돼요.'}</p>
 <div className="setting-actions">{profile.isDemo?<><button className="btn primary" onClick={()=>setAuth('register')}>내 워크스페이스 만들기</button><button className="btn" onClick={()=>setAuth('login')}>로그인</button></>:<button className="btn" onClick={()=>setLogout(true)}><Icon name="logout" size={15}/>로그아웃</button>}</div>
 <button className="settings-row" onClick={()=>navigate('career',{tab:'프로필',create:true})}><span><b>프로필 및 희망 직무</b><small>{profile.roles.join(' · ')||'희망 직무 미설정'}</small></span><Icon name="right" size={16}/></button>
 </section><section className="tile"><SectionTitle label="DATA & CONNECTIONS" title="저장 및 연결 상태" icon="shield" tone="green"/>
 <div className="connection-row"><div><b>개인 기록 저장소</b><small>Cloud Firestore · 규칙 배포 후 회원별 저장</small></div><span className={`badge ${firebaseConfigured?'green':'gray'}`}>{firebaseConfigured?'연결 정보 있음':'미설정'}</span></div>
 <div className="connection-row"><div><b>날짜 및 시간대</b><small>일정과 마감일은 한국 시간 기준</small></div><span className="tz">Asia/Seoul</span></div>
 <div className="connection-row"><div><b>계정 서비스</b><small>Firebase Authentication · 이메일/비밀번호 제공자</small></div><span className={`badge ${firebaseConfigured?'green':'gray'}`}>{firebaseConfigured?'연결 정보 있음':'미설정'}</span></div>
 <div className="connection-row"><div><b>공고 링크 가져오기</b><small>공개 원문만 조회 · 스크랩 계정 동기화 없음</small></div><span className="badge blue">요청 시 조회</span></div>
 <div className="connection-row"><div><b>AI · 채용 계정 · 자동 알림</b><small>외부 계정 및 정기 수집은 연결하지 않았어요</small></div><span className="badge gray">미연결</span></div>
 <p className="form-tip"><Icon name="info" size={15}/>체험 기록은 이 브라우저에만 저장되고, 계정 기록은 Firebase에 저장돼요.</p></section></div>
 {auth&&<AccountDialog initial={auth} refresh={refresh} onClose={()=>setAuth(null)}/>}
 {logout&&<Modal title="로그아웃할까요?" onClose={()=>{if(!busy)setLogout(false)}}><p className="muted">개인 기록은 그대로 보관되며, 다시 로그인해 불러올 수 있어요.</p>{error&&<p className="error-note">{error}</p>}
 <div className="modal-footer"><button className="btn" onClick={()=>setLogout(false)}>취소</button><button className="btn primary" disabled={busy} onClick={async()=>{setBusy(true);try{await request('auth/logout','POST');await refresh();setLogout(false);navigate('home')}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}>로그아웃</button></div></Modal>}</>
}
