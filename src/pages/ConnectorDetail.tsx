import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Boxes, Database, Eye, GitMerge, Layers, RefreshCw, Settings, Table2 } from 'lucide-react';
import { useStore } from '../state/store';
import { fmt } from '../state/selectors';
import { Callout, Empty, Metric, Modal, PageHeader, Src } from '../components/ui';
import { CONNECTOR_CHIP } from './Connectors';
import type { Tone } from '../components/ui';

const METRIC_LOOK: [typeof Database, Tone][] = [[Database, 'indigo'], [Boxes, 'violet'], [Layers, 'sky'], [Table2, 'teal'], [Eye, 'slate'], [GitMerge, 'amber']];

export function ConnectorDetail() {
  const { id } = useParams();
  const { data, actions } = useStore();
  const navigate = useNavigate();
  const [configuring, setConfiguring] = useState(false);
  const c = data.connectors.find((x) => x.id === id);

  if (!c)
    return (
      <div className="page">
        <Empty title="Connector not found" action={<Link to="/connectors">Back to connectors</Link>} />
      </div>
    );

  const totals = c.containerCols.map((_, i) => c.containers.reduce((s, x) => s + x.counts[i], 0));

  return (
    <div className="page">
      <PageHeader
        crumbs={[{ label: 'Connectors', to: '/connectors' }, { label: c.name }]}
        title={
          <span className="row" style={{ gap: 12 }}>
            <Src system={c.type} lg />
            {c.name}
            <span className={`chip ${CONNECTOR_CHIP[c.status]}`}>
              <span className="dot" />
              {c.status}
            </span>
          </span>
        }
        sub={`${c.type} · ${c.category} · last scan ${c.lastScan}`}
        actions={
          <>
            <button className="btn" onClick={() => setConfiguring(true)}>
              <Settings size={15} /> Configure
            </button>
            <button className="btn" disabled={c.status === 'Paused' || c.status === 'Not configured'} onClick={() => actions.scanConnector(c.id)}>
              <RefreshCw size={15} /> Scan now
            </button>
            <button className="btn primary" disabled={!c.records} onClick={() => navigate(`/discovery?source=${c.id}`)}>
              View discovered assets <ArrowRight size={15} />
            </button>
          </>
        }
      />

      {c.status === 'Failed' && (
        <div style={{ marginBottom: 16 }}>
          <Callout tone="danger" title="The last scan failed" action={<button className="btn sm" onClick={() => setConfiguring(true)}>Fix credentials</button>}>
            {c.note}. Assets from this source keep their last known metadata until a scan succeeds.
          </Callout>
        </div>
      )}
      {c.status === 'Warning' && (
        <div style={{ marginBottom: 16 }}>
          <Callout tone="warn" title="Partial scan">
            {c.note}. Ask the bucket owners to grant the scan role read access, then scan again.
          </Callout>
        </div>
      )}
      {c.status === 'Not configured' && (
        <div style={{ marginBottom: 16 }}>
          <Callout tone="info" title="Finish setting up this connector" action={<button className="btn sm primary" onClick={() => setConfiguring(true)}>Configure</button>}>
            Add connection settings and a scan scope to start discovering assets.
          </Callout>
        </div>
      )}

      {c.metrics.length > 0 && (
        <div className="metrics">
          {c.metrics.map((m, i) => (
            <Metric key={m.label} label={m.label} value={m.value} hint={m.hint} warn={m.warn} icon={METRIC_LOOK[i % 6][0]} tone={METRIC_LOOK[i % 6][1]} />
          ))}
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <div className="card-h">
            <h2>Connection</h2>
          </div>
          <div className="card-b">
            <dl className="kv">
              {c.details.map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
        <div className="card">
          <div className="card-h">
            <h2>Discovery</h2>
          </div>
          <div className="card-b">
            <dl className="kv">
              {c.discovery.map(([k, v]) => (
                <div key={k} style={{ display: 'contents' }}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-h">
          <h2>{c.containerLabel}s in scope</h2>
          <span className="spacer" />
          <span className="small muted">Possible matches are records that may describe the same asset as a record from another source.</span>
        </div>
        {c.containers.length === 0 ? (
          <Empty title="Nothing scanned yet">Discovered {c.containerLabel.toLowerCase()}s appear here after the first scan.</Empty>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th>{c.containerLabel}</th>
                  {c.containerCols.map((h) => (
                    <th key={h} className="num">{h}</th>
                  ))}
                  <th className="num">Records</th>
                  <th className="num">Possible matches</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {c.containers.map((x) => (
                  <tr key={x.name}>
                    <td>
                      <span className="mono">{x.name}</span>
                      {x.note && <span className="chip red" style={{ marginLeft: 8 }}>{x.note}</span>}
                    </td>
                    {x.counts.map((n, i) => (
                      <td key={i} className="num">{x.note ? '—' : fmt(n)}</td>
                    ))}
                    <td className="num">{x.note ? '—' : fmt(x.records)}</td>
                    <td className="num">{x.matches ? <span className="chip amber">{x.matches}</span> : <span className="faint">0</span>}</td>
                    <td className="num">
                      <button className="link-btn small" disabled={!x.records} onClick={() => navigate(`/discovery?source=${c.id}`)}>
                        View
                      </button>
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="strong">Total</td>
                  {totals.map((n, i) => (
                    <td key={i} className="num strong">{fmt(n)}</td>
                  ))}
                  <td className="num strong">{fmt(c.containers.reduce((s, x) => s + x.records, 0))}</td>
                  <td className="num strong">{c.containers.reduce((s, x) => s + x.matches, 0)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-h">
          <h2>Scan history</h2>
        </div>
        {c.history.length === 0 ? (
          <Empty title="No scans yet" />
        ) : (
          <table className="t">
            <thead>
              <tr>
                <th>Started</th>
                <th>Duration</th>
                <th>Result</th>
                <th>Changes</th>
                <th>Triggered by</th>
              </tr>
            </thead>
            <tbody>
              {c.history.map((h, i) => (
                <tr key={i}>
                  <td>{h.started}</td>
                  <td className="muted">{h.duration}</td>
                  <td>
                    <span className={`chip ${h.result === 'Succeeded' ? 'green' : h.result === 'Failed' ? 'red' : 'amber'}`}>{h.result}</span>
                  </td>
                  <td className="muted">{h.changes}</td>
                  <td className="muted">{h.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {configuring && (
        <Modal title={`Configure ${c.name}`} onClose={() => setConfiguring(false)} footer={<button className="btn primary" onClick={() => setConfiguring(false)}>Close</button>}>
          <div className="stack">
            <Callout tone="neutral" title="Placeholder">
              Connection settings, credentials, scan schedule and include/exclude scope go here. Connector configuration is out of scope for this prototype.
            </Callout>
            <div className="form-grid" style={{ opacity: 0.55, pointerEvents: 'none' }}>
              <div className="field"><label>Account / host</label><input className="input" defaultValue={c.details[0]?.[1]} /></div>
              <div className="field"><label>Authentication</label><select className="select"><option>Key pair</option></select></div>
              <div className="field"><label>Schedule</label><select className="select"><option>Daily</option></select></div>
              <div className="field"><label>Include</label><input className="input" defaultValue="*" /></div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
