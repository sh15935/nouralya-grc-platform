import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { all } from './db.js';
import { SCHEMA, TABLES } from './schema.js';

// VULN-06 (A.8.13) : la sauvegarde est écrite dans le dossier servi par le site web,
// donc téléchargeable par n'importe qui sur /backup/backup.sql.
const BACKUP_DIR = path.resolve(import.meta.dirname, '../public/backup');
const FILE = path.join(BACKUP_DIR, 'backup.sql');

const literal = (v) => {
  if (v === null) return 'NULL';
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return `'${String(v).replaceAll("'", "''")}'`;
};

export async function createBackup() {
  const out = [`-- Clinique Nouralya - sauvegarde complète`, `-- ${new Date().toISOString()}`, SCHEMA];
  for (const table of TABLES) {
    const rows = await all(`SELECT * FROM ${table} ORDER BY id`);
    for (const row of rows) {
      out.push(`INSERT INTO ${table} (${Object.keys(row).join(', ')}) VALUES (${Object.values(row).map(literal).join(', ')});`);
    }
  }
  await mkdir(BACKUP_DIR, { recursive: true });
  await writeFile(FILE, out.join('\n') + '\n');
  return backupInfo();
}

export async function backupInfo() {
  try {
    const s = await stat(FILE);
    return { size: s.size, created_at: s.mtime.toISOString() };
  } catch {
    return null;
  }
}
