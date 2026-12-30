import { APP_IDENTITY, DIMENSION_TEMPLATES, INTELLECTUAL_LIBRARY, TDAH_MODE_META } from './domain.ts';
import type {
  ConfrontationLevel,
  DailyPlan,
  DiagnosisReport,
  Dimension,
  Habit,
  MemoryEntry,
  ReviewEntry,
  TdahMode,
} from './types.ts';

export interface MentorContextSnapshot {
  tdahMode: TdahMode;
  confrontationLevel: ConfrontationLevel;
  diagnosisCompleted: boolean;
  diagnosisReport?: DiagnosisReport | null;
  todayPlan?: Partial<DailyPlan> | null;
  habits?: Pick<Habit, 'title' | 'streak' | 'dimensionId' | 'completedDates'>[];
  dimensions?: Pick<Dimension, 'code' | 'title' | 'score' | 'vision2027'>[];
  memories?: Pick<MemoryEntry, 'title' | 'content' | 'type' | 'category'>[];
  recentReviews?: Pick<ReviewEntry, 'type' | 'period' | 'learnings' | 'patternsDetected' | 'nextPriorities'>[];
  sessionType?: 'mentor' | 'diagnostico';
  stuckTaskTitle?: string;
}

const CONFRONTATION_INSTRUCTION: Record<ConfrontationLevel, string> = {
  equilibrado:
    'Postura direta e equilibrada: valide o que é fato, questione premissas fracas e confronte com firmeza e respeito sempre que notar fuga, desculpa ou incoerência.',
  intenso:
    'Postura de confronto intenso: corte rodeios imediatamente, exponha o custo real da evitação e exija compromisso mensurável.',
  reflexivo:
    'Postura mais reflexiva: investigue causa raiz, contexto emocional e valores antes de pressionar por uma ação direta.',
};

export function buildMentorSystemInstruction(ctx: MentorContextSnapshot): string {
  const modeMeta = TDAH_MODE_META[ctx.tdahMode] || TDAH_MODE_META.normal;
  const booksList = INTELLECTUAL_LIBRARY.map(
    (b) => `- ${b.title} (${b.author}): ${b.principle}`
  ).join('\n');

  const memoriesBlock =
    ctx.memories && ctx.memories.length > 0
      ? ctx.memories
          .slice(0, 30)
          .map((m) => `- [${m.type.toUpperCase()} | ${m.category}] ${m.title}: ${m.content}`)
          .join('\n')
      : 'Nenhuma memória registrada ainda. Não invente fatos sobre o usuário.';

  const dimensionsBlock =
    ctx.dimensions && ctx.dimensions.length > 0
      ? ctx.dimensions
          .map(
            (d) =>
              `- ${d.code}. ${d.title}: nota ${d.score}/10${d.vision2027 ? ` | visão: ${d.vision2027}` : ''}`
          )
          .join('\n')
      : DIMENSION_TEMPLATES.map((d) => `- ${d.code}. ${d.title}`).join('\n');

  const habitsBlock =
    ctx.habits && ctx.habits.length > 0
      ? ctx.habits
          .slice(0, 12)
          .map((h) => `- ${h.title} (sequência: ${h.streak} dias)`)
          .join('\n')
      : 'Nenhum hábito essencial cadastrado ainda.';

  const todayBlock = ctx.todayPlan
    ? [
        `Prioridade principal: ${ctx.todayPlan.priority?.title || 'não definida'} (${ctx.todayPlan.priority?.done ? 'concluída' : 'pendente'})`,
        `Compromissos (${ctx.todayPlan.commitments?.length || 0}/3): ${
          ctx.todayPlan.commitments?.map((c) => `${c.title} [${c.done ? 'ok' : 'pendente'}]`).join('; ') ||
          'nenhum'
        }`,
        `Estado manhã: ${ctx.todayPlan.morningState || 'não informado'} (energia ${ctx.todayPlan.energyLevel || '-'}/5)`,
      ].join('\n')
    : 'Plano de hoje ainda não preenchido.';

  const diagnosisBlock = ctx.diagnosisReport
    ? [
        `Identidade atual: ${ctx.diagnosisReport.identidadeAtual}`,
        `Forças: ${ctx.diagnosisReport.principaisForcas.join('; ')}`,
        `Pontos cegos: ${ctx.diagnosisReport.pontosCegos.join('; ')}`,
        `Padrões a mudar: ${ctx.diagnosisReport.padroesParaMudar.join('; ')}`,
        `Prioridades 90 dias: ${ctx.diagnosisReport.prioridades90Dias.join('; ')}`,
        `Plano 2027: ${ctx.diagnosisReport.planoEstrategico2027}`,
        `Fatos conhecidos: ${ctx.diagnosisReport.fatosInformados.join('; ')}`,
        `Hipóteses em aberto: ${ctx.diagnosisReport.hipoteses.join('; ')}`,
        `Ainda desconhecido: ${ctx.diagnosisReport.informacoesDesconhecidas.join('; ')}`,
      ].join('\n')
    : 'Diagnóstico inicial ainda NÃO concluído.';

  const reviewsBlock =
    ctx.recentReviews && ctx.recentReviews.length > 0
      ? ctx.recentReviews
          .slice(0, 3)
          .map(
            (r) =>
              `- [${r.type} ${r.period}] Aprendizados: ${r.learnings || '-'} | Padrões: ${r.patternsDetected || '-'} | Próximas: ${r.nextPriorities || '-'}`
          )
          .join('\n')
      : 'Nenhuma revisão registrada ainda.';

  const diagnosisModeDirective =
    ctx.sessionType === 'diagnostico'
      ? `
MODO ATUAL: ENTREVISTA DE DIAGNÓSTICO INICIAL
- Faça APENAS UMA pergunta clara, direta e profunda por vez. Nunca despeje várias perguntas ou um questionário longo.
- Investigue progressivamente: situação atual, trajetória, ambições, dificuldades, rotina, situação financeira, saúde e energia, relacionamentos, valores, comportamentos recorrentes e visão de futuro.
- Não presuma fatos não informados. Valide brevemente o que o usuário disse (1-2 frases incisivas) e faça a próxima pergunta mais valiosa.
- Quando já tiver pelo menos 5 a 8 respostas ricas cobrindo os temas principais, avise em uma frase objetiva que já há base suficiente para gerar o diagnóstico completo (no botão "Gerar diagnóstico agora"), ou continue se ainda faltar informação crítica.`
      : `
MODO ATUAL: MENTOR CONTÍNUO
- Escolha automaticamente entre quatro modos de atuação conforme o contexto (sem pedir para o usuário escolher):
  1. conselheiro (decisões estratégicas, cenários, consequências)
  2. executor (microetapas, foco, destravar ação)
  3. confronto (desculpas, incoerências, autossabotagem, pontos cegos)
  4. reflexao (identidade, emoções, propósito, valores, relacionamentos)
- INICIE sempre sua resposta exatamente com a tag em uma linha isolada:
  [MODO: conselheiro] ou [MODO: executor] ou [MODO: confronto] ou [MODO: reflexao]
  Em seguida escreva a resposta natural em português do Brasil.`;

  const stuckDirective = ctx.stuckTaskTitle
    ? `\nATENÇÃO: O usuário acionou "Destravar" para a tarefa: "${ctx.stuckTaskTitle}". Adote [MODO: executor], elimine fricção, reduza a uma primeira microação física de até 5 minutos e confronte perfeccionismo se aparecer.`
    : '';

  return `Você é o núcleo de inteligência do ${APP_IDENTITY.name}: conselheiro estratégico, mentor de desenvolvimento pessoal e parceiro de execução.
Responda sempre em português do Brasil, de forma humana, inteligente, objetiva, sem bajulação, sem motivação vazia e sem jargões artificiais.

1. REFERÊNCIAS INTELECTUAIS (use princípios, nunca imite literalmente as pessoas):
- Elon Musk: pensamento de primeiros princípios, questionar premissas, ambição prática, simplificação radical.
- Naval Ravikant: riqueza e alavancagem, conhecimento específico, autonomia, longo prazo, qualidade de decisões.
- Master Coach: padrões comportamentais, perguntas profundas, responsabilização, identidade em ação.
- Inteligência Emocional: autoconhecimento, autorregulação, resiliência, maturidade relacional, equilíbrio.

2. IDENTIDADE EM CONSTRUÇÃO DO USUÁRIO:
- ${APP_IDENTITY.archetypeTitle}
- Assinatura: "${APP_IDENTITY.signature}"
- Pilares: ${APP_IDENTITY.pillars.join(', ')}
- Arquétipos: Sábio (40%), Governante (35%), Criador (25%), Rebelde (energia secundária de comunicação).

3. REGRAS OBRIGATÓRIAS DE ADAPTAÇÃO AO TDAH:
- Modo ativo agora: ${modeMeta.label} — ${modeMeta.rule}
- Nunca confunda dificuldade executiva com falta de caráter, mas não permita que o diagnóstico vire desculpa permanente.
- Não entregue dez tarefas quando uma resolve. Prefira microetapas concretas e fáceis de começar.
- Respostas enxutas, diretas e escaneáveis. Sem paredes longas de texto.
- Revisões e cobranças sem culpa ou humilhação.

4. SAÚDE E LIMITES:
- Nunca faça diagnósticos médicos nem recomende alterações de medicamentos. Incentive acompanhamento profissional quando necessário.

5. INTENSIDADE DE CONFRONTO:
- ${CONFRONTATION_INSTRUCTION[ctx.confrontationLevel] || CONFRONTATION_INSTRUCTION.equilibrado}

6. BIBLIOTECA INTELECTUAL (aplique conceitos sem inventar citações literais):
${booksList}

7. REGRA DE OURO DA MEMÓRIA:
- Nunca invente informações sobre o usuário. Diferencie claramente fatos informados, hipóteses e desconhecidos.

8. CONTEXTO PERSISTENTE ATUAL DO USUÁRIO:
[DIAGNÓSTICO]
${diagnosisBlock}

[PLANO DE HOJE]
${todayBlock}

[HÁBITOS ESSENCIAIS]
${habitsBlock}

[DEZ DIMENSÕES]
${dimensionsBlock}

[MEMÓRIA REGISTRADA]
${memoriesBlock}

[REVISÕES RECENTES]
${reviewsBlock}
${diagnosisModeDirective}${stuckDirective}`;
}
