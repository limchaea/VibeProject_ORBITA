import {
  collection, deleteDoc, doc, getDoc, getDocs, orderBy, query,
  runTransaction, serverTimestamp, setDoc, Timestamp, where, writeBatch,
  type Firestore, type Timestamp as FirestoreTimestamp,
} from 'firebase/firestore/lite'
import type { FitSource, Profile, RecordInput, RecordItem, Workspace } from './types'

const EMPTY_PROFILE: Profile = {
  name: '', roles: [], purpose: '취업 준비', education: '', career: '',
  bio: '', link: '', goal: '', email: '', isDemo: false,
}

function userRoot(db: Firestore, uid: string) { return doc(db, 'users', uid) }
function records(db: Firestore, uid: string) { return collection(db, 'users', uid, 'records') }
function recordRef(db: Firestore, uid: string, id: number) { return doc(db, 'users', uid, 'records', String(id)) }
function timestampIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (value instanceof Date) return value.toISOString()
  return typeof value === 'string' ? value : new Date().toISOString()
}
function recordFromDoc(id: string, raw: Record<string, unknown>): RecordItem {
  return {
    id: Number(id), kind: raw.kind as RecordItem['kind'], title: String(raw.title ?? ''),
    data: (raw.data ?? {}) as RecordItem['data'], created_at: timestampIso(raw.createdAt),
    ...(raw.fitSource ? { fitSource: raw.fitSource as FitSource } : {}),
  }
}

export async function getWorkspace(db: Firestore, uid: string, email = ''): Promise<Workspace> {
  const root = userRoot(db, uid)
  await runTransaction(db, async tx => {
    const current = await tx.get(root)
    if (!current.exists()) tx.set(root, {
      name: '', roles: [], purpose: '취업 준비', education: '', career: '',
      bio: '', link: '', goal: '', updatedAt: serverTimestamp(),
    })
  })
  const [profile, recordSnapshot] = await Promise.all([
    getDoc(root), getDocs(query(records(db, uid), orderBy('idOrder', 'asc'))),
  ])
  const data = profile.data() ?? {}
  const items = recordSnapshot.docs.map(snapshot => recordFromDoc(snapshot.id, snapshot.data()))
    .sort((a, b) => a.id - b.id)
  return {
    workspaceId: uid,
    profile: { ...EMPTY_PROFILE, ...data, email, isDemo: false } as Profile,
    records: items,
  }
}

export async function saveProfile(db: Firestore, uid: string, patch: Partial<Profile>) {
  const allowed: Partial<Profile> = {}
  for (const key of ['name', 'roles', 'purpose', 'education', 'career', 'bio', 'link', 'goal'] as const) {
    if (key in patch) allowed[key] = patch[key] as never
  }
  await setDoc(userRoot(db, uid), { ...allowed, updatedAt: serverTimestamp() }, { merge: true })
}

async function validateLinks(db: Firestore, uid: string, item: RecordInput) {
  const checks: Array<{ id: number; kind: string }> = []
  if (item.kind === 'experience') for (const id of item.data.skillIds ?? []) checks.push({ id, kind: 'skill' })
  if (item.kind === 'strength') for (const id of item.data.experienceIds ?? []) checks.push({ id, kind: 'experience' })
  if (item.kind === 'todo' && item.data.applicationId) checks.push({ id: item.data.applicationId, kind: 'application' })
  for (const check of checks) {
    const snapshot = await getDoc(recordRef(db, uid, check.id))
    if (!snapshot.exists() || snapshot.data().kind !== check.kind) {
      throw new Error('내 워크스페이스에 있는 기록만 연결할 수 있어요.')
    }
  }
}

export async function listRecords(db: Firestore, uid: string): Promise<RecordItem[]> {
  const result = await getDocs(records(db, uid))
  return result.docs.map(snapshot => recordFromDoc(snapshot.id, snapshot.data())).sort((a, b) => a.id - b.id)
}

export async function saveRecord(db: Firestore, uid: string, item: RecordInput, id?: number): Promise<number> {
  if (!item.title.trim() || item.title.length > 150) throw new Error('제목을 확인해 주세요.')
  await validateLinks(db, uid, item)
  if (item.kind === 'skill') {
    const current = await listRecords(db, uid)
    if (current.some(row => row.kind === 'skill' && row.id !== id && row.title.toLocaleLowerCase() === item.title.trim().toLocaleLowerCase())) {
      throw new Error('이미 같은 이름의 역량이 있어요. 다른 이름을 입력해 주세요.')
    }
  }
  if (id != null) {
    const ref = recordRef(db, uid, id)
    const snapshot = await getDoc(ref)
    if (!snapshot.exists()) throw new Error('해당 기록을 찾을 수 없어요.')
    const previous = snapshot.data()
    if (previous.kind !== item.kind) throw new Error('기록 종류는 변경할 수 없어요.')
    const previousData = previous.data ?? {}
    const nextData = { ...item.data }
    delete nextData.history
    if (item.kind === 'application') {
      nextData.history = previousData.history ?? []
      if (previousData.stage !== item.data.stage) {
        nextData.history = [...nextData.history, { stage: item.data.stage ?? '', at: new Date().toISOString() }]
      }
    }
    await setDoc(ref, {
      kind: item.kind, title: item.title.trim(), data: nextData,
      idOrder: id, createdAt: previous.createdAt, updatedAt: serverTimestamp(),
    }, { merge: true })
    return id
  }

  const counter = doc(db, 'users', uid, 'meta', 'recordCounter')
  let newId = 0
  await runTransaction(db, async tx => {
    const counterSnapshot = await tx.get(counter)
    newId = Number(counterSnapshot.data()?.nextId ?? 0) + 1
    const ref = recordRef(db, uid, newId)
    const data = { ...item.data }
    delete data.history
    if (item.kind === 'application') data.history = [{ stage: item.data.stage ?? '', at: new Date().toISOString() }]
    tx.set(counter, { nextId: newId, updatedAt: serverTimestamp() })
    tx.set(ref, {
      kind: item.kind, title: item.title.trim(), data, idOrder: newId,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    })
  })
  return newId
}

export async function deleteRecord(db: Firestore, uid: string, id: number) {
  const ref = recordRef(db, uid, id)
  const snapshot = await getDoc(ref)
  if (!snapshot.exists()) throw new Error('해당 기록을 찾을 수 없어요.')
  const kind = snapshot.data().kind
  const allRecords = await getDocs(records(db, uid))
  const batch = writeBatch(db)
  for (const row of allRecords.docs) {
    const raw = row.data(), data = raw.data ?? {}
    let changed = false
    if (kind === 'skill' && raw.kind === 'experience' && Array.isArray(data.skillIds) && data.skillIds.includes(id)) {
      data.skillIds = data.skillIds.filter((target: number) => target !== id); changed = true
    }
    if (kind === 'experience' && raw.kind === 'strength' && Array.isArray(data.experienceIds) && data.experienceIds.includes(id)) {
      data.experienceIds = data.experienceIds.filter((target: number) => target !== id); changed = true
    }
    if (kind === 'application' && raw.kind === 'todo' && data.applicationId === id) {
      data.applicationId = null; changed = true
    }
    if (changed) batch.set(row.ref, { data, updatedAt: serverTimestamp() }, { merge: true })
  }
  batch.delete(ref)
  await batch.commit()
  const all = await getDocs(collection(db, 'users', uid, 'portfolioLinks'))
  const linked = all.docs.filter(row => row.data().experienceId === id)
  await Promise.all(linked.map(row => setDoc(row.ref, { experienceId: null, updatedAt: serverTimestamp() }, { merge: true })))
}

export function isoTimestamp(value: string | undefined): FirestoreTimestamp | ReturnType<typeof serverTimestamp> {
  return value ? Timestamp.fromDate(new Date(value)) : serverTimestamp()
}

export function toIso(value: unknown): string {
  return timestampIso(value)
}
