// Code lock for the speaking mock tests. The code is checked by pauly-api;
// neither the code nor its hash is in this public repository. A static page
// cannot enforce access, so this only keeps casual visitors out.
import { API_BASE } from '../lib/sync'

const KEY = 'certdeck:speaking-unlocked'

export type UnlockResult = 'ok' | 'wrong' | 'error'

export async function unlock(code: string, fetcher: typeof fetch = fetch): Promise<UnlockResult> {
  try {
    const res = await fetcher(`${API_BASE}/api/v1/certdeck/unlock`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code: code.trim() }),
    })
    if (res.status === 204) {
      try { sessionStorage.setItem(KEY, '1') } catch { /* memory only */ }
      return 'ok'
    }
    return res.status === 403 ? 'wrong' : 'error'
  } catch {
    return 'error'
  }
}

/** Unlocked state lasts for this tab only. */
export function isUnlocked(): boolean {
  try { return sessionStorage.getItem(KEY) === '1' } catch { return false }
}
