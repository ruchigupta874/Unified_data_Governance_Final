import type { AppData, Asset, AssetStatus, Business, BusinessKey, GlossaryTerm, SourceRecord, System, User } from '../data/types';

/* ----------------------------------------------------------------- lookups */

export const recordById = (d: AppData, id: string) => d.records.find((r) => r.id === id);
export const assetById = (d: AppData, id: string) => d.assets.find((a) => a.id === id);
export const termById = (d: AppData, id: string) => d.terms.find((t) => t.id === id);

export const linkedTerms = (d: AppData, assetId: string): GlossaryTerm[] =>
  d.links.filter((l) => l.assetId === assetId).map((l) => termById(d, l.termId)).filter((t): t is GlossaryTerm => !!t);

export const linkedAssets = (d: AppData, termId: string): Asset[] =>
  d.links.filter((l) => l.termId === termId).map((l) => assetById(d, l.assetId)).filter((a): a is Asset => !!a);

/** Every source record that currently describes the asset (linked), or could (candidates not yet excluded). */
export const assetRecords = (d: AppData, a: Asset): SourceRecord[] => {
  const ids = new Set<string>([a.techRecordId, ...a.linkedRecordIds]);
  if (a.status === 'Unresolved') a.candidates.forEach((c) => !c.distinct && ids.add(c.recordId));
  return [...ids].map((id) => recordById(d, id)).filter((r): r is SourceRecord => !!r);
};

export const assetSystems = (d: AppData, a: Asset): System[] => [...new Set(assetRecords(d, a).map((r) => r.system))];

export const displayName = (a: Asset) => a.business?.name || a.technicalName;


/* ------------------------------------------------------------ completeness */

export const REQUIRED: { key: BusinessKey; label: string }[] = [
  { key: 'name', label: 'Business name' },
  { key: 'type', label: 'Business type' },
  { key: 'description', label: 'Description' },
  { key: 'domain', label: 'Domain' },
  { key: 'subdomain', label: 'Subdomain' },
  { key: 'classifications', label: 'Classification' },
  { key: 'owner', label: 'Data owner' },
  { key: 'steward', label: 'Business steward' },
];
export const RECOMMENDED: { key: BusinessKey | 'terms'; label: string }[] = [
  { key: 'terms', label: 'At least one glossary term' },
  { key: 'contractName', label: 'Data contract' },
  { key: 'slaFreshness', label: 'Freshness SLA' },
  { key: 'slaAvailability', label: 'Availability SLA' },
];

const filled = (b: Business | null, k: BusinessKey) => {
  if (!b) return false;
  const v = b[k];
  return Array.isArray(v) ? v.length > 0 : !!v?.trim();
};

export function completeness(b: Business | null, termCount: number) {
  const missingRequired = REQUIRED.filter((f) => !filled(b, f.key));
  const missingRecommended = RECOMMENDED.filter((f) => (f.key === 'terms' ? termCount === 0 : !filled(b, f.key as BusinessKey)));
  const done = REQUIRED.length - missingRequired.length + RECOMMENDED.length - missingRecommended.length;
  return {
    pct: Math.round((done / (REQUIRED.length + RECOMMENDED.length)) * 100),
    requiredDone: REQUIRED.length - missingRequired.length,
    requiredTotal: REQUIRED.length,
    missingRequired,
    missingRecommended,
    ready: missingRequired.length === 0,
  };
}

/* ------------------------------------------------------------------- tasks */

export type TaskKind =
  | 'Source conflict'
  | 'Business metadata conflict'
  | 'Glossary conflict'
  | 'Enrichment'
  | 'Changes requested'
  | 'Approval request'
  | 'Term approval';

export const CONFLICT_KINDS: TaskKind[] = ['Source conflict', 'Business metadata conflict', 'Glossary conflict'];
const APPROVAL_KINDS: TaskKind[] = ['Approval request', 'Term approval'];

export interface Task {
  id: string;
  kind: TaskKind;
  title: string;
  detail: string;
  subject: string;
  subjectMono?: string;
  systems: System[];
  owner: string | null;
  from?: string;
  age: string;
  priority: 'High' | 'Medium' | 'Low';
  href: string;
  action: string;
  assetId?: string;
  termId?: string;
}

export function allTasks(d: AppData): Task[] {
  const tasks: Task[] = [];
  for (const a of d.assets) {
    const base = { assetId: a.id, subject: displayName(a), subjectMono: a.business?.name ? a.technicalName : undefined, systems: assetSystems(d, a) };
    if (a.status === 'Unresolved') {
      const n = a.candidates.filter((c) => !c.distinct).length + 1;
      tasks.push({
        ...base, id: `sc-${a.id}`, kind: 'Source conflict', title: `Resolve ${n} source records`,
        detail: a.conflictFields ? `${a.conflictFields} conflicting field${a.conflictFields > 1 ? 's' : ''}` : 'Confirm the match',
        owner: a.assignee, age: a.updated, priority: a.conflictFields >= 3 ? 'High' : 'Medium', href: `/assets/${a.id}/resolve`, action: 'Resolve',
      });
    }
    if (a.newConflict && a.business) {
      tasks.push({
        ...base, id: `nc-${a.id}`, kind: 'Business metadata conflict', title: `${a.newConflict.source} changed the ${labelOf(a.newConflict.field).toLowerCase()}`,
        detail: `Approved: ${String(a.business[a.newConflict.field])} · ${a.newConflict.source}: ${a.newConflict.value}`,
        owner: a.business.steward || a.assignee, age: a.newConflict.detected, priority: 'High', href: `/work-queue?tab=conflicts&review=${a.id}`, action: 'Review change',
      });
    }
    if (a.status === 'Resolved' || a.status === 'Draft') {
      tasks.push({
        ...base, id: `en-${a.id}`, kind: 'Enrichment', title: a.status === 'Resolved' ? 'Link glossary terms and enrich' : 'Finish the draft and submit',
        detail: a.status === 'Resolved' ? 'Sources resolved' : 'Draft saved', owner: a.assignee, age: a.updated, priority: 'Medium',
        href: `/assets/${a.id}/enrich${a.status === 'Resolved' ? '?tab=glossary' : ''}`, action: a.status === 'Resolved' ? 'Link terms' : 'Continue',
      });
    }
    if (a.status === 'Changes requested' && a.review) {
      tasks.push({
        ...base, id: `cr-${a.id}`, kind: 'Changes requested', title: `${a.review.by} requested changes`, detail: a.review.comment,
        owner: a.assignee ?? a.submission?.by ?? null, from: a.review.by, age: a.review.at, priority: 'High', href: `/assets/${a.id}/enrich`, action: 'Address feedback',
      });
    }
    if (a.status === 'Pending approval' && a.submission) {
      tasks.push({
        ...base, id: `ap-${a.id}`, kind: 'Approval request', title: a.published ? `Update to v${a.published.version + 1}` : 'New golden record', detail: a.submission.note,
        owner: a.submission.approver, from: a.submission.by, age: a.submission.at, priority: 'Medium', href: `/review/${a.id}`, action: 'Review',
      });
    }
  }
  for (const t of d.terms) {
    if (t.status === 'Conflict') {
      tasks.push({
        id: `gc-${t.id}`, kind: 'Glossary conflict', title: 'Two definitions for one term', detail: `Collibra and ${t.altDefinition?.source ?? 'another source'} disagree`,
        subject: t.name, systems: [], owner: t.steward, age: t.updated, priority: 'Medium', href: `/glossary?term=${t.id}`, action: 'Resolve', termId: t.id,
      });
    }
    if (t.status === 'Pending approval') {
      tasks.push({
        id: `ta-${t.id}`, kind: 'Term approval', title: 'Glossary term for approval', detail: t.definition, subject: t.name, systems: [],
        owner: t.approver ?? null, from: t.submittedBy, age: t.updated, priority: 'Low', href: `/glossary?term=${t.id}`, action: 'Review', termId: t.id,
      });
    }
  }
  return tasks;
}

export type QueueTab = 'attention' | 'assigned' | 'approval' | 'conflicts';

export function queue(d: AppData, user: User) {
  const tasks = allTasks(d);
  const mine = (t: Task) => t.owner === user.name;
  // One person holds every role in this prototype, so every pending approval is theirs to decide.
  const approval = tasks.filter((t) => APPROVAL_KINDS.includes(t.kind));
  const assigned = tasks.filter((t) => !APPROVAL_KINDS.includes(t.kind) && mine(t));
  const attention = [
    ...assigned.filter((t) => CONFLICT_KINDS.includes(t.kind) || t.kind === 'Changes requested'),
    ...approval,
  ];
  const conflicts = tasks.filter((t) => CONFLICT_KINDS.includes(t.kind));
  return { attention, assigned, approval, conflicts } satisfies Record<QueueTab, Task[]>;
}

/* ------------------------------------------------------------------ labels */

const LABELS: Record<BusinessKey, string> = {
  name: 'Business name', type: 'Business type', description: 'Description', domain: 'Domain', subdomain: 'Subdomain', classifications: 'Classification',
  owner: 'Data owner', steward: 'Business steward', contractName: 'Data contract', contractVersion: 'Contract version', contractPolicy: 'Change policy',
  slaFreshness: 'Freshness SLA', slaAvailability: 'Availability SLA', slaResponse: 'Incident response', notes: 'Notes', techDescription: 'Technical description',
};
export const labelOf = (k: BusinessKey) => LABELS[k];
export const BUSINESS_KEYS = Object.keys(LABELS) as BusinessKey[];

export const valueText = (b: Business | null | undefined, k: BusinessKey) => {
  if (!b) return '';
  const v = b[k];
  return Array.isArray(v) ? v.join(' · ') : v;
};

/* --------------------------------------------------------- steward actions */

export function stewardAction(a: Asset): { label: string; href: string; primary: boolean } {
  const map: Record<AssetStatus, { label: string; href: string; primary: boolean }> = {
    Discovered: { label: 'Start enrichment', href: `/assets/${a.id}/enrich`, primary: false },
    Unresolved: { label: 'Resolve', href: `/assets/${a.id}/resolve`, primary: true },
    Resolved: { label: 'Link terms', href: `/assets/${a.id}/enrich?tab=glossary`, primary: true },
    Draft: { label: 'Continue', href: `/assets/${a.id}/enrich`, primary: false },
    'Pending approval': { label: 'Review', href: `/review/${a.id}`, primary: true },
    'Changes requested': { label: 'Address feedback', href: `/assets/${a.id}/enrich`, primary: true },
    Approved: { label: 'Golden record', href: `/golden-records/${a.id}`, primary: false },
  };
  return map[a.status];
}

export const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('en-US'));
