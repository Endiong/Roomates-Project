import { createContext, useContext, useState, useEffect } from 'react';
import {
  loginWithNicknamePin,
  logoutUser,
  fetchUserProfile,
  subscribeAuthState,
} from '../firebase/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Follow Firebase Auth session as the single source of truth
  useEffect(() => {
    localStorage.removeItem('clockkit_user'); // Clear legacy client-only session
    const unsubscribe = subscribeAuthState(async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setLoading(false);
        return;
      }
      try {
        const profile = await fetchUserProfile(fbUser.uid);
        if (profile) {
          setCurrentUser(profile);
        } else {
          await logoutUser();
          setCurrentUser(null);
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
        setCurrentUser(null);
      } finally {
        setLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  async function login(nickname, pin) {
    const user = await loginWithNicknamePin(nickname, pin);
    setCurrentUser(user);
    return user;
  }

  async function logout() {
    await logoutUser();
    setCurrentUser(null);
  }

  function isOwner(roommateId) {
    return currentUser?.roommateId === roommateId;
  }

  function isAdmin() {
    return currentUser?.role === 'admin';
  }

  const isAuthenticated = !!currentUser;

  return (
    <AuthContext.Provider value={{ currentUser, login, logout, isOwner, isAdmin, isAuthenticated, loading }}>
      {!loading && children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
