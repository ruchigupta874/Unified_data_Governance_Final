export type System = 'Snowflake' | 'Databricks' | 'Amazon S3' | 'Collibra' | 'Purview' | 'Unity Catalog';

export const SYSTEM_CODE: Record<System, string> = {
  Snowflake: 'SF',
  Databricks: 'DB',
  'Amazon S3': 'S3',
  Collibra: 'CB',
  Purview: 'PV',
  'Unity Catalog': 'UC',
};

export type AssetStatus =
  | 'Discovered'
  | 'Unresolved'
  | 'Resolved'
  | 'Draft'
  | 'Pending approval'
  | 'Changes requested'
  | 'Approved';

export type TabKey = 'technical' | 'business' | 'lineage' | 'dq' | 'glossary';

/** The signed-in user. In this prototype one person holds every role. */
export interface User {
  id: string;
  name: string;
  initials: string;
  role: string;
  roles: string[];
}

export type ConnectorStatus = 'Connected' | 'Warning' | 'Failed' | 'Paused' | 'Not configured';

export interface Connector {
  id: string;
  name: string;
  type: System;
  category: string;
  status: ConnectorStatus;
  records: number;
  lastScan: string;
  note?: string;
  owner: string;
  metrics: { label: string; value: string; hint: string; warn?: boolean }[];
  details: [string, string][];
  discovery: [string, string][];
  containerLabel: string;
  /** Labels for the count columns of the containers table, e.g. Schemas, Tables, Views. */
  containerCols: string[];
  containers: { name: string; counts: number[]; records: number; matches: number; note?: string }[];
  history: { started: string; duration: string; result: 'Succeeded' | 'Failed' | 'Partial'; changes: string; by: string }[];
}

export interface Column {
  name: string;
  type: string;
  constraints: string;
  description: string;
  pii?: boolean;
}

export interface Technical {
  database?: string;
  schema?: string;
  location: string;
  rows: number | null;
  size?: string;
  lastAltered?: string;
  comment?: string;
  columns: Column[];
  totalColumns: number;
}

export interface LineageNode {
  name: string;
  system: System;
  type: string;
  mono?: boolean;
}

export interface Lineage {
  source: string;
  upstream: LineageNode[];
  downstream: LineageNode[];
}

export type DQDimension = 'Completeness' | 'Validity' | 'Uniqueness' | 'Timeliness';

export interface DQRule {
  id: string;
  name: string;
  dimension: DQDimension;
  expectation: string;
  result: string;
  status: 'Pass' | 'Fail' | 'Not run yet';
}

export interface DQ {
  score: number;
  target: number;
  trend: string;
  evaluated: string;
  dims: { name: DQDimension; value: number }[];
  rules: DQRule[];
}

/** Business metadata, flattened so every field can carry its own provenance. */
export interface Business {
  name: string;
  type: string;
  description: string;
  domain: string;
  subdomain: string;
  classifications: string[];
  owner: string;
  steward: string;
  contractName: string;
  contractVersion: string;
  contractPolicy: string;
  slaFreshness: string;
  slaAvailability: string;
  slaResponse: string;
  notes: string;
  techDescription: string;
}

export type BusinessKey = keyof Business;

export type ProvKind = 'source' | 'chosen' | 'merged' | 'manual' | 'edited' | 'derived';

export interface ProvEntry {
  source: string;
  kind: ProvKind;
}

export type Provenance = Partial<Record<BusinessKey, ProvEntry>>;

export type RecordRole = 'Technical' | 'Business' | 'Classification';

export interface SourceRecord {
  id: string;
  assetId: string;
  connectorId: string;
  system: System;
  name: string;
  businessName?: string;
  physicalType: string;
  rows: number | null;
  columns: number | null;
  owner: string;
  updated: string;
  role: RecordRole;
  technical?: Technical;
  business?: Partial<Business>;
  termIds?: string[];
  lineage?: Lineage;
  dq?: DQ;
}

/** A candidate record suggested as describing the same asset. */
export interface Candidate {
  recordId: string;
  score: number;
  reasons: string[];
  /** Set when the match is probably a different physical asset. Such candidates start excluded. */
  distinct?: string;
}

export type ResolutionKey = BusinessKey | 'rows' | 'schema' | 'techOwner' | 'terms';

export interface ResolutionField {
  key: ResolutionKey;
  label: string;
  /** Source-derived: always taken from the technical source. */
  locked?: boolean;
  /** When sources differ but complement each other, the merged result. */
  merge?: string;
  /** value per record id; missing or empty = record doesn't provide it */
  values: Record<string, string>;
}

export interface HistoryEvent {
  at: string;
  by: string;
  text: string;
}

export interface Asset {
  id: string;
  technicalName: string;
  fqn: string;
  techRecordId: string;
  system: System;
  connectorId: string;
  physicalType: string;
  rows: number | null;
  columns: number | null;
  techOwner: string;
  updated: string;
  status: AssetStatus;
  assignee: string | null;
  candidates: Candidate[];
  linkedRecordIds: string[];
  excludedRecordIds: string[];
  conflictFields: number;
  resolution?: ResolutionField[];
  business: Business | null;
  provenance: Provenance;
  /** What the sources said, per field, for the approver's "what changed" view. */
  sourceValues: Partial<Record<BusinessKey, string>>;
  technical?: Technical;
  lineage?: Lineage;
  dq?: DQ;
  suggestedTermIds: string[];
  version: number;
  submission?: { by: string; at: string; note: string; approver: string };
  review?: { by: string; at: string; comment: string; flags: string[] };
  approvedBy?: { by: string; at: string; comment: string };
  /** The last approved golden record; stays visible while a newer version is drafted or reviewed. */
  published?: { business: Business; provenance: Provenance; version: number };
  newConflict?: { field: BusinessKey; source: string; value: string; detected: string };
  history: HistoryEvent[];
}

export type TermStatus = 'Approved' | 'Draft' | 'Pending approval' | 'Conflict';

export interface GlossaryTerm {
  id: string;
  name: string;
  definition: string;
  domain: string;
  owner: string;
  steward: string;
  synonyms: string;
  source: string;
  updated: string;
  status: TermStatus;
  altDefinition?: { source: string; text: string };
  submittedBy?: string;
  approver?: string;
}

export interface TermLink {
  assetId: string;
  termId: string;
}

export interface AppData {
  connectors: Connector[];
  records: SourceRecord[];
  assets: Asset[];
  terms: GlossaryTerm[];
  links: TermLink[];
}
