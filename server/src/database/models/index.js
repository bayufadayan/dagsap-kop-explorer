import { DataTypes } from 'sequelize';

import defineAccessAuditLogs from './access_audit_logs.model.js';
import defineAccessSessions from './access_sessions.model.js';
import defineAccounts from './accounts.model.js';
import defineDepartments from './departments.model.js';
import defineDepoCabangMasters from './depo_cabang_masters.model.js';
import defineImportBatches from './import_batches.model.js';
import defineImportRows from './import_rows.model.js';
import defineKasbons from './kasbons.model.js';
import defineKopOriginMasters from './kop_origin_masters.model.js';
import defineMasterRevisions from './master_revisions.model.js';
import definePermissions from './permissions.model.js';
import definePicMappings from './pic_mappings.model.js';
import defineReports from './reports.model.js';
import defineSavedViews from './saved_views.model.js';
import defineShareLinkPermissions from './share_link_permissions.model.js';
import defineShareLinks from './share_links.model.js';
import defineTransactionRevisions from './transaction_revisions.model.js';
import defineTransactions from './transactions.model.js';
import defineUserPermissions from './user_permissions.model.js';
import defineUsers from './users.model.js';

export function initModels(sequelize) {
  const db = {
    reports: defineReports(sequelize, DataTypes),
    departments: defineDepartments(sequelize, DataTypes),
    kop_origin_masters: defineKopOriginMasters(sequelize, DataTypes),
    depo_cabang_masters: defineDepoCabangMasters(sequelize, DataTypes),
    accounts: defineAccounts(sequelize, DataTypes),
    users: defineUsers(sequelize, DataTypes),
    permissions: definePermissions(sequelize, DataTypes),
    pic_mappings: definePicMappings(sequelize, DataTypes),
    user_permissions: defineUserPermissions(sequelize, DataTypes),
    saved_views: defineSavedViews(sequelize, DataTypes),
    share_links: defineShareLinks(sequelize, DataTypes),
    share_link_permissions: defineShareLinkPermissions(sequelize, DataTypes),
    access_sessions: defineAccessSessions(sequelize, DataTypes),
    access_audit_logs: defineAccessAuditLogs(sequelize, DataTypes),
    import_batches: defineImportBatches(sequelize, DataTypes),
    transactions: defineTransactions(sequelize, DataTypes),
    kasbons: defineKasbons(sequelize, DataTypes),
    import_rows: defineImportRows(sequelize, DataTypes),
    transaction_revisions: defineTransactionRevisions(sequelize, DataTypes),
    master_revisions: defineMasterRevisions(sequelize, DataTypes),
  };
  // FK constraints live in migrations. Disable sync() / alter() to avoid schema drift.
  db.pic_mappings.belongsTo(db.departments, {
    foreignKey: 'department_id',
    as: 'department',
    constraints: false,
  });
  db.user_permissions.belongsTo(db.users, {
    foreignKey: 'user_id',
    as: 'user',
    constraints: false,
  });
  db.user_permissions.belongsTo(db.permissions, {
    foreignKey: 'permission_id',
    as: 'permission',
    constraints: false,
  });
  db.saved_views.belongsTo(db.users, {
    foreignKey: 'owner_user_id',
    as: 'owner_user',
    constraints: false,
  });
  db.share_links.belongsTo(db.users, {
    foreignKey: 'created_by_user_id',
    as: 'created_by_user',
    constraints: false,
  });
  db.share_links.belongsTo(db.saved_views, {
    foreignKey: 'saved_view_id',
    as: 'saved_view',
    constraints: false,
  });
  db.share_links.belongsTo(db.reports, {
    foreignKey: 'scope_report_id',
    as: 'scope_report',
    constraints: false,
  });
  db.share_link_permissions.belongsTo(db.share_links, {
    foreignKey: 'share_link_id',
    as: 'share_link',
    constraints: false,
  });
  db.share_link_permissions.belongsTo(db.permissions, {
    foreignKey: 'permission_id',
    as: 'permission',
    constraints: false,
  });
  db.access_sessions.belongsTo(db.users, {
    foreignKey: 'user_id',
    as: 'user',
    constraints: false,
  });
  db.access_sessions.belongsTo(db.share_links, {
    foreignKey: 'share_link_id',
    as: 'share_link',
    constraints: false,
  });
  db.access_audit_logs.belongsTo(db.share_links, {
    foreignKey: 'share_link_id',
    as: 'share_link',
    constraints: false,
  });
  db.access_audit_logs.belongsTo(db.users, {
    foreignKey: 'target_user_id',
    as: 'target_user',
    constraints: false,
  });
  db.access_audit_logs.belongsTo(db.users, {
    foreignKey: 'performed_by_user_id',
    as: 'performed_by_user',
    constraints: false,
  });
  db.access_audit_logs.belongsTo(db.access_sessions, {
    foreignKey: 'access_session_id',
    as: 'access_session',
    constraints: false,
  });
  db.import_batches.belongsTo(db.reports, {
    foreignKey: 'report_id',
    as: 'report',
    constraints: false,
  });
  db.import_batches.belongsTo(db.users, {
    foreignKey: 'initiated_by_user_id',
    as: 'initiated_by_user',
    constraints: false,
  });
  db.import_batches.belongsTo(db.share_links, {
    foreignKey: 'initiated_by_share_link_id',
    as: 'initiated_by_share_link',
    constraints: false,
  });
  db.import_batches.belongsTo(db.access_sessions, {
    foreignKey: 'access_session_id',
    as: 'access_session',
    constraints: false,
  });
  db.import_batches.belongsTo(db.access_sessions, {
    foreignKey: 'rollback_session_id',
    as: 'rollback_session',
    constraints: false,
  });
  db.transactions.belongsTo(db.reports, {
    foreignKey: 'report_id',
    as: 'report',
    constraints: false,
  });
  db.kasbons.belongsTo(db.transactions, { foreignKey: 'transaction_id', as: 'transaction', constraints: false });
  db.transactions.hasOne(db.kasbons, { foreignKey: 'transaction_id', as: 'kasbon', constraints: false });
  db.transactions.belongsTo(db.departments, {
    foreignKey: 'department_id',
    as: 'department',
    constraints: false,
  });
  db.transactions.belongsTo(db.accounts, {
    foreignKey: 'account_id',
    as: 'account',
    constraints: false,
  });
  db.transactions.belongsTo(db.import_batches, {
    foreignKey: 'origin_import_batch_id',
    as: 'origin_import_batch',
    constraints: false,
  });
  db.import_rows.belongsTo(db.import_batches, {
    foreignKey: 'import_batch_id',
    as: 'import_batch',
    constraints: false,
  });
  db.import_rows.belongsTo(db.transactions, {
    foreignKey: 'matched_transaction_id',
    as: 'matched_transaction',
    constraints: false,
  });
  db.import_rows.belongsTo(db.transactions, {
    foreignKey: 'transaction_id',
    as: 'transaction',
    constraints: false,
  });
  db.import_rows.belongsTo(db.access_sessions, {
    foreignKey: 'decided_by_session_id',
    as: 'decided_by_session',
    constraints: false,
  });
  db.transaction_revisions.belongsTo(db.transactions, {
    foreignKey: 'transaction_id',
    as: 'transaction',
    constraints: false,
  });
  db.transaction_revisions.belongsTo(db.import_rows, {
    foreignKey: 'import_row_id',
    as: 'import_row',
    constraints: false,
  });
  db.transaction_revisions.belongsTo(db.access_sessions, {
    foreignKey: 'access_session_id',
    as: 'access_session',
    constraints: false,
  });
  db.transaction_revisions.belongsTo(db.transaction_revisions, {
    foreignKey: 'compensates_revision_id',
    as: 'compensates_revision',
    constraints: false,
  });
  db.master_revisions.belongsTo(db.import_batches, {
    foreignKey: 'import_batch_id',
    as: 'import_batch',
    constraints: false,
  });
  db.master_revisions.belongsTo(db.import_rows, {
    foreignKey: 'import_row_id',
    as: 'import_row',
    constraints: false,
  });
  db.master_revisions.belongsTo(db.access_sessions, {
    foreignKey: 'access_session_id',
    as: 'access_session',
    constraints: false,
  });
  db.master_revisions.belongsTo(db.master_revisions, {
    foreignKey: 'compensates_revision_id',
    as: 'compensates_revision',
    constraints: false,
  });
  return db;
}
