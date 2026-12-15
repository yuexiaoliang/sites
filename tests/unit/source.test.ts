import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { sourceFiles } from '../../scripts/export-source.ts';

test('the source export includes startup files and excludes personal data, history and test output', () => {
  const files = sourceFiles(resolve(import.meta.dirname, '../..'));
  for (const required of [
    'server.ts',
    'LICENSE',
    'src/client/App.vue',
    'vite.config.ts',
    'tsconfig.json',
    'package-lock.json',
    'src/client/index.html',
    'src/server/db/schema.sql',
    'src/shared/search.ts',
  ]) {
    assert.ok(files.includes(required), required);
  }
  for (const file of files) {
    assert.doesNotMatch(
      file,
      /(^|\/)(\.git|\.local|test-results|node_modules|dist|coverage|backups)(\/|$)/,
    );
    assert.doesNotMatch(
      file,
      /(^|\/)(data\.json|setup-code\.txt|\.env.*)$|\.(sqlite|db|key|pem)(-|$)/,
    );
  }
});
