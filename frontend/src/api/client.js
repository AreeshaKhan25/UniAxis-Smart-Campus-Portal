export function getAuthToken() {
  return localStorage.getItem('cui_token') || '';
}

export function clearSession() {
  localStorage.removeItem('cui_token');
  localStorage.removeItem('cui_user');
}

async function request(method, url, body = null) {
  const token = getAuthToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== null && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  let res;
  try {
    res = await fetch(url, {
      method,
      headers,
      body: body !== null && body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('Something went wrong. Please try again.');
    err.status = 0;
    err.code = 'NETWORK_ERROR';
    err.details = {};
    throw err;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.includes('/api/auth/login')) {
      clearSession();
      if (window.location.pathname !== '/login' && window.location.pathname !== '/admin-login') {
        window.location.href = '/login';
      }
    }
    const message =
      res.status >= 500
        ? 'Something went wrong. Please try again.'
        : data?.error?.message || 'Something went wrong. Please try again.';
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.error?.code || 'ERROR';
    err.details = data?.error || {};
    throw err;
  }
  return data;
}

export const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  delete: (url) => request('DELETE', url),
};

export async function downloadBackendCsv(url, fallbackFilename = 'export.csv') {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error?.message || 'Could not download CSV export.');
  }
  const blob = await res.blob();
  const cd = res.headers.get('Content-Disposition') || '';
  const match = cd.match(/filename="([^"]+)"/);
  const filename = match ? match[1] : fallbackFilename;
  const objUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objUrl);
}
