import { ReactNode, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './Icon'
import { APP_NAME } from '../lib/brand'
export function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){
 const id=useId()
 const panel=useRef<HTMLDivElement>(null)
 const close=useRef(onClose)
 close.current=()=>{
  if(!panel.current?.querySelector('[aria-busy="true"]'))onClose()
 }
 useEffect(()=>{
  const prev=document.activeElement as HTMLElement | null
  const old=document.body.style.overflow
  document.body.style.overflow='hidden'
  const backdrop=panel.current?.parentElement
  const visualViewport=window.visualViewport
  const updateViewport=()=>{
   if(!backdrop)return
   backdrop.style.setProperty('--modal-visual-height',`${visualViewport?.height??window.innerHeight}px`)
   backdrop.style.setProperty('--modal-visual-top',`${visualViewport?.offsetTop??0}px`)
  }
  updateViewport()
  visualViewport?.addEventListener('resize',updateViewport)
  visualViewport?.addEventListener('scroll',updateViewport)
  window.addEventListener('resize',updateViewport)
  const timer=setTimeout(()=>{
   const f=panel.current?.querySelector<HTMLElement>('input:not([type=checkbox]),textarea,select')
   const touchViewport=window.matchMedia('(pointer: coarse)').matches||window.innerWidth<=639
   if(touchViewport)panel.current?.focus({preventScroll:true})
   else (f || panel.current)?.focus()
  },30)
  function handle(e:KeyboardEvent){
   if(e.key==='Escape')close.current()
   if(e.key!=='Tab')return
   const el=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),select,textarea,a[href],[tabindex="0"]')||[]).filter(x=>x.offsetParent!==null)
   const first=el[0],last=el[el.length-1]
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
  document.addEventListener('keydown',handle)
  return ()=>{clearTimeout(timer);visualViewport?.removeEventListener('resize',updateViewport);visualViewport?.removeEventListener('scroll',updateViewport);window.removeEventListener('resize',updateViewport);document.body.style.overflow=old;document.removeEventListener('keydown',handle);prev?.focus()}
 },[])
 return createPortal(<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)close.current()}}>
  <div ref={panel} className="modal-panel" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
   <div className="modal-heading"><div><span className="eyebrow">{APP_NAME} WORKSPACE</span><h2 id={id}>{title}</h2></div>
    <button className="icon-btn" onClick={()=>close.current()} aria-label="닫기"><Icon name="x"/></button></div>
   {children}
  </div>
 </div>,document.body)
}
