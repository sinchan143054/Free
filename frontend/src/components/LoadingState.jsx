export function LoadingSpinner({ label = 'Loading...' }) {
  return (
    <div className="center-state">
      <div className="spinner" aria-hidden="true" />
      <p style={{ color: 'var(--slate-600)', margin: 0 }}>{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action = null }) {
  return (
    <div className="card center-state">
      {Icon && (
        <div
          style={{
            width: 52,
            height: 52,
            borderRadius: 14,
            background: 'var(--accent-soft)',
            color: 'var(--accent)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 14,
          }}
        >
          <Icon size={24} />
        </div>
      )}
      <h3 style={{ margin: '0 0 6px', fontSize: '1.1rem' }}>{title}</h3>
      <p style={{ margin: '0 auto 18px', maxWidth: 420, color: 'var(--slate-600)', fontSize: '0.92rem' }}>
        {description}
      </p>
      {action}
    </div>
  );
}
