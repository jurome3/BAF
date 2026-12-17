import { Agent, UserAccount, UserPermissions, UserRole } from '../types/dga';

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' ? data.error : 'Erro de comunicação com o servidor.'
    );
  }
  return data as T;
}

export async function checkSupabaseConfigured(): Promise<boolean> {
  try {
    const data = await apiRequest<{ configured: boolean }>('/api/auth/config');
    return Boolean(data.configured);
  } catch {
    return false;
  }
}

export async function loginWithSupabase(
  email: string,
  password: string
): Promise<{ token: string; user: UserAccount }> {
  return apiRequest<{ token: string; user: UserAccount }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export async function registerWithSupabase(
  name: string,
  email: string,
  password: string
): Promise<{
  token?: string;
  user?: UserAccount;
  needsEmailConfirmation?: boolean;
  message?: string;
}> {
  return apiRequest('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export async function fetchCloudAgents(token: string): Promise<Agent[]> {
  const data = await apiRequest<{ agents: Agent[] }>('/api/agents', {}, token);
  return data.agents;
}

export async function saveCloudAgent(token: string, agent: Agent): Promise<Agent> {
  const data = await apiRequest<{ agent: Agent }>(
    '/api/agents',
    {
      method: 'POST',
      body: JSON.stringify(agent),
    },
    token
  );
  return data.agent;
}

export async function importCloudAgents(token: string, agents: Agent[]): Promise<Agent[]> {
  const data = await apiRequest<{ agents: Agent[] }>(
    '/api/agents/import',
    {
      method: 'POST',
      body: JSON.stringify({ agents }),
    },
    token
  );
  return data.agents;
}

export async function deleteCloudAgent(token: string, id: string): Promise<void> {
  await apiRequest<{ ok: boolean }>(
    `/api/agents/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
    token
  );
}

export async function fetchCloudUsers(token: string): Promise<UserAccount[]> {
  const data = await apiRequest<{ users: UserAccount[] }>('/api/users', {}, token);
  return data.users;
}

export async function createCloudUser(
  token: string,
  payload: { name: string; email: string; role: UserRole; password?: string }
): Promise<UserAccount> {
  const data = await apiRequest<{ user: UserAccount }>(
    '/api/users',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token
  );
  return data.user;
}

export async function updateCloudUserPermissions(
  token: string,
  id: string,
  permissions: UserPermissions
): Promise<UserAccount> {
  const data = await apiRequest<{ user: UserAccount }>(
    `/api/users/${encodeURIComponent(id)}/permissions`,
    {
      method: 'PATCH',
      body: JSON.stringify({ permissions }),
    },
    token
  );
  return data.user;
}

export async function fetchPublicVerificationAgent(id: string): Promise<Agent | null> {
  try {
    const data = await apiRequest<{ found: boolean; agent?: Agent }>(
      `/api/public/verify/${encodeURIComponent(id)}`
    );
    return data.found && data.agent ? data.agent : null;
  } catch {
    return null;
  }
}
