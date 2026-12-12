import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

/**
 * FIREBASE CONFIGURATION
 * ----------------------
 * Firebase web config for the PesaTrack project.
 * You can find/update these in: Firebase Console > Project Settings > Your apps > Web app.
 *
 * If left as placeholders, PesaTrack runs in local demo mode (data stored in your browser only).
 */
export const firebaseConfig = {
  apiKey: "AIzaSyDHg0cWDYttiOQtM2WsIL9VJJxX83WOS5E",
  authDomain: "pesatrack-4ca45.firebaseapp.com",
  projectId: "pesatrack-4ca45",
  storageBucket: "pesatrack-4ca45.firebasestorage.app",
  messagingSenderId: "856141624533",
  appId: "1:856141624533:web:1c68f6ae635ae18cde9e5c",
};

export const isFirebaseConfigured = () => {
  return (
    firebaseConfig.apiKey &&
    firebaseConfig.apiKey !== "YOUR_API_KEY" &&
    firebaseConfig.projectId &&
    firebaseConfig.projectId !== "YOUR_PROJECT_ID"
  );
};

let app = null;
let auth = null;
let db = null;
let googleProvider = null;

export function getFirebase() {
  if (!isFirebaseConfigured()) {
    return { app: null, auth: null, db: null, googleProvider: null, configured: false };
  }
  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
    auth = getAuth(app);
    db = getFirestore(app);
    googleProvider = new GoogleAuthProvider();
  }
  return { app, auth, db, googleProvider, configured: true };
}
