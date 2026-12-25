// How long an unlock of the speaking tab lasts. Kept apart from lock.ts so
// the tests can load it without the API module.
export const UNLOCK_MS = 60 * 60 * 1000

/** True while a stored unlock time is less than an hour old. */
export function stillOpen(raw: string | null, now: number): boolean {
  const at = Number(raw)
  return Number.isFinite(at) && at > 0 && at <= now && now - at < UNLOCK_MS
}
