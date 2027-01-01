// Plaque au texte du joueur : 8 caractères, filtrés ici (saisie au garage ET look reçu des autres joueurs).
export const PLATE_MAX = 8;
export const PLATE_STYLES = [
  ['blanche', 'Blanche', '#F4F2EA', '#16171B', '#16171B'], ['noire', 'Noire', '#15171B', '#F1EEE6', '#8D939B'], ['jaune', 'Jaune', '#F5CF4A', '#16171B', '#16171B'],
  ['zeste', 'Zeste', '#FF8A3D', '#FFF6E6', '#F4EFE6'], ['rose', 'Pulpe', '#FF6F7C', '#3A0A12', '#F6E7CF'], ['jade', 'Brigade', '#1F8A63', '#F4F1E4', '#FF7A22'],
]; // id, nom, fond, texte, cadre
// Mots refusés : d'un seul tenant n'importe où dans le texte, ou seulement si c'est tout le mot (trop courts pour être cherchés partout)
const IN = ['MERD', 'PUTE', 'PUTAI', 'PUTIN', 'SALOP', 'SALAUD', 'ENCUL', 'NIQUE', 'NIKE', 'NIKTA', 'NTM', 'CONNARD', 'CONNAS', 'COUILL', 'MABITE', 'TABITE', 'CHATTE', 'BRANL', 'BATARD', 'BOUGNOUL', 'NEGR', 'NIGG', 'NIGA', 'YOUPIN', 'TAPETTE', 'TARLOUZ', 'GOUIN', 'TRAVELO', 'TRISO', 'MONGOL', 'NAZI', 'HITLER', 'FUHRER', 'KKK', 'FUCK', 'FCK', 'SHIT', 'BITCH', 'CUNT', 'PUSSY', 'WHORE', 'SLUT', 'PORN', 'PORNO', 'VIOLEUR', 'DAESH', 'FDP', 'TGUEUL', 'TAGUEUL', 'SUCEUR', 'SUCEMO', 'BAISE', 'PENIS', 'VAGIN', 'SODOM'];
const ALONE = ['CON', 'CONS', 'CONNE', 'CUL', 'PD', 'TG', 'SS', 'PIPE', 'ASS', 'FAG', 'SEX', 'SEXE', 'ZOB', 'TEUB', 'SUCE', 'PUT', 'NIK', 'NIQ', 'KYS', 'CHIER', 'CHIE', 'PISSE', 'BOCHE', 'BICOT', 'GOY', 'COCK', 'DICK', 'BITE', 'BITES', 'VIOL', 'VIOLS', 'RAPE', 'PEDE', 'PEDES', 'CACA', 'ANUS'];
const LEET = { 0: 'O', 1: 'I', 3: 'E', 4: 'A', 5: 'S', 7: 'T', 8: 'B' };
export const plateText = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/^[ -]+/, '').slice(0, PLATE_MAX);
export function plateOk(t) {
  const up = plateText(t), variants = [up, up.replace(/[013457 8]/g, (c) => LEET[c] ?? c)];
  for (const v of variants) {
    const all = v.replace(/[^A-Z]/g, ''), once = all.replace(/(.)\1+/g, '$1'); // lettres doublées comprises
    if (IN.some((w) => all.includes(w) || once.includes(w.replace(/(.)\1+/g, '$1')) && w.length > 3)) return false;
    if ([all, ...v.split(/[^A-Z]+/)].some((w) => ALONE.includes(w))) return false;
  }
  return true;
}
export const cleanPlate = (t) => { const p = plateText(t).trim(); return p && plateOk(p) ? p : null; };
export function drawPlate(text, style) {
  const [, , bg, fg, rim] = PLATE_STYLES.find((s) => s[0] === style) || PLATE_STYLES[0], c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d');
  g.fillStyle = rim; g.fillRect(0, 0, 512, 112); g.fillStyle = bg; g.beginPath(); g.roundRect(9, 9, 494, 94, 12); g.fill();
  g.fillStyle = fg; g.font = '800 84px "Arial Narrow", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = '5px'; } catch {} g.fillText(text, 258, 62, 468); return c;
}
