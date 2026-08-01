import { Op } from 'sequelize';
import db from '#database/models/index';
import fingerprintModule from '../../utils/kop-fingerprint.cjs';

const { KopRecord } = db;
const { createKopFingerprints } = fingerprintModule;

const groupBy = (records, key) => {
  const map = new Map();
  for (const record of records) {
    const value = record[key];
    const group = map.get(value) || [];
    group.push(record);
    map.set(value, group);
  }
  return map;
};

export const classifyNormalizedRecords = (normalizedRecords, comparisonRecords) => {
  const exactMap = groupBy(comparisonRecords, 'exactKey');
  const revisionMap = groupBy(comparisonRecords, 'revisionKey');

  return normalizedRecords.map((normalizedData) => {
    const { exactKey, revisionKey } = createKopFingerprints(normalizedData);
    const exactMatches = exactMap.get(exactKey) || [];
    const revisionMatches = revisionMap.get(revisionKey) || [];
    if (exactMatches.length) {
      return {
        exactKey,
        revisionKey,
        classification: 'duplicate',
        matchedRecordIds: exactMatches.map((record) => record.id),
        resolutionAction: null,
      };
    }
    if (revisionMatches.length === 1) {
      return {
        exactKey,
        revisionKey,
        classification: 'revision_candidate',
        matchedRecordIds: [revisionMatches[0].id],
        resolutionAction: null,
      };
    }
    if (revisionMatches.length > 1) {
      return {
        exactKey,
        revisionKey,
        classification: 'ambiguous_candidate',
        matchedRecordIds: revisionMatches.map((record) => record.id),
        resolutionAction: null,
      };
    }
    return {
      exactKey,
      revisionKey,
      classification: 'new',
      matchedRecordIds: [],
      resolutionAction: 'create_new',
    };
  });
};

export const loadComparisonRecords = async (normalizedRecords, transaction) => {
  const periods = [...new Set(normalizedRecords.map((record) => record.periode).filter(Boolean))];
  if (!periods.length) return [];
  return KopRecord.findAll({
    where: { periode: { [Op.in]: periods } },
    attributes: ['id', 'exactKey', 'revisionKey'],
    transaction,
    raw: true,
  });
};
