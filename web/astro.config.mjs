import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'astro/config';

// Cloudflare Pages serves public/<dir>/index.html for "<dir>/"; the dev server does not.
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

export default defineConfig({
  site: 'https://gamedevsuperpowers.com',
  // A page starts to load when somebody points at a link to it.
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
  devToolbar: { enabled: false },
  // Several workers draw the pages at once. Each one holds the whole handbook in memory, so there are only four.
  experimental: { parallelPrerender: { workers: 4 } },
  // Resized pictures and link previews, kept between builds. Outside node_modules, so that `npm ci` leaves them alone.
  cacheDir: './.astro/cache',
  vite: { plugins: [publicDirectoryIndex], server: { fs: { allow: ['.', '../data/translations'] } } },
});
