import { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  Wand2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  APP_IDENTITY,
  TDAH_MODE_META,
  getContextualGreeting,
  getLocalDateKey,
} from '../lib/domain';
import { breakdownTaskWithAI, suggestNextActionWithAI } from '../lib/mentorApi';
import type { ActionItem, TdahMode } from '../lib/types';

export function TodayView() {
  const {
    profile,
    todayPlan,
    habits,
    dimensions,
    memories,
    reviews,
    setTdahMode,
    updateTodayPlan,
    toggleHabitToday,
    addHabitItem,
    setActiveView,
    openMentorWithStuckTask,
    buildContextSnapshot,
    showToast,
  } = useApp();

  const [newPriorityTitle, setNewPriorityTitle] = useState('');
  const [newCommitmentTitle, setNewCommitmentTitle] = useState('');
  const [newHabitTitle, setNewHabitTitle] = useState('');
  const [addingHabit, setAddingHabit] = useState(false);
  const [expandedPriority, setExpandedPriority] = useState(true);
  const [breakingId, setBreakingId] = useState<string | null>(null);
  const [suggestingNext, setSuggestingNext] = useState(false);
  const [newStepText, setNewStepText] = useState('');

  if (!todayPlan || !profile) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-10 w-64 surface-subtle rounded-lg" />
        <div className="h-44 w-full surface-subtle rounded-2xl" />
        <div className="h-32 w-full surface-subtle rounded-2xl" />
      </div>
    );
  }

  const mode: TdahMode = profile.tdahMode || 'normal';
  const modeMeta = TDAH_MODE_META[mode];
  const todayKey = getLocalDateKey();
  const isSimplified = mode === 'dificil' || mode === 'recuperacao';

  const completedHabitsToday = habits.filter((h) => h.completedDates.includes(todayKey)).length;
  const activeDimAvg =
    dimensions.length > 0
      ? (dimensions.reduce((acc, d) => acc + d.score, 0) / dimensions.length).toFixed(1)
      : '—';

  const handleSetPriority = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPriorityTitle.trim();
    if (!title) return;
    setNewPriorityTitle('');
    await updateTodayPlan({
      ...todayPlan,
      priority: {
        id: `${Date.now().toString(36)}`,
        title,
        dimensionId: '02',
        done: false,
        steps: [],
      },
    });
  };

  const handleTogglePriority = async () => {
    if (!todayPlan.priority) return;
    await updateTodayPlan({
      ...todayPlan,
      priority: { ...todayPlan.priority, done: !todayPlan.priority.done },
    });
  };

  const handleDeletePriority = async () => {
    await updateTodayPlan({ ...todayPlan, priority: null });
  };

  const handleToggleStep = async (item: ActionItem, stepId: string, isPriority: boolean) => {
    const updated: ActionItem = {
      ...item,
      steps: item.steps.map((s) => (s.id === stepId ? { ...s, done: !s.done } : s)),
    };
    if (isPriority) {
      await updateTodayPlan({ ...todayPlan, priority: updated });
    } else {
      await updateTodayPlan({
        ...todayPlan,
        commitments: todayPlan.commitments.map((c) => (c.id === item.id ? updated : c)),
      });
    }
  };

  const handleAddManualStep = async (item: ActionItem, isPriority: boolean) => {
    const text = newStepText.trim();
    if (!text) return;
    setNewStepText('');
    const updated: ActionItem = {
      ...item,
      steps: [
        ...item.steps,
        { id: `${Date.now().toString(36)}`, text, done: false },
      ].slice(0, 8),
    };
    if (isPriority) {
      await updateTodayPlan({ ...todayPlan, priority: updated });
    }
  };

  const handleBreakdownAI = async (item: ActionItem, isPriority: boolean) => {
    setBreakingId(item.id);
    try {
      const { steps, firstActionTip } = await breakdownTaskWithAI(item.title, mode);
      const nextSteps = steps.slice(0, 6).map((text, idx) => ({
        id: `${Date.now().toString(36)}-${idx}`,
        text,
        done: false,
      }));
      const updated: ActionItem = { ...item, steps: nextSteps };
      if (isPriority) {
        await updateTodayPlan({
          ...todayPlan,
          priority: updated,
          nextRecommendedAction: firstActionTip || todayPlan.nextRecommendedAction,
        });
        setExpandedPriority(true);
      } else {
        await updateTodayPlan({
          ...todayPlan,
          commitments: todayPlan.commitments.map((c) => (c.id === item.id ? updated : c)),
        });
      }
      showToast('Tarefa quebrada em microetapas.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao quebrar tarefa.', 'error');
    } finally {
      setBreakingId(null);
    }
  };

  const handleAddCommitment = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newCommitmentTitle.trim();
    if (!title || todayPlan.commitments.length >= 3) return;
    setNewCommitmentTitle('');
    await updateTodayPlan({
      ...todayPlan,
      commitments: [
        ...todayPlan.commitments,
        {
          id: `${Date.now().toString(36)}`,
          title,
          dimensionId: '02',
          done: false,
          steps: [],
        },
      ],
    });
  };

  const handleToggleCommitment = async (id: string) => {
    await updateTodayPlan({
      ...todayPlan,
      commitments: todayPlan.commitments.map((c) =>
        c.id === id ? { ...c, done: !c.done } : c
      ),
    });
  };

  const handleRemoveCommitment = async (id: string) => {
    await updateTodayPlan({
      ...todayPlan,
      commitments: todayPlan.commitments.filter((c) => c.id !== id),
    });
  };

  const handleQuickAddHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newHabitTitle.trim();
    if (!title) return;
    setNewHabitTitle('');
    setAddingHabit(false);
    await addHabitItem({ title, dimensionId: '02', cue: '' });
  };

  const handleSuggestNext = async () => {
    setSuggestingNext(true);
    try {
      const action = await suggestNextActionWithAI(buildContextSnapshot('mentor'));
      if (action) {
        await updateTodayPlan({ ...todayPlan, nextRecommendedAction: action.slice(0, 240) });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao sugerir ação.', 'error');
    } finally {
      setSuggestingNext(false);
    }
  };

  const formattedDate = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <div className="space-y-8 lg:space-y-10">
      {/* Contextual Header & TDAH Mode Switch */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-hairline pb-6">
        <div className="space-y-2">
          <p className="text-xs text-muted-ink capitalize">
            {formattedDate} · {profile.diagnosisCompleted ? APP_IDENTITY.archetypeTitle : 'Diagnóstico pendente'}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {getContextualGreeting(profile.displayName)}
          </h1>
          <p className="text-sm text-secondary-ink max-w-[56ch]">
            {modeMeta.rule}
          </p>
        </div>

        {/* Interactive Mode Switcher (functional segmented control) */}
        <div className="flex items-center gap-1 p-1 rounded-lg surface-subtle self-start md:self-auto">
          {(['normal', 'dificil', 'recuperacao'] as TdahMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => void setTdahMode(m)}
              className={`min-h-[38px] px-3 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                mode === m
                  ? 'bg-[var(--bg-surface)] text-ink shadow-sm'
                  : 'text-muted-ink hover:text-ink'
              }`}
            >
              {TDAH_MODE_META[m].shortLabel}
            </button>
          ))}
        </div>
      </section>

      {/* Main 2-column command grid */}
      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Primary Column: Dominant Priority + Up to 3 Commitments */}
        <div className="lg:col-span-7 space-y-8">
          {/* Dominant Anchor: Single Priority of the Day */}
          <section className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-xs font-mono uppercase tracking-wider text-accent-ink">
                Prioridade principal
              </h2>
              {todayPlan.priority && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={breakingId === todayPlan.priority.id}
                    onClick={() => void handleBreakdownAI(todayPlan.priority!, true)}
                    className="h-9 px-2.5 rounded-lg text-xs text-secondary-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {breakingId === todayPlan.priority.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Wand2 className="w-3.5 h-3.5" />
                    )}
                    <span>Microetapas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openMentorWithStuckTask(todayPlan.priority!.title)}
                    className="h-9 px-2.5 rounded-lg text-xs text-secondary-ink hover:text-ink hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>Destravar</span>
                  </button>
                </div>
              )}
            </div>

            {!todayPlan.priority ? (
              <form onSubmit={handleSetPriority} className="space-y-3">
                <p className="text-sm text-secondary-ink">
                  Qual é a única coisa que, se concluída hoje, fará o dia ter valido a pena?
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newPriorityTitle}
                    onChange={(e) => setNewPriorityTitle(e.target.value)}
                    placeholder="Defina uma única prioridade..."
                    maxLength={140}
                    className="flex-1 h-11 px-3.5 rounded-lg surface-subtle text-sm text-ink placeholder:text-muted-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newPriorityTitle.trim()}
                    className="btn-accent h-11 px-5 rounded-lg text-sm font-semibold whitespace-nowrap disabled:opacity-40 cursor-pointer"
                  >
                    Definir foco
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void handleTogglePriority()}
                    aria-label={todayPlan.priority.done ? 'Marcar como pendente' : 'Concluir prioridade'}
                    className={`mt-0.5 min-w-[28px] min-h-[28px] rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                      todayPlan.priority.done
                        ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                        : 'border-hairline hover:border-[var(--accent-fill)]'
                    }`}
                  >
                    {todayPlan.priority.done && <Check className="w-4 h-4 stroke-[2.5]" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-lg sm:text-xl font-semibold tracking-tight leading-snug ${
                        todayPlan.priority.done ? 'line-through text-muted-ink' : 'text-ink'
                      }`}
                    >
                      {todayPlan.priority.title}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandedPriority((v) => !v)}
                    aria-label="Mostrar ou ocultar microetapas"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-ink hover:text-ink cursor-pointer"
                  >
                    {expandedPriority ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                </div>

                {expandedPriority && (
                  <div className="pt-3 border-t border-hairline space-y-3">
                    {todayPlan.priority.steps.length > 0 && (
                      <ul className="space-y-2">
                        {todayPlan.priority.steps.map((step) => (
                          <li key={step.id} className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => void handleToggleStep(todayPlan.priority!, step.id, true)}
                              className={`min-w-[22px] min-h-[22px] rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                step.done
                                  ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                                  : 'border-hairline'
                              }`}
                            >
                              {step.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                            </button>
                            <span
                              className={`text-sm ${
                                step.done ? 'line-through text-muted-ink' : 'text-secondary-ink'
                              }`}
                            >
                              {step.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={newStepText}
                          onChange={(e) => setNewStepText(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleAddManualStep(todayPlan.priority!, true);
                            }
                          }}
                          placeholder="Adicionar microetapa..."
                          className="flex-1 h-9 px-3 rounded-lg surface-subtle text-xs text-ink placeholder:text-muted-ink focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleAddManualStep(todayPlan.priority!, true)}
                          className="h-9 px-3 rounded-lg surface-subtle text-xs font-medium text-ink hover:opacity-85 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeletePriority()}
                        aria-label="Remover prioridade"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-ink hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Up to 3 Commitments (hidden when in Difícil/Recuperação to prevent overload, toggleable via mode) */}
          {!isSimplified ? (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  Compromissos de hoje
                </h2>
                <span className="font-mono text-xs text-muted-ink tabular-nums">
                  {todayPlan.commitments.length}/3
                </span>
              </div>

              <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
                {todayPlan.commitments.length === 0 && (
                  <p className="py-5 text-sm text-muted-ink">
                    Nenhum compromisso secundário registrado. Limite máximo: 3.
                  </p>
                )}
                {todayPlan.commitments.map((item) => (
                  <div key={item.id} className="py-3.5 space-y-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleToggleCommitment(item.id)}
                        className={`min-w-[24px] min-h-[24px] rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                          item.done
                            ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                            : 'border-hairline'
                        }`}
                      >
                        {item.done && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                      </button>
                      <span
                        className={`flex-1 text-sm ${
                          item.done ? 'line-through text-muted-ink' : 'text-ink'
                        }`}
                      >
                        {item.title}
                      </span>
                      <button
                        type="button"
                        disabled={breakingId === item.id}
                        onClick={() => void handleBreakdownAI(item, false)}
                        className="text-xs text-muted-ink hover:text-ink px-2 py-1 cursor-pointer whitespace-nowrap"
                      >
                        {breakingId === item.id ? 'Quebrando...' : 'Etapas'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveCommitment(item.id)}
                        aria-label="Remover compromisso"
                        className="min-w-[32px] min-h-[32px] flex items-center justify-center text-muted-ink hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {item.steps.length > 0 && (
                      <ul className="pl-9 space-y-1.5">
                        {item.steps.map((s) => (
                          <li key={s.id} className="flex items-center gap-2 text-xs text-secondary-ink">
                            <button
                              type="button"
                              onClick={() => void handleToggleStep(item, s.id, false)}
                              className={`min-w-[16px] min-h-[16px] rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                                s.done
                                  ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                                  : 'border-hairline'
                              }`}
                            >
                              {s.done && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                            </button>
                            <span className={s.done ? 'line-through text-muted-ink' : ''}>
                              {s.text}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>

              {todayPlan.commitments.length < 3 && (
                <form onSubmit={handleAddCommitment} className="flex gap-2">
                  <input
                    type="text"
                    value={newCommitmentTitle}
                    onChange={(e) => setNewCommitmentTitle(e.target.value)}
                    placeholder="Adicionar compromisso (máximo 3)..."
                    maxLength={140}
                    className="flex-1 h-10 px-3.5 rounded-lg surface-card text-sm text-ink placeholder:text-muted-ink focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!newCommitmentTitle.trim()}
                    className="h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink disabled:opacity-40 cursor-pointer whitespace-nowrap"
                  >
                    Adicionar
                  </button>
                </form>
              )}
            </section>
          ) : (
            <section className="surface-subtle rounded-xl p-5 space-y-2">
              <p className="text-sm font-medium text-ink">
                {mode === 'dificil'
                  ? 'Compromissos secundários ocultos para reduzir sobrecarga.'
                  : 'Retome sem tentar compensar pendências acumuladas.'}
              </p>
              <p className="text-xs text-secondary-ink leading-relaxed">
                Foque apenas na prioridade principal acima ou peça uma primeira microação de 5 minutos ao mentor.
              </p>
            </section>
          )}
        </div>

        {/* Secondary Column: Next Recommended Action, Essential Habits, Real Evolution */}
        <div className="lg:col-span-5 space-y-8">
          {/* Next Recommended Action */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-mono uppercase tracking-wider text-muted-ink">
                Próxima ação recomendada
              </h2>
              <button
                type="button"
                disabled={suggestingNext}
                onClick={() => void handleSuggestNext()}
                className="text-xs text-accent-ink hover:underline underline-offset-4 cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
              >
                {suggestingNext && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>Atualizar</span>
              </button>
            </div>
            <p className="text-sm text-ink leading-relaxed">
              {todayPlan.nextRecommendedAction ||
                (todayPlan.priority
                  ? `Abra o que é necessário para dar o primeiro passo em "${todayPlan.priority.title}" e execute por 5 minutos.`
                  : 'Defina uma única prioridade principal acima para reduzir ruído e começar.')}
            </p>
            <button
              type="button"
              onClick={() => setActiveView('mentor')}
              className="w-full h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink hover:opacity-85 inline-flex items-center justify-between cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <MessageSquare className="w-3.5 h-3.5 text-accent-ink" />
                Conversar com o mentor
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </section>

          {/* Essential Habits */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Hábitos essenciais</h2>
              <span className="font-mono text-xs text-muted-ink tabular-nums">
                {completedHabitsToday}/{habits.length}
              </span>
            </div>

            {habits.length > 0 && (
              <div className="h-1 w-full surface-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-fill)] transition-transform duration-300 origin-left"
                  style={{
                    transform: `scaleX(${habits.length > 0 ? completedHabitsToday / habits.length : 0})`,
                  }}
                />
              </div>
            )}

            <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
              {habits.length === 0 && !addingHabit && (
                <p className="py-4 text-xs text-muted-ink">
                  Cadastre poucos hábitos essenciais para manter consistência sustentável.
                </p>
              )}
              {habits.slice(0, isSimplified ? 3 : 10).map((h) => {
                const done = h.completedDates.includes(todayKey);
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => void toggleHabitToday(h.id)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] cursor-pointer min-h-[48px]"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`min-w-[22px] min-h-[22px] rounded border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                            : 'border-hairline'
                        }`}
                      >
                        {done && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          done ? 'text-muted-ink line-through' : 'text-ink'
                        }`}
                      >
                        {h.title}
                      </span>
                    </div>
                    <span className="font-mono text-xs text-muted-ink tabular-nums shrink-0">
                      {h.streak}d
                    </span>
                  </button>
                );
              })}
            </div>

            {addingHabit ? (
              <form onSubmit={handleQuickAddHabit} className="flex gap-2 pt-1">
                <input
                  type="text"
                  autoFocus
                  value={newHabitTitle}
                  onChange={(e) => setNewHabitTitle(e.target.value)}
                  placeholder="Ex.: Ler 15 minutos"
                  maxLength={140}
                  className="flex-1 h-9 px-3 rounded-lg surface-card text-xs text-ink placeholder:text-muted-ink focus:outline-none"
                />
                <button
                  type="submit"
                  className="btn-accent h-9 px-3 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Salvar
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setAddingHabit(true)}
                className="text-xs text-secondary-ink hover:text-ink inline-flex items-center gap-1.5 cursor-pointer py-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Novo hábito essencial</span>
              </button>
            )}
          </section>

          {/* Compact Real Evolution Indicators (zero fabricated metrics) */}
          <section className="pt-4 border-t border-hairline grid grid-cols-3 gap-4">
            <div className="space-y-1">
              <p className="font-mono text-lg font-medium text-ink tabular-nums">
                {activeDimAvg}
              </p>
              <p className="text-xs text-muted-ink">Média 10 áreas</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-lg font-medium text-ink tabular-nums">
                {memories.length}
              </p>
              <p className="text-xs text-muted-ink">Memórias</p>
            </div>
            <div className="space-y-1">
              <p className="font-mono text-lg font-medium text-ink tabular-nums">
                {reviews.length}
              </p>
              <p className="text-xs text-muted-ink">Revisões</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
