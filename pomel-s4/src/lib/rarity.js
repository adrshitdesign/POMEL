// Raretés des objets (déc. 2026) : d'après les paliers de prix de la boutique.
// Commun = premier achat (≤ 5 k), Rare = courant (≤ 30 k), Épique = envie (≤ 90 k), Légendaire = prestige.
// Les objets du Battle Pass sont « Exclusifs », les titres inventés à l'Hôtel des Ventes sont « Uniques ».
import { SHOP, SHOP_BY_ID } from '../data/catalog.js';

export const RARITIES = {
  commun: { label: 'Commun', color: '#A3B4A8' },
  rare: { label: 'Rare', color: '#9DB6FF' },
  epique: { label: 'Épique', color: '#C79BFF' },
  legendaire: { label: 'Légendaire', color: '#F5CF4A' },
  exclusif: { label: 'Exclusif', color: '#FF7C86' },
  unique: { label: 'Unique', color: '#86D19A' },
};

export function rarityOf(it) {
  if (!it) return 'unique';
  if (it.bp || it.until) return 'exclusif';
  const p = it.price || 0;
  return p <= 5000 ? 'commun' : p <= 30000 ? 'rare' : p <= 90000 ? 'epique' : 'legendaire';
}
export const rarityOfId = (id) => (String(id || '').startsWith('c_') ? 'unique' : rarityOf(SHOP_BY_ID[id]));

// Les titres circulent par leur nom (p.title) : on retrouve la rareté à partir du nom
const TITLE_RARITY = new Map(SHOP.filter((i) => i.type === 'title').map((i) => [i.name, rarityOf(i)]));
export const titleRarity = (name) => TITLE_RARITY.get(name) || 'unique';

export const rarityTag = (r) => `<span class="rar-tag r-${r}">${RARITIES[r].label}</span>`;
