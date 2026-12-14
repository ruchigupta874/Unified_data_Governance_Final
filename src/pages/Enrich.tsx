import { useMemo, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Save, Send, Undo2 } from 'lucide-react';
import type { Business, BusinessKey, ProvEntry, Provenance, TabKey } from '../data/types';
import { APPROVERS, BUSINESS_TYPES, CLASSIFICATIONS, DOMAINS, EMPTY_BUSINESS, OWNERS, POLICIES, STEWARDS } from '../data/seed';
import { useStore } from '../state/store';
import { assetById, assetRecords, completeness, displayName, labelOf, linkedTerms } from '../state/selectors';
import { AssetTabs, modelFromAsset } from '../components/AssetTabs';
import { Bar, Callout, Empty, Modal, PageHeader, Person, Prov, Src, STEWARD_FLOW, StatusChip, Steps } from '../components/ui';

/** Declared outside Enrich so inputs keep focus while typing. */
function FieldShell({ label, req, span, prov, was, onRevert, children }: { label: string; req?: boolean; span?: boolean; prov?: ProvEntry; was: string; onRevert?: () => void; children: ReactNode }) {
  return (
    <div className={`field${span ? ' span-2' : ''}`}>
      <div className="field-label">
        <span>
          {label} {req && <span className="req">*</span>}
        </span>
        <span className="spacer" />
        <Prov p={prov} />
      </div>
      {children}
      {was && (
        <div className="help row" style={{ gap: 6 }}>
          Was: {was}
          {onRevert && (
            <button type="button" className="link-btn xs" onClick={onRevert}>
              <Undo2 size={11} /> Revert
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Enrich() {
  const { id } = useParams();
  const { data, user, actions } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as TabKey | null) ?? 'business';
  const asset = id ? assetById(data, id) : undefined;

  const original = asset?.business ?? null;
  const [draft, setDraft] = useState<Business>(() => ({ ...EMPTY_BUSINESS, ...(asset?.business ?? {}), steward: asset?.business?.steward || user.name }));
  const [prov, setProv] = useState<Provenance>(() => ({ ...(asset?.provenance ?? {}), ...(!asset?.business?.steward ? { steward: { source: user.name, kind: 'manual' as const } } : {}) }));
  const [submitting, setSubmitting] = useState(false);
  const [approver, setApprover] = useState(APPROVERS.find((a) => a !== user.name) ?? '');
  const [note, setNote] = useState('');

  const terms = asset ? linkedTerms(data, asset.id) : [];
  const comp = completeness(draft, terms.length);
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(asset?.business ?? null), [draft, asset?.business]);

  if (!asset)
    return (
      <div className="page">
        <Empty title="Asset not found" action={<Link to="/assets">Back to assets</Link>} />
      </div>
    );

  const locked = asset.status === 'Pending approval';
  const setTab = (t: TabKey) => {
    params.set('tab', t);
    setParams(params, { replace: true });
  };

  const set = <K extends BusinessKey>(k: K, v: Business[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    const was = original?.[k];
    const same = JSON.stringify(was ?? (Array.isArray(v) ? [] : '')) === JSON.stringify(v);
    setProv((p) => ({ ...p, [k]: same ? asset.provenance[k] : { source: user.name, kind: was && (!Array.isArray(was) || was.length) ? 'edited' : 'manual' } }));
  };
  const revert = (k: BusinessKey) => {
    setDraft((d) => ({ ...d, [k]: original?.[k] ?? EMPTY_BUSINESS[k] }));
    setProv((p) => ({ ...p, [k]: asset.provenance[k] }));
  };

  const editedCount = (Object.keys(prov) as BusinessKey[]).filter((k) => prov[k]?.kind === 'edited' || prov[k]?.kind === 'manual').length;
  const step = tab === 'glossary' ? 1 : 2;

  /** A plain function, not a component, so inputs are not remounted on each keystroke. */
  const field = ({ k, label, req, span }: { k: BusinessKey; label?: string; req?: boolean; span?: boolean }, children: ReactNode) => {
    const was = original?.[k];
    const wasText = Array.isArray(was) ? was.join(' · ') : was ?? '';
    const changed = !!original && JSON.stringify(was) !== JSON.stringify(draft[k]);
    const filled = Array.isArray(draft[k]) ? (draft[k] as string[]).length > 0 : !!draft[k];
    return (
      <FieldShell key={k} label={label ?? labelOf(k)} req={req} span={span} prov={filled ? prov[k] : undefined} was={changed ? wasText : ''} onRevert={locked ? undefined : () => revert(k)}>
        {children}
      </FieldShell>
    );
  };

  const opts = (list: string[], current: string) => (current && !list.includes(current) ? [current, ...list] : list);

  const form = (
    <fieldset disabled={locked} style={{ border: 0, padding: 0, margin: 0 }}>
      <div className="card">
        <div className="form-section">
          <h3>Identity</h3>
          <div className="form-grid">
            {field({ k: 'name', req: true }, <>
              <input className="input" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Customer Master" />
            </>)}
            {field({ k: 'type', req: true }, <>
              <select className="select" value={draft.type} onChange={(e) => set('type', e.target.value)}>
                <option value="">Choose…</option>
                {opts(BUSINESS_TYPES, draft.type).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </>)}
            {field({ k: 'description', req: true, span: true }, <>
              <textarea className="textarea" value={draft.description} onChange={(e) => set('description', e.target.value)} placeholder="What is this data, in business terms? Who uses it and for what?" />
            </>)}
            {draft.techDescription && (
              <div className="field span-2">
                <div className="field-label">
                  Technical description <span className="spacer" /> <Prov p={{ source: asset.system, kind: 'derived' }} />
                </div>
                <div className="small muted" style={{ background: 'var(--subtle)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px' }}>{draft.techDescription}</div>
              </div>
            )}
          </div>
        </div>
        <div className="form-section">
          <h3>Ownership & classification</h3>
          <div className="form-grid">
            {field({ k: 'domain', req: true }, <>
              <select className="select" value={draft.domain} onChange={(e) => { set('domain', e.target.value); set('subdomain', ''); }}>
                <option value="">Choose…</option>
                {opts(Object.keys(DOMAINS), draft.domain).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </>)}
            {field({ k: 'subdomain', req: true }, <>
              <select className="select" value={draft.subdomain} onChange={(e) => set('subdomain', e.target.value)} disabled={!draft.domain}>
                <option value="">{draft.domain ? 'Choose…' : 'Choose a domain first'}</option>
                {opts(DOMAINS[draft.domain] ?? [], draft.subdomain).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </>)}
            {field({ k: 'owner', req: true }, <>
              <select className="select" value={draft.owner} onChange={(e) => set('owner', e.target.value)}>
                <option value="">Choose…</option>
                {opts(OWNERS, draft.owner).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </>)}
            {field({ k: 'steward', req: true }, <>
              <select className="select" value={draft.steward} onChange={(e) => set('steward', e.target.value)}>
                <option value="">Choose…</option>
                {opts(STEWARDS, draft.steward).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </>)}
            {field({ k: 'classifications', req: true, span: true }, <>
              <div className="filter-chips">
                {CLASSIFICATIONS.map((c) => {
                  const on = draft.classifications.includes(c);
                  return (
                    <button key={c} type="button" className={`fchip${on ? ' on' : ''}`} onClick={() => set('classifications', on ? draft.classifications.filter((x) => x !== c) : [...draft.classifications, c])}>
                      {on ? '✓ ' : ''}
                      {c}
                    </button>
                  );
                })}
              </div>
            </>)}
          </div>
        </div>
        <div className="form-section">
          <h3>Data contract <span className="xs muted" style={{ fontWeight: 400 }}>Recommended</span></h3>
          <div className="form-grid">
            {field({ k: 'contractName', label: 'Contract name' }, <>
              <input className="input" value={draft.contractName} onChange={(e) => set('contractName', e.target.value)} placeholder="e.g. customer-master" />
            </>)}
            {field({ k: 'contractVersion', label: 'Version' }, <>
              <input className="input" value={draft.contractVersion} onChange={(e) => set('contractVersion', e.target.value)} placeholder="1.0" />
            </>)}
            {field({ k: 'contractPolicy', label: 'Change policy', span: true }, <>
              <select className="select" value={draft.contractPolicy} onChange={(e) => set('contractPolicy', e.target.value)}>
                <option value="">Choose…</option>
                {opts(POLICIES, draft.contractPolicy).map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </>)}
          </div>
        </div>
        <div className="form-section">
          <h3>Service levels <span className="xs muted" style={{ fontWeight: 400 }}>Recommended</span></h3>
          <div className="form-grid">
            {field({ k: 'slaFreshness', label: 'Freshness' }, <>
              <input className="input" value={draft.slaFreshness} onChange={(e) => set('slaFreshness', e.target.value)} placeholder="Daily by 07:00 UTC" />
            </>)}
            {field({ k: 'slaAvailability', label: 'Availability' }, <>
              <input className="input" value={draft.slaAvailability} onChange={(e) => set('slaAvailability', e.target.value)} placeholder="99.5% monthly" />
            </>)}
            {field({ k: 'slaResponse', label: 'Incident response' }, <>
              <input className="input" value={draft.slaResponse} onChange={(e) => set('slaResponse', e.target.value)} placeholder="4 business hours" />
            </>)}
          </div>
        </div>
        <div className="form-section">
          <h3>Notes for consumers</h3>
          <textarea className="textarea" value={draft.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Known caveats, masking rules, how to request access…" />
        </div>
      </div>
    </fieldset>
  );

  const records = assetRecords(data, asset);

  return (
    <div className="page">
      <div className="hero">
      <PageHeader
        crumbs={[{ label: 'Assets', to: '/assets' }, { label: displayName(asset) }, { label: 'Enrich' }]}
        title={
          <span className="row" style={{ gap: 10 }}>
            {displayName(asset)} <StatusChip status={asset.status} />
            {asset.published && <span className="chip outline">Golden record v{asset.published.version}</span>}
          </span>
        }
        sub={<span className="mono">{asset.fqn}</span>}
      >
        <div style={{ marginTop: 12 }}>
          <Steps steps={STEWARD_FLOW} current={step} />
        </div>
      </PageHeader>
      </div>

      <div className="layout-side">
        <div className="stack">
          {asset.status === 'Changes requested' && asset.review && (
            <Callout tone="danger" title={`${asset.review.by} requested changes · ${asset.review.at}`}>
              “{asset.review.comment}”
              {asset.review.flags.length > 0 && (
                <div className="row wrap" style={{ marginTop: 6, gap: 4 }}>
                  Flagged: {asset.review.flags.map((f) => <span key={f} className="chip red">{f}</span>)}
                </div>
              )}
            </Callout>
          )}
          {locked && asset.submission && (
            <Callout tone="info" title={`Waiting for ${asset.submission.approver}`} action={asset.submission.by === user.name ? <button className="btn sm" onClick={() => actions.withdraw(asset.id)}>Withdraw to edit</button> : undefined}>
              Submitted by {asset.submission.by} · {asset.submission.at}. The record is read-only while it is being reviewed.
            </Callout>
          )}
          {asset.status === 'Approved' && (
            <Callout tone="neutral">Your edits create a new draft. The published golden record (v{asset.version}) stays unchanged until the new version is approved.</Callout>
          )}
          <div className="card">
            <AssetTabs
              model={modelFromAsset(asset, draft, prov)}
              tab={tab}
              onTab={setTab}
              canLink={!locked}
              canAddRule={!locked}
              businessSlot={<div style={{ margin: -20 }}>{form}</div>}
              readOnlyNote
            />
          </div>
          {tab === 'glossary' && (
            <div className="row" style={{ justifyContent: 'flex-end' }}>
              <button className="btn primary" onClick={() => setTab('business')}>
                Next: enrich business metadata <ArrowRight size={15} />
              </button>
            </div>
          )}
        </div>

        <aside className="stack sticky">
          <div className="card">
            <div className="card-h">
              <h3>Completeness</h3>
              <span className="spacer" />
              <span className="strong">{comp.pct}%</span>
            </div>
            <div className="card-b stack-sm">
              <Bar value={comp.pct} tone={comp.ready ? 'good' : 'warn'} />
              <div className="small">
                Required {comp.requiredDone} of {comp.requiredTotal}
              </div>
              {comp.missingRequired.length > 0 && (
                <div className="small">
                  <div className="muted xs strong" style={{ marginBottom: 4 }}>MISSING (REQUIRED)</div>
                  {comp.missingRequired.map((m) => (
                    <div key={m.key}>
                      <button className="link-btn small" onClick={() => setTab('business')}>{m.label}</button>
                    </div>
                  ))}
                </div>
              )}
              {comp.missingRecommended.length > 0 && (
                <div className="small">
                  <div className="muted xs strong" style={{ marginBottom: 4 }}>RECOMMENDED</div>
                  {comp.missingRecommended.map((m) => (
                    <div key={m.key}>
                      <button className="link-btn small" style={{ color: 'var(--text-3)' }} onClick={() => setTab(m.key === 'terms' ? 'glossary' : 'business')}>{m.label}</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {!locked && (
              <div className="card-f" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                <button className="btn primary" disabled={!comp.ready} onClick={() => setSubmitting(true)} title={comp.ready ? undefined : 'Fill in every required field first'}>
                  <Send size={15} /> Submit for approval
                </button>
                <button className="btn" onClick={() => actions.saveDraft(asset.id, draft, prov)} disabled={!dirty && asset.status === 'Draft'}>
                  <Save size={15} /> Save draft
                </button>
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-h">
              <h3>Sources</h3>
            </div>
            <div className="card-b stack-sm">
              {records.map((r) => (
                <div key={r.id} className="row small">
                  <Src system={r.system} />
                  <div style={{ minWidth: 0 }}>
                    <div className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                    <div className="xs muted">{r.role}{r.id === asset.techRecordId ? ' · technical source' : ''}</div>
                  </div>
                </div>
              ))}
              <div className="xs muted">
                {editedCount > 0 ? `${editedCount} value${editedCount === 1 ? '' : 's'} entered or edited by stewards.` : 'All values come from sources.'}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <h3>Activity</h3>
            </div>
            <div className="card-b">
              <div className="row small" style={{ marginBottom: 10 }}>
                Assignee <span className="spacer" /> <Person name={asset.assignee} />
              </div>
              <ul className="timeline">
                {asset.history.slice(-5).map((h, i) => (
                  <li key={i}>
                    <div>{h.text}</div>
                    <div className="xs muted">{h.by} · {h.at}</div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </aside>
      </div>

      {submitting && (
        <Modal
          title="Submit for approval"
          sub="The approver sees every value with its source, and what you changed."
          onClose={() => setSubmitting(false)}
          footer={
            <>
              <button className="btn" onClick={() => setSubmitting(false)}>Cancel</button>
              <button
                className="btn primary"
                disabled={!approver}
                onClick={() => {
                  actions.submit(asset.id, draft, prov, approver, note.trim());
                  setSubmitting(false);
                  navigate('/work-queue?tab=approval');
                }}
              >
                <Send size={15} /> Submit
              </button>
            </>
          }
        >
          <div className="stack">
            <div className="field">
              <label>Approver</label>
              <select className="select full" value={approver} onChange={(e) => setApprover(e.target.value)}>
                {APPROVERS.filter((a) => a !== user.name).map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
              <span className="help">In production you can’t approve your own work. This prototype still shows it under “Awaiting approval” so you can try both sides.</span>
            </div>
            <div className="field">
              <label>Note for the approver</label>
              <textarea className="textarea" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What changed and why. Mention anything you’d like a second opinion on." />
            </div>
            <div className="callout neutral small">
              {comp.pct}% complete · {terms.length} glossary terms · {editedCount} values entered or edited by stewards
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
