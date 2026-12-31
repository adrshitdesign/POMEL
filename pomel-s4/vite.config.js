import { defineConfig } from 'vite';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { transform } from 'esbuild';
import { createHash } from 'node:crypto';

// PokePom (code de la S3) : source lisible dans legacy/, servie telle quelle
// en dev et minifiée au build (≈ 570 Ko → 360 Ko, 140 → 90 Ko gzip).
const LEGACY = ['pommon.js', 'pommon-hd.js', 'pommon-maps.js', 'pommon-s4.js', 'pommon-int.js', 'pommon-team.js', 'pommon-mon.js', 'pommon-fx.js', 'pommon-duel.js', 'pommon-joueurs.js'];
// Empreinte des fichiers PokePom : ajoutée à leur adresse (?v=…) pour que le cache de l'appli
// (service worker) recharge le jeu à chaque mise à jour au lieu de garder l'ancienne version.
const LEGACY_V = createHash('md5').update(LEGACY.map((f) => readFileSync(new URL('./legacy/' + f, import.meta.url))).join('')).digest('hex').slice(0, 10);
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

// Numéro de version de chaque build : écrit dans version.json, comparé par le site pour se mettre à jour tout seul
const BUILD_ID = Date.now().toString(36);
const versionFile = () => ({ name: 'pomel-version', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ v: BUILD_ID }) }); } });

// Autoradio de Pomel Drive : liste des morceaux déposés dans public/drive/radio/ (voir src/games/drive/radio.js)
function driveRadio() {
  const dir = new URL('./public/drive/radio/', import.meta.url), ID = '\0drive-radio';
  return {
    name: 'drive-radio',
    resolveId: (id) => (id === 'virtual:drive-radio' ? ID : null),
    load: (id) => (id === ID ? `export default ${JSON.stringify(existsSync(dir) ? readdirSync(dir).filter((f) => /\.(mp3|m4a|ogg)$/i.test(f)).sort() : [])}` : null),
  };
}

// base relative : le site marche aussi bien sur GitHub Pages (/<repo>/) qu'en local
export default defineConfig({
  base: './',
  plugins: [legacyPokepom(), versionFile(), driveRadio()],
  define: { __LEGACY_V__: JSON.stringify(LEGACY_V), __BUILD_ID__: JSON.stringify(BUILD_ID) },
  build: { target: 'es2020', chunkSizeWarningLimit: 1500 },
});
