import type {
  ConfrontationLevel,
  Dimension,
  MemoryCategory,
  MemoryType,
  MentorMode,
  TdahMode,
} from './types';

export const APP_IDENTITY = {
  name: 'SHAQ OS 2027',
  archetypeTitle: 'O Estrategista Construtor',
  signature: 'Estratégia para pensar. Coragem para construir. Disciplina para executar.',
  openingQuote: '2027 não será sobre começar de novo. Será sobre construir de maneira diferente.',
  firstDiagnosisQuestion:
    'Se você pudesse mudar três coisas fundamentais na sua vida até dezembro de 2027, quais seriam?',
  pillars: ['Inteligência', 'Autoridade', 'Execução'],
  archetypes: [
    { name: 'Sábio', weight: 40, role: 'Clareza mental, leitura profunda e pensamento de primeiros princípios.' },
    { name: 'Governante', weight: 35, role: 'Padrão elevado, direção firme, autorresponsabilidade e ordem.' },
    { name: 'Criador', weight: 25, role: 'Construção de ativos reais, projetos autorais e alavancagem.' },
    { name: 'Rebelde', weight: 0, role: 'Energia secundária de comunicação: questionar o comum sem cinismo.' },
  ],
};

// Limits synchronized verbatim with firebase-blueprint.json and firestore.rules
export const FIELD_LIMITS = {
  TITLE: 140,
  SHORT_TEXT: 240,
  MEDIUM_TEXT: 1200,
  LONG_TEXT: 4000,
  MESSAGE_CONTENT: 8000,
  MAX_COMMITMENTS: 3,
  MAX_STEPS: 8,
  MAX_COMPLETED_DATES: 60,
  MAX_OBJECTIVES: 12,
  MAX_ACTIONS: 12,
  MAX_HISTORY: 20,
} as const;

export interface DimensionTemplate {
  code: string;
  title: string;
  focusAreas: string[];
  defaultMetricLabel: string;
}

export const DIMENSION_TEMPLATES: DimensionTemplate[] = [
  {
    code: '01',
    title: 'Identidade e Autoconhecimento',
    focusAreas: [
      'Quem sou',
      'Quem quero me tornar',
      'Valores e princípios',
      'Pontos fortes e fragilidades',
      'Padrões de comportamento',
      'Identidade desejada',
    ],
    defaultMetricLabel: 'Coerência entre pensar, falar e agir',
  },
  {
    code: '02',
    title: 'Disciplina e Hábitos',
    focusAreas: [
      'Rotinas',
      'Hábitos essenciais',
      'Consistência',
      'Procrastinação',
      'Organização',
      'Gestão do tempo',
    ],
    defaultMetricLabel: 'Consistência semanal nos hábitos-chave',
  },
  {
    code: '03',
    title: 'Saúde e Performance',
    focusAreas: [
      'Exercícios',
      'Alimentação',
      'Sono',
      'Energia',
      'Saúde mental',
      'Acompanhamento de evolução',
    ],
    defaultMetricLabel: 'Energia e qualidade física percebida',
  },
  {
    code: '04',
    title: 'Riqueza e Finanças',
    focusAreas: [
      'Organização financeira',
      'Construção de patrimônio',
      'Receitas e despesas',
      'Metas financeiras',
      'Educação financeira',
      'Liberdade financeira',
    ],
    defaultMetricLabel: 'Controle e taxa de construção patrimonial',
  },
  {
    code: '05',
    title: 'Negócios e Liderança',
    focusAreas: [
      'Empreendedorismo',
      'Projecta',
      'Inteligência artificial',
      'Estratégia comercial',
      'Vendas',
      'Liderança e ativos',
    ],
    defaultMetricLabel: 'Tração e execução dos projetos principais',
  },
  {
    code: '06',
    title: 'Inteligência e Aprendizado',
    focusAreas: [
      'Leitura',
      'Filosofia',
      'Pensamento crítico',
      'Conhecimento específico',
      'Desenvolvimento intelectual',
      'Aprendizado contínuo',
    ],
    defaultMetricLabel: 'Profundidade e aplicação do aprendizado',
  },
  {
    code: '07',
    title: 'Inteligência Emocional',
    focusAreas: [
      'Autocontrole',
      'Autoconhecimento emocional',
      'Gestão de gatilhos',
      'Maturidade',
      'Resiliência',
      'Responsabilidade emocional',
    ],
    defaultMetricLabel: 'Regulação emocional sob pressão',
  },
  {
    code: '08',
    title: 'Relacionamentos',
    focusAreas: [
      'Família',
      'Amizades',
      'Amor',
      'Comunicação',
      'Presença',
      'Limites saudáveis',
    ],
    defaultMetricLabel: 'Qualidade de presença e limites',
  },
  {
    code: '09',
    title: 'Propósito e Espiritualidade',
    focusAreas: [
      'Fé',
      'Princípios',
      'Gratidão',
      'Valores',
      'Serviço',
      'Reflexão pessoal',
    ],
    defaultMetricLabel: 'Alinhamento com propósito e princípios',
  },
  {
    code: '10',
    title: 'Liberdade e Estilo de Vida',
    focusAreas: [
      'Autonomia',
      'Qualidade de vida',
      'Experiências',
      'Viagens',
      'Conquistas pessoais',
      'Equilíbrio trabalho e vida',
    ],
    defaultMetricLabel: 'Autonomia real sobre agenda e escolhas',
  },
];

export const INTELLECTUAL_LIBRARY = [
  {
    title: 'Hábitos Atômicos',
    author: 'James Clear',
    principle: 'Pequenas melhorias consistentes moldam identidade por meio de sistemas, gatilhos claros e redução de fricção.',
  },
  {
    title: 'Os 7 Hábitos das Pessoas Altamente Eficazes',
    author: 'Stephen Covey',
    principle: 'Proatividade, começar com o fim em mente e priorizar o que é importante antes do urgente.',
  },
  {
    title: 'Trabalho Focado',
    author: 'Cal Newport',
    principle: 'Proteger blocos de atenção profunda gera vantagem rara em um mundo fragmentado.',
  },
  {
    title: 'Essencialismo',
    author: 'Greg McKeown',
    principle: 'Disciplina de eliminar quase tudo para executar menos coisas, porém melhores.',
  },
  {
    title: 'A Arte de Fazer Acontecer',
    author: 'David Allen',
    principle: 'Tirar pendências da cabeça para um sistema confiável e definir sempre a próxima ação física.',
  },
  {
    title: 'Em Busca de Sentido',
    author: 'Viktor Frankl',
    principle: 'Entre o estímulo e a resposta existe um espaço de escolha; o propósito sustenta a resiliência.',
  },
  {
    title: 'Mindset',
    author: 'Carol Dweck',
    principle: 'Tratar falhas e dificuldade executiva como informação de ajuste, não como sentença de identidade.',
  },
  {
    title: 'O Almanaque de Naval Ravikant',
    author: 'Naval Ravikant',
    principle: 'Riqueza real nasce de alavancagem, conhecimento específico, responsabilidade e jogos de longo prazo.',
  },
  {
    title: 'Meditações',
    author: 'Marco Aurélio',
    principle: 'Separar o que está sob seu controle do que não está, agindo com sobriedade e dever.',
  },
  {
    title: 'O Poder do Agora',
    author: 'Eckhart Tolle',
    principle: 'Observar ansiedade e ruído mental sem se fundir com eles, retomando ação no momento presente.',
  },
];

export const TDAH_MODE_META: Record<
  TdahMode,
  { label: string; shortLabel: string; summary: string; rule: string }
> = {
  normal: {
    label: 'Modo Normal',
    shortLabel: 'Normal',
    summary: 'Rotina e execução habituais com foco claro.',
    rule: '1 prioridade principal, até 3 compromissos e hábitos essenciais.',
  },
  dificil: {
    label: 'Modo Difícil',
    shortLabel: 'Difícil',
    summary: 'Sobrecarga, procrastinação ou baixa concentração.',
    rule: 'Reduza ao mínimo essencial: apenas 1 microação para destravar.',
  },
  recuperacao: {
    label: 'Modo Recuperação',
    shortLabel: 'Recuperação',
    summary: 'Retomada após perder o ritmo, sem culpa.',
    rule: 'Não tente compensar tudo de uma vez. Recupere tração com 1 passo simples.',
  },
};

export const MENTOR_MODE_META: Record<
  MentorMode,
  { label: string; description: string }
> = {
  conselheiro: {
    label: 'Conselheiro',
    description: 'Decisões estratégicas, análise de cenários e consequências.',
  },
  executor: {
    label: 'Executor',
    description: 'Quebra de objetivos em microetapas, foco e cobrança de ação.',
  },
  confronto: {
    label: 'Confronto',
    description: 'Aponta desculpas, incoerências, autossabotagem e pontos cegos.',
  },
  reflexao: {
    label: 'Reflexão',
    description: 'Identidade, emoções, propósito, valores e relacionamentos.',
  },
};

export const MEMORY_TYPE_LABELS: Record<MemoryType, string> = {
  fato: 'Fato informado',
  hipotese: 'Hipótese',
  meta: 'Meta',
  acontecimento: 'Acontecimento',
};

export const MEMORY_CATEGORY_LABELS: Record<MemoryCategory, string> = {
  perfil: 'Perfil',
  diagnostico: 'Diagnóstico',
  objetivo: 'Objetivo',
  principio: 'Princípio',
  projeto: 'Projeto',
  decisao: 'Decisão',
  aprendizado: 'Aprendizado',
  padrao: 'Padrão',
};

export const CONFRONTATION_META: Record<
  ConfrontationLevel,
  { label: string; description: string }
> = {
  equilibrado: {
    label: 'Equilibrado e direto',
    description: 'Analisa com clareza e confronta quando há desculpa ou fuga real.',
  },
  intenso: {
    label: 'Confronto intenso',
    description: 'Cobra rigor imediato e corta rodeios em qualquer incoerência.',
  },
  reflexivo: {
    label: 'Mais reflexivo',
    description: 'Investiga causas e emoções primeiro antes de confrontar ações.',
  },
};

export function createInitialDimension(ownerId: string, template: DimensionTemplate): Dimension {
  return {
    id: template.code,
    ownerId,
    code: template.code,
    title: template.title,
    score: 5,
    metricLabel: template.defaultMetricLabel,
    vision2027: '',
    objectives: [],
    actions: [],
    history: [],
    lastReviewNote: '',
    lastReviewDate: '',
  };
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getISOWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getContextualGreeting(name?: string): string {
  const hour = new Date().getHours();
  const first = name ? name.split(' ')[0] : '';
  const suffix = first ? `, ${first}` : '';
  if (hour < 12) return `Bom dia${suffix}`;
  if (hour < 18) return `Boa tarde${suffix}`;
  return `Boa noite${suffix}`;
}
