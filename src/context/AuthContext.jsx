import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const AuthContext = createContext(null);
const SESSION_KEY = 'bds-redesign-account-v1';
const PROFILE_KEY = 'bds-redesign-account-profile-v1';

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.email === 'string' && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

export function nameFromEmail(email = '') {
  const local = String(email).split('@')[0] || '';
  const words = local
    .replace(/[._-]+/g, ' ')
    .replace(/[^a-zA-Z0-9 ]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!words.length) return 'Learner';
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export function initialsOf(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'B';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[words.length - 1][0]}`.toUpperCase();
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => readJson(SESSION_KEY));

  useEffect(() => {
    try {
      if (user) localStorage.setItem(SESSION_KEY, JSON.stringify(user));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors (private mode, etc.)
    }
  }, [user]);

  const value = useMemo(
    () => ({
      user,
      signIn: ({ email, name }) => {
        const cleanEmail = String(email || '').trim().toLowerCase();
        let displayName = String(name || '').trim();
        if (!displayName) {
          const savedProfile = readJson(PROFILE_KEY);
          displayName =
            savedProfile && savedProfile.email === cleanEmail
              ? savedProfile.name
              : nameFromEmail(cleanEmail);
        }
        const next = { name: displayName, email: cleanEmail };
        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        setUser(next);
        return next;
      },
      signOut: () => setUser(null),
    }),
    [user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
