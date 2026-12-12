import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { WorkspaceContext } from './store'
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut, updateProfile as updateAuthProfile,
  type User,
} from 'firebase/auth'
import {
  collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, where,
} from 'firebase/firestore/lite'
import { firebaseAuth, firestore, requireFirebase } from './firebase'
import { deleteRecord, getWorkspace, listRecords, saveProfile, saveRecord, toIso } from './firebase-data'
import { readPosting } from './posting-client'
import { api } from './api'
import { FitSource, JobAnalysis, Profile, RecordInput, RecordItem, Workspace } from './types'

const EMPTY_PROFILE: Profile = {
  name: '', roles: [], purpose: '취업 준비', education: '', career: '',
  bio: '', link: '', goal: '', email: '', isDemo: false,
}

let demoWorkspace: Workspace = {
  profile: { ...EMPTY_PROFILE, name: '김지우', roles: ['프로덕트 디자이너', 'UX 리서처'], purpose: '이직 준비 중',
    education: '시각디자인 전공 · 학사', career: '디지털 서비스 디자인 2년',
    bio: '사용자의 일상을 더 편리하게 만드는 경험을 디자인합니다.', goal: '프로젝트 경험 1개를 STAR로 정리하기', isDemo: true },
  records: [
    { id: 1, kind: 'skill', title: '사용자 리서치', data: { category: '리서치', level: '활용 가능' }, created_at: new Date().toISOString() },
    { id: 2, kind: 'skill', title: 'Figma', data: { category: '디자인 도구', level: '숙련' }, created_at: new Date().toISOString() },
    { id: 3, kind: 'experience', title: '서비스 온보딩 경험 개선', data: { situation: '첫 방문 이용자가 다음 단계를 찾기 어려워했어요.', task: '시작 화면의 정보 구조와 안내를 개선했어요.', action: '사용자 인터뷰를 진행하고 새로운 시작 화면을 테스트했어요.', result: '테스트에서 이용자가 도움 없이 첫 작업을 마칠 수 있었어요.', skillIds: [1, 2] }, created_at: new Date().toISOString() },
    { id: 4, kind: 'strength', title: '문제 해결', data: { description: '사용자 인터뷰로 불편의 원인을 찾고 개선안을 검증해요.', experienceIds: [3] }, created_at: new Date().toISOString() },
    { id: 5, kind: 'application', title: '프로덕트 디자이너 채용', data: { company: '모노랩', role: '프로덕트 디자이너', stage: '면접 예정', applied: '', deadline: '', interview: '', url: '', memo: '체험용 지원 기록입니다.', requiredSkills: '', preferredSkills: '', history: [{ stage: '면접 예정', at: new Date().toISOString() }] }, created_at: new Date().toISOString() },
    { id: 6, kind: 'todo', title: '포트폴리오 프로젝트 소개 정리', data: { done: false, priority: '높음', due: '', applicationId: 5 }, created_at: new Date().toISOString() },
    { id: 7, kind: 'event', title: 'UX 리서치 스터디', data: { date: '', time: '19:30', category: '학습', memo: '리서치 사례 함께 읽기' }, created_at: new Date().toISOString() },
  ],
}
const demoListeners = new Set<(workspace: Workspace) => void>()
function publishDemo(next: Workspace) { demoWorkspace = next; demoListeners.forEach(listener => listener(next)) }
function cloneDemo() { return structuredClone(demoWorkspace) }
function localList(key: string): Record<string, unknown>[] {
  try { return JSON.parse(localStorage.getItem(`orbita-demo-${key}`) ?? '[]') as Record<string, unknown>[] } catch { return [] }
}
function saveLocal(key: string, rows: Record<string, unknown>[]) { localStorage.setItem(`orbita-demo-${key}`, JSON.stringify(rows)) }
function nowIso() { return new Date().toISOString() }
function cleanRecord(item: RecordInput): RecordInput {
  const data = JSON.parse(JSON.stringify(item.data)) as RecordInput['data']
  delete data.history
  return { kind: item.kind, title: item.title.trim(), data }
}
function isUser(value: User | null): value is User { return Boolean(value) }

async function authed() {
  const { auth, db } = requireFirebase()
  const user = auth.currentUser
  if (!user) throw new Error('로그인한 뒤 다시 시도해 주세요.')
  return { auth, db, user }
}

function demoRequest<T>(path: string, method: string, body: unknown, key?: string): T {
  const payload = (body ?? {}) as Record<string, unknown>
  if (path === 'workspace' && method === 'GET') return cloneDemo() as unknown as T
  if (path === 'notes' && method === 'GET') return localList('notes').sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))) as unknown as T
  if (path === 'notes' && method === 'POST') {
    const rows = localList('notes'), value = String(payload.body ?? '').trim()
    const duplicate = key ? rows.find(row => row.requestKey === key && row.body === value) : undefined
    if (duplicate) return duplicate as unknown as T
    if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
    const at = nowIso(), saved = { id: Date.now(), body: value, createdAt: at, updatedAt: at, ...(key ? { requestKey: key } : {}) }
    saveLocal('notes', [saved, ...rows]); return saved as unknown as T
  }
  const noteMatch = path.match(/^notes\/(\d+)$/)
  if (noteMatch) {
    const rows = localList('notes'), id = Number(noteMatch[1])
    if (method === 'DELETE') { saveLocal('notes', rows.filter(row => row.id !== id)); return { ok: true } as unknown as T }
    if (method === 'PUT') {
      const value = String(payload.body ?? '').trim(), current = rows.find(row => row.id === id)
      if (!current) throw new Error('해당 메모를 찾을 수 없어요.')
      if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
      const saved = { ...current, body: value, updatedAt: nowIso() }
      saveLocal('notes', rows.map(row => row.id === id ? saved : row)); return saved as unknown as T
    }
  }
  if (path.split('?')[0] === 'portfolio' && method === 'GET') {
    const exp = new URLSearchParams(path.split('?')[1] ?? '').get('experienceId')
    return localList('portfolio').filter(row => exp == null || row.experienceId === Number(exp)) as unknown as T
  }
  if (path === 'portfolio' && method === 'POST') {
    const rows = localList('portfolio'), title = String(payload.title ?? '').trim(), url = String(payload.url ?? '').trim()
    if (rows.some(row => row.url === url)) throw new Error('이미 등록한 공유 링크예요. 기존 항목을 편집해 주세요.')
    const at = nowIso(), saved = { ...payload, id: Date.now(), title, url, created_at: at, updated_at: at }
    saveLocal('portfolio', [saved, ...rows]); return saved as unknown as T
  }
  const portfolioMatch = path.match(/^portfolio\/(\d+)$/)
  if (portfolioMatch) {
    const id = Number(portfolioMatch[1]), rows = localList('portfolio')
    if (method === 'DELETE') { saveLocal('portfolio', rows.filter(row => row.id !== id)); return { ok: true } as unknown as T }
    if (method === 'PUT') {
      const current = rows.find(row => row.id === id)
      if (!current) throw new Error('포트폴리오 링크를 찾을 수 없어요.')
      const saved = { ...current, ...payload, updated_at: nowIso() }
      saveLocal('portfolio', rows.map(row => row.id === id ? saved : row)); return saved as unknown as T
    }
  }
  throw new Error('로그인하거나 체험 워크스페이스에서 다시 시도해 주세요.')
}

export async function request<T = unknown>(path: string, method = 'GET', body?: unknown, key?: string): Promise<T> {
  const payload = (body ?? {}) as Record<string, unknown>

  if (path === 'auth/register' && method === 'POST') {
    const { auth, db } = requireFirebase()
    const email = String(payload.email ?? '').trim().toLowerCase()
    const password = String(payload.password ?? '')
    if (password.length < 8 || password.length > 128) throw new Error('비밀번호는 8자 이상, 128자 이하로 입력해 주세요.')
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    const displayName = String(payload.name ?? '').trim()
    await updateAuthProfile(credential.user, { displayName })
    await setDoc(doc(db, 'users', credential.user.uid), {
      name: displayName, education: '', career: '', bio: '', link: '', goal: '',
      purpose: String(payload.purpose ?? '취업 준비'),
      roles: Array.isArray(payload.roles) ? payload.roles : [], updatedAt: serverTimestamp(),
    })
    return { ok: true } as unknown as T
  }
  if (path === 'auth/login' && method === 'POST') {
    const { auth } = requireFirebase()
    await signInWithEmailAndPassword(auth, String(payload.email ?? '').trim().toLowerCase(), String(payload.password ?? ''))
    return { ok: true } as unknown as T
  }
  if (path === 'auth/recover' && method === 'POST') {
    const { auth } = requireFirebase()
    await sendPasswordResetEmail(auth, String(payload.email ?? '').trim().toLowerCase())
    return { ok: true } as unknown as T
  }
  if (path === 'auth/logout' && method === 'POST') {
    const { auth } = requireFirebase()
    await signOut(auth)
    return { ok: true } as unknown as T
  }

  if (!firebaseAuth?.currentUser || !firestore) return demoRequest<T>(path, method, body, key)
  const { db, user } = await authed()

  const analysisMatch = path.match(/^applications\/(\d+)\/ai-analysis$/)
  if (analysisMatch) {
    const recordId = Number(analysisMatch[1])
    const historyRef = collection(db, 'users', user.uid, 'jobFitAnalyses')
    if (method === 'GET') {
      const rows = await getDocs(query(historyRef, where('recordId', '==', recordId)))
      return rows.docs.map(row => ({ id: row.id, ...row.data(), createdAt: toIso(row.data().createdAt) } as JobAnalysis))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as unknown as T
    }
    if (method === 'POST') {
      const recordRef = doc(db, 'users', user.uid, 'records', String(recordId))
      const savedRecord = await getDoc(recordRef)
      if (!savedRecord.exists() || savedRecord.data().kind !== 'application') throw new Error('저장된 공고를 찾을 수 없어요.')
      const snapshot = { job: payload.job, career: payload.career, fit: payload.fit }
      const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(snapshot)))
      const hash = [...new Uint8Array(fingerprint)].map(value => value.toString(16).padStart(2, '0')).join('')
      if (!payload.force) {
        const cached = await getDocs(query(historyRef, where('recordId', '==', recordId)))
        const row = cached.docs.find(item => item.data().fingerprint === hash)
        if (row) {
          return { id: row.id, ...row.data(), createdAt: toIso(row.data().createdAt) } as unknown as T
        }
      }
      const token = await user.getIdToken()
      const response = await api(`applications/${recordId}/ai-analysis`, { method: 'POST', headers: {
        'Content-Type': 'application/json', Authorization: `Bearer ${token}`,
      }, body: JSON.stringify({ recordId, job: payload.job, fingerprint: hash }) })
      const result = await response.json().catch(() => ({})) as Record<string, any>
      if (!response.ok) throw new Error(String(result.detail || 'AI 분석에 실패했어요.'))
      const ref = doc(historyRef)
      const createdAt = Timestamp.now()
      const saved = { recordId, createdAt, model: result.model, fingerprint: hash, job: payload.job, fit: payload.fit,
        analysis: result.analysis, inputTokens: result.inputTokens ?? null, outputTokens: result.outputTokens ?? null }
      await setDoc(ref, saved)
      return { id: ref.id, ...saved, createdAt: createdAt.toDate().toISOString() } as unknown as T
    }
  }

  if (path === 'workspace' && method === 'GET') return await getWorkspace(db, user.uid, user.email ?? '') as unknown as T
  if (path === 'profile' && method === 'PATCH') {
    await saveProfile(db, user.uid, payload as Partial<Profile>); return { ok: true } as unknown as T
  }
  if (path === 'records' && method === 'GET') return await listRecords(db, user.uid) as unknown as T
  if (path === 'records' && method === 'POST') {
    const id = await saveRecord(db, user.uid, cleanRecord(payload as unknown as RecordInput))
    return { id } as unknown as T
  }
  const recordMatch = path.match(/^records\/(\d+)$/)
  if (recordMatch) {
    const id = Number(recordMatch[1])
    if (method === 'PUT') { await saveRecord(db, user.uid, cleanRecord(payload as unknown as RecordInput), id); return { id } as unknown as T }
    if (method === 'DELETE') { await deleteRecord(db, user.uid, id); return { ok: true } as unknown as T }
    if (method === 'GET') {
      const snapshot = await getDoc(doc(db, 'users', user.uid, 'records', String(id)))
      if (!snapshot.exists()) throw new Error('해당 기록을 찾을 수 없어요.')
      return { ...snapshot.data(), id } as unknown as T
    }
  }

  if (path === 'notes' && method === 'GET') {
    const result = await getDocs(collection(db, 'users', user.uid, 'notes'))
    return result.docs.map(row => ({ id: Number(row.id), body: row.data().body,
      createdAt: toIso(row.data().createdAt), updatedAt: toIso(row.data().updatedAt) }))
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)) as unknown as T
  }
  if (path === 'notes' && method === 'POST') {
    const value = String(payload.body ?? '').trim()
    if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
    const requestRef = key ? doc(db, 'users', user.uid, 'requests', `note-${key}`) : null
    let noteId = 0
    if (requestRef) {
      await runTransaction(db, async tx => {
        const saved = await tx.get(requestRef)
        if (saved.exists()) {
          if (saved.data().body !== value) throw new Error('요청 내용이 변경됐어요. 다시 시도해 주세요.')
          noteId = Number(saved.data().noteId)
          return
        }
        const counter = doc(db, 'users', user.uid, 'meta', 'noteCounter')
        const count = await tx.get(counter)
        noteId = Number(count.data()?.nextId ?? 0) + 1
        const noteRef = doc(db, 'users', user.uid, 'notes', String(noteId))
        const at = Timestamp.now()
        tx.set(counter, { nextId: noteId, updatedAt: serverTimestamp() })
        tx.set(noteRef, { body: value, createdAt: at, updatedAt: at })
        tx.set(requestRef, { body: value, noteId, createdAt: at })
      })
    } else {
      const counter = doc(db, 'users', user.uid, 'meta', 'noteCounter')
      await runTransaction(db, async tx => {
        const count = await tx.get(counter)
        noteId = Number(count.data()?.nextId ?? 0) + 1
        const at = Timestamp.now()
        tx.set(counter, { nextId: noteId, updatedAt: serverTimestamp() })
        tx.set(doc(db, 'users', user.uid, 'notes', String(noteId)), { body: value, createdAt: at, updatedAt: at })
      })
    }
    const saved = await getDoc(doc(db, 'users', user.uid, 'notes', String(noteId)))
    return { id: noteId, body: value, createdAt: toIso(saved.data()?.createdAt), updatedAt: toIso(saved.data()?.updatedAt) } as unknown as T
  }
  const noteMatch = path.match(/^notes\/(\d+)$/)
  if (noteMatch) {
    const ref = doc(db, 'users', user.uid, 'notes', noteMatch[1])
    if (method === 'PUT') {
      const value = String(payload.body ?? '').trim()
      if (!value || value.length > 4000) throw new Error('메모 내용을 확인해 주세요.')
      const current = await getDoc(ref)
      if (!current.exists()) throw new Error('해당 메모를 찾을 수 없어요.')
      await setDoc(ref, { body: value, updatedAt: serverTimestamp() }, { merge: true })
      return { id: Number(noteMatch[1]), body: value, createdAt: toIso(current.data().createdAt), updatedAt: nowIso() } as unknown as T
    }
    if (method === 'DELETE') { await deleteDoc(ref); return { ok: true } as unknown as T }
  }

  if (path.split('?')[0] === 'portfolio' && method === 'GET') {
    const exp = new URLSearchParams(path.split('?')[1] ?? '').get('experienceId')
    const coll = collection(db, 'users', user.uid, 'portfolioLinks')
    const result = await getDocs(exp == null ? coll : query(coll, where('experienceId', '==', Number(exp))))
    return result.docs.map(row => ({ id: Number(row.id), ...row.data(),
      created_at: toIso(row.data().createdAt), updated_at: toIso(row.data().updatedAt) })) as unknown as T
  }
  if (path === 'portfolio' && method === 'POST') {
    const title = String(payload.title ?? '').trim(), url = String(payload.url ?? '').trim()
    if (!title || title.length > 150 || !/^https?:\/\//i.test(url) || url.length > 2048) throw new Error('공유 링크 정보를 확인해 주세요.')
    const coll = collection(db, 'users', user.uid, 'portfolioLinks')
    const existing = await getDocs(query(coll, where('url', '==', url)))
    if (!existing.empty) throw new Error('이미 등록한 공유 링크예요. 기존 항목을 편집해 주세요.')
    const counter = doc(db, 'users', user.uid, 'meta', 'portfolioCounter')
    let id = 0
    await runTransaction(db, async tx => {
      const count = await tx.get(counter); id = Number(count.data()?.nextId ?? 0) + 1
      const at = Timestamp.now()
      tx.set(counter, { nextId: id, updatedAt: serverTimestamp() })
      tx.set(doc(db, 'users', user.uid, 'portfolioLinks', String(id)), {
        title, url, experienceId: payload.experienceId ?? null, createdAt: at, updatedAt: at,
      })
    })
    return { id, title, url, experienceId: payload.experienceId ?? null, created_at: nowIso(), updated_at: nowIso() } as unknown as T
  }
  const portfolioMatch = path.match(/^portfolio\/(\d+)$/)
  if (portfolioMatch) {
    const ref = doc(db, 'users', user.uid, 'portfolioLinks', portfolioMatch[1])
    if (method === 'PUT') {
      const current = await getDoc(ref)
      if (!current.exists()) throw new Error('포트폴리오 링크를 찾을 수 없어요.')
      const title = String(payload.title ?? '').trim(), url = String(payload.url ?? '').trim()
      if (!title || title.length > 150 || !/^https?:\/\//i.test(url) || url.length > 2048) throw new Error('공유 링크 정보를 확인해 주세요.')
      await setDoc(ref, { title, url, experienceId: payload.experienceId ?? null, updatedAt: serverTimestamp() }, { merge: true })
      return { id: Number(portfolioMatch[1]), ...payload, created_at: toIso(current.data().createdAt), updated_at: nowIso() } as unknown as T
    }
    if (method === 'DELETE') { await deleteDoc(ref); return { ok: true } as unknown as T }
  }

  if (path === 'applications/import-batch' && method === 'POST') {
    const items = payload.items
    if (!Array.isArray(items) || items.length < 1 || items.length > 10) throw new Error('한 번에 공고 1~10개를 선택해 주세요.')
    const all = await listRecords(db, user.uid)
    const known = new Set(all.filter(row => row.kind === 'application').map(row => String(row.data.url ?? '')))
    let added = 0
    for (const raw of items as Record<string, unknown>[]) {
      const url = String(raw.url ?? '').trim()
      if (!url || known.has(url)) continue
      await saveRecord(db, user.uid, { kind: 'application', title: String(raw.title || new URL(url).hostname).slice(0, 120), data: {
        company: String(raw.company ?? ''), role: String(raw.role ?? ''), stage: '관심 공고', url,
        deadline: String(raw.deadline ?? ''), applied: '', interview: '', memo: '', requiredSkills: String(raw.requiredSkills ?? ''), preferredSkills: String(raw.preferredSkills ?? ''),
      } })
      known.add(url); added++
    }
    return { added, skipped: items.length - added } as unknown as T
  }
  const fitMatch = path.match(/^applications\/(\d+)\/fit-source$/)
  if (fitMatch && method === 'POST') {
    const id = Number(fitMatch[1])
    const ref = doc(db, 'users', user.uid, 'records', String(id))
    const current = await getDoc(ref)
    if (!current.exists() || current.data().kind !== 'application') throw new Error('관심 공고가 없어요.')
    const data = current.data().data ?? {}
    if (data.stage !== '관심 공고' || !data.url) throw new Error('원문 링크가 있는 관심 공고만 조회할 수 있어요.')
    const cached = current.data().fitSource as FitSource | undefined
    if (cached && Date.now() - Date.parse(cached.checkedAt) < 86400000) return cached as unknown as T
    const result = await readPosting(String(data.url), new AbortController().signal)
    const source: FitSource = {
      requiredSkills: result.fields.requiredSkills ?? '', preferredSkills: result.fields.preferredSkills ?? '',
      sourceHost: result.sourceHost, message: '', checkedAt: nowIso(),
    }
    if (!source.requiredSkills && !source.preferredSkills) source.message = '원문에 구분된 요건이 없어요. 공고 요건을 직접 입력할 수 있어요.'
    await setDoc(ref, { fitSource: source, updatedAt: serverTimestamp() }, { merge: true })
    return source as unknown as T
  }

  throw new Error('지원하지 않는 Firebase 작업이에요.')
}

export function useWorkspace() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null)
  const [error, setError] = useState('')
  const pending = useRef(new Map<string, string>())
  const reload = useCallback(async () => {
    const current = firebaseAuth?.currentUser
    if (!current || !firestore) { setWorkspace(cloneDemo()); setError(''); return }
    const data = await getWorkspace(firestore, current.uid, current.email ?? '')
    setWorkspace(data); setError('')
  }, [])
  useEffect(() => {
    if (!firebaseAuth || !firestore) {
      setWorkspace(cloneDemo())
      setError('')
      return
    }
    return onAuthStateChanged(firebaseAuth, async user => {
      if (!isUser(user)) { setWorkspace(cloneDemo()); return }
      try { setWorkspace(await getWorkspace(firestore, user.uid, user.email ?? '')); setError('') }
      catch (cause) { setError(cause instanceof Error ? cause.message : '워크스페이스를 불러오지 못했어요.') }
    })
  }, [])

  async function save(item: RecordInput, id?: number) {
    const current = firebaseAuth?.currentUser
    if (!current || !firestore) {
      const next = cloneDemo(), payload = cleanRecord(item), now = nowIso()
      if (id != null) next.records = next.records.map(row => row.id === id ? { ...row, ...payload,
        data: { ...payload.data, ...(row.kind === 'application' ? { history: [...(row.data.history ?? []), ...(row.data.stage !== item.data.stage ? [{ stage: item.data.stage ?? '', at: now }] : [])] } : {}) } } : row)
      else { const newId = Math.max(0, ...next.records.map(row => row.id)) + 1; next.records.push({ ...payload, id: newId, created_at: now }) }
      publishDemo(next); setWorkspace(next); return
    }
    const fingerprint = JSON.stringify(item)
    let key: string | undefined
    if (id == null) { key = pending.current.get(fingerprint) ?? crypto.randomUUID(); pending.current.set(fingerprint, key) }
    await saveRecord(firestore, current.uid, cleanRecord(item), id)
    await reload(); if (key) pending.current.delete(fingerprint)
  }
  async function remove(id: number) {
    const current = firebaseAuth?.currentUser
    if (!current || !firestore) {
      const next = cloneDemo(); next.records = next.records.filter(row => row.id !== id)
      next.records = next.records.map(row => row.kind === 'experience' ? { ...row, data: { ...row.data, skillIds: row.data.skillIds?.filter(value => value !== id) } } : row)
      publishDemo(next); setWorkspace(next); return
    }
    await deleteRecord(firestore, current.uid, id); await reload()
  }
  async function updateProfile(patch: Partial<Profile>) {
    const current = firebaseAuth?.currentUser
    if (!current || !firestore) { const next = cloneDemo(); next.profile = { ...next.profile, ...patch }; publishDemo(next); setWorkspace(next); return }
    await saveProfile(firestore, current.uid, patch); await reload()
  }
  return { workspace, reload, save, remove, updateProfile, error, setError }
}

export function RuntimeWorkspaceProvider({ children }: { children: ReactNode }) {
  const value = useWorkspace()
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

export { demoListeners }
