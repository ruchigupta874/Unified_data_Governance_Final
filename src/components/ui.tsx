import { useEffect, type ReactNode } from 'react';
import { CircleCheck, Info, Lock, TriangleAlert, X, type LucideIcon } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SYSTEM_CODE, type AssetStatus, type ProvEntry, type System } from '../data/types';
import { useStore } from '../state/store';

const STATUS_CLASS: Record<AssetStatus, string> = {
  Discovered: 's-discovered',
  Unresolved: 's-unresolved',
  Resolved: 's-resolved',
  Draft: 's-draft',
  'Pending approval': 's-pending',
  'Changes requested': 's-changes',
  Approved: 's-approved',
};

export function StatusChip({ status }: { status: AssetStatus }) {
  return (
    <span className={`chip ${STATUS_CLASS[status]}`}>
      <span className="dot" />
      {status}
    </span>
  );
}

const CLASS_CLASS: Record<string, string> = {
  'Highly Confidential': 'c-hc',
  Confidential: 'c-c',
  Restricted: 'c-r',
  Internal: 'c-i',
  Public: 'c-i',
  PII: 'c-pii',
  Financial: 'c-r',
};

export function ClassChips({ values }: { values: string[] }) {
  if (!values.length) return <span className="faint">—</span>;
  return (
    <span className="row wrap" style={{ gap: 4 }}>
      {values.map((v) => (
        <span key={v} className={`chip ${CLASS_CLASS[v] ?? 'c-i'}`}>
          {v}
        </span>
      ))}
    </span>
  );
}

export function Src({ system, lg }: { system: System; lg?: boolean }) {
  const code = SYSTEM_CODE[system];
  return (
    <span className={`src ${code}${lg ? ' lg' : ''}`} title={system}>
      {code}
    </span>
  );
}

export function SrcStack({ systems }: { systems: System[] }) {
  return (
    <span className="src-stack">
      {systems.map((s) => (
        <Src key={s} system={s} />
      ))}
    </span>
  );
}

const PROV_LABEL: Record<ProvEntry['kind'], (s: string) => string> = {
  source: (s) => s,
  chosen: (s) => `Chosen · ${s}`,
  merged: (s) => `Merged · ${s}`,
  manual: (s) => `Manual · ${s}`,
  edited: (s) => `Edited · ${s}`,
  derived: (s) => `From ${s}`,
};

export function Prov({ p, locked }: { p?: ProvEntry; locked?: boolean }) {
  if (locked)
    return (
      <span className="prov locked" title="Source-derived. Change it in the source system.">
        <Lock size={11} /> Source-derived
      </span>
    );
  if (!p) return null;
  return (
    <span className={`prov ${p.kind}`} title="Where this value came from">
      {PROV_LABEL[p.kind](p.source)}
    </span>
  );
}

const AVATAR_GRADIENTS = [
  ['#6366f1', '#8b5cf6'],
  ['#0ea5e9', '#6366f1'],
  ['#10b981', '#0d9488'],
  ['#f59e0b', '#f97316'],
  ['#ec4899', '#a855f7'],
  ['#14b8a6', '#0ea5e9'],
  ['#f43f5e', '#f97316'],
];

/** Initials on a gradient picked from the name, so each person keeps the same colour everywhere. */
export function Avatar({ name, sm, lg }: { name: string; sm?: boolean; lg?: boolean }) {
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const hash = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [a, b] = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return (
    <span className={`avatar${sm ? ' sm' : ''}${lg ? ' lg' : ''}`} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }}>
      {initials}
    </span>
  );
}

export function Person({ name }: { name: string | null | undefined }) {
  if (!name) return <span className="faint">Unassigned</span>;
  return (
    <span className="row" style={{ gap: 6 }}>
      <Avatar name={name} sm />
      <span>{name}</span>
    </span>
  );
}

export type Tone = 'indigo' | 'violet' | 'emerald' | 'amber' | 'rose' | 'sky' | 'teal' | 'slate';

export function Metric({ label, value, hint, warn, onClick, icon: Icon, tone = 'indigo', selected }: { label: string; value: ReactNode; hint?: string; warn?: boolean; onClick?: () => void; icon?: LucideIcon; tone?: Tone; selected?: boolean }) {
  const cls = `metric t-${tone}${warn ? ' warn' : ''}${onClick ? ' clickable' : ''}${selected ? ' selected' : ''}`;
  const body = (
    <>
      {Icon && (
        <span className="m-icon">
          <Icon size={19} />
        </span>
      )}
      <div style={{ minWidth: 0 }}>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {hint && <div className="hint">{hint}</div>}
      </div>
    </>
  );
  return onClick ? (
    <button className={cls} onClick={onClick} style={{ font: 'inherit' }}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function PageHeader({ title, sub, crumbs, actions, children, icon: Icon }: { title: ReactNode; sub?: ReactNode; crumbs?: { label: string; to?: string }[]; actions?: ReactNode; children?: ReactNode; icon?: LucideIcon }) {
  return (
    <>
      {crumbs && (
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((c, i) => (
            <span key={i} className="row" style={{ gap: 6 }}>
              {i > 0 && <span className="faint">/</span>}
              {c.to ? <Link to={c.to}>{c.label}</Link> : <span>{c.label}</span>}
            </span>
          ))}
        </nav>
      )}
      <header className="page-header">
        {Icon && (
          <span className="page-icon">
            <Icon size={22} />
          </span>
        )}
        <div style={{ minWidth: 0, flex: 1 }}>
          <h1>{title}</h1>
          {sub && <div className="sub">{sub}</div>}
          {children}
        </div>
        {actions && <div className="row">{actions}</div>}
      </header>
    </>
  );
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      {icon && <div className="icon">{icon}</div>}
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  );
}

export function Callout({ tone = 'info', title, children, action }: { tone?: 'info' | 'warn' | 'danger' | 'success' | 'neutral'; title?: ReactNode; children?: ReactNode; action?: ReactNode }) {
  const Icon = tone === 'success' ? CircleCheck : tone === 'warn' || tone === 'danger' ? TriangleAlert : Info;
  return (
    <div className={`callout ${tone}`}>
      <Icon size={16} />
      <div style={{ flex: 1 }}>
        {title && <div className="title">{title}</div>}
        {children && <div>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ title, sub, onClose, children, footer, wide }: { title: ReactNode; sub?: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-h">
          <div style={{ flex: 1 }}>
            <h2>{title}</h2>
            {sub && <div className="muted small" style={{ marginTop: 4 }}>{sub}</div>}
          </div>
          <button className="btn ghost sm icon" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

export function Pager({ page, pageSize, total, onPage, noun = 'items' }: { page: number; pageSize: number; total: number; onPage: (p: number) => void; noun?: string }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="pager">
      <span>
        {from}–{to} of {total} {noun}
      </span>
      <span className="spacer" />
      <button className="btn sm" disabled={page === 0} onClick={() => onPage(page - 1)}>
        Previous
      </button>
      <span>
        Page {page + 1} of {pages}
      </span>
      <button className="btn sm" disabled={page >= pages - 1} onClick={() => onPage(page + 1)}>
        Next
      </button>
    </div>
  );
}

export function Steps({ steps, current }: { steps: string[]; current: number }) {
  return (
    <div className="steps">
      {steps.map((s, i) => (
        <span key={s} className="row" style={{ gap: 6 }}>
          {i > 0 && <span className="step-sep">→</span>}
          <span className={`step${i < current ? ' done' : i === current ? ' current' : ''}`}>
            <span className="n">{i < current ? '✓' : i + 1}</span>
            {s}
          </span>
        </span>
      ))}
    </div>
  );
}

export const STEWARD_FLOW = ['Resolve sources', 'Link glossary terms', 'Enrich business metadata', 'Submit for approval'];

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>
          {t.tone === 'success' ? <CircleCheck size={16} /> : t.tone === 'warning' ? <TriangleAlert size={16} /> : <Info size={16} />}
          <span style={{ flex: 1 }}>{t.text}</span>
          <button className="btn ghost xs icon" style={{ color: '#fff' }} onClick={() => dismissToast(t.id)} aria-label="Dismiss">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}

export function Bar({ value, tone }: { value: number; tone?: 'good' | 'warn' }) {
  return (
    <div className={`bar${tone ? ` ${tone}` : ''}`}>
      <span style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}
