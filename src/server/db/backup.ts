import type { Collection } from '../../shared/collection.ts';
import fs from 'node:fs';
import path from 'node:path';

const RETENTION = 14;

// Backups contain only the collection, never the password hash or sessions.
export function backupCollection(
  directory: string,
  read: (admin: boolean) => Collection,
  now = new Date(),
) {
  const folder = path.join(directory, 'backups');
  const file = path.join(folder, now.toISOString().slice(0, 10) + '.json');
  if (fs.existsSync(file)) return;
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const { sections, searchEngines } = read(true);
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify({ sections, searchEngines }, null, 2) + '\n', {
    mode: 0o600,
  });
  fs.renameSync(tmp, file);
  const files = fs
    .readdirSync(folder)
    .filter((name) => /^\d{4}-\d\d-\d\d\.json$/.test(name))
    .sort();
  for (const name of files.slice(0, -RETENTION)) fs.unlinkSync(path.join(folder, name));
}
