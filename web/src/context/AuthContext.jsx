import { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';
 
const AuthContext = createContext(null);
 
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
 
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }
 
    api.get('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('token'))
      .finally(() => setLoading(false));
  }, []);
 
  async function login(email, password) {
    const data = await api.post('/api/auth/login', { email, password }, { auth: false });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data;
  }
 
  async function register(fullName, email, password) {
    const data = await api.post('/api/auth/register', { fullName, email, password }, { auth: false });
    return data;
  }
 
  async function logout() {
    await api.post('/api/auth/logout', {}).catch(() => {});
    localStorage.removeItem('token');
    setUser(null);
  }
 
  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
 
export function useAuth() {
  return useContext(AuthContext);
}