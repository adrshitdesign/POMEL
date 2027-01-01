// Son de Pomel Drive, synthétisé en direct (Web Audio, rien à télécharger).
// Moteur : chaque explosion de chaque cylindre est une impulsion de pression (ordre d'allumage, petites
// différences entre cylindres : c'est ce qui donne le grondement d'un V8 ou le grain d'un 4 cylindres), plus le
// souffle des gaz. Le tout passe dans un « échappement » (résonances, silencieux qui s'ouvre avec la charge) et
// une « admission » (souffle qui monte avec les tours). Le régime et la charge viennent de la physique
// (physics.js) : rupteur, passages de rapport, frein moteur, pétarades au lever de pied, turbo qui siffle et
// soupape de décharge. Autour : crissement des pneus, roulement, vibreurs, vent, chocs.
const WORKLET = `
class PomelEngine extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'rpm', defaultValue: 900, minValue: 0, maxValue: 12000 },
      { name: 'load', defaultValue: 0, minValue: -1, maxValue: 2, automationRate: 'k-rate' },
      { name: 'crackle', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }
  constructor(o) {
    super();
    const p = o.processorOptions;
    this.cyl = p.cyl; this.pat = p.pattern; this.rough = p.rough; this.width = p.width;
    this.ph = 0; this.slot = 0; this.seed = 1234567;
    this.age = new Float32Array(this.cyl).fill(1); this.amp = new Float32Array(this.cyl);
    this.hp = 0; this.hpx = 0; this.pop = 0; this.popAge = 1;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  process(_, outs, P) {
    const out = outs[0], ex0 = out[0], in0 = out[1] || out[0], n = ex0.length, dt = 1 / sampleRate;
    const load = P.load[0], lp = Math.max(0, Math.min(1.3, load)), cr = P.crackle[0], R = P.rpm;
    for (let i = 0; i < n; i++) {
      const rpm = R.length > 1 ? R[i] : R[0], fc = rpm / 120; // cycle à 4 temps = 2 tours
      this.ph += fc * dt; if (this.ph >= 1) this.ph -= 1;
      const slot = Math.floor(this.ph * this.cyl);
      if (slot !== this.slot) { // explosion du cylindre suivant dans l'ordre d'allumage
        this.slot = slot;
        this.amp[slot] = this.pat[slot] * (1 + (this.rnd() - 0.5) * this.rough) * (0.3 + 0.7 * lp);
        this.age[slot] = 0;
        if (cr > 0 && this.rnd() < cr * 0.16) { this.pop = 1.5 + this.rnd() * 2.5; this.popAge = 0; } // pétarade
      }
      const ff = fc * this.cyl, tau = Math.min(0.006, Math.max(0.00045, this.width / Math.max(ff, 1)));
      let env = 0;
      for (let c = 0; c < this.cyl; c++) {
        const t = this.age[c];
        if (t < tau * 9) { const x = t / tau; env += this.amp[c] * x * Math.exp(1 - x); }
        this.age[c] = t + dt;
      }
      const w = this.rnd() * 2 - 1;
      let ex = env + w * env * (0.3 + 0.4 * lp);
      if (this.popAge < 0.04) { ex += this.pop * Math.exp(-this.popAge / 0.005) * (0.7 * w + 0.3); this.popAge += dt; }
      const y = ex - this.hpx + 0.996 * this.hp; this.hpx = ex; this.hp = y; // sans composante continue
      ex0[i] = y;
      in0[i] = w * (0.12 + 0.88 * lp) * (0.5 + 0.5 * Math.min(1.5, env));
    }
    return true;
  }
}
registerProcessor('pomel-engine', PomelEngine);
`;

// Caractère de chaque moteur : cylindres et ordre d'allumage (amplitudes), grain, résonances d'échappement
// [fréquence, Q, gain dB], silencieux (coupure), saturation, admission, turbo, pétarades
const PROFILES = {
  citadine: { cyl: 4, pattern: [1, 0.9, 1.08, 0.94], rough: 0.14, width: 0.17, res: [[125, 1.2, 5], [480, 2.2, 4], [1650, 3, 3]], lp: 2600, drive: 2.4, intake: 0.6, turbo: 0, crackle: 0.55, gain: 1 },
  familiale: { cyl: 4, pattern: [1, 0.96, 1.03, 0.97], rough: 0.06, width: 0.24, res: [[95, 1, 4], [340, 1.5, 2]], lp: 1100, drive: 1.4, intake: 0.25, turbo: 0.6, crackle: 0, gain: 0.85 },
  compacte: { cyl: 4, pattern: [1, 0.93, 1.05, 0.95], rough: 0.1, width: 0.2, res: [[105, 1.2, 5], [420, 2, 4], [1300, 2.5, 2]], lp: 1900, drive: 2, intake: 0.4, turbo: 1, crackle: 0.85, gain: 1 },
  championne: { cyl: 10, pattern: [1, 0.9, 1.06, 0.93, 1.04, 0.9, 1.05, 0.94, 1.02, 0.92], rough: 0.09, width: 0.17, res: [[120, 1.1, 6], [520, 2.2, 4], [1900, 2.8, 3]], lp: 3000, drive: 2.3, intake: 0.55, turbo: 0, crackle: 0.9, gain: 0.95 },
  limousine: { cyl: 8, pattern: [1, 0.97, 1.02, 0.98, 1.01, 0.96, 1, 0.99], rough: 0.05, width: 0.22, res: [[68, 1, 6], [250, 1.4, 3]], lp: 850, drive: 1.3, intake: 0.2, turbo: 0, crackle: 0, gain: 0.95 },
  jdm: { cyl: 8, pattern: [1, 0.62, 1.2, 0.7, 1.1, 0.6, 1.16, 0.74], rough: 0.12, width: 0.2, res: [[82, 1.1, 7], [330, 1.8, 4], [1150, 2.4, 3]], lp: 2100, drive: 2.5, intake: 0.45, turbo: 0, crackle: 1, gain: 1.05 },
};

export function createDriveAudio() {
  let ac = null, out = null, master = null, bus = null, vol = null, solo = null, eng = null, amb = null, prof = PROFILES.citadine, carId = null, workletOk = null;
  let crackT = 0, lastThr = 0, lastT = 0;
  const noiseBuf = () => {
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  };
  let NB = null;
  const noise = () => { const s = ac.createBufferSource(); s.buffer = NB; s.loop = true; s.start(0, Math.random() * 2); return s; };
  const filt = (type, f, q = 1, g = 0) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = g; return b; };
  const gain = (v = 0) => { const g = ac.createGain(); g.gain.value = v; return g; };
  const shaper = (k) => {
    const ws = ac.createWaveShaper(), c = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) { const x = (i / 1023) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
    ws.curve = c; ws.oversample = '2x'; return ws;
  };

  // Volumes des voies (0 à 1) ; solo : une seule voie, pour l'écouter pendant qu'on la règle
  function mix(smooth = 0.03) {
    if (!ac || !vol) return;
    const set = (g, x) => (smooth ? g.gain.setTargetAtTime(x, ac.currentTime, smooth) : (g.gain.value = x));
    set(master, vol.master);
    for (const k in bus) { const c = k === 'beep' ? 'fx' : k; set(bus[k], solo && solo !== c ? 0 : vol[c]); }
  }

  // Pneus, route, vent : ne dépendent pas de la voiture
  function buildAmbient() {
    const sq = gain(), sq1 = filt('bandpass', 820, 14), sq2 = filt('bandpass', 1450, 10), sqn = noise();
    sqn.connect(sq1).connect(sq); sqn.connect(sq2).connect(sq); sq.connect(bus.tyres);
    const scrub = gain(), scn = noise(); scn.connect(filt('lowpass', 650, 0.7)).connect(scrub).connect(bus.tyres);
    const road = gain(), rdn = noise(); rdn.connect(filt('lowpass', 150, 0.8)).connect(road).connect(bus.road);
    const curbO = ac.createOscillator(), curbG = gain(); curbO.type = 'square'; curbO.frequency.value = 30; curbO.connect(filt('lowpass', 260, 1)).connect(curbG).connect(bus.road); curbO.start();
    const wind = gain(), wn = noise(), wf = filt('bandpass', 900, 0.6); wn.connect(wf).connect(wind).connect(bus.road);
    return { sq, sq1, sq2, scrub, road, curbO, curbG, wind, wf };
  }

  function buildEngine() {
    if (eng) { try { eng.node.disconnect(); eng.mix.disconnect(); eng.turboO?.stop(); } catch {} eng = null; }
    const p = prof, mix = gain(p.gain);
    mix.connect(bus.engine);
    let node, rpmP, loadP, crP;
    if (workletOk) {
      node = new AudioWorkletNode(ac, 'pomel-engine', { numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { cyl: p.cyl, pattern: p.pattern, rough: p.rough, width: p.width } });
      rpmP = node.parameters.get('rpm'); loadP = node.parameters.get('load'); crP = node.parameters.get('crackle');
    } else { // navigateur sans AudioWorklet : version simple à oscillateur
      node = ac.createOscillator(); node.type = 'sawtooth'; node.start();
    }
    // échappement : saturation, résonances, silencieux
    const split = ac.createChannelSplitter(2), pre = gain(0.9), ws = shaper(p.drive), lpF = filt('lowpass', p.lp, 0.8), exG = gain(1);
    node.connect(split);
    split.connect(pre, 0);
    let chain = pre.connect(ws);
    for (const [f, q, g] of p.res) { const b = filt('peaking', f, q, g); chain = chain.connect(b); }
    chain.connect(lpF).connect(exG).connect(mix);
    // admission : souffle filtré qui suit le régime
    const inBP = filt('bandpass', 600, 1.4), inG = gain(0);
    if (workletOk) split.connect(inBP, 1); inBP.connect(inG).connect(mix);
    // turbo : sifflement et soupape de décharge
    let turboO = null, turboG = null, bovG = null;
    if (p.turbo) {
      turboO = ac.createOscillator(); turboO.type = 'sine'; turboG = gain(); turboO.connect(turboG).connect(mix); turboO.start();
      bovG = gain(); noise().connect(filt('highpass', 1800, 0.7)).connect(filt('peaking', 3200, 2, 6)).connect(bovG).connect(mix);
    }
    eng = { node, mix, rpmP, loadP, crP, lpF, exG, inBP, inG, turboO, turboG, bovG };
  }

  return {
    get ac() { return ac; },
    get worklet() { return workletOk; },
    // à appeler sur un geste du joueur (sinon le navigateur bloque le son)
    start(id) {
      if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
      try {
        ac = new AudioContext(); NB = noiseBuf();
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.15;
        out = gain(0); master = gain(1); out.connect(comp).connect(master).connect(ac.destination);
        bus = { engine: gain(1), tyres: gain(1), road: gain(1), fx: gain(1), beep: gain(1) }; // une voie par curseur (mixer.js) ; les bips évitent le compresseur
        for (const k of ['engine', 'tyres', 'road', 'fx']) bus[k].connect(out); bus.beep.connect(master);
        mix(0);
        amb = buildAmbient();
        carId = id; prof = PROFILES[id] || PROFILES.citadine;
        if (ac.audioWorklet) {
          const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
          ac.audioWorklet.addModule(url).then(() => { workletOk = true; buildEngine(); }).catch(() => { workletOk = false; buildEngine(); });
        } else { workletOk = false; buildEngine(); }
      } catch { ac = null; }
    },
    volumes(v) { vol = v; mix(); },
    solo(k) { solo = k; mix(); },
    setCar(id) {
      if (id === carId) return;
      carId = id; prof = PROFILES[id] || PROFILES.citadine;
      if (ac && workletOk != null) buildEngine();
    },
    // s : { on, rpm (tr/min), rpmN (0-1), load, thr, boost, speed (m/s), slip, spin, curb, hand }
    update(s) {
      if (!ac || !amb) return;
      const t = ac.currentTime, dtt = Math.min(0.1, t - lastT || 0.016); lastT = t;
      out.gain.setTargetAtTime(s.on ? (s.duck ? 0.27 : 0.42) : 0, t, 0.08); // duck : autoradio allumée dans l'habitacle
      const v = Math.abs(s.speed), rn = Math.max(0, Math.min(1.05, s.rpmN));
      if (eng) {
        const lp = Math.max(0, Math.min(1.3, s.load));
        // lever de pied à haut régime : pétarades (et soupape de décharge sur les turbos)
        if (lastThr > 0.5 && s.thr < 0.1 && rn > 0.5) {
          crackT = 0.9;
          if (eng.bovG && s.boost > 0.35) { eng.bovG.gain.cancelScheduledValues(t); eng.bovG.gain.setValueAtTime(0.05 * prof.turbo * s.boost, t); eng.bovG.gain.exponentialRampToValueAtTime(0.0005, t + 0.45); }
        }
        lastThr = s.thr; crackT = Math.max(0, crackT - dtt);
        if (eng.rpmP) {
          eng.rpmP.setTargetAtTime(Math.max(300, s.rpm), t, 0.012);
          eng.loadP.setTargetAtTime(s.load, t, 0.02);
          eng.crP.setTargetAtTime(prof.crackle * (crackT / 0.9) * (rn > 0.35 ? 1 : 0), t, 0.02);
        } else eng.node.frequency.setTargetAtTime((s.rpm / 120) * prof.cyl, t, 0.02);
        // le silencieux s'ouvre avec la charge et les tours ; à la décélération le son se ferme
        eng.lpF.frequency.setTargetAtTime(prof.lp * (0.45 + 0.75 * lp) * (0.65 + 0.7 * rn), t, 0.03);
        eng.exG.gain.setTargetAtTime(0.55 + 0.45 * Math.min(1, lp + 0.2) , t, 0.03);
        eng.inBP.frequency.setTargetAtTime(350 + rn * 2200, t, 0.03);
        eng.inG.gain.setTargetAtTime(prof.intake * (0.1 + 0.9 * lp) * (0.2 + rn) * 0.6, t, 0.03);
        if (eng.turboO) {
          eng.turboO.frequency.setTargetAtTime(2200 + s.boost * 5200 + rn * 900, t, 0.05);
          eng.turboG.gain.setTargetAtTime(0.006 * prof.turbo * s.boost * s.boost, t, 0.05);
        }
      }
      // pneus : crissement (glisse au-delà du pic d'adhérence, patinage, blocage)
      const sl = Math.max(0, Math.min(1, (s.slip - 0.1) * 5)), spin = Math.min(1, s.spin || 0);
      const squeal = v > 3 ? Math.max(sl, spin * 0.8) : 0;
      amb.sq.gain.setTargetAtTime(squeal * 0.5, t, 0.05);
      amb.sq1.frequency.setTargetAtTime(760 + sl * 160 + v * 1.5, t, 0.08);
      amb.sq2.frequency.setTargetAtTime(1350 + sl * 260, t, 0.08);
      amb.scrub.gain.setTargetAtTime(squeal * 0.25 * Math.min(1, v / 15), t, 0.05);
      // roulement, vibreurs, vent
      amb.road.gain.setTargetAtTime(Math.min(1, v / 45) * 0.32, t, 0.1);
      amb.curbO.frequency.setTargetAtTime(Math.max(8, v / 0.6), t, 0.05);
      amb.curbG.gain.setTargetAtTime(s.curb && v > 5 ? 0.12 : 0, t, 0.03);
      amb.wind.gain.setTargetAtTime(Math.min(1, (v / 60) ** 2) * 0.22, t, 0.2);
      amb.wf.frequency.setTargetAtTime(500 + v * 14, t, 0.2);
    },
    // passage de rapport : petit claquement mécanique
    clunk() {
      if (!ac || !out) return;
      const t = ac.currentTime, s = noise(), g = gain(0);
      s.connect(filt('bandpass', 260, 2)).connect(g).connect(bus.fx);
      g.gain.setValueAtTime(0.18, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); s.stop(t + 0.1);
    },
    // choc contre le muret
    thump(v) {
      if (!ac || !out) return;
      const t = ac.currentTime, k = Math.min(1, v / 18);
      const o = ac.createOscillator(), og = gain(0); o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      o.connect(og).connect(bus.fx); og.gain.setValueAtTime(0.9 * k, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.3); o.start(t); o.stop(t + 0.32);
      const s = noise(), sg = gain(0); s.connect(filt('lowpass', 900, 0.7)).connect(sg).connect(bus.fx);
      sg.gain.setValueAtTime(0.7 * k, t); sg.gain.exponentialRampToValueAtTime(0.001, t + 0.22); s.stop(t + 0.25);
      const m = noise(), mg = gain(0); m.connect(filt('bandpass', 2400, 3)).connect(mg).connect(bus.fx); // tôle
      mg.gain.setValueAtTime(0.25 * k, t); mg.gain.exponentialRampToValueAtTime(0.001, t + 0.12); m.stop(t + 0.15);
    },
    // pluie (0 à 1), tonnerre, carillon du haut-parleur, klaxon des voitures de service
    rain(k) {
      if (!ac || !out) return;
      if (!this.rn) { if (!k) return; this.rn = gain(0); noise().connect(filt('bandpass', 2600, 0.5)).connect(this.rn).connect(bus.road); }
      this.rn.gain.setTargetAtTime(k * 0.13, ac.currentTime, 0.4);
    },
    thunder(wait = 1) {
      if (!ac || !out) return;
      const t = ac.currentTime + wait, s = noise(), g = gain(0), f = filt('lowpass', 420, 0.6);
      s.connect(f).connect(g).connect(bus.fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1, t + 0.07); g.gain.exponentialRampToValueAtTime(0.35, t + 0.5); g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
      f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(70, t + 2.8); s.stop(t + 3.4);
    },
    chime() {
      if (!ac || !out) return;
      [[523, 0], [784, 0.2], [659, 0.4]].forEach(([f, d]) => { const t = ac.currentTime + d, o = ac.createOscillator(), g = gain(0); o.type = 'triangle'; o.frequency.value = f; o.connect(filt('bandpass', 900, 0.7)).connect(g).connect(bus.fx); g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.start(t); o.stop(t + 0.55); });
    },
    horn(v = 1) {
      if (!ac || !out) return;
      for (const f of [392, 494]) { const t = ac.currentTime, o = ac.createOscillator(), g = gain(0); o.type = 'sawtooth'; o.frequency.value = f; o.connect(filt('lowpass', 1500, 0.8)).connect(g).connect(bus.fx); g.gain.setValueAtTime(0.09 * v, t); g.gain.setValueAtTime(0.09 * v, t + 0.22); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32); o.start(t); o.stop(t + 0.35); }
    },
    // klaxons du garage ; v : volume (0 à 1, baisse avec la distance)
    honk(id, v = 1) {
      if (!ac || !out || !(v > 0.02)) return; const t0 = ac.currentTime;
      const note = (type, f, at, d, vol, { f2 = f, lp = 2600, q = 0.7, bp = 0, att = 0.008 } = {}) => { const o = ac.createOscillator(), g = gain(0), t = t0 + at; o.type = type; o.frequency.setValueAtTime(f, t); if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(filt(bp ? 'bandpass' : 'lowpass', bp || lp, q)).connect(g).connect(bus.fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * v, t + att); g.gain.setValueAtTime(vol * v, t + d * 0.7); g.gain.exponentialRampToValueAtTime(0.0008, t + d); o.start(t); o.stop(t + d + 0.03); };
      if (id === 'canard') for (const at of [0, 0.24]) { note('sawtooth', 330, at, 0.17, 0.5, { f2: 215, bp: 1150, q: 3.2 }); note('square', 332, at, 0.15, 0.16, { f2: 210, bp: 2300, q: 4 }); }
      else if (id === 'telephone') for (const r of [0, 0.62]) for (let i = 0; i < 11; i++) { note('sine', i % 2 ? 1480 : 1180, r + i * 0.04, 0.075, 0.2, { lp: 6000, att: 0.002 }); note('sine', i % 2 ? 3700 : 2960, r + i * 0.04, 0.05, 0.07, { lp: 8000, att: 0.002 }); }
      else if (id === 'ascenseur') { for (const [f, a] of [[1318, 0.3], [2637, 0.1], [3951, 0.05]]) note('sine', f, 0, 1.5, a, { lp: 9000, att: 0.003 }); note('sine', 1046, 0.34, 1.6, 0.26, { lp: 9000, att: 0.003 }); }
      else if (id === 'trompette') [[392, 0, 0.11], [523, 0.13, 0.11], [659, 0.26, 0.11], [784, 0.39, 0.2], [659, 0.61, 0.11], [784, 0.74, 0.45]].forEach(([f, a, d]) => { note('sawtooth', f, a, d, 0.16, { lp: 2300, att: 0.018 }); note('square', f * 1.003, a, d, 0.05, { lp: 3200, att: 0.018 }); });
      else if (id === 'camion') for (const f of [147, 185, 220, 294]) note('sawtooth', f, 0, 0.95, 0.13, { lp: 1100, att: 0.05 });
      else if (id === 'modem') { [[1200, 0, 0.16], [2200, 0.17, 0.16], [1200, 0.34, 0.1], [2400, 0.45, 0.3], [980, 0.76, 0.18], [1650, 0.95, 0.24]].forEach(([f, a, d]) => note('square', f, a, d, 0.06, { lp: 4200 })); const n = noise(), g = gain(0); n.connect(filt('bandpass', 1900, 1.1)).connect(g).connect(bus.fx); g.gain.setValueAtTime(0, t0 + 1.15); g.gain.linearRampToValueAtTime(0.22 * v, t0 + 1.2); g.gain.setValueAtTime(0.22 * v, t0 + 1.7); g.gain.linearRampToValueAtTime(0, t0 + 1.82); n.stop(t0 + 1.9); }
      else this.horn(v * 1.15);
    },
    // bips du compte à rebours (direct, hors compresseur)
    beep(f, d) {
      if (!ac) return;
      const t = ac.currentTime, o = ac.createOscillator(), g = gain(0);
      o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g).connect(bus.beep); o.start(t); o.stop(t + d + 0.02);
    },
    close() { try { ac?.close(); } catch {} ac = null; },
  };
}
