import { useEffect, useState } from 'react';
import { Check, Loader2, Trash2, Wand2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DIMENSION_TEMPLATES, TDAH_MODE_META, getLocalDateKey } from '../lib/domain';
import { breakdownTaskWithAI } from '../lib/mentorApi';
import type { TdahMode } from '../lib/types';

type RoutineTab = 'manha' | 'dia' | 'noite';

export function RoutineView() {
  const {
    todayPlan,
    habits,
    profile,
    updateTodayPlan,
    toggleHabitToday,
    addHabitItem,
    deleteHabitItem,
    setTdahMode,
    openMentorWithStuckTask,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<RoutineTab>(() => {
    const h = new Date().getHours();
    if (h < 12) return 'manha';
    if (h < 19) return 'dia';
    return 'noite';
  });

  const [morningState, setMorningState] = useState('');
  const [energyLevel, setEnergyLevel] = useState(3);
  const [priorityDraft, setPriorityDraft] = useState('');
  const [eveningDone, setEveningDone] = useState('');
  const [eveningPending, setEveningPending] = useState('');
  const [eveningLearned, setEveningLearned] = useState('');
  const [eveningAdjustment, setEveningAdjustment] = useState('');

  const [habitTitle, setHabitTitle] = useState('');
  const [habitCue, setHabitCue] = useState('');
  const [habitDim, setHabitDim] = useState('02');
  const [breaking, setBreaking] = useState(false);

  useEffect(() => {
    if (!todayPlan) return;
    setMorningState(todayPlan.morningState || '');
    setEnergyLevel(todayPlan.energyLevel || 3);
    setPriorityDraft(todayPlan.priority?.title || '');
    setEveningDone(todayPlan.eveningDone || '');
    setEveningPending(todayPlan.eveningPending || '');
    setEveningLearned(todayPlan.eveningLearned || '');
    setEveningAdjustment(todayPlan.eveningAdjustment || '');
  }, [todayPlan?.id]);

  if (!todayPlan || !profile) return null;

  const todayKey = getLocalDateKey();

  const saveMorning = async () => {
    const trimmed = priorityDraft.trim();
    const nextPriority = trimmed
      ? {
          id: todayPlan.priority?.id || `${Date.now().toString(36)}`,
          title: trimmed,
          dimensionId: todayPlan.priority?.dimensionId || '02',
          done: todayPlan.priority?.title === trimmed ? todayPlan.priority.done : false,
          steps: todayPlan.priority?.title === trimmed ? todayPlan.priority.steps : [],
        }
      : null;

    await updateTodayPlan({
      ...todayPlan,
      morningState,
      energyLevel,
      priority: nextPriority,
    });
    showToast('Check-in da manhã salvo.');
  };

  const saveEvening = async () => {
    await updateTodayPlan({
      ...todayPlan,
      eveningDone,
      eveningPending,
      eveningLearned,
      eveningAdjustment,
    });
    showToast('Fechamento da noite salvo.');
  };

  const handleCreateHabit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitTitle.trim()) return;
    await addHabitItem({ title: habitTitle.trim(), dimensionId: habitDim, cue: habitCue.trim() });
    setHabitTitle('');
    setHabitCue('');
  };

  const handleBreakPriority = async () => {
    if (!todayPlan.priority) return;
    setBreaking(true);
    try {
      const { steps } = await breakdownTaskWithAI(todayPlan.priority.title, profile.tdahMode);
      await updateTodayPlan({
        ...todayPlan,
        priority: {
          ...todayPlan.priority,
          steps: steps.slice(0, 6).map((text, idx) => ({
            id: `${Date.now().toString(36)}-${idx}`,
            text,
            done: false,
          })),
        },
      });
      showToast('Etapas criadas.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao dividir tarefa.', 'error');
    } finally {
      setBreaking(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-8">
      <header className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Rotina diária
          </h1>
          <p className="text-sm text-secondary-ink">
            Simples e objetiva. Sem burocracia para manter consistência real.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg surface-subtle">
          {(
            [
              { id: 'manha', label: 'Manhã' },
              { id: 'dia', label: 'Durante o dia' },
              { id: 'noite', label: 'Noite' },
            ] as Array<{ id: RoutineTab; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`min-h-[40px] px-4 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                tab === item.id
                  ? 'bg-[var(--bg-surface)] text-ink shadow-sm'
                  : 'text-muted-ink hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'manha' && (
        <section className="space-y-6">
          <div className="space-y-2">
            <label className="text-sm font-medium text-ink block">
              Como estou hoje?
            </label>
            <textarea
              value={morningState}
              onChange={(e) => setMorningState(e.target.value)}
              rows={2}
              placeholder="Sono, clareza mental, foco ou sobrecarga..."
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-ink">Nível de energia agora</p>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setEnergyLevel(lvl)}
                  className={`min-w-[44px] h-11 rounded-lg font-mono text-sm tabular-nums border transition-colors cursor-pointer ${
                    energyLevel === lvl
                      ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)] font-semibold'
                      : 'surface-card text-secondary-ink hover:text-ink'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-ink block">
              Qual é a prioridade principal do dia?
            </label>
            <input
              type="text"
              value={priorityDraft}
              onChange={(e) => setPriorityDraft(e.target.value)}
              maxLength={140}
              placeholder="Apenas uma entrega central para hoje"
              className="w-full h-11 surface-card rounded-xl px-4 text-sm text-ink placeholder:text-muted-ink focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void saveMorning()}
              className="btn-accent h-11 px-6 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Salvar manhã
            </button>
          </div>

          <div className="pt-8 border-t border-hairline space-y-4">
            <h2 className="text-sm font-semibold text-ink">Gerenciar hábitos essenciais</h2>
            <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
              {habits.map((h) => {
                const done = h.completedDates.includes(todayKey);
                return (
                  <div key={h.id} className="py-3 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void toggleHabitToday(h.id)}
                      className="flex items-center gap-3 flex-1 min-w-0 text-left cursor-pointer"
                    >
                      <span
                        className={`min-w-[22px] min-h-[22px] rounded border flex items-center justify-center shrink-0 ${
                          done
                            ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                            : 'border-hairline'
                        }`}
                      >
                        {done && <Check className="w-3 h-3 stroke-[2.5]" />}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm text-ink truncate">{h.title}</p>
                        <p className="text-xs text-muted-ink truncate">
                          Dimensão {h.dimensionId}
                          {h.cue ? ` · ${h.cue}` : ''} · {h.streak} dias
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteHabitItem(h.id)}
                      aria-label="Excluir hábito"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-ink hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleCreateHabit} className="grid sm:grid-cols-12 gap-2">
              <input
                type="text"
                value={habitTitle}
                onChange={(e) => setHabitTitle(e.target.value)}
                placeholder="Novo hábito..."
                className="sm:col-span-5 h-10 px-3 rounded-lg surface-card text-sm text-ink placeholder:text-muted-ink focus:outline-none"
              />
              <input
                type="text"
                value={habitCue}
                onChange={(e) => setHabitCue(e.target.value)}
                placeholder="Gatilho (ex.: após café)"
                className="sm:col-span-4 h-10 px-3 rounded-lg surface-card text-sm text-ink placeholder:text-muted-ink focus:outline-none"
              />
              <select
                value={habitDim}
                onChange={(e) => setHabitDim(e.target.value)}
                className="sm:col-span-3 h-10 px-3 rounded-lg surface-card text-xs text-ink focus:outline-none"
              >
                {DIMENSION_TEMPLATES.map((d) => (
                  <option key={d.code} value={d.code}>
                    {d.code}. {d.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={!habitTitle.trim()}
                className="sm:col-span-12 sm:justify-self-start h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink disabled:opacity-40 cursor-pointer"
              >
                Adicionar hábito
              </button>
            </form>
          </div>
        </section>
      )}

      {tab === 'dia' && (
        <section className="space-y-8">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-ink">
              Acompanhamento de foco
            </p>
            {todayPlan.priority ? (
              <>
                <div className="flex items-start justify-between gap-4">
                  <p className="text-lg font-semibold text-ink">
                    {todayPlan.priority.title}
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void updateTodayPlan({
                        ...todayPlan,
                        priority: { ...todayPlan.priority!, done: !todayPlan.priority!.done },
                      })
                    }
                    className={`h-9 px-3.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer ${
                      todayPlan.priority.done ? 'surface-subtle text-ink' : 'btn-accent'
                    }`}
                  >
                    {todayPlan.priority.done ? 'Concluída' : 'Concluir'}
                  </button>
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={breaking}
                    onClick={() => void handleBreakPriority()}
                    className="h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
                  >
                    {breaking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
                    <span>Quebrar em microetapas</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openMentorWithStuckTask(todayPlan.priority!.title)}
                    className="h-10 px-4 rounded-lg border border-hairline text-xs font-medium text-ink cursor-pointer"
                  >
                    Destravar com mentor
                  </button>
                </div>
              </>
            ) : (
              <p className="text-sm text-secondary-ink">
                Nenhuma prioridade definida ainda. Volte à aba Manhã para escolher seu único foco.
              </p>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-ink">
              Reorganizar o ritmo sem culpa
            </h2>
            <p className="text-xs text-secondary-ink">
              Se o dia saiu do trilho, ajuste o modo operacional em vez de abandonar tudo.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              {(['normal', 'dificil', 'recuperacao'] as TdahMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => void setTdahMode(m)}
                  className={`p-4 rounded-xl text-left border transition-colors cursor-pointer space-y-1 ${
                    profile.tdahMode === m
                      ? 'surface-subtle border-[var(--accent-fill)]'
                      : 'surface-card hover:bg-black/[0.02] dark:hover:bg-white/[0.02]'
                  }`}
                >
                  <p className="text-sm font-semibold text-ink">{TDAH_MODE_META[m].label}</p>
                  <p className="text-xs text-muted-ink leading-relaxed">
                    {TDAH_MODE_META[m].summary}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === 'noite' && (
        <section className="space-y-5">
          <p className="text-sm text-secondary-ink">
            Revisão curta e sem culpa. Feche o dia com clareza para começar amanhã sem ruído.
          </p>

          {[
            {
              label: 'O que consegui executar?',
              value: eveningDone,
              onChange: setEveningDone,
              placeholder: 'Registre entregas reais, mesmo pequenas.',
            },
            {
              label: 'O que ficou pendente?',
              value: eveningPending,
              onChange: setEveningPending,
              placeholder: 'Fatos objetivos, sem julgamento.',
            },
            {
              label: 'O que aprendi hoje?',
              value: eveningLearned,
              onChange: setEveningLearned,
              placeholder: 'Um padrão, erro evitável ou percepção útil.',
            },
            {
              label: 'O que preciso ajustar amanhã?',
              value: eveningAdjustment,
              onChange: setEveningAdjustment,
              placeholder: 'Uma mudança prática para reduzir fricção amanhã.',
            },
          ].map((field) => (
            <div key={field.label} className="space-y-1.5">
              <label className="text-sm font-medium text-ink block">{field.label}</label>
              <textarea
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                rows={2}
                placeholder={field.placeholder}
                className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
              />
            </div>
          ))}

          <div className="pt-2">
            <button
              type="button"
              onClick={() => void saveEvening()}
              className="btn-accent h-11 px-6 rounded-lg text-sm font-semibold cursor-pointer"
            >
              Fechar o dia
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
