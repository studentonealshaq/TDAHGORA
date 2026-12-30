import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { AuthScreen } from './components/AuthScreen';
import { DimensionsView } from './components/DimensionsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MemoryProfileView } from './components/MemoryProfileView';
import { MentorView } from './components/MentorView';
import { OnboardingDiagnosis } from './components/OnboardingDiagnosis';
import { ReviewsView } from './components/ReviewsView';
import { RoutineView } from './components/RoutineView';
import { TodayView } from './components/TodayView';
import { AppProvider, useApp } from './contexts/AppContext';

function WorkspaceRouter() {
  const {
    authReady,
    user,
    dataLoading,
    dataError,
    retryLoadData,
    profile,
    activeView,
    clearDiagnosisSession,
  } = useApp();

  const [showDiagnosisOverride, setShowDiagnosisOverride] = useState(false);
  const [skippedOnboarding, setSkippedOnboarding] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-dvh surface-canvas flex items-center justify-center">
        <Loader2 className="w-5 h-5 animate-spin text-muted-ink" />
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (dataLoading && !profile) {
    return (
      <div className="min-h-dvh surface-canvas flex flex-col items-center justify-center gap-3 p-6">
        <Loader2 className="w-5 h-5 animate-spin text-accent-ink" />
        <p className="text-xs text-muted-ink">Carregando seu centro de comando...</p>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="min-h-dvh surface-canvas flex items-center justify-center p-6">
        <div className="max-w-md w-full surface-card rounded-2xl p-6 space-y-4">
          <h1 className="text-lg font-semibold text-ink">Falha ao sincronizar dados</h1>
          <p className="text-xs text-secondary-ink leading-relaxed break-words">{dataError}</p>
          <button
            type="button"
            onClick={() => void retryLoadData()}
            className="btn-accent h-10 px-5 rounded-lg text-xs font-semibold cursor-pointer"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  // First-experience flow: show exact opening quote & first diagnosis question if not yet completed
  const mustShowDiagnosis =
    showDiagnosisOverride || (profile && !profile.diagnosisCompleted && !skippedOnboarding);

  return (
    <AppShell>
      {mustShowDiagnosis ? (
        <OnboardingDiagnosis
          onSkip={() => {
            setShowDiagnosisOverride(false);
            setSkippedOnboarding(true);
          }}
        />
      ) : (
        <>
          {activeView === 'hoje' && <TodayView />}
          {activeView === 'rotina' && <RoutineView />}
          {activeView === 'mentor' && (
            <MentorView
              onOpenDiagnosis={() => {
                if (profile?.diagnosisCompleted) {
                  void clearDiagnosisSession().then(() => setShowDiagnosisOverride(true));
                } else {
                  setShowDiagnosisOverride(true);
                }
              }}
            />
          )}
          {activeView === 'dimensoes' && <DimensionsView />}
          {activeView === 'revisoes' && <ReviewsView />}
          {activeView === 'memoria' && <MemoryProfileView />}
        </>
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <WorkspaceRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
