import * as admin from 'firebase-admin';

// Initialize Firebase Admin SDK
// Requires FIREBASE_SERVICE_ACCOUNT_KEY env var with valid JSON
if (!admin.apps.length) {
  const keyEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  
  if (!keyEnv) {
    console.error('[Firebase] FIREBASE_SERVICE_ACCOUNT_KEY is not set!');
    throw new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set');
  }

  console.log('[Firebase] Service account key length:', keyEnv.length);
  console.log('[Firebase] Key starts with:', keyEnv.substring(0, 50));
  
  let serviceAccount: admin.ServiceAccount;
  try {
    serviceAccount = JSON.parse(keyEnv);
    console.log('[Firebase] Parsed service account for project:', serviceAccount.projectId);
  } catch (parseError: any) {
    console.error('[Firebase] Failed to parse service account JSON:', parseError.message);
    console.error('[Firebase] First 100 chars of key:', keyEnv.substring(0, 100));
    throw parseError;
  }
  
  try {
    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('[Firebase] Admin SDK initialized successfully');
  } catch (initError: any) {
    console.error('[Firebase] Failed to initialize Admin SDK:', initError.message);
    throw initError;
  }
}

export const firebaseAdmin = admin;
export const firebaseAuth = admin.auth();
