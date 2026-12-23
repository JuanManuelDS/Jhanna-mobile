import { clamp } from './timeFormat';
import { resolveBellName } from './bells';

export const PREP_MIN = 5;
export const PREP_MAX = 600;
export const PREP_STEP = 10;
export const MED_MIN = 1;
export const MED_MAX = 240;
export const MED_STEP = 1;
export const TIMER_NAME_MAX = 20;

// Returns a valid timer, or null when the stored entry can't be used.
function normalizeTimer(raw) {
  if (!raw || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!Number.isFinite(raw.prepSeconds) || !Number.isFinite(raw.meditationTime)) return null;
  return {
    id: raw.id,
    name: raw.name,
    prepSeconds: clamp(raw.prepSeconds, PREP_MIN, PREP_MAX),
    meditationTime: clamp(raw.meditationTime, MED_MIN, MED_MAX),
    startBell: resolveBellName(raw.startBell),
    endBell: resolveBellName(raw.endBell),
  };
}

export function normalizeTimers(raw) {
  if (!Array.isArray(raw)) return [];
  return raw.map(normalizeTimer).filter(Boolean);
}
