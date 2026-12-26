import { useRef, useState } from 'react'

export default function ClipPlayer({ src }: { src?: string }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')
  if (!src) return <p className="sp-muted">녹음이 없습니다</p>
  function play() {
    const el = ref.current
    if (!el) return
    setError('')
    try { el.currentTime = 0 } catch { /* metadata may not be loaded yet */ }
    void el.play().catch(() => { setPlaying(false); setError('녹음을 재생할 수 없습니다. 브라우저의 오디오 출력과 녹음 형식을 확인하세요.') })
  }
  function stop() {
    const el = ref.current
    if (!el) return
    el.pause()
    try { el.currentTime = 0 } catch { /* metadata may not be loaded yet */ }
    setPlaying(false)
  }
  return <div className="sp-clip">
    <audio ref={ref} src={src} preload="metadata" onPlay={() => setPlaying(true)} onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} onError={() => setError('녹음 파일을 읽을 수 없습니다.')} />
    <button type="button" className="sp-btn" onClick={play}>재생</button>
    <button type="button" className="sp-btn" onClick={stop} disabled={!playing}>정지</button>
    {error && <p role="status" className="sp-note">{error}</p>}
    <span className="sp-muted">{playing ? '내 답변 재생 중' : '내 답변 녹음'}</span>
  </div>
}
