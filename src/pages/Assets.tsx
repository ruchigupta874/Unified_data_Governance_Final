import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, Search, TriangleAlert } from 'lucide-react';
import type { Asset, AssetStatus } from '../data/types';
import { useStore } from '../state/store';
import { assetSystems, displayName, recordById, stewardAction } from '../state/selectors';
import { AssetDrawer } from '../components/AssetDrawer';
import { PageHeader, Pager, Person, SrcStack, StatusChip } from '../components/ui';

const STATUSES: AssetStatus[] = ['Discovered', 'Unresolved', 'Resolved', 'Draft', 'Pending approval', 'Changes requested', 'Approved'];

export function Assets() {
  const { data, user } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') as AssetStatus | null) ?? 'All';
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const [page, setPage] = useState(0);
  const openId = params.get('open');
  const open = openId ? data.assets.find((a) => a.id === openId) : undefined;
  const pageSize = 10;

  const setStatus = (s: AssetStatus | 'All') => {
    setPage(0);
    if (s === 'All') params.delete('status');
    else params.set('status', s);
    setParams(params);
  };
  const setOpen = (a: Asset | null) => {
    if (a) params.set('open', a.id);
    else params.delete('open');
    setParams(params);
  };

  const rows = useMemo(
    () =>
      data.assets.filter(
        (a) =>
          (status === 'All' || a.status === status) &&
          (!mine || a.assignee === user.name) &&
          `${a.technicalName} ${a.business?.name ?? ''} ${a.fqn}`.toLowerCase().includes(q.toLowerCase()),
      ),
    [data.assets, status, mine, q, user.name],
  );
  const unresolved = data.assets.filter((a) => a.status === 'Unresolved');

  return (
    <div className="page">
      <PageHeader icon={Layers} title="Assets" sub="Everything discovered across sources, with its place in the stewardship lifecycle. Open an asset to see details, or use the action to move it forward." />

      {unresolved.length > 0 && status !== 'Unresolved' && (
        <div className="banner">
          <span className="b-icon">
            <TriangleAlert size={18} />
          </span>
          <div style={{ flex: 1 }}>
            <div className="title">{unresolved.length} assets have conflicting sources</div>
            <div className="small">More than one source describes them and the sources disagree. Resolve them before enrichment.</div>
          </div>
          <button className="btn" onClick={() => setStatus('Unresolved')}>
            Show conflicting assets
          </button>
        </div>
      )}

      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <input placeholder="Search assets" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </div>
          <label className="row small" style={{ cursor: 'pointer' }}>
            <input type="checkbox" checked={mine} onChange={(e) => { setMine(e.target.checked); setPage(0); }} /> Assigned to me
          </label>
        </div>
        <div className="toolbar">
          <div className="filter-chips">
            {(['All', ...STATUSES] as const).map((s) => (
              <button key={s} className={`fchip${status === s ? ' on' : ''}`} onClick={() => setStatus(s)}>
                {s} <span className="n">{s === 'All' ? data.assets.length : data.assets.filter((a) => a.status === s).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th style={{ width: '26%' }}>Asset</th>
                <th>Sources</th>
                <th>Type</th>
                <th>Status</th>
                <th style={{ width: '20%' }}>Source conflict</th>
                <th>Assignee</th>
                <th>Updated</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * pageSize, page * pageSize + pageSize).map((a) => {
                const act = stewardAction(a);
                const sources = [a.techRecordId, ...a.candidates.filter((c) => !c.distinct).map((c) => c.recordId)].map((id) => recordById(data, id)?.system);
                return (
                  <tr key={a.id} className={`clickable${a.status === 'Unresolved' ? ' conflict-row' : ''}`} onClick={() => setOpen(a)}>
                    <td>
                      <div className="cell-title">{displayName(a)}</div>
                      {a.business?.name && <div className="cell-sub mono">{a.technicalName}</div>}
                    </td>
                    <td>
                      <SrcStack systems={assetSystems(data, a)} />
                    </td>
                    <td className="muted">{a.physicalType}</td>
                    <td>
                      <div className="col" style={{ gap: 2 }}>
                        <span style={{ alignSelf: 'flex-start' }}><StatusChip status={a.status} /></span>
                        {a.newConflict && <span className="xs" style={{ color: 'var(--amber-text)' }}>New source change</span>}
                      </div>
                    </td>
                    <td>
                      {a.status === 'Unresolved' ? (
                        <div className="col" style={{ gap: 2 }}>
                          <span className="strong small" style={{ color: 'var(--amber-text)' }}>
                            {sources.length} sources · {a.conflictFields} field{a.conflictFields === 1 ? '' : 's'}
                          </span>
                          <span className="xs muted">{sources.join(', ')}</span>
                        </div>
                      ) : (
                        <span className="faint">—</span>
                      )}
                    </td>
                    <td><Person name={a.assignee} /></td>
                    <td className="muted small nowrap">{a.updated}</td>
                    <td onClick={(e) => e.stopPropagation()} style={{ textAlign: 'right' }}>
                      <button className={`btn sm${act.primary ? ' primary' : ''}`} onClick={() => (act.href ? navigate(act.href) : setOpen(a))}>
                        {act.label}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {rows.length === 0 && <div className="empty">No assets match these filters.</div>}
        <Pager page={page} pageSize={pageSize} total={rows.length} onPage={setPage} noun="assets" />
      </div>
      {open && <AssetDrawer key={open.id} asset={open} onClose={() => setOpen(null)} initialTab={open.business ? 'business' : 'technical'} />}
    </div>
  );
}
