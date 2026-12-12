import {
  collection, collectionGroup, deleteDoc, doc, getDoc, getDocs, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, where, writeBatch, type Firestore,
} from 'firebase/firestore/lite'

export type OrbitProfile = { uid: string; nickname: string; bio: string; roles: string[]; interests: string[]; goal: string; friendCode: string }
export type FriendRequest = { id: string; fromUid: string; fromName: string; toUid: string; toName: string; status: 'pending'|'accepted'|'declined'; createdAt?: unknown }
export type OrbitFriend = { uid: string; nickname: string; bio: string; roles: string[]; interests: string[]; goal: string }
export type Group = { id: string; ownerId: string; name: string; description: string; category: string; goal: string; startDate: string; endDate: string; maxMembers: number; status: 'active'|'archived'; membershipStatus?: 'active'|'invited'; createdAt?: unknown }
export type Member = { uid: string; name: string; role: 'owner'|'member'; status: 'invited'|'active'; invitedBy?: string }
export type StudyTask = { id: string; title: string; description: string; priority: string; assigneeId: string; startDate: string; dueDate: string; createdBy: string; completions: Record<string, boolean> }
export type StudyEvent = { id: string; title: string; description: string; startAt: string; endAt: string; participantIds: string[]; memo: string; createdBy: string }
const profileDoc=(db:Firestore,uid:string)=>doc(db,'orbitProfiles',uid)
const friendDoc=(db:Firestore,a:string,b:string)=>doc(db,'friendships',[a,b].sort().join('_'))
const memberCol=(db:Firestore,id:string)=>collection(db,'studyGroups',id,'members')
const iso=(v:unknown)=>v instanceof Timestamp?v.toDate().toISOString():typeof v==='string'?v:''
const userName=(name:string)=>name.trim().slice(0,40)
export async function getOrbitProfile(db:Firestore,uid:string){const s=await getDoc(profileDoc(db,uid));return s.exists()?{uid,...s.data()} as OrbitProfile:null}
export async function ensureOrbitProfile(db:Firestore,uid:string,name:string){
  const ref=profileDoc(db,uid),s=await getDoc(ref)
  const fallbackName=userName(name)
  if(s.exists()){
    const current=s.data()
    if((!current.nickname||current.nickname==='ORBITA 회원')&&fallbackName&&fallbackName!=='ORBITA 회원'){
      await setDoc(ref,{nickname:fallbackName,updatedAt:serverTimestamp()},{merge:true})
      return {...current,uid,nickname:fallbackName} as OrbitProfile
    }
    return {...current,uid} as OrbitProfile
  }
  const code=Array.from(crypto.getRandomValues(new Uint8Array(6)),x=>'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%32]).join('')
  const p={nickname:fallbackName||'ORBITA 회원',bio:'',roles:[],interests:[],goal:'',friendCode:code,updatedAt:serverTimestamp()}
  await setDoc(ref,p);await setDoc(doc(db,'friendCodes',code),{uid,createdAt:serverTimestamp()});return {uid,...p} as OrbitProfile
}
export async function updateOrbitProfile(db:Firestore,uid:string,patch:Partial<OrbitProfile>){
 const keys=['nickname','bio','roles','interests','goal'] as const;const clean:Record<string,unknown>={updatedAt:serverTimestamp()}
 for(const k of keys)if(k in patch)clean[k]=patch[k]
 if(typeof clean.nickname==='string')clean.nickname=userName(clean.nickname)
 await setDoc(profileDoc(db,uid),clean,{merge:true})
}
export async function searchFriendCode(db:Firestore,code:string){
 const normalized=code.trim().toUpperCase();if(!/^[A-HJ-NP-Z2-9]{6}$/.test(normalized))throw new Error('친구 코드는 영문 대문자와 숫자 6자리예요.')
 const s=await getDoc(doc(db,'friendCodes',normalized));if(!s.exists())throw new Error('해당 친구 코드를 찾을 수 없어요.')
 const uid=String(s.data().uid);const p=await getOrbitProfile(db,uid);if(!p)throw new Error('프로필을 찾을 수 없어요.');return p
}
export async function sendFriendRequest(db:Firestore,fromUid:string,to:OrbitProfile,fromName:string){
 if(fromUid===to.uid)throw new Error('내 계정에는 친구 요청을 보낼 수 없어요.')
 const id=[fromUid,to.uid].sort().join('_'),ref=doc(db,'friendRequests',id),edge=friendDoc(db,fromUid,to.uid)
 await runTransaction(db,async tx=>{const [r,f]=await Promise.all([tx.get(ref),tx.get(edge)]);if(f.exists())throw new Error('이미 친구로 연결되어 있어요.')
 if(r.exists()&&r.data().status==='pending')throw new Error('이미 처리 대기 중인 친구 요청이 있어요.')
 tx.set(ref,{fromUid,fromName:userName(fromName)||'ORBITA 회원',toUid:to.uid,toName:to.nickname,status:'pending',createdAt:serverTimestamp(),updatedAt:serverTimestamp()})})
}
export async function listFriendRequests(db:Firestore,uid:string){const [incoming,outgoing]=await Promise.all([getDocs(query(collection(db,'friendRequests'),where('toUid','==',uid),where('status','==','pending'))),getDocs(query(collection(db,'friendRequests'),where('fromUid','==',uid),where('status','==','pending')))]);return {incoming:incoming.docs.map(s=>({id:s.id,...s.data()} as FriendRequest)),outgoing:outgoing.docs.map(s=>({id:s.id,...s.data()} as FriendRequest))}}
export async function answerFriendRequest(db:Firestore,uid:string,r:FriendRequest,accept:boolean){
 const from=await getOrbitProfile(db,r.fromUid),to=await getOrbitProfile(db,r.toUid);if(!from||!to)throw new Error('프로필 정보를 찾을 수 없어요.')
 await runTransaction(db,async tx=>{const ref=doc(db,'friendRequests',r.id),cur=await tx.get(ref);if(!cur.exists()||cur.data().status!=='pending'||![r.fromUid,r.toUid].includes(uid))throw new Error('요청 상태가 변경됐어요. 새로고침해 주세요.')
 tx.update(ref,{status:accept?'accepted':'declined',updatedAt:serverTimestamp()})
 if(accept){const edge=friendDoc(db,r.fromUid,r.toUid);tx.set(edge,{uids:[r.fromUid,r.toUid].sort(),createdAt:serverTimestamp()})}})
}
export async function listFriends(db:Firestore,uid:string):Promise<OrbitFriend[]>{const s=await getDocs(query(collection(db,'friendships'),where('uids','array-contains',uid)));return Promise.all(s.docs.map(async row=>{const other=(row.data().uids as string[]).find(x=>x!==uid);if(!other)return null;const p=await getOrbitProfile(db,other);return p?{uid:p.uid,nickname:p.nickname,bio:p.bio||'',roles:p.roles||[],interests:p.interests||[],goal:p.goal||''}:null})).then(x=>x.filter(Boolean) as OrbitFriend[])}
export async function removeFriend(db:Firestore,uid:string,other:string){await deleteDoc(friendDoc(db,uid,other))}
export async function createGroup(db:Firestore,uid:string,name:string,fields:Omit<Group,'id'|'ownerId'|'name'|'status'|'createdAt'>){const ref=doc(collection(db,'studyGroups'));const batch=writeBatch(db);batch.set(ref,{ownerId:uid,name:name.trim(),memberIds:[uid],...fields,status:'active',createdAt:serverTimestamp(),updatedAt:serverTimestamp()});batch.set(doc(db,'studyGroups',ref.id,'members',uid),{uid,name:'',role:'owner',status:'active',joinedAt:serverTimestamp()});await batch.commit();await addActivity(db,ref.id,uid,'group_created',ref.id);return ref.id}
export async function listGroups(db:Firestore,uid:string):Promise<Group[]>{
 const [owned,members]=await Promise.all([
  getDocs(query(collection(db,'studyGroups'),where('ownerId','==',uid))),
  getDocs(query(collectionGroup(db,'members'),where('uid','==',uid),where('status','in',['active','invited']))),
 ])
 const ownedById=new Map(owned.docs.map(row=>[row.id,row])),ids=new Set(owned.docs.map(row=>row.id))
 const membershipStatus=new Map<string,'active'|'invited'>()
 for(const row of members.docs){const parent=row.ref.parent.parent;if(parent){ids.add(parent.id);membershipStatus.set(parent.id,row.data().status as 'active'|'invited')}}
 const rows=await Promise.all([...ids].map(async id=>ownedById.get(id)||await getDoc(doc(db,'studyGroups',id))))
 return rows.filter(row=>row.exists()).map(row=>({id:row.id,...row.data(),startDate:iso(row.data().startDate),endDate:iso(row.data().endDate),membershipStatus:ownedById.has(row.id)?'active':membershipStatus.get(row.id)} as Group))
}
export async function inviteGroupMember(db:Firestore,group:Group,uid:string,name:string){const ref=doc(db,'studyGroups',group.id);await runTransaction(db,async tx=>{const g=await tx.get(ref);if(!g.exists())throw new Error('스터디를 찾을 수 없어요.');const ids=(g.data().memberIds||[]) as string[];if(ids.includes(uid))throw new Error('이미 초대했거나 참여 중인 친구예요.');if(ids.length>=Number(g.data().maxMembers||99))throw new Error('스터디 모집 인원이 가득 찼어요.');tx.set(doc(db,'studyGroups',group.id,'members',uid),{uid,name:userName(name),role:'member',status:'invited',invitedBy:group.ownerId,invitedAt:serverTimestamp()});tx.update(ref,{memberIds:[...ids,uid],updatedAt:serverTimestamp()})})}
export async function answerGroupInvite(db:Firestore,groupId:string,uid:string,accept:boolean){const batch=writeBatch(db),m=doc(db,'studyGroups',groupId,'members',uid);if(accept)batch.update(m,{status:'active',joinedAt:serverTimestamp()});else{batch.delete(m);const s=await getDoc(doc(db,'studyGroups',groupId));batch.update(doc(db,'studyGroups',groupId),{memberIds:(s.data()?.memberIds||[]).filter((x:string)=>x!==uid),updatedAt:serverTimestamp()})}await batch.commit();if(accept)await addActivity(db,groupId,uid,'group_joined',uid)}
export async function listMembers(db:Firestore,id:string):Promise<Member[]>{const s=await getDocs(memberCol(db,id));return s.docs.map(x=>({uid:x.id,...x.data()} as Member))}
export async function leaveGroup(db:Firestore,id:string,uid:string){const ref=doc(db,'studyGroups',id),s=await getDoc(ref);if(!s.exists())return;const batch=writeBatch(db);batch.delete(doc(db,'studyGroups',id,'members',uid));batch.update(ref,{memberIds:(s.data().memberIds||[]).filter((x:string)=>x!==uid),updatedAt:serverTimestamp()});await batch.commit()}
export async function saveTask(db:Firestore,gid:string,uid:string,input:Omit<StudyTask,'id'|'createdBy'|'completions'>,id?:string){const ref=id?doc(db,'studyGroups',gid,'tasks',id):doc(collection(db,'studyGroups',gid,'tasks'));const old=id?await getDoc(ref):null;await setDoc(ref,{...input,createdBy:old?.data()?.createdBy||uid,updatedAt:serverTimestamp(),...(id?{createdAt:old?.data()?.createdAt}:{createdAt:serverTimestamp()})},{merge:true});return ref.id}
export async function listTasks(db:Firestore,id:string):Promise<StudyTask[]>{const s=await getDocs(collection(db,'studyGroups',id,'tasks'));return Promise.all(s.docs.map(async x=>{const c=await getDocs(collection(db,'studyGroups',id,'tasks',x.id,'completions'));return {id:x.id,...x.data(),completions:Object.fromEntries(c.docs.map(y=>[y.id,Boolean(y.data().done)]))} as StudyTask}))}
export async function toggleTask(db:Firestore,gid:string,tid:string,uid:string,done:boolean){await setDoc(doc(db,'studyGroups',gid,'tasks',tid,'completions',uid),{done,updatedAt:serverTimestamp()},{merge:true})}
export async function deleteTask(db:Firestore,gid:string,tid:string){await deleteDoc(doc(db,'studyGroups',gid,'tasks',tid))}
export async function saveStudyEvent(db:Firestore,gid:string,uid:string,input:Omit<StudyEvent,'id'|'createdBy'>,id?:string){const ref=id?doc(db,'studyGroups',gid,'events',id):doc(collection(db,'studyGroups',gid,'events'));await setDoc(ref,{...input,createdBy:uid,updatedAt:serverTimestamp(),...(id?{}:{createdAt:serverTimestamp()})},{merge:true});return ref.id}
export async function listEvents(db:Firestore,id:string):Promise<StudyEvent[]>{const s=await getDocs(collection(db,'studyGroups',id,'events'));return s.docs.map(x=>({id:x.id,...x.data(),startAt:iso(x.data().startAt),endAt:iso(x.data().endAt)} as StudyEvent))}
export async function deleteStudyEvent(db:Firestore,gid:string,id:string){await deleteDoc(doc(db,'studyGroups',gid,'events',id))}
export async function addActivity(db:Firestore,gid:string,uid:string,type:string,targetId:string){const ref=doc(collection(db,'studyGroups',gid,'activities'));await setDoc(ref,{uid,type,targetId,createdAt:serverTimestamp()})}
export async function listActivity(db:Firestore,gid:string){const s=await getDocs(collection(db,'studyGroups',gid,'activities'));return s.docs.map(x=>({id:x.id,...x.data(),createdAt:iso(x.data().createdAt)}))}
