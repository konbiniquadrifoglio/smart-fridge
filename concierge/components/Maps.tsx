/** 駅周辺・出口の簡易イメージ図（実地図ではなく概念図） */
export function StationMap({ name }: { name: string }) {
  return (
    <svg viewBox="0 0 320 80" className="h-[84px] w-full rounded-lg border border-slate-200" role="img" aria-label={`${name}周辺の図`}>
      <rect width="320" height="80" fill="#f3f1ec" />
      <rect x="6" y="6" width="70" height="44" rx="6" fill="#cfe7c8" />
      <ellipse cx="40" cy="60" rx="26" ry="10" fill="#bfdcf2" />
      <rect x="120" y="0" width="90" height="80" fill="#f6c9c9" />
      <rect x="215" y="0" width="14" height="40" fill="#fbe5b6" />
      <path d="M0 34H320M0 42H320M0 50H320" stroke="#9a9aa2" strokeWidth="1.4" />
      <path d="M250 0 L236 80M20 0 L8 80" stroke="#d7d7dc" strokeWidth="6" />
      <g transform="translate(165 40)">
        <rect x="-38" y="-12" width="76" height="24" rx="12" fill="#fff" stroke="#e2e2e8" />
        <circle cx="-24" cy="0" r="8" fill="#e5484d" />
        <text x="-24" y="3.5" fontSize="9" fill="#fff" textAnchor="middle">M</text>
        <text x="-10" y="4" fontSize="11" fontWeight="700" fill="#1a2233">{name.replace(/駅$/, "")}駅</text>
      </g>
    </svg>
  );
}

export function ExitMap({ exit, dest }: { exit: string; dest: string }) {
  return (
    <svg viewBox="0 0 140 100" className="h-full w-full rounded-lg border border-slate-200" role="img" aria-label={`${exit}から${dest}`}>
      <rect width="140" height="100" fill="#f1f0ec" />
      <path d="M0 62H140M52 0V100" stroke="#fff" strokeWidth="9" />
      <path d="M0 62H140M52 0V100" stroke="#d9d9df" strokeWidth="1" />
      <rect x="62" y="12" width="64" height="42" rx="4" fill="#fbe2b0" stroke="#e6c27a" />
      <text x="94" y="68" fontSize="9" textAnchor="middle" fill="#555" fontWeight="700">{dest}</text>
      <g transform="translate(94 33)">
        <path d="M0 0c-7 0-12 5-12 11 0 8 12 19 12 19s12-11 12-19c0-6-5-11-12-11z" transform="translate(0 -14) scale(.8)" fill="#f59e0b" />
        <circle cx="0" cy="-3" r="3" fill="#fff" />
      </g>
      <rect x="6" y="6" width="56" height="18" rx="5" fill="#fff4d6" stroke="#f1b84a" />
      <text x="34" y="18.5" fontSize="10" fontWeight="700" textAnchor="middle" fill="#7a4b00">{exit}</text>
      <circle cx="52" cy="62" r="4" fill="#3b6be0" />
      <path d="M52 62 Q70 58 80 40" stroke="#3b6be0" strokeWidth="2" fill="none" strokeDasharray="4 3" />
    </svg>
  );
}
