async function up(queryInterface, Sequelize) {
  const columns = await queryInterface.describeTable('transactions');
  if (columns.ledger_position && !columns.ledger_position.allowNull) {
    const indexes = await queryInterface.showIndex('transactions');
    if (indexes.some((index) => index.name === 'idx_transactions_ledger_position')) return;
  }
  if (!columns.ledger_position) {
    await queryInterface.addColumn('transactions', 'ledger_position', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
    });
  }
  await queryInterface.sequelize.query(
    'UPDATE transactions SET ledger_position = ledger_sequence WHERE ledger_position IS NULL'
  );
  const indexes = await queryInterface.showIndex('transactions');
  if (!indexes.some((index) => index.name === 'idx_transactions_ledger_position')) {
    await queryInterface.addIndex('transactions', ['report_id', 'transaction_date', 'ledger_position'], {
      name: 'idx_transactions_ledger_position',
    });
  }
  await queryInterface.sequelize.query(
    'ALTER TABLE transactions MODIFY ledger_position BIGINT UNSIGNED NOT NULL'
  );
}

async function down(queryInterface) {
  await queryInterface.removeColumn('transactions', 'ledger_position');
}

module.exports = { up, down };
