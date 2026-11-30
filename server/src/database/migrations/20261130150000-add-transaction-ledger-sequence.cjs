async function up(queryInterface, Sequelize) {
  const columns = await queryInterface.describeTable('transactions');
  if (columns.ledger_sequence?.autoIncrement) return;
  if (!columns.ledger_sequence)
    await queryInterface.addColumn('transactions', 'ledger_sequence', {
      type: Sequelize.BIGINT.UNSIGNED,
      allowNull: true,
    });
  await queryInterface.sequelize.query(`
    UPDATE transactions AS tx
    JOIN (
      SELECT ordered.id, ordered.max_sequence + ROW_NUMBER() OVER (ORDER BY
        ordered.transaction_date, ordered.source_time,
        BINARY COALESCE(ordered.origin_import_batch_id, ''),
        COALESCE(ordered.source_row, 4294967296), ordered.created_at,
        BINARY ordered.id) AS sequence_number
      FROM (
        SELECT t.id, t.transaction_date, t.origin_import_batch_id, t.created_at,
          (SELECT COALESCE(MAX(existing.ledger_sequence), 0) FROM transactions existing) AS max_sequence,
          COALESCE(b.committed_at, t.created_at) AS source_time,
          (SELECT MIN(r.row_number) FROM import_rows r
           WHERE r.transaction_id = t.id AND r.import_batch_id = t.origin_import_batch_id
             AND r.decision IN ('insert', 'insert_as_new')) AS source_row
        FROM transactions t LEFT JOIN import_batches b ON b.id = t.origin_import_batch_id
        WHERE t.ledger_sequence IS NULL
      ) AS ordered
    ) AS ranked ON ranked.id = tx.id
    SET tx.ledger_sequence = ranked.sequence_number
  `);
  const indexes = await queryInterface.showIndex('transactions');
  if (!indexes.some((index) => index.name === 'uq_transactions_ledger_sequence'))
    await queryInterface.addIndex('transactions', ['ledger_sequence'], {
      name: 'uq_transactions_ledger_sequence', unique: true,
    });
  await queryInterface.sequelize.query(
    'ALTER TABLE transactions MODIFY ledger_sequence BIGINT UNSIGNED NOT NULL AUTO_INCREMENT'
  );
}

async function down(queryInterface) {
  await queryInterface.removeColumn('transactions', 'ledger_sequence');
}

module.exports = { up, down };
