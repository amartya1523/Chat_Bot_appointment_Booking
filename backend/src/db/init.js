import { ensureDatabaseInitialized, pool } from './index.js';

try {
  await ensureDatabaseInitialized();
  console.log('Database schema and seed verified successfully.');
} catch (error) {
  console.error('Failed to initialize database:', error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
