import { spawnSync } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cli } from '../src/server/messages.ts';

const root = resolve(import.meta.dirname, '..');
const documents = [
  '.github/workflows/ci.yml',
  '.gitignore',
  '.prettierignore',
  '.prettierrc.json',
  'CONTRIBUTING.md',
  'LICENSE',
  'docs/preview.png',
  'docs/preview.en.png',
  'README.md',
  'README.en.md',
  'eslint.config.js',
  'package-lock.json',
  'package.json',
  'playwright.config.ts',
  'scripts/export-source.ts',
  'server.ts',
  'vite.config.ts',
  'tsconfig.json',
  'scripts/dev.ts',
];

// Build the allowlist from source directories, never from Git history or the
// working directory as a whole. In particular, JSON backups are not source.
export function sourceFiles(directory: string) {
  const files = [...documents];
  for (const file of files) {
    let current = directory;
    for (const segment of file.split('/')) {
      current = join(current, segment);
      if (lstatSync(current).isSymbolicLink()) throw new Error(cli.symlink + ' ' + file);
    }
  }
  function visit(folder: string, pattern: RegExp) {
    const path = join(directory, folder);
    if (lstatSync(path).isSymbolicLink()) throw new Error(cli.symlink + ' ' + folder);
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const file = folder + '/' + entry.name;
      if (entry.isSymbolicLink()) throw new Error(cli.symlink + ' ' + file);
      if (entry.isDirectory()) visit(file, pattern);
      else if (entry.isFile() && pattern.test(entry.name)) files.push(file);
    }
  }
  visit('src/client', /^[\w.-]+\.(ts|vue|css|html|webmanifest|svg|png)$/);
  visit('src/server', /^[\w.-]+\.(ts|sql)$/);
  visit('src/shared', /^[\w.-]+\.ts$/);
  visit('tests', /^[\w.-]+\.ts$/);
  return files.sort();
}

function exportSource() {
  const files = sourceFiles(root);
  const output = join(root, 'dist');
  mkdirSync(output, { recursive: true });
  const temporary = mkdtempSync(join(output, '.export-'));
  const filename = 'sites.zip';
  try {
    const archive = join(temporary, filename);
    const result = spawnSync('zip', ['-q', '-X', archive, ...files], {
      cwd: root,
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(result.stderr || result.stdout || cli.exportFailed);
    renameSync(archive, join(output, filename));
    console.log(cli.exported(files.length, `dist/${filename}`));
  } finally {
    rmSync(temporary, { recursive: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) exportSource();
