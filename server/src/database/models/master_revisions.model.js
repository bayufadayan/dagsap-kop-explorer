// master_revisions — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineMasterRevisions(sequelize, DataTypes) {
  return sequelize.define(
    'master_revisions',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      entity_type: {
        type: DataTypes.ENUM(
          'account',
          'department',
          'pic_mapping',
          'depo_cabang',
          'kop_origin'
        ),
        allowNull: false,
      },
      entity_id: { type: DataTypes.CHAR(36), allowNull: false },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      action: {
        type: DataTypes.ENUM('create', 'update', 'deactivate', 'restore', 'rollback'),
        allowNull: false,
      },
      source: { type: DataTypes.ENUM('web', 'import', 'rollback'), allowNull: false },
      before_data: { type: DataTypes.JSON, allowNull: true },
      after_data: { type: DataTypes.JSON, allowNull: false },
      import_batch_id: { type: DataTypes.CHAR(36), allowNull: true },
      import_row_id: { type: DataTypes.CHAR(36), allowNull: true },
      access_session_id: { type: DataTypes.CHAR(36), allowNull: false },
      actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
      compensates_revision_id: { type: DataTypes.CHAR(36), allowNull: true },
      reason: { type: DataTypes.TEXT, allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'master_revisions', timestamps: false, underscored: true }
  );
}
