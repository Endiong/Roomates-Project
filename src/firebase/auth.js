// Firebase Authentication helpers — keeps the nickname + PIN UX backed by real Firebase Auth
// Users collection: /users/{uid} → { roommateId, nickname, displayNickname, role, createdAt, updatedAt }

import { auth, db } from './config';
import {
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
  reauthenticateWithCredential,
  EmailAuthProvider,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

const AUTH_EMAIL_DOMAIN = 'room3.clockkit.app';

// Must match seed-users.mjs exactly
export function nicknameToEmail(nickname) {
  return `${nickname.toLowerCase().trim()}@${AUTH_EMAIL_DOMAIN}`;
}

export function pinToAuthPassword(pin) {
  return `clockkit_${pin}_nddc`;
}

// Fetch the signed-in user's profile doc from Firestore (/users/{uid})
export async function fetchUserProfile(uid) {
  const snap = await getDoc(doc(db, 'users', uid));
  if (!snap.exists()) {
    return null;
  }
  const data = snap.data();
  return {
    uid,
    roommateId: data.roommateId,
    nickname: data.nickname,
    displayNickname: data.displayNickname || data.nickname,
    role: data.role || 'user',
  };
}

// Sign in via Firebase Auth using nickname + PIN
export async function loginWithNicknamePin(nickname, pin) {
  const normalizedNickname = nickname.toLowerCase().trim();
  const email = nicknameToEmail(normalizedNickname);
  const password = pinToAuthPassword(pin);

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    const profile = await fetchUserProfile(credential.user.uid);
    if (!profile) {
      await signOut(auth);
      throw new Error('Account profile not found. Ask the admin to run seed-users.mjs.');
    }
    return profile;
  } catch (err) {
    if (
      err.code === 'auth/invalid-credential' ||
      err.code === 'auth/user-not-found' ||
      err.code === 'auth/wrong-password'
    ) {
      throw new Error('Wrong nickname or PIN — try again!');
    }
    if (err.code === 'auth/too-many-requests') {
      throw new Error('Too many failed attempts. Please wait a minute and try again.');
    }
    if (err.code === 'auth/network-request-failed') {
      throw new Error('Network error. Check your internet connection and try again.');
    }
    throw err;
  }
}

// Sign out of Firebase Auth
export async function logoutUser() {
  await signOut(auth);
}

// Update the currently signed-in user's own PIN (re-authenticates first so it never fails with requires-recent-login)
export async function updateOwnPin(currentPin, newPin) {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('You must be signed in to change your PIN.');
  }
  if (!/^\d{4,8}$/.test(currentPin)) {
    throw new Error('Enter your current PIN (4–8 digits).');
  }
  if (!/^\d{4,8}$/.test(newPin)) {
    throw new Error('Your new PIN must be 4–8 digits.');
  }
  if (currentPin === newPin) {
    throw new Error('Choose a new PIN that is different from your current one.');
  }

  try {
    const cred = EmailAuthProvider.credential(user.email, pinToAuthPassword(currentPin));
    await reauthenticateWithCredential(user, cred);
    await updatePassword(user, pinToAuthPassword(newPin));
  } catch (err) {
    if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password') {
      throw new Error('Your current PIN is incorrect.');
    }
    if (err.code === 'auth/too-many-requests') {
      throw new Error('Too many attempts. Please wait a minute and try again.');
    }
    if (err.code === 'auth/network-request-failed') {
      throw new Error('Network error. Check your internet connection and try again.');
    }
    throw err;
  }
}

// Subscribe to Firebase Auth state changes
export function subscribeAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}
