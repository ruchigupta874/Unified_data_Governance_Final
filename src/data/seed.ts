import type {
  AppData,
  Asset,
  Business,
  BusinessKey,
  Column,
  Connector,
  DQ,
  GlossaryTerm,
  ProvKind,
  Provenance,
  SourceRecord,
  Technical,
  User,
} from './types';

/* ------------------------------------------------------------------ people */

export const CURRENT_USER: User = {
  id: 'u-daniel',
  name: 'Daniel Okafor',
  initials: 'DO',
  role: 'Admin · Steward · Approver',
  roles: ['Platform Admin', 'Business Steward', 'Approver'],
};

export const APPROVERS = ['Maria Chen', 'Daniel Okafor', 'Sam Patel'];
export const OWNERS = ['Priya Raman', 'Sam Patel', 'Lena Fischer', 'Aisha Khan', 'Ravi Menon', 'Procurement Ops', 'Retail Ops', 'HR Data Office'];
export const STEWARDS = ['Daniel Okafor', 'Aisha Khan'];
export const BUSINESS_TYPES = ['Master data', 'Reference data', 'Transactional', 'Analytical', 'Report / dashboard'];
export const DOMAINS: Record<string, string[]> = {
  Customer: ['Customer Profile', 'Customer Contact', 'Customer Analytics'],
  Sales: ['Orders', 'Pipeline', 'Pricing'],
  Finance: ['General Ledger', 'Treasury', 'Reporting'],
  Marketing: ['Campaigns', 'Leads'],
  HR: ['Workforce', 'Payroll'],
  Procurement: ['Suppliers', 'Spend'],
  Retail: ['Stores', 'Inventory'],
  'Customer Analytics': ['Churn', 'Lifetime Value'],
  Privacy: ['Personal Data'],
};
export const CLASSIFICATIONS = ['Highly Confidential', 'Confidential', 'Restricted', 'Internal', 'Public', 'PII', 'Financial'];
export const POLICIES = ['30 days’ notice for breaking changes', 'Additive changes only', 'No guarantee'];

/* ----------------------------------------------------------------- helpers */

export const EMPTY_BUSINESS: Business = {
  name: '', type: '', description: '', domain: '', subdomain: '', classifications: [], owner: '', steward: '',
  contractName: '', contractVersion: '', contractPolicy: '', slaFreshness: '', slaAvailability: '', slaResponse: '',
  notes: '', techDescription: '',
};

const biz = (p: Partial<Business>): Business => ({ ...EMPTY_BUSINESS, ...p });

const prov = (source: string, keys: BusinessKey[], kind: ProvKind = 'source'): Provenance =>
  Object.fromEntries(keys.map((k) => [k, { source, kind }])) as Provenance;

const ALL_FILLED = (b: Business): BusinessKey[] =>
  (Object.keys(b) as BusinessKey[]).filter((k) => {
    const v = b[k];
    return Array.isArray(v) ? v.length > 0 : !!v;
  });

const cols = (list: [string, string, string, string, boolean?][]): Column[] =>
  list.map(([name, type, constraints, description, pii]) => ({ name, type, constraints, description, pii }));

const tech = (t: Partial<Technical> & { location: string }): Technical => ({ rows: null, columns: [], totalColumns: 0, ...t });

const dq = (score: number, target: number, rules: [string, DQ['rules'][number]['dimension'], string, string, 'Pass' | 'Fail'][], trend = 'stable vs last week', evaluated = 'today 06:20 UTC'): DQ => {
  const dimsOrder = ['Completeness', 'Validity', 'Uniqueness', 'Timeliness'] as const;
  return {
    score,
    target,
    trend,
    evaluated,
    dims: dimsOrder.map((name, i) => ({ name, value: Math.min(100, score + [4, 1, 6, -10][i]) })),
    rules: rules.map(([name, dimension, expectation, result, status], i) => ({ id: `r${i}`, name, dimension, expectation, result, status })),
  };
};

/* -------------------------------------------------------------- connectors */

const warehouseMetrics = (records: string, dbs: string, schemas: string, tables: string, views: string, matches: string, dbLabel = 'Databases') => [
  { label: 'Discovered records', value: records, hint: 'from the last scan' },
  { label: dbLabel, value: dbs, hint: 'in scan scope' },
  { label: 'Schemas', value: schemas, hint: 'after exclusions' },
  { label: 'Tables', value: tables, hint: 'incl. transient' },
  { label: 'Views', value: views, hint: 'incl. secure views' },
  { label: 'Possible matches', value: matches, hint: 'with other sources', warn: matches !== '0' },
];

export const CONNECTORS: Connector[] = [
  {
    id: 'sf-prod', name: 'Snowflake – Prod EDW', type: 'Snowflake', category: 'Cloud data warehouse', status: 'Connected', records: 4812, lastScan: 'Today 06:00', owner: 'Alex Morgan',
    metrics: warehouseMetrics('4,812', '6', '48', '3,940', '872', '84'),
    details: [['Account', 'acme-prod.eu-west-1'], ['Warehouse', 'GOVERNANCE_WH (X-Small)'], ['Role', 'CATALOG_READER'], ['Authentication', 'Key pair · service user svc_catalog'], ['Credentials', 'Stored in vault · rotated 02 Dec 2026'], ['Created', '02 Mar 2026 by Alex Morgan'], ['Write-back', 'Not enabled (planned)']],
    discovery: [['Schedule', 'Daily at 06:00 UTC'], ['Last scan', 'Today 06:00–06:14 · Succeeded'], ['Result', '12 new · 3 changed · 1 removed'], ['Next scan', 'Tomorrow 06:00 UTC'], ['Include', 'SALES_DB.*, FIN_DB.*, MARKETING_DB.*, HR_DB.*, REF_DB.*, OPS_DB.*'], ['Exclude', '*._TMP, *.SCRATCH_*'], ['Metadata collected', 'Schema, columns, constraints, row counts, comments, access history (lineage), data metric results']],
    containerLabel: 'Database', containerCols: ['Schemas', 'Tables', 'Views'],
    containers: [
      { name: 'SALES_DB', counts: [12, 1240, 310], records: 1550, matches: 38 },
      { name: 'FIN_DB', counts: [9, 820, 140], records: 960, matches: 12 },
      { name: 'MARKETING_DB', counts: [8, 610, 190], records: 800, matches: 21 },
      { name: 'OPS_DB', counts: [10, 600, 110], records: 710, matches: 9 },
      { name: 'HR_DB', counts: [5, 380, 64], records: 444, matches: 4 },
      { name: 'REF_DB', counts: [4, 290, 58], records: 348, matches: 0 },
    ],
    history: [
      { started: 'Today 06:00', duration: '14 min', result: 'Succeeded', changes: '12 new · 3 changed · 1 removed', by: 'Schedule' },
      { started: '13 Dec 2026 06:00', duration: '13 min', result: 'Succeeded', changes: '4 new · 9 changed', by: 'Schedule' },
      { started: '12 Dec 2026 14:22', duration: '15 min', result: 'Succeeded', changes: '31 new (MARKETING_DB added)', by: 'Alex Morgan' },
      { started: '12 Dec 2026 06:00', duration: '2 min', result: 'Failed', changes: 'Warehouse suspended', by: 'Schedule' },
    ],
  },
  {
    id: 'dbx-lake', name: 'Databricks – Analytics Lakehouse', type: 'Databricks', category: 'Lakehouse', status: 'Connected', records: 3206, lastScan: 'Today 05:30', owner: 'Alex Morgan',
    metrics: warehouseMetrics('3,206', '3', '31', '2,610', '596', '27', 'Catalogs'),
    details: [['Workspace', 'acme-analytics.cloud.databricks.com'], ['Auth', 'Service principal sp-catalog'], ['SQL warehouse', 'catalog-scan (2X-Small)'], ['Created', '14 Mar 2026 by Alex Morgan'], ['Write-back', 'Not enabled (planned)']],
    discovery: [['Schedule', 'Daily at 05:30 UTC'], ['Last scan', 'Today 05:30–05:41 · Succeeded'], ['Result', '6 new · 11 changed'], ['Metadata collected', 'Tables, columns, dashboards, job lineage, expectations']],
    containerLabel: 'Catalog', containerCols: ['Schemas', 'Tables', 'Views'],
    containers: [
      { name: 'hive_metastore', counts: [14, 1180, 300], records: 1480, matches: 19 },
      { name: 'analytics', counts: [9, 860, 120], records: 980, matches: 6 },
      { name: 'ml', counts: [8, 570, 176], records: 746, matches: 2 },
    ],
    history: [{ started: 'Today 05:30', duration: '11 min', result: 'Succeeded', changes: '6 new · 11 changed', by: 'Schedule' }],
  },
  {
    id: 'collibra', name: 'Collibra – Enterprise Governance', type: 'Collibra', category: 'Governance catalog', status: 'Connected', records: 2384, lastScan: 'Yesterday 22:00', owner: 'Alex Morgan',
    metrics: [
      { label: 'Discovered records', value: '2,384', hint: 'business assets and terms' },
      { label: 'Communities', value: '7', hint: 'in scope' },
      { label: 'Domains', value: '26', hint: 'business domains' },
      { label: 'Business assets', value: '1,972', hint: 'with physical references' },
      { label: 'Glossary terms', value: '412', hint: 'approved and draft' },
      { label: 'Possible matches', value: '96', hint: 'with technical sources', warn: true },
    ],
    details: [['Instance', 'acme.collibra.com'], ['Auth', 'OAuth client concord-sync'], ['Created', '20 Mar 2026 by Alex Morgan'], ['Write-back', 'Not enabled (planned)']],
    discovery: [['Schedule', 'Nightly at 22:00 UTC'], ['Last scan', 'Yesterday 22:00–22:18 · Succeeded'], ['Metadata collected', 'Business assets, descriptions, owners, stewards, domains, glossary terms, relations']],
    containerLabel: 'Community', containerCols: ['Domains', 'Business assets', 'Glossary terms'],
    containers: [
      { name: 'Customer', counts: [6, 560, 80], records: 640, matches: 41 },
      { name: 'Finance', counts: [5, 450, 70], records: 520, matches: 22 },
      { name: 'Sales & Marketing', counts: [8, 712, 100], records: 812, matches: 29 },
      { name: 'Enterprise Glossary', counts: [7, 250, 162], records: 412, matches: 4 },
    ],
    history: [{ started: 'Yesterday 22:00', duration: '18 min', result: 'Succeeded', changes: '9 new · 21 changed', by: 'Schedule' }],
  },
  {
    id: 's3-raw', name: 'Amazon S3 – Raw Landing', type: 'Amazon S3', category: 'Object storage', status: 'Warning', records: 1947, lastScan: 'Today 04:10', note: '2 buckets denied access', owner: 'Alex Morgan',
    metrics: [
      { label: 'Discovered records', value: '1,947', hint: 'datasets inferred from files' },
      { label: 'Buckets', value: '6', hint: '2 denied access', warn: true },
      { label: 'Prefixes', value: '214', hint: 'grouped as datasets' },
      { label: 'Files', value: '1.2 M', hint: 'sampled for schema' },
      { label: 'Formats', value: '3', hint: 'Parquet, CSV, JSON' },
      { label: 'Possible matches', value: '7', hint: 'with Collibra', warn: true },
    ],
    details: [['Account', '4417-2291-0083 (eu-west-1)'], ['Auth', 'IAM role concord-scan-role'], ['Created', '28 Mar 2026 by Alex Morgan']],
    discovery: [['Schedule', 'Daily at 04:00 UTC'], ['Last scan', 'Today 04:00–04:10 · Partial'], ['Issue', 'Access denied on acme-finance-raw and acme-hr-raw'], ['Metadata collected', 'Paths, formats, inferred schema, object tags']],
    containerLabel: 'Bucket', containerCols: ['Prefixes', 'Files', 'Formats'],
    containers: [
      { name: 'acme-raw', counts: [120, 980000, 3], records: 1620, matches: 5 },
      { name: 'acme-landing', counts: [94, 220000, 2], records: 327, matches: 2 },
      { name: 'acme-finance-raw', counts: [0, 0, 0], records: 0, matches: 0, note: 'Access denied' },
      { name: 'acme-hr-raw', counts: [0, 0, 0], records: 0, matches: 0, note: 'Access denied' },
    ],
    history: [{ started: 'Today 04:00', duration: '10 min', result: 'Partial', changes: '2 buckets denied access', by: 'Schedule' }],
  },
  {
    id: 'unity', name: 'Unity Catalog – Analytics', type: 'Unity Catalog', category: 'Lakehouse catalog', status: 'Connected', records: 1532, lastScan: 'Today 05:45', owner: 'Alex Morgan',
    metrics: warehouseMetrics('1,532', '2', '22', '1,310', '222', '11', 'Catalogs'),
    details: [['Metastore', 'acme-eu-metastore'], ['Auth', 'Service principal sp-catalog'], ['Created', '14 Mar 2026 by Alex Morgan']],
    discovery: [['Schedule', 'Daily at 05:45 UTC'], ['Last scan', 'Today 05:45–05:52 · Succeeded'], ['Metadata collected', 'Tables, columns, tags, lineage']],
    containerLabel: 'Catalog', containerCols: ['Schemas', 'Tables', 'Views'],
    containers: [{ name: 'main', counts: [14, 960, 160], records: 1120, matches: 9 }, { name: 'analytics', counts: [8, 350, 62], records: 412, matches: 2 }],
    history: [{ started: 'Today 05:45', duration: '7 min', result: 'Succeeded', changes: '3 new · 2 changed', by: 'Schedule' }],
  },
  {
    id: 'purview', name: 'Microsoft Purview – Global', type: 'Purview', category: 'Governance & classification', status: 'Connected', records: 1129, lastScan: 'Yesterday 21:15', owner: 'Alex Morgan',
    metrics: [
      { label: 'Discovered records', value: '1,129', hint: 'scanned and classified' },
      { label: 'Collections', value: '2', hint: 'in scope' },
      { label: 'Scanned assets', value: '1,061', hint: 'tables and files' },
      { label: 'Classified assets', value: '684', hint: 'with sensitivity labels' },
      { label: 'Glossary terms', value: '68', hint: 'privacy terms' },
      { label: 'Possible matches', value: '102', hint: 'with technical sources', warn: true },
    ],
    details: [['Account', 'acme-purview'], ['Auth', 'Managed identity'], ['Created', '02 Apr 2026 by Alex Morgan']],
    discovery: [['Schedule', 'Nightly at 21:00 UTC'], ['Last scan', 'Yesterday 21:00–21:15 · Succeeded'], ['Metadata collected', 'Classifications, sensitivity labels, glossary terms, owners']],
    containerLabel: 'Collection', containerCols: ['Data sources', 'Scanned assets', 'Classified'],
    containers: [{ name: 'Snowflake Prod', counts: [1, 680, 452], records: 702, matches: 88 }, { name: 'Data Lake', counts: [3, 381, 232], records: 427, matches: 14 }],
    history: [{ started: 'Yesterday 21:00', duration: '15 min', result: 'Succeeded', changes: '12 newly classified', by: 'Schedule' }],
  },
  {
    id: 'sf-fin', name: 'Snowflake – Finance Sandbox', type: 'Snowflake', category: 'Cloud data warehouse', status: 'Failed', records: 286, lastScan: '11 Dec 2026', note: 'Authentication expired', owner: 'Alex Morgan',
    metrics: warehouseMetrics('286', '1', '4', '240', '46', '0'),
    details: [['Account', 'acme-finsbx.eu-west-1'], ['Auth', 'Key pair · expired 11 Dec 2026'], ['Created', '06 Jun 2026 by Alex Morgan']],
    discovery: [['Schedule', 'Weekly on Monday'], ['Last scan', '11 Dec 2026 · Failed'], ['Issue', 'Key pair for svc_catalog expired']],
    containerLabel: 'Database', containerCols: ['Schemas', 'Tables', 'Views'],
    containers: [{ name: 'FIN_SANDBOX', counts: [4, 240, 46], records: 286, matches: 0 }],
    history: [{ started: '14 Dec 2026 07:00', duration: '1 min', result: 'Failed', changes: 'Authentication expired', by: 'Schedule' }],
  },
  {
    id: 's3-archive', name: 'Amazon S3 – Archive', type: 'Amazon S3', category: 'Object storage', status: 'Paused', records: 0, lastScan: 'Not scanned', note: 'Paused by Alex Morgan', owner: 'Alex Morgan',
    metrics: [
      { label: 'Discovered records', value: '0', hint: 'not scanned yet' },
      { label: 'Buckets', value: '2', hint: 'in scope' },
      { label: 'Prefixes', value: '—', hint: 'not scanned' },
      { label: 'Files', value: '—', hint: 'not scanned' },
      { label: 'Formats', value: '—', hint: 'not scanned' },
      { label: 'Possible matches', value: '0', hint: '—' },
    ],
    details: [['Account', '4417-2291-0083 (eu-west-1)'], ['Auth', 'IAM role concord-scan-role'], ['Created', '01 Dec 2026 by Alex Morgan']],
    discovery: [['Schedule', 'Paused'], ['Last scan', 'Never']],
    containerLabel: 'Bucket', containerCols: ['Prefixes', 'Files', 'Formats'],
    containers: [],
    history: [],
  },
];

/* ---------------------------------------------------- CUSTOMER_TBL details */

const CUSTOMER_COLUMNS = cols([
  ['CUSTOMER_ID', 'NUMBER(38,0)', 'PK · NOT NULL', 'Surrogate key for the account'],
  ['CUSTOMER_NAME', 'VARCHAR(255)', 'NOT NULL', 'Legal or display name'],
  ['EMAIL', 'VARCHAR(320)', 'UNIQUE', 'Primary contact email', true],
  ['PHONE', 'VARCHAR(32)', '—', 'Primary phone', true],
  ['COUNTRY_CODE', 'CHAR(2)', 'FK → REF.COUNTRY', 'ISO 3166-1 alpha-2'],
  ['SEGMENT', 'VARCHAR(50)', '—', 'Enterprise, Mid-market, SMB, Consumer'],
  ['STATUS', 'VARCHAR(20)', 'NOT NULL', 'ACTIVE, DORMANT, CLOSED'],
  ['CREATED_AT', 'TIMESTAMP_NTZ', 'NOT NULL', 'Account creation time (UTC)'],
  ['UPDATED_AT', 'TIMESTAMP_NTZ', '—', 'Last change in source CRM'],
]);

const CUSTOMER_TECH = tech({
  database: 'SALES_DB', schema: 'CRM', location: 'acme-prod.eu-west-1.snowflakecomputing.com / SALES_DB.CRM.CUSTOMER_TBL',
  rows: 2481903, size: '1.8 GB', lastAltered: 'Today 05:52 UTC',
  comment: 'Customer dimension loaded nightly from CRM_ACCOUNTS_STG by the dbt model crm.customer (SCD type 1).',
  columns: CUSTOMER_COLUMNS, totalColumns: 24,
});

const CUSTOMER_LINEAGE = {
  source: 'Snowflake access history and Unity Catalog',
  upstream: [
    { name: 's3://acme-raw/crm/customers/', system: 'Amazon S3' as const, type: 'Parquet', mono: true },
    { name: 'CRM_ACCOUNTS_STG', system: 'Snowflake' as const, type: 'Table', mono: true },
  ],
  downstream: [
    { name: 'CUSTOMER_360_VW', system: 'Snowflake' as const, type: 'View', mono: true },
    { name: 'main.crm.customer_features', system: 'Unity Catalog' as const, type: 'Table', mono: true },
    { name: 'Churn Risk Overview', system: 'Databricks' as const, type: 'Dashboard' },
  ],
};

const CUSTOMER_DQ = dq(94, 85, [
  ['CUSTOMER_ID is unique', 'Uniqueness', '100%', '100%', 'Pass'],
  ['EMAIL matches email format', 'Validity', '≥ 98%', '99.2%', 'Pass'],
  ['COUNTRY_CODE exists in REF.COUNTRY', 'Validity', '≥ 99%', '97.8%', 'Fail'],
  ['Table loaded by 07:00 UTC', 'Timeliness', 'Daily', '06:14', 'Pass'],
  ['CUSTOMER_NAME is not null', 'Completeness', '≥ 99.5%', '99.9%', 'Pass'],
], '▲ 2 vs last week');

/* ----------------------------------------------------------------- records */

const simpleTech = (location: string, rows: number | null, total: number, columns: Column[] = []): Technical =>
  tech({ location, rows, totalColumns: total, columns });

export const RECORDS: SourceRecord[] = [
  {
    id: 'rec-sf-customer', assetId: 'a-customer', connectorId: 'sf-prod', system: 'Snowflake', name: 'CUSTOMER_TBL', physicalType: 'Table',
    rows: 2481903, columns: 24, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical', technical: CUSTOMER_TECH, lineage: CUSTOMER_LINEAGE, dq: CUSTOMER_DQ,
  },
  {
    id: 'rec-cb-customer', assetId: 'a-customer', connectorId: 'collibra', system: 'Collibra', name: 'Customer Master', businessName: 'Customer Master', physicalType: 'Business asset',
    rows: null, columns: null, owner: 'Priya Raman', updated: 'Yesterday 22:00', role: 'Business',
    business: { name: 'Customer Master', type: 'Master data', description: 'The authoritative record of every current and former Acme customer account, one row per account.', domain: 'Customer', subdomain: 'Customer Profile', owner: 'Priya Raman', steward: 'Daniel Okafor', classifications: ['Confidential'], slaFreshness: 'Daily by 07:00 UTC' },
    termIds: ['t-customer', 't-customer-id', 't-active-customer'],
  },
  {
    id: 'rec-pv-customer', assetId: 'a-customer', connectorId: 'purview', system: 'Purview', name: 'CUSTOMER_TBL', businessName: 'Customer Table', physicalType: 'Table',
    rows: null, columns: 24, owner: 'Priya Raman', updated: 'Yesterday 21:15', role: 'Classification',
    technical: { ...CUSTOMER_TECH, rows: null, size: undefined, lastAltered: undefined, comment: undefined },
    business: { name: 'Customer Table', domain: 'Sales & Marketing', owner: 'Priya Raman', classifications: ['Highly Confidential', 'PII'] },
    termIds: ['t-pii'],
  },
  {
    id: 'rec-db-bkp', assetId: 'a-bkp', connectorId: 'dbx-lake', system: 'Databricks', name: 'crm.customer_tbl_bkp', physicalType: 'Delta table',
    rows: 2310442, columns: 22, owner: 'analytics-eng', updated: '02 Dec 2026', role: 'Technical',
    technical: simpleTech('hive_metastore.crm.customer_tbl_bkp', 2310442, 22, CUSTOMER_COLUMNS.slice(0, 7)),
  },
  {
    id: 'rec-sf-orders', assetId: 'a-orders', connectorId: 'sf-prod', system: 'Snowflake', name: 'ORDERS_FACT', physicalType: 'Table',
    rows: 18204551, columns: 31, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('SALES_DB.SALES.ORDERS_FACT', 18204551, 31, cols([['ORDER_LINE_ID', 'NUMBER(38,0)', 'PK', 'Order line key'], ['ORDER_ID', 'NUMBER(38,0)', 'NOT NULL', 'Order key'], ['CUSTOMER_ID', 'NUMBER(38,0)', 'FK → CRM.CUSTOMER_TBL', 'Ordering customer'], ['NET_AMOUNT', 'NUMBER(18,2)', '—', 'Line amount after discounts']])),
  },
  {
    id: 'rec-cb-orders', assetId: 'a-orders', connectorId: 'collibra', system: 'Collibra', name: 'Sales Orders', businessName: 'Sales Orders', physicalType: 'Business asset',
    rows: null, columns: null, owner: 'Lena Fischer', updated: 'Yesterday 22:00', role: 'Business',
    business: { name: 'Sales Orders', type: 'Transactional', description: 'Confirmed customer orders and their order lines.', domain: 'Sales', owner: 'Lena Fischer', steward: 'Daniel Okafor' },
    termIds: ['t-sales-order', 't-customer-id'],
  },
  {
    id: 'rec-s3-orders', assetId: 'a-orders-raw', connectorId: 's3-raw', system: 'Amazon S3', name: 'orders/2026/12/*.parquet', physicalType: 'Parquet',
    rows: 1204377, columns: 18, owner: 'ingest-svc', updated: 'Today 04:10', role: 'Technical',
    technical: simpleTech('s3://acme-raw/orders/2026/12/', 1204377, 18),
  },
  {
    id: 'rec-sf-c360', assetId: 'a-c360', connectorId: 'sf-prod', system: 'Snowflake', name: 'CUSTOMER_360_VW', businessName: 'Customer 360', physicalType: 'View',
    rows: 2481903, columns: 42, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('SALES_DB.CRM.CUSTOMER_360_VW', 2481903, 42, CUSTOMER_COLUMNS.slice(0, 5)),
  },
  {
    id: 'rec-uc-features', assetId: 'a-features', connectorId: 'unity', system: 'Unity Catalog', name: 'main.crm.customer_features', physicalType: 'Table',
    rows: 2481903, columns: 56, owner: 'ML Platform', updated: 'Today 05:45', role: 'Technical',
    technical: simpleTech('main.crm.customer_features', 2481903, 56, cols([['customer_id', 'BIGINT', 'NOT NULL', 'Customer key'], ['tenure_days', 'INT', '—', 'Days since first order'], ['orders_90d', 'INT', '—', 'Orders in last 90 days']])),
  },
  {
    id: 'rec-db-features', assetId: 'a-features', connectorId: 'dbx-lake', system: 'Databricks', name: 'crm.customer_features', physicalType: 'Delta table',
    rows: 2481903, columns: 56, owner: 'ml-eng', updated: 'Today 05:30', role: 'Technical',
    technical: simpleTech('hive_metastore.crm.customer_features', 2481903, 56),
  },
  {
    id: 'rec-db-churn', assetId: 'a-churn', connectorId: 'dbx-lake', system: 'Databricks', name: 'Churn Risk Overview', businessName: 'Churn Risk Overview', physicalType: 'Dashboard',
    rows: null, columns: null, owner: 'Customer Analytics', updated: '12 Dec 2026', role: 'Technical',
    lineage: { source: 'Databricks query history', upstream: [{ name: 'main.analytics.churn_scores', system: 'Unity Catalog', type: 'Table', mono: true }, { name: 'CUSTOMER_TBL', system: 'Snowflake', type: 'Table', mono: true }], downstream: [] },
  },
  {
    id: 'rec-s3-vendor', assetId: 'a-vendor', connectorId: 's3-raw', system: 'Amazon S3', name: 'vendor_master.csv', physicalType: 'CSV',
    rows: 12882, columns: 14, owner: 'Procurement Ops', updated: '09 Dec 2026', role: 'Technical',
    technical: simpleTech('s3://acme-raw/procurement/vendor_master.csv', 12882, 14),
  },
  {
    id: 'rec-cb-vendor', assetId: 'a-vendor', connectorId: 'collibra', system: 'Collibra', name: 'Vendor Master', businessName: 'Vendor Master', physicalType: 'Business asset',
    rows: null, columns: null, owner: 'Procurement Ops', updated: 'Yesterday 22:00', role: 'Business',
    business: { name: 'Vendor Master', domain: 'Procurement', owner: 'Procurement Ops', classifications: ['Confidential'] },
    termIds: ['t-vendor'],
  },
  {
    id: 'rec-sf-product', assetId: 'a-product', connectorId: 'sf-prod', system: 'Snowflake', name: 'PRODUCT_DIM', physicalType: 'Table',
    rows: 48210, columns: 19, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('SALES_DB.PRODUCT.PRODUCT_DIM', 48210, 19),
  },
  {
    id: 'rec-sf-gl', assetId: 'a-gl', connectorId: 'sf-prod', system: 'Snowflake', name: 'FIN_GL_BALANCE', businessName: 'General Ledger Balance', physicalType: 'Table',
    rows: 3104220, columns: 16, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('FIN_DB.GL.FIN_GL_BALANCE', 3104220, 16),
  },
  {
    id: 'rec-cb-gl', assetId: 'a-gl', connectorId: 'collibra', system: 'Collibra', name: 'General Ledger Balance', businessName: 'General Ledger Balance', physicalType: 'Business asset',
    rows: null, columns: null, owner: 'Ravi Menon', updated: 'Today 06:10', role: 'Business',
    business: { name: 'General Ledger Balance', domain: 'Finance', owner: 'Ravi Menon' },
  },
  {
    id: 'rec-sf-leads', assetId: 'a-leads', connectorId: 'sf-prod', system: 'Snowflake', name: 'MARKETING_LEADS', businessName: 'Marketing Leads', physicalType: 'Table',
    rows: 640112, columns: 21, owner: 'Data Platform Team', updated: 'Yesterday', role: 'Technical',
    technical: simpleTech('MARKETING_DB.LEADS.MARKETING_LEADS', 640112, 21),
  },
  {
    id: 'rec-s3-stores', assetId: 'a-stores', connectorId: 's3-raw', system: 'Amazon S3', name: 'stores.csv', businessName: 'Store Locations', physicalType: 'CSV',
    rows: 1284, columns: 12, owner: 'Retail Ops', updated: '10 Dec 2026', role: 'Technical',
    technical: simpleTech('s3://acme-raw/retail/stores.csv', 1284, 12),
  },
  {
    id: 'rec-cb-stores', assetId: 'a-stores', connectorId: 'collibra', system: 'Collibra', name: 'Store Locations', businessName: 'Store Locations', physicalType: 'Business asset',
    rows: null, columns: null, owner: 'Retail Ops', updated: 'Yesterday 22:00', role: 'Business',
    business: { name: 'Store Locations', domain: 'Retail', owner: 'Retail Ops', description: 'Physical store addresses, formats and opening hours.' },
  },
  {
    id: 'rec-sf-campaign', assetId: 'a-campaign', connectorId: 'sf-prod', system: 'Snowflake', name: 'CAMPAIGN_PERFORMANCE', businessName: 'Campaign Performance', physicalType: 'Table',
    rows: 92318, columns: 18, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('MARKETING_DB.CAMPAIGNS.CAMPAIGN_PERFORMANCE', 92318, 18),
  },
  {
    id: 'rec-sf-fx', assetId: 'a-fx', connectorId: 'sf-prod', system: 'Snowflake', name: 'FX_RATES', businessName: 'Currency Rates', physicalType: 'Table',
    rows: 182400, columns: 6, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('REF_DB.FX.FX_RATES', 182400, 6),
  },
  {
    id: 'rec-sf-employee', assetId: 'a-employee', connectorId: 'sf-prod', system: 'Snowflake', name: 'EMPLOYEE_DIM', businessName: 'Employee', physicalType: 'Table',
    rows: 18450, columns: 27, owner: 'Data Platform Team', updated: 'Today 06:00', role: 'Technical',
    technical: simpleTech('HR_DB.CORE.EMPLOYEE_DIM', 18450, 27),
  },
  {
    id: 'rec-db-orders-daily', assetId: 'a-orders-daily', connectorId: 'dbx-lake', system: 'Databricks', name: 'sales.orders_daily', businessName: 'Sales Orders Daily', physicalType: 'Delta table',
    rows: 9812, columns: 14, owner: 'analytics-eng', updated: 'Today 05:30', role: 'Technical',
    technical: simpleTech('hive_metastore.sales.orders_daily', 9812, 14),
  },
  {
    id: 'rec-uc-churn-scores', assetId: 'a-churn-scores', connectorId: 'unity', system: 'Unity Catalog', name: 'main.analytics.churn_scores', businessName: 'Churn Risk Scores', physicalType: 'Table',
    rows: 2481903, columns: 9, owner: 'ML Platform', updated: 'Today 05:45', role: 'Technical',
    technical: simpleTech('main.analytics.churn_scores', 2481903, 9),
  },
];

/* ------------------------------------------------------------------ assets */

const baseAsset = (a: Partial<Asset> & Pick<Asset, 'id' | 'technicalName' | 'fqn' | 'techRecordId' | 'system' | 'connectorId' | 'physicalType' | 'status'>): Asset => ({
  rows: null, columns: null, techOwner: 'Data Platform Team', updated: 'Today 06:00', assignee: null,
  candidates: [], linkedRecordIds: [a.techRecordId], excludedRecordIds: [], conflictFields: 0,
  business: null, provenance: {}, sourceValues: {}, suggestedTermIds: [], version: 0, history: [],
  ...a,
});

const approvedBusiness = (b: Partial<Business>, src = 'Collibra', kind: ProvKind = 'source') => {
  const business = biz(b);
  return { business, provenance: prov(src, ALL_FILLED(business), kind) };
};

const glBiz = approvedBusiness({
  name: 'General Ledger Balance', type: 'Transactional', description: 'Daily closing balance per GL account, entity and currency.', domain: 'Finance', subdomain: 'General Ledger',
  classifications: ['Confidential', 'Financial'], owner: 'Sam Patel', steward: 'Daniel Okafor', contractName: 'gl-balance', contractVersion: '3.1', contractPolicy: POLICIES[0],
  slaFreshness: 'Daily by 05:00 UTC', slaAvailability: '99.9% monthly', slaResponse: '2 business hours',
});

const c360Biz = approvedBusiness({
  name: 'Customer 360', type: 'Analytical', description: 'One row per customer combining profile, orders and support history for analytics and service teams.', domain: 'Customer', subdomain: 'Customer Analytics',
  classifications: ['Highly Confidential', 'PII'], owner: 'Priya Raman', steward: 'Daniel Okafor', contractName: 'customer-360', contractVersion: '2.0', contractPolicy: POLICIES[0],
  slaFreshness: 'Daily by 08:00 UTC', slaAvailability: '99.5% monthly', slaResponse: '4 business hours',
});
c360Biz.provenance.description = { source: 'Aisha Khan', kind: 'edited' };
c360Biz.provenance.subdomain = { source: 'Aisha Khan', kind: 'edited' };
c360Biz.provenance.slaFreshness = { source: 'Aisha Khan', kind: 'edited' };

const leadsBiz = approvedBusiness({
  name: 'Marketing Leads', type: 'Transactional', description: 'Inbound and purchased leads with campaign attribution and consent status.', domain: 'Marketing', subdomain: 'Leads',
  classifications: ['Highly Confidential', 'PII'], owner: 'Lena Fischer', steward: 'Daniel Okafor', contractName: 'marketing-leads', contractVersion: '1.0', contractPolicy: POLICIES[1],
  slaFreshness: 'Hourly', slaAvailability: '99% monthly', slaResponse: '1 business day',
});

export const ASSETS: Asset[] = [
  baseAsset({
    id: 'a-customer', technicalName: 'CUSTOMER_TBL', fqn: 'SALES_DB.CRM.CUSTOMER_TBL', techRecordId: 'rec-sf-customer', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 2481903, columns: 24, status: 'Unresolved', assignee: 'Daniel Okafor', conflictFields: 3,
    technical: CUSTOMER_TECH, lineage: CUSTOMER_LINEAGE, dq: CUSTOMER_DQ,
    candidates: [
      { recordId: 'rec-cb-customer', score: 96, reasons: ['References SALES_DB.CRM.CUSTOMER_TBL as its physical asset', 'Alias “CUSTOMER_TBL” on the asset'] },
      { recordId: 'rec-pv-customer', score: 99, reasons: ['Same fully-qualified name', 'Identical column list (24 of 24)'] },
      { recordId: 'rec-db-bkp', score: 58, reasons: ['Similar name only', 'Schema differs: 22 vs 24 columns', 'Row count differs by 7%'], distinct: 'Likely a distinct physical asset, so it starts excluded' },
    ],
    resolution: [
      { key: 'rows', label: 'Row count', locked: true, values: { 'rec-sf-customer': '2,481,903', 'rec-db-bkp': '2,310,442' } },
      { key: 'schema', label: 'Schema', locked: true, values: { 'rec-sf-customer': '24 columns', 'rec-pv-customer': '24 columns', 'rec-db-bkp': '22 columns' } },
      { key: 'name', label: 'Business name', values: { 'rec-cb-customer': 'Customer Master', 'rec-pv-customer': 'Customer Table' } },
      { key: 'type', label: 'Business type', values: { 'rec-cb-customer': 'Master data' } },
      { key: 'description', label: 'Description', merge: 'Business text from Collibra; the Snowflake comment is kept as the technical description', values: { 'rec-sf-customer': 'Customer dimension loaded nightly from CRM_ACCOUNTS_STG', 'rec-cb-customer': 'The authoritative record of every current and former Acme customer account, one row per account.' } },
      { key: 'domain', label: 'Business domain', values: { 'rec-cb-customer': 'Customer', 'rec-pv-customer': 'Sales & Marketing' } },
      { key: 'classifications', label: 'Classification', values: { 'rec-cb-customer': 'Confidential', 'rec-pv-customer': 'Highly Confidential · PII' } },
      { key: 'owner', label: 'Data owner', values: { 'rec-cb-customer': 'Priya Raman', 'rec-pv-customer': 'Priya Raman' } },
      { key: 'techOwner', label: 'Technical owner', locked: true, values: { 'rec-sf-customer': 'Data Platform Team', 'rec-db-bkp': 'analytics-eng' } },
      { key: 'steward', label: 'Business steward', values: { 'rec-cb-customer': 'Daniel Okafor' } },
      { key: 'terms', label: 'Glossary terms', merge: 'Customer, Customer ID, Active Customer, PII', values: { 'rec-cb-customer': 'Customer, Customer ID, Active Customer', 'rec-pv-customer': 'PII' } },
      { key: 'slaFreshness', label: 'Freshness SLA', values: { 'rec-cb-customer': 'Daily by 07:00 UTC' } },
    ],
    history: [
      { at: 'Yesterday 22:00', by: 'Schedule', text: 'Collibra business asset synced' },
      { at: 'Today 06:00', by: 'Schedule', text: 'Scanned in Snowflake – Prod EDW · 2 possible matches found' },
    ],
  }),
  baseAsset({
    id: 'a-orders', technicalName: 'ORDERS_FACT', fqn: 'SALES_DB.SALES.ORDERS_FACT', techRecordId: 'rec-sf-orders', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 18204551, columns: 31, status: 'Unresolved', conflictFields: 1,
    technical: RECORDS.find((r) => r.id === 'rec-sf-orders')!.technical,
    candidates: [{ recordId: 'rec-cb-orders', score: 91, reasons: ['References SALES_DB.SALES.ORDERS_FACT', 'Alias “ORDERS_FACT” on the asset'] }],
    resolution: [
      { key: 'rows', label: 'Row count', locked: true, values: { 'rec-sf-orders': '18,204,551' } },
      { key: 'schema', label: 'Schema', locked: true, values: { 'rec-sf-orders': '31 columns' } },
      { key: 'name', label: 'Business name', values: { 'rec-cb-orders': 'Sales Orders' } },
      { key: 'type', label: 'Business type', values: { 'rec-cb-orders': 'Transactional' } },
      { key: 'description', label: 'Description', merge: 'Business text from Collibra; the Snowflake comment is kept as the technical description', values: { 'rec-sf-orders': 'Order line fact, one row per order line', 'rec-cb-orders': 'Confirmed customer orders and their order lines.' } },
      { key: 'domain', label: 'Business domain', values: { 'rec-cb-orders': 'Sales' } },
      { key: 'owner', label: 'Data owner', values: { 'rec-sf-orders': 'Sales Ops (object tag)', 'rec-cb-orders': 'Lena Fischer' } },
      { key: 'steward', label: 'Business steward', values: { 'rec-cb-orders': 'Daniel Okafor' } },
      { key: 'terms', label: 'Glossary terms', merge: 'Sales Order, Customer ID', values: { 'rec-cb-orders': 'Sales Order, Customer ID' } },
    ],
    history: [{ at: 'Today 06:00', by: 'Schedule', text: 'Scanned · 1 possible match found' }],
  }),
  baseAsset({
    id: 'a-features', technicalName: 'main.crm.customer_features', fqn: 'main.crm.customer_features', techRecordId: 'rec-uc-features', system: 'Unity Catalog', connectorId: 'unity',
    physicalType: 'Table', rows: 2481903, columns: 56, techOwner: 'ML Platform', updated: 'Today 05:45', status: 'Unresolved', conflictFields: 2,
    technical: RECORDS.find((r) => r.id === 'rec-uc-features')!.technical,
    candidates: [{ recordId: 'rec-db-features', score: 97, reasons: ['Same table registered in the Hive metastore and Unity Catalog', 'Identical schema (56 columns)'] }],
    resolution: [
      { key: 'rows', label: 'Row count', locked: true, values: { 'rec-uc-features': '2,481,903', 'rec-db-features': '2,481,903' } },
      { key: 'schema', label: 'Schema', locked: true, values: { 'rec-uc-features': '56 columns', 'rec-db-features': '56 columns' } },
      { key: 'description', label: 'Description', values: { 'rec-uc-features': 'ML features per customer, refreshed daily', 'rec-db-features': 'Customer feature table (legacy metastore)' } },
      { key: 'owner', label: 'Data owner', values: { 'rec-uc-features': 'Aisha Khan', 'rec-db-features': 'ML Platform' } },
      { key: 'techOwner', label: 'Technical owner', locked: true, values: { 'rec-uc-features': 'ML Platform', 'rec-db-features': 'ml-eng' } },
    ],
    history: [{ at: 'Today 05:45', by: 'Schedule', text: 'Scanned · same table found in Databricks' }],
  }),
  baseAsset({
    id: 'a-vendor', technicalName: 'vendor_master.csv', fqn: 's3://acme-raw/procurement/vendor_master.csv', techRecordId: 'rec-s3-vendor', system: 'Amazon S3', connectorId: 's3-raw',
    physicalType: 'CSV', rows: 12882, columns: 14, techOwner: 'Procurement Ops', updated: '09 Dec 2026', status: 'Unresolved', assignee: 'Daniel Okafor', conflictFields: 1,
    technical: RECORDS.find((r) => r.id === 'rec-s3-vendor')!.technical,
    candidates: [{ recordId: 'rec-cb-vendor', score: 88, reasons: ['Path referenced on the Collibra asset'] }],
    resolution: [
      { key: 'rows', label: 'Row count', locked: true, values: { 'rec-s3-vendor': '12,882' } },
      { key: 'schema', label: 'Schema', locked: true, values: { 'rec-s3-vendor': '14 columns (inferred)' } },
      { key: 'name', label: 'Business name', values: { 'rec-cb-vendor': 'Vendor Master' } },
      { key: 'domain', label: 'Business domain', values: { 'rec-cb-vendor': 'Procurement' } },
      { key: 'classifications', label: 'Classification', values: { 'rec-s3-vendor': 'Internal (object tag)', 'rec-cb-vendor': 'Confidential' } },
      { key: 'owner', label: 'Data owner', values: { 'rec-cb-vendor': 'Procurement Ops' } },
      { key: 'terms', label: 'Glossary terms', merge: 'Vendor', values: { 'rec-cb-vendor': 'Vendor' } },
    ],
  }),
  baseAsset({
    id: 'a-stores', technicalName: 'stores.csv', fqn: 's3://acme-raw/retail/stores.csv', techRecordId: 'rec-s3-stores', system: 'Amazon S3', connectorId: 's3-raw',
    physicalType: 'CSV', rows: 1284, columns: 12, techOwner: 'Retail Ops', updated: '10 Dec 2026', status: 'Resolved', assignee: 'Daniel Okafor',
    linkedRecordIds: ['rec-s3-stores', 'rec-cb-stores'],
    technical: RECORDS.find((r) => r.id === 'rec-s3-stores')!.technical,
    business: biz({ name: 'Store Locations', domain: 'Retail', subdomain: 'Stores', owner: 'Retail Ops', description: 'Physical store addresses, formats and opening hours.' }),
    provenance: prov('Collibra', ['name', 'domain', 'owner', 'description']),
    sourceValues: { name: 'Collibra: Store Locations', domain: 'Collibra: Retail', owner: 'Collibra: Retail Ops' },
    history: [{ at: '10 Dec 2026', by: 'Daniel Okafor', text: 'Resolved · 2 records linked' }],
  }),
  baseAsset({
    id: 'a-product', technicalName: 'PRODUCT_DIM', fqn: 'SALES_DB.PRODUCT.PRODUCT_DIM', techRecordId: 'rec-sf-product', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 48210, columns: 19, updated: 'Today 09:15', status: 'Draft', assignee: 'Daniel Okafor',
    technical: RECORDS.find((r) => r.id === 'rec-sf-product')!.technical,
    business: biz({ name: 'Product', type: 'Master data', description: 'One row per sellable product and variant.', domain: 'Sales', subdomain: 'Pricing', owner: 'Lena Fischer', steward: 'Daniel Okafor' }),
    provenance: prov('Manual', ['name', 'type', 'description', 'domain', 'subdomain', 'owner', 'steward'], 'manual'),
    history: [{ at: 'Today 09:15', by: 'Daniel Okafor', text: 'Draft saved' }],
  }),
  baseAsset({
    id: 'a-orders-raw', technicalName: 'orders/2026/12/*.parquet', fqn: 's3://acme-raw/orders/2026/12/', techRecordId: 'rec-s3-orders', system: 'Amazon S3', connectorId: 's3-raw',
    physicalType: 'Parquet', rows: 1204377, columns: 18, techOwner: 'ingest-svc', updated: 'Today 04:10', status: 'Discovered',
    technical: RECORDS.find((r) => r.id === 'rec-s3-orders')!.technical,
  }),
  baseAsset({
    id: 'a-c360', technicalName: 'CUSTOMER_360_VW', fqn: 'SALES_DB.CRM.CUSTOMER_360_VW', techRecordId: 'rec-sf-c360', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'View', rows: 2481903, columns: 42, updated: 'Today 08:40', status: 'Pending approval', version: 4,
    technical: RECORDS.find((r) => r.id === 'rec-sf-c360')!.technical,
    lineage: { source: 'Snowflake access history', upstream: [{ name: 'CUSTOMER_TBL', system: 'Snowflake', type: 'Table', mono: true }, { name: 'ORDERS_FACT', system: 'Snowflake', type: 'Table', mono: true }], downstream: [{ name: 'Churn Risk Overview', system: 'Databricks', type: 'Dashboard' }] },
    dq: dq(89, 85, [['CUSTOMER_ID is unique', 'Uniqueness', '100%', '100%', 'Pass'], ['View refreshed by 08:00 UTC', 'Timeliness', 'Daily', '08:12', 'Fail']]),
    ...c360Biz,
    sourceValues: { description: 'One row per customer combining profile and orders.', subdomain: 'Customer Profile', slaFreshness: 'Daily by 07:30 UTC' },
    submission: { by: 'Aisha Khan', at: 'Today 08:40', note: 'Added support history to the description and moved it to Customer Analytics. Freshness relaxed to 08:00 to match the upstream load.', approver: 'Daniel Okafor' },
    history: [{ at: '02 Dec 2026', by: 'Maria Chen', text: 'Approved v4' }, { at: 'Today 08:40', by: 'Aisha Khan', text: 'Submitted update for approval (v5)' }],
  }),
  baseAsset({
    id: 'a-campaign', technicalName: 'CAMPAIGN_PERFORMANCE', fqn: 'MARKETING_DB.CAMPAIGNS.CAMPAIGN_PERFORMANCE', techRecordId: 'rec-sf-campaign', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 92318, columns: 18, updated: 'Today 07:55', status: 'Pending approval', assignee: 'Aisha Khan',
    technical: RECORDS.find((r) => r.id === 'rec-sf-campaign')!.technical,
    ...approvedBusiness({
      name: 'Campaign Performance', type: 'Analytical', description: 'Spend, impressions, clicks and attributed revenue per campaign and day.', domain: 'Marketing', subdomain: 'Campaigns',
      classifications: ['Internal'], owner: 'Lena Fischer', steward: 'Aisha Khan', slaFreshness: 'Daily by 09:00 UTC', slaAvailability: '99% monthly', slaResponse: '1 business day',
    }, 'Aisha Khan', 'manual'),
    submission: { by: 'Aisha Khan', at: 'Today 07:55', note: 'First version. No Collibra asset exists yet, so all business fields were entered manually.', approver: 'Maria Chen' },
    history: [{ at: 'Today 07:55', by: 'Aisha Khan', text: 'Submitted for approval (v1)' }],
  }),
  baseAsset({
    id: 'a-leads', technicalName: 'MARKETING_LEADS', fqn: 'MARKETING_DB.LEADS.MARKETING_LEADS', techRecordId: 'rec-sf-leads', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 640112, columns: 21, updated: 'Yesterday', status: 'Changes requested', assignee: 'Daniel Okafor',
    technical: RECORDS.find((r) => r.id === 'rec-sf-leads')!.technical,
    ...leadsBiz,
    submission: { by: 'Daniel Okafor', at: '13 Dec 2026 11:05', note: 'New record from the Collibra asset.', approver: 'Maria Chen' },
    review: { by: 'Maria Chen', at: 'Yesterday 16:20', comment: 'Classification should stay Highly Confidential, but please add the masking rule for EMAIL and PHONE to the data contract before I approve.', flags: ['Data contract'] },
    history: [{ at: '13 Dec 2026 11:05', by: 'Daniel Okafor', text: 'Submitted for approval' }, { at: 'Yesterday 16:20', by: 'Maria Chen', text: 'Requested changes' }],
  }),
  baseAsset({
    id: 'a-gl', technicalName: 'FIN_GL_BALANCE', fqn: 'FIN_DB.GL.FIN_GL_BALANCE', techRecordId: 'rec-sf-gl', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 3104220, columns: 16, updated: '08 Dec 2026', status: 'Approved', version: 3, assignee: 'Daniel Okafor',
    linkedRecordIds: ['rec-sf-gl', 'rec-cb-gl'],
    technical: RECORDS.find((r) => r.id === 'rec-sf-gl')!.technical,
    dq: dq(98, 95, [['Debits equal credits per entity', 'Validity', '100%', '100%', 'Pass'], ['Loaded by 05:00 UTC', 'Timeliness', 'Daily', '04:41', 'Pass']]),
    ...glBiz,
    approvedBy: { by: 'Maria Chen', at: '08 Dec 2026', comment: '' },
    newConflict: { field: 'owner', source: 'Collibra', value: 'Ravi Menon', detected: 'Today 06:10' },
    history: [{ at: '08 Dec 2026', by: 'Maria Chen', text: 'Approved v3' }, { at: 'Today 06:10', by: 'Schedule', text: 'New conflict: Collibra lists a different data owner' }],
  }),
  baseAsset({
    id: 'a-fx', technicalName: 'FX_RATES', fqn: 'REF_DB.FX.FX_RATES', techRecordId: 'rec-sf-fx', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 182400, columns: 6, updated: '13 Dec 2026', status: 'Approved', version: 6,
    technical: simpleTech('REF_DB.FX.FX_RATES', 182400, 6),
    dq: dq(99, 95, [['Rate is positive', 'Validity', '100%', '100%', 'Pass']]),
    ...approvedBusiness({ name: 'Currency Rates', type: 'Reference data', description: 'Daily closing FX rates per currency pair from the treasury feed.', domain: 'Finance', subdomain: 'Treasury', classifications: ['Internal'], owner: 'Sam Patel', steward: 'Daniel Okafor', contractName: 'fx-rates', contractVersion: '6.0', contractPolicy: POLICIES[1], slaFreshness: 'Daily by 18:00 UTC', slaAvailability: '99.9% monthly', slaResponse: '2 business hours' }),
    approvedBy: { by: 'Maria Chen', at: '13 Dec 2026', comment: '' },
    history: [{ at: '13 Dec 2026', by: 'Maria Chen', text: 'Approved v6' }],
  }),
  baseAsset({
    id: 'a-orders-daily', technicalName: 'sales.orders_daily', fqn: 'hive_metastore.sales.orders_daily', techRecordId: 'rec-db-orders-daily', system: 'Databricks', connectorId: 'dbx-lake',
    physicalType: 'Delta table', rows: 9812, columns: 14, techOwner: 'analytics-eng', updated: '05 Dec 2026', status: 'Approved', version: 1,
    technical: simpleTech('hive_metastore.sales.orders_daily', 9812, 14),
    dq: dq(92, 85, [['One row per day and region', 'Uniqueness', '100%', '100%', 'Pass']]),
    ...approvedBusiness({ name: 'Sales Orders Daily', type: 'Analytical', description: 'Orders and net revenue per day and region.', domain: 'Sales', subdomain: 'Orders', classifications: ['Confidential'], owner: 'Lena Fischer', steward: 'Daniel Okafor', slaFreshness: 'Daily by 07:00 UTC' }),
    approvedBy: { by: 'Maria Chen', at: '05 Dec 2026', comment: '' },
    history: [{ at: '05 Dec 2026', by: 'Maria Chen', text: 'Approved v1' }],
  }),
  baseAsset({
    id: 'a-churn-scores', technicalName: 'main.analytics.churn_scores', fqn: 'main.analytics.churn_scores', techRecordId: 'rec-uc-churn-scores', system: 'Unity Catalog', connectorId: 'unity',
    physicalType: 'Table', rows: 2481903, columns: 9, techOwner: 'ML Platform', updated: '01 Dec 2026', status: 'Approved', version: 2,
    technical: simpleTech('main.analytics.churn_scores', 2481903, 9),
    dq: dq(81, 85, [['Score between 0 and 1', 'Validity', '100%', '100%', 'Pass'], ['Scored within 24 h', 'Timeliness', 'Daily', '31 h', 'Fail']], '▼ 4 vs last week'),
    ...approvedBusiness({ name: 'Churn Risk Scores', type: 'Analytical', description: 'Daily churn probability per customer from the churn model.', domain: 'Customer Analytics', subdomain: 'Churn', classifications: ['Confidential'], owner: 'Aisha Khan', steward: 'Daniel Okafor', slaFreshness: 'Daily by 09:00 UTC' }),
    approvedBy: { by: 'Maria Chen', at: '01 Dec 2026', comment: '' },
    history: [{ at: '01 Dec 2026', by: 'Maria Chen', text: 'Approved v2' }],
  }),
  baseAsset({
    id: 'a-employee', technicalName: 'EMPLOYEE_DIM', fqn: 'HR_DB.CORE.EMPLOYEE_DIM', techRecordId: 'rec-sf-employee', system: 'Snowflake', connectorId: 'sf-prod',
    physicalType: 'Table', rows: 18450, columns: 27, updated: '28 Nov 2026', status: 'Approved', version: 2,
    technical: simpleTech('HR_DB.CORE.EMPLOYEE_DIM', 18450, 27),
    dq: dq(91, 90, [['EMPLOYEE_ID is unique', 'Uniqueness', '100%', '100%', 'Pass']]),
    ...approvedBusiness({ name: 'Employee', type: 'Master data', description: 'Current and former employees with role, org unit and location.', domain: 'HR', subdomain: 'Workforce', classifications: ['Restricted', 'PII'], owner: 'HR Data Office', steward: 'Aisha Khan' }),
    approvedBy: { by: 'Maria Chen', at: '28 Nov 2026', comment: '' },
    history: [{ at: '28 Nov 2026', by: 'Maria Chen', text: 'Approved v2' }],
  }),
  baseAsset({
    id: 'a-bkp', technicalName: 'crm.customer_tbl_bkp', fqn: 'hive_metastore.crm.customer_tbl_bkp', techRecordId: 'rec-db-bkp', system: 'Databricks', connectorId: 'dbx-lake',
    physicalType: 'Delta table', rows: 2310442, columns: 22, techOwner: 'analytics-eng', updated: '02 Dec 2026', status: 'Discovered',
    technical: RECORDS.find((r) => r.id === 'rec-db-bkp')!.technical,
  }),
  baseAsset({
    id: 'a-churn', technicalName: 'Churn Risk Overview', fqn: 'Databricks › Dashboards › Customer › Churn Risk Overview', techRecordId: 'rec-db-churn', system: 'Databricks', connectorId: 'dbx-lake',
    physicalType: 'Dashboard', techOwner: 'Customer Analytics', updated: '12 Dec 2026', status: 'Discovered',
    lineage: RECORDS.find((r) => r.id === 'rec-db-churn')!.lineage,
  }),
];

/* ---------------------------------------------------------------- glossary */

export const TERMS: GlossaryTerm[] = [
  { id: 't-customer', name: 'Customer', definition: 'A person or organisation that has bought, or holds an active account for, an Acme product or service.', domain: 'Customer', owner: 'Priya Raman', steward: 'Daniel Okafor', synonyms: 'Client, Account holder', source: 'Collibra', updated: '3 days ago', status: 'Approved' },
  { id: 't-customer-id', name: 'Customer ID', definition: 'Unique, system-generated identifier assigned at account creation. Never reused.', domain: 'Customer', owner: 'Priya Raman', steward: 'Daniel Okafor', synonyms: 'Account ID', source: 'Collibra', updated: '1 week ago', status: 'Approved' },
  { id: 't-active-customer', name: 'Active Customer', definition: 'A customer with at least one billable transaction in the trailing 12 months.', domain: 'Customer', owner: 'Daniel Okafor', steward: 'Daniel Okafor', synonyms: '—', source: 'Collibra', updated: '2 days ago', status: 'Conflict', altDefinition: { source: 'Manual (Marketing)', text: 'A customer who logged in or transacted in the last 6 months.' } },
  { id: 't-churn', name: 'Churn', definition: 'A customer that closes all accounts or has no billable activity for 12 months.', domain: 'Customer Analytics', owner: 'Aisha Khan', steward: 'Daniel Okafor', synonyms: 'Attrition', source: 'Collibra', updated: '5 days ago', status: 'Approved' },
  { id: 't-clv', name: 'Customer Lifetime Value', definition: 'Projected net revenue from a customer over the whole relationship.', domain: 'Customer Analytics', owner: 'Aisha Khan', steward: 'Daniel Okafor', synonyms: 'CLV, LTV', source: 'Collibra', updated: '2 weeks ago', status: 'Approved' },
  { id: 't-net-revenue', name: 'Net Revenue', definition: 'Gross revenue minus returns, discounts and allowances.', domain: 'Finance', owner: 'Sam Patel', steward: 'Daniel Okafor', synonyms: 'Net sales', source: 'Manual', updated: 'Today 08:55', status: 'Pending approval', submittedBy: 'Sam Patel', approver: 'Maria Chen' },
  { id: 't-sales-order', name: 'Sales Order', definition: 'A confirmed customer request to buy products at agreed prices and quantities.', domain: 'Sales', owner: 'Lena Fischer', steward: 'Daniel Okafor', synonyms: 'Order', source: 'Collibra', updated: '1 week ago', status: 'Approved' },
  { id: 't-pii', name: 'PII', definition: 'Personally identifiable information: data that can identify an individual directly or in combination.', domain: 'Privacy', owner: 'Legal & Privacy Office', steward: 'Aisha Khan', synonyms: 'Personal data', source: 'Purview', updated: '1 month ago', status: 'Approved' },
  { id: 't-vendor', name: 'Vendor', definition: 'An external party that supplies goods or services to Acme under contract.', domain: 'Procurement', owner: 'Procurement Ops', steward: 'Daniel Okafor', synonyms: 'Supplier', source: 'Collibra', updated: '3 weeks ago', status: 'Approved' },
  { id: 't-fx-rate', name: 'Exchange Rate', definition: 'The closing rate used to convert an amount from one currency to another for reporting.', domain: 'Finance', owner: 'Sam Patel', steward: 'Daniel Okafor', synonyms: 'FX rate', source: 'Collibra', updated: '1 month ago', status: 'Approved' },
];

const link = (assetId: string, ...termIds: string[]) => termIds.map((termId) => ({ assetId, termId }));

export const LINKS = [
  ...link('a-c360', 't-customer', 't-customer-id', 't-active-customer', 't-pii'),
  ...link('a-churn-scores', 't-customer', 't-churn', 't-clv', 't-active-customer'),
  ...link('a-orders-daily', 't-sales-order', 't-customer-id'),
  ...link('a-gl', 't-net-revenue'),
  ...link('a-leads', 't-pii'),
  ...link('a-employee', 't-pii'),
  ...link('a-fx', 't-fx-rate'),
  ...link('a-product', 't-sales-order'),
];

/** Approved assets carry a published snapshot; CUSTOMER_360_VW's snapshot is v4, before Aisha's pending edits. */
const withPublished = (assets: Asset[]): Asset[] =>
  assets.map((a) => {
    if (a.status === 'Approved' && a.business) {
      return { ...a, published: { business: { ...a.business }, provenance: { ...a.provenance }, version: a.version } };
    }
    if (a.id === 'a-c360' && a.business) {
      const before = { ...a.business, ...a.sourceValues } as Business;
      return { ...a, published: { business: before, provenance: prov('Collibra', ALL_FILLED(before)), version: 4 } };
    }
    return a;
  });

export const seedData = (): AppData =>
  structuredClone({ connectors: CONNECTORS, records: RECORDS, assets: withPublished(ASSETS), terms: TERMS, links: LINKS });
