import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore/lite'
import { firebaseConfig, firebaseConfigured } from './firebase-config'

export { firebaseConfig, firebaseConfigured }

const app = firebaseConfigured
  ? getApps().length ? getApp() : initializeApp(firebaseConfig)
  : null

export const firebaseAuth = app ? getAuth(app) : null
export const firestore = app ? getFirestore(app) : null

export function requireFirebase() {
  if (!firebaseAuth || !firestore) {
    throw new Error('Firebase 설정을 확인해 주세요. .env 파일의 프로젝트 값을 입력해 주세요.')
  }
  return { auth: firebaseAuth, db: firestore }
}
