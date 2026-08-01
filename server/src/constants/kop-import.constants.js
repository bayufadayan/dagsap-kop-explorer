export const CANONICAL_FIELDS = [
  'tanggal',
  'pic',
  'departement',
  'no_akun',
  'nama_akun',
  'keterangan',
  'reference_no',
  'debet',
  'kredit',
  'saldo',
  'periode',
];

export const REQUIRED_VALUE_FIELDS = [
  'tanggal',
  'pic',
  'departement',
  'no_akun',
  'nama_akun',
  'keterangan',
  'saldo',
  'periode',
];

export const HEADER_ALIASES = {
  tanggal: ['tanggal', 'date', 'tgl'],
  pic: ['pic'],
  departement: ['departement', 'department', 'departemen'],
  no_akun: ['no_akun', 'nomor_akun', 'nomor akun'],
  nama_akun: ['nama_akun', 'account_name'],
  keterangan: ['keterangan', 'description'],
  reference_no: ['reference_no', 'ref_no', 'nomor_referensi'],
  debet: ['debet', 'debit'],
  kredit: ['kredit', 'credit'],
  saldo: ['saldo'],
  periode: ['periode', 'period'],
};

export const SESSION_STATUSES = [
  'needs_sheet_selection',
  'needs_header_selection',
  'needs_column_mapping',
  'needs_table_boundary',
  'structure_validated',
  'needs_row_correction',
  'needs_resolution',
  'ready_to_commit',
  'committed',
  'committed_with_skips',
  'cancelled',
  'failed',
  'expired',
];

export const ROW_CLASSIFICATIONS = [
  'new',
  'duplicate',
  'revision_candidate',
  'ambiguous_candidate',
  'invalid',
];

export const RESOLUTION_ACTIONS = [
  'create_new',
  'replace',
  'ignore',
  'apply_revision',
  'make_revision',
  'skip',
];

export const RESOLUTIONS_BY_CLASSIFICATION = {
  new: ['create_new'],
  duplicate: ['replace', 'ignore', 'create_new', 'skip'],
  revision_candidate: ['apply_revision', 'create_new'],
  ambiguous_candidate: ['make_revision', 'create_new', 'skip'],
  invalid: [],
};

export const MIN_HEADER_MATCHES = 4;
export const MAX_HEADER_SCAN_ROWS = 10;
export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const SESSION_TTL_DAYS = 7;

export const EMPTY_SUMMARY = {
  totalRows: 0,
  validRows: 0,
  invalidRows: 0,
  newRows: 0,
  duplicateRows: 0,
  revisionCandidateRows: 0,
  ambiguousCandidateRows: 0,
  ignoredRows: 0,
  skippedRows: 0,
  insertedRows: 0,
  updatedRows: 0,
};

export const NEXT_ACTION_BY_STATUS = {
  needs_sheet_selection: 'select_sheet',
  needs_header_selection: 'select_header',
  needs_column_mapping: 'map_columns',
  needs_table_boundary: 'select_table_boundary',
  structure_validated: 'validate_data',
  needs_row_correction: 'correct_or_remove_rows',
  needs_resolution: 'resolve_rows',
  ready_to_commit: 'commit',
  committed: null,
  committed_with_skips: null,
  cancelled: null,
  failed: null,
  expired: null,
};

export const STATUS_TRANSITIONS = {
  needs_sheet_selection: [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
    'cancelled',
    'expired',
    'failed',
  ],
  needs_header_selection: [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
    'cancelled',
    'expired',
    'failed',
  ],
  needs_column_mapping: [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
    'cancelled',
    'expired',
    'failed',
  ],
  needs_table_boundary: [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
    'cancelled',
    'expired',
    'failed',
  ],
  structure_validated: [
    'needs_sheet_selection',
    'needs_header_selection',
    'needs_column_mapping',
    'needs_table_boundary',
    'structure_validated',
    'needs_row_correction',
    'needs_resolution',
    'ready_to_commit',
    'cancelled',
    'expired',
    'failed',
  ],
  needs_row_correction: [
    'structure_validated',
    'needs_row_correction',
    'needs_resolution',
    'ready_to_commit',
    'cancelled',
    'expired',
    'failed',
  ],
  needs_resolution: [
    'structure_validated',
    'needs_row_correction',
    'needs_resolution',
    'ready_to_commit',
    'cancelled',
    'expired',
    'failed',
  ],
  ready_to_commit: [
    'structure_validated',
    'needs_row_correction',
    'needs_resolution',
    'ready_to_commit',
    'committed',
    'committed_with_skips',
    'cancelled',
    'expired',
    'failed',
  ],
  committed: ['committed'],
  committed_with_skips: ['committed_with_skips'],
  cancelled: ['cancelled'],
  failed: ['failed', 'cancelled'],
  expired: ['expired'],
};
