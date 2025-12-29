import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot } from 'firebase/firestore';

// These values come from your Firebase Console.
// In production, they are stored in Netlify/Vercel Environment Variables.
const firebaseConfig = {
  apiKey: "AIzaSyCyGAbdOim9fPGkr-6XEv7czpp-jywHez0",
  authDomain: "aicinemasuitev2.firebaseapp.com",
  projectId: "aicinemasuitev2",
  storageBucket: "aicinemasuitev2.firebasestorage.app",
  messagingSenderId: "284419639544",
  appId: "1:284419639544:web:d9e490555271e9e99dd30d",
  measurementId: "G-RHTH9P1XZ1"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

// Helper to ensure every user has a profile in the database
export const ensureUserProfile = async (user: any) => {
  const userRef = doc(db, 'users', user.uid);
  const userSnap = await getDoc(userRef);

  if (!userSnap.exists()) {
    const isAdmin = user.email === 'noushadart@gmail.com';
    await setDoc(userRef, {
      uid: user.uid,
      name: user.displayName || user.email.split('@')[0],
      email: user.email,
      credits: 100, // Initial free credits
      role: isAdmin ? 'ADMIN' : 'USER',
      createdAt: new Date().toISOString()
    });
  }
};

// Real-time listener for user credits
export const subscribeToCredits = (uid: string, callback: (credits: number) => void) => {
  return onSnapshot(doc(db, 'users', uid), (doc) => {
    if (doc.exists()) {
      callback(doc.data().credits || 0);
    }
  });
};