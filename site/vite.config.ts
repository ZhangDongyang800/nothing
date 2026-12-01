import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/* public/ 下的独立整页（/ink/、/idle/<slug>/）在 dev 服会被 SPA 兜底吃掉：
   请求 /ink/ 拿到的是站点自己的 index.html，点进去看到的还是首页。
   build / preview / nginx 都能自己解目录索引，只有 dev 需要这段改写。
   只接管这两类路径，别的一概放行。 */
const staticDirIndex = (): Plugin => ({
  name: 'static-dir-index',
  configureServer(server) {
    server.middlewares.use((req: { url?: string }, _res: unknown, next: (err?: unknown) => void) => {
      const raw = req.url || '/';
      const [path, query] = raw.split('?');
      const m = /^\/(ink|idle\/[a-z]+)\/?$/.exec(path);
      if (m) req.url = '/' + m[1] + '/index.html' + (query ? '?' + query : '');
      next();
    });
  },
});

export default defineConfig({
  base: './',
  plugins: [staticDirIndex(), react()],
  server: { port: 5273, strictPort: true },
  preview: { port: 5274, strictPort: true },
  // 站点不依赖 Tailwind。显式清空 PostCSS 插件，避免连到主工程的
  // tailwind.config 与 postcss.config，导致构建告警和多余 preflight。
  css: { postcss: { plugins: [] } },
  build: { target: 'es2020', cssCodeSplit: true },
});
