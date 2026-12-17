export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'USER';

export interface UserPermissions {
  canAddAgents: boolean;
  canEditAgents: boolean;
  canDeleteAgents: boolean;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  password?: string;
  role: UserRole;
  title: string;
  department: DepartmentId;
  permissions: UserPermissions;
  avatarUrl?: string;
  lastLoginAt?: string;
}

export type DepartmentId = 'DIRECAO_GERAL' | 'FISCALIZACAO' | 'FRONTEIRAS';

export type RankCategory = 'Quadros Superiores' | 'Verificadores e Fiscais' | 'Agentes Operacionais';

export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type AgentStatus = 'ATIVO' | 'RESERVA' | 'FALECIDO';

export interface MissionHistoryItem {
  id: string;
  post: string;
  role: string;
  startDate: string;
  endDate?: string;
  status: 'CONCLUIDA' | 'EM_CURSO';
}

export interface AgentDocument {
  id: string;
  title: string;
  type: string;
  date: string;
  code: string;
}

export interface Agent {
  id: string;
  cardNumber: string; // e.g. BAF-2026-0001
  agentCode?: string; // e.g. F04629
  fullName: string;
  operationalRole: string; // Função Operacional
  department: DepartmentId;
  rankCategory: RankCategory;
  rankTitle: string; // Função no Cartão (ex.: Chefe de Divisão Aduaneira)
  patente?: string; // Categoria Militar no Cartão (ex.: Major-General, Coronel, 1º Sargento)
  bloodType: BloodType;
  issueDate: string; // YYYY-MM-DD
  validUntil?: string; // YYYY-MM-DD (default +4 years)
  biNumber?: string; // BI Nº / ID NO.
  biIssueDate?: string; // Emissão do BI
  status: AgentStatus;
  photoUrl: string;
  signatureUrl?: string;
  postLocation: string; // Posto Aduaneiro (Porto de Bissau, Aeroporto, São Domingos, etc.)
  nfcTagId: string;
  accessLevel: string;
  notes?: string;
  reserveDate?: string; // YYYY-MM-DD (Data de passagem à reserva)
  deceasedDate?: string; // YYYY-MM-DD (Data de falecimento)
  condolenceNote?: string; // Nota de pêsames (Pasta de Honra)
  createdAt: string;
  updatedAt: string;
  missionHistory: MissionHistoryItem[];
  documents: AgentDocument[];
}

export type SyncActionType = 'CREATE_AGENT' | 'UPDATE_AGENT' | 'DELETE_AGENT' | 'UPDATE_USER';

export interface SyncQueueItem {
  id: string;
  action: SyncActionType;
  entityId: string;
  payload?: unknown;
  createdAt: string;
  synced: boolean;
}

export type AppView =
  | 'dashboard'
  | 'agents'
  | 'dept_direcao_geral'
  | 'dept_fiscalizacao'
  | 'dept_fronteiras'
  | 'print_cards'
  | 'reserve'
  | 'honor_archive'
  | 'terminal'
  | 'bio_scan'
  | 'settings'
  | 'agent_detail'
  | 'agent_form';

export const DEPARTMENT_LABELS: Record<DepartmentId, string> = {
  DIRECAO_GERAL: 'Comando Geral BAF',
  FISCALIZACAO: 'Fiscalização BAF',
  FRONTEIRAS: 'Controlo de Fronteiras',
};

export const DEPARTMENT_SHORT_LABELS: Record<DepartmentId, string> = {
  DIRECAO_GERAL: 'Comando BAF',
  FISCALIZACAO: 'Fiscalização',
  FRONTEIRAS: 'Fronteiras',
};

export const DEPARTMENT_DIVISIONS: Record<DepartmentId, string> = {
  DIRECAO_GERAL: 'COMANDO GERAL DA BRIGADA DE ACÇÃO FISCAL (BAF)',
  FISCALIZACAO: 'DIVISÃO DE FISCALIZAÇÃO DA BRIGADA DE ACÇÃO FISCAL',
  FRONTEIRAS: 'DIVISÃO DE CONTROLO DE FRONTEIRAS E PORTOS',
};

export const RANK_TITLES_BY_CATEGORY: Record<RankCategory, string[]> = {
  'Quadros Superiores': [
    'Inspetor-Geral Aduaneiro',
    'Subinspetor-Geral',
    'Diretor de Serviços',
    'Chefe de Divisão Aduaneira',
    'Técnico Superior Aduaneiro',
  ],
  'Verificadores e Fiscais': [
    'Verificador Principal',
    'Reverificador Aduaneiro',
    'Chefe de Brigada Fiscal',
    'Verificador Aduaneiro',
    'Despachante Oficial',
  ],
  'Agentes Operacionais': [
    'Agente Aduaneiro de 1.ª Classe',
    'Agente Aduaneiro de 2.ª Classe',
    'Guarda Fiscal Principal',
    'Guarda Fiscal Aduaneiro',
  ],
};

export const PATENTE_OPTIONS: string[] = [
  'Major-General',
  'Brigadeiro-General',
  'Coronel',
  'Tenente-Coronel',
  'Major',
  'Capitão',
  'Tenente',
  'Alferes',
  'Sargento-Mor',
  'Sargento-Chefe',
  'Sargento-Ajudante',
  '1º Sargento',
];

export const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
