import { useEffect, useId, useMemo, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Icon } from './Icons';
import { useApp } from '../state/AppContext';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'primary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: string;
  block?: boolean;
  loading?: boolean;
};

export function Button({
  variant = 'default',
  size = 'md',
  icon,
  block,
  loading,
  children,
  className = '',
  disabled,
  ...rest
}: ButtonProps) {
  const classes = ['btn', variant !== 'default' ? variant : '', size !== 'md' ? size : '', block ? 'block' : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <button className={classes} disabled={disabled || loading} {...rest}>
      {loading ? <span className="spinner sm" aria-hidden="true" /> : icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  );
}

export function Card({
  title,
  action,
  children,
  className = '',
  hoverable,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  hoverable?: boolean;
}) {
  return (
    <section className={`card ${hoverable ? 'hoverable' : ''} ${className}`}>
      {(title || action) && (
        <header className="row between" style={{ marginBottom: 12 }}>
          {typeof title === 'string' ? <h3 className="card-title">{title}</h3> : title}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function SectionHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="section-head">
      <div>
        <h2>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

export function Spinner({ label }: { label?: string }) {
  return (
    <span className="row" style={{ gap: 10, color: 'var(--text-dim)', fontSize: 13 }}>
      <span className="spinner" aria-hidden="true" />
      {label}
    </span>
  );
}

export function EmptyState({
  icon = 'sparkles',
  title,
  body,
  action,
}: {
  icon?: string;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <span className="empty-icon">
        <Icon name={icon} size={26} />
      </span>
      <h3>{title}</h3>
      {body && <p>{body}</p>}
      {action}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p className="error-text" role="alert">
      <Icon name="alert" size={15} /> {children}
    </p>
  );
}

export function OkNote({ children }: { children: ReactNode }) {
  return (
    <p className="ok-text">
      <Icon name="check" size={15} /> {children}
    </p>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="toggle-row">
      <div>
        <label htmlFor={id}>{label}</label>
        {hint && <span className="hint">{hint}</span>}
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={`switch ${checked ? 'on' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (next: number) => void;
  format?: (value: number) => string;
}) {
  return (
    <label className="field">
      <span className="row between">
        <span>{label}</span>
        <span className="mono" style={{ color: 'var(--text-dim)', fontSize: 12 }}>
          {format ? format(value) : value}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: string;
  onChange: (next: string) => void;
}) {
  return (
    <label className="field">
      {label && <span>{label}</span>}
      <span className="row" style={{ gap: 8 }}>
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{ width: 44, height: 34, padding: 2, borderRadius: 8 }}
        />
        <input className="input" value={value} onChange={(e) => onChange(e.target.value)} style={{ flex: 1 }} />
      </span>
    </label>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { id: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={value === tab.id}
          className={`tab ${value === tab.id ? 'active' : ''}`}
          onClick={() => onChange(tab.id)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open = true,
  onClose,
  title,
  children,
  wide,
  footer,
}: {
  open?: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`modal ${wide ? 'wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <header className="row between" style={{ marginBottom: 16 }}>
          <h3 className="card-title" style={{ margin: 0 }}>
            {title}
          </h3>
          <Button variant="ghost" size="sm" icon="close" onClick={onClose} aria-label="Close" />
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="row between" style={{ marginTop: 18, gap: 10 }}>{footer}</footer>}
      </div>
    </div>
  );
}

export function Chip({
  children,
  active,
  tone,
  onClick,
  title,
}: {
  children: ReactNode;
  active?: boolean;
  tone?: 'ok' | 'warn' | 'danger';
  onClick?: () => void;
  title?: string;
}) {
  const className = ['chip', active ? 'active' : '', tone ?? ''].filter(Boolean).join(' ');
  if (!onClick) return <span className={className} title={title}>{children}</span>;
  return (
    <button type="button" className={className} onClick={onClick} title={title}>
      {children}
    </button>
  );
}

export function KindBadge({ kind }: { kind: string }) {
  const icons: Record<string, string> = {
    image: 'image',
    texture: 'texture',
    model: 'cube',
    ui: 'ui',
    script: 'code',
    animation: 'animation',
    file: 'attach',
  };
  return (
    <span className="kind-badge">
      <Icon name={icons[kind] || 'attach'} size={12} /> {kind}
    </span>
  );
}

export function Progress({ value, label }: { value: number; label?: string }) {
  return (
    <div className="progress-wrap">
      <div className="progress" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
      </div>
      {label && <span className="hint">{label}</span>}
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useApp();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast ${toast.kind}`}>
          <Icon name={toast.kind === 'error' ? 'alert' : toast.kind === 'ok' ? 'check' : 'sparkles'} size={16} />
          <span>{toast.message}</span>
          <button type="button" onClick={() => dismissToast(toast.id)} aria-label="Dismiss">
            <Icon name="close" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function ProviderNotice() {
  const { providers } = useApp();
  const [dismissed, setDismissed] = useState(false);
  const missing = useMemo(() => {
    if (!providers) return [];
    const list: string[] = [];
    if (!providers.chat.configured) list.push('conversation model');
    if (!providers.image.configured) list.push('image model');
    return list;
  }, [providers]);

  if (!providers || dismissed || missing.length === 0) return null;
  return (
    <div className="notice warn">
      <Icon name="alert" size={17} />
      <div>
        <strong>AI provider not configured</strong>
        <p>
          RoForge needs a provider key for the {missing.join(' and ')}. Add <code>OPENAI_API_KEY</code> in
          Settings → Environment variables (optionally <code>AI_MODEL</code>, <code>IMAGE_MODEL</code> or{' '}
          <code>AI_BASE_URL</code> for another OpenAI-compatible provider), then redeploy. Everything that runs locally —
          Luau/OBJ/GLB export, the 3D viewer, the UI designer and the animation timeline — already works.
        </p>
      </div>
      <button type="button" onClick={() => setDismissed(true)} aria-label="Dismiss">
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}
