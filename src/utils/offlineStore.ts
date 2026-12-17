import { Agent, SyncActionType, SyncQueueItem, UserAccount } from '../types/dga';
import { DEFAULT_USERS, SEED_AGENTS } from '../data/seedAgents';

const LS_AGENTS_KEY = 'dga_gw_agents_v1';
const LS_USERS_KEY = 'dga_gw_users_v1';
const LS_SESSION_KEY = 'dga_gw_session_v1';
const LS_SYNC_KEY = 'dga_gw_sync_queue_v1';

const IDB_NAME = 'dga_alfandegas_db';
const IDB_VERSION = 1;
const IDB_STORE = 'kv_store';

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, value: unknown): Promise<void> {
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const LEGACY_PATENTE_MAP: Record<string, string> = {
  'Inspetor-Geral': 'Major-General',
  'Subinspetor-Geral': 'Brigadeiro-General',
  'Inspetor Principal': 'Coronel',
  'Inspetor Fiscal': 'Tenente-Coronel',
  'Subinspetor Fiscal': 'Tenente-Coronel',
  'Chefe Principal': 'Major',
  'Chefe Fiscal': 'Capitão',
  'Subchefe Fiscal': 'Capitão',
  'Guarda Principal': 'Sargento-Chefe',
  'Guarda de 1.ª Classe': '1º Sargento',
  'Guarda de 2.ª Classe': '1º Sargento',
  'Guarda Fiscal': '1º Sargento',
};

const SEED_PATENTE_BY_ID: Record<string, string> = Object.fromEntries(
  SEED_AGENTS.filter((a) => a.patente).map((a) => [a.id, a.patente!])
);

function migrateAgentRecords(list: Agent[]): Agent[] {
  return list.map((ag) => {
    let next = ag;
    if (next.cardNumber && /^DGA-/i.test(next.cardNumber)) {
      next = { ...next, cardNumber: next.cardNumber.replace(/^DGA-/i, 'BAF-') };
    }
    if (!next.patente || LEGACY_PATENTE_MAP[next.patente]) {
      const militaryPatente =
        SEED_PATENTE_BY_ID[next.id] ||
        (next.patente ? LEGACY_PATENTE_MAP[next.patente] : undefined) ||
        PATENTE_BY_RANK_TITLE[next.rankTitle] ||
        '1º Sargento';
      next = { ...next, patente: militaryPatente };
    }
    if (!next.photoUrl) return next;
    if (next.photoUrl.includes('agent_portrait_director_') || next.photoUrl === '/assets/portraits/director.png') {
      return { ...next, photoUrl: '/assets/portraits/director.webp' };
    }
    if (next.photoUrl.includes('agent_portrait_inspector_') || next.photoUrl === '/assets/portraits/inspector.png') {
      return { ...next, photoUrl: '/assets/portraits/inspector.webp' };
    }
    if (next.photoUrl.includes('agent_portrait_officer_') || next.photoUrl === '/assets/portraits/officer.png') {
      return { ...next, photoUrl: '/assets/portraits/officer.webp' };
    }
    if (next.photoUrl.includes('agent_portrait_chief_') || next.photoUrl === '/assets/portraits/chief.png') {
      return { ...next, photoUrl: '/assets/portraits/chief.webp' };
    }
    return next;
  });
}

// Instant 0ms synchronous hydration from localStorage mirror
export function loadAgentsInstant(): Agent[] {
  try {
    const raw = localStorage.getItem(LS_AGENTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return migrateAgentRecords(parsed);
    }
  } catch {
    // fallback to seed
  }
  saveAgents(SEED_AGENTS);
  return SEED_AGENTS;
}

export async function hydrateAgentsFromIDB(): Promise<Agent[] | null> {
  const fromIdb = await idbGet<Agent[]>(LS_AGENTS_KEY);
  if (Array.isArray(fromIdb) && fromIdb.length > 0) {
    const migrated = migrateAgentRecords(fromIdb);
    try {
      localStorage.setItem(LS_AGENTS_KEY, JSON.stringify(migrated));
    } catch {
      // ignore quota error when photos are large; IDB keeps full copy
    }
    return migrated;
  }
  return null;
}

export function saveAgents(agents: Agent[]): void {
  try {
    localStorage.setItem(LS_AGENTS_KEY, JSON.stringify(agents));
  } catch {
    // If base64 photos exceed localStorage quota, store in IndexedDB reliably
  }
  void idbPut(LS_AGENTS_KEY, agents);
}

export function loadUsersInstant(): UserAccount[] {
  try {
    const raw = localStorage.getItem(LS_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  saveUsers(DEFAULT_USERS);
  return DEFAULT_USERS;
}

export function saveUsers(users: UserAccount[]): void {
  try {
    localStorage.setItem(LS_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
  void idbPut(LS_USERS_KEY, users);
}

export function loadSessionUser(): UserAccount | null {
  try {
    const raw = localStorage.getItem(LS_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as UserAccount;
  } catch {
    return null;
  }
}

export function saveSessionUser(user: UserAccount | null): void {
  try {
    if (user) {
      localStorage.setItem(LS_SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(LS_SESSION_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadSyncQueue(): SyncQueueItem[] {
  try {
    const raw = localStorage.getItem(LS_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueSyncAction(action: SyncActionType, entityId: string, payload?: unknown): SyncQueueItem[] {
  const queue = loadSyncQueue();
  const item: SyncQueueItem = {
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    entityId,
    payload,
    createdAt: new Date().toISOString(),
    synced: false,
  };
  const updated = [item, ...queue].slice(0, 100);
  try {
    localStorage.setItem(LS_SYNC_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  void idbPut(LS_SYNC_KEY, updated);
  return updated;
}

export function flushSyncQueue(): SyncQueueItem[] {
  const queue = loadSyncQueue();
  const updated = queue.map((item) => ({ ...item, synced: true }));
  try {
    localStorage.setItem(LS_SYNC_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  void idbPut(LS_SYNC_KEY, updated);
  return updated;
}

export function clearSyncQueue(): SyncQueueItem[] {
  try {
    localStorage.setItem(LS_SYNC_KEY, JSON.stringify([]));
  } catch {
    // ignore
  }
  void idbPut(LS_SYNC_KEY, []);
  return [];
}

export function formatValidityDate(issueDate: string, validUntil?: string): string {
  if (validUntil) {
    return formatDisplayDate(validUntil);
  }
  if (!issueDate) return '—';
  const d = new Date(issueDate);
  if (Number.isNaN(d.getTime())) return '—';
  const exp = new Date(d);
  exp.setFullYear(exp.getFullYear() + 4);
  return exp.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function getAgentBiNumber(agent: Agent): string {
  if (agent.biNumber && agent.biNumber.trim()) return agent.biNumber;
  const digits = agent.cardNumber.replace(/\D/g, '').slice(-4).padStart(4, '0');
  return `00033${digits}`;
}

export function getAgentBiIssueDate(agent: Agent): string {
  if (agent.biIssueDate && agent.biIssueDate.trim()) {
    return formatDisplayDate(agent.biIssueDate);
  }
  return '20/04/2022';
}

const PATENTE_BY_RANK_TITLE: Record<string, string> = {
  'Inspetor-Geral Aduaneiro': 'Major-General',
  'Subinspetor-Geral': 'Brigadeiro-General',
  'Diretor de Serviços': 'Coronel',
  'Chefe de Divisão Aduaneira': 'Tenente-Coronel',
  'Técnico Superior Aduaneiro': 'Tenente-Coronel',
  'Verificador Principal': 'Sargento-Chefe',
  'Reverificador Aduaneiro': 'Tenente',
  'Chefe de Brigada Fiscal': 'Major',
  'Verificador Aduaneiro': 'Capitão',
  'Despachante Oficial': 'Alferes',
  'Agente Aduaneiro de 1.ª Classe': '1º Sargento',
  'Agente Aduaneiro de 2.ª Classe': '1º Sargento',
  'Guarda Fiscal Principal': 'Sargento-Ajudante',
  'Guarda Fiscal Aduaneiro': '1º Sargento',
};

export function getAgentPatente(agent: Agent): string {
  if (agent.patente && agent.patente.trim()) {
    const trimmed = agent.patente.trim();
    if (LEGACY_PATENTE_MAP[trimmed]) {
      return SEED_PATENTE_BY_ID[agent.id] || LEGACY_PATENTE_MAP[trimmed];
    }
    return trimmed;
  }
  if (PATENTE_BY_RANK_TITLE[agent.rankTitle]) {
    return PATENTE_BY_RANK_TITLE[agent.rankTitle];
  }
  if (agent.rankCategory === 'Quadros Superiores') return 'Major';
  if (agent.rankCategory === 'Verificadores e Fiscais') return 'Capitão';
  return '1º Sargento';
}

export function getAgentCode(agent: Agent): string {
  if (agent.agentCode && agent.agentCode.trim()) return agent.agentCode.trim().toUpperCase();
  if (agent.id === 'dga-ag-002' || agent.cardNumber.endsWith('0014')) return 'F04629';
  const digits = agent.cardNumber.replace(/\D/g, '').slice(-4);
  const num = parseInt(digits, 10);
  const suffix = Number.isNaN(num) ? 601 : 600 + (num % 399);
  return `F04${String(suffix).padStart(3, '0')}`;
}

export function generateNextAgentCode(existingAgents: Agent[]): string {
  let maxNum = 4629;
  for (const ag of existingAgents) {
    const code = getAgentCode(ag);
    const match = code.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `F${String(maxNum + 1).padStart(5, '0')}`;
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function generateNextCardNumber(existingAgents: Agent[]): string {
  const year = new Date().getFullYear();
  let maxSeq = 0;
  for (const ag of existingAgents) {
    const match = ag.cardNumber.match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `BAF-${year}-${String(maxSeq + 1).padStart(4, '0')}`;
}

export function getAgentReserveDate(agent: Agent): string {
  if (agent.reserveDate && agent.reserveDate.trim()) return agent.reserveDate.trim();
  const doc = (agent.documents || []).find(
    (d) =>
      d.code === 'RESERVA-DATA' ||
      d.type === 'Reserva' ||
      /Reserva/i.test(d.title || '')
  );
  return doc?.date?.trim() || '';
}

export function getAgentDeceasedDate(agent: Agent): string {
  if (agent.deceasedDate && agent.deceasedDate.trim()) return agent.deceasedDate.trim();
  const doc = (agent.documents || []).find(
    (d) =>
      d.code === 'OBITO-DATA' ||
      d.type === 'Honra' ||
      /Falecimento|Óbito|Louvor/i.test(d.title || '')
  );
  return doc?.date?.trim() || '';
}

export function getAgentCondolenceNote(agent: Agent): string {
  if (agent.condolenceNote && agent.condolenceNote.trim()) return agent.condolenceNote.trim();
  if (agent.status === 'FALECIDO' && agent.notes && agent.notes.trim()) {
    return agent.notes.trim();
  }
  return '';
}

