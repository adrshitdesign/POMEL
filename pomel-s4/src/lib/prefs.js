// Préférences de confort, gardées dans le navigateur : thème, animations, sons.
const KEY = 'pomel-prefs';
const DEF = { theme: 'dark', motion: 'auto', sound: false };
let P = { ...DEF };
try { P = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}

export const prefs = () => P;
export function setPref(k, v) { P = { ...P, [k]: v }; try { localStorage.setItem(KEY, JSON.stringify(P)); } catch {} applyPrefs(); }

export function applyPrefs() {
  const root = document.documentElement;
  const dark = P.theme === 'auto' ? !matchMedia('(prefers-color-scheme: light)').matches : P.theme !== 'light';
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.motion = P.motion === 'reduce' || (P.motion === 'auto' && matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'reduce' : 'full';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0D1712' : '#F6F1E7');
}
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => P.theme === 'auto' && applyPrefs());
export const THEME_LABEL = { dark: 'Sombre', light: 'Clair', auto: 'Auto' };
