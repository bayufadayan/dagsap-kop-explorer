// access_audit_logs — source contract: docs/KOP_EXPLORER_ERD_DATABASE_V1_1.md
export default function defineAccessAuditLogs(sequelize, DataTypes) {
  return sequelize.define(
    'access_audit_logs',
    {
      id: { type: DataTypes.CHAR(36), allowNull: false, primaryKey: true },
      event_type: { type: DataTypes.STRING(60), allowNull: false },
      share_link_id: { type: DataTypes.CHAR(36), allowNull: true },
      target_user_id: { type: DataTypes.CHAR(36), allowNull: true },
      performed_by_user_id: { type: DataTypes.CHAR(36), allowNull: true },
      access_session_id: { type: DataTypes.CHAR(36), allowNull: true },
      actor_label_snapshot: { type: DataTypes.STRING(180), allowNull: false },
      before_data: { type: DataTypes.JSON, allowNull: true },
      after_data: { type: DataTypes.JSON, allowNull: true },
      reason: { type: DataTypes.TEXT, allowNull: true },
      request_id: { type: DataTypes.STRING(100), allowNull: true },
      created_at: { type: DataTypes.DATE(3), allowNull: false },
    },
    { tableName: 'access_audit_logs', timestamps: false, underscored: true }
  );
}
