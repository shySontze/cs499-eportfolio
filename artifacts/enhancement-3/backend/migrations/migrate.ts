/** Explicit schema migrations. Execute against a backed-up DB before starting the application. */
import { DataTypes } from 'sequelize';
import { loadConfig } from '@/infrastructure/env/loadConfig';
import { initializeDatabase } from '@/infrastructure/database/sequelize';
import { up as enhance } from './001_database_enhancements';

async function main() {
  const { database } = await loadConfig();
  if (!database.enabled) throw new Error('Database is disabled');
  const runtime = await initializeDatabase(database);
  const db = runtime.sequelize;
  if (!db) throw new Error('Database unavailable');
  try {
    const qi = db.getQueryInterface();
    await qi.createTable('schema_migrations', {
      id: { type: DataTypes.STRING, primaryKey: true, allowNull: false },
      appliedAt: { type: DataTypes.DATE, allowNull: false },
    }).catch(async (err) => {
      if (!(await qi.showAllTables()).map(String).includes('schema_migrations')) throw err;
    });
    await db.transaction(async (transaction) => {
      const [applied] = await db.query('SELECT id FROM schema_migrations WHERE id = :id', {
        replacements: { id: '001_database_enhancements' }, transaction,
      });
      if (applied.length) return;
      await enhance(qi, transaction);
      await qi.bulkInsert('schema_migrations', [{ id: '001_database_enhancements', appliedAt: new Date() }], { transaction });
    });
    process.stdout.write('Migrations current: 001_database_enhancements\n');
  } finally { await runtime.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
