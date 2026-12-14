import { useState, useMemo } from 'react'
import type { Card, Answer, Settings } from '../model'
import './views.css'
import WeekChart from './WeekChart'
interface StatsProps {
  cards: Card[]
  answers: Answer[]
  settings: Settings
  onSettings: (s: Settings) => Promise<void>
  onReset: () => Promise<void>
}
const CATEGORIES = ['라이브러리 기초', '데이터 전처리', '데이터 시각화', '머신러닝']
const CAT_COLORS: Record<string, string> = {
  '라이브러리 기초': 'var(--cat-lib)',
  '데이터 전처리': 'var(--cat-prep)',
  '데이터 시각화': 'var(--cat-viz)',
  '머신러닝': 'var(--cat-ml)',
}
function latestStatus(cardId: number, answers: Answer[]): 'known' | 'missed' | null {
  const rel = answers.filter(a => a.cardId === cardId)
  if (rel.length === 0) return null
  const latest = rel.reduce((a, b) => (a.at > b.at ? a : b))
  return latest.known ? 'known' : 'missed'
}
export default function Stats({ cards, answers, settings, onSettings, onReset }: StatsProps) {
  const [confirmReset, setConfirmReset] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetError, setResetError] = useState<string | null>(null)
  const [settingsError, setSettingsError] = useState<string | null>(null)
  const [savingSettings, setSavingSettings] = useState(false)
  /* ── 카테고리별 정답률 ── */
  const categoryStats = useMemo(() => {
    return CATEGORIES.map(cat => {
      const catCards = cards.filter(c => c.category === cat)
      const total = catCards.length
      if (total === 0) return { cat, pct: 0, known: 0, total: 0, attempted: 0 }
      const ids = new Set(catCards.map(c => c.id))
      const history = answers.filter(a => ids.has(a.cardId))
      const known = history.filter(a => a.known).length
      const attempted = history.length
      const pct = attempted > 0 ? Math.round((known / attempted) * 100) : 0
      return { cat, pct, known, total, attempted }
    })
  }, [cards, answers])
  /* ── 가장 많이 틀린 카드 5개 ── */
  const topMissed = useMemo(() => {
    const missedCounts: Record<number, { card: Card; count: number }> = {}
    for (const a of answers) {
      if (!a.known) {
        const card = cards.find(c => c.id === a.cardId)
        if (!card) continue
        if (!missedCounts[a.cardId]) missedCounts[a.cardId] = { card, count: 0 }
        missedCounts[a.cardId].count++
      }
    }
    return Object.values(missedCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5)
  }, [cards, answers])
  /* ── 설정 토글 ── */
  async function handleSetting(key: keyof Settings, value: boolean) {
    if (savingSettings) return
    setSettingsError(null)
    setSavingSettings(true)
    try {
      await onSettings({ ...settings, [key]: value })
    } catch {
      setSettingsError('설정 저장에 실패했어요.')
    } finally {
      setSavingSettings(false)
    }
  }
  /* ── 초기화 ── */
  async function handleReset() {
    setResetting(true)
    setResetError(null)
    try {
      await onReset()
      setConfirmReset(false)
    } catch {
      setResetError('초기화에 실패했어요. 다시 시도해 주세요.')
    } finally {
      setResetting(false)
    }
  }
  const hasAnswers = answers.length > 0
  return (
    <div className="stats-view">
      <header className="intro"><p className="kicker"><i/> STUDY INSIGHTS</p><h1>학습 통계</h1><p className="intro-desc">기록으로 살펴보는 나의 학습 흐름</p></header>
      <WeekChart answers={answers}/>
      {/* ── 카테고리별 정답률 ── */}
      <section className="stats-section" aria-labelledby="heading-catbar">
        <h2 className="stats-heading" id="heading-catbar">카테고리별 정답률</h2>
        {!hasAnswers ? (
          <p className="stats-empty">아직 학습 기록이 없어요.</p>
        ) : (
          <div className="stats-bars">
            {categoryStats.map(({ cat, pct, known, attempted, total }) => (
              <div key={cat} className="stats-bar-row">
                <span
                  style={{
                    fontSize: 'var(--text-sm)',
                    fontWeight: 600,
                    color: 'var(--color-text-2)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                  title={cat}
                >
                  {cat}
                </span>
                <div className="bar-track" title={`${known}/${attempted} 학습 (전체 ${total}개)`}>
                  <div
                    className="bar-fill"
                    style={{
                      width: attempted > 0 ? `${pct}%` : '0%',
                      background: CAT_COLORS[cat] ?? 'var(--color-accent)',
                    }}
                  />
                </div>
                <span className="bar-label">{attempted > 0 ? `${pct}%` : '—'}</span>
              </div>
            ))}
          </div>
        )}
      </section>
      {/* ── 가장 많이 틀린 카드 ── */}
      <section className="stats-section" aria-labelledby="heading-topmissed">
        <h2 className="stats-heading" id="heading-topmissed">가장 많이 틀린 카드</h2>
        {topMissed.length === 0 ? (
          <p className="stats-empty">틀린 기록이 없어요. 잘하고 있어요!</p>
        ) : (
          <ol className="top-missed-list">
            {topMissed.map(({ card, count }) => (
              <li key={card.id} className="top-missed-item">
                <span className="missed-front">{card.front}</span>
                <span className="missed-count">{count}회 오답</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      {/* ── 설정 ── */}
      <section className="stats-section" aria-labelledby="heading-settings">
        <h2 className="stats-heading" id="heading-settings">설정</h2>
        <div className="settings-list">
          <label className="settings-row">
            <span>카드 순서 섞기</span>
            <input
              type="checkbox"
              checked={settings.shuffle}
              disabled={savingSettings}
              onChange={e => handleSetting('shuffle', e.target.checked)}
            />
          </label>
          <label className="settings-row">
            <span>다크 모드</span>
            <input
              type="checkbox"
              checked={settings.dark}
              disabled={savingSettings}
              onChange={e => handleSetting('dark', e.target.checked)}
            />
          </label>
        </div>
        {settingsError && <p className="stats-error">{settingsError}</p>}
      </section>
      {/* ── 기록 초기화 ── */}
      <section className="stats-section" aria-labelledby="heading-reset">
        <h2 className="stats-heading" id="heading-reset">기록 초기화</h2>
        {!confirmReset ? (
          <button
            className="btn-danger-outline"
            style={{ width: '100%' }}
            onClick={() => setConfirmReset(true)}
          >
            학습 기록 초기화
          </button>
        ) : (
          <div className="reset-confirm">
            <p>모든 학습 기록이 삭제돼요. 이 작업은 되돌릴 수 없어요.</p>
            {resetError && <p className="stats-error">{resetError}</p>}
            <div className="reset-confirm-actions">
              <button
                className="btn-ghost"
                style={{ flex: 1 }}
                onClick={() => { setConfirmReset(false); setResetError(null) }}
                disabled={resetting}
              >
                취소
              </button>
              <button
                className="btn-danger"
                style={{ flex: 1 }}
                onClick={handleReset}
                disabled={resetting}
              >
                {resetting ? '초기화 중…' : '초기화'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
