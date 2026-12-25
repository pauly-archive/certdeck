// Interviewer illustration drawn for this app. It is not the avatar of any
// real test; only the screen layout follows the OPIc test screen.
export default function ExamAvatar({ talking }: { talking: boolean }) {
  return <svg className={'ex-avatar-art' + (talking ? ' talking' : '')} viewBox="0 0 160 190" role="img" aria-label="면접관 그림">
    <rect width="160" height="190" fill="var(--ex-avatar-bg)" />
    <path d="M22 190c4-38 26-56 58-56s54 18 58 56z" fill="var(--ex-avatar-suit)" />
    <path d="M66 134l14 22 14-22z" fill="#f4f1ea" />
    <rect x="70" y="112" width="20" height="24" rx="6" fill="#e9c8a8" />
    <ellipse cx="80" cy="82" rx="30" ry="35" fill="#efd2b4" />
    <path d="M49 82c-4-34 14-50 33-50 22 0 36 16 30 50-4-15-12-24-30-25-17 0-27 9-33 25z" fill="#3a3330" />
    <circle cx="69" cy="84" r="3" fill="#2b2522" />
    <circle cx="91" cy="84" r="3" fill="#2b2522" />
    <path className="ex-mouth" d="M72 101q8 5 16 0" stroke="#9b5b4b" strokeWidth="2.5" fill="none" strokeLinecap="round" />
  </svg>
}
