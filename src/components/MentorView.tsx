import { useEffect, useRef, useState } from 'react';
import { Bookmark, Check, Loader2, Plus, RotateCcw, Send } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  CONFRONTATION_META,
  MEMORY_CATEGORY_LABELS,
  MEMORY_TYPE_LABELS,
  MENTOR_MODE_META,
} from '../lib/domain';
import { streamMentorChat } from '../lib/mentorApi';
import type { MemoryCategory, MemoryType, MentorMessage, MentorMode } from '../lib/types';

const QUICK_STARTERS = [
  'Me ajude a decidir o que realmente importa hoje.',
  'Estou procrastinando algo importante. Me confronte e destrave.',
  'Analise minhas prioridades com foco em alavancagem para 2027.',
  'Quero refletir sobre um padrão de comportamento que estou repetindo.',
];

export function MentorView({ onOpenDiagnosis }: { onOpenDiagnosis: () => void }) {
  const {
    profile,
    mentorMessages,
    appendMessage,
    addMemoryItem,
    linkMessageMemory,
    addTaskToToday,
    buildContextSnapshot,
    stuckTaskPrompt,
    clearStuckTaskPrompt,
    showToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [streamMode, setStreamMode] = useState<MentorMode>('conselheiro');
  const [errorMsg, setErrorMsg] = useState('');

  const [savingMsg, setSavingMsg] = useState<MentorMessage | null>(null);
  const [memTitle, setMemTitle] = useState('');
  const [memType, setMemType] = useState<MemoryType>('fato');
  const [memCategory, setMemCategory] = useState<MemoryCategory>('decisao');
  const endRef = useRef<HTMLDivElement | null>(null);
  const handledStuckRef = useRef<string | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [mentorMessages.length, streamText]);

  const sendMessage = async (rawText: string, stuckTaskTitle?: string) => {
    const text = rawText.trim();
    if (!text || streaming) return;
    setErrorMsg('');
    setInput('');

    const history = mentorMessages.slice(-12).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    await appendMessage({
      session: 'mentor',
      role: 'user',
      content: text,
      mode: 'conselheiro',
    });

    setStreaming(true);
    setStreamText('');
    let resolvedMode: MentorMode = stuckTaskTitle ? 'executor' : 'conselheiro';
    setStreamMode(resolvedMode);
    let accumulated = '';

    await streamMentorChat(
      {
        message: text,
        history,
        context: buildContextSnapshot('mentor', stuckTaskTitle),
      },
      {
        onMode: (m) => {
          resolvedMode = m;
          setStreamMode(m);
        },
        onDelta: (chunk) => {
          accumulated += chunk;
          setStreamText(accumulated);
        },
        onError: (msg) => {
          setErrorMsg(msg);
          setStreaming(false);
          setStreamText('');
        },
        onDone: () => {
          setStreaming(false);
          const finalContent = accumulated.trim();
          if (finalContent) {
            void appendMessage({
              session: 'mentor',
              role: 'model',
              content: finalContent,
              mode: resolvedMode,
            });
          }
          setStreamText('');
        },
      }
    );
  };

  // Auto-trigger unstuck prompt when coming from Today/Routine
  useEffect(() => {
    if (stuckTaskPrompt && handledStuckRef.current !== stuckTaskPrompt && !streaming) {
      handledStuckRef.current = stuckTaskPrompt;
      const task = stuckTaskPrompt;
      clearStuckTaskPrompt();
      void sendMessage(
        `Estou travado na tarefa: "${task}". Me ajude a destravar com clareza e uma primeira microação de 5 minutos.`,
        task
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stuckTaskPrompt]);

  const openSaveMemory = (msg: MentorMessage) => {
    setSavingMsg(msg);
    setMemTitle(msg.content.slice(0, 60).replace(/\n/g, ' ').trim());
    setMemType(msg.mode === 'confronto' ? 'hipotese' : 'fato');
    setMemCategory(msg.mode === 'conselheiro' ? 'decisao' : 'aprendizado');
  };

  const confirmSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!savingMsg) return;
    const saved = await addMemoryItem({
      title: memTitle.trim() || 'Registro do mentor',
      content: savingMsg.content.slice(0, 4000),
      type: memType,
      category: memCategory,
      source: 'mentor',
    });
    if (saved) {
      await linkMessageMemory(savingMsg.id, saved.id, 'mentor');
    }
    setSavingMsg(null);
  };

  const confrontationLabel = profile
    ? CONFRONTATION_META[profile.confrontationLevel].label
    : 'Equilibrado e direto';

  return (
    <div className="max-w-3xl mx-auto flex flex-col min-h-[calc(100dvh-11rem)] space-y-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">
            Mentor estratégico
          </h1>
          <p className="text-xs text-muted-ink">
            Postura: {confrontationLabel} · Modos automáticos: Conselheiro, Executor, Confronto, Reflexão
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenDiagnosis}
          className="h-9 px-3.5 rounded-lg border border-hairline text-xs font-medium text-secondary-ink hover:text-ink inline-flex items-center gap-1.5 self-start sm:self-auto cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{profile?.diagnosisCompleted ? 'Refazer diagnóstico' : 'Fazer diagnóstico'}</span>
        </button>
      </header>

      {/* Conversation Stream */}
      <div className="flex-1 space-y-6 pb-4">
        {mentorMessages.length === 0 && !streaming && (
          <div className="py-8 space-y-6">
            <p className="text-sm text-secondary-ink leading-relaxed max-w-[56ch]">
              Converse como faria com um conselheiro estratégico de confiança. O mentor conhece seu plano de hoje, hábitos, dimensões, memórias e escolhe o modo ideal para cada situação.
            </p>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {QUICK_STARTERS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendMessage(q)}
                  className="p-3.5 rounded-xl surface-card text-left text-xs text-ink leading-relaxed hover:border-[var(--accent-fill)] transition-colors cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {mentorMessages.map((msg) => (
          <article
            key={msg.id}
            className={`space-y-2 ${
              msg.role === 'user' ? 'pl-5 border-l border-hairline py-1' : 'surface-card rounded-2xl p-5'
            }`}
          >
            <div className="flex items-center justify-between gap-2 text-xs text-muted-ink">
              <span>
                {msg.role === 'user'
                  ? 'Você'
                  : `Mentor · ${MENTOR_MODE_META[msg.mode]?.label || 'Conselheiro'}`}
              </span>
            </div>

            <div
              className={`text-sm leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user' ? 'text-secondary-ink' : 'text-ink'
              }`}
            >
              {msg.content}
            </div>

            {msg.role === 'model' && (
              <div className="pt-3 border-t border-hairline flex flex-wrap items-center gap-4 text-xs">
                {msg.savedMemoryId ? (
                  <span className="text-accent-ink inline-flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Salvo na memória
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => openSaveMemory(msg)}
                    className="text-muted-ink hover:text-ink inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                    <span>Salvar na memória</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const snippet = msg.content.split('\n').find((l) => l.trim().length > 10) || msg.content;
                    void addTaskToToday(snippet.slice(0, 120));
                    showToast('Sugestão adicionada para hoje.');
                  }}
                  className="text-muted-ink hover:text-ink inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Levar para Hoje</span>
                </button>
              </div>
            )}
          </article>
        ))}

        {streaming && (
          <article className="surface-card rounded-2xl p-5 space-y-2">
            <p className="text-xs text-muted-ink">
              Mentor · {MENTOR_MODE_META[streamMode]?.label || 'Conselheiro'}
            </p>
            <p className="text-sm text-ink leading-relaxed whitespace-pre-wrap">
              {streamText || 'Pensando...'}
            </p>
          </article>
        )}

        <div ref={endRef} />
      </div>

      {/* Inline Save-to-Memory Panel */}
      {savingMsg && (
        <form
          onSubmit={confirmSaveMemory}
          className="surface-card rounded-2xl p-5 space-y-4 border-[var(--accent-fill)]"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Salvar na memória persistente</h2>
            <button
              type="button"
              onClick={() => setSavingMsg(null)}
              className="text-xs text-muted-ink hover:text-ink cursor-pointer"
            >
              Cancelar
            </button>
          </div>
          <input
            type="text"
            value={memTitle}
            onChange={(e) => setMemTitle(e.target.value)}
            maxLength={140}
            placeholder="Título curto do registro"
            className="w-full h-10 px-3 rounded-lg surface-subtle text-sm text-ink focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={memType}
              onChange={(e) => setMemType(e.target.value as MemoryType)}
              className="h-10 px-3 rounded-lg surface-subtle text-xs text-ink focus:outline-none"
            >
              {(Object.keys(MEMORY_TYPE_LABELS) as MemoryType[]).map((t) => (
                <option key={t} value={t}>
                  {MEMORY_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
            <select
              value={memCategory}
              onChange={(e) => setMemCategory(e.target.value as MemoryCategory)}
              className="h-10 px-3 rounded-lg surface-subtle text-xs text-ink focus:outline-none"
            >
              {(Object.keys(MEMORY_CATEGORY_LABELS) as MemoryCategory[]).map((c) => (
                <option key={c} value={c}>
                  {MEMORY_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="btn-accent h-10 px-5 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Confirmar registro
          </button>
        </form>
      )}

      {errorMsg && (
        <p className="text-xs text-red-500 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="sticky bottom-16 lg:bottom-0 pt-2 pb-1 surface-canvas/95 backdrop-blur-sm space-y-2"
      >
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage(input);
              }
            }}
            rows={2}
            placeholder="Escreva uma decisão, dilema, trava ou reflexão..."
            className="flex-1 surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none focus:border-[var(--accent-fill)]"
          />
          <button
            type="submit"
            disabled={!input.trim() || streaming}
            aria-label="Enviar mensagem"
            className="btn-accent min-w-[48px] h-12 rounded-xl flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
          >
            {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </div>
      </form>
    </div>
  );
}
