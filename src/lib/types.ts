export type TdahMode = 'normal' | 'dificil' | 'recuperacao';
export type MentorMode = 'conselheiro' | 'executor' | 'confronto' | 'reflexao';
export type ConfrontationLevel = 'equilibrado' | 'intenso' | 'reflexivo';
export type ThemePreference = 'dark' | 'light';

export type MemoryType = 'fato' | 'hipotese' | 'meta' | 'acontecimento';
export type MemoryCategory =
  | 'perfil'
  | 'objetivo'
  | 'principio'
  | 'projeto'
  | 'decisao'
  | 'aprendizado'
  | 'padrao'
  | 'diagnostico';

export interface SubStep {
  id: string;
  text: string;
  done: boolean;
}

export interface ActionItem {
  id: string;
  title: string;
  dimensionId?: string;
  done: boolean;
  steps: SubStep[];
}

export interface DiagnosisReport {
  generatedAt: string;
  identidadeAtual: string;
  principaisForcas: string[];
  pontosCegos: string[];
  padroesParaMudar: string[];
  oqueEstaFazendoErrado: string[];
  oquePrecisaAbandonar: string[];
  prioridades90Dias: string[];
  planoEstrategico2027: string;
  fatosInformados: string[];
  hipoteses: string[];
  informacoesDesconhecidas: string[];
}

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  theme: ThemePreference;
  tdahMode: TdahMode;
  confrontationLevel: ConfrontationLevel;
  diagnosisCompleted: boolean;
  diagnosisStep: number;
  diagnosisReport: DiagnosisReport | null;
  activeVision: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyPlan {
  id: string; // YYYY-MM-DD
  ownerId: string;
  date: string;
  mode: TdahMode;
  morningState: string;
  energyLevel: number; // 1-5
  priority: ActionItem | null;
  commitments: ActionItem[]; // max 3
  eveningDone: string;
  eveningPending: string;
  eveningLearned: string;
  eveningAdjustment: string;
  nextRecommendedAction: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Habit {
  id: string;
  ownerId: string;
  title: string;
  dimensionId: string;
  cue: string;
  active: boolean;
  streak: number;
  completedDates: string[]; // capped recent 60 YYYY-MM-DD dates
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DimensionObjective {
  id: string;
  text: string;
  done: boolean;
}

export interface DimensionHistoryItem {
  id: string;
  date: string;
  note: string;
  score?: number;
}

export interface Dimension {
  id: string; // "01" .. "10"
  ownerId: string;
  code: string;
  title: string;
  score: number; // 0-10
  metricLabel: string;
  vision2027: string;
  objectives: DimensionObjective[];
  actions: string[];
  history: DimensionHistoryItem[];
  lastReviewNote: string;
  lastReviewDate: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemoryEntry {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  type: MemoryType;
  category: MemoryCategory;
  dimensionId: string;
  source: 'usuario' | 'mentor' | 'diagnostico';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MentorMessage {
  id: string;
  ownerId: string;
  session: 'mentor' | 'diagnostico';
  role: 'user' | 'model';
  content: string;
  mode: MentorMode;
  savedMemoryId?: string;
  createdAt?: unknown;
}

export interface ReviewEntry {
  id: string;
  ownerId: string;
  type: 'semanal' | 'mensal';
  period: string; // YYYY-Www or YYYY-MM
  results: string;
  habitsNote: string;
  disciplineNote: string;
  difficulties: string;
  decisions: string;
  learnings: string;
  nextPriorities: string;
  patternsDetected: string;
  aiSynthesis: string;
  dimensionSnapshot: Record<string, number>;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AppView =
  | 'hoje'
  | 'rotina'
  | 'mentor'
  | 'dimensoes'
  | 'revisoes'
  | 'memoria';
