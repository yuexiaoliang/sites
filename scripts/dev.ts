import { resolve } from 'node:path';
import { createServer } from 'vite';
import { cli } from '../src/server/messages.ts';
import { createApplication } from '../src/server/app.ts';

process.umask(0o077);
const directory = resolve(process.env.DATA_DIR || '.local/dev');
const app = createApplication({ directory, importFile: process.env.IMPORT_FILE });

const vite = await createServer({
  configLoader: 'native',
  plugins: [
    {
      name: 'bookmarks-api',
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          if (req.url?.startsWith('/api/')) app.handle(req, res);
          else next();
        });
      },
    },
  ],
});
await vite.listen();
vite.printUrls();
console.log(cli.devDirectory, directory);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    await vite.close();
    app.close();
  });
}
