// Code lock for the speaking mock tests. The code is checked by pauly-api;
// neither the code nor its hash is in this public repository. A static page
// cannot enforce access, so this only keeps casual visitors out.
import { API_BASE } from '../lib/sync'
import { stillOpen } from './lockTime'

const KEY = 'certdeck:speaking-unlocked'

export type UnlockResult = 'ok' | 'wrong' | 'error'

export async function unlock(code: string, fetcher: typeof fetch = fetch): Promise<UnlockResult> {
  try {
    const res = await fetcher(`${API_BASE}/api/v1/certdeck/unlock`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code.trim() }),
    })
    if (res.status === 204) {
      try { sessionStorage.setItem(KEY, String(Date.now())) } catch { /* memory only */ }
      return 'ok'
    }
    return res.status === 403 ? 'wrong' : 'error'
  } catch {
    return 'error'
  }
}

/** Unlocked state lasts one hour and only in this tab. */
export function isUnlocked(now = Date.now()): boolean {
  try {
    if (stillOpen(sessionStorage.getItem(KEY), now)) return true
    sessionStorage.removeItem(KEY)
    return false
  } catch {
    return false
  }
}
