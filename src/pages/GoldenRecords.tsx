import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BadgeCheck, Gauge, PenLine, Search, TriangleAlert } from 'lucide-react';
import type { Asset } from '../data/types';
import { useStore } from '../state/store';
import { assetSystems } from '../state/selectors';
import { ClassChips, Empty, Metric, PageHeader, Person, SrcStack } from '../components/ui';

export function recordState(a: Asset): { label: string; chip: string } {
  if (a.newConflict) return { label: 'Source changed', chip: 'amber' };
  if (a.status === 'Pending approval') return { label: 'Update in review', chip: 'blue' };
  if (a.status === 'Draft' || a.status === 'Changes requested') return { label: 'Update in progress', chip: 'neutral' };
  return { label: 'Up to date', chip: 'green' };
}

export function GoldenRecords() {
  const { data } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [domain, setDomain] = useState('All');
  const golden = data.assets.filter((a) => a.published);
  const domains = [...new Set(golden.map((a) => a.published!.business.domain))].sort();
  const rows = useMemo(
    () =>
      golden.filter((a) => {
        const b = a.published!.business;
        return (domain === 'All' || b.domain === domain) && `${b.name} ${a.technicalName} ${b.owner}`.toLowerCase().includes(q.toLowerCase());
      }),
    [golden, q, domain],
  );
  const withDq = golden.filter((a) => a.dq?.dims.length);
  const avgDq = withDq.length ? Math.round(withDq.reduce((s, a) => s + a.dq!.score, 0) / withDq.length) : 0;
  const changes = golden.filter((a) => a.newConflict).length;

  return (
    <div className="page">
      <PageHeader icon={BadgeCheck} title="Golden Business Records" sub="Approved, trusted descriptions of each asset: one record per asset, combining every source with steward decisions. Each value shows where it came from." />
      <div className="metrics">
        <Metric label="Golden records" value={golden.length} hint="approved and published" icon={BadgeCheck} tone="emerald" />
        <Metric label="Updates in progress" value={golden.filter((a) => a.status !== 'Approved').length} hint="the published version stays live" icon={PenLine} tone="violet" />
        <Metric label="Source changes to review" value={changes} hint="sources disagree with an approved value" warn={changes > 0} icon={TriangleAlert} tone="amber" />
        <Metric label="Average quality" value={avgDq} hint={`across ${withDq.length} records with checks`} icon={Gauge} tone="teal" />
      </div>
      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <input placeholder="Search by name, table or owner" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="select" value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="Domain">
            <option value="All">All domains</option>
            {domains.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
        </div>
        {rows.length === 0 ? (
          <Empty title="No golden records match" />
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th style={{ width: '24%' }}>Golden record</th>
                  <th>Domain</th>
                  <th>Owner</th>
                  <th>Classification</th>
                  <th>Sources</th>
                  <th className="num">Quality</th>
                  <th>Version</th>
                  <th>State</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => {
                  const b = a.published!.business;
                  const st = recordState(a);
                  return (
                    <tr key={a.id} className="clickable" onClick={() => navigate(`/golden-records/${a.id}`)}>
                      <td>
                        <div className="cell-title">{b.name}</div>
                        <div className="cell-sub mono">{a.technicalName}</div>
                      </td>
                      <td className="small">
                        {b.domain}
                        {b.subdomain && <div className="xs muted">{b.subdomain}</div>}
                      </td>
                      <td><Person name={b.owner} /></td>
                      <td><ClassChips values={b.classifications} /></td>
                      <td><SrcStack systems={assetSystems(data, a)} /></td>
                      <td className="num">
                        {a.dq?.dims.length ? <span style={{ color: a.dq.score >= a.dq.target ? 'var(--green-text)' : 'var(--amber-text)', fontWeight: 600 }}>{a.dq.score}</span> : <span className="faint">—</span>}
                      </td>
                      <td><span className="chip outline">v{a.published!.version}</span></td>
                      <td><span className={`chip ${st.chip}`}>{st.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
