import { ArrowRight, Moon, Sun } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { APP_IDENTITY } from '../lib/domain';

export function AuthScreen() {
  const { signInWithGoogle, authError, theme, toggleTheme } = useApp();

  return (
    <div className="min-h-dvh surface-canvas grid lg:grid-cols-2">
      {/* Editorial Content Side */}
      <div className="flex flex-col justify-between p-6 sm:p-10 lg:p-16">
        <div className="flex items-center justify-between gap-4">
          <span className="text-base font-semibold tracking-tight text-ink whitespace-nowrap">
            {APP_IDENTITY.name}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Ativar tema claro' : 'Ativar tema escuro'}
            className="min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center text-secondary-ink hover:text-ink surface-subtle transition-colors cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>

        <main className="my-12 lg:my-0 max-w-lg space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-mono uppercase tracking-wider text-muted-ink">
              {APP_IDENTITY.archetypeTitle} · 2027
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight leading-[1.12] text-ink [text-wrap:balance]">
              “{APP_IDENTITY.openingQuote}”
            </h1>
            <p className="text-base text-secondary-ink leading-relaxed max-w-[48ch]">
              Centro de comando pessoal, mentor estratégico e execução adaptada ao TDAH. Sua memória, diagnóstico, dez dimensões e revisões sincronizados na sua conta Google.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="btn-accent w-full sm:w-auto h-12 px-6 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-3 whitespace-nowrap cursor-pointer"
            >
              <span>Entrar com Google</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            {authError && (
              <p className="text-xs text-red-500 dark:text-red-400" role="alert">
                {authError}
              </p>
            )}
          </div>

          <div className="pt-6 border-t border-hairline flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-ink">
            <span>{APP_IDENTITY.pillars[0]}</span>
            <span aria-hidden="true">·</span>
            <span>{APP_IDENTITY.pillars[1]}</span>
            <span aria-hidden="true">·</span>
            <span>{APP_IDENTITY.pillars[2]}</span>
          </div>
        </main>

        <footer className="text-xs text-muted-ink leading-relaxed">
          {APP_IDENTITY.signature}
        </footer>
      </div>

      {/* Architectural Monochrome Visual Panel */}
      <div className="hidden lg:block relative overflow-hidden bg-[#101114]">
        <img
          src="/src/assets/images/shaq_editorial_arch_1798651556135.jpg"
          alt="Arquitetura minimalista em concreto com feixe de luz diagonal"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover opacity-90"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#101114]/85 via-[#101114]/25 to-transparent" />
        <div className="absolute bottom-12 left-12 right-12 flex items-end justify-between text-[#F1EFE9]">
          <div className="space-y-1 max-w-xs">
            <p className="font-mono text-xs text-[#C7F000] tabular-nums">
              01 — 10
            </p>
            <p className="text-sm text-[#F1EFE9]/85 leading-relaxed">
              Primeiros princípios, alavancagem de longo prazo, cobrança comportamental e regulação emocional.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
