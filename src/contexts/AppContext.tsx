import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, testConnection } from '../lib/firebase';
import {
  addMentorMessage,
  computeHabitStreak,
  createHabit,
  createMemory,
  deleteMentorMessage,
  loadHabits,
  loadMemories,
  loadMentorMessages,
  loadOrCreateDailyPlan,
  loadOrCreateUserProfile,
  loadOrSeedDimensions,
  loadReviews,
  markMessageSavedMemory,
  removeHabit,
  removeMemory,
  removeReview,
  saveDailyPlan,
  saveDiagnosisOutcome,
  saveDimension,
  saveReview,
  updateHabit,
  updateMemory,
  updateUserProfile,
} from '../lib/firestoreService';
import { getLocalDateKey } from '../lib/domain';
import type { MentorContextSnapshot } from '../lib/promptCore';
import type {
  ActionItem,
  AppView,
  ConfrontationLevel,
  DailyPlan,
  DiagnosisReport,
  Dimension,
  Habit,
  MemoryCategory,
  MemoryEntry,
  MemoryType,
  MentorMessage,
  MentorMode,
  ReviewEntry,
  TdahMode,
  ThemePreference,
  UserProfile,
} from '../lib/types';

interface ToastState {
  id: number;
  text: string;
  tone?: 'neutral' | 'error';
}

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  dataLoading: boolean;
  syncing: boolean;
  authError: string;
  dataError: string;
  theme: ThemePreference;
  toggleTheme: () => void;
  activeView: AppView;
  setActiveView: (v: AppView) => void;
  stuckTaskPrompt: string | null;
  openMentorWithStuckTask: (title: string) => void;
  clearStuckTaskPrompt: () => void;
  profile: UserProfile | null;
  todayPlan: DailyPlan | null;
  habits: Habit[];
  dimensions: Dimension[];
  memories: MemoryEntry[];
  mentorMessages: MentorMessage[];
  diagnosisMessages: MentorMessage[];
  reviews: ReviewEntry[];
  toast: ToastState | null;
  showToast: (text: string, tone?: 'neutral' | 'error') => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  retryLoadData: () => Promise<void>;
  setTdahMode: (mode: TdahMode) => Promise<void>;
  setConfrontationLevel: (level: ConfrontationLevel) => Promise<void>;
  updateTodayPlan: (plan: DailyPlan) => Promise<void>;
  addTaskToToday: (title: string, dimensionId?: string) => Promise<void>;
  addHabitItem: (data: { title: string; dimensionId: string; cue: string }) => Promise<void>;
  toggleHabitToday: (habitId: string) => Promise<void>;
  deleteHabitItem: (habitId: string) => Promise<void>;
  updateDimensionItem: (dim: Dimension) => Promise<void>;
  addMemoryItem: (input: {
    title: string;
    content: string;
    type: MemoryType;
    category: MemoryCategory;
    dimensionId?: string;
    source: 'usuario' | 'mentor' | 'diagnostico';
  }) => Promise<MemoryEntry | null>;
  editMemoryItem: (entry: MemoryEntry) => Promise<void>;
  deleteMemoryItem: (id: string) => Promise<void>;
  appendMessage: (input: {
    session: 'mentor' | 'diagnostico';
    role: 'user' | 'model';
    content: string;
    mode: MentorMode;
  }) => Promise<MentorMessage | null>;
  linkMessageMemory: (messageId: string, memoryId: string, session: 'mentor' | 'diagnostico') => Promise<void>;
  clearDiagnosisSession: () => Promise<void>;
  completeDiagnosis: (
    report: DiagnosisReport,
    suggestedMemories: Array<{ title: string; content: string; type: MemoryType; category: MemoryCategory }>
  ) => Promise<void>;
  upsertReview: (entry: Omit<ReviewEntry, 'id' | 'ownerId'>, existingId?: string) => Promise<ReviewEntry | null>;
  deleteReviewItem: (id: string) => Promise<void>;
  buildContextSnapshot: (sessionType?: 'mentor' | 'diagnostico', stuckTaskTitle?: string) => MentorContextSnapshot;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authError, setAuthError] = useState('');
  const [dataError, setDataError] = useState('');
  const [theme, setTheme] = useState<ThemePreference>(() => {
    try {
      const saved = localStorage.getItem('shaq-theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });

  const [activeView, setActiveView] = useState<AppView>('hoje');
  const [stuckTaskPrompt, setStuckTaskPrompt] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [todayPlan, setTodayPlan] = useState<DailyPlan | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [dimensions, setDimensions] = useState<Dimension[]>([]);
  const [memories, setMemories] = useState<MemoryEntry[]>([]);
  const [mentorMessages, setMentorMessages] = useState<MentorMessage[]>([]);
  const [diagnosisMessages, setDiagnosisMessages] = useState<MentorMessage[]>([]);
  const [reviews, setReviews] = useState<ReviewEntry[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((text: string, tone: 'neutral' | 'error' = 'neutral') => {
    const id = Date.now();
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3200);
  }, []);

  // Sync Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('shaq-theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  // Startup connection check
  useEffect(() => {
    testConnection();
  }, []);

  const loadUserData = useCallback(async (firebaseUser: User) => {
    setDataLoading(true);
    setDataError('');
    try {
      const loadedProfile = await loadOrCreateUserProfile(
        firebaseUser.uid,
        firebaseUser.displayName || 'Construtor',
        firebaseUser.email || '',
        theme
      );
      setProfile(loadedProfile);
      if (loadedProfile.theme === 'dark' || loadedProfile.theme === 'light') {
        setTheme(loadedProfile.theme);
      }

      const [dims, plan, hList, mList, mentorMsgs, diagMsgs, rList] = await Promise.all([
        loadOrSeedDimensions(firebaseUser.uid),
        loadOrCreateDailyPlan(firebaseUser.uid, getLocalDateKey(), loadedProfile.tdahMode),
        loadHabits(firebaseUser.uid),
        loadMemories(firebaseUser.uid),
        loadMentorMessages(firebaseUser.uid, 'mentor'),
        loadMentorMessages(firebaseUser.uid, 'diagnostico'),
        loadReviews(firebaseUser.uid),
      ]);

      setDimensions(dims);
      setTodayPlan(plan);
      setHabits(hList);
      setMemories(mList);
      setMentorMessages(mentorMsgs);
      setDiagnosisMessages(diagMsgs);
      setReviews(rList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao carregar seus dados.';
      setDataError(msg);
    } finally {
      setDataLoading(false);
    }
  }, [theme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void loadUserData(firebaseUser);
      } else {
        setProfile(null);
        setTodayPlan(null);
        setHabits([]);
        setDimensions([]);
        setMemories([]);
        setMentorMessages([]);
        setDiagnosisMessages([]);
        setReviews([]);
      }
    });
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retryLoadData = useCallback(async () => {
    if (user) await loadUserData(user);
  }, [user, loadUserData]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('popup-closed-by-user')) {
        setAuthError('Login cancelado antes de concluir.');
      } else if (raw.includes('popup-blocked')) {
        setAuthError('O navegador bloqueou a janela de login. Permita pop-ups e tente novamente.');
      } else {
        setAuthError('Não foi possível entrar com Google. Tente novamente.');
      }
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setActiveView('hoje');
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next: ThemePreference = prev === 'dark' ? 'light' : 'dark';
      if (user) {
        void updateUserProfile(user.uid, { theme: next }).catch(() => {});
        setProfile((p) => (p ? { ...p, theme: next } : p));
      }
      return next;
    });
  }, [user]);

  const setTdahMode = useCallback(
    async (mode: TdahMode) => {
      if (!user || !profile) return;
      setSyncing(true);
      const prevProfile = profile;
      const prevPlan = todayPlan;
      setProfile({ ...profile, tdahMode: mode });
      if (todayPlan) setTodayPlan({ ...todayPlan, mode });
      try {
        await updateUserProfile(user.uid, { tdahMode: mode });
        if (todayPlan) {
          await saveDailyPlan(user.uid, { ...todayPlan, mode });
        }
        showToast(
          mode === 'normal'
            ? 'Modo Normal ativado.'
            : mode === 'dificil'
              ? 'Modo Difícil ativado. Foco no mínimo essencial.'
              : 'Modo Recuperação ativado. Um passo simples por vez.'
        );
      } catch {
        setProfile(prevProfile);
        setTodayPlan(prevPlan);
        showToast('Erro ao salvar modo TDAH.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, profile, todayPlan, showToast]
  );

  const setConfrontationLevel = useCallback(
    async (level: ConfrontationLevel) => {
      if (!user || !profile) return;
      setSyncing(true);
      setProfile({ ...profile, confrontationLevel: level });
      try {
        await updateUserProfile(user.uid, { confrontationLevel: level });
        showToast('Postura do mentor atualizada.');
      } catch {
        showToast('Erro ao salvar preferência.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, profile, showToast]
  );

  const updateTodayPlan = useCallback(
    async (plan: DailyPlan) => {
      if (!user) return;
      setSyncing(true);
      setTodayPlan(plan);
      try {
        await saveDailyPlan(user.uid, plan);
      } catch {
        showToast('Erro ao sincronizar plano de hoje.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const addTaskToToday = useCallback(
    async (title: string, dimensionId = '02') => {
      if (!user || !todayPlan) return;
      const newItem: ActionItem = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        title: title.trim().slice(0, 140),
        dimensionId,
        done: false,
        steps: [],
      };
      if (!todayPlan.priority) {
        await updateTodayPlan({ ...todayPlan, priority: newItem });
        showToast('Definido como prioridade principal de hoje.');
      } else if (todayPlan.commitments.length < 3) {
        await updateTodayPlan({
          ...todayPlan,
          commitments: [...todayPlan.commitments, newItem],
        });
        showToast('Adicionado aos compromissos de hoje.');
      } else {
        showToast('Você já tem 1 prioridade e 3 compromissos hoje. Conclua ou substitua um deles.', 'error');
      }
    },
    [user, todayPlan, updateTodayPlan, showToast]
  );

  const addHabitItem = useCallback(
    async (data: { title: string; dimensionId: string; cue: string }) => {
      if (!user) return;
      setSyncing(true);
      try {
        const created = await createHabit(user.uid, data);
        setHabits((prev) => [...prev, created]);
        showToast('Hábito essencial adicionado.');
      } catch {
        showToast('Erro ao criar hábito.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const toggleHabitToday = useCallback(
    async (habitId: string) => {
      if (!user) return;
      const target = habits.find((h) => h.id === habitId);
      if (!target) return;
      const todayKey = getLocalDateKey();
      const already = target.completedDates.includes(todayKey);
      const nextDates = already
        ? target.completedDates.filter((d) => d !== todayKey)
        : [...target.completedDates, todayKey].slice(-60);
      const nextHabit: Habit = {
        ...target,
        completedDates: nextDates,
        streak: computeHabitStreak(nextDates),
      };
      setHabits((prev) => prev.map((h) => (h.id === habitId ? nextHabit : h)));
      try {
        await updateHabit(user.uid, nextHabit);
      } catch {
        setHabits((prev) => prev.map((h) => (h.id === habitId ? target : h)));
        showToast('Erro ao atualizar hábito.', 'error');
      }
    },
    [user, habits, showToast]
  );

  const deleteHabitItem = useCallback(
    async (habitId: string) => {
      if (!user) return;
      const prev = habits;
      setHabits((list) => list.filter((h) => h.id !== habitId));
      try {
        await removeHabit(user.uid, habitId);
        showToast('Hábito removido.');
      } catch {
        setHabits(prev);
        showToast('Erro ao remover hábito.', 'error');
      }
    },
    [user, habits, showToast]
  );

  const updateDimensionItem = useCallback(
    async (dim: Dimension) => {
      if (!user) return;
      setSyncing(true);
      setDimensions((prev) => prev.map((d) => (d.code === dim.code ? dim : d)));
      try {
        await saveDimension(user.uid, dim);
        showToast(`${dim.code}. ${dim.title} atualizada.`);
      } catch {
        showToast('Erro ao salvar dimensão.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const addMemoryItem = useCallback(
    async (input: {
      title: string;
      content: string;
      type: MemoryType;
      category: MemoryCategory;
      dimensionId?: string;
      source: 'usuario' | 'mentor' | 'diagnostico';
    }) => {
      if (!user) return null;
      setSyncing(true);
      try {
        const created = await createMemory(user.uid, input);
        setMemories((prev) => [created, ...prev]);
        showToast('Salvo na memória persistente.');
        return created;
      } catch {
        showToast('Erro ao salvar memória.', 'error');
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const editMemoryItem = useCallback(
    async (entry: MemoryEntry) => {
      if (!user) return;
      setSyncing(true);
      setMemories((prev) => prev.map((m) => (m.id === entry.id ? entry : m)));
      try {
        await updateMemory(user.uid, entry);
        showToast('Memória atualizada.');
      } catch {
        showToast('Erro ao editar memória.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const deleteMemoryItem = useCallback(
    async (id: string) => {
      if (!user) return;
      const prev = memories;
      setMemories((list) => list.filter((m) => m.id !== id));
      try {
        await removeMemory(user.uid, id);
        showToast('Memória excluída.');
      } catch {
        setMemories(prev);
        showToast('Erro ao excluir memória.', 'error');
      }
    },
    [user, memories, showToast]
  );

  const appendMessage = useCallback(
    async (input: {
      session: 'mentor' | 'diagnostico';
      role: 'user' | 'model';
      content: string;
      mode: MentorMode;
    }) => {
      if (!user) return null;
      try {
        const saved = await addMentorMessage(user.uid, input);
        if (input.session === 'mentor') {
          setMentorMessages((prev) => [...prev, saved]);
        } else {
          setDiagnosisMessages((prev) => [...prev, saved]);
        }
        return saved;
      } catch {
        showToast('Erro ao salvar mensagem.', 'error');
        return null;
      }
    },
    [user, showToast]
  );

  const linkMessageMemory = useCallback(
    async (messageId: string, memoryId: string, session: 'mentor' | 'diagnostico') => {
      if (!user) return;
      await markMessageSavedMemory(user.uid, messageId, memoryId);
      const patch = (list: MentorMessage[]) =>
        list.map((m) => (m.id === messageId ? { ...m, savedMemoryId: memoryId } : m));
      if (session === 'mentor') setMentorMessages(patch);
      else setDiagnosisMessages(patch);
    },
    [user]
  );

  const clearDiagnosisSession = useCallback(async () => {
    if (!user) return;
    setSyncing(true);
    try {
      for (const msg of diagnosisMessages) {
        await deleteMentorMessage(user.uid, msg.id);
      }
      setDiagnosisMessages([]);
      await updateUserProfile(user.uid, { diagnosisCompleted: false, diagnosisStep: 0 });
      setProfile((p) => (p ? { ...p, diagnosisCompleted: false, diagnosisStep: 0 } : p));
    } catch {
      showToast('Erro ao reiniciar entrevista.', 'error');
    } finally {
      setSyncing(false);
    }
  }, [user, diagnosisMessages, showToast]);

  const completeDiagnosis = useCallback(
    async (
      report: DiagnosisReport,
      suggestedMemories: Array<{ title: string; content: string; type: MemoryType; category: MemoryCategory }>
    ) => {
      if (!user) return;
      setSyncing(true);
      try {
        const createdMemories = await saveDiagnosisOutcome(user.uid, report, suggestedMemories);
        setProfile((p) =>
          p
            ? {
                ...p,
                diagnosisCompleted: true,
                diagnosisReport: report,
                activeVision: report.planoEstrategico2027,
              }
            : p
        );
        if (createdMemories.length > 0) {
          setMemories((prev) => [...createdMemories, ...prev]);
        }
        showToast('Diagnóstico concluído e salvo na memória.');
      } catch {
        showToast('Erro ao salvar diagnóstico.', 'error');
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const upsertReview = useCallback(
    async (entry: Omit<ReviewEntry, 'id' | 'ownerId'>, existingId?: string) => {
      if (!user) return null;
      setSyncing(true);
      try {
        const saved = await saveReview(user.uid, entry, existingId);
        setReviews((prev) => {
          const exists = prev.some((r) => r.id === saved.id);
          if (exists) return prev.map((r) => (r.id === saved.id ? saved : r));
          return [saved, ...prev];
        });
        showToast('Revisão salva.');
        return saved;
      } catch {
        showToast('Erro ao salvar revisão.', 'error');
        return null;
      } finally {
        setSyncing(false);
      }
    },
    [user, showToast]
  );

  const deleteReviewItem = useCallback(
    async (id: string) => {
      if (!user) return;
      const prev = reviews;
      setReviews((list) => list.filter((r) => r.id !== id));
      try {
        await removeReview(user.uid, id);
        showToast('Revisão excluída.');
      } catch {
        setReviews(prev);
        showToast('Erro ao excluir revisão.', 'error');
      }
    },
    [user, reviews, showToast]
  );

  const openMentorWithStuckTask = useCallback((title: string) => {
    setStuckTaskPrompt(title);
    setActiveView('mentor');
  }, []);

  const clearStuckTaskPrompt = useCallback(() => setStuckTaskPrompt(null), []);

  const buildContextSnapshot = useCallback(
    (sessionType: 'mentor' | 'diagnostico' = 'mentor', stuckTaskTitle?: string): MentorContextSnapshot => ({
      tdahMode: profile?.tdahMode || 'normal',
      confrontationLevel: profile?.confrontationLevel || 'equilibrado',
      diagnosisCompleted: Boolean(profile?.diagnosisCompleted),
      diagnosisReport: profile?.diagnosisReport || null,
      todayPlan: todayPlan || null,
      habits: habits.map((h) => ({
        title: h.title,
        streak: h.streak,
        dimensionId: h.dimensionId,
        completedDates: h.completedDates,
      })),
      dimensions: dimensions.map((d) => ({
        code: d.code,
        title: d.title,
        score: d.score,
        vision2027: d.vision2027,
      })),
      memories: memories.map((m) => ({
        title: m.title,
        content: m.content,
        type: m.type,
        category: m.category,
      })),
      recentReviews: reviews.slice(0, 3).map((r) => ({
        type: r.type,
        period: r.period,
        learnings: r.learnings,
        patternsDetected: r.patternsDetected,
        nextPriorities: r.nextPriorities,
      })),
      sessionType,
      stuckTaskTitle,
    }),
    [profile, todayPlan, habits, dimensions, memories, reviews]
  );

  return (
    <AppContext.Provider
      value={{
        authReady,
        user,
        dataLoading,
        syncing,
        authError,
        dataError,
        theme,
        toggleTheme,
        activeView,
        setActiveView,
        stuckTaskPrompt,
        openMentorWithStuckTask,
        clearStuckTaskPrompt,
        profile,
        todayPlan,
        habits,
        dimensions,
        memories,
        mentorMessages,
        diagnosisMessages,
        reviews,
        toast,
        showToast,
        signInWithGoogle,
        signOutUser,
        retryLoadData,
        setTdahMode,
        setConfrontationLevel,
        updateTodayPlan,
        addTaskToToday,
        addHabitItem,
        toggleHabitToday,
        deleteHabitItem,
        updateDimensionItem,
        addMemoryItem,
        editMemoryItem,
        deleteMemoryItem,
        appendMessage,
        linkMessageMemory,
        clearDiagnosisSession,
        completeDiagnosis,
        upsertReview,
        deleteReviewItem,
        buildContextSnapshot,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de AppProvider');
  return ctx;
}
