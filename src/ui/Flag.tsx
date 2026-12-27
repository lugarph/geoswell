export function Flag({ code }: { code: string }) {
  if (code === 'AU')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="Australia" className="flag">
        <path fill="#073180" d="M0 0h30v19H0z" />
        <path stroke="white" strokeWidth="1.6" d="M0 0l14 9M14 0L0 9M7 0v9M0 4.5h14" />
        <path stroke="#f63449" strokeWidth="1" d="M7 0v9M0 4.5h14" />
        {[
          [7, 14, 1.85],
          [22, 3, 1],
          [18.5, 8, 1],
          [26, 7, 1],
          [24, 10, 0.65],
          [22, 15, 1],
        ].map(([x, y, r]) => (
          <path
            key={y}
            transform={'translate(' + x + ' ' + y + ') scale(' + r + ')'}
            fill="white"
            d="M0-1.4l.4.9 1-.3-.6.9.6.8-1-.1-.4.8-.4-.8-1 .1.6-.8-.6-.9 1 .3Z"
          />
        ))}
      </svg>
    )
  if (code === 'US')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="USA" className="flag">
        <path fill="white" d="M0 0h30v19H0z" />
        {Array.from({ length: 7 }, (_, i) => (
          <rect key={i} y={(i * 38) / 13} width="30" height={19 / 13} fill="#c42b45" />
        ))}
        <path fill="#284489" d="M0 0h13v10H0z" />
        {Array.from({ length: 12 }, (_, i) => (
          <circle key={i} cx={2 + (i % 4) * 3} cy={2 + Math.floor(i / 4) * 3} r=".65" fill="white" />
        ))}
      </svg>
    )
  if (code === 'NO')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="Norway" className="flag">
        <path fill="#d32939" d="M0 0h30v19H0z" />
        <path stroke="white" strokeWidth="5" d="M10.5 0v19M0 9.5h30" />
        <path stroke="#0a2a66" strokeWidth="2.5" d="M10.5 0v19M0 9.5h30" />
      </svg>
    )
  if (code === 'PT')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="Portugal" className="flag">
        <path fill="#e32132" d="M0 0h30v19H0z" />
        <path fill="#06824b" d="M0 0h12v19H0z" />
        <circle cx="12" cy="9.5" r="5" fill="#ffca1d" />
        <path fill="white" stroke="#c63135" d="M9 6.5h6v4q-3 5-6 0z" />
      </svg>
    )
  if (code === 'PF')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="French Polynesia" className="flag">
        <path fill="#d71e39" d="M0 0h30v19H0z" />
        <path fill="white" d="M0 4.75h30v9.5H0z" />
        <circle cx="15" cy="9.5" r="4" fill="#ffba1a" />
        <path fill="#1467a9" d="M11 10h8a4 4 0 0 1-8 0" />
        <path fill="#d71e39" d="M12 9h6l-1 2h-4z" />
      </svg>
    )
  if (code === 'ID')
    return (
      <svg viewBox="0 0 30 19" width="25" aria-label="Indonesia" className="flag">
        <path fill="#ed2839" d="M0 0h30v10H0z" />
        <path fill="white" d="M0 9.5h30V19H0z" />
      </svg>
    )
  return (
    <svg viewBox="0 0 30 19" width="25" aria-label="Philippines" className="flag">
      <path fill="#1948bd" d="M0 0h30v10H0z" />
      <path fill="#f13340" d="M0 9.5h30V19H0z" />
      <path fill="white" d="M0 0l15 9.5L0 19z" />
      <circle fill="#ffbe00" cx="5" cy="9.5" r="2.7" />
    </svg>
  )
}
