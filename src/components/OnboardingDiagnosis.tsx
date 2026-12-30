import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Loader2, Send } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { APP_IDENTITY } from '../lib/domain';
import { generateDiagnosisReport, streamMentorChat } from '../lib/mentorApi';
import type { DiagnosisReport } from '../lib/types';

export function OnboardingDiagnosis({ onSkip }: { onSkip?: () => void }) {
  const {
    profile,
    diagnosisMessages,
    appendMessage,
    completeDiagnosis,
    buildContextSnapshot,
    setActiveView,
    showToast,
  } = useApp();

  const [input, setInput] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [generatingReport, setGeneratingReport] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewReport, setPreviewReport] = useState<DiagnosisReport | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const userTurns = diagnosisMessages.filter((m) => m.role === 'user').length;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [diagnosisMessages.length, streamText]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || streaming) return;
    setErrorMsg('');
    setInput('');

    const history = diagnosisMessages.map((m) => ({ role: m.role, content: m.content }));
    if (history.length === 0) {
      history.push({ role: 'model', content: APP_IDENTITY.firstDiagnosisQuestion });
    }

    await appendMessage({
      session: 'diagnostico',
      role: 'user',
      content: text,
      mode: 'reflexao',
    });

    setStreaming(true);
    setStreamText('');
    let accumulated = '';

    await streamMentorChat(
      {
        message: text,
        history,
        context: buildContextSnapshot('diagnostico'),
      },
      {
        onMode: () => {},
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
          if (accumulated.trim()) {
            void appendMessage({
              session: 'diagnostico',
              role: 'model',
              content: accumulated.trim(),
              mode: 'reflexao',
            });
          }
          setStreamText('');
        },
      }
    );
  };

  const handleGenerateReport = async () => {
    if (userTurns === 0 || generatingReport) return;
    setGeneratingReport(true);
    setErrorMsg('');
    try {
      const transcript = [
        { role: 'model' as const, content: APP_IDENTITY.firstDiagnosisQuestion },
        ...diagnosisMessages.map((m) => ({ role: m.role, content: m.content })),
      ];
      const { report, memoriasSugeridas } = await generateDiagnosisReport(
        transcript,
        buildContextSnapshot('diagnostico')
      );
      await completeDiagnosis(report, memoriasSugeridas);
      setPreviewReport(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao gerar diagnóstico.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setGeneratingReport(false);
    }
  };

  if (previewReport) {
    const r = previewReport!;
    const sections: Array<{ label: string; items?: string[]; text?: string }> = [
      { label: '01. Identidade atual', text: r.identidadeAtual },
      { label: '02. Principais forças', items: r.principaisForcas },
      { label: '03. Pontos cegos', items: r.pontosCegos },
      { label: '04. Padrões que precisam mudar', items: r.padroesParaMudar },
      { label: '05. O que está fazendo errado', items: r.oqueEstaFazendoErrado },
      { label: '06. O que precisa abandonar', items: r.oquePrecisaAbandonar },
      { label: '07. Prioridades para 90 dias', items: r.prioridades90Dias },
      { label: '08. Plano estratégico para 2027', text: r.planoEstrategico2027 },
    ];

    return (
      <div className="max-w-3xl mx-auto space-y-10 py-4">
        <header className="space-y-3 border-b border-hairline pb-6">
          <p className="font-mono text-xs text-accent-ink uppercase tracking-wider">
            Diagnóstico concluído
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink [text-wrap:balance]">
            Retrato estratégico salvo na sua memória
          </h1>
          <p className="text-sm text-secondary-ink leading-relaxed">
            Fatos informados, hipóteses e informações ainda desconhecidas foram separados para manter o mentor honesto com você.
          </p>
        </header>

        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.label} className="space-y-2 border-b border-hairline pb-6">
              <h2 className="text-sm font-semibold text-ink">{s.label}</h2>
              {s.text && (
                <p className="text-sm text-secondary-ink leading-relaxed">{s.text}</p>
              )}
              {s.items && s.items.length > 0 && (
                <ul className="space-y-1.5 text-sm text-secondary-ink">
                  {s.items.map((item, idx) => (
                    <li key={idx} className="leading-relaxed">
                      — {item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          <div className="grid sm:grid-cols-3 gap-6 pt-2">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-ink">Fatos informados</h3>
              <ul className="space-y-1.5 text-xs text-secondary-ink leading-relaxed">
                {r.fatosInformados.map((f, i) => (
                  <li key={i}>— {f}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-ink">Hipóteses do mentor</h3>
              <ul className="space-y-1.5 text-xs text-secondary-ink leading-relaxed">
                {r.hipoteses.map((f, i) => (
                  <li key={i}>— {f}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-ink">Ainda desconhecido</h3>
              <ul className="space-y-1.5 text-xs text-secondary-ink leading-relaxed">
                {r.informacoesDesconhecidas.map((f, i) => (
                  <li key={i}>— {f}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="pt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPreviewReport(null);
              setActiveView('hoje');
            }}
            className="btn-accent h-11 px-6 rounded-lg text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <span>Ir para o centro de comando</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto py-4 sm:py-8 space-y-8">
      <header className="space-y-4">
        <div className="flex items-center justify-between gap-4 text-xs text-muted-ink">
          <span className="font-mono tabular-nums">
            Diagnóstico inicial · {userTurns} {userTurns === 1 ? 'resposta' : 'respostas'}
          </span>
          {onSkip && (
            <button
              type="button"
              onClick={onSkip}
              className="text-secondary-ink hover:text-ink underline underline-offset-4 cursor-pointer whitespace-nowrap"
            >
              Ir para Hoje
            </button>
          )}
        </div>
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight leading-[1.18] text-ink [text-wrap:balance]">
          “{APP_IDENTITY.openingQuote}”
        </h1>
        <p className="text-sm text-secondary-ink leading-relaxed">
          Uma pergunta por vez. Sem questionário longo, sem pressa — responda com sinceridade para que o mentor conheça sua realidade antes de sugerir planos.
        </p>
      </header>

      <div className="space-y-6 border-t border-hairline pt-6">
        {/* Mandatory opening single question */}
        <div className="space-y-1.5">
          <p className="text-xs text-muted-ink">Mentor · Pergunta inicial</p>
          <p className="text-base sm:text-lg font-medium text-ink leading-snug">
            {APP_IDENTITY.firstDiagnosisQuestion}
          </p>
        </div>

        {diagnosisMessages.map((msg) => (
          <div
            key={msg.id}
            className={`space-y-1.5 ${
              msg.role === 'user' ? 'pl-5 border-l border-hairline' : 'pt-2'
            }`}
          >
            <p className="text-xs text-muted-ink">
              {msg.role === 'user' ? 'Você' : 'Mentor'}
            </p>
            <p
              className={`leading-relaxed whitespace-pre-wrap ${
                msg.role === 'user'
                  ? 'text-sm text-secondary-ink'
                  : 'text-base text-ink font-medium'
              }`}
            >
              {msg.content}
            </p>
          </div>
        ))}

        {streaming && (
          <div className="space-y-1.5 pt-2">
            <p className="text-xs text-muted-ink">Mentor</p>
            <p className="text-base text-ink font-medium leading-relaxed whitespace-pre-wrap">
              {streamText || 'Analisando sua resposta...'}
            </p>
          </div>
        )}

        <div ref={endRef} />
      </div>

      {errorMsg && (
        <p className="text-xs text-red-500 dark:text-red-400" role="alert">
          {errorMsg}
        </p>
      )}

      <form onSubmit={handleSend} className="space-y-4 pt-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              void handleSend();
            }
          }}
          rows={3}
          placeholder="Escreva sua resposta aqui..."
          className="w-full surface-card rounded-xl px-4 py-3 text-sm text-ink placeholder:text-muted-ink resize-none focus:outline-none focus:border-[var(--accent-fill)]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={!input.trim() || streaming}
            className="btn-accent h-11 px-5 rounded-lg text-sm font-semibold inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            {streaming ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>Responder</span>
          </button>

          {userTurns >= 2 && (
            <button
              type="button"
              disabled={generatingReport || streaming}
              onClick={() => void handleGenerateReport()}
              className="h-11 px-4 rounded-lg border border-hairline text-xs font-medium text-ink hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-2 disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              {generatingReport ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Check className="w-3.5 h-3.5 text-accent-ink" />
              )}
              <span>
                {generatingReport ? 'Gerando diagnóstico...' : 'Gerar diagnóstico agora'}
              </span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
