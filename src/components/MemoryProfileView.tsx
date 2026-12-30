import { useState } from 'react';
import {
  Copy,
  Download,
  LogOut,
  Moon,
  Pencil,
  Plus,
  Search,
  Sun,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  APP_IDENTITY,
  CONFRONTATION_META,
  INTELLECTUAL_LIBRARY,
  MEMORY_CATEGORY_LABELS,
  MEMORY_TYPE_LABELS,
} from '../lib/domain';
import {
  buildFullMasterPromptWithMemory,
  buildPortableMarkdown,
  triggerFileDownload,
} from '../lib/exportContext';
import type { ConfrontationLevel, MemoryCategory, MemoryEntry, MemoryType } from '../lib/types';

type SubTab = 'memoria' | 'identidade' | 'biblioteca' | 'portabilidade';

export function MemoryProfileView() {
  const {
    profile,
    todayPlan,
    habits,
    dimensions,
    memories,
    reviews,
    theme,
    toggleTheme,
    setConfrontationLevel,
    addMemoryItem,
    editMemoryItem,
    deleteMemoryItem,
    signOutUser,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<SubTab>('memoria');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<MemoryType | 'all'>('all');

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<MemoryEntry | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<MemoryType>('fato');
  const [category, setCategory] = useState<MemoryCategory>('perfil');

  const filtered = memories.filter((m) => {
    const matchesType = typeFilter === 'all' || m.type === typeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q || m.title.toLowerCase().includes(q) || m.content.toLowerCase().includes(q);
    return matchesType && matchesSearch;
  });

  const openNew = () => {
    setEditing(null);
    setTitle('');
    setContent('');
    setType('fato');
    setCategory('perfil');
    setShowForm(true);
  };

  const openEdit = (m: MemoryEntry) => {
    setEditing(m);
    setTitle(m.title);
    setContent(m.content);
    setType(m.type);
    setCategory(m.category);
    setShowForm(true);
  };

  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    if (editing) {
      await editMemoryItem({ ...editing, title, content, type, category });
    } else {
      await addMemoryItem({ title, content, type, category, source: 'usuario' });
    }
    setShowForm(false);
    setEditing(null);
  };

  const buildBundle = () => ({
    exportedAt: new Date().toISOString(),
    system: APP_IDENTITY.name,
    profile,
    todayPlan,
    habits,
    dimensions,
    memories,
    reviews,
  });

  const handleDownloadJson = () => {
    triggerFileDownload(
      'shaq-os-2027-backup.json',
      JSON.stringify(buildBundle(), null, 2),
      'application/json'
    );
    showToast('Backup JSON baixado.');
  };

  const handleDownloadMarkdown = () => {
    triggerFileDownload(
      'shaq-os-2027-contexto.md',
      buildPortableMarkdown(buildBundle()),
      'text/markdown;charset=utf-8'
    );
    showToast('Contexto Markdown baixado para uso em qualquer IA.');
  };

  const handleCopyMasterPrompt = async () => {
    const prompt = buildFullMasterPromptWithMemory(buildBundle());
    try {
      await navigator.clipboard.writeText(prompt);
      showToast('Prompt mestre + memória copiado.');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  };

  return (
    <div className="max-w-4xl space-y-8">
      <header className="space-y-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            Memória e perfil
          </h1>
          <p className="text-sm text-secondary-ink">
            Controle total sobre tudo o que o mentor sabe, sua identidade, referências e portabilidade.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg surface-subtle w-fit">
          {(
            [
              { id: 'memoria', label: 'Memória' },
              { id: 'identidade', label: 'Identidade' },
              { id: 'biblioteca', label: 'Biblioteca' },
              { id: 'portabilidade', label: 'Multi-IA' },
            ] as Array<{ id: SubTab; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[38px] px-3.5 rounded-md text-xs font-medium whitespace-nowrap cursor-pointer ${
                tab === t.id
                  ? 'bg-[var(--bg-surface)] text-ink shadow-sm'
                  : 'text-muted-ink hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      {tab === 'memoria' && (
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between">
            <div className="flex flex-1 gap-2">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-muted-ink absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar memória..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg surface-card text-sm text-ink placeholder:text-muted-ink focus:outline-none"
                />
              </div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as MemoryType | 'all')}
                className="h-10 px-3 rounded-lg surface-card text-xs text-ink focus:outline-none"
              >
                <option value="all">Todos os tipos</option>
                {(Object.keys(MEMORY_TYPE_LABELS) as MemoryType[]).map((t) => (
                  <option key={t} value={t}>
                    {MEMORY_TYPE_LABELS[t]}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={openNew}
              className="btn-accent h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Novo registro</span>
            </button>
          </div>

          {showForm && (
            <form onSubmit={handleSaveMemory} className="surface-card rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-ink">
                  {editing ? 'Editar memória' : 'Adicionar memória'}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs text-muted-ink hover:text-ink cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={140}
                placeholder="Título claro"
                className="w-full h-10 px-3 rounded-lg surface-subtle text-sm text-ink focus:outline-none"
              />
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={3}
                maxLength={4000}
                placeholder="Conteúdo objetivo..."
                className="w-full px-3 py-2.5 rounded-lg surface-subtle text-sm text-ink resize-none focus:outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value as MemoryType)}
                  className="h-10 px-3 rounded-lg surface-subtle text-xs text-ink focus:outline-none"
                >
                  {(Object.keys(MEMORY_TYPE_LABELS) as MemoryType[]).map((t) => (
                    <option key={t} value={t}>
                      {MEMORY_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MemoryCategory)}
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
                Salvar
              </button>
            </form>
          )}

          <div className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
            {filtered.length === 0 && (
              <p className="py-6 text-sm text-muted-ink">
                Nenhum registro encontrado. Conclua o diagnóstico ou adicione fatos, metas e princípios aqui.
              </p>
            )}
            {filtered.map((m) => (
              <article key={m.id} className="py-4 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-xs text-muted-ink">
                      {MEMORY_TYPE_LABELS[m.type]} · {MEMORY_CATEGORY_LABELS[m.category]}
                    </p>
                    <h3 className="text-sm font-semibold text-ink">{m.title}</h3>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(m)}
                      aria-label="Editar memória"
                      className="p-2 text-muted-ink hover:text-ink cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteMemoryItem(m.id)}
                      aria-label="Excluir memória"
                      className="p-2 text-muted-ink hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs text-secondary-ink leading-relaxed whitespace-pre-wrap">
                  {m.content}
                </p>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'identidade' && (
        <section className="space-y-8">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <p className="font-mono text-xs text-accent-ink uppercase tracking-wider">
              Identidade em construção
            </p>
            <h2 className="text-xl font-semibold text-ink">{APP_IDENTITY.archetypeTitle}</h2>
            <p className="text-sm text-secondary-ink">“{APP_IDENTITY.signature}”</p>
            <div className="pt-4 border-t border-hairline grid sm:grid-cols-2 gap-4">
              {APP_IDENTITY.archetypes.map((a) => (
                <div key={a.name} className="space-y-1">
                  <p className="text-sm font-medium text-ink tabular-nums">
                    {a.name} {a.weight > 0 ? `· ${a.weight}%` : '· Secundário'}
                  </p>
                  <p className="text-xs text-muted-ink leading-relaxed">{a.role}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-ink">Intensidade de confronto do mentor</h3>
            <div className="grid sm:grid-cols-3 gap-3">
              {(['equilibrado', 'intenso', 'reflexivo'] as ConfrontationLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => void setConfrontationLevel(lvl)}
                  className={`p-4 rounded-xl text-left border cursor-pointer space-y-1 ${
                    profile?.confrontationLevel === lvl
                      ? 'surface-subtle border-[var(--accent-fill)]'
                      : 'surface-card'
                  }`}
                >
                  <p className="text-xs font-semibold text-ink">{CONFRONTATION_META[lvl].label}</p>
                  <p className="text-xs text-muted-ink leading-relaxed">
                    {CONFRONTATION_META[lvl].description}
                  </p>
                </button>
              ))}
            </div>
          </div>

          {profile?.diagnosisReport && (
            <div className="space-y-4 pt-4 border-t border-hairline">
              <h3 className="text-sm font-semibold text-ink">Último diagnóstico salvo</h3>
              <p className="text-sm text-secondary-ink leading-relaxed">
                {profile.diagnosisReport.identidadeAtual}
              </p>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-ink">Plano estratégico 2027</p>
                <p className="text-xs text-secondary-ink leading-relaxed">
                  {profile.diagnosisReport.planoEstrategico2027}
                </p>
              </div>
              {profile.diagnosisReport.prioridades90Dias.length > 0 && (
                <div className="space-y-1">
                  <p className="text-xs font-medium text-ink">Prioridades 90 dias</p>
                  <ul className="space-y-1 text-xs text-secondary-ink">
                    {profile.diagnosisReport.prioridades90Dias.map((p, i) => (
                      <li key={i}>— {p}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'biblioteca' && (
        <section className="divide-y divide-[var(--border-hairline)] border-t border-b border-hairline">
          {INTELLECTUAL_LIBRARY.map((b, idx) => (
            <article key={b.title} className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6">
              <span className="font-mono text-xs text-muted-ink tabular-nums shrink-0">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-ink">
                  {b.title} <span className="font-normal text-muted-ink">· {b.author}</span>
                </h2>
                <p className="text-xs text-secondary-ink leading-relaxed">{b.principle}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      {tab === 'portabilidade' && (
        <section className="space-y-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-ink">Usar seu SHAQ OS em qualquer IA</h2>
            <p className="text-sm text-secondary-ink leading-relaxed">
              Exporte sua memória, diagnóstico, dez dimensões, hábitos e revisões para colar ou anexar no ChatGPT, Claude, Gemini, Cursor ou qualquer outro assistente.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => void handleCopyMasterPrompt()}
                className="btn-accent h-11 px-5 rounded-lg text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copiar Prompt Mestre + Memória</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="h-11 px-4 rounded-lg border border-hairline text-xs font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Baixar contexto (.md)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="h-11 px-4 rounded-lg border border-hairline text-xs font-medium text-ink inline-flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Baixar backup (.json)</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 border-t border-hairline">
            <div>
              <p className="text-sm font-medium text-ink">Aparência</p>
              <p className="text-xs text-muted-ink">
                Tema atual: {theme === 'dark' ? 'Escuro (#101114)' : 'Claro (#F1EFE9)'}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleTheme}
              className="h-10 px-4 rounded-lg surface-subtle text-xs font-medium text-ink inline-flex items-center gap-2 self-start cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              <span>{theme === 'dark' ? 'Mudar para claro' : 'Mudar para escuro'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 py-5 border-t border-hairline">
            <div>
              <p className="text-sm font-medium text-ink">{profile?.displayName}</p>
              <p className="text-xs text-muted-ink">{profile?.email}</p>
            </div>
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="h-10 px-4 rounded-lg border border-hairline text-xs font-medium text-secondary-ink hover:text-ink inline-flex items-center gap-2 self-start cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair da conta</span>
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
