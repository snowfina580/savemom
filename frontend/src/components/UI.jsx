export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="page-header">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p className="page-description">{description}</p>}
      </div>
      {actions && <div className="header-actions">{actions}</div>}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return <div className="empty-state"><div className="empty-icon">✳</div><h3>{title}</h3><p>{description}</p>{action}</div>;
}

export function ErrorMessage({ children }) {
  return children ? <div className="alert alert-error" role="alert">{children}</div> : null;
}

export function Loading({ label = "Loading…" }) {
  return <div className="loading-state"><span className="spinner" />{label}</div>;
}

export function Modal({ title, onClose, children, wide = false }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog">×</button></div>
        {children}
      </section>
    </div>
  );
}

export function StatusBadge({ active }) {
  return <span className={`badge ${active ? "badge-active" : "badge-inactive"}`}><i />{active ? "Active" : "Inactive"}</span>;
}
