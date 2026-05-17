import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyCtRp3ydaReZEb7RQcjf4tnYraPJWlh2UE",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "bike-rental-mvp-eb787.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "bike-rental-mvp-eb787",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "bike-rental-mvp-eb787.firebasestorage.app",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "850320602989",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:850320602989:web:097722db77cd494704cc64",
};

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
