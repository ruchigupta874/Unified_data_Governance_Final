import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Maximize2, Minimize2, X } from 'lucide-react';
import type { Asset, SourceRecord, TabKey } from '../data/types';
import { useStore } from '../state/store';
import { assetSystems, displayName, fmt, stewardAction } from '../state/selectors';
import { AssetTabs, modelFromAsset, modelFromRecord } from './AssetTabs';
import { Callout, ClassChips, Person, Src, SrcStack, StatusChip } from './ui';

type Props = { onClose: () => void; initialTab?: TabKey } & ({ asset: Asset; record?: never } | { record: SourceRecord; asset?: never });

export function AssetDrawer({ onClose, asset, record, initialTab = 'technical' }: Props) {
  const { data } = useStore();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const model = asset ? modelFromAsset(asset) : modelFromRecord(record!);
  const title = asset ? displayName(asset) : record!.businessName ?? record!.name;
  const techName = asset ? asset.technicalName : record!.name;
  const action = asset ? stewardAction(asset) : null;
  const connector = data.connectors.find((c) => c.id === (asset?.connectorId ?? record?.connectorId));

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className={`drawer${expanded ? ' expanded' : ''}`} role="dialog" aria-label={`${title} details`}>
        <div className="drawer-h">
          <div className="row top">
            <Src system={asset?.system ?? record!.system} lg />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="row wrap" style={{ gap: 8 }}>
                <h2 style={{ fontSize: 18, fontWeight: 650 }}>{title}</h2>
                {asset && <StatusChip status={asset.status} />}
                {asset && asset.version > 0 && <span className="chip outline">v{asset.version}</span>}
              </div>
              <div className="mono muted" style={{ marginTop: 2 }}>{asset?.fqn ?? record!.technical?.location ?? techName}</div>
            </div>
            <button className="btn ghost sm icon" onClick={() => setExpanded((e) => !e)} title={expanded ? 'Collapse' : 'Expand'} aria-label={expanded ? 'Collapse panel' : 'Expand panel'}>
              {expanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
            <button className="btn ghost sm icon" onClick={onClose} aria-label="Close">
              <X size={16} />
            </button>
          </div>
          <div className="row wrap small muted" style={{ marginTop: 12, gap: 16 }}>
            <span className="row" style={{ gap: 6 }}>
              {asset ? <SrcStack systems={assetSystems(data, asset)} /> : <Src system={record!.system} />}
              {connector?.name}
            </span>
            <span>{asset?.physicalType ?? record!.physicalType}</span>
            <span>{fmt(asset?.rows ?? record!.rows)} rows</span>
            {asset?.business && <ClassChips values={asset.business.classifications} />}
            {asset && <Person name={asset.assignee} />}
          </div>
          {asset?.status === 'Unresolved' && (
            <div style={{ marginTop: 12 }}>
              <Callout tone="warn" title={`${asset.candidates.filter((c) => !c.distinct).length + 1} sources describe this asset${asset.conflictFields ? ` and disagree on ${asset.conflictFields} fields` : ''}`}>
                Resolve them to decide which values the golden record uses.
              </Callout>
            </div>
          )}
          {record && (
            <div style={{ marginTop: 12 }}>
              <Callout tone="neutral">Read-only view of what {record.system} reported. Open the catalog asset to resolve, enrich or link glossary terms.</Callout>
            </div>
          )}
        </div>
        <div className="drawer-b">
          <AssetTabs model={model} tab={tab} onTab={setTab} canLink={!!asset} canAddRule={!!asset} />
        </div>
        {record && (
          <div className="drawer-f">
            <span className="small muted">Reported by {record.system}</span>
            <span className="spacer" />
            <button className="btn primary" onClick={() => navigate(`/assets?open=${record.assetId}`)}>
              Open asset
            </button>
          </div>
        )}
        {action && (
          <div className="drawer-f">
            <span className="small muted">Updated {asset!.updated}</span>
            <span className="spacer" />
            {asset!.status === 'Approved' && (
              <button className="btn" onClick={() => navigate(`/assets/${asset!.id}/enrich`)}>
                Edit
              </button>
            )}
            {action.href && (
              <button className={`btn${action.primary ? ' primary' : ''}`} onClick={() => navigate(action.href)}>
                {action.label}
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
