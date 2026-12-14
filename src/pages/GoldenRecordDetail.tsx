import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, Pencil } from 'lucide-react';
import type { TabKey } from '../data/types';
import { useStore } from '../state/store';
import { assetById, assetRecords, labelOf, valueText } from '../state/selectors';
import { AssetTabs, modelFromAsset } from '../components/AssetTabs';
import { Callout, ClassChips, Empty, PageHeader, Src } from '../components/ui';
import { recordState } from './GoldenRecords';

export function GoldenRecordDetail() {
  const { id } = useParams();
  const { data } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('business');
  const asset = id ? assetById(data, id) : undefined;

  if (!asset?.published)
    return (
      <div className="page">
        <Empty title="No golden record yet" action={<Link to="/golden-records">Back to golden records</Link>}>
          This asset hasn’t been approved yet.
        </Empty>
      </div>
    );

  const pub = asset.published;
  const b = pub.business;
  const st = recordState(asset);
  const canReview = asset.status === 'Pending approval';

  return (
    <div className="page">
      <div className="hero green">
      <PageHeader
        crumbs={[{ label: 'Golden Records', to: '/golden-records' }, { label: b.name }]}
        title={
          <span className="row wrap" style={{ gap: 10 }}>
            <BadgeCheck size={22} color="var(--green-text)" />
            {b.name}
            <span className="chip outline">v{pub.version}</span>
            <span className={`chip ${st.chip}`}>{st.label}</span>
          </span>
        }
        sub={
          <span>
            <span className="mono">{asset.fqn}</span>
            {asset.approvedBy && ` · approved by ${asset.approvedBy.by}, ${asset.approvedBy.at}`}
          </span>
        }
        actions={
          <>
            {canReview && (
              <button className="btn primary" onClick={() => navigate(`/review/${asset.id}`)}>
                Review update
              </button>
            )}
            {asset.status === 'Approved' && (
              <button className="btn" onClick={() => navigate(`/assets/${asset.id}/enrich`)}>
                <Pencil size={14} /> Edit
              </button>
            )}
            {asset.status !== 'Approved' && asset.status !== 'Pending approval' && (
              <button className="btn" onClick={() => navigate(`/assets/${asset.id}/enrich`)}>
                Continue update
              </button>
            )}
          </>
        }
      />
      </div>

      <div className="stack" style={{ marginBottom: 16 }}>
        {asset.newConflict && (
          <Callout
            tone="warn"
            title={`${asset.newConflict.source} now lists a different ${labelOf(asset.newConflict.field).toLowerCase()}`}
            action={<button className="btn sm" onClick={() => navigate(`/work-queue?tab=conflicts&review=${asset.id}`)}>Review change</button>}
          >
            Approved: <strong>{valueText(b, asset.newConflict.field)}</strong> · {asset.newConflict.source}: <strong>{asset.newConflict.value}</strong>. The golden record keeps the approved value until a steward decides.
          </Callout>
        )}
        {asset.status !== 'Approved' && (
          <Callout tone="info" title={asset.status === 'Pending approval' ? `v${pub.version + 1} is waiting for ${asset.submission?.approver}` : `v${pub.version + 1} is being drafted`}>
            Consumers keep seeing v{pub.version} below until the update is approved.
          </Callout>
        )}
      </div>

      <div className="layout-side">
        <div className="card">
          <AssetTabs model={modelFromAsset(asset, b, pub.provenance)} tab={tab} onTab={setTab} />
        </div>
        <aside className="stack">
          <div className="card">
            <div className="card-h">
              <h3>At a glance</h3>
            </div>
            <div className="card-b">
              <dl className="kv" style={{ gridTemplateColumns: '110px 1fr' }}>
                <dt>Domain</dt>
                <dd>{b.domain}{b.subdomain ? ` › ${b.subdomain}` : ''}</dd>
                <dt>Owner</dt>
                <dd>{b.owner}</dd>
                <dt>Steward</dt>
                <dd>{b.steward}</dd>
                <dt>Classification</dt>
                <dd><ClassChips values={b.classifications} /></dd>
                <dt>Contract</dt>
                <dd>{b.contractName ? `${b.contractName} v${b.contractVersion}` : <span className="faint">None</span>}</dd>
                <dt>Freshness</dt>
                <dd>{b.slaFreshness || <span className="faint">Not set</span>}</dd>
                <dt>Quality</dt>
                <dd>{asset.dq?.dims.length ? `${asset.dq.score} (target ${asset.dq.target})` : <span className="faint">No checks</span>}</dd>
              </dl>
            </div>
          </div>
          <div className="card">
            <div className="card-h">
              <h3>Built from</h3>
            </div>
            <div className="card-b stack-sm">
              {assetRecords(data, asset).map((r) => (
                <div key={r.id} className="row small">
                  <Src system={r.system} />
                  <div style={{ minWidth: 0 }}>
                    <div className="mono" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.name}</div>
                    <div className="xs muted">{data.connectors.find((c) => c.id === r.connectorId)?.name} · {r.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="card-h">
              <h3>History</h3>
            </div>
            <div className="card-b">
              <ul className="timeline">
                {asset.history.map((h, i) => (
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
    </div>
  );
}
