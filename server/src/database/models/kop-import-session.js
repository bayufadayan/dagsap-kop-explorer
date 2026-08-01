export default (sequelize, DataTypes) => {
  const KopImportSession = sequelize.define(
    'KopImportSession',
    {
      id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
      originalFilename: {
        type: DataTypes.STRING,
        allowNull: false,
        field: 'original_filename',
      },
      fileExtension: { type: DataTypes.STRING, allowNull: false, field: 'file_extension' },
      mimeType: { type: DataTypes.STRING, allowNull: false, field: 'mime_type' },
      fileSize: { type: DataTypes.INTEGER, allowNull: false, field: 'file_size' },
      sourceFile: { type: DataTypes.BLOB('medium'), allowNull: false, field: 'source_file' },
      selectedSheet: { type: DataTypes.STRING, allowNull: true, field: 'selected_sheet' },
      headerRowNumber: {
        type: DataTypes.INTEGER,
        allowNull: true,
        field: 'header_row_number',
      },
      endRowNumber: { type: DataTypes.INTEGER, allowNull: true, field: 'end_row_number' },
      columnMapping: { type: DataTypes.JSON, allowNull: true, field: 'column_mapping' },
      structureAnalysis: {
        type: DataTypes.JSON,
        allowNull: true,
        field: 'structure_analysis',
      },
      status: {
        type: DataTypes.ENUM(
          'needs_sheet_selection',
          'needs_header_selection',
          'needs_column_mapping',
          'needs_table_boundary',
          'structure_validated',
          'needs_row_correction',
          'needs_resolution',
          'ready_to_commit',
          'committed',
          'committed_with_skips',
          'cancelled',
          'failed',
          'expired'
        ),
        allowNull: false,
      },
      summary: { type: DataTypes.JSON, allowNull: true },
      expiresAt: { type: DataTypes.DATE, allowNull: false, field: 'expires_at' },
      committedAt: { type: DataTypes.DATE, allowNull: true, field: 'committed_at' },
    },
    {
      tableName: 'kop_import_sessions',
      underscored: true,
      defaultScope: { attributes: { exclude: ['sourceFile'] } },
      scopes: { withSourceFile: {} },
    }
  );

  KopImportSession.associate = (models) => {
    KopImportSession.hasMany(models.KopImportRow, {
      foreignKey: 'sessionId',
      as: 'rows',
      onDelete: 'CASCADE',
    });
  };

  return KopImportSession;
};
