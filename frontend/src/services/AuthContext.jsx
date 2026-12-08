import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { api, clearTokens } from "./api.js";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleUnauthorized = () => setUser(null);
    window.addEventListener("adminpro:unauthorized", handleUnauthorized);
    if (!sessionStorage.getItem("adminpro_access")) {
      setLoading(false);
      return () => window.removeEventListener("adminpro:unauthorized", handleUnauthorized);
    }
    api.request("/profile/me")
      .then(setUser)
      .catch(() => {
        clearTokens();
        setUser(null);
      })
      .finally(() => setLoading(false));
    return () => window.removeEventListener("adminpro:unauthorized", handleUnauthorized);
  }, []);

  const value = useMemo(() => ({
    user,
    loading,
    async login(values) {
      const authenticated = await api.login(values);
      setUser(authenticated);
    },
    async register(values) {
      const authenticated = await api.register(values);
      setUser(authenticated);
    },
    async logout() {
      try {
        await api.logout();
      } finally {
        setUser(null);
      }
    },
    setUser,
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used within AuthProvider");
  return value;
}
