import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase';
import {
  logActivityEvent,
  sanitizeText,
  toDateOrNull,
} from '../services/firestoreService';
import type { Language, UserProfile, UserRole } from '../types';
import { useLanguage } from './LanguageContext';

export type AuthBlockReason = 'none' | 'suspended' | 'deleted';

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  signingIn: boolean;
  authError: string | null;
  blockReason: AuthBlockReason;
  isSuperAdmin: boolean;
  isAdmin: boolean;
  isAuthorizedAdmin: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  syncLanguagePreference: (lang: Language) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const { language, setLanguage, t } = useLanguage();
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [blockReason, setBlockReason] = useState<AuthBlockReason>('none');
  const sessionActivityLoggedRef = useRef<string | null>(null);
  const languageRef = useRef<Language>(language);
  const setLanguageRef = useRef(setLanguage);
  languageRef.current = language;
  setLanguageRef.current = setLanguage;

  useEffect(() => {
    let unsubscribeProfile: (() => void) | undefined;

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = undefined;
      }

      setFirebaseUser(user);

      if (!user) {
        setUserProfile(null);
        setAuthReady(true);
        sessionActivityLoggedRef.current = null;
        return;
      }

      const uid = user.uid;
      try {
        // Check if account was permanently deleted by Super Admin
        const deletedSnap = await getDoc(doc(db, 'deleted_accounts', uid));
        if (deletedSnap.exists()) {
          setBlockReason('deleted');
          setUserProfile(null);
          await signOut(auth);
          setAuthReady(true);
          return;
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `deleted_accounts/${uid}`);
      }

      const userRef = doc(db, 'users', uid);
      unsubscribeProfile = onSnapshot(
        userRef,
        async (snap) => {
          if (!snap.exists()) {
            // First-time Google sign-in: create profile strictly following role rules
            const isExactSuperAdmin =
              Boolean(user.emailVerified) && user.email === SUPER_ADMIN_EMAIL;
            const assignedRole: UserRole = isExactSuperAdmin ? 'super_admin' : 'user';
            const displayName =
              sanitizeText(user.displayName || '', 120) ||
              sanitizeText(user.email?.split('@')[0] || 'KP Viewer', 120);
            const photoURL = sanitizeText(user.photoURL || '', 1024);
            const email = sanitizeText(user.email || '', 254);

            try {
              await setDoc(userRef, {
                uid,
                email,
                displayName,
                photoURL,
                onboardingCompleted: false,
                role: assignedRole,
                status: 'active',
                preferredLanguage: languageRef.current,
                createdAt: serverTimestamp(),
                lastActiveAt: serverTimestamp(),
              });
              await logActivityEvent({
                eventType: 'register',
                userId: uid,
                meta: `Registered (${assignedRole})`,
              });
              sessionActivityLoggedRef.current = uid;
            } catch (error) {
              handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
            }
            return;
          }

          const data = snap.data();
          const profileCustomized = Boolean(data.profileCustomized);
          const profile: UserProfile = {
            uid: String(data.uid || uid),
            email: String(data.email || user.email || ''),
            displayName: String(data.displayName || user.displayName || 'Viewer'),
            photoURL: String(data.photoURL || user.photoURL || ''),
            photoStoragePath: data.photoStoragePath
              ? String(data.photoStoragePath)
              : undefined,
            bannerURL: data.bannerURL ? String(data.bannerURL) : undefined,
            bannerStoragePath: data.bannerStoragePath
              ? String(data.bannerStoragePath)
              : undefined,
            bio: data.bio ? String(data.bio) : undefined,
            accentColor: data.accentColor ? String(data.accentColor) : '#E50914',
            profileCustomized,
            onboardingCompleted: Boolean(data.onboardingCompleted),
            favoriteGenres: Array.isArray(data.favoriteGenres)
              ? (data.favoriteGenres.map(String) as UserProfile['favoriteGenres'])
              : [],
            favoriteCountries: Array.isArray(data.favoriteCountries)
              ? (data.favoriteCountries.map(String) as UserProfile['favoriteCountries'])
              : [],
            role:
              data.role === 'super_admin' && user.email === SUPER_ADMIN_EMAIL
                ? 'super_admin'
                : data.role === 'admin'
                  ? 'admin'
                  : 'user',
            status: data.status === 'suspended' ? 'suspended' : 'active',
            preferredLanguage: data.preferredLanguage === 'so' ? 'so' : 'en',
            createdAt: toDateOrNull(data.createdAt),
            lastActiveAt: toDateOrNull(data.lastActiveAt),
          };

          setUserProfile(profile);
          setAuthReady(true);

          if (profile.status === 'suspended') {
            setBlockReason('suspended');
            return;
          }

          setBlockReason('none');

          // Log session login & refresh lastActiveAt once per active auth session
          // Never overwrite customized displayName or photoURL with Google defaults
          if (sessionActivityLoggedRef.current !== uid) {
            sessionActivityLoggedRef.current = uid;
            if (profile.onboardingCompleted) {
              setLanguageRef.current(profile.preferredLanguage);
            }
            try {
              const refreshPatch: Record<string, unknown> = {
                lastActiveAt: serverTimestamp(),
              };
              if (!profileCustomized) {
                refreshPatch.displayName =
                  sanitizeText(user.displayName || profile.displayName, 120) ||
                  profile.displayName;
                refreshPatch.photoURL = sanitizeText(
                  user.photoURL || profile.photoURL,
                  1024
                );
              }
              await updateDoc(userRef, refreshPatch);
              await logActivityEvent({
                eventType: 'login',
                userId: uid,
                meta: 'Google Sign-In',
              });
            } catch (error) {
              console.warn('Could not refresh lastActiveAt:', error);
            }
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, `users/${uid}`);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeProfile) unsubscribeProfile();
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    setSigningIn(true);
    setAuthError(null);
    setBlockReason('none');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t.auth.authErrorDefault;
      if (!message.includes('popup-closed-by-user')) {
        setAuthError(t.auth.authErrorDefault);
      }
    } finally {
      setSigningIn(false);
    }
  }, [t.auth.authErrorDefault]);

  const logout = useCallback(async () => {
    sessionActivityLoggedRef.current = null;
    setBlockReason('none');
    await signOut(auth);
  }, []);

  const syncLanguagePreference = useCallback(
    async (lang: Language) => {
      setLanguage(lang);
      if (firebaseUser && userProfile && userProfile.status === 'active') {
        try {
          await updateDoc(doc(db, 'users', firebaseUser.uid), {
            preferredLanguage: lang,
            lastActiveAt: serverTimestamp(),
          });
        } catch (error) {
          console.warn('Language preference sync skipped:', error);
        }
      }
    },
    [firebaseUser, setLanguage, userProfile]
  );

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setBlockReason('none');
  }, []);

  const isSuperAdmin =
    Boolean(authReady) &&
    Boolean(firebaseUser?.emailVerified) &&
    firebaseUser?.email === SUPER_ADMIN_EMAIL &&
    userProfile?.role === 'super_admin' &&
    userProfile?.status === 'active';

  const isAdmin =
    Boolean(authReady) &&
    Boolean(firebaseUser?.emailVerified) &&
    userProfile?.role === 'admin' &&
    userProfile?.status === 'active';

  const isAuthorizedAdmin = isSuperAdmin || isAdmin;

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        userProfile,
        signingIn,
        authError,
        blockReason,
        isSuperAdmin,
        isAdmin,
        isAuthorizedAdmin,
        signInWithGoogle,
        logout,
        syncLanguagePreference,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
