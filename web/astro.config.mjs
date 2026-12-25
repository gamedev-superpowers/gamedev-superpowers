import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'astro/config';

// GitHub Pages serves public/<dir>/index.html for "<dir>/"; the dev server does not.
const publicDirectoryIndex = {
  name: 'public-directory-index',
  enforce: 'pre',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      const [path, query = ''] = (req.url ?? '').split('?');
      if (path !== '/' && path.endsWith('/') && existsSync(join('public', path, 'index.html'))) {
        req.url = `${path}index.html${query ? `?${query}` : ''}`;
      }
      next();
    });
  },
};

const media = resolve('../media/cdn').replaceAll('\\', '/');

const localFootage = {
  name: 'local-footage',
  enforce: 'pre',
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (req.url?.startsWith('/footage/')) req.url = `/@fs/${media.replace(/^\//, '')}${req.url}`;
      next();
    });
  },
};

export default defineConfig({
  site: 'https://gamedevsuperpowers.com',
  // A page starts to load when somebody points at a link to it.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  vite: { plugins: [publicDirectoryIndex, localFootage], server: { fs: { allow: ['.', '../data/translations', media] } } },
});
