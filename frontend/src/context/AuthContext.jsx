import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../services/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const token = localStorage.getItem("growthpilot_token");
    if (!token) {
      setLoading(false);
      return () => controller.abort();
    }
    api
      .get("/auth/me", { signal: controller.signal })
      .then(({ data }) => {
        if (!controller.signal.aborted) setUser(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) localStorage.removeItem("growthpilot_token");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("growthpilot_token", data.access_token);
    const profile = await api.get("/auth/me");
    setUser(profile.data);
  };

  const register = async (name, email, password) => {
    const { data } = await api.post("/auth/register", { name, email, password });
    localStorage.setItem("growthpilot_token", data.access_token);
    const profile = await api.get("/auth/me");
    setUser(profile.data);
  };

  const logout = () => {
    localStorage.removeItem("growthpilot_token");
    localStorage.removeItem("growthpilot_business_id");
    setUser(null);
  };

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
