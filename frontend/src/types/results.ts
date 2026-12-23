export type IndicatorDirection = 'higher' | 'lower' | 'qualitative';

export interface User {
  id: number;
  name: string;
  username: string;
  role: 'Colaborador' | 'Supervisor' | 'Gerente' | 'Diretoria' | string;
  department: string;
  permissions: string[];
  active: boolean;
  photo: string;
  createdAt?: string;
}

export interface Department {
  id: number;
  name: string;
  isDefault: boolean;
  hasStages: boolean;
  stages: string[];
}

export interface ActionPlan {
  id: number;
  indicatorId: number;
  title: string;
  description: string;
  owner: string;
  dueDate: string;
  status: 'Pendente' | 'Em andamento' | 'Concluído' | string;
  evidence: string;
  createdBy?: string;
  updatedAt?: string;
}

export interface Indicator {
  id: number;
  department: string;
  stage: string | null;
  name: string;
  unit: string;
  target: number | null;
  targetLabel: string;
  direction: IndicatorDirection;
  description: string;
  actual: number | string | null;
  origin: string;
  historyByYear: Record<string, (number | null)[]>;
  actionPlans: ActionPlan[];
  updatedAt?: string;
}

export interface OficinaAging {
  total: number;
  upTo30: number;
  from30To40: number;
  over40: number;
  notes: string;
  updatedAt?: string;
}

export interface OperationalDoc {
  id: number;
  department: string;
  title: string;
  description: string;
  version: string;
  url: string;
  date: string;
  createdBy?: string;
}

export interface AcademyLesson {
  id: number;
  department: string;
  type: string;
  title: string;
  description: string;
  url: string;
  createdBy?: string;
}

export interface ManualAdjustment {
  id: number;
  name: string;
  value: string;
  department: string;
  reason: string;
  createdBy?: string;
  updatedAt?: string;
}

export interface AuditLog {
  id: number;
  userName: string;
  action: string;
  entity: string;
  details: string;
  createdAt: string;
}

export interface IlevaSummary {
  syncedAt: string;
  period: { from: string; to: string };
  regionais: number;
  equipes: number;
  consultores: number;
  associados: number;
  veiculos: number;
  eventos: number;
  leadsPeriodoTotal: number;
  leadsPendentes: number;
  leadsAtivados: number;
  leadsArquivados: number;
  pctArquivados: number;
  taxaConversao: number;
}

export interface IntegrationStatus {
  mode: 'mock' | 'hybrid' | 'production';
  lastSync: string;
  ileva: {
    status: string;
    username?: string;
    baseUrl: string;
    lastSync?: string | null;
    summary?: IlevaSummary | null;
    regions?: { cod: number; nome: string; status: string }[];
    resources: { name: string; endpoint: string; status: string; records: number }[];
  };
  ezchat: {
    status: string;
    baseUrl: string;
    ticketsSynced: number;
  };
}

export interface BootstrapPayload {
  ok: boolean;
  mode: 'mock' | 'hybrid' | 'production';
  user: User;
  departments: Department[];
  indicators: Indicator[];
  oficinaAging: OficinaAging;
  operationalDocs: OperationalDoc[];
  academyLessons: AcademyLesson[];
  manualAdjustments: ManualAdjustment[];
  integrations: IntegrationStatus;
  auditLogs: AuditLog[];
  users: User[];
  syncSummary?: { addedTickets: number; syncedAt: string };
  ilevaSyncResult?: { summary: IlevaSummary; updatedIndicators: { name: string; value: number }[] };
}

export interface ServicePulseFilters {
  start: string;
  end: string;
  team: string;
  agent: string;
  queue: string;
  status: string;
  channel: string;
  rating: string;
  subject: string;
  segment: string;
}

export interface ServicePulseResponse {
  ok: boolean;
  mode: string;
  kpis: {
    total: number;
    avgDurationSec: number;
    avgFirstResponseSec: number;
    csat: number;
    fcrRate: number;
    abandonRate: number;
  };
  dailyVolume: { date: string; label: string; received: number; completed: number }[];
  statusDistribution: { name: string; count: number; pct: number }[];
  byTeam: { name: string; count: number }[];
  byChannel: { name: string; count: number; pct: number }[];
  options: {
    teams: string[];
    agents: string[];
    queues: string[];
    statuses: string[];
    channels: string[];
    ratings: string[];
    subjects: string[];
    segments: string[];
  };
}

export interface IndividualRankRow {
  name: string;
  department: string;
  records: number;
  date: string;
  queue: number | null;
  surveys: number;
  satisfaction: number | null;
  talk: number | null;
}

export interface RankingIndividualResponse {
  ok: boolean;
  mode: string;
  peopleCount: number;
  recordsCount: number;
  rankings: {
    queue: IndividualRankRow[];
    surveys: IndividualRankRow[];
    satisfaction: IndividualRankRow[];
    talk: IndividualRankRow[];
  };
}
