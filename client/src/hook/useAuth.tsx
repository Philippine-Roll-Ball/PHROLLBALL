import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { signOut as firebaseSignOut } from "firebase/auth";
import { auth } from "@/config/firebase";
import { canonicalizeRole, getRoleFromToken, getUserFromToken, isTokenValid, JwtUser } from "@/lib/jwt";

export type AuthContextType = {
  isAuthenticated: boolean;
  role: string | null;
  user: JwtUser | null;
  loading: boolean;
  setAuthSession: (token: string, userRole: string) => void;
  signOut: () => Promise<void>;
};

type AuthSession = {
  token: string | null;
  role: string | null;
  user: JwtUser | null;
};

const EMPTY_SESSION: AuthSession = { token: null, role: null, user: null };

function clearStoredSession() {
  try {
    localStorage.removeItem("jwtToken");
    localStorage.removeItem("userRole");
    sessionStorage.removeItem("jwtToken");
    sessionStorage.removeItem("userRole");
  } catch (error) {
    console.error("Unable to clear stored session:", error);
  }
}

function readSession(): AuthSession {
  try {
    const token = localStorage.getItem("jwtToken");
    if (!isTokenValid(token)) {
      if (token) clearStoredSession();
      return EMPTY_SESSION;
    }

    const user = getUserFromToken(token);
    if (!user) {
      clearStoredSession();
      return EMPTY_SESSION;
    }

    const storedRole = localStorage.getItem("userRole");
    const role = user.role ?? canonicalizeRole(storedRole);
    if (!role) {
      clearStoredSession();
      return EMPTY_SESSION;
    }

    // Keep the stored role in sync with the signed token payload.
    if (storedRole !== role) {
      localStorage.setItem("userRole", role);
    }

    return { token, role, user: { ...user, role } };
  } catch (error) {
    console.error("Unable to read stored session:", error);
    return EMPTY_SESSION;
  }
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  role: null,
  user: null,
  loading: false,
  setAuthSession: () => {},
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession>(() => readSession());
  const [loading] = useState(false);

  const signOut = useCallback(async () => {
    clearStoredSession();
    setSession(EMPTY_SESSION);
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }, []);

  const setAuthSession = useCallback((token: string, userRole: string) => {
    const tokenUser = getUserFromToken(token);
    const role =
      tokenUser?.role ?? getRoleFromToken(token) ?? canonicalizeRole(userRole) ?? userRole;

    try {
      localStorage.setItem("jwtToken", token);
      localStorage.setItem("userRole", role);
    } catch (error) {
      console.error("Unable to persist session:", error);
    }

    setSession({
      token,
      role,
      user: tokenUser ? { ...tokenUser, role } : null,
    });
  }, []);

  // Keep tabs in sync and expire the local session when the JWT expires.
  useEffect(() => {
    const syncFromStorage = () => setSession(readSession());
    window.addEventListener("storage", syncFromStorage);

    const interval = window.setInterval(() => {
      const token = localStorage.getItem("jwtToken");
      if (token && !isTokenValid(token)) {
        void signOut();
      }
    }, 30_000);

    return () => {
      window.removeEventListener("storage", syncFromStorage);
      window.clearInterval(interval);
    };
  }, [signOut]);

  const value = useMemo<AuthContextType>(
    () => ({
      isAuthenticated: Boolean(session.token && isTokenValid(session.token)),
      role: session.role,
      user: session.user,
      loading,
      setAuthSession,
      signOut,
    }),
    [session, loading, setAuthSession, signOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
