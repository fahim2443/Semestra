import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK
// Uses FIREBASE_SERVICE_ACCOUNT_KEY env var or application default credentials
if (!admin.apps.length) {
  let serviceAccount: admin.ServiceAccount | undefined;
  
  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    try {
      serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
    } catch (err) {
      console.error('Failed to parse FIREBASE_SERVICE_ACCOUNT_KEY:', err);
      console.error('Make sure the env var contains valid JSON on a single line');
    }
  }

  try {
    admin.initializeApp({
      credential: serviceAccount
        ? admin.credential.cert(serviceAccount)
        : admin.credential.applicationDefault(),
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
  } catch (err) {
    console.error('Failed to initialize Firebase Admin SDK:', err);
    // Don't throw - let the app start but auth will fail gracefully
  }
}

export const firebaseAdmin = admin;
export const firebaseAuth = admin.auth();
