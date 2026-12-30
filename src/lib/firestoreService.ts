import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DIMENSION_TEMPLATES,
  FIELD_LIMITS,
  createInitialDimension,
  getLocalDateKey,
} from './domain';
import { OperationType, db, handleFirestoreError } from './firebase';
import type {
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
} from './types';

function clamp(val: string | undefined | null, max: number): string {
  return (val || '').trim().slice(0, max);
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

// 1. PROFILE
export async function loadOrCreateUserProfile(
  uid: string,
  displayName: string,
  email: string,
  preferredTheme: ThemePreference
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const newProfile: Record<string, unknown> = {
      ownerId: uid,
      displayName: clamp(displayName || 'Construtor', FIELD_LIMITS.TITLE),
      email: clamp(email, FIELD_LIMITS.SHORT_TEXT),
      theme: preferredTheme,
      tdahMode: 'normal',
      confrontationLevel: 'equilibrado',
      diagnosisCompleted: false,
      diagnosisStep: 0,
      activeVision: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, newProfile);
    const createdSnap = await getDoc(ref);
    return createdSnap.data() as UserProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  patch: Partial<
    Pick<
      UserProfile,
      | 'displayName'
      | 'theme'
      | 'tdahMode'
      | 'confrontationLevel'
      | 'diagnosisCompleted'
      | 'diagnosisStep'
      | 'diagnosisReport'
      | 'activeVision'
    >
  >
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const safePatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.displayName !== undefined) safePatch.displayName = clamp(patch.displayName, FIELD_LIMITS.TITLE);
  if (patch.theme !== undefined) safePatch.theme = patch.theme;
  if (patch.tdahMode !== undefined) safePatch.tdahMode = patch.tdahMode;
  if (patch.confrontationLevel !== undefined) safePatch.confrontationLevel = patch.confrontationLevel;
  if (patch.diagnosisCompleted !== undefined) safePatch.diagnosisCompleted = patch.diagnosisCompleted;
  if (patch.diagnosisStep !== undefined) safePatch.diagnosisStep = Math.max(0, Math.min(100, patch.diagnosisStep));
  if (patch.diagnosisReport !== undefined) safePatch.diagnosisReport = patch.diagnosisReport;
  if (patch.activeVision !== undefined) safePatch.activeVision = clamp(patch.activeVision, FIELD_LIMITS.MEDIUM_TEXT);
  try {
    await updateDoc(ref, safePatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// 2. DIMENSIONS (01..10)
export async function loadOrSeedDimensions(uid: string): Promise<Dimension[]> {
  const path = `users/${uid}/dimensions`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(12));
    const snap = await getDocs(q);
    if (snap.empty) {
      const batch = writeBatch(db);
      const seeded: Dimension[] = [];
      for (const tpl of DIMENSION_TEMPLATES) {
        const d = createInitialDimension(uid, tpl);
        seeded.push(d);
        batch.set(doc(db, path, d.code), {
          ownerId: uid,
          code: d.code,
          title: d.title,
          score: d.score,
          metricLabel: d.metricLabel,
          vision2027: d.vision2027,
          objectives: d.objectives,
          actions: d.actions,
          history: d.history,
          lastReviewNote: '',
          lastReviewDate: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return seeded;
    }
    const items = snap.docs.map((d) => ({ ...(d.data() as Dimension), id: d.id }));
    return items.sort((a, b) => a.code.localeCompare(b.code));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveDimension(uid: string, dimension: Dimension): Promise<void> {
  const path = `users/${uid}/dimensions/${dimension.code}`;
  try {
    await updateDoc(doc(db, path), {
      score: Math.max(0, Math.min(10, Number(dimension.score) || 0)),
      metricLabel: clamp(dimension.metricLabel, FIELD_LIMITS.SHORT_TEXT),
      vision2027: clamp(dimension.vision2027, FIELD_LIMITS.MEDIUM_TEXT),
      objectives: dimension.objectives.slice(0, FIELD_LIMITS.MAX_OBJECTIVES).map((o) => ({
        id: o.id || makeId(),
        text: clamp(o.text, FIELD_LIMITS.SHORT_TEXT),
        done: Boolean(o.done),
      })),
      actions: dimension.actions
        .slice(0, FIELD_LIMITS.MAX_ACTIONS)
        .map((a) => clamp(a, FIELD_LIMITS.SHORT_TEXT))
        .filter(Boolean),
      history: dimension.history.slice(0, FIELD_LIMITS.MAX_HISTORY).map((h) => {
        const entry: { id: string; date: string; note: string; score?: number } = {
          id: h.id || makeId(),
          date: clamp(h.date, 20),
          note: clamp(h.note, FIELD_LIMITS.MEDIUM_TEXT),
        };
        if (typeof h.score === 'number') entry.score = h.score;
        return entry;
      }),
      lastReviewNote: clamp(dimension.lastReviewNote, FIELD_LIMITS.MEDIUM_TEXT),
      lastReviewDate: clamp(dimension.lastReviewDate, 20),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// 3. DAILY PLAN
export async function loadOrCreateDailyPlan(
  uid: string,
  dateKey: string = getLocalDateKey(),
  defaultMode: TdahMode = 'normal'
): Promise<DailyPlan> {
  const path = `users/${uid}/daily_plans/${dateKey}`;
  const ref = doc(db, path);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return { ...(snap.data() as DailyPlan), id: snap.id };
    }
    const base: DailyPlan = {
      id: dateKey,
      ownerId: uid,
      date: dateKey,
      mode: defaultMode,
      morningState: '',
      energyLevel: 3,
      priority: null,
      commitments: [],
      eveningDone: '',
      eveningPending: '',
      eveningLearned: '',
      eveningAdjustment: '',
      nextRecommendedAction: '',
    };
    await setDoc(ref, {
      ownerId: uid,
      date: dateKey,
      mode: defaultMode,
      morningState: '',
      energyLevel: 3,
      priority: null,
      commitments: [],
      eveningDone: '',
      eveningPending: '',
      eveningLearned: '',
      eveningAdjustment: '',
      nextRecommendedAction: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return base;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveDailyPlan(uid: string, plan: DailyPlan): Promise<void> {
  const path = `users/${uid}/daily_plans/${plan.date}`;
  const sanitizeAction = (item: NonNullable<DailyPlan['priority']>) => ({
    id: item.id || makeId(),
    title: clamp(item.title, FIELD_LIMITS.TITLE),
    dimensionId: clamp(item.dimensionId || '02', 4),
    done: Boolean(item.done),
    steps: (item.steps || []).slice(0, FIELD_LIMITS.MAX_STEPS).map((s) => ({
      id: s.id || makeId(),
      text: clamp(s.text, FIELD_LIMITS.SHORT_TEXT),
      done: Boolean(s.done),
    })),
  });

  try {
    await updateDoc(doc(db, path), {
      mode: plan.mode,
      morningState: clamp(plan.morningState, FIELD_LIMITS.MEDIUM_TEXT),
      energyLevel: Math.max(1, Math.min(5, Number(plan.energyLevel) || 3)),
      priority: plan.priority ? sanitizeAction(plan.priority) : null,
      commitments: (plan.commitments || []).slice(0, FIELD_LIMITS.MAX_COMMITMENTS).map(sanitizeAction),
      eveningDone: clamp(plan.eveningDone, FIELD_LIMITS.MEDIUM_TEXT),
      eveningPending: clamp(plan.eveningPending, FIELD_LIMITS.MEDIUM_TEXT),
      eveningLearned: clamp(plan.eveningLearned, FIELD_LIMITS.MEDIUM_TEXT),
      eveningAdjustment: clamp(plan.eveningAdjustment, FIELD_LIMITS.MEDIUM_TEXT),
      nextRecommendedAction: clamp(plan.nextRecommendedAction, FIELD_LIMITS.SHORT_TEXT),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// 4. HABITS
export async function loadHabits(uid: string): Promise<Habit[]> {
  const path = `users/${uid}/habits`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as Habit), id: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createHabit(
  uid: string,
  data: { title: string; dimensionId: string; cue: string }
): Promise<Habit> {
  const id = makeId();
  const path = `users/${uid}/habits/${id}`;
  const habit: Habit = {
    id,
    ownerId: uid,
    title: clamp(data.title, FIELD_LIMITS.TITLE),
    dimensionId: clamp(data.dimensionId || '02', 4),
    cue: clamp(data.cue, FIELD_LIMITS.SHORT_TEXT),
    active: true,
    streak: 0,
    completedDates: [],
  };
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      title: habit.title,
      dimensionId: habit.dimensionId,
      cue: habit.cue,
      active: true,
      streak: 0,
      completedDates: [],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return habit;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateHabit(uid: string, habit: Habit): Promise<void> {
  const path = `users/${uid}/habits/${habit.id}`;
  try {
    await updateDoc(doc(db, path), {
      title: clamp(habit.title, FIELD_LIMITS.TITLE),
      dimensionId: clamp(habit.dimensionId || '02', 4),
      cue: clamp(habit.cue, FIELD_LIMITS.SHORT_TEXT),
      active: Boolean(habit.active),
      streak: Math.max(0, Math.min(10000, Number(habit.streak) || 0)),
      completedDates: habit.completedDates.slice(-FIELD_LIMITS.MAX_COMPLETED_DATES),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeHabit(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export function computeHabitStreak(dates: string[]): number {
  const set = new Set(dates);
  let streak = 0;
  const cursor = new Date();
  const todayKey = getLocalDateKey(cursor);
  if (!set.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (set.has(getLocalDateKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
    if (streak > 366) break;
  }
  return streak;
}

// 5. MEMORIES
export async function loadMemories(uid: string): Promise<MemoryEntry[]> {
  const path = `users/${uid}/memories`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ ...(d.data() as MemoryEntry), id: d.id }));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createMemory(
  uid: string,
  input: {
    title: string;
    content: string;
    type: MemoryType;
    category: MemoryCategory;
    dimensionId?: string;
    source: 'usuario' | 'mentor' | 'diagnostico';
  }
): Promise<MemoryEntry> {
  const id = makeId();
  const path = `users/${uid}/memories/${id}`;
  const entry: MemoryEntry = {
    id,
    ownerId: uid,
    title: clamp(input.title, FIELD_LIMITS.TITLE) || 'Registro',
    content: clamp(input.content, FIELD_LIMITS.LONG_TEXT) || '-',
    type: input.type,
    category: input.category,
    dimensionId: clamp(input.dimensionId || '', 4),
    source: input.source,
  };
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      title: entry.title,
      content: entry.content,
      type: entry.type,
      category: entry.category,
      dimensionId: entry.dimensionId,
      source: entry.source,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return entry;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateMemory(uid: string, entry: MemoryEntry): Promise<void> {
  const path = `users/${uid}/memories/${entry.id}`;
  try {
    await updateDoc(doc(db, path), {
      title: clamp(entry.title, FIELD_LIMITS.TITLE),
      content: clamp(entry.content, FIELD_LIMITS.LONG_TEXT),
      type: entry.type,
      category: entry.category,
      dimensionId: clamp(entry.dimensionId || '', 4),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function removeMemory(uid: string, memoryId: string): Promise<void> {
  const path = `users/${uid}/memories/${memoryId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 6. MENTOR MESSAGES
export async function loadMentorMessages(
  uid: string,
  session: 'mentor' | 'diagnostico'
): Promise<MentorMessage[]> {
  const path = `users/${uid}/mentor_messages`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      where('session', '==', session),
      limit(80)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ ...(d.data() as MentorMessage), id: d.id }));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      return ta - tb;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function addMentorMessage(
  uid: string,
  input: {
    session: 'mentor' | 'diagnostico';
    role: 'user' | 'model';
    content: string;
    mode: MentorMode;
  }
): Promise<MentorMessage> {
  const id = makeId();
  const path = `users/${uid}/mentor_messages/${id}`;
  const msg: MentorMessage = {
    id,
    ownerId: uid,
    session: input.session,
    role: input.role,
    content: clamp(input.content, FIELD_LIMITS.MESSAGE_CONTENT) || '...',
    mode: input.mode,
  };
  try {
    await setDoc(doc(db, path), {
      ownerId: uid,
      session: msg.session,
      role: msg.role,
      content: msg.content,
      mode: msg.mode,
      createdAt: serverTimestamp(),
    });
    return msg;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markMessageSavedMemory(
  uid: string,
  messageId: string,
  memoryId: string
): Promise<void> {
  const path = `users/${uid}/mentor_messages/${messageId}`;
  try {
    await updateDoc(doc(db, path), { savedMemoryId: clamp(memoryId, 128) });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteMentorMessage(uid: string, messageId: string): Promise<void> {
  const path = `users/${uid}/mentor_messages/${messageId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// 7. REVIEWS
export async function loadReviews(uid: string): Promise<ReviewEntry[]> {
  const path = `users/${uid}/reviews`;
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ ...(d.data() as ReviewEntry), id: d.id }));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
      return tb - ta;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveReview(
  uid: string,
  entry: Omit<ReviewEntry, 'id' | 'ownerId'>,
  existingId?: string
): Promise<ReviewEntry> {
  const id = existingId || makeId();
  const path = `users/${uid}/reviews/${id}`;
  const payload = {
    ownerId: uid,
    type: entry.type,
    period: clamp(entry.period, 20),
    results: clamp(entry.results, FIELD_LIMITS.LONG_TEXT),
    habitsNote: clamp(entry.habitsNote, FIELD_LIMITS.MEDIUM_TEXT),
    disciplineNote: clamp(entry.disciplineNote, FIELD_LIMITS.MEDIUM_TEXT),
    difficulties: clamp(entry.difficulties, FIELD_LIMITS.MEDIUM_TEXT),
    decisions: clamp(entry.decisions, FIELD_LIMITS.MEDIUM_TEXT),
    learnings: clamp(entry.learnings, FIELD_LIMITS.MEDIUM_TEXT),
    nextPriorities: clamp(entry.nextPriorities, FIELD_LIMITS.MEDIUM_TEXT),
    patternsDetected: clamp(entry.patternsDetected, FIELD_LIMITS.MEDIUM_TEXT),
    aiSynthesis: clamp(entry.aiSynthesis, FIELD_LIMITS.LONG_TEXT),
    dimensionSnapshot: entry.dimensionSnapshot || {},
  };
  try {
    if (existingId) {
      await updateDoc(doc(db, path), {
        results: payload.results,
        habitsNote: payload.habitsNote,
        disciplineNote: payload.disciplineNote,
        difficulties: payload.difficulties,
        decisions: payload.decisions,
        learnings: payload.learnings,
        nextPriorities: payload.nextPriorities,
        patternsDetected: payload.patternsDetected,
        aiSynthesis: payload.aiSynthesis,
        dimensionSnapshot: payload.dimensionSnapshot,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(doc(db, path), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...payload, id };
  } catch (err) {
    handleFirestoreError(err, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeReview(uid: string, reviewId: string): Promise<void> {
  const path = `users/${uid}/reviews/${reviewId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveDiagnosisOutcome(
  uid: string,
  report: DiagnosisReport,
  suggestedMemories: Array<{ title: string; content: string; type: MemoryType; category: MemoryCategory }>
): Promise<MemoryEntry[]> {
  await updateUserProfile(uid, {
    diagnosisCompleted: true,
    diagnosisReport: report,
    activeVision: report.planoEstrategico2027.slice(0, FIELD_LIMITS.MEDIUM_TEXT),
  });
  const created: MemoryEntry[] = [];
  for (const m of suggestedMemories.slice(0, 8)) {
    const saved = await createMemory(uid, {
      title: m.title,
      content: m.content,
      type: m.type,
      category: m.category,
      source: 'diagnostico',
    });
    created.push(saved);
  }
  return created;
}
