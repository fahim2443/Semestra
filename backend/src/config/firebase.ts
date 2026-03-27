import * as admin from 'firebase-admin';

let initialized = false;
let initError: Error | null = null;

// Lazy initialization - called on first use, not at module load
function ensureInitialized(): void {
  if (initialized) return;
  if (initError) throw initError;
  
  const keyEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  
  if (!keyEnv) {
    initError = new Error('FIREBASE_SERVICE_ACCOUNT_KEY environment variable is not set');
    console.error('[Firebase] FIREBASE_SERVICE_ACCOUNT_KEY is not set!');
    throw initError;
  }

  console.log('[Firebase] Service account key length:', keyEnv.length);
  console.log('[Firebase] Key starts with:', keyEnv.substring(0, 50));
  
  let serviceAccount: admin.ServiceAccount;
  try {
    serviceAccount = JSON.parse(keyEnv);
    console.log('[Firebase] Parsed service account for project:', serviceAccount.projectId);
  } catch (parseError: any) {
    initError = parseError;
    console.error('[Firebase] Failed to parse service account JSON:', parseError.message);
    console.error('[Firebase] First 100 chars of key:', keyEnv.substring(0, 100));
    throw parseError;
  }
  
  try {
    if (!admin.apps.length) {
      admin.initializeApp({
        credential: admin.credential.cert(serviceAccount),
      });
    }
    initialized = true;
    console.log('[Firebase] Admin SDK initialized successfully');
  } catch (err: any) {
    initError = err;
    console.error('[Firebase] Failed to initialize Admin SDK:', err.message);
    throw err;
  }
}

// Initialize immediately but don't crash the server if it fails
try {
  ensureInitialized();
} catch (err) {
  console.error('[Firebase] Initial setup failed, will retry on first auth request');
}

export const firebaseAdmin = admin;

// Lazy getter for firebaseAuth that ensures initialization
export const getFirebaseAuth = () => {
  ensureInitialized();
  return admin.auth();
};

// For backward compatibility - but may throw if not initialized
export const firebaseAuth = {
  verifyIdToken: async (token: string) => {
    ensureInitialized();
    return admin.auth().verifyIdToken(token);
  },
};
