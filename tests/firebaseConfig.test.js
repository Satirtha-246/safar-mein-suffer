import { describe, expect, it } from 'vitest';
import { getFirebaseConfig, isFirebaseConfigured } from '../src/firebase/config.js';

describe('firebase config helper', () => {
  it('returns false when values are missing or blank', () => {
    const config = getFirebaseConfig({
      VITE_FIREBASE_API_KEY: '',
      VITE_FIREBASE_AUTH_DOMAIN: '   ',
    });

    expect(isFirebaseConfigured(config)).toBe(false);
  });

  it('returns true when all five required values are present', () => {
    const config = getFirebaseConfig({
      VITE_FIREBASE_API_KEY: 'placeholder-key',
      VITE_FIREBASE_AUTH_DOMAIN: 'example.firebaseapp.com',
      VITE_FIREBASE_DATABASE_URL: 'https://example-default-rtdb.firebaseio.com',
      VITE_FIREBASE_PROJECT_ID: 'example-project',
      VITE_FIREBASE_APP_ID: '1:000000:web:abcdef',
    });

    expect(isFirebaseConfigured(config)).toBe(true);
  });
});
