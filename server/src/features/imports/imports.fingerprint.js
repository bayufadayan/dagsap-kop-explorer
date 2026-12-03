import { createHash } from 'node:crypto';

export function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export function indexUnassignedOrigins(unassigned, history) {
  const index = new Map();
  function add(hash, id) {
    if (!hash) return;
    if (!index.has(hash)) index.set(hash, new Set());
    index.get(hash).add(id);
  }
  const allowed = new Set(unassigned.map((item) => item.id));
  for (const item of unassigned) {
    add(item.current_fingerprint, item.id);
    add(item.revision_fingerprint, item.id);
  }
  for (const item of history)
    if (allowed.has(item.transaction_id)) {
      add(item.previous_fingerprint, item.transaction_id);
      add(item.new_fingerprint, item.transaction_id);
    }
  return index;
}

export function flagUnassignedOriginMatch(match, row, index) {
  if (match.match_status !== 'new') return match;
  const ids = new Set([
    ...(index.get(row.exact_fingerprint) || []),
    ...(index.get(row.revision_fingerprint) || []),
  ]);
  return ids.size
    ? {
        match_status: 'ambiguous',
        matched_transaction_id: null,
        match_details: { source: 'unassigned_origin', candidates: [...ids] },
      }
    : match;
}

export function transactionFingerprint(row, year, month, ignoreChanges = false) {
  const data = {
    scheme: 1,
    report: `${year}-${String(month).padStart(2, '0')}`,
    transaction_date: row.transaction_date,
    record_type: row.record_type,
    pic_name: normalizeText(row.pic_name),
    department_id: row.department_id || null,
    account_code: normalizeText(row.account_code),
    description: normalizeText(row.description),
    reference_no: normalizeText(row.reference_no),
  };
  const depoCabang = normalizeText(row.depo_cabang);
  if (depoCabang) data.depo_cabang = depoCabang;
  if (!ignoreChanges) {
    // Explicit insertion order is part of fingerprint scheme v1.
    data.period = normalizeText(row.period);
    data.debit = row.debit;
    data.credit = row.credit;
  }
  return createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

export function classifyImportRow(
  row,
  current = [],
  historical = [],
  seenInFile = new Map()
) {
  if (row.issues.length)
    return {
      match_status: 'invalid',
      matched_transaction_id: null,
      match_details: { issues: row.issues },
    };
  const sameFile = seenInFile.get(row.exact_fingerprint);
  if (sameFile)
    return {
      match_status: 'exact_duplicate',
      matched_transaction_id: null,
      match_details: { source: 'same_file', row_number: sameFile },
    };
  seenInFile.set(row.exact_fingerprint, row.row_number);
  const exact = current.filter(
    (item) => item.current_fingerprint === row.exact_fingerprint
  );
  if (exact.length)
    return {
      match_status: exact.length > 1 ? 'ambiguous' : 'exact_duplicate',
      matched_transaction_id: exact.length === 1 ? exact[0].id : null,
      match_details: { source: 'database', candidates: exact.map((item) => item.id) },
    };
  const older = historical.filter(
    (item) =>
      item.previous_fingerprint === row.exact_fingerprint ||
      item.new_fingerprint === row.exact_fingerprint
  );
  if (older.length) {
    const ids = [...new Set(older.map((item) => item.transaction_id))];
    return {
      match_status: ids.length > 1 ? 'ambiguous' : 'historical_match',
      matched_transaction_id: ids.length === 1 ? ids[0] : null,
      match_details: { source: 'history', candidates: ids },
    };
  }
  const candidates = current.filter(
    (item) => item.revision_fingerprint === row.revision_fingerprint
  );
  if (!candidates.length)
    return { match_status: 'new', matched_transaction_id: null, match_details: null };
  if (candidates.length > 1)
    return {
      match_status: 'ambiguous',
      matched_transaction_id: null,
      match_details: {
        source: 'revision_key',
        candidates: candidates.map((item) => item.id),
      },
    };
  const candidate = candidates[0];
  const differenceInPeriod = normalizeText(candidate.period) !== normalizeText(row.period);
  const differenceInAmount =
    String(candidate.debit) !== row.debit || String(candidate.credit) !== row.credit;
  const status =
    differenceInPeriod && !differenceInAmount
      ? 'period_candidate'
      : !differenceInPeriod && differenceInAmount
        ? 'amount_candidate'
        : 'ambiguous';
  return {
    match_status: status,
    matched_transaction_id: candidate.id,
    match_details: {
      source: 'revision_key',
      candidates: [candidate.id],
      period_changed: differenceInPeriod,
      amount_changed: differenceInAmount,
      expected_transaction_version: candidate.version,
    },
  };
}

export function matchImportCommitRow(
  row,
  item,
  { existing, currentHistory, seenInFile, unassignedIndex, sameFileIds, activeOpening }
) {
  let match = classifyImportRow(
    { ...row, issues: [], row_number: item.row_number },
    row.record_type === 'opening_balance' ? [] : existing,
    row.record_type === 'opening_balance' ? [] : currentHistory,
    seenInFile
  );
  if (row.record_type !== 'opening_balance')
    match = flagUnassignedOriginMatch(match, row, unassignedIndex);
  if (
    row.record_type === 'opening_balance' &&
    match.match_status === 'new' &&
    existing.some(
      (entry) =>
        entry.record_type === 'opening_balance' &&
        sameFileIds.has(entry.origin_import_batch_id)
    )
  )
    match = {
      match_status: 'ambiguous',
      matched_transaction_id: null,
      match_details: { source: 'same_source_file' },
    };
  if (
    row.record_type === 'opening_balance' &&
    activeOpening &&
    match.match_status === 'new'
  )
    match = {
      match_status: 'ambiguous',
      matched_transaction_id: null,
      match_details: { source: 'existing_opening_balance' },
    };
  return match;
}
