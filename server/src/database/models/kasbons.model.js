export default function defineKasbons(sequelize, DataTypes) {
  return sequelize.define('kasbons', {
    id: { type: DataTypes.CHAR(36), primaryKey: true, allowNull: false },
    transaction_id: { type: DataTypes.CHAR(36), allowNull: false },
    sequence: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
    amount: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
    realized_at: { type: DataTypes.DATEONLY, allowNull: true },
    deleted_at: { type: DataTypes.DATE(3), allowNull: true },
    created_at: { type: DataTypes.DATE(3), allowNull: false },
    updated_at: { type: DataTypes.DATE(3), allowNull: false },
  }, { tableName: 'kasbons', timestamps: false, underscored: true });
}
