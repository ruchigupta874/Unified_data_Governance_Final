import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CURRENT_USER, seedData } from '../data/seed';
import type {
  AppData,
  Asset,
  Business,
  BusinessKey,
  DQRule,
  GlossaryTerm,
  Provenance,
  User,
} from '../data/types';

const STORAGE_KEY = 'concord-demo-v4';

interface Persisted {
  data: AppData;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'success' | 'info' | 'warning';
}

export interface ResolvePayload {
  linked: string[];
  excluded: string[];
  techRecordId: string;
  business: Business;
  provenance: Provenance;
  sourceValues: Partial<Record<BusinessKey, string>>;
  suggestedTermIds: string[];
  decisions: number;
}

const load = (): Persisted => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Persisted;
  } catch {
    /* fall back to seed */
  }
  return { data: seedData() };
};

const now = () => {
  const d = new Date();
  return `Today ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

function useStoreValue() {
  const initial = useRef(load());
  const [data, setData] = useState<AppData>(initial.current.data);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const user: User = CURRENT_USER;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ data } satisfies Persisted));
  }, [data]);

  const notify = useCallback((text: string, tone: Toast['tone'] = 'success') => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  /** Apply a change to one asset and append a history event. */
  const patchAsset = useCallback(
    (assetId: string, fn: (a: Asset) => Partial<Asset>, event?: string) => {
      setData((d) => ({
        ...d,
        assets: d.assets.map((a) => {
          if (a.id !== assetId) return a;
          const next = { ...a, ...fn(a), updated: now() };
          if (event) next.history = [...a.history, { at: now(), by: user.name, text: event }];
          return next;
        }),
      }));
    },
    [user.name],
  );

  const patchTerm = useCallback((termId: string, patch: Partial<GlossaryTerm>) => {
    setData((d) => ({ ...d, terms: d.terms.map((t) => (t.id === termId ? { ...t, ...patch, updated: now() } : t)) }));
  }, []);

  const actions = useMemo(
    () => ({
      reset: () => {
        localStorage.removeItem(STORAGE_KEY);
        setData(seedData());
        notify('Demo data reset', 'info');
      },

      scanConnector: (id: string) => {
        setData((d) => ({
          ...d,
          connectors: d.connectors.map((c) =>
            c.id === id
              ? {
                  ...c,
                  lastScan: 'Just now',
                  history: [{ started: now(), duration: '—', result: 'Succeeded' as const, changes: 'No changes', by: user.name }, ...c.history],
                }
              : c,
          ),
        }));
        notify('Scan started. Results appear in Asset Discovery when it finishes.', 'info');
      },

      addConnector: (name: string, type: AppData['connectors'][number]['type'], category: string) => {
        const id = `new-${Date.now()}`;
        setData((d) => ({
          ...d,
          connectors: [
            ...d.connectors,
            {
              id, name, type, category, status: 'Not configured', records: 0, lastScan: 'Not scanned', note: 'Finish configuration to start scanning', owner: user.name,
              metrics: [], details: [['Created', `${now()} by ${user.name}`]], discovery: [['Schedule', 'Not set']], containerLabel: 'Container', containerCols: [], containers: [], history: [],
            },
          ],
        }));
        notify(`${name} added. Configure it to start discovery.`);
        return id;
      },

      assign: (assetId: string, person: string) => {
        patchAsset(assetId, () => ({ assignee: person }), `Assigned to ${person}`);
        notify(`Assigned to ${person}`);
      },

      resolve: (assetId: string, p: ResolvePayload) => {
        setData((d) => {
          const record = d.records.find((r) => r.id === p.techRecordId);
          return {
            ...d,
            assets: d.assets.map((a) =>
              a.id !== assetId
                ? a
                : {
                    ...a,
                    status: 'Resolved',
                    assignee: a.assignee ?? user.name,
                    linkedRecordIds: p.linked,
                    excludedRecordIds: p.excluded,
                    techRecordId: p.techRecordId,
                    technical: record?.technical ?? a.technical,
                    conflictFields: 0,
                    business: p.business,
                    provenance: p.provenance,
                    sourceValues: p.sourceValues,
                    suggestedTermIds: p.suggestedTermIds,
                    updated: now(),
                    history: [
                      ...a.history,
                      { at: now(), by: user.name, text: `Resolved · ${p.linked.length} records linked, ${p.excluded.length} excluded, ${p.decisions} conflicts decided` },
                    ],
                  },
            ),
          };
        });
      },

      saveDraft: (assetId: string, business: Business, provenance: Provenance) => {
        patchAsset(assetId, () => ({ business, provenance, status: 'Draft' }), 'Draft saved');
        notify('Draft saved');
      },

      submit: (assetId: string, business: Business, provenance: Provenance, approver: string, note: string) => {
        patchAsset(
          assetId,
          (a) => ({
            business,
            provenance,
            status: 'Pending approval',
            submission: { by: user.name, at: now(), note, approver },
            review: a.review,
          }),
          `Submitted for approval to ${approver}`,
        );
        notify(`Submitted to ${approver} for approval`);
      },

      withdraw: (assetId: string) => {
        patchAsset(assetId, () => ({ status: 'Draft', submission: undefined }), 'Withdrew the submission');
        notify('Submission withdrawn. The record is a draft again.', 'info');
      },

      approve: (assetId: string, comment: string) => {
        patchAsset(
          assetId,
          (a) => {
            const version = a.version + 1;
            return {
              status: 'Approved',
              version,
              approvedBy: { by: user.name, at: now(), comment },
              review: undefined,
              published: a.business ? { business: { ...a.business }, provenance: { ...a.provenance }, version } : a.published,
            };
          },
          'Approved and published',
        );
        notify('Approved. The golden business record is published.');
      },

      requestChanges: (assetId: string, comment: string, flags: string[]) => {
        patchAsset(assetId, () => ({ status: 'Changes requested', review: { by: user.name, at: now(), comment, flags } }), 'Requested changes');
        notify('Changes requested. The steward has been notified.', 'info');
      },

      acceptNewConflict: (assetId: string) => {
        patchAsset(
          assetId,
          (a) => {
            if (!a.newConflict || !a.business) return {};
            const { field, value, source } = a.newConflict;
            return {
              business: { ...a.business, [field]: value },
              provenance: { ...a.provenance, [field]: { source, kind: 'chosen' } },
              sourceValues: { ...a.sourceValues, [field]: `${source}: ${value} · Approved: ${String(a.business[field])}` },
              newConflict: undefined,
              status: 'Draft',
            };
          },
          'Accepted the new source value as a draft change',
        );
        notify('New value accepted as a draft. Submit it for approval to publish.', 'info');
      },

      keepCurrentValue: (assetId: string) => {
        patchAsset(assetId, () => ({ newConflict: undefined }), 'Kept the approved value; source change dismissed');
        notify('Kept the approved value');
      },

      addRule: (assetId: string, rule: Omit<DQRule, 'id' | 'result' | 'status'>) => {
        patchAsset(
          assetId,
          (a) =>
            a.dq
              ? { dq: { ...a.dq, rules: [...a.dq.rules, { ...rule, id: `r${Date.now()}`, result: '—', status: 'Not run yet' }] } }
              : {
                  dq: {
                    score: 0, target: 85, trend: 'No results yet', evaluated: 'Not evaluated yet', dims: [],
                    rules: [{ ...rule, id: `r${Date.now()}`, result: '—', status: 'Not run yet' }],
                  },
                },
          `Added data quality rule “${rule.name}”`,
        );
        notify('Rule added. It runs with the next quality check.');
      },

      link: (assetId: string, termId: string, quiet = false) => {
        setData((d) =>
          d.links.some((l) => l.assetId === assetId && l.termId === termId) ? d : { ...d, links: [...d.links, { assetId, termId }] },
        );
        if (!quiet) notify('Glossary term linked');
      },

      linkMany: (assetId: string, termIds: string[]) => {
        setData((d) => ({
          ...d,
          links: [...d.links, ...termIds.filter((t) => !d.links.some((l) => l.assetId === assetId && l.termId === t)).map((termId) => ({ assetId, termId }))],
        }));
        notify(`${termIds.length} glossary terms linked`);
      },

      unlink: (assetId: string, termId: string) => {
        setData((d) => ({ ...d, links: d.links.filter((l) => !(l.assetId === assetId && l.termId === termId)) }));
        notify('Link removed', 'info');
      },

      createTerm: (t: Pick<GlossaryTerm, 'name' | 'definition' | 'domain'> & Partial<GlossaryTerm>, linkTo?: string) => {
        const id = `t-${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now() % 10000}`;
        const term: GlossaryTerm = {
          owner: user.name, steward: user.name, synonyms: '—', source: 'Manual', updated: now(),
          status: 'Pending approval', submittedBy: user.name, approver: 'Maria Chen', ...t, id,
        };
        setData((d) => ({ ...d, terms: [...d.terms, term], links: linkTo ? [...d.links, { assetId: linkTo, termId: id }] : d.links }));
        notify(linkTo ? `“${t.name}” created and linked. It needs approval before it is official.` : `“${t.name}” submitted for approval`);
        return id;
      },

      updateTerm: (termId: string, patch: Partial<GlossaryTerm>) => {
        patchTerm(termId, patch);
        notify('Term updated');
      },

      resolveTermConflict: (termId: string, definition: string, source: string) => {
        patchTerm(termId, { definition, altDefinition: undefined, status: 'Pending approval', submittedBy: user.name, approver: 'Maria Chen', source });
        notify('Definition chosen and sent to Maria Chen for approval');
      },

      approveTerm: (termId: string) => {
        patchTerm(termId, { status: 'Approved', submittedBy: undefined, approver: undefined });
        notify('Term approved');
      },

      returnTerm: (termId: string) => {
        patchTerm(termId, { status: 'Draft' });
        notify('Term returned to the steward as a draft', 'info');
      },
    }),
    [notify, patchAsset, patchTerm, user.name],
  );

  return { user, data, toasts, notify, dismissToast, actions };
}

type Store = ReturnType<typeof useStoreValue>;

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
