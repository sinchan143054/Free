export function BrandMark({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fh-bg-grad" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="55%" stopColor="#1D4ED8" />
          <stop offset="100%" stopColor="#0F766E" />
        </linearGradient>
        <linearGradient id="fh-node-grad" x1="22" y1="14" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#fh-bg-grad)" />
      <rect
        x="1"
        y="1"
        width="46"
        height="46"
        rx="12"
        stroke="rgba(255,255,255,0.16)"
        strokeWidth="1.2"
      />
      {/* Interlocking F + H geometric hub mark */}
      <path
        d="M14 16H30M14 16V34M14 25H26"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34 16V34M26 25H34"
        stroke="url(#fh-node-grad)"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="14" r="3" fill="#FBBF24" />
    </svg>
  );
}

export default function BrandLogo({ size = 36, showTagline = false, light = true }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 11 }}>
      <BrandMark size={size} />
      <span style={{ display: 'inline-flex', flexDirection: 'column', lineHeight: 1.08 }}>
        <span
          style={{
            fontWeight: 800,
            fontSize: size > 40 ? '1.45rem' : '1.14rem',
            letterSpacing: '-0.03em',
            color: light ? '#FFFFFF' : 'var(--ink-900)',
          }}
        >
          Freelancer{' '}
          <span
            style={{
              background: light
                ? 'linear-gradient(135deg, #60A5FA 0%, #34D399 100%)'
                : 'linear-gradient(135deg, #2563EB 0%, #0F766E 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            Hub
          </span>
        </span>
        {showTagline && (
          <span
            style={{
              fontSize: '0.65rem',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: light ? '#94A3B8' : 'var(--slate-500)',
              fontWeight: 700,
              marginTop: 2,
            }}
          >
            India Talent Marketplace
          </span>
        )}
      </span>
    </span>
  );
}
