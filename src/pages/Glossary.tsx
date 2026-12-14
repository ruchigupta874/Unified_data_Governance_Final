import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Link2, Pencil, Plus, Search, X } from 'lucide-react';
import type { GlossaryTerm, TermStatus } from '../data/types';
import { DOMAINS } from '../data/seed';
import { useStore } from '../state/store';
import { assetSystems, displayName, linkedAssets } from '../state/selectors';
import { Callout, Empty, Modal, PageHeader, SrcStack, StatusChip } from '../components/ui';

const TERM_CHIP: Record<TermStatus, string> = { Approved: 'green', Draft: 'neutral', 'Pending approval': 'blue', Conflict: 'amber' };

export function Glossary() {
  const { data, actions } = useStore();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'All' | TermStatus>('All');
  const [linking, setLinking] = useState(false);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState(false);

  const list = useMemo(
    () => data.terms.filter((t) => (status === 'All' || t.status === status) && `${t.name} ${t.synonyms} ${t.domain}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => a.name.localeCompare(b.name)),
    [data.terms, q, status],
  );
  const selectedId = params.get('term') ?? list[0]?.id;
  const term = data.terms.find((t) => t.id === selectedId);
  const select = (id: string) => {
    setEditing(false);
    params.set('term', id);
    setParams(params, { replace: true });
  };

  return (
    <div className="page">
      <PageHeader
        title="Business Glossary"
        icon={BookOpen}
        sub="Shared business vocabulary. Link terms to assets here, or from the Glossary tab of any asset; both stay in sync."
        actions={
          <button className="btn primary" onClick={() => setCreating(true)}>
            <Plus size={16} /> New term
          </button>
        }
      />
      <div style={{ display: 'grid', gridTemplateColumns: '340px minmax(0, 1fr)', gap: 20, alignItems: 'start' }}>
        <div className="card">
          <div className="toolbar" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
            <div className="search">
              <Search size={15} />
              <input placeholder="Search terms" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%' }} />
            </div>
            <div className="filter-chips">
              {(['All', 'Approved', 'Pending approval', 'Conflict'] as const).map((s) => (
                <button key={s} className={`fchip${status === s ? ' on' : ''}`} onClick={() => setStatus(s)}>
                  {s} <span className="n">{s === 'All' ? data.terms.length : data.terms.filter((t) => t.status === s).length}</span>
                </button>
              ))}
            </div>
          </div>
          <div style={{ maxHeight: 'calc(100vh - 260px)', overflowY: 'auto' }}>
            {list.map((t) => (
              <button key={t.id} className={`picker-item${t.id === selectedId ? ' selected' : ''}`} style={{ borderRadius: 0, borderBottom: '1px solid var(--divider)', padding: '11px 18px' }} onClick={() => select(t.id)}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="strong">{t.name}</span>
                    {t.status !== 'Approved' && <span className={`chip ${TERM_CHIP[t.status]}`}>{t.status}</span>}
                  </div>
                  <div className="xs muted">
                    {t.domain} · {linkedAssets(data, t.id).length} asset{linkedAssets(data, t.id).length === 1 ? '' : 's'}
                  </div>
                </div>
              </button>
            ))}
            {list.length === 0 && <div className="empty small">No terms match.</div>}
          </div>
        </div>

        {term ? (
          <TermDetail
            key={term.id}
            term={term}
            editing={editing}
            setEditing={setEditing}
            onLink={() => setLinking(true)}
          />
        ) : (
          <div className="card">
            <Empty icon={<BookOpen size={20} />} title="Select a term" />
          </div>
        )}
      </div>

      {linking && term && <LinkAssets termId={term.id} onClose={() => setLinking(false)} />}
      {creating && (
        <NewTerm
          onClose={() => setCreating(false)}
          onCreate={(t) => {
            const id = actions.createTerm(t);
            setCreating(false);
            select(id);
          }}
        />
      )}
    </div>
  );
}

function TermDetail({ term, editing, setEditing, onLink }: { term: GlossaryTerm; editing: boolean; setEditing: (v: boolean) => void; onLink: () => void }) {
  const { data, user, actions } = useStore();
  const navigate = useNavigate();
  const assets = linkedAssets(data, term.id);
  const [def, setDef] = useState(term.definition);
  const [syn, setSyn] = useState(term.synonyms);
  const [custom, setCustom] = useState('');
  const canApprove = term.status === 'Pending approval';

  return (
    <div className="stack">
      <div className="card">
        <div className="card-b">
          <div className="row top">
            <div style={{ flex: 1 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <h2 style={{ fontSize: 20, fontWeight: 650 }}>{term.name}</h2>
                <span className={`chip ${TERM_CHIP[term.status]}`}>{term.status}</span>
              </div>
              <div className="small muted" style={{ marginTop: 2 }}>
                {term.domain} · source {term.source} · updated {term.updated}
              </div>
            </div>
            {term.status !== 'Conflict' && !editing && (
              <button className="btn sm" onClick={() => setEditing(true)}>
                <Pencil size={13} /> Edit
              </button>
            )}
          </div>

          {term.status === 'Conflict' && term.altDefinition && (
            <div style={{ marginTop: 16 }} className="stack-sm">
              <Callout tone="warn" title="Two sources define this term differently">
                Choose the definition everyone should use. The choice goes to an approver before it becomes official.
              </Callout>
              <div className="grid-2">
                {[{ source: term.source, text: term.definition }, term.altDefinition].map((d) => (
                  <div key={d.source} className="src-card">
                    <div className="xs muted strong">{d.source.toUpperCase()}</div>
                    <div>{d.text}</div>
                    <button className="btn sm" style={{ alignSelf: 'flex-start', marginTop: 'auto' }} onClick={() => actions.resolveTermConflict(term.id, d.text, d.source)}>
                      Use this definition
                    </button>
                  </div>
                ))}
              </div>
              <div className="field">
                <label>Or write a combined definition</label>
                <div className="row top">
                  <textarea className="textarea" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="e.g. A customer with a billable transaction in the last 12 months. Marketing’s 6-month ‘engaged customer’ is a separate term." />
                  <button className="btn" disabled={!custom.trim()} onClick={() => actions.resolveTermConflict(term.id, custom.trim(), `Manual · ${user.name}`)}>
                    Use mine
                  </button>
                </div>
              </div>
            </div>
          )}

          {term.status === 'Pending approval' && (
            <div style={{ marginTop: 16 }}>
              <Callout
                tone="info"
                title="Waiting for approval"
                action={
                  canApprove ? (
                    <div className="row">
                      <button className="btn sm" onClick={() => actions.returnTerm(term.id)}>Return</button>
                      <button className="btn sm primary" onClick={() => actions.approveTerm(term.id)}>Approve</button>
                    </div>
                  ) : undefined
                }
              >
                Submitted by {term.submittedBy}{term.approver ? `, assigned to ${term.approver}` : ''}. Linked assets show it as “New · needs approval” until then.
              </Callout>
            </div>
          )}

          {term.status !== 'Conflict' && (
            <div style={{ marginTop: 16 }}>
              {editing ? (
                <div className="stack-sm">
                  <div className="field">
                    <label>Definition</label>
                    <textarea className="textarea" value={def} onChange={(e) => setDef(e.target.value)} />
                  </div>
                  <div className="field">
                    <label>Synonyms</label>
                    <input className="input" value={syn} onChange={(e) => setSyn(e.target.value)} />
                  </div>
                  <div className="row">
                    <button className="btn sm primary" disabled={!def.trim()} onClick={() => { actions.updateTerm(term.id, { definition: def.trim(), synonyms: syn.trim() || '—' }); setEditing(false); }}>
                      Save
                    </button>
                    <button className="btn sm" onClick={() => { setDef(term.definition); setSyn(term.synonyms); setEditing(false); }}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <p style={{ fontSize: 15 }}>{term.definition}</p>
                  <dl className="kv" style={{ marginTop: 16 }}>
                    <dt>Synonyms</dt>
                    <dd>{term.synonyms}</dd>
                    <dt>Owner</dt>
                    <dd>{term.owner}</dd>
                    <dt>Steward</dt>
                    <dd>{term.steward}</dd>
                  </dl>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <h3>Linked assets</h3>
          <span className="chip neutral">{assets.length}</span>
          <span className="spacer" />
          <button className="btn sm" onClick={onLink}>
            <Link2 size={14} /> Link assets
          </button>
        </div>
        {assets.length === 0 ? (
          <Empty title="No assets use this term yet">Link the tables, files and reports this term describes.</Empty>
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Sources</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {assets.map((a) => (
                <tr key={a.id}>
                  <td>
                    <button className="link-btn" onClick={() => navigate(`/assets?open=${a.id}`)}>
                      {displayName(a)}
                    </button>
                    {a.business?.name && <div className="cell-sub mono">{a.technicalName}</div>}
                  </td>
                  <td><SrcStack systems={assetSystems(data, a)} /></td>
                  <td><StatusChip status={a.status} /></td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn ghost xs icon" title="Remove link" aria-label={`Unlink ${displayName(a)}`} onClick={() => actions.unlink(a.id, term.id)}>
                      <X size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function LinkAssets({ termId, onClose }: { termId: string; onClose: () => void }) {
  const { data, actions, notify } = useStore();
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const already = new Set(linkedAssets(data, termId).map((a) => a.id));
  const term = data.terms.find((t) => t.id === termId)!;
  const list = data.assets.filter((a) => `${a.technicalName} ${a.business?.name ?? ''}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Modal
      title={`Link assets to “${term.name}”`}
      onClose={onClose}
      wide
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button
            className="btn primary"
            disabled={!picked.length}
            onClick={() => {
              picked.forEach((id) => actions.link(id, termId, true));
              notify(`${picked.length} asset${picked.length > 1 ? 's' : ''} linked to “${term.name}”`);
              onClose();
            }}
          >
            Link {picked.length || ''} asset{picked.length === 1 ? '' : 's'}
          </button>
        </>
      }
    >
      <div className="search" style={{ marginBottom: 10 }}>
        <Search size={15} />
        <input placeholder="Search assets" value={q} onChange={(e) => setQ(e.target.value)} autoFocus style={{ width: '100%' }} />
      </div>
      <div className="card" style={{ maxHeight: 360, overflowY: 'auto' }}>
        {list.map((a) => {
          const isLinked = already.has(a.id);
          const on = picked.includes(a.id);
          return (
            <label key={a.id} className="picker-item" style={{ borderRadius: 0, borderBottom: '1px solid var(--divider)', cursor: isLinked ? 'default' : 'pointer', opacity: isLinked ? 0.55 : 1 }}>
              <input type="checkbox" disabled={isLinked} checked={isLinked || on} onChange={() => setPicked((p) => (on ? p.filter((x) => x !== a.id) : [...p, a.id]))} />
              <div style={{ flex: 1 }}>
                <div className="strong small">{displayName(a)}</div>
                <div className="xs muted mono">{a.fqn}</div>
              </div>
              <SrcStack systems={assetSystems(data, a)} />
              {isLinked ? <span className="xs muted">Linked</span> : <StatusChip status={a.status} />}
            </label>
          );
        })}
      </div>
    </Modal>
  );
}

function NewTerm({ onClose, onCreate }: { onClose: () => void; onCreate: (t: { name: string; definition: string; domain: string; synonyms: string }) => void }) {
  const [t, setT] = useState({ name: '', definition: '', domain: 'Customer', synonyms: '' });
  return (
    <Modal
      title="New glossary term"
      sub="New terms are sent to an approver before they become official."
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!t.name.trim() || !t.definition.trim()} onClick={() => onCreate({ ...t, name: t.name.trim(), definition: t.definition.trim(), synonyms: t.synonyms.trim() || '—' })}>
            Submit for approval
          </button>
        </>
      }
    >
      <div className="form-grid">
        <div className="field">
          <label>Name <span className="req">*</span></label>
          <input className="input" value={t.name} onChange={(e) => setT({ ...t, name: e.target.value })} autoFocus />
        </div>
        <div className="field">
          <label>Domain</label>
          <select className="select" value={t.domain} onChange={(e) => setT({ ...t, domain: e.target.value })}>
            {Object.keys(DOMAINS).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="field span-2">
          <label>Definition <span className="req">*</span></label>
          <textarea className="textarea" value={t.definition} onChange={(e) => setT({ ...t, definition: e.target.value })} />
        </div>
        <div className="field span-2">
          <label>Synonyms</label>
          <input className="input" value={t.synonyms} onChange={(e) => setT({ ...t, synonyms: e.target.value })} placeholder="Comma separated" />
        </div>
      </div>
    </Modal>
  );
}
