import type { MentorContextSnapshot } from './promptCore';
import type { DiagnosisReport, MemoryCategory, MemoryType, MentorMode } from './types';

export interface StreamCallbacks {
  onMode: (mode: MentorMode) => void;
  onDelta: (text: string) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export async function streamMentorChat(
  payload: {
    message: string;
    history: Array<{ role: 'user' | 'model'; content: string }>;
    context: MentorContextSnapshot;
  },
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch('/api/mentor/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: 'Falha ao comunicar com o mentor.' }));
    callbacks.onError(data.error || 'Falha ao comunicar com o mentor.');
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError('Resposta em streaming indisponível.');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split('\n\n');
    buffer = parts.pop() || '';

    for (const part of parts) {
      const line = part.trim();
      if (!line.startsWith('data:')) continue;
      const jsonStr = line.slice(5).trim();
      if (!jsonStr) continue;
      try {
        const evt = JSON.parse(jsonStr) as {
          type: 'mode' | 'delta' | 'done' | 'error';
          mode?: MentorMode;
          text?: string;
          error?: string;
        };
        if (evt.type === 'mode' && evt.mode) callbacks.onMode(evt.mode);
        if (evt.type === 'delta' && evt.text) callbacks.onDelta(evt.text);
        if (evt.type === 'error') callbacks.onError(evt.error || 'Erro no streaming do mentor.');
        if (evt.type === 'done') callbacks.onDone();
      } catch {
        // Ignore partial frames
      }
    }
  }
}

export async function generateDiagnosisReport(
  transcript: Array<{ role: 'user' | 'model'; content: string }>,
  context: MentorContextSnapshot
): Promise<{
  report: DiagnosisReport;
  memoriasSugeridas: Array<{ title: string; content: string; type: MemoryType; category: MemoryCategory }>;
}> {
  const res = await fetch('/api/mentor/diagnose', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ transcript, context }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Não foi possível gerar o diagnóstico.');
  const raw = data.report;
  const report: DiagnosisReport = {
    generatedAt: new Date().toISOString(),
    identidadeAtual: raw.identidadeAtual || '',
    principaisForcas: Array.isArray(raw.principaisForcas) ? raw.principaisForcas : [],
    pontosCegos: Array.isArray(raw.pontosCegos) ? raw.pontosCegos : [],
    padroesParaMudar: Array.isArray(raw.padroesParaMudar) ? raw.padroesParaMudar : [],
    oqueEstaFazendoErrado: Array.isArray(raw.oqueEstaFazendoErrado) ? raw.oqueEstaFazendoErrado : [],
    oquePrecisaAbandonar: Array.isArray(raw.oquePrecisaAbandonar) ? raw.oquePrecisaAbandonar : [],
    prioridades90Dias: Array.isArray(raw.prioridades90Dias) ? raw.prioridades90Dias : [],
    planoEstrategico2027: raw.planoEstrategico2027 || '',
    fatosInformados: Array.isArray(raw.fatosInformados) ? raw.fatosInformados : [],
    hipoteses: Array.isArray(raw.hipoteses) ? raw.hipoteses : [],
    informacoesDesconhecidas: Array.isArray(raw.informacoesDesconhecidas)
      ? raw.informacoesDesconhecidas
      : [],
  };
  return {
    report,
    memoriasSugeridas: Array.isArray(raw.memoriasSugeridas) ? raw.memoriasSugeridas : [],
  };
}

export async function breakdownTaskWithAI(
  taskTitle: string,
  tdahMode: string
): Promise<{ steps: string[]; firstActionTip: string }> {
  const res = await fetch('/api/mentor/breakdown', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ taskTitle, tdahMode }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao dividir tarefa.');
  return {
    steps: Array.isArray(data.steps) ? data.steps : [],
    firstActionTip: data.firstActionTip || '',
  };
}

export async function synthesizeReviewWithAI(
  reviewData: Record<string, unknown>,
  context: MentorContextSnapshot
): Promise<{ synthesis: string; patternsDetected: string; recommendedPriorities: string[] }> {
  const res = await fetch('/api/mentor/review', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reviewData, context }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao gerar síntese da revisão.');
  return data;
}

export async function suggestNextActionWithAI(context: MentorContextSnapshot): Promise<string> {
  const res = await fetch('/api/mentor/next-action', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ context }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro ao sugerir próxima ação.');
  return data.action || '';
}
