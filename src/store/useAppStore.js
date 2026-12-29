import { create } from 'zustand';
import {
  loadStorageData,
  createSession,
  saveSessions,
  saveSettings,
  saveSessionDefaults,
  saveSavedTimers,
  splitDeleted,
  DEFAULT_SETTINGS,
  DEFAULT_SESSION_DEFAULTS,
} from '../utils/session';
import { CHANGEABLE, mergeSessions } from '../utils/history';
import { DEFAULT_PLAN, openCheckIn, planAfter } from '../utils/checkIns';
import { mergeCheckIns, saveCheckIns } from '../utils/checkInStorage';
import { cleanLog } from '../utils/sitLog';
import { createManualSession } from '../utils/manualSession';
import { checkAllPresent, downloadMissing } from '../utils/audioDownloader';

const useAppStore = create((set, get) => ({
  sessions: [],
  deletedSessions: [], // only kept so that no history copy brings them back
  streak: { current: 0, longest: 0 },
  settings: { ...DEFAULT_SETTINGS },
  sessionDefaults: { ...DEFAULT_SESSION_DEFAULTS },
  savedTimers: [], // [{ id, name, prepSeconds, meditationTime, startBell, endBell }]
  plan: { ...DEFAULT_PLAN }, // { morning, evening, group }, see src/utils/checkIns.js
  checkIns: [],
  hydrated: false,

  // Meditation CDN download state (transient — not persisted, re-checked on each launch).
  meditationsReady: false,
  meditationsCheckDone: false,
  meditationsStatus: 'idle', // 'idle' | 'checking' | 'downloading' | 'ready' | 'failed'
  meditationsMissingIds: [],
  meditationsFailedIds: [],
  meditationsProgress: {},   // { [id]: 0..1 }
  meditationsCompletedCount: 0,
  meditationsTotalCount: 0,
  meditationsError: null,    // null | 'check' | 'all' | 'some', a text in src/i18n

  // Transient active-session state (not persisted). Shape when non-null:
  // { id, startedAt, prepSec, medSec, isPredefined, startBell, endBell,
  //   pausedAccumMs, pauseStartedAt }
  activeSession: null,

  beginSession: ({ id, startedAt, prepSec, medSec, isPredefined, startBell, endBell }) =>
    set({
      activeSession: {
        id,
        startedAt,
        prepSec,
        medSec,
        isPredefined,
        startBell,
        endBell,
        pausedAccumMs: 0,
        pauseStartedAt: null,
      },
    }),

  pauseSession: () =>
    set((state) => ({
      activeSession: state.activeSession
        ? { ...state.activeSession, pauseStartedAt: Date.now() }
        : null,
    })),

  resumeSession: () =>
    set((state) => {
      if (!state.activeSession) return {};
      const { pauseStartedAt, pausedAccumMs } = state.activeSession;
      const extra = pauseStartedAt != null ? Date.now() - pauseStartedAt : 0;
      return {
        activeSession: {
          ...state.activeSession,
          pausedAccumMs: pausedAccumMs + extra,
          pauseStartedAt: null,
        },
      };
    }),

  clearSession: () => set({ activeSession: null }),

  hydrate: async () => {
    const data = await loadStorageData();
    set({ ...data, hydrated: true });
  },

  // Resolves with `saved: false` if the session could not be written to the phone.
  // It stays in memory, so retrySaveSessions (or the next session) saves it too.
  commitCompletedSession: async ({ durationMinutes }) => {
    const session = createSession(durationMinutes);
    set({ sessions: [...get().sessions, session] });
    const result = await get().retrySaveSessions();
    return { ...result, timestamp: session.timestamp };
  },

  // `ratings` replaces the session's earlier ones, e.g. { equanimity: 4, awareness: 2 }.
  rateSession: async (timestamp, ratings) => {
    set({
      sessions: get().sessions.map((s) =>
        s.timestamp === timestamp
          ? { ...s, ratings, ratedAt: Math.max(Date.now(), (s.ratedAt ?? 0) + 1) }
          : s
      ),
    });
    return get().retrySaveSessions();
  },

  // `patch` has the parts of the log that changed, see src/utils/sitLog.js.
  logSession: async (timestamp, patch) => {
    set({
      sessions: get().sessions.map((s) =>
        s.timestamp === timestamp
          ? {
              ...s,
              log: cleanLog({ ...s.log, ...patch }),
              loggedAt: Math.max(Date.now(), (s.loggedAt ?? 0) + 1),
            }
          : s
      ),
    });
    return get().retrySaveSessions();
  },

  // `values` is { date, startMinutes, duration, group }, for a meditation done without the
  // timer. Resolves like commitCompletedSession.
  addSession: async (values) => {
    const { sessions, deletedSessions } = get();
    // `addedAt` lets the check-in find a sit added after it copied that time.
    const session = {
      ...createManualSession(values, [...sessions, ...deletedSessions]),
      addedAt: Date.now(),
    };
    set({ sessions: [...sessions, session] });
    const result = await get().retrySaveSessions();
    await get().rememberAdded(values);
    return { ...result, timestamp: session.timestamp };
  },

  // Changing a session marks the old one as deleted and adds a new one with its
  // ratings, log and `addedAt`, in a single save. Only sessions added by hand can change.
  editSession: async (timestamp, values) => {
    const { sessions, deletedSessions } = get();
    const old = sessions.find((s) => s.timestamp === timestamp && s.manual);
    if (!old) return { saved: true, streak: get().streak };
    const changed = createManualSession(values, [...sessions, ...deletedSessions]);
    if (old.addedAt) changed.addedAt = old.addedAt;
    for (const [field, changedAt] of CHANGEABLE) {
      if (old[changedAt]) Object.assign(changed, { [field]: old[field], [changedAt]: old[changedAt] });
    }
    set({
      sessions: [...sessions.filter((s) => s !== old), changed],
      deletedSessions: [...deletedSessions, { ...old, deletedAt: Date.now() }],
    });
    const result = await get().retrySaveSessions();
    await get().rememberAdded(values);
    return { ...result, timestamp: changed.timestamp };
  },

  deleteSession: async (timestamp) => {
    const { sessions, deletedSessions } = get();
    const old = sessions.find((s) => s.timestamp === timestamp && s.manual);
    if (!old) return { saved: true, streak: get().streak };
    set({
      sessions: sessions.filter((s) => s !== old),
      deletedSessions: [...deletedSessions, { ...old, deletedAt: Date.now() }],
    });
    return get().retrySaveSessions();
  },

  rememberAdded: ({ startMinutes, duration }) =>
    get().updateSessionDefaults({ lastAdded: { startMinutes, duration } }),

  retrySaveSessions: async () => {
    const all = () => [...get().sessions, ...get().deletedSessions];
    const { saved, sessions, deletedSessions, streak } = await saveSessions(all());
    // Merge, because a rating may have been tapped while this save was running.
    set({ ...splitDeleted(mergeSessions([...sessions, ...deletedSessions], all())), streak });
    return { saved, streak };
  },

  // Resolves with `saved: false` if it could not be written to the phone. It stays in
  // memory, and the next change saves it too.
  changeCheckIns: async (change) => {
    set(change);
    const pick = ({ plan, checkIns }) => ({ plan, checkIns });
    const { saved, ...stored } = await saveCheckIns(pick(get()));
    set(mergeCheckIns(stored, pick(get())));
    return { saved };
  },

  updatePlan: (patch) => {
    const { plan } = get();
    const changedAt = Math.max(Date.now(), (plan.changedAt ?? 0) + 1);
    return get().changeCheckIns({ plan: { ...plan, ...patch, changedAt } });
  },

  // Changes the check-in in progress, or starts one.
  updateCheckIn: (patch) => {
    const { checkIns } = get();
    const now = Date.now();
    // `startedAt` tells the check-ins apart when the copies are merged, so it is never repeated.
    const lastStart = Math.max(0, ...checkIns.map((c) => c.startedAt));
    const open = openCheckIn(checkIns) ?? { startedAt: Math.max(now, lastStart + 1) };
    const updatedAt = Math.max(now, (open.updatedAt ?? 0) + 1);
    return get().changeCheckIns({
      checkIns: [...checkIns.filter((c) => c !== open), { ...open, ...patch, updatedAt }],
    });
  },

  // `step` is 'add', 'stay' or 'back': what happens to the evening sit.
  finishCheckIn: (step) => {
    const { plan, checkIns } = get();
    const open = openCheckIn(checkIns);
    if (!open) return Promise.resolve({ saved: true });
    const now = Date.now();
    const next = planAfter(plan, step);
    return get().changeCheckIns({
      checkIns: checkIns.map((c) =>
        c === open ? { ...c, step, closedAt: now, updatedAt: Math.max(now, (c.updatedAt ?? 0) + 1) } : c
      ),
      ...(next.evening !== plan.evening && {
        plan: { ...next, changedAt: Math.max(now, (plan.changedAt ?? 0) + 1) },
      }),
    });
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    await saveSettings(next);
    set({ settings: next });
  },

  updateSessionDefaults: async (patch) => {
    const next = { ...get().sessionDefaults, ...patch };
    await saveSessionDefaults(next);
    set({ sessionDefaults: next });
  },

  // A new timer becomes the selected one.
  addTimer: async (values) => {
    const timer = { ...values, id: `timer-${Date.now()}` };
    const next = [...get().savedTimers, timer];
    set({ savedTimers: next });
    await saveSavedTimers(next);
    await get().updateSessionDefaults({ lastTimerId: timer.id });
  },

  updateTimer: async (id, values) => {
    const next = get().savedTimers.map((t) => (t.id === id ? { ...t, ...values } : t));
    set({ savedTimers: next });
    await saveSavedTimers(next);
  },

  deleteTimer: async (id) => {
    const next = get().savedTimers.filter((t) => t.id !== id);
    set({ savedTimers: next });
    await saveSavedTimers(next);
  },

  checkMeditationFiles: async () => {
    set({ meditationsStatus: 'checking' });
    try {
      const { allPresent, missingIds } = await checkAllPresent();
      if (allPresent) {
        set({
          meditationsReady: true,
          meditationsCheckDone: true,
          meditationsStatus: 'ready',
          meditationsMissingIds: [],
        });
      } else {
        set({
          meditationsReady: false,
          meditationsCheckDone: true,
          meditationsStatus: 'idle',
          meditationsMissingIds: missingIds,
          meditationsTotalCount: missingIds.length,
          meditationsCompletedCount: 0,
        });
      }
    } catch (e) {
      // Surface the failure instead of reporting "nothing missing" — an empty
      // missingIds list makes the Download screen skip straight to Home and the
      // audio silently fails to load later.
      console.warn('checkMeditationFiles failed:', e);
      set({
        meditationsReady: false,
        meditationsCheckDone: true,
        meditationsStatus: 'failed',
        meditationsError: 'check',
      });
    }
  },

  downloadMissingMeditations: async () => {
    const { meditationsMissingIds } = get();
    if (meditationsMissingIds.length === 0) {
      set({ meditationsReady: true, meditationsStatus: 'ready' });
      return;
    }
    set({
      meditationsStatus: 'downloading',
      meditationsFailedIds: [],
      meditationsError: null,
      meditationsProgress: {},
      meditationsTotalCount: meditationsMissingIds.length,
      meditationsCompletedCount: 0,
    });
    let failedIds;
    try {
      ({ failedIds } = await downloadMissing(
        meditationsMissingIds,
        (p) => {
          const cur = get();
          const nextProgress = { ...cur.meditationsProgress, [p.id]: p.fraction };
          const done = Object.values(nextProgress).filter((v) => v >= 1).length;
          set({ meditationsProgress: nextProgress, meditationsCompletedCount: done });
        }
      ));
    } catch (e) {
      // downloadMissing only catches per-file errors; a failure setting up the
      // audio directory would otherwise leave the screen spinning forever.
      console.warn('downloadMissingMeditations failed:', e);
      set({
        meditationsStatus: 'failed',
        meditationsError: 'all',
      });
      return;
    }
    if (failedIds.length === 0) {
      set({
        meditationsReady: true,
        meditationsStatus: 'ready',
        meditationsMissingIds: [],
        meditationsFailedIds: [],
      });
    } else {
      set({
        meditationsStatus: 'failed',
        meditationsFailedIds: failedIds,
        meditationsMissingIds: failedIds,
        meditationsError: 'some',
      });
    }
  },

  retryMeditationDownloads: async () => {
    // A failed presence check leaves no known missing ids, so re-run it first —
    // otherwise the download call sees an empty list and reports success.
    if (get().meditationsMissingIds.length === 0) {
      await get().checkMeditationFiles();
      if (get().meditationsStatus === 'failed') return;
      if (get().meditationsReady) return;
    }
    await get().downloadMissingMeditations();
  },
}));

export default useAppStore;
