import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { TOKEN_STORAGE_KEY } from "../api/axiosClient";
import {
  getCurrentUser,
  loginUser,
  registerUser,
  updateUserProfile,
} from "../api/authApi";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(token));
  const transientRegisterRef = useRef(null);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      setUser(null);
      return null;
    }

    try {
      const me = await getCurrentUser();
      setUser(me);
      return me;
    } catch (error) {
      if (error.response?.status === 401) {
        clearSession();
      }
      throw error;
    }
  }, [clearSession]);

  useEffect(() => {
    let isMounted = true;

    const hydrate = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const me = await getCurrentUser();
        if (isMounted) {
          setUser(me);
        }
      } catch (err) {
        if (isMounted && err?.response?.status === 401) {
          clearSession();
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    hydrate();

    return () => {
      isMounted = false;
    };
  }, [token, clearSession]);

  const login = useCallback(
    async ({ identifier, email, username, password }) => {
      const data = await loginUser({
        identifier: identifier ?? email ?? username,
        password,
      });
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);

      // Hydrate populated joinedCommunities via /auth/me
      try {
        const populatedMe = await getCurrentUser();
        setUser(populatedMe);
        return populatedMe;
      } catch {
        setUser(data);
        return data;
      }
    },
    []
  );

  const register = useCallback(async ({ username, email, password }) => {
    const normalizedUsername =
      typeof username === "string" ? username.trim().toLowerCase() : "";
    const normalizedEmail =
      typeof email === "string" ? email.trim().toLowerCase() : "";

    const applySession = (data) => {
      localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setToken(data.token);
      setUser({
        ...data,
        joinedCommunities: Array.isArray(data.joinedCommunities)
          ? data.joinedCommunities
          : [],
      });
      return data;
    };

    const tryRecoverCreatedAccount = async () => {
      try {
        const loginData = await loginUser({ email: normalizedEmail, password });
        if (
          loginData?.token &&
          loginData?.username?.toLowerCase() === normalizedUsername
        ) {
          transientRegisterRef.current = null;
          return applySession(loginData);
        }
      } catch {
        // Recovery probe failed; surface original registration error
      }
      return null;
    };

    try {
      const data = await registerUser({ username, email, password });
      transientRegisterRef.current = null;
      return applySession(data);
    } catch (err) {
      const isTransient = !err.response || err.response.status >= 500;
      const isConflictAfterTransient =
        err.response?.status === 409 &&
        transientRegisterRef.current?.username === normalizedUsername &&
        transientRegisterRef.current?.email === normalizedEmail;

      if (isTransient) {
        transientRegisterRef.current = {
          username: normalizedUsername,
          email: normalizedEmail,
        };
        await new Promise((resolve) => setTimeout(resolve, 350));
        const recovered = await tryRecoverCreatedAccount();
        if (recovered) return recovered;
      } else if (isConflictAfterTransient) {
        const recovered = await tryRecoverCreatedAccount();
        if (recovered) return recovered;
      }

      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    clearSession();
  }, [clearSession]);

  const updateProfile = useCallback(async ({ bio, avatarUrl }) => {
    const updated = await updateUserProfile({ bio, avatarUrl });
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user),
      login,
      register,
      logout,
      updateProfile,
      refreshUser,
      setUser,
    }),
    [
      user,
      token,
      loading,
      login,
      register,
      logout,
      updateProfile,
      refreshUser,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
