/**
 * Firebase Client Initialization
 * Pulls strictly from import.meta.env with runtime validation.
 */

const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : (typeof window !== 'undefined' && window.__ENV__ ? window.__ENV__ : {});

const requiredKeys = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID'
];

for (const key of requiredKeys) {
  if (!env[key]) {
    throw new Error(`[Firebase Config Error] Missing required environment variable: ${key}. Please verify your .env.local file.`);
  }
}

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID
};

export default firebaseConfig;
