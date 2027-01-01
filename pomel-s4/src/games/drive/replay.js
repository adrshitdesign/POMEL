// Ralenti télé de fin de partie : la partie est enregistrée 20 fois par seconde, puis on rejoue son meilleur moment
// au bord de la piste, au ralenti. Le ralenti remplit l'état de la voiture (st), le reste du jeu l'affiche comme d'habitude.
const HZ = 0.05, LEN = 3.4, SLOW = 0.55, KEYS = ['x', 'z', 'vx', 'vz', 'vl', 'steer', 'pitch', 'roll', 'slip', 'along', 'rpmN', 'erpm', 'twirl'];
const lerp = (a, b, k) => a + (b - a) * k, turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

// calm (« animations réduites ») : caméra fixe seulement, pas de mouvement autour de la voiture
export function createReplay(track, calm = false) {
  const { P, NR, T, roadY } = track, N = P.length; let F = [], acc = 0, q = null;
  return {
    get on() { return !!q; },
    reset() { F = []; acc = 0; q = null; },
    // w : ce que vaut l'instant (points gagnés, choc, barrage…) ; actors : la Brigade, si elle est là
    rec(dt, st, w, actors) {
      if ((acc += dt) < HZ) { if (w && F.length) F[F.length - 1].w += w; return; }
      acc -= HZ; const f = { w: w || 0, idx: st.idx, head: st.head, a: actors?.() || null }; for (const k of KEYS) f[k] = +(st[k] || 0); F.push(f);
    },
    // choisit le moment : le plus fort, ou la toute fin (last)
    play(last = false) {
      const n = Math.round(LEN / HZ); if (F.length < n + 4) return false;
      let from = F.length - n - 1;
      if (!last) { let sum = 0, best = -1; for (let i = 0; i < F.length; i++) { sum += F[i].w; if (i >= n) sum -= F[i - n].w; if (i >= n && sum > best) { best = sum; from = Math.min(F.length - n - 1, Math.max(0, i - n + 5)); } } }
      const m = F[Math.min(F.length - 1, from + Math.round(n * 0.34))], i = (m.idx + 14) % N, off = (m.x - P[i].x) * NR[i].x + (m.z - P[i].z) * NR[i].z, s = off > 0 ? -1 : 1; // caméra du côté opposé à la voiture
      q = { from, n, t: 0, cam: [P[i].x + NR[i].x * s * 8.3, roadY(i, P[i].x, P[i].z) + 1.9, P[i].z + NR[i].z * s * 8.3], side: s }; return true;
    },
    stop() { q = null; },
    // avance le ralenti ; renvoie null à la fin, sinon { f (progression 0-1), actors }
    step(dt, st) {
      q.t += (dt * SLOW) / HZ; if (q.t >= q.n - 1) { q = null; return null; }
      const i = q.from + Math.floor(q.t), k = q.t % 1, A = F[i], B = F[Math.min(F.length - 1, i + 1)], far = Math.hypot(B.x - A.x, B.z - A.z) > 8;
      for (const x of KEYS) st[x] = far ? A[x] : lerp(A[x], B[x], k); st.head = turn(A.head, B.head, k); st.idx = A.idx;
      const mix = (a, b) => (b && Math.hypot(b.x - a.x, b.z - a.z) < 8 ? { ...a, x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), head: turn(a.head, b.head, k) } : a);
      const act = A.a && { cars: A.a.cars.map((c) => mix(c, B.a?.cars.find((d) => d.id === c.id))), blocks: A.a.blocks.map((b) => ({ ...b, parked: b.parked.map((c, j) => mix(c, B.a?.blocks.find((d) => d.id === b.id)?.parked[j])) })), items: A.a.items };
      return { f: q.t / q.n, actors: act };
    },
    // première moitié : caméra fixe au bord de la piste, au téléobjectif ; seconde : caméra basse qui recule devant la voiture
    camera(camera, st) {
      const y = roadY(st.idx, st.x, st.z), f = q.t / q.n;
      if (calm || f < 0.55) { camera.position.set(...q.cam); const d = Math.hypot(st.x - q.cam[0], st.z - q.cam[2]); camera.fov = Math.max(20, Math.min(62, 330 / Math.max(5, d))); camera.lookAt(st.x, y + 0.7, st.z); }
      else { const a = Math.atan2(st.vx, st.vz) + q.side * (0.5 + (f - 0.55) * 1.1), R = 6.2; const x = st.x + Math.sin(a) * R, z = st.z + Math.cos(a) * R, i = st.idx, off = (x - P[i].x) * NR[i].x + (z - P[i].z) * NR[i].z, over = Math.max(0, Math.abs(off) - 7) * Math.sign(off); camera.position.set(x - NR[i].x * over, y + 0.85, z - NR[i].z * over); camera.fov = 46; camera.lookAt(st.x, y + 0.65, st.z); }
      camera.updateProjectionMatrix();
    },
  };
}
