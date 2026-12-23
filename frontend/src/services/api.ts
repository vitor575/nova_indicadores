import type {
  BootstrapPayload,
  RankingIndividualResponse,
  ServicePulseFilters,
  ServicePulseResponse,
  User,
} from '../types/results';

const TOKEN_KEY = 'nr_auth_token_v1';

export function getStoredToken(): string {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token: string): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch<T>(
  action: string,
  options: { method?: 'GET' | 'POST'; query?: Record<string, string>; body?: unknown } = {}
): Promise<T> {
  const params = new URLSearchParams({ action, ...(options.query || {}) });
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = getStoredToken();
  if (token) headers['X-Auth-Token'] = token;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api.php?${params.toString()}`, {
    method: options.method || (options.body !== undefined ? 'POST' : 'GET'),
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `Erro na requisição (${res.status})`);
  }
  return data as T;
}

export const api = {
  login: (username: string, password: string) =>
    apiFetch<{ ok: boolean; token: string; user: User }>('login', {
      method: 'POST',
      body: { username, password },
    }),

  logout: () => apiFetch<{ ok: boolean }>('logout', { method: 'POST', body: {} }),

  bootstrap: () => apiFetch<BootstrapPayload>('bootstrap'),

  syncIleva: (params?: { dateFrom?: string; dateTo?: string; applyToIndicators?: boolean }) =>
    apiFetch<BootstrapPayload>('sync_ileva', { method: 'POST', body: params || {} }),

  syncMock: () => apiFetch<BootstrapPayload>('sync_mock', { method: 'POST', body: {} }),

  saveIndicatorResult: (payload: {
    indicatorId: number;
    actual: number | string;
    target?: number | null;
    direction: string;
    year: number;
    month: number;
  }) => apiFetch<BootstrapPayload>('save_indicator_result', { method: 'POST', body: payload }),

  addDepartment: (name: string) =>
    apiFetch<BootstrapPayload>('add_department', { method: 'POST', body: { name } }),

  addIndicator: (payload: {
    department: string;
    name: string;
    unit: string;
    target: number | null;
    targetLabel: string;
    direction: string;
    description?: string;
  }) => apiFetch<BootstrapPayload>('add_indicator', { method: 'POST', body: payload }),

  saveActionPlan: (payload: {
    id?: number;
    indicatorId: number;
    title: string;
    description: string;
    owner: string;
    dueDate: string;
    status: string;
    evidence: string;
  }) => apiFetch<BootstrapPayload>('save_action_plan', { method: 'POST', body: payload }),

  deleteActionPlan: (id: number) =>
    apiFetch<BootstrapPayload>('delete_action_plan', { method: 'POST', body: { id } }),

  saveOficinaAging: (payload: { upTo30: number; from30To40: number; over40: number; notes: string }) =>
    apiFetch<BootstrapPayload>('save_oficina_aging', { method: 'POST', body: payload }),

  getServicePulse: (filters: Partial<ServicePulseFilters>) => {
    const query: Record<string, string> = {};
    Object.entries(filters).forEach(([k, v]) => {
      if (v) query[k] = v;
    });
    return apiFetch<ServicePulseResponse>('service_pulse', { query });
  },

  getRankingIndividual: (params: { department?: string; start?: string; end?: string }) => {
    const query: Record<string, string> = {};
    if (params.department) query.department = params.department;
    if (params.start) query.start = params.start;
    if (params.end) query.end = params.end;
    return apiFetch<RankingIndividualResponse>('ranking_individual', { query });
  },

  saveUser: (payload: {
    id?: number;
    name: string;
    username: string;
    password?: string;
    role: string;
    department: string;
    permissions: string[];
    active: boolean;
    photo?: string;
  }) => apiFetch<BootstrapPayload>('save_user', { method: 'POST', body: payload }),

  toggleUserActive: (id: number) =>
    apiFetch<BootstrapPayload>('toggle_user_active', { method: 'POST', body: { id } }),

  addDoc: (payload: { department: string; title: string; version: string; description: string; url: string }) =>
    apiFetch<BootstrapPayload>('add_doc', { method: 'POST', body: payload }),

  deleteDoc: (id: number) =>
    apiFetch<BootstrapPayload>('delete_doc', { method: 'POST', body: { id } }),

  addLesson: (payload: { department: string; type: string; title: string; description: string; url: string }) =>
    apiFetch<BootstrapPayload>('add_lesson', { method: 'POST', body: payload }),

  deleteLesson: (id: number) =>
    apiFetch<BootstrapPayload>('delete_lesson', { method: 'POST', body: { id } }),

  saveManualAdjustment: (payload: { name: string; value: string; department: string; reason: string }) =>
    apiFetch<BootstrapPayload>('save_manual_adjustment', { method: 'POST', body: payload }),

  deleteManualAdjustment: (id: number) =>
    apiFetch<BootstrapPayload>('delete_manual_adjustment', { method: 'POST', body: { id } }),
};
