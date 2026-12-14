import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, CircleCheck, GitMerge, Inbox, MessageSquareWarning, PenLine, Search, ShieldCheck, TriangleAlert, type LucideIcon } from 'lucide-react';
import { useStore } from '../state/store';
import { assetById, labelOf, queue, valueText, type QueueTab, type Task, type TaskKind } from '../state/selectors';
import { Callout, Empty, Metric, Modal, PageHeader, Person, Prov, SrcStack, type Tone } from '../components/ui';

const TILE: Record<QueueTab, { icon: LucideIcon; tone: Tone; hint: string }> = {
  attention: { icon: TriangleAlert, tone: 'rose', hint: 'blocked on you right now' },
  assigned: { icon: PenLine, tone: 'indigo', hint: 'stewardship tasks you own' },
  approval: { icon: ShieldCheck, tone: 'violet', hint: 'waiting for your decision' },
  conflicts: { icon: GitMerge, tone: 'amber', hint: 'sources that disagree' },
};

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

const KIND_ICON: Record<TaskKind, LucideIcon> = {
  'Source conflict': GitMerge,
  'Business metadata conflict': TriangleAlert,
  'Glossary conflict': BookOpen,
  Enrichment: PenLine,
  'Changes requested': MessageSquareWarning,
  'Approval request': ShieldCheck,
  'Term approval': ShieldCheck,
};

const TABS: { key: QueueTab; label: string; empty: string }[] = [
  { key: 'attention', label: 'Needs my attention', empty: 'Nothing is blocked on you right now.' },
  { key: 'assigned', label: 'Assigned to me', empty: 'No stewardship tasks are assigned to you.' },
  { key: 'approval', label: 'Awaiting approval', empty: 'No submissions are waiting for approval.' },
  { key: 'conflicts', label: 'Conflicts', empty: 'No open conflicts. Sources agree with the approved golden records.' },
];

export function WorkQueue() {
  const { data, user, actions } = useStore();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as QueueTab | null) ?? 'attention';
  const reviewId = params.get('review');
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'All' | TaskKind>('All');
  const tasksByTab = useMemo(() => queue(data, user), [data, user]);

  const setTab = (t: QueueTab) => {
    setKind('All');
    params.set('tab', t);
    setParams(params);
  };

  const tabs = TABS;
  const current = tasksByTab[tab] ?? [];
  const kinds = [...new Set(current.map((t) => t.kind))];
  const rows = current.filter((t) => (kind === 'All' || t.kind === kind) && `${t.subject} ${t.title} ${t.subjectMono ?? ''}`.toLowerCase().includes(q.toLowerCase()));

  const conflictAsset = reviewId ? assetById(data, reviewId) : undefined;
  const closeReview = () => {
    params.delete('review');
    setParams(params);
  };

  const emptyText = TABS.find((t) => t.key === tab)!.empty;

  return (
    <div className="page">
      <PageHeader
        icon={Inbox}
        title="Work Queue"
        sub={`${greeting()}, ${user.name.split(' ')[0]}. ${tasksByTab.attention.length ? `${tasksByTab.attention.length} item${tasksByTab.attention.length === 1 ? ' needs' : 's need'} your attention.` : 'Nothing needs your attention right now.'} Every task opens the screen where it gets done.`}
      />
      <div className="metrics">
        {tabs.map((t) => (
          <Metric key={t.key} label={t.label} value={tasksByTab[t.key].length} hint={TILE[t.key].hint} icon={TILE[t.key].icon} tone={TILE[t.key].tone} selected={tab === t.key} onClick={() => setTab(t.key)} />
        ))}
      </div>
      <div className="card">
        <div className="tabs">
          {tabs.map((t) => (
            <button key={t.key} className={`tab${tab === t.key ? ' on' : ''}`} onClick={() => setTab(t.key)}>
              {t.label}
              <span className="count">{tasksByTab[t.key].length}</span>
            </button>
          ))}
        </div>
        <div className="toolbar">
          <div className="search">
            <Search size={15} />
            <input placeholder="Search tasks" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {kinds.length > 1 && (
            <div className="filter-chips">
              {(['All', ...kinds] as const).map((k) => (
                <button key={k} className={`fchip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>
                  {k} <span className="n">{k === 'All' ? current.length : current.filter((t) => t.kind === k).length}</span>
                </button>
              ))}
            </div>
          )}
        </div>
        {rows.length === 0 ? (
          <Empty icon={<CircleCheck size={20} />} title={current.length ? 'No tasks match' : 'All clear'}>
            {current.length ? 'Try another search or filter.' : emptyText}
          </Empty>
        ) : (
          <div className="table-wrap">
            <table className="t">
              <thead>
                <tr>
                  <th style={{ width: '34%' }}>Task</th>
                  <th>Asset or term</th>
                  <th>Sources</th>
                  <th>{tab === 'approval' ? 'Submitted by' : 'Owner'}</th>
                  <th>Since</th>
                  <th>Priority</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <TaskRow key={t.id} t={t} showFrom={tab === 'approval'} onOpen={() => navigate(t.href)} onAssign={t.assetId && !t.owner ? () => actions.assign(t.assetId!, user.name) : undefined} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {conflictAsset?.newConflict && conflictAsset.business && (
        <Modal
          title="A source changed an approved value"
          sub={`${displayLabel(conflictAsset.newConflict.field)} on ${conflictAsset.business.name} (v${conflictAsset.version})`}
          onClose={closeReview}
          footer={
            <>
              <button className="btn" onClick={() => { actions.keepCurrentValue(conflictAsset.id); closeReview(); }}>
                Keep approved value
              </button>
              <button className="btn primary" onClick={() => { actions.acceptNewConflict(conflictAsset.id); navigate(`/assets/${conflictAsset.id}/enrich`); }}>
                Accept new value as a draft
              </button>
            </>
          }
        >
          <div className="stack">
            <div className="grid-2">
              <div className="src-card">
                <div className="xs muted strong">APPROVED · v{conflictAsset.version}</div>
                <div className="strong">{valueText(conflictAsset.business, conflictAsset.newConflict.field)}</div>
                <Prov p={conflictAsset.provenance[conflictAsset.newConflict.field]} />
              </div>
              <div className="src-card" style={{ borderColor: 'var(--amber-line)', background: 'var(--amber-soft)' }}>
                <div className="xs muted strong">{conflictAsset.newConflict.source.toUpperCase()} · {conflictAsset.newConflict.detected}</div>
                <div className="strong">{conflictAsset.newConflict.value}</div>
                <span className="prov">{conflictAsset.newConflict.source}</span>
              </div>
            </div>
            <Callout tone="neutral">
              Keeping the approved value records your decision; the next scan won’t raise it again. Accepting it creates a draft that goes through approval before the golden record changes.
            </Callout>
          </div>
        </Modal>
      )}
    </div>
  );
}

const displayLabel = labelOf;

function TaskRow({ t, showFrom, onOpen, onAssign }: { t: Task; showFrom: boolean; onOpen: () => void; onAssign?: () => void }) {
  const Icon = KIND_ICON[t.kind];
  const conflict = t.kind === 'Source conflict' || t.kind === 'Business metadata conflict' || t.kind === 'Glossary conflict';
  return (
    <tr className="clickable" onClick={onOpen}>
      <td>
        <div className="row top">
          <span className={`task-icon t-${conflict ? 'amber' : t.kind === 'Changes requested' ? 'rose' : t.kind === 'Enrichment' ? 'indigo' : 'violet'}`}>
            <Icon size={17} />
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="xs muted strong">{t.kind.toUpperCase()}</div>
            <div className="cell-title">{t.title}</div>
            <div className="cell-sub" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.detail}</div>
          </div>
        </div>
      </td>
      <td>
        <div className="cell-title">{t.subject}</div>
        {t.subjectMono && <div className="cell-sub mono">{t.subjectMono}</div>}
      </td>
      <td>{t.systems.length ? <SrcStack systems={t.systems} /> : <span className="xs muted">Glossary</span>}</td>
      <td>{showFrom ? <Person name={t.from} /> : <Person name={t.owner} />}</td>
      <td className="muted small nowrap">{t.age}</td>
      <td>
        <span className={`chip ${t.priority === 'High' ? 'red' : t.priority === 'Medium' ? 'amber' : 'neutral'}`}>{t.priority}</span>
      </td>
      <td onClick={(e) => e.stopPropagation()} style={{ textAlign: 'right' }}>
        <div className="row" style={{ justifyContent: 'flex-end' }}>
          {onAssign && (
            <button className="btn sm" onClick={onAssign}>
              Assign to me
            </button>
          )}
          <button className="btn sm primary" onClick={onOpen}>
            {t.action}
          </button>
        </div>
      </td>
    </tr>
  );
}
