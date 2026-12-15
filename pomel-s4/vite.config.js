import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { transform } from 'esbuild';

// PokePom (code de la S3) : source lisible dans legacy/, servie telle quelle
// en dev et minifiée au build (≈ 570 Ko → 360 Ko, 140 → 90 Ko gzip).
const LEGACY = ['pommon.js', 'pommon-hd.js', 'pommon-s4.js'];
function legacyPokepom() {
  const src = (f) => new URL('./legacy/' + f, import.meta.url);
  return {
    name: 'legacy-pokepom',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const f = LEGACY.find((x) => req.url?.split('?')[0].endsWith('/legacy/' + x));
        if (!f) return next();
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(readFileSync(src(f)));
      });
    },
    async generateBundle() {
      for (const f of LEGACY) {
        const { code } = await transform(readFileSync(src(f), 'utf8'), { minify: true, target: 'es2019', charset: 'utf8' });
        this.emitFile({ type: 'asset', fileName: 'legacy/' + f, source: code });
      }
    },
  };
}

// base relative : le site marche aussi bien sur GitHub Pages (/<repo>/) qu'en local
export default defineConfig({
  base: './',
  plugins: [legacyPokepom()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
