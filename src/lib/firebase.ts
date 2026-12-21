'use client';

import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const resolvedConfig = {
  apiKey: process.env['NEXT_PUBLIC_FIREBASE_API_KEY'] || firebaseConfig.apiKey,
  authDomain: process.env['NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN'] || firebaseConfig.authDomain,
  projectId: process.env['NEXT_PUBLIC_FIREBASE_PROJECT_ID'] || firebaseConfig.projectId,
  storageBucket:
    process.env['NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET'] || firebaseConfig.storageBucket,
  messagingSenderId:
    process.env['NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID'] || firebaseConfig.messagingSenderId,
  appId: process.env['NEXT_PUBLIC_FIREBASE_APP_ID'] || firebaseConfig.appId,
};

const app = getApps().length ? getApp() : initializeApp(resolvedConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();

export const signInWithGoogle = () => signInWithPopup(auth, googleAuthProvider);
export const logOut = () => signOut(auth);

export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('User must be signed in.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
