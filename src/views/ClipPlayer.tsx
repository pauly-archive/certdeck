import { useRef, useState } from 'react'

export default function ClipPlayer({ src }: { src?: string }) {
  const ref = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  if (!src) return <p className="sp-muted">녹음이 없습니다</p>
  function play() {
    const el = ref.current
    if (!el) return
    el.currentTime = 0
    void el.play().catch(() => setPlaying(false))
  }
  function stop() {
    const el = ref.current
    if (!el) return
    el.pause()
    el.currentTime = 0
    setPlaying(false)
  }
  return <div className="sp-clip">
    <audio ref={ref} src={src} preload="metadata" onPlay={() => setPlaying(true)} onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} />
    <button type="button" className="sp-btn" onClick={play}>재생</button>
    <button type="button" className="sp-btn" onClick={stop} disabled={!playing}>정지</button>
    <span className="sp-muted">{playing ? '내 답변 재생 중' : '내 답변 녹음'}</span>
  </div>
}
