import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { getFirebaseServices } from './config.js';

let pendingSignIn = null;

/**
 * Wait briefly for Firebase Auth to restore any existing anonymous session.
 * @param {import('firebase/auth').Auth} auth
 * @returns {Promise<import('firebase/auth').User | null>}
 */
function waitForInitialAuth(auth) {
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (user) => {
        unsubscribe();
        resolve(user);
      },
      () => {
        unsubscribe();
        resolve(null);
      }
    );
  });
}

/**
 * Ensure the player is signed in anonymously and return their Firebase user.
 * Reuses an existing session so rejoining players keep the same UID.
 * @returns {Promise<import('firebase/auth').User>}
 */
export async function ensureSignedIn() {
  const { auth } = getFirebaseServices();
  if (auth.currentUser) {
    return auth.currentUser;
  }

  if (!pendingSignIn) {
    pendingSignIn = (async () => {
      const restoredUser = await waitForInitialAuth(auth);
      if (restoredUser) {
        return restoredUser;
      }
      const credential = await signInAnonymously(auth);
      return credential.user;
    })().finally(() => {
      pendingSignIn = null;
    });
  }

  return pendingSignIn;
}
