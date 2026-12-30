// Fonction Edge « push » : envoie une notification de la cloche sur les appareils du joueur.
// Appelée par la base (déclencheur push_send) avec un mot de passe interne. Elle n'utilise que la clé publique du projet :
// tout passe par des fonctions SQL qui vérifient ce mot de passe.
import { newKeys, send } from './webpush.js';

const SITE = 'https://adrshitdesign.github.io/POMEL/';
const env = (k) => Deno.env.get(k);
const rpc = async (fn, args) => {
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: env('SUPABASE_ANON_KEY'), 'content-type': 'application/json' }, body: JSON.stringify(args) });
  return r.ok ? r.json() : null;
};

Deno.serve(async (req) => {
  const { id = null, secret = '' } = await req.json().catch(() => ({}));
  let job = secret ? await rpc('push_job', { p_secret: secret, p_id: id }) : null;
  if (!job) return new Response('non', { status: 403 });
  if (!job.pub) { // premier appel : la fonction crée ses clés, personne ne les manipule
    const k = await newKeys();
    await rpc('push_keys_set', { p_secret: secret, p_pub: k.pub, p_priv: k.priv });
    job = await rpc('push_job', { p_secret: secret, p_id: id });
  }
  if (!job.text) return Response.json({ ready: !!job.pub });
  const payload = { title: 'Pomel', body: job.text, link: job.link || '#/accueil', tag: `${job.kind}-${job.link || ''}` };
  const res = await Promise.all(job.subs.map((s) => send(s, payload, job, SITE).catch(() => 0)));
  const gone = job.subs.filter((_, i) => res[i] === 404 || res[i] === 410).map((s) => s.endpoint);
  if (gone.length) await rpc('push_gone', { p_secret: secret, p_endpoints: gone });
  return Response.json({ sent: res });
});
