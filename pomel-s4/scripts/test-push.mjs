// Vérifie le chiffrement et la signature des notifications : on déchiffre le message comme un navigateur.
import { newKeys, encrypt, vapidHeader, b64u, unb64u } from '../supabase/functions/push/webpush.js';
import { createECDH, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto';
const ok = (c, t) => { if (!c) { console.log('✗', t); process.exitCode = 1; } else console.log('✓', t); };
const ua = createECDH('prime256v1'); ua.generateKeys(); const auth = randomBytes(16);
const msg = await encrypt({ p256dh: b64u(ua.getPublicKey()), auth: b64u(auth) }, '{"body":"Élo t’a dépassé 🍊"}');
const salt = msg.slice(0, 16), as = msg.slice(21, 86), ct = msg.slice(86);
const ikm = Buffer.from(hkdfSync('sha256', ua.computeSecret(as), auth, Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as]), 32));
const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16)), nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
const d = createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(ct.slice(-16));
const out = Buffer.concat([d.update(ct.slice(0, -16)), d.final()]);
ok(out.at(-1) === 2 && out.slice(0, -1).toString() === '{"body":"Élo t’a dépassé 🍊"}', 'message déchiffré à l’identique');
const k = await newKeys(), h = await vapidHeader('https://web.push.apple.com/abc', k.pub, k.priv, 'https://exemple.fr');
const [, t] = /t=([^,]+)/.exec(h), [a, b, s] = t.split('.');
const pk = await crypto.subtle.importKey('raw', unb64u(k.pub), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pk, unb64u(s), new TextEncoder().encode(`${a}.${b}`)), 'signature valide');
ok(JSON.parse(Buffer.from(unb64u(b))).aud === 'https://web.push.apple.com' && k.pub.length === 87, 'destinataire et clé au bon format');
