import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const REQUIRED_KEYS = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'appId'];

/**
 * Build the Firebase web configuration object from Vite environment variables.
 * @param {Record<string, string | undefined>} [env]
 * @returns {{
 *   apiKey: string,
 *   authDomain: string,
 *   databaseURL: string,
 *   projectId: string,
 *   appId: string
 * }}
 */
export function getFirebaseConfig(env = import.meta.env ?? {}) {
  return {
    apiKey: (env.VITE_FIREBASE_API_KEY ?? '').trim(),
    authDomain: (env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim(),
    databaseURL: (env.VITE_FIREBASE_DATABASE_URL ?? '').trim(),
    projectId: (env.VITE_FIREBASE_PROJECT_ID ?? '').trim(),
    appId: (env.VITE_FIREBASE_APP_ID ?? '').trim(),
  };
}

export const firebaseConfig = getFirebaseConfig();

/**
 * Check whether all required Firebase configuration values are present.
 * @param {Record<string, string | undefined>} [config]
 * @returns {boolean}
 */
export function isFirebaseConfigured(config = firebaseConfig) {
  return REQUIRED_KEYS.every((key) => typeof config[key] === 'string' && config[key].trim() !== '');
}

let cachedServices = null;

/**
 * Lazily initialize and return Firebase app, auth, and Realtime Database instances.
 * Throws a clear error if .env.local values are missing.
 * @returns {{
 *   app: import('firebase/app').FirebaseApp,
 *   auth: import('firebase/auth').Auth,
 *   db: import('firebase/database').Database
 * }}
 */
export function getFirebaseServices() {
  if (cachedServices) {
    return cachedServices;
  }

  if (!isFirebaseConfigured(firebaseConfig)) {
    throw new Error(
      'Firebase is not configured. Check your .env.local file for the 5 VITE_FIREBASE_* keys.'
    );
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);

  cachedServices = { app, auth, db };
  return cachedServices;
}
