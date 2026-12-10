import { useCallback,useEffect,useRef,useState } from 'react'
import { api } from './api'
import { Profile,RecordInput,Workspace } from './types'
export async function request<T=unknown>(path:string,method='GET',body?:unknown,key?:string):Promise<T>{
 let response:Response
 try{response=await api(path,{method,credentials:'same-origin',cache:'no-store',headers:body?{'Content-Type':'application/json',...(key?{'Idempotency-Key':key}:{})}:undefined,
  body:body===undefined?undefined:JSON.stringify(body)})}
 catch{throw Error('연결이 원활하지 않아요. 네트워크를 확인한 후 다시 시도해 주세요.')}
 let data
 try{data=await response.json()}catch{throw Error('응답을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.')}
 if(!response.ok)throw Error(typeof data.detail==='string'?data.detail:'입력한 값과 연결 상태를 확인해 주세요.')
 return data as T
}
let initial:Promise<Workspace>|undefined
export function useWorkspace(){
 const [workspace,setWorkspace]=useState<Workspace|null>(null)
 const [error,setError]=useState('')
 const pending=useRef(new Map<string,string>())
 const reload=useCallback(async()=>{
  const data=await request<Workspace>('workspace')
  setWorkspace(data);setError('')
 },[])
 useEffect(()=>{let alive=true
  initial??=request<Workspace>('workspace')
  initial.then(w=>{if(alive)setWorkspace(w)}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{initial=undefined})
  return ()=>{alive=false}
 },[])
 async function save(item:RecordInput,id?:number){
  const payload:RecordInput={kind:item.kind,title:item.title,data:{...item.data}}
  delete payload.data.history
  const fingerprint=JSON.stringify(payload)
  let key:string|undefined
  if(!id){
   key=pending.current.get(fingerprint)
   if(!key){
    key=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('')
    pending.current.set(fingerprint,key)
   }
  }
  await request(id?`records/${id}`:'records',id?'PUT':'POST',payload,key)
  await reload()
  pending.current.delete(fingerprint)
 }
 async function remove(id:number){await request(`records/${id}`,'DELETE');await reload()}
 async function updateProfile(patch:Partial<Profile>){await request('profile','PATCH',patch);await reload()}
 return {workspace,reload,save,remove,updateProfile,error,setError}
}
