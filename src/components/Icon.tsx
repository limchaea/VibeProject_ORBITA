import { CSSProperties, useId } from 'react'
import { APP_NAME } from '../lib/brand'
const shapes: Record<string, React.ReactNode> = {
 note:<><path d="M5 3.5h14a1 1 0 0 1 1 1V15l-5 5H5a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1ZM20 15h-5v5M8 8h8M8 12h5"/></>,
 archive:<><rect x="3" y="3.5" width="18" height="4.5" rx="1.2"/><path d="M4.5 8v11.5a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V8M9 12h6"/></>,
 home:<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></>,
 grid:<><rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/></>,
 check:<path d="m5 12 4.5 4.5L19 7"/>,
 todo:<><rect x="3.5" y="4" width="17" height="17" rx="3"/><path d="m7.5 12 3 3 6-6"/></>,
 calendar:<><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-14 4h2m3 0h2"/></>,
 user:<><circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></>,
 profile:<><rect x="2.5" y="4" width="19" height="16" rx="2.5"/><circle cx="9" cy="10" r="2.3"/><path d="M5.5 16.5a3.5 3.5 0 0 1 7 0M15 9h3.5M15 13h3.5"/></>,
 layers:<><path d="m12 3 10 5-10 5L2 8zM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
 folder:<path d="M3 5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/>,
 skill:<><rect x="3" y="13" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/></>,
 briefcase:<><rect x="2.5" y="7" width="19" height="14" rx="3"/><path d="M8 7V4h8v3M3 12c4 3 14 3 18 0M10 12v4h4v-4"/></>,
 board:<><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16m6-16v16"/></>,
 sparkles:<><path d="m10 4 2.1 6L18 12l-5.9 2-2.1 6-2-6-6-2 6-2zM19 2l.9 2.5L22.5 5.5l-2.6 1-.9 2.5-.8-2.5-2.7-1 2.7-1z"/></>,
 flag:<><path d="M5 22V3m0 1c4-4 8 4 15 0l-2 5 2 4c-7 4-11-4-15 0"/></>,
 star:<path d="m12 2.8 2.8 5.7 6.3 1-4.6 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2-4.6-4.4 6.3-1z"/>,
 book:<><path d="M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 2 3-3 6-3 10-2V4c-4-1-7-1-10 2Zm0 0v15"/></>,
 settings:<><path d="m10 3-.8 2.3-2 .9-2.2-.6L3 9l1.7 1.7v2.6L3 15l2 3.4 2.2-.6 2 .9L10 21h4l.8-2.3 2-.9 2.2.6 2-3.4-1.7-1.7v-2.6L21 9l-2-3.4-2.2.6-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/></>,
 bell:<><path d="M4.5 17h15L18 14V9a6 6 0 0 0-12 0v5zM10 20a2 2 0 0 0 4 0"/></>,
 plus:<path d="M12 5v14M5 12h14"/>, x:<path d="m6 6 12 12M18 6 6 18"/>,
 right:<path d="m9 5 7 7-7 7"/>,left:<path d="m15 5-7 7 7 7"/>, down:<path d="m5 9 7 7 7-7"/>,
 arrow:<path d="M3 12h17m-6-6 6 6-6 6"/>,upRight:<path d="M6 18 18 6M6 6h12v12"/>,
 clock:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>, info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.5"/></>,
 list:<><path d="M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1"/></>,
 edit:<><path d="m14 5 5 5M4 20l5-1 12-12-5-5L4 14z"/></>,
 trash:<><path d="M3 6h18M8 6V3h8v3M5 6l1 14h12l1-14M10 10v6m4-6v6"/></>,
 target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></>,
 leaf:<><path d="M4 18C0 6 8 4 21 3c0 12-6 20-17 15Zm0 3L15 10"/></>,
 panel:<><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/></>,
 menu:<path d="M3 6h18M3 12h18M3 18h18"/>,more:<><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
 shield:<><path d="m12 2 8 3v6c0 5-4 8-8 11-4-3-8-6-8-11V5z"/><path d="m8 12 3 3 5-6"/></>,
 search:<><circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/></>,
 link:<><path d="m10 14 4-4m-6 3-2 2a3 3 0 0 0 4 4l3-3m-2-8 3-3a3 3 0 0 1 5 4l-3 3"/></>,
 award:<><circle cx="12" cy="8" r="5"/><path d="m8 12-2 9 6-3 6 3-2-9"/></>,
 sun:<><circle cx="12" cy="12" r="4"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2.2 2.2m11.6 11.6L20 20M4 20l2.2-2.2M18 6l2-2"/></>,
 logout:<><path d="M10 3H4v18h6m0-9h11m-4-4 4 4-4 4"/></>,
}
const aliases:Record<string,string> = {briefcaseBusiness:'briefcase',chevronRight:'right',chevronDown:'down',
 'arrow-right':'arrow','chevron-right':'right','chevron-down':'down',pencil:'edit',trash2:'trash',
 'folder-open':'folder',userRound:'user',chart:'skill',kanban:'board',checkSquare:'todo',building:'briefcase',
 'external-link':'upRight',externalLink:'upRight',graduation:'book',activity:'flag',heart:'star'}
export function Icon({name,size=18,style,className=''}:{name:string;size?:number;style?:CSSProperties;className?:string}) {
 return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none"
 stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}>
 {shapes[aliases[name] || name] || shapes.layers}</svg>
}
export function OrbitMark({size=60}:{size?:number}) {
  const id = useId()
  const paint = `url(#${id})`
  return <svg width={size} height={size} viewBox="0 0 80 80" fill="none" aria-hidden="true" focusable="false">
    <defs><linearGradient id={id} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
      <stop stopColor="var(--chart-2)"/><stop offset="1" stopColor="var(--color-accent)"/>
    </linearGradient></defs>
    <g stroke={paint} strokeWidth="1.5">
      <circle cx="40" cy="40" r="33.5" strokeDasharray="176 4 23 8" transform="rotate(13 40 40)"/>
      <circle cx="40" cy="40" r="25"/>
      <circle cx="40" cy="40" r="17.5" strokeDasharray="98 12" transform="rotate(-91 40 40)"/>
    </g>
    <g fill={paint}><circle cx="65.7" cy="18.5" r="4.1"/><circle cx="7.2" cy="33.2" r="2.9"/>
      <circle cx="64.8" cy="62.6" r="3.7"/>
      <path d="M40 27c2 10 3 11 13 13-10 2-11 3-13 13-2-10-3-11-13-13 10-2 11-3 13-13Z"/>
    </g>
  </svg>
}
export function Brand() {
  return <div className="brand"><OrbitMark/><span>{APP_NAME}</span></div>
}
