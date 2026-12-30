import { APP_IDENTITY, INTELLECTUAL_LIBRARY, MEMORY_TYPE_LABELS, TDAH_MODE_META } from './domain';
import { buildMentorSystemInstruction } from './promptCore';
import type { DailyPlan, Dimension, Habit, MemoryEntry, ReviewEntry, UserProfile } from './types';

export interface PortableExportBundle {
  exportedAt: string;
  system: string;
  profile: UserProfile | null;
  todayPlan: DailyPlan | null;
  habits: Habit[];
  dimensions: Dimension[];
  memories: MemoryEntry[];
  reviews: ReviewEntry[];
}

export function buildPortableMarkdown(bundle: PortableExportBundle): string {
  const modeLabel = bundle.profile ? TDAH_MODE_META[bundle.profile.tdahMode].label : 'Normal';
  const lines: string[] = [
    `# ${APP_IDENTITY.name} — Contexto Pessoal Portátil`,
    '',
    `Exportado em: ${new Date(bundle.exportedAt).toLocaleString('pt-BR')}`,
    `Identidade em construção: **${APP_IDENTITY.archetypeTitle}**`,
    `Assinatura: "${APP_IDENTITY.signature}"`,
    `Modo TDAH atual: ${modeLabel}`,
    '',
    '## Instrução Rápida para Qualquer IA',
    'Use este documento como contexto vivo do usuário. Respeite os fatos informados, diferencie hipóteses de fatos, adapte respostas ao TDAH (uma prioridade principal, passos curtos, sem culpa), seja direto e confronte desculpas quando necessário.',
    '',
  ];

  if (bundle.profile?.diagnosisReport) {
    const r = bundle.profile.diagnosisReport;
    lines.push(
      '## Diagnóstico Inicial',
      `- Identidade atual: ${r.identidadeAtual}`,
      `- Principais forças: ${r.principaisForcas.join('; ')}`,
      `- Pontos cegos: ${r.pontosCegos.join('; ')}`,
      `- Padrões para mudar: ${r.padroesParaMudar.join('; ')}`,
      `- O que está fazendo errado: ${r.oqueEstaFazendoErrado.join('; ')}`,
      `- O que precisa abandonar: ${r.oquePrecisaAbandonar.join('; ')}`,
      `- Prioridades 90 dias: ${r.prioridades90Dias.join('; ')}`,
      `- Plano estratégico 2027: ${r.planoEstrategico2027}`,
      `- Fatos informados: ${r.fatosInformados.join('; ')}`,
      `- Hipóteses: ${r.hipoteses.join('; ')}`,
      `- Informações desconhecidas: ${r.informacoesDesconhecidas.join('; ')}`,
      ''
    );
  }

  lines.push('## As Dez Dimensões da Vida');
  for (const d of bundle.dimensions) {
    lines.push(`### ${d.code}. ${d.title} (${d.score}/10)`);
    if (d.vision2027) lines.push(`- Visão 2027: ${d.vision2027}`);
    if (d.objectives.length > 0) {
      lines.push(
        `- Objetivos: ${d.objectives.map((o) => `[${o.done ? 'x' : ' '}] ${o.text}`).join(' | ')}`
      );
    }
    if (d.lastReviewNote) lines.push(`- Última revisão: ${d.lastReviewNote}`);
  }
  lines.push('');

  if (bundle.habits.length > 0) {
    lines.push('## Hábitos Essenciais');
    for (const h of bundle.habits) {
      lines.push(`- ${h.title} (sequência: ${h.streak} dias${h.cue ? ` · gatilho: ${h.cue}` : ''})`);
    }
    lines.push('');
  }

  if (bundle.memories.length > 0) {
    lines.push('## Memória Persistente');
    for (const m of bundle.memories) {
      lines.push(`- **[${MEMORY_TYPE_LABELS[m.type]} · ${m.category}] ${m.title}**: ${m.content}`);
    }
    lines.push('');
  }

  if (bundle.reviews.length > 0) {
    lines.push('## Revisões Recentes');
    for (const rv of bundle.reviews.slice(0, 8)) {
      lines.push(`### ${rv.type === 'mensal' ? 'Revisão Mensal' : 'Revisão Semanal'} (${rv.period})`);
      if (rv.results) lines.push(`- Resultados: ${rv.results}`);
      if (rv.difficulties) lines.push(`- Dificuldades: ${rv.difficulties}`);
      if (rv.decisions) lines.push(`- Decisões: ${rv.decisions}`);
      if (rv.learnings) lines.push(`- Aprendizados: ${rv.learnings}`);
      if (rv.nextPriorities) lines.push(`- Próximas prioridades: ${rv.nextPriorities}`);
      if (rv.aiSynthesis) lines.push(`- Síntese estratégica: ${rv.aiSynthesis}`);
    }
    lines.push('');
  }

  lines.push('## Biblioteca Intelectual de Referência');
  for (const b of INTELLECTUAL_LIBRARY) {
    lines.push(`- ${b.title} (${b.author}): ${b.principle}`);
  }

  return lines.join('\n');
}

export function buildFullMasterPromptWithMemory(bundle: PortableExportBundle): string {
  return buildMentorSystemInstruction({
    tdahMode: bundle.profile?.tdahMode || 'normal',
    confrontationLevel: bundle.profile?.confrontationLevel || 'equilibrado',
    diagnosisCompleted: Boolean(bundle.profile?.diagnosisCompleted),
    diagnosisReport: bundle.profile?.diagnosisReport || null,
    todayPlan: bundle.todayPlan || null,
    habits: bundle.habits,
    dimensions: bundle.dimensions,
    memories: bundle.memories,
    recentReviews: bundle.reviews,
    sessionType: 'mentor',
  });
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
