import { AuthMeResponse, WorkspaceData } from '../types/notiva';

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
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getAuthMe(): Promise<AuthMeResponse> {
    return request<AuthMeResponse>('/api/auth/me');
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
