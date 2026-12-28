// Vue conducteur : place des yeux, volant qui tourne, tableau de bord de la Citadine (son modèle n'en a pas).
// Repère de la voiture : avant = +Z, gauche = +X. Réglages par voiture : `pov` dans cars.js.
//   eye : yeux du conducteur ; wheel : centre, rayon et inclinaison (rad) du volant ; cap : cache posé sur le moyeu
//   (pas de marque en jeu) ; make : rayon du volant fabriqué ici ; light : éclairage de l'habitacle ;
//   dials / screen : compteurs à aiguilles ou écran posés sur ceux du modèle, qui sont figés ; plate : cache ; radio : écran central ; hide : pièces retirées dans cette vue seulement, en plus des vitres.
import * as THREE from 'three';

const GLASS = /glass|window/i, NOT_GLASS = /light|black/i;

// Détache de la carrosserie les triangles dont les trois sommets passent le test (repère de la voiture)
function cut(car, zone, test) {
  const v = new THREE.Vector3(), out = [], inv = new THREE.Matrix4(), box = new THREE.Box3(), list = [];
  car.root.updateMatrixWorld(true); inv.copy(car.body.matrixWorld).invert();
  car.model.traverse((o) => { if (o.isMesh && o.visible && !Array.isArray(o.material)) list.push(o); });
  for (const o of list) {
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), g = o.geometry, pos = g.attributes.position;
    if (!g.boundingBox) g.computeBoundingBox();
    if (!box.copy(g.boundingBox).applyMatrix4(m).intersectsBox(zone)) continue;
    const n = g.index ? g.index.count : pos.count, at = (k) => (g.index ? g.index.getX(k) : k), inside = new Uint8Array(pos.count);
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m); inside[i] = zone.containsPoint(v) && (!test || test(v)) ? 1 : 0; }
    const inn = [], rest = [];
    for (let k = 0; k < n; k += 3) { const t = [at(k), at(k + 1), at(k + 2)]; (inside[t[0]] && inside[t[1]] && inside[t[2]] ? inn : rest).push(...t); }
    if (!inn.length) continue;
    const part = (idx) => { const ng = new THREE.BufferGeometry(); for (const [k, at2] of Object.entries(g.attributes)) ng.setAttribute(k, at2); ng.setIndex(idx); return ng; };
    const p = new THREE.Mesh(part(inn), o.material); p.name = o.name; p.receiveShadow = true;
    o.parent.add(p); p.position.copy(o.position); p.quaternion.copy(o.quaternion); p.scale.copy(o.scale); p.updateMatrixWorld(true);
    o.geometry = part(rest); out.push(p);
  }
  return out;
}
// Le volant des modèles est fondu dans l'habitacle : on prend ce qui tient dans un disque autour de lui
function cutWheel(car, w, axis) {
  const c = new THREE.Vector3(...w.at), d = new THREE.Vector3(), min = w.ring || 0;
  return cut(car, new THREE.Box3().setFromCenterAndSize(c, new THREE.Vector3(1, 1, 1).multiplyScalar(w.r * 2.3)), (v) => {
    d.copy(v).sub(c); const a = d.dot(axis), rad = Math.sqrt(Math.max(0, d.lengthSq() - a * a));
    return a > -(w.back || 0.05) && a < 0.1 && rad < w.r * 1.12 && rad >= min;
  });
}

// Volant sport à trois branches, repère de couleur à midi
function buildWheel(r, accent) {
  const wheel = new THREE.Group(), leather = new THREE.MeshStandardMaterial({ color: 0x131415, roughness: 0.75 }), metal = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.8 });
  const add = (geo, mat, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.z = z; m.receiveShadow = true; wheel.add(m); };
  add(new THREE.TorusGeometry(r - 0.015, 0.0155, 14, 64), leather);
  add(new THREE.TorusGeometry(r - 0.015, 0.0162, 14, 8, 0.16).rotateZ(Math.PI / 2 - 0.08), new THREE.MeshStandardMaterial({ color: accent, roughness: 0.6 }));
  for (const a of [0, Math.PI, -Math.PI / 2]) add(new THREE.BoxGeometry(r - 0.02, 0.03, 0.006).translate((r - 0.02) / 2, 0, 0).rotateZ(a), metal, -0.012);
  add(new THREE.CylinderGeometry(0.052, 0.058, 0.03, 32).rotateX(Math.PI / 2), leather, -0.006);
  add(new THREE.CylinderGeometry(0.025, 0.03, 0.2, 16).rotateX(Math.PI / 2), leather, -0.12); // colonne
  return wheel;
}

const canvasTex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// Cadran à aiguille : disque gradué, tourné vers le conducteur ; set(valeur)
function buildDial(r, max, step, red, label) {
  const g = new THREE.Group(), R = 240;
  const face = canvasTex(512, 512, (k) => {
    k.fillStyle = '#0a0b0c'; k.fillRect(0, 0, 512, 512); k.translate(256, 256); k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = `600 ${max > 20 ? 38 : 50}px sans-serif`;
    for (let v = 0; v <= max; v += step / 2) {
      const a = (-225 + (270 * v) / max) * Math.PI / 180, big = v % step === 0; k.strokeStyle = v >= red ? '#ff4438' : '#d9dcdf'; k.fillStyle = '#eef0f2'; k.lineWidth = big ? 6 : 3;
      k.beginPath(); k.moveTo(Math.cos(a) * R * 0.96, Math.sin(a) * R * 0.96); k.lineTo(Math.cos(a) * R * (big ? 0.82 : 0.88), Math.sin(a) * R * (big ? 0.82 : 0.88)); k.stroke();
      if (big) k.fillText(String(v), Math.cos(a) * R * 0.65, Math.sin(a) * R * 0.65);
    }
    k.font = '500 32px sans-serif'; k.fillStyle = '#9ea4aa'; k.fillText(label, 0, R * 0.55);
  });
  const needle = new THREE.Group(); needle.position.z = 0.003;
  needle.add(new THREE.Mesh(new THREE.PlaneGeometry(r * 0.045, r * 0.95).translate(0, r * 0.35, 0), new THREE.MeshBasicMaterial({ color: 0xff5a2a, side: THREE.DoubleSide })), new THREE.Mesh(new THREE.CircleGeometry(r * 0.12, 20).translate(0, 0, 0.001), new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.6 })));
  g.add(new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ map: face, emissiveMap: face, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 })), needle);
  return { group: g, set: (v) => { needle.rotation.z = (135 - 270 * Math.max(0, Math.min(1, v / max))) * Math.PI / 180; } };
}
// Écran numérique : régime en arc, rapport, vitesse
function buildScreen(w, h) {
  const W = 512, H = Math.round((W * h) / w), tex = canvasTex(W, H, () => {}), k = tex.image.getContext('2d'); let last = '';
  const draw = (rpm, gear, kmh, krpm) => {
    const key = `${Math.round(rpm * 40)}|${gear}|${Math.round(kmh)}`; if (key === last) return; last = key;
    k.fillStyle = '#07090c'; k.fillRect(0, 0, W, H); k.textAlign = 'center'; k.textBaseline = 'middle';
    const n = 26, on = Math.round(rpm * n); // barre de régime
    for (let i = 0; i < n; i++) { k.fillStyle = i < on ? (i > n * 0.84 ? '#ff4438' : i > n * 0.66 ? '#f5cf4a' : '#59c8ff') : '#1b2027'; k.fillRect(26 + i * 17.8, H * 0.1, 13, H * 0.16); }
    k.fillStyle = '#fff'; k.font = `800 ${H * 0.5}px sans-serif`; k.fillText(String(Math.round(kmh)), W * 0.5, H * 0.6);
    k.font = `600 ${H * 0.13}px sans-serif`; k.fillStyle = '#8b95a1'; k.fillText('km/h', W * 0.5, H * 0.91); k.fillText('rapport', W * 0.84, H * 0.91); k.fillText('tr/min', W * 0.16, H * 0.91);
    k.font = `800 ${H * 0.38}px sans-serif`; k.fillStyle = '#59c8ff'; k.fillText(gear, W * 0.84, H * 0.6); k.fillStyle = '#c9d2dc'; k.font = `700 ${H * 0.24}px sans-serif`; k.fillText(String(Math.round(krpm * 10) * 100), W * 0.16, H * 0.62);
    tex.needsUpdate = true;
  };
  draw(0, 'N', 0, 0);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })), draw };
}

// Autoradio : façade à boutons (Citadine) ou écran central ; draw(titre, temps) : titre vide = éteint, le titre long défile
function buildRadio(w, h, knobs) {
  const W = 512, H = Math.round((W * h) / w), tex = canvasTex(W, H, () => {}), k = tex.image.getContext('2d'); let last = null;
  const [x0, y0, lw, lh] = knobs ? [106, 20, 300, 76] : [0, 0, W, H], fs = knobs ? 40 : 46;
  const draw = (title, t) => {
    const f = title ? Math.floor(t * 8) : 0, key = title + '|' + f; if (key === last) return; last = key;
    k.textBaseline = 'middle'; k.fillStyle = knobs ? '#121315' : '#07090c'; k.fillRect(0, 0, W, H);
    if (knobs) { k.fillStyle = '#2e3135'; for (let i = 0; i < 6; i++) k.fillRect(122 + i * 46, 108, 38, 22); for (const x of [54, 458]) { k.beginPath(); k.arc(x, 74, 34, 0, 7); k.fill(); } for (const x of [100, 256, 412]) { k.fillStyle = '#2a2d31'; k.beginPath(); k.arc(x, 196, 40, 0, 7); k.fill(); k.fillStyle = '#e8eaec'; k.fillRect(x - 3, 160, 6, 24); } k.fillStyle = title ? '#0a1a12' : '#0b0e0c'; k.fillRect(x0, y0, lw, lh); }
    k.save(); k.beginPath(); k.rect(x0 + 8, y0, lw - 16, lh); k.clip();
    const y = knobs ? y0 + lh / 2 + 2 : H * 0.66, ink = knobs ? '#7dffb0' : '#fff';
    if (title) {
      k.font = `700 ${fs}px ${knobs ? 'monospace' : 'sans-serif'}`; k.fillStyle = ink;
      const tw = k.measureText(title).width, room = lw - 24;
      if (tw <= room) { k.textAlign = 'center'; k.fillText(title, x0 + lw / 2, y); }
      else { const step = tw + 90, x = x0 + 12 - ((f * 11) % step); k.textAlign = 'left'; k.fillText(title, x, y); k.fillText(title, x + step, y); }
      if (!knobs) for (let i = 0; i < 24; i++) { const v = 0.25 + 0.75 * Math.abs(Math.sin(f * 0.9 + i * 1.7) * Math.cos(f * 0.37 + i * 0.6)); k.fillStyle = i % 3 ? '#59c8ff' : '#F5CF4A'; k.fillRect(28 + i * 19.2, H * 0.4 - v * H * 0.24, 12, v * H * 0.24); }
    } else if (!knobs) { k.font = '700 34px sans-serif'; k.textAlign = 'center'; k.fillStyle = '#39414a'; k.fillText('POMEL FM', W / 2, H / 2); }
    k.restore(); tex.needsUpdate = true;
  };
  draw('', 0);
  const mat = knobs ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.35, roughness: 0.5 }) : new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat), draw };
}

// Tableau de bord de la Citadine : planche, casquette, compteurs à aiguilles, aérateurs, radio
function buildDash(body, w) {
  const g = new THREE.Group(); body.add(g);
  const grain = canvasTex(256, 256, (k, W, H) => { k.fillStyle = '#4a4d52'; k.fillRect(0, 0, W, H); for (let i = 0; i < 9000; i++) { k.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.16)'; k.fillRect(Math.random() * W, Math.random() * H, 2, 2); } });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const plastic = new THREE.MeshStandardMaterial({ map: grain, roughness: 0.82, side: THREE.DoubleSide, envMapIntensity: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.6, side: THREE.DoubleSide });
  // planche : un profil (z depuis le pare-brise, y) tiré sur la largeur, arrondi comme la base du pare-brise
  const prof = [[0, 0.815], [-0.1, 0.835], [-0.21, 0.845], [-0.265, 0.835], [-0.29, 0.8], [-0.285, 0.72], [-0.25, 0.62], [-0.2, 0.42]], X = 0.7, S = 28, pos = [], uv = [], idx = [];
  for (let i = 0; i <= S; i++) for (let j = 0; j < prof.length; j++) {
    const x = -X + (2 * X * i) / S, f = 0.845 - 0.2 * (x / X) ** 2;
    pos.push(x, prof[j][1], j < 2 ? f + prof[j][0] : 0.845 + prof[j][0]); uv.push(x * 4, j * 0.35);
    if (i < S && j < prof.length - 1) { const a = i * prof.length + j, b = a + prof.length; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); pg.computeVertexNormals();
  const add = (geo, mat, x, y, z, parent = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.receiveShadow = true; parent.add(m); return m; };
  add(pg, plastic, 0, 0, 0);
  // bloc compteurs sous sa casquette, tourné vers le conducteur
  const [wx] = w.at, cl = new THREE.Group(); cl.position.set(wx, 0.8, 0.542); cl.rotation.set(0.12, Math.PI, 0); g.add(cl);
  const hood = new THREE.CylinderGeometry(0.178, 0.178, 0.12, 40, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).scale(1, 0.46, 1);
  add(hood, plastic, 0, 0.004, -0.02, cl);
  add(new THREE.PlaneGeometry(0.33, 0.165), dark, 0, -0.005, 0, cl);
  const dials = [buildDial(0.071, 8, 1, 6.5, 'tr/min × 1000'), buildDial(0.071, 220, 20, 999, 'km/h')];
  dials.forEach((d, i) => { d.group.position.set(i ? 0.074 : -0.074, -0.005, 0.002); cl.add(d.group); });
  // aérateurs, radio, boutons, trappe du passager
  const front = (geo, mat, x, y, dz = 0) => { const m = add(geo, mat, x, y, 0.553 - dz); m.rotation.y = Math.PI; return m; };
  const vent = canvasTex(256, 128, (k, W, H) => { k.fillStyle = '#050506'; k.fillRect(0, 0, W, H); for (let i = 0; i < 6; i++) { k.fillStyle = '#34373b'; k.fillRect(8, 10 + i * 20, W - 16, 8); } k.fillStyle = '#4a4e53'; k.fillRect(W / 2 - 6, 6, 12, H - 12); });
  const ventM = new THREE.MeshStandardMaterial({ map: vent, roughness: 0.7 });
  for (const x of [0.6, 0.07, -0.07, -0.6]) front(new THREE.PlaneGeometry(0.115, 0.058), ventM, x, 0.765, 0.002);
  const radio = buildRadio(0.21, 0.105, true); radio.mesh.position.set(0, 0.675, 0.565); radio.mesh.rotation.set(-0.3, Math.PI, 0); g.add(radio.mesh);
  front(new THREE.PlaneGeometry(0.36, 0.004), dark, -0.38, 0.72, 0.004);
  g.traverse((o) => { o.castShadow = false; });
  return { dials, radio };
}

export function mountCockpit(car, cfg, dark) {
  const p = cfg.pov; if (!p) return;
  const w = p.wheel, axis = new THREE.Vector3(0, Math.sin(w.tilt), -Math.cos(w.tilt)); // axe du volant, vers le conducteur
  const holder = new THREE.Group(), turn = new THREE.Group();
  holder.position.set(...w.at); holder.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), axis).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
  car.body.add(holder); holder.add(turn);
  // habitacle peint avec la carrosserie sur le modèle : rendu mat, sinon la planche brille comme le capot
  if (p.matte) cut(car, new THREE.Box3(new THREE.Vector3(...p.matte[0]), new THREE.Vector3(...p.matte[1]))).forEach((m) => { if (m.material.clearcoat) m.material = new THREE.MeshStandardMaterial({ name: m.material.name, map: m.material.map, vertexColors: m.material.vertexColors, side: m.material.side, roughness: 0.85, metalness: 0, envMapIntensity: 0.6 }); });
  const dash = p.dash ? buildDash(car.body, w) : null;
  let dials = dash?.dials, screen = null, radio = dash?.radio;
  const face = (o, [x, y, z], tilt, yaw = 0) => { o.position.set(x, y, z); o.rotation.set(-tilt, Math.PI + yaw, 0, 'YXZ'); car.body.add(o); };
  if (p.dials) { dials = [buildDial(p.dials.r[0], 8, 1, 6.5, 'tr/min × 1000'), buildDial(p.dials.r[1], 260, 20, 999, 'km/h')]; dials.forEach((d, i) => face(d.group, p.dials.at[i], p.dials.tilt)); }
  if (p.radio) { radio = buildRadio(p.radio.w, p.radio.h); radio.mesh.material.color.setHex(dark ? 0x6c6c6c : 0xb0b0b0); face(radio.mesh, p.radio.at, p.radio.tilt, p.radio.yaw); }
  if (p.screen) { // de nuit, écran baissé : pas de halo
    screen = buildScreen(p.screen.w, p.screen.h); screen.mesh.material.color.setHex(dark ? 0x6c6c6c : 0xd0d0d0); face(screen.mesh, p.screen.at, p.screen.tilt); }
  if (!p.dash) { const parts = cutWheel(car, w, axis); car.root.updateMatrixWorld(true); parts.forEach((m) => (w.make ? m.removeFromParent() : turn.attach(m))); }
  if (w.make) turn.add(buildWheel(w.make, w.accent));
  // caches sur les noms de modèle : [x, y, z, largeur, hauteur] ; au moyeu du volant : [rayon, avancée]
  const cover = new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.55 });
  if (p.cap) { const m = new THREE.Mesh(new THREE.CylinderGeometry(p.cap[0], p.cap[0] * 1.06, 0.008, 40).rotateX(Math.PI / 2), cover); m.position.z = p.cap[1]; turn.add(m); }
  if (p.plate) { const [x, y, z, l, h] = p.plate, m = new THREE.Mesh(new THREE.BoxGeometry(l, h, 0.006), cover); m.position.set(x, y, z); car.body.add(m); }
  // pièces retirées dans cette vue : vitres (teintées ou opaques), pilote du modèle
  const hidden = [], mirrors = new Set(); // rétroviseurs : le ciel s'y reflète, adouci dans cette vue pour ne pas éblouir
  car.model.traverse((o) => { if (!o.isMesh || !o.visible) return; if (/mirror/i.test(o.material.name) && o.material.metalness > 0.9) mirrors.add(o.material); const n = [].concat(o.material).map((m) => m?.name || '').join(' '); if ((GLASS.test(n) && !NOT_GLASS.test(n)) || p.hide?.test(o.name)) hidden.push(o); });
  let on = false;
  car.pov = {
    eye: new THREE.Vector3(...p.eye), light: p.light || 1,
    show(v) { if (v !== on) { on = v; hidden.forEach((o) => { o.visible = !v; }); mirrors.forEach((m) => { m.color.setHex(v ? 0x6e747a : 0xffffff); m.roughness = v ? 0.3 : 0; }); } },
    radio(title, t) { if (on) radio?.draw(title, t); },
    // steer : braquage des roues (rad) ; rpm : 0 à 1 ; gear : rapport affiché ; kmh ; krpm : milliers de tours
    update(steer, rpm, gear, kmh, krpm) {
      if (!on) return;
      turn.rotation.z = steer * 5;
      if (dials) { dials[0].set(krpm); dials[1].set(kmh); }
      screen?.draw(rpm, gear, kmh, krpm);
    },
  };
}
