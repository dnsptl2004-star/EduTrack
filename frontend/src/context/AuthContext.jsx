import { createContext, useCallback, useEffect, useState } from 'react';
import api from '../api/client';

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem('edutrack_token'));
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('edutrack_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem('edutrack_token')));
  const [selectedChildId, setSelectedChildId] = useState(null);

  const fetchMe = useCallback(async () => {
    const activeToken = localStorage.getItem('edutrack_token');
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const profile = res.data.data;
      setUser(profile);
      localStorage.setItem('edutrack_user', JSON.stringify(profile));
      if (profile.role === 'parent' && profile.children?.length) {
        setSelectedChildId((prev) =>
          prev && profile.children.some((c) => c.student_id === prev)
            ? prev
            : profile.children[0].student_id
        );
      }
      return profile;
    } catch {
      localStorage.removeItem('edutrack_token');
      localStorage.removeItem('edutrack_user');
      setToken(null);
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    const { token: jwtToken } = res.data.data;
    localStorage.setItem('edutrack_token', jwtToken);
    setToken(jwtToken);
    const fullProfile = await fetchMe();
    return fullProfile;
  }

  function logout() {
    localStorage.removeItem('edutrack_token');
    localStorage.removeItem('edutrack_user');
    setToken(null);
    setUser(null);
    setSelectedChildId(null);
  }

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        loading,
        isAuthenticated: Boolean(token && user),
        selectedChildId,
        setSelectedChildId,
        login,
        logout,
        refreshProfile: fetchMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
