import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

const DATABASE_URL =
  process.env.DATABASE_URL ||
  'postgresql://mini_brief_user:mini_brief_password@localhost:5432/mini_brief';

const MIGRATIONS_DIR = path.resolve(__dirname, '../../../database/migrations');

async function runMigrations(direction: 'up' | 'down' = 'up'): Promise<void> {
  const pool = new Pool({ connectionString: DATABASE_URL });

  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    if (direction === 'up') {
      const files = fs
        .readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith('.sql') && !f.endsWith('_down.sql'))
        .sort();

      const { rows: appliedRows } = await pool.query<{ version: string }>(
        'SELECT version FROM schema_migrations'
      );
      const applied = new Set(appliedRows.map((r) => r.version));

      for (const file of files) {
        if (applied.has(file)) {
          console.log(`[migrate] Skipping already applied: ${file}`);
          continue;
        }
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf-8');
        await pool.query('BEGIN');
        try {
          await pool.query(sql);
          await pool.query('INSERT INTO schema_migrations (version) VALUES ($1)', [file]);
          await pool.query('COMMIT');
          console.log(`[migrate] Applied: ${file}`);
        } catch (err) {
          await pool.query('ROLLBACK');
          throw err;
        }
      }
    } else {
      const { rows: appliedRows } = await pool.query<{ version: string }>(
        'SELECT version FROM schema_migrations ORDER BY version DESC LIMIT 1'
      );
      if (appliedRows.length === 0) {
        console.log('[migrate] No migrations to roll back.');
        return;
      }
      const latest = appliedRows[0].version;
      const downFile = latest.replace('.sql', '_down.sql');
      const downPath = path.join(MIGRATIONS_DIR, downFile);
      if (!fs.existsSync(downPath)) {
        throw new Error(`Rollback file not found: ${downFile}`);
      }
      const sql = fs.readFileSync(downPath, 'utf-8');
      await pool.query('BEGIN');
      try {
        await pool.query(sql);
        await pool.query('DELETE FROM schema_migrations WHERE version = $1', [latest]);
        await pool.query('COMMIT');
        console.log(`[migrate] Rolled back: ${latest}`);
      } catch (err) {
        await pool.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await pool.end();
  }
}

const direction = process.argv[2] === 'down' ? 'down' : 'up';
runMigrations(direction)
  .then(() => {
    console.log('[migrate] Done.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('[migrate] Error:', err);
    process.exit(1);
  });
