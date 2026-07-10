const API_BASE_URL = 'http://localhost:4000';
 
function getToken() {
  return localStorage.getItem('token');
}
 
async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
 
  if (auth) {
    const token = getToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
 
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
 
  const data = await response.json().catch(() => ({}));
 
  if (!response.ok) {
    throw new Error(data.error || 'Something went wrong');
  }
 
  return data;
}
 
export const api = {
  get: (path, opts) => request(path, { ...opts, method: 'GET' }),
  post: (path, body, opts) => request(path, { ...opts, method: 'POST', body }),
};