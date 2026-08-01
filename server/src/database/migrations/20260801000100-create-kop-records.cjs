'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('kop_records', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      tanggal: { type: Sequelize.DATEONLY, allowNull: false },
      pic: { type: Sequelize.STRING, allowNull: false },
      departement: { type: Sequelize.STRING, allowNull: false },
      no_akun: { type: Sequelize.STRING, allowNull: false },
      nama_akun: { type: Sequelize.STRING, allowNull: false },
      keterangan: { type: Sequelize.TEXT, allowNull: false },
      reference_no: { type: Sequelize.STRING, allowNull: true },
      debet: {
        type: Sequelize.DECIMAL(19, 2),
        allowNull: false,
        defaultValue: 0,
      },
      kredit: {
        type: Sequelize.DECIMAL(19, 2),
        allowNull: false,
        defaultValue: 0,
      },
      saldo: { type: Sequelize.DECIMAL(19, 2), allowNull: false },
      periode: {
        type: Sequelize.ENUM('I', 'II', 'III', 'IV'),
        allowNull: false,
      },
      exact_key: { type: Sequelize.CHAR(64), allowNull: false },
      revision_key: { type: Sequelize.CHAR(64), allowNull: false },
      source_filename: { type: Sequelize.STRING, allowNull: true },
      source_import_session_id: { type: Sequelize.UUID, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });

    await queryInterface.addIndex('kop_records', ['periode']);
    await queryInterface.addIndex('kop_records', ['exact_key']);
    await queryInterface.addIndex('kop_records', ['revision_key']);
    await queryInterface.addIndex('kop_records', ['periode', 'exact_key']);
    await queryInterface.addIndex('kop_records', ['periode', 'revision_key']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('kop_records');
  },
};
