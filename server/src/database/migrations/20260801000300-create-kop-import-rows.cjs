'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('kop_import_rows', {
      id: { type: Sequelize.UUID, allowNull: false, primaryKey: true },
      session_id: {
        type: Sequelize.UUID,
        allowNull: false,
        references: { model: 'kop_import_sessions', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      excel_row_number: { type: Sequelize.INTEGER, allowNull: false },
      raw_data: { type: Sequelize.JSON, allowNull: false },
      normalized_data: { type: Sequelize.JSON, allowNull: true },
      validation_errors: { type: Sequelize.JSON, allowNull: true },
      exact_key: { type: Sequelize.CHAR(64), allowNull: true },
      revision_key: { type: Sequelize.CHAR(64), allowNull: true },
      classification: {
        type: Sequelize.ENUM(
          'new',
          'duplicate',
          'revision_candidate',
          'ambiguous_candidate',
          'invalid'
        ),
        allowNull: true,
      },
      matched_record_ids: { type: Sequelize.JSON, allowNull: true },
      resolution_action: {
        type: Sequelize.ENUM(
          'create_new',
          'replace',
          'ignore',
          'apply_revision',
          'make_revision',
          'skip'
        ),
        allowNull: true,
      },
      resolution_target_id: { type: Sequelize.UUID, allowNull: true },
      is_removed: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      created_at: { type: Sequelize.DATE, allowNull: false },
      updated_at: { type: Sequelize.DATE, allowNull: false },
    });
    await queryInterface.addIndex('kop_import_rows', ['session_id']);
    await queryInterface.addIndex('kop_import_rows', [
      'session_id',
      'classification',
    ]);
    await queryInterface.addIndex('kop_import_rows', [
      'session_id',
      'is_removed',
    ]);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('kop_import_rows');
  },
};
