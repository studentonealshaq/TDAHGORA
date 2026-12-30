import { useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DIMENSION_TEMPLATES, getLocalDateKey } from '../lib/domain';
import type { Dimension } from '../lib/types';

export function DimensionsView() {
  const { dimensions, habits, updateDimensionItem } = useApp();
  const [selectedCode, setSelectedCode] = useState<string>('01');
  const [draft, setDraft] = useState<Dimension | null>(null);
  const [newObj, setNewObj] = useState('');
  const [newAction, setNewAction] = useState('');
  const [reviewNote, setReviewNote] = useState('');

  const activeDim = dimensions.find((d) => d.code === selectedCode) || dimensions[0] || null;
  const activeTemplate = DIMENSION_TEMPLATES.find((t) => t.code === activeDim?.code);

  useEffect(() => {
    if (activeDim) {
      setDraft(activeDim);
      setReviewNote(activeDim.lastReviewNote || '');
    }
  }, [activeDim?.code, activeDim?.updatedAt]);

  if (!draft || !activeDim) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 surface-subtle rounded-lg" />
        <div className="h-64 w-full surface-subtle rounded-2xl" />
      </div>
    );
  }

  const linkedHabits = habits.filter((h) => h.dimensionId === draft.code);

  const handleSave = async () => {
    await updateDimensionItem(draft);
  };

  const handleAddObjective = async () => {
    const text = newObj.trim();
    if (!text || draft.objectives.length >= 12) return;
    setNewObj('');
    const next: Dimension = {
      ...draft,
      objectives: [
        ...draft.objectives,
        { id: `${Date.now().toString(36)}`, text, done: false },
      ],
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  const handleToggleObj = async (id: string) => {
    const next: Dimension = {
      ...draft,
      objectives: draft.objectives.map((o) => (o.id === id ? { ...o, done: !o.done } : o)),
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  const handleRemoveObj = async (id: string) => {
    const next: Dimension = {
      ...draft,
      objectives: draft.objectives.filter((o) => o.id !== id),
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  const handleAddAction = async () => {
    const text = newAction.trim();
    if (!text || draft.actions.length >= 12) return;
    setNewAction('');
    const next: Dimension = {
      ...draft,
      actions: [...draft.actions, text],
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  const handleRemoveAction = async (idx: number) => {
    const next: Dimension = {
      ...draft,
      actions: draft.actions.filter((_, i) => i !== idx),
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  const handleRecordReview = async () => {
    const note = reviewNote.trim();
    if (!note) return;
    const today = getLocalDateKey();
    const next: Dimension = {
      ...draft,
      lastReviewNote: note,
      lastReviewDate: today,
      history: [
        {
          id: `${Date.now().toString(36)}`,
          date: today,
          note,
          score: draft.score,
        },
        ...draft.history,
      ].slice(0, 20),
    };
    setDraft(next);
    await updateDimensionItem(next);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-1 border-b border-hairline pb-5">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
          Dez dimensões da vida
        </h1>
        <p className="text-sm text-secondary-ink">
          Cada módulo alimenta diretamente o contexto estratégico do seu mentor.
        </p>
      </header>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Clean Typographic Index (01..10) */}
        <nav
          aria-label="Índice das dez dimensões"
          className="lg:col-span-4 divide-y divide-[var(--border-hairline)] border-t border-b border-hairline"
        >
          {dimensions.map((d) => {
            const active = d.code === selectedCode;
            return (
              <button
                key={d.code}
                type="button"
                onClick={() => setSelectedCode(d.code)}
                className={`w-full py-3.5 px-3 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer min-h-[48px] ${
                  active ? 'surface-subtle text-ink font-semibold' : 'text-secondary-ink hover:text-ink'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      active ? 'text-accent-ink' : 'text-muted-ink'
                    }`}
                  >
                    {d.code}
                  </span>
                  <span className="text-sm truncate">{d.title}</span>
                </div>
                <span className="font-mono text-xs text-muted-ink tabular-nums shrink-0">
                  {d.score}/10
                </span>
              </button>
            );
          })}
        </nav>

        {/* Active Dimension Detail Workspace */}
        <section className="lg:col-span-8 space-y-8">
          <div className="space-y-2">
            <p className="font-mono text-xs text-accent-ink tabular-nums">
              Dimensão {draft.code}
            </p>
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
              {draft.title}
            </h2>
            {activeTemplate && (
              <p className="text-xs text-muted-ink">
                {activeTemplate.focusAreas.join(' · ')}
              </p>
            )}
            {draft.code === '03' && (
              <p className="text-xs text-secondary-ink pt-1">
                Nota: o sistema não faz diagnósticos médicos nem recomenda alterações de medicamentos. Procure acompanhamento profissional quando necessário.
              </p>
            )}
          </div>

          {/* Score & Vision */}
          <div className="surface-card rounded-2xl p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <label className="text-sm font-medium text-ink">
                  Estado atual ({draft.metricLabel})
                </label>
                <span className="font-mono text-lg font-semibold text-accent-ink tabular-nums">
                  {draft.score}/10
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={draft.score}
                onChange={(e) => setDraft({ ...draft, score: Number(e.target.value) })}
                className="w-full accent-[var(--accent-fill)] cursor-pointer"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-ink block">
                Visão até dezembro de 2027
              </label>
              <textarea
                value={draft.vision2027}
                onChange={(e) => setDraft({ ...draft, vision2027: e.target.value })}
                rows={3}
                placeholder="Descreva o padrão real que você está construindo nesta área..."
                className="w-full surface-subtle rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-muted-ink block">Indicador principal</label>
              <input
                type="text"
                value={draft.metricLabel}
                onChange={(e) => setDraft({ ...draft, metricLabel: e.target.value })}
                maxLength={240}
                className="w-full h-10 surface-subtle rounded-lg px-3.5 text-sm text-ink focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => void handleSave()}
              className="btn-accent h-10 px-5 rounded-lg text-xs font-semibold cursor-pointer"
            >
              Salvar dimensão
            </button>
          </div>

          {/* Objectives & Actions */}
          <div className="grid sm:grid-cols-2 gap-8">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">Objetivos ativos</h3>
              <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
                {draft.objectives.length === 0 && (
                  <p className="py-3 text-xs text-muted-ink">Nenhum objetivo cadastrado.</p>
                )}
                {draft.objectives.map((o) => (
                  <div key={o.id} className="py-2.5 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleToggleObj(o.id)}
                      className={`min-w-[20px] min-h-[20px] rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                        o.done
                          ? 'bg-[var(--accent-fill)] border-[var(--accent-fill)] text-[var(--accent-ink)]'
                          : 'border-hairline'
                      }`}
                    >
                      {o.done && <Check className="w-3 h-3 stroke-[2.5]" />}
                    </button>
                    <span className={`flex-1 text-xs ${o.done ? 'line-through text-muted-ink' : 'text-ink'}`}>
                      {o.text}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveObj(o.id)}
                      aria-label="Excluir objetivo"
                      className="text-muted-ink hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newObj}
                  onChange={(e) => setNewObj(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddObjective();
                    }
                  }}
                  placeholder="Novo objetivo..."
                  className="flex-1 h-9 px-3 rounded-lg surface-card text-xs text-ink placeholder:text-muted-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddObjective()}
                  className="h-9 px-3 rounded-lg surface-subtle text-ink cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-ink">Ações práticas</h3>
              <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
                {draft.actions.length === 0 && (
                  <p className="py-3 text-xs text-muted-ink">Nenhuma ação listada.</p>
                )}
                {draft.actions.map((act, idx) => (
                  <div key={idx} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="text-xs text-ink">{act}</span>
                    <button
                      type="button"
                      onClick={() => void handleRemoveAction(idx)}
                      aria-label="Remover ação"
                      className="text-muted-ink hover:text-red-500 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddAction();
                    }
                  }}
                  placeholder="Nova ação..."
                  className="flex-1 h-9 px-3 rounded-lg surface-card text-xs text-ink placeholder:text-muted-ink focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleAddAction()}
                  className="h-9 px-3 rounded-lg surface-subtle text-ink cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Linked Habits */}
          {linkedHabits.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-hairline">
              <h3 className="text-xs font-mono uppercase tracking-wider text-muted-ink">
                Hábitos vinculados
              </h3>
              <ul className="space-y-1 text-xs text-secondary-ink">
                {linkedHabits.map((h) => (
                  <li key={h.id}>
                    — {h.title} · sequência de {h.streak} dias
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Review & History */}
          <div className="space-y-4 pt-4 border-t border-hairline">
            <h3 className="text-sm font-semibold text-ink">Revisão e histórico desta dimensão</h3>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Registre um avanço, obstáculo ou decisão nesta dimensão..."
                className="flex-1 h-10 px-3.5 rounded-lg surface-card text-sm text-ink placeholder:text-muted-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void handleRecordReview()}
                className="h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink whitespace-nowrap cursor-pointer"
              >
                Registrar no histórico
              </button>
            </div>
            {draft.history.length > 0 && (
              <ul className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
                {draft.history.map((h) => (
                  <li key={h.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs text-ink">{h.note}</span>
                    <span className="font-mono text-xs text-muted-ink tabular-nums shrink-0">
                      {h.date}
                      {typeof h.score === 'number' ? ` · ${h.score}/10` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
