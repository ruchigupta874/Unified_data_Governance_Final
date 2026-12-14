import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Database, GitMerge, Plug, Radar, Search, Table2 } from 'lucide-react';
import type { AppData, SourceRecord } from '../data/types';
import { useStore } from '../state/store';
import { assetById, fmt, recordById } from '../state/selectors';
import { AssetDrawer } from '../components/AssetDrawer';
import { Metric, PageHeader, Pager, Src, StatusChip } from '../components/ui';

type ConflictKind = 'conflict' | 'possible' | 'resolved' | 'none';

function conflictOf(d: AppData, r: SourceRecord): { kind: ConflictKind; label: string; detail: string } {
  const a = assetById(d, r.assetId);
  if (!a) return { kind: 'none', label: '—', detail: '' };
  // a record that a steward might still link to another asset
  for (const other of d.assets) {
    const c = other.candidates.find((x) => x.recordId === r.id && x.distinct && other.status === 'Unresolved');
    if (c) return { kind: 'possible', label: `Possible match · ${c.score}%`, detail: `with ${other.technicalName}` };
  }
  if (a.status === 'Unresolved') {
    const ids = [a.techRecordId, ...a.candidates.filter((c) => !c.distinct).map((c) => c.recordId)];
    const others = ids.filter((id) => id !== r.id).map((id) => recordById(d, id)?.system);
    return { kind: 'conflict', label: `${ids.length} sources${a.conflictFields ? ` · ${a.conflictFields} field${a.conflictFields === 1 ? '' : 's'}` : ''}`, detail: `Also in ${others.join(', ')}` };
  }
  if (a.linkedRecordIds.length > 1 && a.linkedRecordIds.includes(r.id)) {
    return { kind: 'resolved', label: `Resolved · ${a.linkedRecordIds.length} sources`, detail: '' };
  }
  return { kind: 'none', label: '—', detail: '' };
}

export function Discovery() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const source = params.get('source') ?? 'all';
  const [q, setQ] = useState('');
  const [conflict, setConflict] = useState<'all' | ConflictKind>('all');
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<SourceRecord | null>(null);
  const pageSize = 10;

  const rows = useMemo(
    () =>
      data.records
        .map((r) => ({ r, c: conflictOf(data, r), asset: assetById(data, r.assetId) }))
        .filter(({ r, c }) => (source === 'all' || r.connectorId === source) && (conflict === 'all' || c.kind === conflict) && `${r.name} ${r.businessName ?? ''}`.toLowerCase().includes(q.toLowerCase())),
    [data, source, conflict, q],
  );
  const counts = useMemo(() => {
    const all = data.records.filter((r) => source === 'all' || r.connectorId === source).map((r) => conflictOf(data, r).kind);
    return { all: all.length, conflict: all.filter((k) => k === 'conflict').length, possible: all.filter((k) => k === 'possible').length, resolved: all.filter((k) => k === 'resolved').length, none: all.filter((k) => k === 'none').length };
  }, [data, source]);

  const total = data.connectors.reduce((s, c) => s + c.records, 0);
  const unresolved = data.assets.filter((a) => a.status === 'Unresolved').length;
  const connected = data.connectors.filter((c) => c.status === 'Connected' || c.status === 'Warning').length;
  const connector = data.connectors.find((c) => c.id === source);

  const setSource = (v: string) => {
    setPage(0);
    if (v === 'all') params.delete('source');
    else params.set('source', v);
    setParams(params);
  };

  return (
    <div className="page">
      <PageHeader icon={Radar} title="Asset Discovery" sub="Every record found by a scan, as each source reported it. Records that describe the same asset are flagged so stewards can resolve them." />
      <div className="metrics">
        <Metric label="Discovered records" value={fmt(total)} hint={`from ${data.connectors.length} sources`} icon={Database} tone="indigo" />
        <Metric label="Technical records" value="11,783" hint="tables, views, files, dashboards" icon={Table2} tone="sky" />
        <Metric label="Business records" value="3,513" hint="Collibra and Purview assets" icon={BookOpen} tone="violet" />
        <Metric label="Sources scanning" value={`${connected} of ${data.connectors.length}`} hint="1 failed, 1 paused" icon={Plug} tone="emerald" />
        <Metric label="Assets with source conflicts" value={unresolved} hint="waiting for a steward" warn={unresolved > 0} icon={GitMerge} tone="amber" selected={conflict === 'conflict'} onClick={() => { setConflict('conflict'); setPage(0); }} />
      </div>

      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <input placeholder="Search by technical or business name" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </div>
          <select className="select" value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source">
            <option value="all">All sources</option>
            {data.connectors.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <span className="spacer" />
          <div className="filter-chips">
            {([['all', 'All'], ['conflict', 'Source conflict'], ['possible', 'Possible match'], ['resolved', 'Resolved'], ['none', 'Single source']] as const).map(([k, l]) => (
              <button key={k} className={`fchip${conflict === k ? ' on' : ''}`} onClick={() => { setConflict(k); setPage(0); }}>
                {l} <span className="n">{counts[k]}</span>
              </button>
            ))}
          </div>
        </div>
        {connector && (
          <div className="toolbar small" style={{ background: 'var(--subtle)' }}>
            Showing records from <strong>{connector.name}</strong>
            <button className="link-btn small" onClick={() => setSource('all')}>Clear</button>
          </div>
        )}
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th style={{ width: '24%' }}>Record</th>
                <th>Source system</th>
                <th>Type</th>
                <th className="num">Rows</th>
                <th>Metadata</th>
                <th style={{ width: '20%' }}>Source conflict</th>
                <th>Catalog status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * pageSize, page * pageSize + pageSize).map(({ r, c, asset }) => {
                const conn = data.connectors.find((x) => x.id === r.connectorId);
                return (
                  <tr key={r.id} className="clickable" onClick={() => setOpen(r)}>
                    <td>
                      <div className="mono cell-title">{r.name}</div>
                      {r.businessName && r.businessName !== r.name && <div className="cell-sub">{r.businessName}</div>}
                    </td>
                    <td>
                      <div className="row">
                        <Src system={r.system} />
                        <div>
                          <div className="small">{r.system}</div>
                          <div className="xs muted">{conn?.name.split('–')[1]?.trim()}</div>
                        </div>
                      </div>
                    </td>
                    <td className="muted">{r.physicalType}</td>
                    <td className="num">{fmt(r.rows)}</td>
                    <td className="muted small">{r.role}</td>
                    <td>
                      {c.kind === 'none' ? (
                        <span className="faint">—</span>
                      ) : (
                        <div className="col" style={{ gap: 2 }}>
                          <span className={`chip ${c.kind === 'conflict' ? 'amber' : c.kind === 'resolved' ? 's-resolved' : 'outline'}`} style={{ alignSelf: 'flex-start' }}>
                            {c.label}
                          </span>
                          {c.detail && <span className="xs muted">{c.detail}</span>}
                        </div>
                      )}
                    </td>
                    <td>{asset && <StatusChip status={asset.status} />}</td>
                    <td onClick={(e) => e.stopPropagation()}>
                      {c.kind === 'conflict' && (
                        <button className="btn sm" onClick={() => navigate(`/assets/${r.assetId}/resolve`)}>
                          Resolve
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <div className="empty">No records match these filters.</div>}
        <Pager page={page} pageSize={pageSize} total={rows.length} onPage={setPage} noun="records" />
      </div>
      <p className="xs faint" style={{ marginTop: 8 }}>Prototype data: the table lists a representative sample of the discovered records.</p>
      {open && <AssetDrawer record={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
