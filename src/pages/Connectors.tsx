import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, Database, Plug, Plus, RefreshCw, Search, TriangleAlert } from 'lucide-react';
import type { ConnectorStatus, System } from '../data/types';
import { useStore } from '../state/store';
import { fmt } from '../state/selectors';
import { Metric, Modal, PageHeader, Src } from '../components/ui';

export const CONNECTOR_CHIP: Record<ConnectorStatus, string> = {
  Connected: 'green',
  Warning: 'amber',
  Failed: 'red',
  Paused: 'neutral',
  'Not configured': 'outline',
};

const TYPES: { type: System; category: string; blurb: string }[] = [
  { type: 'Snowflake', category: 'Cloud data warehouse', blurb: 'Databases, schemas, tables, views, access history' },
  { type: 'Databricks', category: 'Lakehouse', blurb: 'Delta tables, dashboards, job lineage' },
  { type: 'Unity Catalog', category: 'Lakehouse catalog', blurb: 'Catalogs, tables, tags, lineage' },
  { type: 'Amazon S3', category: 'Object storage', blurb: 'Buckets and prefixes, inferred schema' },
  { type: 'Collibra', category: 'Governance catalog', blurb: 'Business assets, owners, glossary' },
  { type: 'Purview', category: 'Governance & classification', blurb: 'Classifications, sensitivity labels' },
];

export function Connectors() {
  const { data, actions } = useStore();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'All' | ConnectorStatus>('All');
  const [adding, setAdding] = useState(false);

  const list = data.connectors.filter((c) => (status === 'All' || c.status === status) && `${c.name} ${c.type}`.toLowerCase().includes(q.toLowerCase()));
  const total = data.connectors.reduce((s, c) => s + c.records, 0);
  const connected = data.connectors.filter((c) => c.status === 'Connected').length;
  const attention = data.connectors.filter((c) => c.status === 'Warning' || c.status === 'Failed').length;

  return (
    <div className="page">
      <PageHeader
        title="Connectors"
        icon={Plug}
        sub="Source systems Concord scans for technical and business metadata. Metadata is read-only; nothing is written back to sources."
        actions={
          <button className="btn primary" onClick={() => setAdding(true)}>
            <Plus size={16} /> Add connector
          </button>
        }
      />
      <div className="metrics">
        <Metric label="Sources" value={data.connectors.length} hint={`${connected} connected`} icon={Plug} tone="indigo" />
        <Metric label="Discovered records" value={fmt(total)} hint="across all sources" icon={Database} tone="violet" />
        <Metric label="Need attention" value={attention} hint="warnings or failed scans" warn={attention > 0} icon={TriangleAlert} tone="amber" />
        <Metric label="Last successful scan" value="06:14" hint="Snowflake – Prod EDW, today" icon={Clock} tone="emerald" />
      </div>
      <div className="card">
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <input placeholder="Search connectors" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="filter-chips">
            {(['All', 'Connected', 'Warning', 'Failed', 'Paused'] as const).map((s) => (
              <button key={s} className={`fchip${status === s ? ' on' : ''}`} onClick={() => setStatus(s)}>
                {s}
                <span className="n">{s === 'All' ? data.connectors.length : data.connectors.filter((c) => c.status === s).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="table-wrap">
          <table className="t">
            <thead>
              <tr>
                <th>Connector</th>
                <th>Type</th>
                <th>Status</th>
                <th className="num">Records</th>
                <th>Last scan</th>
                <th>Owner</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {list.map((c) => (
                <tr key={c.id} className="clickable" onClick={() => navigate(`/connectors/${c.id}`)}>
                  <td>
                    <div className="row">
                      <Src system={c.type} lg />
                      <div>
                        <div className="cell-title">{c.name}</div>
                        <div className="cell-sub">{c.category}</div>
                      </div>
                    </div>
                  </td>
                  <td>{c.type}</td>
                  <td>
                    <div className="col" style={{ gap: 2 }}>
                      <span className={`chip ${CONNECTOR_CHIP[c.status]}`} style={{ alignSelf: 'flex-start' }}>
                        <span className="dot" />
                        {c.status}
                      </span>
                      {c.note && <span className="xs muted">{c.note}</span>}
                    </div>
                  </td>
                  <td className="num">{c.records ? fmt(c.records) : '—'}</td>
                  <td className="muted">{c.lastScan}</td>
                  <td className="muted">{c.owner}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <div className="row" style={{ justifyContent: 'flex-end' }}>
                      <button className="btn sm" disabled={c.status === 'Paused' || c.status === 'Not configured'} onClick={() => actions.scanConnector(c.id)} title={c.status === 'Paused' ? 'Resume the connector to scan' : 'Scan now'}>
                        <RefreshCw size={13} /> Scan
                      </button>
                      <button className="btn sm" onClick={() => navigate(`/connectors/${c.id}`)}>
                        View
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {list.length === 0 && <div className="empty">No connectors match these filters.</div>}
      </div>
      {adding && <AddConnector onClose={() => setAdding(false)} onCreate={(name, t) => { const id = actions.addConnector(name, t.type, t.category); setAdding(false); navigate(`/connectors/${id}`); }} />}
    </div>
  );
}

function AddConnector({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string, t: (typeof TYPES)[number]) => void }) {
  const [picked, setPicked] = useState<(typeof TYPES)[number] | null>(null);
  const [name, setName] = useState('');
  return (
    <Modal
      title={picked ? `New ${picked.type} connector` : 'Add connector'}
      sub={picked ? 'Name it now; connection settings are configured on the next screen.' : 'Choose the type of source to connect.'}
      onClose={onClose}
      wide
      footer={
        picked ? (
          <>
            <button className="btn" onClick={() => setPicked(null)}>Back</button>
            <button className="btn primary" disabled={!name.trim()} onClick={() => onCreate(name.trim(), picked)}>
              Create and configure
            </button>
          </>
        ) : (
          <button className="btn" onClick={onClose}>Cancel</button>
        )
      }
    >
      {!picked ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          {TYPES.map((t) => (
            <button key={t.type} className="choice" style={{ padding: 12 }} onClick={() => { setPicked(t); setName(`${t.type} – `); }}>
              <Src system={t.type} lg />
              <div>
                <div className="strong">{t.type}</div>
                <div className="xs muted">{t.category}</div>
                <div className="xs faint" style={{ marginTop: 4 }}>{t.blurb}</div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="stack">
          <div className="field">
            <label htmlFor="cname">Connector name</label>
            <input id="cname" className="input full" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
            <span className="help">Shown to stewards next to every asset from this source. Include the environment, e.g. “Prod”.</span>
          </div>
          <div className="callout neutral">Connection settings, credentials and scan scope are out of scope for this prototype.</div>
        </div>
      )}
    </Modal>
  );
}
