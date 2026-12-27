// Loads the private OPIc question bank from pauly-api for the owner account.
// The server only answers an owner whose verified email it knows, so other
// accounts and guests get the built-in practice questions. The private bank
// stays in memory for this tab and is never written to storage.
import { API_BASE, currentToken, session } from '../lib/sync'
import { BUILTIN_BANK, validBank, supplementBank } from './opic'
import type { OpicBank } from './opic'

export type BankState = { bank: OpicBank; note: string }

let cachedFor: string | null = null
let cached: OpicBank | null = null

export async function loadOpicBank(fetcher: typeof fetch = fetch): Promise<BankState> {
  const token = currentToken()
  if (cached && token && cachedFor === token) return { bank: cached, note: '' }
  cached = null
  cachedFor = null
  if (!token) return { bank: BUILTIN_BANK, note: '로그인하지 않아 기본 연습 문항을 써요.' }
  try {
    const res = await session.request(token, `${API_BASE}/api/v1/certdeck/opic`, { headers: { Authorization: `Bearer ${token}` } }, fetcher)
    if (res.status === 403 || res.status === 503) return { bank: BUILTIN_BANK, note: '이 계정은 기출 문항을 받을 수 없어 기본 연습 문항을 써요.' }
    if (!res.ok) return { bank: BUILTIN_BANK, note: '기출 문항을 받지 못해 기본 연습 문항을 써요.' }
    const body = (await res.json()) as { data?: unknown }
    if (!validBank(body.data)) return { bank: BUILTIN_BANK, note: '받은 기출 문항 형식이 맞지 않아 기본 연습 문항을 써요.' }
    const d = body.data as Omit<OpicBank, 'source'> & { sync?: { syncedAt?: string } | null }
    if (currentToken() !== token) return { bank: BUILTIN_BANK, note: '계정이 변경되었습니다.' }
    cachedFor = token
    cached = supplementBank({ source: 'private', topics: d.topics, roleplays: d.roleplays, refs: d.refs, syncedAt: d.sync?.syncedAt ?? null })
    return { bank: cached, note: '' }
  } catch {
    return { bank: BUILTIN_BANK, note: '서버에 연결하지 못해 기본 연습 문항을 써요.' }
  }
}
