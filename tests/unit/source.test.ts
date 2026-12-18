import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolve } from 'node:path';
import { sourceFiles } from '../../scripts/export-source.ts';

test('the source export includes startup files and excludes personal data, history and test output', () => {
  const files = sourceFiles(resolve(import.meta.dirname, '../..'));
  for (const required of [
    'server.ts',
    'LICENSE',
    'README.md',
    'README.en.md',
    'docs/preview.png',
    'docs/preview.en.png',
    'src/server/messages.ts',
    'src/client/locales/en.ts',
    'src/client/locales/zh-CN.ts',
    'src/client/public/site.webmanifest',
    'src/client/public/site.zh-CN.webmanifest',
    'src/shared/locales/en.ts',
    'src/shared/locales/zh-CN.ts',
    'src/client/App.vue',
    'vite.config.ts',
    'tsconfig.json',
    'package-lock.json',
    'src/client/index.html',
    'src/server/db/schema.sql',
    'src/server/db/002-link-sharing.sql',
    'src/server/db/003-link-privacy.sql',
    'src/server/db/004-section-layout.sql',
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
