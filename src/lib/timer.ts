/** Timestamp-based clock: remaining time is derived from Date.now(), never from tick counting. */
export interface Clock { total: number; endsAt: number | null; left: number }
export const newClock = (ms: number): Clock => ({ total: ms, endsAt: null, left: ms })
export const remaining = (c: Clock, now = Date.now()) => (c.endsAt === null ? c.left : c.endsAt - now)
export const start = (c: Clock, now = Date.now()): Clock => (c.endsAt !== null ? c : { ...c, endsAt: now + c.left })
export const pause = (c: Clock, now = Date.now()): Clock => (c.endsAt === null ? c : { ...c, left: c.endsAt - now, endsAt: null })
export const reset = (c: Clock): Clock => newClock(c.total)
