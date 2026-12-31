import { createContext, useContext, useEffect, useState } from "react";
import { login, register, getToken, setToken, removeToken } from "../lib/api";

interface AuthContextType {
  token: string | null;
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = useState<string | null>(getToken());

  useEffect(() => {
    setTokenState(getToken());
  }, []);

  const doLogin = async (username: string, password: string) => {
    const res = await login({ username, password });
    setTokenState(res.access_token);
    setToken(res.access_token);
  };

  const doRegister = async (username: string, password: string) => {
    const res = await register({ username, password });
    setTokenState(res.access_token);
    setToken(res.access_token);
  };

  const doLogout = () => {
    removeToken();
    setTokenState(null);
  };

  return (
    <AuthContext.Provider value={{ token, login: doLogin, register: doRegister, logout: doLogout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};