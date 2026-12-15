import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createServer } from '../../src/server/app.ts';

// The existing UI suite mocks /api/data. Never open the user's real collection in tests.
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'sites-ui-'));
const server = createServer({ directory });
process.on('exit', () => fs.rmSync(directory, { recursive: true, force: true }));
process.on('SIGTERM', () => server.close(() => process.exit(0)));
process.on('SIGINT', () => server.close(() => process.exit(0)));
server.listen(38473, '127.0.0.1');
