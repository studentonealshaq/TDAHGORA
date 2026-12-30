import { useState } from 'react';
import { Loader2, Trash2, Wand2 } from 'lucide-react';
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../contexts/AppContext';
import { getISOWeekKey, getMonthKey } from '../lib/domain';
import { synthesizeReviewWithAI } from '../lib/mentorApi';

export function ReviewsView() {
  const {
    dimensions,
    habits,
    reviews,
    theme,
    upsertReview,
    deleteReviewItem,
    buildContextSnapshot,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'semanal' | 'mensal'>('semanal');
  const [results, setResults] = useState('');
  const [habitsNote, setHabitsNote] = useState('');
  const [disciplineNote, setDisciplineNote] = useState('');
  const [difficulties, setDifficulties] = useState('');
  const [decisions, setDecisions] = useState('');
  const [learnings, setLearnings] = useState('');
  const [nextPriorities, setNextPriorities] = useState('');
  const [patternsDetected, setPatternsDetected] = useState('');
  const [aiSynthesis, setAiSynthesis] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);

  const currentPeriod = tab === 'semanal' ? getISOWeekKey() : getMonthKey();
  const filteredReviews = reviews.filter((r) => r.type === tab);

  const chartData = dimensions.map((d) => ({
    code: d.code,
    name: `${d.code}. ${d.title}`,
    score: d.score,
  }));

  const handleSynthesize = async () => {
    setGeneratingAI(true);
    try {
      const snapshot: Record<string, number> = {};
      for (const d of dimensions) snapshot[d.code] = d.score;
      const res = await synthesizeReviewWithAI(
        {
          type: tab,
          period: currentPeriod,
          results,
          habitsNote,
          disciplineNote,
          difficulties,
          decisions,
          learnings,
          nextPriorities,
          dimensions: dimensions.map((d) => ({ code: d.code, title: d.title, score: d.score })),
          habits: habits.map((h) => ({ title: h.title, streak: h.streak })),
        },
        buildContextSnapshot('mentor')
      );
      setAiSynthesis(res.synthesis);
      setPatternsDetected(res.patternsDetected);
      if (!nextPriorities.trim() && res.recommendedPriorities.length > 0) {
        setNextPriorities(res.recommendedPriorities.map((p) => `- ${p}`).join('\n'));
      }
      showToast('Síntese estratégica gerada.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erro ao gerar síntese.', 'error');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!results.trim() && !learnings.trim()) {
      showToast('Preencha ao menos os resultados ou aprendizados do ciclo.', 'error');
      return;
    }
    const dimensionSnapshot: Record<string, number> = {};
    for (const d of dimensions) dimensionSnapshot[d.code] = d.score;
    await upsertReview({
      type: tab,
      period: currentPeriod,
      results,
      habitsNote,
      disciplineNote,
      difficulties,
      decisions,
      learnings,
      nextPriorities,
      patternsDetected,
      aiSynthesis,
      dimensionSnapshot,
    });
    setResults('');
    setHabitsNote('');
    setDisciplineNote('');
    setDifficulties('');
    setDecisions('');
    setLearnings('');
    setNextPriorities('');
    setPatternsDetected('');
    setAiSynthesis('');
  };

  const barFill = theme === 'dark' ? '#C7F000' : '#4E6000';
  const axisColor = theme === 'dark' ? '#9EA1A8' : '#565960';

  return (
    <div className="max-w-4xl space-y-8">
      <header className="space-y-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Revisões e evolução
          </h1>
          <p className="text-sm text-secondary-ink">
            Evolução real ao longo dos ciclos, sem métricas artificiais de produtividade.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg surface-subtle">
          <button
            type="button"
            onClick={() => setTab('semanal')}
            className={`min-h-[40px] px-4 rounded-md text-xs font-medium cursor-pointer ${
              tab === 'semanal'
                ? 'bg-[var(--bg-surface)] text-ink shadow-sm'
                : 'text-muted-ink hover:text-ink'
            }`}
          >
            Revisão semanal
          </button>
          <button
            type="button"
            onClick={() => setTab('mensal')}
            className={`min-h-[40px] px-4 rounded-md text-xs font-medium cursor-pointer ${
              tab === 'mensal'
                ? 'bg-[var(--bg-surface)] text-ink shadow-sm'
                : 'text-muted-ink hover:text-ink'
            }`}
          >
            Revisão mensal
          </button>
        </div>
      </header>

      {/* Clean Single Chart on Monthly View */}
      {tab === 'mensal' && chartData.length > 0 && (
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">
              Panorama atual das dez dimensões
            </h2>
            <span className="font-mono text-xs text-muted-ink tabular-nums">
              Ciclo {currentPeriod}
            </span>
          </div>
          <div className="h-[240px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="code"
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 10]}
                  tick={{ fill: axisColor, fontSize: 11, fontFamily: 'IBM Plex Mono' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: theme === 'dark' ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)' }}
                  contentStyle={{
                    backgroundColor: theme === 'dark' ? '#17191E' : '#FAF9F5',
                    border: theme === 'dark' ? '1px solid #282B33' : '1px solid #D6D2C7',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: theme === 'dark' ? '#F1EFE9' : '#101114',
                  }}
                />
                <Bar dataKey="score" radius={[4, 4, 0, 0]} maxBarSize={32}>
                  {chartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.score >= 7 ? barFill : theme === 'dark' ? '#3B3E47' : '#A7A49A'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}

      {/* Composer */}
      <form onSubmit={handleSave} className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">
            Novo registro · {currentPeriod}
          </h2>
          <button
            type="button"
            disabled={generatingAI}
            onClick={() => void handleSynthesize()}
            className="h-9 px-3.5 rounded-lg surface-subtle text-xs font-medium text-ink inline-flex items-center gap-1.5 cursor-pointer"
          >
            {generatingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5 text-accent-ink" />}
            <span>Síntese do mentor</span>
          </button>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-ink block">
              {tab === 'semanal' ? 'Resultados reais da semana' : 'Objetivos alcançados e negligenciados'}
            </label>
            <textarea
              value={results}
              onChange={(e) => setResults(e.target.value)}
              rows={2}
              placeholder="Fatos objetivos: o que avançou de verdade?"
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink block">Hábitos e disciplina</label>
            <textarea
              value={habitsNote}
              onChange={(e) => setHabitsNote(e.target.value)}
              rows={2}
              placeholder="Onde manteve ritmo e onde quebrou?"
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink block">Dificuldades enfrentadas</label>
            <textarea
              value={difficulties}
              onChange={(e) => setDifficulties(e.target.value)}
              rows={2}
              placeholder="Atritos reais, cansaço, distrações..."
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink block">Decisões importantes</label>
            <textarea
              value={decisions}
              onChange={(e) => setDecisions(e.target.value)}
              rows={2}
              placeholder="O que decidiu manter, cortar ou mudar?"
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-ink block">Aprendizados</label>
            <textarea
              value={learnings}
              onChange={(e) => setLearnings(e.target.value)}
              rows={2}
              placeholder="O que ficou mais claro sobre você?"
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label className="text-xs font-medium text-ink block">
              {tab === 'semanal' ? 'Prioridades da próxima semana' : 'Mudanças necessárias e próximo ciclo'}
            </label>
            <textarea
              value={nextPriorities}
              onChange={(e) => setNextPriorities(e.target.value)}
              rows={2}
              placeholder="No máximo 3 frentes claras."
              className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none"
            />
          </div>
        </div>

        {(aiSynthesis || patternsDetected) && (
          <div className="surface-subtle rounded-2xl p-5 space-y-3">
            <p className="font-mono text-xs text-accent-ink uppercase tracking-wider">
              Análise do mentor
            </p>
            {aiSynthesis && <p className="text-sm text-ink leading-relaxed">{aiSynthesis}</p>}
            {patternsDetected && (
              <p className="text-xs text-secondary-ink leading-relaxed">
                Padrões observados: {patternsDetected}
              </p>
            )}
          </div>
        )}

        <button
          type="submit"
          className="btn-accent h-11 px-6 rounded-lg text-sm font-semibold cursor-pointer"
        >
          Salvar revisão {tab}
        </button>
      </form>

      {/* History */}
      <section className="space-y-4 pt-6 border-t border-hairline">
        <h2 className="text-sm font-semibold text-ink">
          Histórico de revisões ({filteredReviews.length})
        </h2>
        {filteredReviews.length === 0 ? (
          <p className="text-xs text-muted-ink">Nenhuma revisão {tab} salva ainda.</p>
        ) : (
          <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
            {filteredReviews.map((rv) => (
              <article key={rv.id} className="py-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-accent-ink tabular-nums">
                    {rv.period}
                  </span>
                  <button
                    type="button"
                    onClick={() => void deleteReviewItem(rv.id)}
                    aria-label="Excluir revisão"
                    className="text-muted-ink hover:text-red-500 p-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {rv.results && <p className="text-sm text-ink leading-relaxed">{rv.results}</p>}
                {rv.learnings && (
                  <p className="text-xs text-secondary-ink leading-relaxed">
                    Aprendizado: {rv.learnings}
                  </p>
                )}
                {rv.aiSynthesis && (
                  <p className="text-xs text-muted-ink leading-relaxed pt-1">
                    Síntese: {rv.aiSynthesis}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
