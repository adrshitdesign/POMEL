// ═══════════════════════════════════════════════════════════
// CONFIGURATION
// Colle ici l'URL et la clé publique (anon) de ton projet Supabase.
// Tant que c'est vide, le site tourne en MODE DÉMO : tout est
// simulé dans le navigateur, avec des joueurs fictifs.
// La clé anon est faite pour être publique : la sécurité vient des
// règles et des fonctions côté serveur (supabase/schema.sql).
// ═══════════════════════════════════════════════════════════
export const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const SEASON = { id: 's4', name: 'Saison 4', theme: 'Agrume' };
