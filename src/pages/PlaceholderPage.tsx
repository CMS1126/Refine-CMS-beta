interface PlaceholderPageProps {
  title: string;
  milestone: string;
  description: string;
}

export function PlaceholderPage({
  title,
  milestone,
  description,
}: PlaceholderPageProps) {
  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title">{title}</h2>
          <p className="card-subtitle">Scheduled for {milestone}</p>
        </div>
        <span className="badge badge-neutral">Planned</span>
      </div>
      <div className="card-body">
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          {description}
        </p>
      </div>
    </div>
  );
}
