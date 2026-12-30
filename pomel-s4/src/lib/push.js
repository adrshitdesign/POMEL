// Notifications sur cet appareil, même site fermé (voir supabase/functions/push)
import { api } from '../api/index.js';

const able = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const iosTab = () => /iPhone|iPad/.test(navigator.userAgent) && !matchMedia('(display-mode: standalone)').matches;
let key;
export async function pushState() {
  if (key === undefined) key = await api.call('push_key').catch(() => null);
  if (!key) return 'off'; // pas encore réglé côté serveur
  if (iosTab()) return 'ios'; // iPhone : seulement depuis l'appli posée sur l'écran d'accueil
  if (!able() || !(await navigator.serviceWorker.getRegistration())) return 'off';
  if (Notification.permission === 'denied') return 'denied';
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  return s && Notification.permission === 'granted' ? 'on' : 'ask';
}
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function pushOn() {
  if (await Notification.requestPermission() !== 'granted') return false;
  const reg = await navigator.serviceWorker.ready;
  const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }), j = s.toJSON();
  await api.call('push_subscribe', { endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  return true;
}
export async function pushOff() {
  const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  if (!s) return;
  await api.call('push_unsubscribe', { endpoint: s.endpoint }).catch(() => {});
  await s.unsubscribe();
}
// Un appui sur une notification alors que Pomel est déjà ouvert : on va à la bonne page
navigator.serviceWorker?.addEventListener('message', (e) => { if (/^#\/[\w/-]*$/.test(e.data?.go || '')) location.hash = e.data.go; });
