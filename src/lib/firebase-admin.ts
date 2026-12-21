import { cert, getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

function initFirebaseAdmin() {
  if (getApps().length) return getApp();

  const projectId =
    process.env['FIREBASE_PROJECT_ID']?.trim() || firebaseConfig.projectId;
  const clientEmail = process.env['FIREBASE_CLIENT_EMAIL']?.trim();
  const rawPrivateKey = process.env['FIREBASE_PRIVATE_KEY']?.trim();

  if (clientEmail && rawPrivateKey) {
    return initializeApp({
      projectId,
      credential: cert({
        projectId,
        clientEmail,
        privateKey: rawPrivateKey.replace(/\\n/g, '\n'),
      }),
    });
  }

  return initializeApp({ projectId });
}

const adminApp = initFirebaseAdmin();

export const adminAuth = getAuth(adminApp);
