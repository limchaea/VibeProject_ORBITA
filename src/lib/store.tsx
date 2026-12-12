import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile, RecordInput, RecordItem, Workspace } from './types'
import { firebaseConfigured } from './firebase-config'

export type WorkspaceState = {
  workspace: Workspace | null
  save: (item: RecordInput, id?: number) => Promise<void>
  remove: (id: number) => Promise<void>
  updateProfile: (patch: Partial<Profile>) => Promise<void>
  reload: () => Promise<void>
  error: string
  setError: (value: string) => void
}

export const WorkspaceContext = createContext<WorkspaceState | null>(null)

export function useWorkspace() {
  const value = useContext(WorkspaceContext)
  if (!value) throw new Error('WorkspaceProvider 안에서 사용해야 해요.')
  return value
}

const initialWorkspace: Workspace = {
  profile: {
    name: '김지우', roles: ['프로덕트 디자이너', 'UX 리서처'], purpose: '이직 준비 중',
    education: '시각디자인 전공 · 학사', career: '디지털 서비스 디자인 2년',
    bio: '사용자의 일상을 더 편리하게 만드는 경험을 디자인합니다.', link: '',
    goal: '프로젝트 경험 1개를 STAR로 정리하기', email: '', isDemo: true,
  },
  records: [
    { id: 1, kind: 'skill', title: '사용자 리서치', data: { category: '리서치', level: '활용 가능' }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 2, kind: 'skill', title: 'Figma', data: { category: '디자인 도구', level: '숙련' }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 3, kind: 'experience', title: '서비스 온보딩 경험 개선', data: { situation: '첫 방문 이용자가 다음 단계를 찾기 어려워했어요.', task: '시작 화면의 정보 구조와 안내를 개선했어요.', action: '사용자 인터뷰를 진행하고 새로운 시작 화면을 테스트했어요.', result: '테스트에서 이용자가 도움 없이 첫 작업을 마칠 수 있었어요.', skillIds: [1, 2] }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 4, kind: 'strength', title: '문제 해결', data: { description: '사용자 인터뷰로 불편의 원인을 찾고 개선안을 검증해요.', experienceIds: [3] }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 5, kind: 'application', title: '프로덕트 디자이너 채용', data: { company: '모노랩', role: '프로덕트 디자이너', stage: '면접 예정', applied: '', deadline: '', interview: '', url: '', memo: '체험용 지원 기록입니다.', requiredSkills: '', preferredSkills: '', history: [{ stage: '면접 예정', at: '2026-01-01T00:00:00.000Z' }] }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 6, kind: 'todo', title: '포트폴리오 프로젝트 소개 정리', data: { done: false, priority: '높음', due: '', applicationId: 5 }, created_at: '2026-01-01T00:00:00.000Z' },
    { id: 7, kind: 'event', title: 'UX 리서치 스터디', data: { date: '', time: '19:30', category: '학습', memo: '리서치 사례 함께 읽기' }, created_at: '2026-01-01T00:00:00.000Z' },
  ],
}

function DemoWorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspace, setWorkspace] = useState<Workspace>(() => {
    try {
      const saved = localStorage.getItem('orbita-demo-workspace')
      return saved ? JSON.parse(saved) as Workspace : structuredClone(initialWorkspace)
    } catch { return structuredClone(initialWorkspace) }
  })
  const [error, setError] = useState('')
  const publish = (next: Workspace) => {
    setWorkspace(next)
    try { localStorage.setItem('orbita-demo-workspace', JSON.stringify(next)) } catch { /* Storage may be disabled. */ }
  }
  const value = useMemo<WorkspaceState>(() => ({
    workspace,
    async save(item, id) {
      const payload = JSON.parse(JSON.stringify(item)) as RecordInput
      delete payload.data.history
      const now = new Date().toISOString()
      const next = structuredClone(workspace)
      if (id == null) {
        const newId = Math.max(0, ...next.records.map(row => row.id)) + 1
        next.records.push({ ...payload, id: newId, created_at: now })
      } else {
        next.records = next.records.map(row => row.id === id ? { ...row, ...payload,
          data: { ...payload.data, ...(row.kind === 'application' ? { history: [...(row.data.history ?? []), ...(row.data.stage !== item.data.stage ? [{ stage: item.data.stage ?? '', at: now }] : [])] } : {}) } } as RecordItem : row)
      }
      publish(next)
    },
    async remove(id) {
      const next = structuredClone(workspace)
      next.records = next.records.filter(row => row.id !== id).map(row => row.kind === 'experience'
        ? { ...row, data: { ...row.data, skillIds: row.data.skillIds?.filter(value => value !== id) } }
        : row)
      publish(next)
    },
    async updateProfile(patch) { publish({ ...workspace, profile: { ...workspace.profile, ...patch } }) },
    async reload() { setError('') },
    error,
    setError,
  }), [workspace, error])
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

function demoRows(key: string): Record<string, unknown>[] {
  try { return JSON.parse(localStorage.getItem(`orbita-demo-${key}`) ?? '[]') as Record<string, unknown>[] } catch { return [] }
}
function saveDemoRows(key: string, rows: Record<string, unknown>[]) {
  localStorage.setItem(`orbita-demo-${key}`, JSON.stringify(rows))
}
function demoRequest<T>(path: string, method: string, body?: unknown, key?: string): T {
  const payload = (body ?? {}) as Record<string, unknown>
  if (path === 'workspace' && method === 'GET') return structuredClone(initialWorkspace) as unknown as T
  if (path === 'notes' && method === 'GET') return demoRows('notes').sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))) as unknown as T
  if (path === 'notes' && method === 'POST') {
    const rows = demoRows('notes'), value = String(payload.body ?? '').trim()
    const duplicate = key ? rows.find(row => row.requestKey === key && row.body === value) : undefined
    if (duplicate) return duplicate as unknown as T
    if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
    const at = new Date().toISOString(), saved = { id: Date.now(), body: value, createdAt: at, updatedAt: at, ...(key ? { requestKey: key } : {}) }
    saveDemoRows('notes', [saved, ...rows]); return saved as unknown as T
  }
  const note = path.match(/^notes\/(\d+)$/)
  if (note) {
    const rows = demoRows('notes'), id = Number(note[1])
    if (method === 'DELETE') { saveDemoRows('notes', rows.filter(row => row.id !== id)); return { ok: true } as T }
    if (method === 'PUT') {
      const value = String(payload.body ?? '').trim(), current = rows.find(row => row.id === id)
      if (!current) throw new Error('해당 메모를 찾을 수 없어요.')
      if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
      const saved = { ...current, body: value, updatedAt: new Date().toISOString() }
      saveDemoRows('notes', rows.map(row => row.id === id ? saved : row)); return saved as unknown as T
    }
  }
  if (path.split('?')[0] === 'portfolio' && method === 'GET') {
    const experienceId = new URLSearchParams(path.split('?')[1] ?? '').get('experienceId')
    return demoRows('portfolio').filter(row => experienceId == null || row.experienceId === Number(experienceId)) as unknown as T
  }
  if (path === 'portfolio' && method === 'POST') {
    const rows = demoRows('portfolio'), title = String(payload.title ?? '').trim(), url = String(payload.url ?? '').trim()
    if (rows.some(row => row.url === url)) throw new Error('이미 등록한 공유 링크예요. 기존 항목을 편집해 주세요.')
    const at = new Date().toISOString(), saved = { ...payload, id: Date.now(), title, url, created_at: at, updated_at: at }
    saveDemoRows('portfolio', [saved, ...rows]); return saved as unknown as T
  }
  const portfolio = path.match(/^portfolio\/(\d+)$/)
  if (portfolio) {
    const id = Number(portfolio[1]), rows = demoRows('portfolio')
    if (method === 'DELETE') { saveDemoRows('portfolio', rows.filter(row => row.id !== id)); return { ok: true } as T }
    if (method === 'PUT') {
      const current = rows.find(row => row.id === id)
      if (!current) throw new Error('포트폴리오 링크를 찾을 수 없어요.')
      const saved = { ...current, ...payload, updated_at: new Date().toISOString() }
      saveDemoRows('portfolio', rows.map(row => row.id === id ? saved : row)); return saved as unknown as T
    }
  }
  throw new Error('로그인하거나 체험 워크스페이스에서 다시 시도해 주세요.')
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [RuntimeProvider, setRuntimeProvider] = useState<((props: { children: ReactNode }) => JSX.Element) | null>(null)
  useEffect(() => {
    if (!firebaseConfigured) return
    let active = true
    import('./store-live').then(module => {
      if (active) setRuntimeProvider(() => module.RuntimeWorkspaceProvider)
    }).catch(cause => {
      console.error('Firebase 초기화 실패', cause)
    })
    return () => { active = false }
  }, [])
  if (!firebaseConfigured) return <DemoWorkspaceProvider>{children}</DemoWorkspaceProvider>
  if (!RuntimeProvider) return <div className="loadingScreen"><p>워크스페이스를 불러오고 있어요…</p></div>
  return <RuntimeProvider>{children}</RuntimeProvider>
}

export async function request<T = unknown>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
  if (!firebaseConfigured) return demoRequest<T>(path, method, body, key)
  const module = await import('./store-live')
  return module.request<T>(path, method, body, key)
}
