-- ============================================================================
-- Brigada de Acção Fiscal (BAF) — Esquema PostgreSQL + Storage para Supabase
-- Execute este script no SQL Editor do seu projeto Supabase
-- ============================================================================

-- 1. Tabela de Utilizadores e Permissões (RBAC) ligada ao Supabase Auth
CREATE TABLE IF NOT EXISTS public.app_users (
  id TEXT PRIMARY KEY,
  auth_uid UUID UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('SUPER_ADMIN', 'ADMIN', 'USER')),
  title TEXT NOT NULL DEFAULT 'Operador de Posto',
  department TEXT NOT NULL DEFAULT 'DIRECAO_GERAL' CHECK (department IN ('DIRECAO_GERAL', 'FISCALIZACAO', 'FRONTEIRAS')),
  avatar_url TEXT,
  can_add_agents BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit_agents BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete_agents BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Tabela Principal de Agentes e Credenciais BAF
CREATE TABLE IF NOT EXISTS public.agents (
  id TEXT PRIMARY KEY,
  card_number TEXT NOT NULL UNIQUE,
  agent_code TEXT,
  full_name TEXT NOT NULL,
  operational_role TEXT NOT NULL,
  department TEXT NOT NULL CHECK (department IN ('DIRECAO_GERAL', 'FISCALIZACAO', 'FRONTEIRAS')),
  rank_category TEXT NOT NULL,
  rank_title TEXT NOT NULL,
  patente TEXT,
  blood_type TEXT NOT NULL CHECK (blood_type IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  issue_date TEXT NOT NULL,
  valid_until TEXT,
  bi_number TEXT,
  bi_issue_date TEXT,
  status TEXT NOT NULL CHECK (status IN ('ATIVO', 'RESERVA', 'FALECIDO')),
  photo_url TEXT NOT NULL,
  signature_url TEXT,
  post_location TEXT NOT NULL,
  nfc_tag_id TEXT NOT NULL,
  access_level TEXT NOT NULL,
  notes TEXT,
  mission_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabela de Registo de Auditoria / Sincronização
CREATE TABLE IF NOT EXISTS public.sync_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  actor_email TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agents_department ON public.agents(department);
CREATE INDEX IF NOT EXISTS idx_agents_status ON public.agents(status);
CREATE INDEX IF NOT EXISTS idx_agents_card_number ON public.agents(card_number);
CREATE INDEX IF NOT EXISTS idx_app_users_email ON public.app_users(email);

-- 4. Row Level Security (RLS)
ALTER TABLE public.app_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

-- Políticas de leitura/escrita restritas a utilizadores autenticados
DROP POLICY IF EXISTS "app_users_authenticated_read" ON public.app_users;
CREATE POLICY "app_users_authenticated_read"
  ON public.app_users FOR SELECT
  TO authenticated
  USING (auth.uid() = auth_uid);

DROP POLICY IF EXISTS "agents_authenticated_read" ON public.agents;
CREATE POLICY "agents_authenticated_read"
  ON public.agents FOR SELECT
  TO authenticated
  USING (TRUE);

-- 5. Bucket de Armazenamento para Fotos e Assinaturas (Supabase Storage)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'baf-media',
  'baf-media',
  TRUE,
  5242880,
  ARRAY['image/png', 'image/jpeg', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "baf_media_public_read" ON storage.objects;
CREATE POLICY "baf_media_public_read"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'baf-media');
