export default (sequelize, DataTypes) =>
  sequelize.define(
    'KopRecord',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      tanggal: { type: DataTypes.DATEONLY, allowNull: false },
      pic: { type: DataTypes.STRING, allowNull: false },
      departement: { type: DataTypes.STRING, allowNull: false },
      noAkun: { type: DataTypes.STRING, allowNull: false, field: 'no_akun' },
      namaAkun: {
        type: DataTypes.STRING,
        allowNull: false,
        field: 'nama_akun',
      },
      keterangan: { type: DataTypes.TEXT, allowNull: false },
      referenceNo: {
        type: DataTypes.STRING,
        allowNull: true,
        field: 'reference_no',
      },
      debet: {
        type: DataTypes.DECIMAL(19, 2),
        allowNull: false,
        defaultValue: 0,
      },
      kredit: {
        type: DataTypes.DECIMAL(19, 2),
        allowNull: false,
        defaultValue: 0,
      },
      saldo: { type: DataTypes.DECIMAL(19, 2), allowNull: false },
      periode: {
        type: DataTypes.ENUM('I', 'II', 'III', 'IV'),
        allowNull: false,
      },
      exactKey: {
        type: DataTypes.CHAR(64),
        allowNull: false,
        field: 'exact_key',
      },
      revisionKey: {
        type: DataTypes.CHAR(64),
        allowNull: false,
        field: 'revision_key',
      },
      sourceFilename: {
        type: DataTypes.STRING,
        allowNull: true,
        field: 'source_filename',
      },
      sourceImportSessionId: {
        type: DataTypes.UUID,
        allowNull: true,
        field: 'source_import_session_id',
      },
    },
    { tableName: 'kop_records', underscored: true }
  );
