import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Gauge, Link2, Network, Plus, Search, Sparkles, Table2, Tags, X } from 'lucide-react';
import type { AppData, Asset, Business, DQ, DQDimension, Lineage, Provenance, SourceRecord, System, TabKey, Technical } from '../data/types';
import { DOMAINS } from '../data/seed';
import { useStore } from '../state/store';
import { fmt, linkedTerms, termById } from '../state/selectors';
import { Bar, Callout, ClassChips, Empty, Prov, Src } from './ui';

export interface DetailModel {
  /** Set when this view belongs to an asset, so links and rules can be edited. */
  assetId?: string;
  system: System;
  technical?: Technical;
  business: Business | null;
  provenance: Provenance;
  lineage?: Lineage;
  dq?: DQ;
  /** Read-only term names for a single source record. */
  recordTermIds?: string[];
  suggestedTermIds?: string[];
  recordLabel?: string;
}

export const modelFromAsset = (a: Asset, business: Business | null = a.business, provenance: Provenance = a.provenance): DetailModel => ({
  assetId: a.id, system: a.system, technical: a.technical, business, provenance, lineage: a.lineage, dq: a.dq, suggestedTermIds: a.suggestedTermIds,
});

export const modelFromRecord = (r: SourceRecord): DetailModel => {
  const business = r.business ? ({ name: '', type: '', description: '', domain: '', subdomain: '', classifications: [], owner: '', steward: '', contractName: '', contractVersion: '', contractPolicy: '', slaFreshness: '', slaAvailability: '', slaResponse: '', notes: '', techDescription: r.technical?.comment ?? '', ...r.business }) : null;
  const provenance: Provenance = {};
  if (business) (Object.keys(r.business ?? {}) as (keyof Business)[]).forEach((k) => (provenance[k] = { source: r.system, kind: 'source' }));
  return { system: r.system, technical: r.technical, business, provenance, lineage: r.lineage, dq: r.dq, recordTermIds: r.termIds, recordLabel: r.system };
};

const TABS: { key: TabKey; label: string; icon: typeof Table2 }[] = [
  { key: 'technical', label: 'Technical', icon: Table2 },
  { key: 'business', label: 'Business', icon: BookOpen },
  { key: 'lineage', label: 'Lineage', icon: Network },
  { key: 'dq', label: 'Data quality', icon: Gauge },
  { key: 'glossary', label: 'Glossary', icon: Tags },
];

interface Props {
  model: DetailModel;
  tab: TabKey;
  onTab: (t: TabKey) => void;
  canLink?: boolean;
  canAddRule?: boolean;
  /** Replaces the read-only business view, e.g. with the enrichment form. */
  businessSlot?: ReactNode;
  /** Shown on technical and lineage tabs when the surrounding page is editable. */
  readOnlyNote?: boolean;
  padded?: boolean;
}

export function AssetTabs({ model, tab, onTab, canLink, canAddRule, businessSlot, readOnlyNote, padded = true }: Props) {
  const { data } = useStore();
  const termCount = model.assetId ? linkedTerms(data, model.assetId).length : model.recordTermIds?.length ?? 0;
  const has: Record<TabKey, boolean> = {
    technical: !!model.technical,
    business: !!model.business || !!businessSlot,
    lineage: !!model.lineage && model.lineage.upstream.length + model.lineage.downstream.length > 0,
    dq: !!model.dq,
    glossary: termCount > 0 || !!canLink,
  };

  return (
    <div>
      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} className={`tab${tab === t.key ? ' on' : ''}`} onClick={() => onTab(t.key)}>
            <t.icon size={15} />
            {t.label}
            {t.key === 'glossary' && termCount > 0 && <span className="count">{termCount}</span>}
            {!has[t.key] && <span className="empty-dot" title="No data from this source" />}
          </button>
        ))}
      </div>
      <div style={{ padding: padded ? 20 : '20px 0 0' }}>
        {tab === 'technical' && <TechnicalTab model={model} note={readOnlyNote} />}
        {tab === 'business' && (businessSlot ?? <BusinessView model={model} />)}
        {tab === 'lineage' && <LineageTab model={model} note={readOnlyNote} />}
        {tab === 'dq' && <DQTab model={model} canAddRule={canAddRule} />}
        {tab === 'glossary' && <GlossaryTab data={data} model={model} canLink={canLink} />}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- technical */

function ReadOnlyNote({ what }: { what: string }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <Callout tone="neutral">{what} comes from the source system and is read-only here. Change it at the source; the next scan updates it.</Callout>
    </div>
  );
}

function TechnicalTab({ model, note }: { model: DetailModel; note?: boolean }) {
  const t = model.technical;
  if (!t)
    return (
      <Empty icon={<Table2 size={20} />} title="No column metadata in this record">
        {model.system} describes this asset in business terms only. Schema, columns and row counts come from a linked technical source such as a warehouse or lakehouse.
      </Empty>
    );
  return (
    <div className="stack">
      {note && <ReadOnlyNote what="Technical metadata" />}
      <dl className="kv">
        <dt>Source</dt>
        <dd className="row">
          <Src system={model.system} /> {model.system}
        </dd>
        <dt>Location</dt>
        <dd className="mono">{t.location}</dd>
        <dt>Rows</dt>
        <dd>{fmt(t.rows)}</dd>
        {t.size && (
          <>
            <dt>Size</dt>
            <dd>{t.size}</dd>
          </>
        )}
        <dt>Columns</dt>
        <dd>{t.totalColumns}</dd>
        {t.lastAltered && (
          <>
            <dt>Last altered</dt>
            <dd>{t.lastAltered}</dd>
          </>
        )}
        {t.comment && (
          <>
            <dt>Table comment</dt>
            <dd>{t.comment}</dd>
          </>
        )}
      </dl>
      {t.columns.length > 0 ? (
        <div className="card">
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>Column</th>
                  <th>Type</th>
                  <th>Constraints</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {t.columns.map((c) => (
                  <tr key={c.name}>
                    <td>
                      <span className="mono">{c.name}</span> {c.pii && <span className="chip c-pii" style={{ marginLeft: 4 }}>PII</span>}
                    </td>
                    <td className="mono muted">{c.type}</td>
                    <td className="small muted">{c.constraints}</td>
                    <td className="small">{c.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {t.totalColumns > t.columns.length && (
            <div className="pager">
              Showing {t.columns.length} of {t.totalColumns} columns
            </div>
          )}
        </div>
      ) : (
        <Callout tone="neutral">Column details were not sampled in the last scan. {t.totalColumns} columns were counted.</Callout>
      )}
    </div>
  );
}

/* ----------------------------------------------------------------- business */

const GROUPS: { title: string; keys: (keyof Business)[] }[] = [
  { title: 'Identity', keys: ['name', 'type', 'description', 'techDescription'] },
  { title: 'Ownership & classification', keys: ['domain', 'subdomain', 'owner', 'steward', 'classifications'] },
  { title: 'Data contract', keys: ['contractName', 'contractVersion', 'contractPolicy'] },
  { title: 'Service levels', keys: ['slaFreshness', 'slaAvailability', 'slaResponse'] },
];
const LABEL: Partial<Record<keyof Business, string>> = {
  name: 'Business name', type: 'Business type', description: 'Description', techDescription: 'Technical description', domain: 'Domain', subdomain: 'Subdomain',
  owner: 'Data owner', steward: 'Business steward', classifications: 'Classification', contractName: 'Contract', contractVersion: 'Version', contractPolicy: 'Change policy',
  slaFreshness: 'Freshness', slaAvailability: 'Availability', slaResponse: 'Incident response',
};

export function BusinessView({ model }: { model: DetailModel }) {
  const b = model.business;
  if (!b)
    return (
      <Empty icon={<BookOpen size={20} />} title="No business metadata yet">
        This record has no business name, owner or description. A Business Steward adds them during enrichment.
      </Empty>
    );
  return (
    <div className="stack">
      {GROUPS.map((g) => (
        <section key={g.title}>
          <div className="tag" style={{ marginBottom: 8 }}>{g.title}</div>
          <dl className="kv">
            {g.keys.map((k) => {
              const v = b[k];
              const empty = Array.isArray(v) ? v.length === 0 : !v;
              if (empty && k === 'techDescription') return null;
              return (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{LABEL[k]}</dt>
                  <dd className="row wrap" style={{ gap: 6 }}>
                    {empty ? (
                      <span className="faint">Not set</span>
                    ) : k === 'classifications' ? (
                      <ClassChips values={v as string[]} />
                    ) : (
                      <span>{v as string}</span>
                    )}
                    {!empty && <Prov p={k === 'techDescription' ? { source: model.system, kind: 'derived' } : model.provenance[k]} />}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ lineage */

function LineageTab({ model, note }: { model: DetailModel; note?: boolean }) {
  const l = model.lineage;
  if (!l || l.upstream.length + l.downstream.length === 0)
    return (
      <Empty icon={<Network size={20} />} title="No lineage captured">
        No upstream or downstream dependencies were found in {model.system}. Lineage appears once a source that records query or job history is connected.
      </Empty>
    );
  const Node = ({ n }: { n: Lineage['upstream'][number] }) => (
    <div className="lnode" title={`${n.name} · ${n.system} ${n.type}`}>
      <Src system={n.system} />
      <div style={{ minWidth: 0 }}>
        <div className={`name${n.mono ? ' mono' : ''}`}>{n.name}</div>
        <div className="xs muted">{n.type}</div>
      </div>
    </div>
  );
  return (
    <div className="stack">
      {note && <ReadOnlyNote what="Lineage" />}
      <div className="lineage">
        <div className="lcol">
          <div className="tag">Upstream</div>
          {l.upstream.length ? l.upstream.map((n) => <Node key={n.name} n={n} />) : <div className="faint small">None found</div>}
        </div>
        <div className="larrow"><ArrowRight size={18} /></div>
        <div className="lcol">
          <div className="tag">This asset</div>
          <div className="lnode center">
            <Src system={model.system} />
            <div style={{ minWidth: 0 }}>
              <div className="name mono">{model.technical?.location.split(/[/.]/).pop() || model.business?.name}</div>
              <div className="xs muted">{model.system}</div>
            </div>
          </div>
        </div>
        <div className="larrow"><ArrowRight size={18} /></div>
        <div className="lcol">
          <div className="tag">Downstream</div>
          {l.downstream.length ? l.downstream.map((n) => <Node key={n.name} n={n} />) : <div className="faint small">None found</div>}
        </div>
      </div>
      <div className="xs muted">Lineage source: {l.source}</div>
    </div>
  );
}

/* --------------------------------------------------------------------- dq */

function DQTab({ model, canAddRule }: { model: DetailModel; canAddRule?: boolean }) {
  const { actions } = useStore();
  const [adding, setAdding] = useState(false);
  const [rule, setRule] = useState({ name: '', dimension: 'Validity' as DQDimension, expectation: '' });
  const dq = model.dq;

  const addForm = adding && model.assetId && (
    <div className="card" style={{ padding: 14 }}>
      <div className="form-grid">
        <div className="field span-2">
          <label>Rule</label>
          <input className="input" placeholder="e.g. SEGMENT is one of the allowed values" value={rule.name} onChange={(e) => setRule({ ...rule, name: e.target.value })} autoFocus />
        </div>
        <div className="field">
          <label>Dimension</label>
          <select className="select" value={rule.dimension} onChange={(e) => setRule({ ...rule, dimension: e.target.value as DQDimension })}>
            {(['Completeness', 'Validity', 'Uniqueness', 'Timeliness'] as const).map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label>Expectation</label>
          <input className="input" placeholder="≥ 99%" value={rule.expectation} onChange={(e) => setRule({ ...rule, expectation: e.target.value })} />
        </div>
      </div>
      <div className="row" style={{ marginTop: 12, justifyContent: 'flex-end' }}>
        <button className="btn sm" onClick={() => setAdding(false)}>Cancel</button>
        <button
          className="btn sm primary"
          disabled={!rule.name.trim()}
          onClick={() => {
            actions.addRule(model.assetId!, { name: rule.name.trim(), dimension: rule.dimension, expectation: rule.expectation || '100%' });
            setRule({ name: '', dimension: 'Validity', expectation: '' });
            setAdding(false);
          }}
        >
          Add rule
        </button>
      </div>
    </div>
  );

  if (!dq)
    return (
      <div className="stack">
        <Empty
          icon={<Gauge size={20} />}
          title="No data quality results"
          action={canAddRule && model.assetId && !adding ? <button className="btn sm" onClick={() => setAdding(true)}><Plus size={14} /> Add a rule</button> : undefined}
        >
          {model.system} doesn’t publish quality checks for this asset. {canAddRule ? 'Add a rule to start measuring it.' : ''}
        </Empty>
        {addForm}
      </div>
    );

  const evaluated = dq.dims.length > 0;
  return (
    <div className="stack">
      {evaluated && (
        <div className="row top" style={{ gap: 24 }}>
          <div className="card row" style={{ padding: 16, gap: 16 }}>
            <div className="ring" style={{ '--p': dq.score, '--ring': dq.score >= dq.target ? '#10b981' : '#f59e0b' } as CSSProperties}>
              <div className="ring-inner">
                <div>
                  <div className="score" style={{ color: dq.score >= dq.target ? 'var(--green-text)' : 'var(--amber-text)' }}>{dq.score}</div>
                  <div className="xs muted">of 100</div>
                </div>
              </div>
            </div>
            <div>
              <div className="small strong">Quality score</div>
              <div className="xs muted">Target {dq.target}</div>
              <div className="xs muted">{dq.trend}</div>
              <div className="xs faint" style={{ marginTop: 4 }}>Evaluated {dq.evaluated}</div>
            </div>
          </div>
          <div style={{ flex: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 24px' }}>
            {dq.dims.map((d) => (
              <div key={d.name}>
                <div className="row small" style={{ marginBottom: 4 }}>
                  <span>{d.name}</span>
                  <span className="spacer" />
                  <span className="strong">{d.value}%</span>
                </div>
                <Bar value={d.value} tone={d.value >= dq.target ? 'good' : 'warn'} />
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="card">
        <div className="card-h">
          <h3>Rules</h3>
          <span className="chip neutral">{dq.rules.length}</span>
          <span className="spacer" />
          {canAddRule && model.assetId && !adding && (
            <button className="btn sm" onClick={() => setAdding(true)}>
              <Plus size={14} /> Add rule
            </button>
          )}
        </div>
        <table className="t">
          <thead>
            <tr>
              <th>Rule</th>
              <th>Dimension</th>
              <th>Expectation</th>
              <th>Result</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {dq.rules.map((r) => (
              <tr key={r.id}>
                <td>{r.name}</td>
                <td className="muted">{r.dimension}</td>
                <td className="muted">{r.expectation}</td>
                <td>{r.result}</td>
                <td>
                  <span className={`chip ${r.status === 'Pass' ? 'green' : r.status === 'Fail' ? 'red' : 'neutral'}`}>{r.status}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {addForm}
    </div>
  );
}

/* --------------------------------------------------------------- glossary */

function GlossaryTab({ data, model, canLink }: { data: AppData; model: DetailModel; canLink?: boolean }) {
  const { actions } = useStore();
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ name: '', definition: '', domain: 'Customer' });

  const linked = model.assetId ? linkedTerms(data, model.assetId) : (model.recordTermIds ?? []).map((id) => termById(data, id)).filter((t) => !!t);
  const linkedIds = new Set(linked.map((t) => t.id));
  const suggestions = (model.suggestedTermIds ?? []).filter((id) => !linkedIds.has(id)).map((id) => termById(data, id)).filter((t) => !!t);
  const results = useMemo(
    () => data.terms.filter((t) => `${t.name} ${t.synonyms} ${t.domain}`.toLowerCase().includes(q.toLowerCase())),
    [data.terms, q],
  );
  const editable = !!canLink && !!model.assetId;

  return (
    <div className="stack">
      {editable && suggestions.length > 0 && (
        <div className="callout info" style={{ alignItems: 'center' }}>
          <Sparkles size={16} />
          <div style={{ flex: 1 }}>
            <div className="title">{suggestions.length} terms suggested by the linked sources</div>
            <div className="row wrap" style={{ marginTop: 6, gap: 6 }}>
              {suggestions.map((t) => (
                <button key={t.id} className="fchip" onClick={() => actions.link(model.assetId!, t.id)} title="Link this term">
                  <Plus size={12} /> {t.name}
                </button>
              ))}
            </div>
          </div>
          <button className="btn sm primary" onClick={() => actions.linkMany(model.assetId!, suggestions.map((t) => t.id))}>
            Link all
          </button>
        </div>
      )}

      <div className="card">
        <div className="card-h">
          <h3>Linked glossary terms</h3>
          <span className="chip neutral">{linked.length}</span>
          <span className="spacer" />
          {editable && (
            <button className="btn sm" onClick={() => setPicking((p) => !p)}>
              <Link2 size={14} /> Link term
            </button>
          )}
        </div>

        {editable && picking && (
          <div style={{ padding: 14, borderBottom: '1px solid var(--divider)', background: 'var(--subtle)' }}>
            {!creating ? (
              <>
                <div className="search" style={{ marginBottom: 8 }}>
                  <Search size={15} />
                  <input placeholder="Search terms, synonyms or domains" value={q} onChange={(e) => setQ(e.target.value)} autoFocus style={{ width: '100%' }} />
                </div>
                <div className="card picker-list">
                  {results.map((t) => (
                    <button key={t.id} className="picker-item" disabled={linkedIds.has(t.id)} onClick={() => actions.link(model.assetId!, t.id)}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="row" style={{ gap: 6 }}>
                          <span className="strong small">{t.name}</span>
                          <span className="xs muted">{t.domain}</span>
                          {t.status !== 'Approved' && <span className="chip neutral xs">{t.status}</span>}
                        </div>
                        <div className="xs muted" style={{ marginTop: 2 }}>{t.definition}</div>
                      </div>
                      <span className="xs" style={{ color: linkedIds.has(t.id) ? 'var(--muted)' : 'var(--accent)', fontWeight: 600 }}>{linkedIds.has(t.id) ? 'Linked' : 'Link'}</span>
                    </button>
                  ))}
                  {results.length === 0 && <div className="small muted" style={{ padding: 12 }}>No term matches “{q}”.</div>}
                </div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="link-btn small" onClick={() => { setCreating(true); setDraft((d) => ({ ...d, name: q })); }}>
                    <Plus size={12} /> Create a new term{q ? ` “${q}”` : ''}
                  </button>
                  <span className="spacer" />
                  <button className="btn xs" onClick={() => setPicking(false)}>Done</button>
                </div>
              </>
            ) : (
              <div className="stack-sm">
                <div className="strong small">New glossary term</div>
                <div className="form-grid">
                  <div className="field">
                    <label>Name <span className="req">*</span></label>
                    <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus />
                  </div>
                  <div className="field">
                    <label>Domain</label>
                    <select className="select" value={draft.domain} onChange={(e) => setDraft({ ...draft, domain: e.target.value })}>
                      {Object.keys(DOMAINS).map((d) => (
                        <option key={d}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="field span-2">
                    <label>Definition <span className="req">*</span></label>
                    <textarea className="textarea" value={draft.definition} onChange={(e) => setDraft({ ...draft, definition: e.target.value })} />
                  </div>
                </div>
                <div className="xs muted">New terms are linked straight away and marked “Pending approval” until an approver accepts them.</div>
                <div className="row" style={{ justifyContent: 'flex-end' }}>
                  <button className="btn sm" onClick={() => setCreating(false)}>Back</button>
                  <button
                    className="btn sm primary"
                    disabled={!draft.name.trim() || !draft.definition.trim()}
                    onClick={() => {
                      actions.createTerm({ name: draft.name.trim(), definition: draft.definition.trim(), domain: draft.domain }, model.assetId);
                      setCreating(false);
                      setPicking(false);
                      setQ('');
                      setDraft({ name: '', definition: '', domain: 'Customer' });
                    }}
                  >
                    Create and link
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {linked.length === 0 ? (
          <Empty icon={<Tags size={20} />} title="No glossary terms linked">
            {editable ? 'Link terms so business users can find this asset by the words they use.' : model.assetId ? 'A Business Steward links glossary terms during enrichment.' : `${model.recordLabel ?? 'This source'} lists no glossary terms for this record.`}
          </Empty>
        ) : (
          <ul className="list-plain" style={{ padding: '0 16px' }}>
            {linked.map((t) => (
              <li key={t.id} className="row top" style={{ gap: 12, padding: '12px 0' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row wrap" style={{ gap: 6 }}>
                    <Link to={`/glossary?term=${t.id}`} className="strong">{t.name}</Link>
                    <span className="xs muted">{t.domain}</span>
                    {t.status !== 'Approved' && <span className={`chip ${t.status === 'Conflict' ? 'amber' : 'blue'}`}>{t.status === 'Pending approval' ? 'New · needs approval' : t.status}</span>}
                  </div>
                  <div className="small muted" style={{ marginTop: 2 }}>{t.definition}</div>
                </div>
                <span className="prov">{t.source}</span>
                {editable && (
                  <button className="btn ghost xs icon" title="Remove link" aria-label={`Unlink ${t.name}`} onClick={() => actions.unlink(model.assetId!, t.id)}>
                    <X size={14} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {editable && <div className="xs muted">Links work both ways: you can also link assets from a term on the Business Glossary page.</div>}
    </div>
  );
}
