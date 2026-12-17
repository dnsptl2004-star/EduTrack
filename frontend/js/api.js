(function () {
  const API_BASE = '/api';

  function getToken() {
    return localStorage.getItem('edutrack_token') || '';
  }

  function setToken(token) {
    if (token) localStorage.setItem('edutrack_token', token);
    else localStorage.removeItem('edutrack_token');
  }

  function getUser() {
    try {
      const raw = localStorage.getItem('edutrack_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setUser(user) {
    if (user) localStorage.setItem('edutrack_user', JSON.stringify(user));
    else localStorage.removeItem('edutrack_user');
  }

  function clearSession() {
    setToken(null);
    setUser(null);
  }

  async function request(method, path, body = null) {
    const headers = { 'Content-Type': 'application/json' };
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== null ? JSON.stringify(body) : undefined,
    });

    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.includes('/auth/login')) {
      clearSession();
      window.location.hash = '#/login';
      throw new Error(data.message || 'Session expired. Please sign in again.');
    }
    if (!res.ok || data.success === false) {
      throw new Error(data.message || `Request failed (${res.status})`);
    }
    return data.data;
  }

  async function download(path, filename) {
    const headers = {};
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${path}`, { headers });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Download failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  }

  window.EduAPI = {
    getToken,
    setToken,
    getUser,
    setUser,
    clearSession,
    get: (path) => request('GET', path),
    post: (path, body) => request('POST', path, body),
    put: (path, body) => request('PUT', path, body),
    patch: (path, body) => request('PATCH', path, body),
    del: (path) => request('DELETE', path),
    download,
  };
})();
