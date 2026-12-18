import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const MEDIA_BUCKET = 'baf-media';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'USER';
type DepartmentId = 'DIRECAO_GERAL' | 'FISCALIZACAO' | 'FRONTEIRAS';
type AgentStatus = 'ATIVO' | 'RESERVA' | 'FALECIDO';
type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department: DepartmentId;
  permissions: {
    canAddAgents: boolean;
    canEditAgents: boolean;
    canDeleteAgents: boolean;
  };
  avatarUrl?: string;
  lastLoginAt?: string;
}

interface AgentPayload {
  id: string;
  cardNumber: string;
  agentCode?: string;
  fullName: string;
  operationalRole: string;
  department: DepartmentId;
  rankCategory: string;
  rankTitle: string;
  patente?: string;
  bloodType: BloodType;
  issueDate: string;
  validUntil?: string;
  biNumber?: string;
  biIssueDate?: string;
  status: AgentStatus;
  photoUrl: string;
  signatureUrl?: string;
  postLocation: string;
  nfcTagId: string;
  accessLevel: string;
  notes?: string;
  reserveDate?: string;
  deceasedDate?: string;
  condolenceNote?: string;
  createdAt: string;
  updatedAt: string;
  missionHistory: unknown[];
  documents: unknown[];
}

interface AuthenticatedRequest extends express.Request {
  authUid?: string;
  authUser?: UserAccount;
}

const VALID_DEPARTMENTS = new Set<DepartmentId>(['DIRECAO_GERAL', 'FISCALIZACAO', 'FRONTEIRAS']);
const VALID_STATUSES = new Set<AgentStatus>(['ATIVO', 'RESERVA', 'FALECIDO']);
const VALID_BLOOD_TYPES = new Set<BloodType>(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
const VALID_ROLES = new Set<UserRole>(['SUPER_ADMIN', 'ADMIN', 'USER']);

function getSupabaseClients(): {
  configured: boolean;
  admin: SupabaseClient | null;
  anon: SupabaseClient | null;
} {
  const url = (process.env.SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();

  if (!url || (!serviceKey && !anonKey)) {
    return { configured: false, admin: null, anon: null };
  }

  let validUrl = false;
  try {
    const parsed = new URL(url);
    validUrl = parsed.protocol === 'https:' || (parsed.hostname === 'localhost' && parsed.protocol === 'http:');
  } catch {
    validUrl = false;
  }

  if (!validUrl) {
    return { configured: false, admin: null, anon: null };
  }

  const adminKey = serviceKey || anonKey;
  const publicKey = anonKey || serviceKey;

  return {
    configured: true,
    admin: createClient(url, adminKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
    anon: createClient(url, publicKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  };
}

function mapDbUser(row: Record<string, unknown>): UserAccount {
  const role = VALID_ROLES.has(row.role as UserRole) ? (row.role as UserRole) : 'USER';
  const department = VALID_DEPARTMENTS.has(row.department as DepartmentId)
    ? (row.department as DepartmentId)
    : 'DIRECAO_GERAL';

  return {
    id: String(row.id),
    name: String(row.name || ''),
    email: String(row.email || ''),
    role,
    title: String(row.title || 'Operador BAF'),
    department,
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    lastLoginAt: row.last_login_at ? String(row.last_login_at) : undefined,
    permissions: {
      canAddAgents: Boolean(row.can_add_agents),
      canEditAgents: Boolean(row.can_edit_agents),
      canDeleteAgents: Boolean(row.can_delete_agents),
    },
  };
}

function mapDbAgent(row: Record<string, unknown>): AgentPayload {
    const docs = Array.isArray(row.documents) ? row.documents : [];
    const reserveDoc = docs.find(
      (d: { code?: string; type?: string; title?: string; date?: string }) =>
        d?.code === 'RESERVA-DATA' ||
        d?.type === 'Reserva' ||
        /Reserva/i.test(String(d?.title || ''))
    );
    const deceasedDoc = docs.find(
      (d: { code?: string; type?: string; title?: string; date?: string }) =>
        d?.code === 'OBITO-DATA' ||
        d?.type === 'Honra' ||
        /Falecimento|Óbito|Louvor/i.test(String(d?.title || ''))
    );
    const status = (row.status as AgentStatus) || 'ATIVO';
    const notesStr = row.notes ? String(row.notes) : undefined;

    return {
    id: String(row.id),
    cardNumber: String(row.card_number),
    agentCode: row.agent_code ? String(row.agent_code) : undefined,
    fullName: String(row.full_name),
    operationalRole: String(row.operational_role),
    department: (row.department as DepartmentId) || 'DIRECAO_GERAL',
    rankCategory: String(row.rank_category || ''),
    rankTitle: String(row.rank_title || ''),
    patente: row.patente ? String(row.patente) : undefined,
    bloodType: (row.blood_type as BloodType) || 'O+',
    issueDate: String(row.issue_date || ''),
    validUntil: row.valid_until ? String(row.valid_until) : undefined,
    biNumber: row.bi_number ? String(row.bi_number) : undefined,
    biIssueDate: row.bi_issue_date ? String(row.bi_issue_date) : undefined,
    status,
    photoUrl: String(row.photo_url || ''),
    signatureUrl: row.signature_url ? String(row.signature_url) : undefined,
    postLocation: String(row.post_location || ''),
    nfcTagId: String(row.nfc_tag_id || ''),
    accessLevel: String(row.access_level || ''),
    notes: notesStr,
    reserveDate: reserveDoc?.date ? String(reserveDoc.date) : undefined,
    deceasedDate: deceasedDoc?.date ? String(deceasedDoc.date) : undefined,
    condolenceNote: status === 'FALECIDO' ? notesStr : undefined,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
    missionHistory: Array.isArray(row.mission_history) ? row.mission_history : [],
    documents: docs,
  };
}

function sanitizeShortText(value: unknown, maxLen = 200): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function validateSafeImageRef(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    return null;
  }
  return null;
}

async function uploadDataUrlIfNeeded(
  admin: SupabaseClient,
  folder: 'photos' | 'signatures',
  entityId: string,
  imageRef: string | undefined
): Promise<string | undefined> {
  if (!imageRef) return undefined;
  const match = imageRef.match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return imageRef;

  const mimeType = match[1];
  const base64Data = match[2];
  const buffer = Buffer.from(base64Data, 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Imagem excede o limite máximo permitido (5 MB).');
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const safeId = entityId.replace(/[^a-zA-Z0-9_-]/g, '') || 'agent';
  const filePath = `${folder}/${safeId}-${Date.now()}.${ext}`;

  const { error: uploadError } = await admin.storage
    .from(MEDIA_BUCKET)
    .upload(filePath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    // Keep original safe data URL if storage bucket is not yet created
    return imageRef;
  }

  const { data } = admin.storage.from(MEDIA_BUCKET).getPublicUrl(filePath);
  return data.publicUrl || imageRef;
}

async function resolveOrProvisionAppUser(
  admin: SupabaseClient,
  authUid: string,
  email: string,
  displayName?: string
): Promise<UserAccount> {
  const normalizedEmail = email.trim().toLowerCase();

  const { data: existingByUid } = await admin
    .from('app_users')
    .select('*')
    .eq('auth_uid', authUid)
    .maybeSingle();

  if (existingByUid) {
    return mapDbUser(existingByUid);
  }

  const { data: existingByEmail } = await admin
    .from('app_users')
    .select('*')
    .ilike('email', normalizedEmail)
    .maybeSingle();

  if (existingByEmail) {
    const { data: linked, error: linkErr } = await admin
      .from('app_users')
      .update({
        auth_uid: authUid,
        last_login_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', existingByEmail.id)
      .select('*')
      .single();

    if (linkErr || !linked) return mapDbUser(existingByEmail);
    return mapDbUser(linked);
  }

  const { count } = await admin
    .from('app_users')
    .select('id', { count: 'exact', head: true });

  const isBootstrapAdmin = (count ?? 0) === 0;
  const role: UserRole = isBootstrapAdmin ? 'SUPER_ADMIN' : 'USER';
  const cleanName = sanitizeShortText(displayName, 120) || normalizedEmail.split('@')[0] || 'Utilizador BAF';

  const newRow = {
    id: `usr-${authUid.slice(0, 8)}`,
    auth_uid: authUid,
    name: cleanName,
    email: normalizedEmail,
    role,
    title: isBootstrapAdmin ? 'Diretor-Geral Adjunto' : 'Operador de Posto',
    department: 'DIRECAO_GERAL',
    can_add_agents: isBootstrapAdmin,
    can_edit_agents: isBootstrapAdmin,
    can_delete_agents: isBootstrapAdmin,
    last_login_at: new Date().toISOString(),
  };

  const { data: inserted, error: insertError } = await admin
    .from('app_users')
    .insert(newRow)
    .select('*')
    .single();

  if (insertError || !inserted) {
    throw new Error('Não foi possível sincronizar o perfil do utilizador.');
  }

  return mapDbUser(inserted);
}

async function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const { configured, admin } = getSupabaseClients();
  if (!configured || !admin) {
    res.status(503).json({ error: 'Base de dados Supabase não configurada no servidor.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autenticação obrigatória.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Token de sessão inválido.' });
    return;
  }

  try {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user?.id || !data.user.email) {
      res.status(401).json({ error: 'Sessão expirada ou inválida.' });
      return;
    }

    const appUser = await resolveOrProvisionAppUser(
      admin,
      data.user.id,
      data.user.email,
      typeof data.user.user_metadata?.full_name === 'string'
        ? data.user.user_metadata.full_name
        : undefined
    );

    req.authUid = data.user.id;
    req.authUser = appUser;
    next();
  } catch {
    res.status(401).json({ error: 'Falha ao verificar a sessão.' });
  }
}

function validateAgentBody(body: unknown): AgentPayload | null {
  if (!body || typeof body !== 'object') return null;
  const raw = body as Record<string, unknown>;

  const id = sanitizeShortText(raw.id, 80);
  const cardNumber = sanitizeShortText(raw.cardNumber, 40);
  const fullName = sanitizeShortText(raw.fullName, 140);
  const operationalRole = sanitizeShortText(raw.operationalRole, 160);
  const department = raw.department as DepartmentId;
  const rankCategory = sanitizeShortText(raw.rankCategory, 80);
  const rankTitle = sanitizeShortText(raw.rankTitle, 100);
  const bloodType = raw.bloodType as BloodType;
  const issueDate = sanitizeShortText(raw.issueDate, 30);
  const status = raw.status as AgentStatus;
  const photoUrl = validateSafeImageRef(raw.photoUrl);
  const signatureUrl = raw.signatureUrl ? validateSafeImageRef(raw.signatureUrl) || undefined : undefined;
  const postLocation = sanitizeShortText(raw.postLocation, 160);
  const nfcTagId = sanitizeShortText(raw.nfcTagId, 80);
  const accessLevel = sanitizeShortText(raw.accessLevel, 140);

  if (
    !id ||
    !cardNumber ||
    !fullName ||
    !operationalRole ||
    !VALID_DEPARTMENTS.has(department) ||
    !rankCategory ||
    !rankTitle ||
    !VALID_BLOOD_TYPES.has(bloodType) ||
    !issueDate ||
    !VALID_STATUSES.has(status) ||
    !photoUrl ||
    !postLocation ||
    !nfcTagId ||
    !accessLevel
  ) {
    return null;
  }

  return {
    id,
    cardNumber,
    agentCode: sanitizeShortText(raw.agentCode, 40) || undefined,
    fullName,
    operationalRole,
    department,
    rankCategory,
    rankTitle,
    patente: sanitizeShortText(raw.patente, 60) || undefined,
    bloodType,
    issueDate,
    validUntil: sanitizeShortText(raw.validUntil, 30) || undefined,
    biNumber: sanitizeShortText(raw.biNumber, 40) || undefined,
    biIssueDate: sanitizeShortText(raw.biIssueDate, 30) || undefined,
    status,
    photoUrl,
    signatureUrl,
    postLocation,
    nfcTagId,
    accessLevel,
    notes: sanitizeShortText(raw.notes, 1000) || undefined,
    createdAt: sanitizeShortText(raw.createdAt, 40) || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    missionHistory: Array.isArray(raw.missionHistory) ? raw.missionHistory.slice(0, 50) : [],
    documents: Array.isArray(raw.documents) ? raw.documents.slice(0, 50) : [],
  };
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '12mb' }));

  // Check whether Supabase credentials are configured in server environment
  app.get('/api/auth/config', (_req, res) => {
    const { configured } = getSupabaseClients();
    res.json({ configured });
  });

  // Sign in via Supabase Auth
  app.post('/api/auth/login', async (req, res) => {
    const { configured, admin, anon } = getSupabaseClients();
    if (!configured || !admin || !anon) {
      res.status(503).json({ error: 'Base de dados Supabase não configurada no servidor.' });
      return;
    }

    const email = sanitizeShortText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Indique o email e a palavra-passe.' });
      return;
    }

    try {
      const { data, error } = await anon.auth.signInWithPassword({ email, password });
      if (error || !data.session || !data.user) {
        res.status(401).json({ error: 'Credenciais inválidas no Supabase Auth.' });
        return;
      }

      const user = await resolveOrProvisionAppUser(
        admin,
        data.user.id,
        data.user.email || email,
        typeof data.user.user_metadata?.full_name === 'string'
          ? data.user.user_metadata.full_name
          : undefined
      );

      await admin
        .from('app_users')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', user.id);

      res.json({ token: data.session.access_token, user });
    } catch {
      res.status(500).json({ error: 'Erro ao iniciar sessão no Supabase.' });
    }
  });

  // Sign up via Supabase Auth
  app.post('/api/auth/register', async (req, res) => {
    const { configured, admin, anon } = getSupabaseClients();
    if (!configured || !admin || !anon) {
      res.status(503).json({ error: 'Base de dados Supabase não configurada no servidor.' });
      return;
    }

    const name = sanitizeShortText(req.body?.name, 120);
    const email = sanitizeShortText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !email || password.length < 6) {
      res.status(400).json({ error: 'Indique nome, email válido e palavra-passe com mínimo de 6 caracteres.' });
      return;
    }

    try {
      const { data, error } = await anon.auth.signUp({
        email,
        password,
        options: { data: { full_name: name } },
      });

      if (error || !data.user) {
        res.status(400).json({ error: error?.message || 'Não foi possível criar a conta.' });
        return;
      }

      if (!data.session) {
        res.status(201).json({
          needsEmailConfirmation: true,
          message: 'Conta criada. Confirme o seu email no link enviado pelo Supabase antes de entrar.',
        });
        return;
      }

      const user = await resolveOrProvisionAppUser(admin, data.user.id, email, name);
      res.status(201).json({ token: data.session.access_token, user });
    } catch {
      res.status(500).json({ error: 'Erro ao registar conta no Supabase.' });
    }
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // Upload portrait or signature to Supabase Storage
  app.post('/api/storage/upload', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!user.permissions.canAddAgents && !user.permissions.canEditAgents) {
      res.status(403).json({ error: 'Sem permissão para carregar ficheiros.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    const folder = req.body?.folder === 'signatures' ? 'signatures' : 'photos';
    const entityId = sanitizeShortText(req.body?.entityId, 60) || 'agent';
    const safeDataUrl = validateSafeImageRef(req.body?.dataUrl);

    if (!safeDataUrl) {
      res.status(400).json({ error: 'Formato de imagem inválido (use PNG, JPG ou WEBP).' });
      return;
    }

    try {
      const url = await uploadDataUrlIfNeeded(admin, folder, entityId, safeDataUrl);
      res.json({ url });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar imagem.';
      res.status(400).json({ error: msg });
    }
  });

  // List all agents
  app.get('/api/agents', requireAuth, async (_req, res) => {
    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    try {
      const { data, error } = await admin
        .from('agents')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        res.status(500).json({ error: 'Erro ao obter agentes do Supabase.' });
        return;
      }

      res.json({ agents: (data || []).map((row) => mapDbAgent(row)) });
    } catch {
      res.status(500).json({ error: 'Erro ao obter agentes do Supabase.' });
    }
  });

  // Seed or import agents batch
  app.post('/api/agents/import', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!user.permissions.canAddAgents) {
      res.status(403).json({ error: 'Sem permissão para importar agentes.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    const list = Array.isArray(req.body?.agents) ? req.body.agents : [];
    const validated: AgentPayload[] = [];
    for (const item of list.slice(0, 200)) {
      const valid = validateAgentBody(item);
      if (valid) validated.push(valid);
    }

    if (validated.length === 0) {
      res.status(400).json({ error: 'Nenhum registo de agente válido fornecido.' });
      return;
    }

    try {
      const rows = validated.map((ag) => ({
        id: ag.id,
        card_number: ag.cardNumber,
        agent_code: ag.agentCode || null,
        full_name: ag.fullName,
        operational_role: ag.operationalRole,
        department: ag.department,
        rank_category: ag.rankCategory,
        rank_title: ag.rankTitle,
        patente: ag.patente || null,
        blood_type: ag.bloodType,
        issue_date: ag.issueDate,
        valid_until: ag.validUntil || null,
        bi_number: ag.biNumber || null,
        bi_issue_date: ag.biIssueDate || null,
        status: ag.status,
        photo_url: ag.photoUrl,
        signature_url: ag.signatureUrl || null,
        post_location: ag.postLocation,
        nfc_tag_id: ag.nfcTagId,
        access_level: ag.accessLevel,
        notes: ag.notes || null,
        mission_history: ag.missionHistory,
        documents: ag.documents,
        created_by: req.authUid || null,
        created_at: ag.createdAt,
        updated_at: ag.updatedAt,
      }));

      const { data, error } = await admin
        .from('agents')
        .upsert(rows, { onConflict: 'id' })
        .select('*');

      if (error) {
        res.status(500).json({ error: 'Erro ao guardar registos no Supabase.' });
        return;
      }

      res.json({ agents: (data || []).map((row) => mapDbAgent(row)) });
    } catch {
      res.status(500).json({ error: 'Erro ao importar registos no Supabase.' });
    }
  });

  // Create or update agent
  app.post('/api/agents', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    const valid = validateAgentBody(req.body);
    if (!valid) {
      res.status(400).json({ error: 'Dados do agente inválidos ou incompletos.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    try {
      const { data: existing } = await admin
        .from('agents')
        .select('id')
        .eq('id', valid.id)
        .maybeSingle();

      if (existing && !user.permissions.canEditAgents) {
        res.status(403).json({ error: 'Sem permissão para editar agentes.' });
        return;
      }
      if (!existing && !user.permissions.canAddAgents) {
        res.status(403).json({ error: 'Sem permissão para adicionar agentes.' });
        return;
      }

      const uploadedPhoto = await uploadDataUrlIfNeeded(admin, 'photos', valid.id, valid.photoUrl);
      const uploadedSignature = await uploadDataUrlIfNeeded(
        admin,
        'signatures',
        valid.id,
        valid.signatureUrl
      );

      const row = {
        id: valid.id,
        card_number: valid.cardNumber,
        agent_code: valid.agentCode || null,
        full_name: valid.fullName,
        operational_role: valid.operationalRole,
        department: valid.department,
        rank_category: valid.rankCategory,
        rank_title: valid.rankTitle,
        patente: valid.patente || null,
        blood_type: valid.bloodType,
        issue_date: valid.issueDate,
        valid_until: valid.validUntil || null,
        bi_number: valid.biNumber || null,
        bi_issue_date: valid.biIssueDate || null,
        status: valid.status,
        photo_url: uploadedPhoto || valid.photoUrl,
        signature_url: uploadedSignature || null,
        post_location: valid.postLocation,
        nfc_tag_id: valid.nfcTagId,
        access_level: valid.accessLevel,
        notes: valid.notes || null,
        mission_history: valid.missionHistory,
        documents: valid.documents,
        created_by: req.authUid || null,
        created_at: valid.createdAt,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await admin
        .from('agents')
        .upsert(row, { onConflict: 'id' })
        .select('*')
        .single();

      if (error || !data) {
        res.status(500).json({ error: 'Erro ao gravar agente no Supabase.' });
        return;
      }

      await admin.from('sync_logs').insert({
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action: existing ? 'UPDATE_AGENT' : 'CREATE_AGENT',
        entity_id: valid.id,
        actor_email: user.email,
        payload: { cardNumber: valid.cardNumber },
      });

      res.json({ agent: mapDbAgent(data) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gravar agente.';
      res.status(500).json({ error: msg });
    }
  });

  // Delete agent
  app.delete('/api/agents/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
    const user = req.authUser!;
    if (!user.permissions.canDeleteAgents) {
      res.status(403).json({ error: 'Sem permissão para eliminar agentes.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    const id = sanitizeShortText(req.params.id, 80);
    if (!id) {
      res.status(400).json({ error: 'ID inválido.' });
      return;
    }

    try {
      const { error } = await admin.from('agents').delete().eq('id', id);
      if (error) {
        res.status(500).json({ error: 'Erro ao eliminar agente no Supabase.' });
        return;
      }

      await admin.from('sync_logs').insert({
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        action: 'DELETE_AGENT',
        entity_id: id,
        actor_email: user.email,
      });

      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'Erro ao eliminar agente.' });
    }
  });

  // List app users (RBAC)
  app.get('/api/users', requireAuth, async (_req, res) => {
    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    try {
      const { data, error } = await admin
        .from('app_users')
        .select('*')
        .order('created_at', { ascending: true });

      if (error) {
        res.status(500).json({ error: 'Erro ao obter utilizadores.' });
        return;
      }

      res.json({ users: (data || []).map((row) => mapDbUser(row)) });
    } catch {
      res.status(500).json({ error: 'Erro ao obter utilizadores.' });
    }
  });

  // Create operator user (SUPER_ADMIN only)
  app.post('/api/users', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Apenas o Super Administrador pode criar utilizadores.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    const name = sanitizeShortText(req.body?.name, 120);
    const email = sanitizeShortText(req.body?.email, 160).toLowerCase();
    const role: UserRole = VALID_ROLES.has(req.body?.role) ? req.body.role : 'USER';
    const password = typeof req.body?.password === 'string' && req.body.password.length >= 6
      ? req.body.password
      : undefined;

    if (!name || !email) {
      res.status(400).json({ error: 'Indique nome e email do utilizador.' });
      return;
    }

    try {
      let authUid: string | null = null;
      if (password) {
        const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: { full_name: name },
        });
        if (!authErr && createdAuth.user) {
          authUid = createdAuth.user.id;
        }
      }

      const row = {
        id: `usr-${Date.now()}`,
        auth_uid: authUid,
        name,
        email,
        role,
        title:
          role === 'SUPER_ADMIN'
            ? 'Administrador Geral'
            : role === 'ADMIN'
            ? 'Gestor de Credenciais'
            : 'Operador de Posto',
        department: 'DIRECAO_GERAL',
        can_add_agents: role !== 'USER',
        can_edit_agents: role !== 'USER',
        can_delete_agents: role === 'SUPER_ADMIN',
      };

      const { data, error } = await admin
        .from('app_users')
        .upsert(row, { onConflict: 'email' })
        .select('*')
        .single();

      if (error || !data) {
        res.status(500).json({ error: 'Erro ao guardar utilizador no Supabase.' });
        return;
      }

      res.status(201).json({ user: mapDbUser(data) });
    } catch {
      res.status(500).json({ error: 'Erro ao criar utilizador.' });
    }
  });

  // Toggle user RBAC permissions (SUPER_ADMIN only)
  app.patch('/api/users/:id/permissions', requireAuth, async (req: AuthenticatedRequest, res) => {
    if (req.authUser?.role !== 'SUPER_ADMIN') {
      res.status(403).json({ error: 'Apenas o Super Administrador pode alterar permissões.' });
      return;
    }

    const { admin } = getSupabaseClients();
    if (!admin) {
      res.status(503).json({ error: 'Serviço indisponível.' });
      return;
    }

    const id = sanitizeShortText(req.params.id, 80);
    const perms = req.body?.permissions;
    if (!id || !perms || typeof perms !== 'object') {
      res.status(400).json({ error: 'Parâmetros inválidos.' });
      return;
    }

    try {
      const { data, error } = await admin
        .from('app_users')
        .update({
          can_add_agents: Boolean(perms.canAddAgents),
          can_edit_agents: Boolean(perms.canEditAgents),
          can_delete_agents: Boolean(perms.canDeleteAgents),
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select('*')
        .single();

      if (error || !data) {
        res.status(500).json({ error: 'Erro ao atualizar permissões.' });
        return;
      }

      res.json({ user: mapDbUser(data) });
    } catch {
      res.status(500).json({ error: 'Erro ao atualizar permissões.' });
    }
  });

  // Public QR verification endpoint (read-only, non-sensitive credential status)
  app.get('/api/public/verify/:id', async (req, res) => {
    const { configured, admin } = getSupabaseClients();
    if (!configured || !admin) {
      res.status(404).json({ found: false });
      return;
    }

    const query = sanitizeShortText(req.params.id, 80);
    if (!query) {
      res.status(400).json({ found: false });
      return;
    }

    try {
      const cols =
        'id, card_number, agent_code, full_name, operational_role, department, rank_category, rank_title, patente, blood_type, issue_date, valid_until, bi_number, bi_issue_date, status, photo_url, signature_url, post_location, nfc_tag_id, access_level, created_at, updated_at';

      let { data } = await admin
        .from('agents')
        .select(cols)
        .eq('id', query)
        .maybeSingle();

      if (!data) {
        const byCard = await admin
          .from('agents')
          .select(cols)
          .ilike('card_number', query)
          .maybeSingle();
        data = byCard.data;
      }

      if (!data) {
        res.status(404).json({ found: false });
        return;
      }

      res.json({ found: true, agent: mapDbAgent(data) });
    } catch {
      res.status(500).json({ found: false });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '30d',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BAF server listening on http://0.0.0.0:${PORT}`);
  });
}

void createApp();
