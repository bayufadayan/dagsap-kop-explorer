// transaction_revisions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineTransactionRevisions(sequelize, DataTypes) {
  return sequelize.define(
    'transaction_revisions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      transaction_id: { type: DataTypes.CHAR(36), allowNull: false },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      action: {
        type: DataTypes.ENUM(
          'create',
          'update',
          'overwrite',
          'soft_delete',
          'restore',
          'rollback'
        ),
        allowNull: false,
      },
      source: { type: DataTypes.ENUM('web', 'import', 'rollback'), allowNull: false },
      before_data: { type: DataTypes.JSON, allowNull: true },
      after_data: { type: DataTypes.JSON, allowNull: false },
      previous_fingerprint: { type: DataTypes.STRING(64), allowNull: true },
      new_fingerprint: { type: DataTypes.STRING(64), allowNull: false },
      import_row_id: { type: DataTypes.CHAR(36), allowNull: true },
      access_session_id: { type: DataTypes.CHAR(36), allowNull: false },
      actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
      compensates_revision_id: { type: DataTypes.CHAR(36), allowNull: true },
      reason: { type: DataTypes.TEXT, allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'transaction_revisions', timestamps: false, underscored: true }
  );
}
