import type { ReactNode } from 'react'

/** 화면마다 붙던 녹음, 인식, 출처 안내를 접어 둡니다. 기본은 닫혀 있어요. */
export default function Guide({ title = '안내', children }: { title?: string; children: ReactNode }) {
  return <details className="sp-guide"><summary>{title}</summary><div className="sp-guide-body">{children}</div></details>
}
