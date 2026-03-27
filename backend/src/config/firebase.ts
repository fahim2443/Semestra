import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK
// Requires FIREBASE_SERVICE_ACCOUNT_KEY env var with valid JSON
if (!admin.apps.length) {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set');
  }

  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY || '{}');
  
  admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
}

export const firebaseAdmin = admin;
export const firebaseAuth = admin.auth();
