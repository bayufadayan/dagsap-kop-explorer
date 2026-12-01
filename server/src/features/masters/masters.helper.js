// Canonical names make imports and manual CRUD use the same master identity.
export function normalizeMasterName(name) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID');
}

export function cleanMasterName(name) {
  return name.normalize('NFKC').trim().replace(/\s+/g, ' ');
}

export function normalizeAccountCode(code) {
  return code.normalize('NFKC').trim().toUpperCase();
}

export function matchesMasterSnapshot(entityType, current, previous) {
  return Object.keys(current).every((key) => {
    const optionalFields = entityType === 'account' ? ['type', 'dr_cr', 'notes']
      : entityType === 'depo_cabang' ? ['fina_department_code', 'fina_parent_department_code', 'parent_department_name'] : [];
    const oldValue = optionalFields.includes(key)
      ? previous?.[key] ?? null : previous?.[key];
    return JSON.stringify(current[key]) === JSON.stringify(oldValue);
  });
}

export const MASTER_TYPES = {
  departments: { model: 'departments', entityType: 'department' },
  accounts: { model: 'accounts', entityType: 'account' },
  'pic-mappings': { model: 'pic_mappings', entityType: 'pic_mapping' },
  'depo-cabang': { model: 'depo_cabang_masters', entityType: 'depo_cabang' },
  'kop-origins': { model: 'kop_origin_masters', entityType: 'kop_origin' },
};

export function snapshotMaster(type, record) {
  const data = record.get ? record.get({ plain: true }) : record;
  if (type === 'accounts') {
    return {
      id: data.id,
      code: data.code,
      name: data.name,
      type: data.type ?? null,
      dr_cr: data.dr_cr ?? null,
      notes: data.notes ?? null,
      is_active: Boolean(data.is_active),
      version: data.version,
    };
  }
  if (type === 'pic-mappings') {
    return {
      id: data.id,
      name: data.name,
      normalized_name: data.normalized_name,
      department_id: data.department_id,
      is_active: Boolean(data.is_active),
      version: data.version,
    };
  }
  if (type === 'depo-cabang') {
    return {
      id: data.id,
      name: data.name,
      normalized_name: data.normalized_name,
      aliases: data.aliases || [],
      fina_department_code: data.fina_department_code ?? null,
      fina_parent_department_code: data.fina_parent_department_code ?? null,
      parent_department_name: data.parent_department_name ?? null,
      is_active: Boolean(data.is_active),
      version: data.version,
    };
  }
  return {
    id: data.id,
    name: data.name,
    normalized_name: data.normalized_name,
    is_active: Boolean(data.is_active),
    version: data.version,
  };
}
