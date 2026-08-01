'use strict';

const statuses = [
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
  'expired',
];

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('kop_import_sessions', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      original_filename: { type: Sequelize.STRING, allowNull: false },
      file_extension: { type: Sequelize.STRING, allowNull: false },
      mime_type: { type: Sequelize.STRING, allowNull: false },
      file_size: { type: Sequelize.INTEGER, allowNull: false },
      source_file: { type: Sequelize.BLOB('medium'), allowNull: false },
      selected_sheet: { type: Sequelize.STRING, allowNull: true },
      header_row_number: { type: Sequelize.INTEGER, allowNull: true },
      end_row_number: { type: Sequelize.INTEGER, allowNull: true },
      column_mapping: { type: Sequelize.JSON, allowNull: true },
      structure_analysis: { type: Sequelize.JSON, allowNull: true },
      status: { type: Sequelize.ENUM(...statuses), allowNull: false },
      summary: { type: Sequelize.JSON, allowNull: true },
      expires_at: { type: Sequelize.DATE, allowNull: false },
      committed_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('kop_import_sessions', ['status']);
    await queryInterface.addIndex('kop_import_sessions', ['expires_at']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('kop_import_sessions');
  },
};
