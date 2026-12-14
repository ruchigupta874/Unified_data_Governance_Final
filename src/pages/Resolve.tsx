import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Check, CircleCheck, Lock, Pencil, TriangleAlert } from 'lucide-react';
import type { Business, BusinessKey, ProvEntry, Provenance, ResolutionField, SourceRecord } from '../data/types';
import { EMPTY_BUSINESS } from '../data/seed';
import { useStore } from '../state/store';
import { assetById, fmt, recordById } from '../state/selectors';
import { Callout, Empty, Modal, PageHeader, Prov, Src, STEWARD_FLOW, Steps } from '../components/ui';
import { SYSTEM_CODE } from '../data/types';

interface RowState {
  field: ResolutionField;
  vals: { rec: SourceRecord; v: string }[];
  distinct: string[];
  conflict: boolean;
  value: string;
  prov?: ProvEntry;
  locked: boolean;
  differs: boolean;
  decided: boolean;
  techDescription?: string;
}

const clean = (v: string) => v.replace(/\s*\(object tag\)$/, '').trim();

export function Resolve() {
  const { id } = useParams();
  const { data, user, actions } = useStore();
  const navigate = useNavigate();
  const asset = id ? assetById(data, id) : undefined;

  const allRecords = useMemo(() => {
    if (!asset) return [];
    return [asset.techRecordId, ...asset.candidates.map((c) => c.recordId)].map((rid) => recordById(data, rid)).filter((r): r is SourceRecord => !!r);
  }, [asset, data]);

  const [included, setIncluded] = useState<string[]>(() => (asset ? [asset.techRecordId, ...asset.candidates.filter((c) => !c.distinct).map((c) => c.recordId)] : []));
  const [techSource, setTechSource] = useState(asset?.techRecordId ?? '');
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [manual, setManual] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ key: string; value: string } | null>(null);
  const [done, setDone] = useState(false);

  const cols = allRecords.filter((r) => included.includes(r.id));
  const sys = (rid: string) => recordById(data, rid)?.system ?? rid;

  const rows: RowState[] = useMemo(() => {
    if (!asset?.resolution) return [];
    return asset.resolution.map((field) => {
      const vals = cols.filter((r) => field.values[r.id]).map((rec) => ({ rec, v: field.values[rec.id] }));
      const distinct = [...new Set(vals.map((x) => x.v))];
      const base = { field, vals, distinct, locked: !!field.locked, differs: false, conflict: false, decided: true };
      if (field.locked) {
        const v = field.values[techSource] ?? '—';
        return { ...base, value: v, differs: distinct.length > 1 };
      }
      if (manual[field.key] !== undefined) {
        return { ...base, conflict: !field.merge && distinct.length > 1, value: manual[field.key], prov: { source: user.name, kind: 'manual' } };
      }
      if (field.merge && vals.length > 0) {
        if (field.key === 'terms') {
          const union = [...new Set(vals.flatMap((x) => x.v.split(/,\s*/)))];
          return { ...base, value: union.join(', '), prov: { source: vals.map((x) => x.rec.system).join(' + '), kind: 'merged' } };
        }
        const biz = vals.find((x) => x.rec.role !== 'Technical') ?? vals[0];
        const tech = vals.find((x) => x.rec.role === 'Technical');
        return { ...base, value: biz.v, prov: { source: vals.map((x) => x.rec.system).join(' + '), kind: 'merged' }, techDescription: tech?.v };
      }
      if (distinct.length === 0) return { ...base, value: '', decided: true };
      if (distinct.length === 1) {
        return { ...base, value: distinct[0], prov: { source: vals.map((x) => x.rec.system).join(' + '), kind: 'source' } };
      }
      const pick = vals.find((x) => x.rec.id === picks[field.key]);
      return pick
        ? { ...base, conflict: true, value: pick.v, prov: { source: pick.rec.system, kind: 'chosen' } }
        : { ...base, conflict: true, value: '', decided: false };
    });
  }, [asset, cols, techSource, manual, picks, user.name]);

  if (!asset)
    return (
      <div className="page">
        <Empty title="Asset not found" action={<Link to="/assets">Back to assets</Link>} />
      </div>
    );

  if (asset.status !== 'Unresolved' && !done)
    return (
      <div className="page">
        <PageHeader crumbs={[{ label: 'Assets', to: '/assets' }, { label: asset.technicalName }]} title="Resolve sources" />
        <Callout tone="success" title="This asset has no open source conflict" action={<button className="btn sm" onClick={() => navigate(`/assets/${asset.id}/enrich`)}>Open enrichment</button>}>
          Its sources were resolved or it comes from a single source.
        </Callout>
      </div>
    );

  const conflicts = rows.filter((r) => r.conflict);
  const decided = conflicts.filter((r) => r.decided).length;
  const ready = decided === conflicts.length;
  const techOptions = cols.filter((r) => r.role === 'Technical');

  const toggle = (rid: string) => {
    setIncluded((inc) => (inc.includes(rid) ? inc.filter((x) => x !== rid) : [...inc, rid]));
    if (techSource === rid) setTechSource(asset.techRecordId);
  };

  const confirm = () => {
    const business: Business = { ...EMPTY_BUSINESS, classifications: [] };
    const provenance: Provenance = {};
    const sourceValues: Partial<Record<BusinessKey, string>> = {};
    let termNames: string[] = [];
    for (const r of rows) {
      const k = r.field.key;
      if (r.locked || !r.value) continue;
      if (k === 'terms') {
        termNames = r.value.split(/,\s*/);
        continue;
      }
      if (k === 'rows' || k === 'schema' || k === 'techOwner') continue;
      const bk = k as BusinessKey;
      if (bk === 'classifications') business.classifications = clean(r.value).split(/\s*·\s*|,\s*/).filter(Boolean);
      else (business[bk] as string) = clean(r.value);
      if (r.prov) provenance[bk] = r.prov;
      if ((r.conflict || r.prov?.kind === 'manual') && r.vals.length) sourceValues[bk] = r.vals.map((x) => `${x.rec.system}: ${x.v}`).join(' · ');
      if (r.techDescription) {
        business.techDescription = r.techDescription;
        provenance.techDescription = { source: sys(techSource), kind: 'derived' };
      }
    }
    const suggestedTermIds = termNames.map((n) => data.terms.find((t) => t.name.toLowerCase() === n.toLowerCase())?.id).filter((x): x is string => !!x);
    actions.resolve(asset.id, {
      linked: included,
      excluded: allRecords.filter((r) => !included.includes(r.id)).map((r) => r.id),
      techRecordId: techSource,
      business,
      provenance,
      sourceValues,
      suggestedTermIds,
      decisions: conflicts.length,
    });
    setDone(true);
  };

  const suggestedCount = (() => {
    const t = rows.find((r) => r.field.key === 'terms');
    return t?.value ? t.value.split(/,\s*/).length : 0;
  })();

  return (
    <div className="page" style={{ paddingBottom: 96 }}>
      <div className="hero">
      <PageHeader
        crumbs={[{ label: 'Assets', to: '/assets' }, { label: asset.technicalName }, { label: 'Resolve sources' }]}
        title={
          <span className="row" style={{ gap: 10 }}>
            Resolve sources · <span className="mono" style={{ fontSize: 19 }}>{asset.technicalName}</span>
          </span>
        }
        sub={<span className="mono">{asset.fqn}</span>}
      >
        <div style={{ marginTop: 12 }}>
          <Steps steps={STEWARD_FLOW} current={0} />
        </div>
      </PageHeader>
      </div>

      <div className="stack">
        {/* 1. records */}
        <section className="card">
          <div className="card-h">
            <h2>1. Confirm which records describe this asset</h2>
            <span className="spacer" />
            <span className="small muted">{included.length} of {allRecords.length} included</span>
          </div>
          <div className="card-b stack-sm">
            <div className="small muted">Matches are suggestions. Include only records that describe the same physical asset. Records that only share a similar name stay separate assets.</div>
            <div className="src-cards">
              {allRecords.map((r) => {
                const cand = asset.candidates.find((c) => c.recordId === r.id);
                const isIn = included.includes(r.id);
                const isTech = r.id === asset.techRecordId;
                const conn = data.connectors.find((c) => c.id === r.connectorId);
                return (
                  <div key={r.id} className={`src-card sys-${SYSTEM_CODE[r.system]}${isIn ? '' : ' excluded'}${isTech ? ' tech' : ''}`}>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <Src system={r.system} lg />
                      {cand ? <span className={`chip ${cand.score >= 80 ? 'green' : 'amber'}`}>{cand.score}% match</span> : <span className="chip accent">Discovered here</span>}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="strong src-title" style={{ wordBreak: 'break-word' }}>{r.businessName && r.role === 'Business' ? r.businessName : <span className="mono">{r.name}</span>}</div>
                      <div className="xs muted">{conn?.name}</div>
                    </div>
                    <div className="xs muted">
                      {r.role} metadata · {r.physicalType}
                      {r.columns ? ` · ${r.columns} columns` : ''}
                      {r.rows ? ` · ${fmt(r.rows)} rows` : ''}
                    </div>
                    {cand && (
                      <ul style={{ margin: 0, paddingLeft: 16 }} className="xs">
                        {cand.reasons.map((x) => (
                          <li key={x}>{x}</li>
                        ))}
                      </ul>
                    )}
                    {cand?.distinct && (
                      <div className="xs" style={{ color: 'var(--amber-text)', display: 'flex', gap: 6 }}>
                        <TriangleAlert size={13} style={{ flexShrink: 0, marginTop: 1 }} /> {cand.distinct}
                      </div>
                    )}
                    <div className="row" style={{ marginTop: 'auto' }}>
                      {isTech ? (
                        <span className="xs muted row" style={{ gap: 4 }}><Lock size={12} /> The asset was discovered from this record</span>
                      ) : (
                        <button className={`btn sm${isIn ? '' : ' primary'}`} onClick={() => toggle(r.id)}>
                          {isIn ? 'Exclude' : 'Include'}
                        </button>
                      )}
                      {!isTech && <span className={`xs ${isIn ? '' : 'muted'}`} style={{ color: isIn ? 'var(--green-text)' : undefined }}>{isIn ? '✓ Included' : 'Excluded · stays a separate asset'}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {included.some((rid) => asset.candidates.find((c) => c.recordId === rid)?.distinct) && (
              <Callout tone="warn" title="You included a record that looks like a different asset">
                Its schema or row count differs. Only include it if both records point to the same physical table.
              </Callout>
            )}
          </div>
        </section>

        {/* 2. technical source */}
        <section className="card">
          <div className="card-h">
            <h2>2. Choose the authoritative technical source</h2>
          </div>
          <div className="card-b stack-sm">
            <div className="small muted">Schema, row counts, lineage and the technical owner always come from this source and can’t be edited here.</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 10 }}>
              {techOptions.map((r) => (
                <button key={r.id} className={`choice${techSource === r.id ? ' on' : ''}`} onClick={() => setTechSource(r.id)} style={{ padding: 12 }}>
                  <span className="radio" />
                  <Src system={r.system} />
                  <div>
                    <div className="mono strong">{r.name}</div>
                    <div className="xs muted">
                      {r.system} · {r.columns} columns · {fmt(r.rows)} rows · updated {r.updated}
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {techOptions.length === 1 && <div className="xs muted">Only one included record carries technical metadata.</div>}
          </div>
        </section>

        {/* 3. fields */}
        <section className="card">
          <div className="card-h">
            <h2>3. Choose a value for each field</h2>
            <span className="spacer" />
            {conflicts.length > 0 ? (
              <span className={`chip ${ready ? 'green' : 'amber'}`}>
                {decided} of {conflicts.length} conflicts resolved
              </span>
            ) : (
              <span className="chip green">No conflicts</span>
            )}
          </div>
          <div className="card-b" style={{ paddingBottom: 0 }}>
            <div className="small muted" style={{ marginBottom: 12, maxWidth: 900 }}>
              Highlighted rows are conflicts: pick the value to keep. Every business field can be changed with <strong>Edit</strong>, or <strong>Own value</strong> when none of the sources is right; your value is tagged “Manual”. Technical fields are locked to the technical source. Contract, SLAs and quality rules are added in the next steps.
            </div>
          </div>
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th style={{ width: 160 }}>Field</th>
                  {cols.map((r) => (
                    <th key={r.id}>
                      <span className="row" style={{ gap: 6 }}>
                        <Src system={r.system} /> {r.system}
                      </span>
                    </th>
                  ))}
                  <th style={{ width: '28%' }}>Golden record value</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const k = row.field.key;
                  const isEditing = editing?.key === k;
                  return (
                    <tr key={k} className={row.conflict && !row.decided ? 'conflict-row' : undefined}>
                      <td>
                        <div className="strong small">{row.field.label}</div>
                        {row.conflict && <span className={`chip ${row.decided ? 'green' : 'amber'}`} style={{ marginTop: 4 }}>{row.decided ? 'Decided' : 'Conflict'}</span>}
                        {row.locked && row.differs && <span className="chip outline" style={{ marginTop: 4 }}>Differs</span>}
                      </td>
                      {cols.map((r) => {
                        const v = row.field.values[r.id];
                        if (!v) return <td key={r.id} className="faint small">Not provided</td>;
                        const chosen = row.conflict && picks[k] === r.id && manual[k] === undefined;
                        if (row.conflict)
                          return (
                            <td key={r.id}>
                              <button className={`choice${chosen ? ' on' : ''}`} onClick={() => { setPicks((p) => ({ ...p, [k]: r.id })); setManual((m) => { const n = { ...m }; delete n[k]; return n; }); }}>
                                <span className="radio" />
                                <span>{v}</span>
                              </button>
                            </td>
                          );
                        const used = row.locked ? r.id === techSource : true;
                        return (
                          <td key={r.id} className="small" style={{ color: used ? undefined : 'var(--muted)' }}>
                            {v}
                          </td>
                        );
                      })}
                      <td>
                        {isEditing ? (
                          <div className="stack-sm">
                            {k === 'description' ? (
                              <textarea className="textarea" value={editing.value} onChange={(e) => setEditing({ key: k, value: e.target.value })} autoFocus />
                            ) : (
                              <input className="input full" value={editing.value} onChange={(e) => setEditing({ key: k, value: e.target.value })} autoFocus onKeyDown={(e) => e.key === 'Enter' && editing.value.trim() && (setManual((m) => ({ ...m, [k]: editing.value.trim() })), setEditing(null))} />
                            )}
                            <div className="row">
                              <button className="btn xs primary" disabled={!editing.value.trim()} onClick={() => { setManual((m) => ({ ...m, [k]: editing.value.trim() })); setEditing(null); }}>
                                <Check size={12} /> Use this value
                              </button>
                              <button className="btn xs" onClick={() => setEditing(null)}>Cancel</button>
                            </div>
                          </div>
                        ) : (
                          <div className="row top" style={{ gap: 8 }}>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              {row.value ? <div className="small">{row.value}</div> : <div className="small faint">{row.conflict ? 'Pick a value' : 'No source provides it'}</div>}
                              <div style={{ marginTop: 4 }} className="row wrap">
                                {row.locked ? <Prov locked /> : <Prov p={row.prov} />}
                                {row.techDescription && <span className="xs muted">Technical comment kept separately</span>}
                              </div>
                            </div>
                            {row.locked ? (
                              <span className="faint" title={`Source-derived from ${sys(techSource)}. Change it in the source.`}><Lock size={14} /></span>
                            ) : (
                              <button className="btn xs" onClick={() => setEditing({ key: k, value: row.value })}>
                                <Pencil size={12} /> {row.conflict && !row.decided ? 'Own value' : row.value ? 'Edit' : 'Add'}
                              </button>
                            )}
                            {manual[k] !== undefined && (
                              <button className="link-btn xs" onClick={() => setManual((m) => { const n = { ...m }; delete n[k]; return n; })}>Undo</button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'flex-end', pointerEvents: 'none', zIndex: 20 }}>
        <div className="card row" style={{ margin: 16, padding: '10px 14px', pointerEvents: 'auto', boxShadow: 'var(--shadow-lg)' }}>
          <span className="small" style={{ marginRight: 8 }}>
            {ready ? (
              <span className="row" style={{ gap: 6, color: 'var(--green-text)' }}><CircleCheck size={15} /> All conflicts decided</span>
            ) : (
              <span style={{ color: 'var(--amber-text)' }}>{conflicts.length - decided} conflict{conflicts.length - decided === 1 ? '' : 's'} left</span>
            )}
          </span>
          <button className="btn" onClick={() => navigate('/assets')}>Cancel</button>
          <button className="btn primary" disabled={!ready} onClick={confirm} title={ready ? undefined : 'Decide every conflicting field first'}>
            Confirm resolution
          </button>
        </div>
      </div>

      {done && (
        <Modal
          title="Sources resolved"
          onClose={() => navigate('/assets')}
          footer={
            <>
              <button className="btn" onClick={() => navigate('/assets')}>Back to assets</button>
              <button className="btn primary" onClick={() => navigate(`/assets/${asset.id}/enrich?tab=glossary`)}>
                Next: link glossary terms <ArrowRight size={15} />
              </button>
            </>
          }
        >
          <div className="stack-sm">
            <div>
              {included.length} records are now linked to <span className="mono">{asset.technicalName}</span>
              {allRecords.length > included.length ? `; ${allRecords.length - included.length} kept as separate assets` : ''}. Every value remembers which source it came from.
            </div>
            {suggestedCount > 0 && <Callout tone="info">{suggestedCount} glossary terms suggested by the sources are ready to link.</Callout>}
            <div className="small muted">The record is now “Resolved”. It becomes a golden record once it is enriched and approved.</div>
          </div>
        </Modal>
      )}
    </div>
  );
}
