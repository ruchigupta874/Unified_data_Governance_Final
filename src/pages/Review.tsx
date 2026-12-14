import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, CircleCheck, Database, Gauge, MessageSquareWarning, PenLine, Tags } from 'lucide-react';
import type { BusinessKey, TabKey } from '../data/types';
import { useStore } from '../state/store';
import { assetById, assetRecords, BUSINESS_KEYS, completeness, displayName, labelOf, linkedTerms, valueText } from '../state/selectors';
import { AssetTabs, modelFromAsset } from '../components/AssetTabs';
import { Callout, Empty, Metric, PageHeader, Prov, Src, StatusChip } from '../components/ui';

const FLAGS = ['Business name', 'Description', 'Classification', 'Ownership', 'Data contract', 'Service levels', 'Glossary terms'];
const DECISION_KINDS = new Set(['chosen', 'manual', 'edited']);

export function Review() {
  const { id } = useParams();
  const { data, user, actions } = useStore();
  const navigate = useNavigate();
  const [comment, setComment] = useState('');
  const [flags, setFlags] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [tab, setTab] = useState<TabKey>('technical');
  const [tried, setTried] = useState(false);
  const asset = id ? assetById(data, id) : undefined;

  if (!asset || !asset.business)
    return (
      <div className="page">
        <Empty title="Nothing to review" action={<Link to="/work-queue?tab=approval">Back to Work Queue</Link>} />
      </div>
    );

  const b = asset.business;
  const prev = asset.published;
  const terms = linkedTerms(data, asset.id);
  const comp = completeness(b, terms.length);
  const ownSubmission = asset.submission?.by === user.name;
  const pending = asset.status === 'Pending approval';
  const decisions = BUSINESS_KEYS.filter((k) => DECISION_KINDS.has(asset.provenance[k]?.kind ?? ''));
  const isFilled = (k: BusinessKey) => !!valueText(b, k) || (!!prev && !!valueText(prev.business, k));
  const changed = prev ? BUSINESS_KEYS.filter((k) => valueText(prev.business, k) !== valueText(b, k)) : [];
  const fields = prev ? (showAll ? BUSINESS_KEYS.filter(isFilled) : changed) : BUSINESS_KEYS.filter(isFilled);

  const requestChanges = () => {
    setTried(true);
    if (!comment.trim()) return;
    actions.requestChanges(asset.id, comment.trim(), flags);
    navigate('/work-queue?tab=approval');
  };

  return (
    <div className="page">
      <div className="hero">
      <PageHeader
        crumbs={[{ label: 'Work Queue', to: '/work-queue?tab=approval' }, { label: 'Review' }]}
        title={
          <span className="row wrap" style={{ gap: 10 }}>
            Review · {displayName(asset)}
            <span className={`chip ${prev ? 'outline' : 'accent'}`}>{prev ? `Update to v${prev.version + 1}` : 'New golden record'}</span>
            <StatusChip status={asset.status} />
          </span>
        }
        sub={
          <span>
            <span className="mono">{asset.fqn}</span>
            {asset.submission && ` · submitted by ${asset.submission.by}, ${asset.submission.at}`}
          </span>
        }
      />
      </div>

      <div className="layout-side">
        <div className="stack">
          {asset.submission?.note && (
            <Callout tone="neutral" title={`Note from ${asset.submission.by}`}>
              “{asset.submission.note}”
            </Callout>
          )}

          <div className="metrics compact" style={{ marginBottom: 0, gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
            <Metric label="Completeness" value={`${comp.pct}%`} hint={`required ${comp.requiredDone}/${comp.requiredTotal}`} warn={!comp.ready} icon={CircleCheck} tone="emerald" />
            <Metric label={prev ? 'Fields changed' : 'Steward decisions'} value={prev ? changed.length : decisions.length} hint={prev ? `since v${prev.version}` : 'chosen, entered or edited'} icon={PenLine} tone="violet" />
            <Metric label="Sources" value={assetRecords(data, asset).length} hint="linked records" icon={Database} tone="sky" />
            <Metric label="Glossary terms" value={terms.length} hint={terms.some((t) => t.status !== 'Approved') ? 'some not yet approved' : 'all approved'} icon={Tags} tone="indigo" />
            <Metric label="Data quality" value={asset.dq?.dims.length ? asset.dq.score : '—'} hint={asset.dq ? `target ${asset.dq.target}` : 'no checks'} warn={!!asset.dq && asset.dq.score < asset.dq.target} icon={Gauge} tone="teal" />
          </div>

          <div className="card">
            <div className="card-h">
              <h2>{prev ? `What changed since v${prev.version}` : 'Proposed business metadata'}</h2>
              <span className="spacer" />
              {prev && (
                <label className="row small" style={{ cursor: 'pointer' }}>
                  <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> Show unchanged fields
                </label>
              )}
              {!prev && <span className="small muted">Highlighted rows are steward decisions</span>}
            </div>
            <div className="table-wrap">
              <table className="t">
                <thead>
                  <tr>
                    <th style={{ width: 160 }}>Field</th>
                    <th>{prev ? `Approved v${prev.version}` : 'What the sources said'}</th>
                    <th>Proposed</th>
                    <th>Provenance</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map((k) => {
                    const p = asset.provenance[k];
                    const isDecision = DECISION_KINDS.has(p?.kind ?? '');
                    const before = prev ? valueText(prev.business, k) : asset.sourceValues[k] ?? (p?.kind === 'source' || p?.kind === 'merged' || p?.kind === 'derived' ? 'Same as proposed' : '');
                    const isChanged = prev ? valueText(prev.business, k) !== valueText(b, k) : isDecision;
                    return (
                      <tr key={k} className={isChanged ? 'conflict-row' : undefined}>
                        <td className="strong small">{labelOf(k)}</td>
                        <td className="small muted">{before || <span className="faint">Not provided</span>}</td>
                        <td className="small">{valueText(b, k) || <span className="faint">Removed</span>}</td>
                        <td><Prov p={k === 'techDescription' ? { source: asset.system, kind: 'derived' } : p} /></td>
                      </tr>
                    );
                  })}
                  {fields.length === 0 && (
                    <tr>
                      <td colSpan={4} className="muted">No business fields changed. Only links or quality rules were updated.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <h2>Glossary terms</h2>
              <span className="chip neutral">{terms.length}</span>
            </div>
            <div className="card-b row wrap" style={{ gap: 6 }}>
              {terms.length === 0 && <span className="muted small">No terms linked.</span>}
              {terms.map((t) => (
                <span key={t.id} className={`chip ${t.status === 'Approved' ? 'outline' : t.status === 'Conflict' ? 'amber' : 'blue'}`} title={t.definition}>
                  {t.name}
                  {t.status === 'Conflict' ? ' · definition conflict' : t.status !== 'Approved' ? ' · new' : ''}
                </span>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <h2>Source-derived details</h2>
              <span className="spacer" />
              <span className="row small muted" style={{ gap: 6 }}>
                <Src system={asset.system} /> read-only
              </span>
            </div>
            <AssetTabs model={modelFromAsset(asset)} tab={tab} onTab={setTab} />
          </div>
        </div>

        <aside className="sticky">
          <div className="card">
            <div className="card-h">
              <h3>Your decision</h3>
            </div>
            {!pending ? (
              <div className="card-b">
                <Callout tone="success">This submission has been decided. Its status is “{asset.status}”.</Callout>
              </div>
            ) : (
              <>
                <div className="card-b stack">
                  {ownSubmission && (
                    <Callout tone="neutral" title="You submitted this record">
                      In production a second person approves it (four-eyes rule). This prototype lets you decide because you hold every role.
                    </Callout>
                  )}
                  <div className="field">
                    <label>Flag what needs work</label>
                    <div className="filter-chips">
                      {FLAGS.map((f) => {
                        const on = flags.includes(f);
                        return (
                          <button key={f} className={`fchip${on ? ' on' : ''}`} onClick={() => setFlags((x) => (on ? x.filter((y) => y !== f) : [...x, f]))}>
                            {f}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="cmt">Comment</label>
                    <textarea id="cmt" className="textarea" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Required when requesting changes" style={tried && !comment.trim() ? { borderColor: 'var(--red-text)' } : undefined} />
                    {tried && !comment.trim() && <span className="help" style={{ color: 'var(--red-text)' }}>Tell the steward what to change.</span>}
                  </div>
                  {!comp.ready && <Callout tone="warn">Required fields are missing: {comp.missingRequired.map((m) => m.label).join(', ')}.</Callout>}
                </div>
                <div className="card-f" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                  <button
                    className="btn primary"
                    disabled={!comp.ready}
                    onClick={() => {
                      actions.approve(asset.id, comment.trim());
                      navigate(`/golden-records/${asset.id}`);
                    }}
                  >
                    <Check size={15} /> Approve and publish
                  </button>
                  <button className="btn danger" onClick={requestChanges}>
                    <MessageSquareWarning size={15} /> Request changes
                  </button>
                </div>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
