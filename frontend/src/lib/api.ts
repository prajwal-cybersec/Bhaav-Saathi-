const API_BASE = import.meta.env.VITE_API_BASE_URL || '';
const TOKEN_KEY = 'bhaav_saathi_admin_token';
const USER_KEY = 'bhaav_saathi_auth_user';

export interface StoredAuthUser {
  id: string;
  phone_number: string;
  email?: string;
  name: string;
  role: 'ADMIN' | 'FARMER' | 'BUYER';
}

export function getAdminToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setAdminToken(token: string | null) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }
}

export function getAuthUser(): StoredAuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredAuthUser;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: StoredAuthUser) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearAuthSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export function subscribeRealtime(onEvent: (event: { event: string; payload: unknown }) => void): () => void {
  const es = new EventSource(`${API_BASE}/api/realtime/stream`);
  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data) as { event: string; payload: unknown };
      onEvent(parsed);
    } catch {
      // Ignore heartbeat/parse errors
    }
  };
  return () => es.close();
}
