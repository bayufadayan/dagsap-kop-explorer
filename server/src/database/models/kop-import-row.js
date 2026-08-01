export default (sequelize, DataTypes) => {
  const KopImportRow = sequelize.define(
    'KopImportRow',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      sessionId: {
        type: DataTypes.UUID,
        allowNull: false,
        field: 'session_id',
      },
      excelRowNumber: {
        type: DataTypes.INTEGER,
        allowNull: false,
        field: 'excel_row_number',
      },
      rawData: { type: DataTypes.JSON, allowNull: false, field: 'raw_data' },
      normalizedData: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'normalized_data',
      },
      validationErrors: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'validation_errors',
      },
      exactKey: {
        type: DataTypes.CHAR(64),
        allowNull: true,
        field: 'exact_key',
      },
      revisionKey: {
        type: DataTypes.CHAR(64),
        allowNull: true,
        field: 'revision_key',
      },
      classification: {
        type: DataTypes.ENUM(
          'new',
          'duplicate',
          'revision_candidate',
          'ambiguous_candidate',
          'invalid'
        ),
        allowNull: true,
      },
      matchedRecordIds: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'matched_record_ids',
      },
      resolutionAction: {
        type: DataTypes.ENUM(
          'create_new',
          'replace',
          'ignore',
          'apply_revision',
          'make_revision',
          'skip'
        ),
        allowNull: true,
        field: 'resolution_action',
      },
      resolutionTargetId: {
        type: DataTypes.UUID,
        allowNull: true,
        field: 'resolution_target_id',
      },
      isRemoved: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        field: 'is_removed',
      },
    },
    { tableName: 'kop_import_rows', underscored: true }
  );

  KopImportRow.associate = (models) => {
    KopImportRow.belongsTo(models.KopImportSession, {
      foreignKey: 'sessionId',
      as: 'session',
    });
  };

  return KopImportRow;
};
