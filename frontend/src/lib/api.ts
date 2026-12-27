import { AuthMeResponse, UserProfile, WorkspaceData } from '../types/notiva';

const API_BASE = (import.meta.env.VITE_API_BASE as string | undefined)?.replace(/\/$/, '') || '';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!res.ok) {
    let message = `HTTP ${res.status}`;
    try {
      const errBody = (await res.json()) as { message?: string | string[]; error?: string };
      if (Array.isArray(errBody.message)) message = errBody.message.join(', ');
      else if (typeof errBody.message === 'string') message = errBody.message;
      else if (typeof errBody.error === 'string') message = errBody.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getAuthMe(): Promise<AuthMeResponse> {
    return request<AuthMeResponse>('/api/auth/me');
  },

  registerWithEmail(
    name: string,
    email: string,
    password: string,
  ): Promise<{ ok: boolean; user: UserProfile }> {
    return request<{ ok: boolean; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    });
  },

  loginWithEmail(
    email: string,
    password: string,
  ): Promise<{ ok: boolean; user: UserProfile }> {
    return request<{ ok: boolean; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  logout(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' });
  },

  getUserWorkspace(): Promise<{ hasData: boolean; data?: WorkspaceData }> {
    return request<{ hasData: boolean; data?: WorkspaceData }>('/api/user/data');
  },

  saveUserWorkspace(payload: WorkspaceData): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>('/api/user/data', {
      method: 'POST',
      body: JSON.stringify({ ...payload, updatedAt: Date.now() }),
    });
  },
};
