// import_batches — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineImportBatches(sequelize, DataTypes) {
  return sequelize.define(
    'import_batches',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      report_id: { type: DataTypes.CHAR(36), allowNull: true },
      filename: { type: DataTypes.STRING(255), allowNull: false },
      asal_kop: { type: DataTypes.STRING(150), allowNull: true },
      file_sha256: { type: DataTypes.STRING(64), allowNull: false },
      file_size_bytes: { type: DataTypes.BIGINT.UNSIGNED, allowNull: false },
      sheet_name: { type: DataTypes.STRING(255), allowNull: true },
      header_row: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
      column_mapping: { type: DataTypes.JSON, allowNull: true },
      status: {
        type: DataTypes.ENUM(
          'processing',
          'review',
          'committed',
          'failed',
          'cancelled',
          'partially_rolled_back',
          'rolled_back'
        ),
        allowNull: false,
      },
      validation_summary: { type: DataTypes.JSON, allowNull: true },
      review_version: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 1,
      },
      review_config: { type: DataTypes.JSON, allowNull: true },
      reviewed_at: { type: DataTypes.DATE(3), allowNull: true },
      rollback_revision: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      reconciliation_status: {
        type: DataTypes.ENUM('matched', 'mismatch', 'unverifiable', 'not_available'),
        allowNull: false,
        defaultValue: 'not_available',
      },
      total_rows: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
      inserted_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      updated_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      skipped_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      rejected_count: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      color: { type: DataTypes.STRING(7), allowNull: false },
      initiated_by_user_id: { type: DataTypes.CHAR(36), allowNull: true },
      initiated_by_share_link_id: { type: DataTypes.CHAR(36), allowNull: true },
      access_session_id: { type: DataTypes.CHAR(36), allowNull: false },
      actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
      rollback_summary: { type: DataTypes.JSON, allowNull: true },
      rollback_session_id: { type: DataTypes.CHAR(36), allowNull: true },
      committed_at: { type: DataTypes.DATE(3), allowNull: true },
      rolled_back_at: { type: DataTypes.DATE(3), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
      updated_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'import_batches', timestamps: false, underscored: true }
  );
}
