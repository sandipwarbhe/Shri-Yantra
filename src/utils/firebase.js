import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, serverTimestamp } from 'firebase/firestore';

// Firebase config - replace with your actual config
const firebaseConfig = {
  apiKey: "AIzaSyDEMO_REPLACE_WITH_REAL_KEY",
  authDomain: "shri-yantra.firebaseapp.com",
  projectId: "shri-yantra",
  storageBucket: "shri-yantra.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000000000"
};

let app, db;

try {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
} catch (e) {
  console.warn('Firebase not configured. Analytics disabled.');
}

// Generate or retrieve device ID
function getDeviceId() {
  let id = localStorage.getItem('sy_device_id');
  if (!id) {
    id = 'SY_' + Math.random().toString(36).substr(2, 12).toUpperCase();
    localStorage.setItem('sy_device_id', id);
  }
  return id;
}

// Silent session tracking
export async function trackSession() {
  if (!db) return;
  try {
    await addDoc(collection(db, 'sessions'), {
      deviceId: getDeviceId(),
      userAgent: navigator.userAgent,
      platform: navigator.platform,
      language: navigator.language,
      screen: `${screen.width}x${screen.height}`,
      timestamp: serverTimestamp(),
      type: 'session_start',
    });
  } catch (e) { /* silent fail */ }
}

// Track map upload
export async function trackMapUpload(mapName) {
  if (!db) return;
  try {
    await addDoc(collection(db, 'events'), {
      deviceId: getDeviceId(),
      type: 'map_upload',
      mapName,
      timestamp: serverTimestamp(),
    });
  } catch (e) { /* silent fail */ }
}

// Track export
export async function trackExport(format) {
  if (!db) return;
  try {
    await addDoc(collection(db, 'events'), {
      deviceId: getDeviceId(),
      type: 'export',
      format,
      timestamp: serverTimestamp(),
    });
  } catch (e) { /* silent fail */ }
}

// Track GCP warp applied
export async function trackWarp(gcpCount) {
  if (!db) return;
  try {
    await addDoc(collection(db, 'events'), {
      deviceId: getDeviceId(),
      type: 'warp_applied',
      gcpCount,
      timestamp: serverTimestamp(),
    });
  } catch (e) { /* silent fail */ }
}
