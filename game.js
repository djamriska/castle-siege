// Castle Siege: the rules. Every number worth tuning is in SETTINGS.
import { Base, clock, rand, pick } from './kit/base.js';
export const SETTINGS = { briefSeconds: 25, practiceSeconds: 45, aimSeconds: 30, flySeconds: 7, calmRounds: 2, roundsPerJob: 2, gravity: 10, speedMin: 8, speedMax: 28, windMax: 1.4, pointsPerBlock: 10, pointsPerStanding: 5 };
export const B = 1.2, HEIGHTS = [6, 4, 4, 5, 4, 4, 6], DEEP = 2;                  // block size and castle shape
export const AMMO = { boulder: ['Boulder', 'One big hit'], cluster: ['Scattershot', 'Five small stones, easier to land'], fire: ['Fire pot', 'Wide blast, patchy damage'] };
// What each job is called on the phone, and what it does.
export const JOBS = {
  angle: ['Angle', '45° goes furthest. Higher goes up and over. Lower goes flat and fast.'],
  power: ['Power', 'How hard it throws. More power goes further.'],
  ammo: ['Ammo', 'Choose what to throw.'], target: ['Target', 'Choose which castle to hit.'],
  shield: ['Shield', 'Guess where they will hit you. The shield stops most of the damage there.'],
};
const SIDES = ['Left', 'Middle', 'Right'], side = i => i <= 1 ? 0 : i <= 4 ? 1 : 2;

export class Game extends Base {
  constructor() { super([['Red Keep', '#c43d2b'], ['Violet Tower', '#7a4fd0'], ['Green Hold', '#1d8050'], ['Blue Fort', '#2467c0']]); this.opts.rounds = 6; }
  howto = 'Knock down the other castles. Your team shares one catapult, and each phone controls a different part of it. Set your part, tap ready, and watch where the shot lands. Then fix your aim and fire again. The first shot is just practice.';
  begin() {
    const N = this.teams.size, r = N === 2 ? 20 : N === 3 ? 20 : 23; let k = 0;
    for (const T of this.teams.values()) {
      const a = N === 2 ? Math.PI * k : Math.PI * (2 * k / N + (N === 4 ? .25 : .5)); k++;
      T.pos = [Math.cos(a) * r, Math.sin(a) * r]; T.fwd = [-Math.cos(a), -Math.sin(a)]; T.blocks = [];
      HEIGHTS.forEach((h, i) => { for (let j = 0; j < DEEP; j++) T.blocks.push(Array(h).fill(1)); });
      Object.assign(T, { set: { angle: 45, power: 35, ammo: 'boulder', shield: 1, target: null }, knocked: 0, ready: new Set(), report: '', tip: '', last: null });
    }
    this.round = -1; this.wind = [0, 0]; this.shots = []; this.stage = 'brief'; this.since = clock(); this.until = this.since + SETTINGS.briefSeconds;      // round 0 is the practice shot
    for (const T of this.teams.values()) T.set.target = pick(this.foes(T))?.t ?? null;
  }
  standing(T) { return T.blocks.reduce((s, c) => s + c.length, 0); }
  foes(T) { const f = [...this.teams.values()].filter(x => x !== T), up = f.filter(x => this.standing(x)); return up.length ? up : f; }
  roles() { return this.teams.size > 2 ? ['angle', 'power', 'ammo', 'target', 'shield'] : ['angle', 'power', 'ammo', 'shield']; }
  practice() { return this.round === 0; }
  shift(r = this.round) { return Math.floor(Math.max(0, r - 1) / SETTINGS.roundsPerJob); }      // jobs stay put for a couple of rounds, then swap
  swapped() { return this.round > 1 && this.shift() !== this.shift(this.round - 1); }
  jobs(T, pid) { const m = this.members(T.t, true), l = m.length ? m : this.members(T.t), i = l.indexOf(pid); return i < 0 ? [] : this.roles().filter((_, k) => (k + this.shift()) % l.length === i); }
  next() {
    if (++this.round > this.opts.rounds) return this.end(); const a = rand(0, 6.28), w = this.round <= SETTINGS.calmRounds ? 0 : rand(.3, SETTINGS.windMax); this.wind = [Math.cos(a) * w, Math.sin(a) * w];
    this.stage = 'aim'; this.since = clock(); this.until = this.since + (this.practice() ? SETTINGS.practiceSeconds : SETTINGS.aimSeconds); this.shots = [];
    for (const T of this.teams.values()) { T.ready = new Set(); const f = this.foes(T); if (!f.some(x => x.t === T.set.target)) T.set.target = pick(f)?.t ?? null; }
    this.event('horn');
  }
  // World position of a block: column i (across), row j (deep), height h.
  at(T, i, j, h) { const [fx, fz] = T.fwd, across = (i - (HEIGHTS.length - 1) / 2) * B, deep = (j - (DEEP - 1) / 2) * B; return [T.pos[0] - fz * across - fx * deep, (h + .5) * B, T.pos[1] + fx * across - fz * deep]; }
  gun(T) { return [T.pos[0] + T.fwd[0] * 4.5, 1.8, T.pos[1] + T.fwd[1] * 4.5]; }
  fly(T, ang, pow, turn = 0) {
    const S = SETTINGS, foe = this.teams.get(T.set.target), p = this.gun(T); let dx = foe.pos[0] - p[0], dz = foe.pos[1] - p[2]; const dist = Math.hypot(dx, dz), a0 = Math.atan2(dz, dx) + turn; dx = Math.cos(a0); dz = Math.sin(a0);
    const v = S.speedMin + (S.speedMax - S.speedMin) * pow / 100, a = ang * Math.PI / 180, V = [dx * v * Math.cos(a), v * Math.sin(a), dz * v * Math.cos(a)];
    const along = this.wind[0] * dx + this.wind[1] * dz, cross = -this.wind[0] * dz + this.wind[1] * dx, wx = dx * along - dz * cross * .3, wz = dz * along + dx * cross * .3, path = [[...p]], dt = .02; let hit = null, t = 0;
    const tx = p[0], tz = p[2];
    while (t < 6.5) {
      V[0] += wx * dt; V[2] += wz * dt; V[1] -= S.gravity * dt; for (let k = 0; k < 3; k++) p[k] += V[k] * dt; t += dt; if (Math.round(t / dt) % 2 === 0) path.push([...p]);
      for (const E of this.teams.values()) { if (E === T) continue; const rx = p[0] - E.pos[0], rz = p[2] - E.pos[1]; if (Math.hypot(rx, rz) > 6) continue; const ac = -rx * E.fwd[1] + rz * E.fwd[0], de = -(rx * E.fwd[0] + rz * E.fwd[1]), i = Math.round(ac / B + (HEIGHTS.length - 1) / 2), j = Math.round(de / B + (DEEP - 1) / 2); if (i >= 0 && i < HEIGHTS.length && j >= 0 && j < DEEP && p[1] < E.blocks[i * DEEP + j].length * B + .25) { hit = E.t; break; } }
      if (hit !== null || p[1] <= 0) break;
    }
    path.push([...p]); return { path, t, end: [...p], hit, miss: (p[0] - tx) * dx + (p[2] - tz) * dz - dist };
  }
  fire() {
    this.stage = 'fly'; this.since = clock(); this.until = this.since + SETTINGS.flySeconds; this.event('whoosh');
    for (const T of this.teams.values()) {
      if (T.set.target === null) continue; const { angle, power, ammo } = T.set, n = ammo === 'cluster' ? 5 : 1; T.volley = 0;
      for (let k = 0; k < n; k++) { const s = n === 1 ? this.fly(T, angle, power) : this.fly(T, angle + (k - 2) * 1.3, power + rand(-2.5, 2.5), (k - 2) * .035); this.shots.push({ ...s, from: T.t, ammo, at: this.since + .5 + k * .07, done: false, main: k === (n >> 1) }); }
      const m = this.shots.filter(s => s.from === T.t).find(s => s.main), d = Math.round(Math.abs(m.miss)); T.last = { path: m.path, end: m.end, hit: m.hit !== null }; T.tip = m.hit !== null ? 'Same again, or aim for a taller part.' : m.miss < 0 ? (T.set.angle > 58 || T.set.angle < 32 ? 'Move the angle closer to 45°, or add power.' : 'Add power.') : 'Use less power.';
      T.report = m.hit !== null ? '' : d < 2 ? 'Just missed' : m.miss < 0 ? `${d} yards short` : `${d} yards too far`;
    }
  }
  blast(s) {
    s.done = true; const A = this.teams.get(s.from), E = s.hit !== null && this.teams.get(s.hit); s.gone = [];
    if (!E) { this.event('hit'); return; }
    if (this.practice()) { A.report = 'Hit! Good practice'; this.event('boom'); return; }      // practice shots do no damage
    const R = { boulder: 1.95, cluster: 1.15, fire: 2.7 }[s.ammo], cap = { boulder: 8, cluster: 2, fire: 20 }[s.ammo], near = [];
    HEIGHTS.forEach((_, i) => { for (let j = 0; j < DEEP; j++) E.blocks[i * DEEP + j].forEach((_, h) => { const q = this.at(E, i, j, h), d = Math.hypot(q[0] - s.end[0], q[1] - s.end[1], q[2] - s.end[2]); if (d < R + .5) near.push({ i, j, h, d, q }); }); });
    near.sort((a, b) => a.d - b.d); let n = 0;
    for (const x of near) { if (n >= cap) break; if (s.ammo === 'fire' && Math.random() > .42) continue; if (side(x.i) === E.set.shield && Math.random() < .6) { s.blocked = true; continue; } E.blocks[x.i * DEEP + x.j][x.h] = 0; s.gone.push(x.q); n++; }
    E.blocks = E.blocks.map(c => c.filter(Boolean)); A.knocked += n; A.volley += n; A.report = A.volley ? `Hit! ${A.volley} blocks down` : 'Their shield held'; this.event('boom');
  }
  allReady() { return [...this.teams.values()].every(T => { const m = this.members(T.t, true); return m.length && m.every(i => T.ready.has(i)); }); }
  step(now) {
    if (this.stage === 'brief') { if (now >= this.until || this.allReady()) this.next(); return; }
    if (this.stage === 'aim') { if (now >= this.until || this.allReady()) this.fire(); }
    else { for (const s of this.shots) if (!s.done && now >= s.at + s.t) this.blast(s); if (now >= this.until && this.shots.every(s => s.done)) this.next(); }
  }
  score(T) { return T.knocked * SETTINGS.pointsPerBlock + this.standing(T) * SETTINGS.pointsPerStanding; }
  input(pid, p, id, v, n) {
    const T = this.teams.get(p.team); if (this.stage === 'fly' || n !== this.round) return; if (id === 'ready') { T.ready.has(pid) ? T.ready.delete(pid) : T.ready.add(pid); return; } if (this.stage !== 'aim' || !this.jobs(T, pid).includes(id)) return;
    if (id === 'angle' && v >= 20 && v <= 75) T.set.angle = Math.round(v); if (id === 'power' && v >= 0 && v <= 100) T.set.power = Math.round(v); if (id === 'ammo' && AMMO[v]) T.set.ammo = v; if (id === 'shield' && [0, 1, 2].includes(v)) T.set.shield = v; if (id === 'target' && this.foes(T).some(f => f.t === v)) T.set.target = v;
  }
  windText(T) { const f = this.teams.get(T.set.target); if (!f) return ''; const g = this.gun(T), dx = f.pos[0] - g[0], dz = f.pos[1] - g[2], l = Math.hypot(dx, dz), a = (this.wind[0] * dx + this.wind[1] * dz) / l; return !this.wind[0] && !this.wind[1] ? 'No wind' : Math.abs(a) < .2 ? 'Hardly any wind' : (Math.abs(a) > .8 ? 'Strong ' : 'Light ') + (a > 0 ? 'wind behind you: shots go further' : 'wind against you: shots fall short'); }
  value(T, j) { const s = T.set; return j === 'angle' ? s.angle + '°' : j === 'power' ? String(s.power) : j === 'ammo' ? AMMO[s.ammo][0] : j === 'shield' ? SIDES[s.shield] : s.target === null ? '' : this.teamName(s.target); }
  owner(T, j) { return this.members(T.t).find(i => this.jobs(T, i).includes(j)); }
  phone(pid, p, T) {
    const base = { score: this.score(T) + ' pts', n: this.round }, J = this.jobs(T, pid), names = J.map(j => JOBS[j][0]), title = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0] || 'Backup', ready = T.ready.has(pid);
    if (this.stage === 'brief') return { ...base, until: this.until, since: this.since, buzz: ['brief' + this.match, 80], items: [{ t: 'p', cls: 'tag', text: J.length > 1 ? 'Your jobs' : 'Your job' }, { t: 'h', text: title }, ...(J.length ? J.map(j => ({ t: 'p', text: (J.length > 1 ? JOBS[j][0] + ': ' : '') + JOBS[j][1] })) : [{ t: 'p', text: 'Every job is taken for now. Help your team aim, and you get a job when they swap.' }]), { t: 'p', cls: 'note', text: 'Your teammates have the other parts of the catapult, so talk to each other. The first shot is practice.' }, { t: 'btn', id: 'ready', cls: 'go', text: ready ? 'Waiting for the others' : 'Got it' }] };
    if (this.stage === 'fly') { const done = this.shots.filter(s => s.from === T.t).every(s => s.done); return { ...base, mid: 1, buzz: ['f' + this.round, 80], items: done ? [{ t: 'big', cls: T.report.startsWith('Hit') ? 'good' : '', text: T.report }, ...(T.report.startsWith('Hit') ? [] : [{ t: 'h', text: 'Next time: ' + T.tip }])] : [{ t: 'big', text: 'Fire!' }, { t: 'h', text: 'Watch the TV' }] }; }
    const s = T.set, items = [{ t: 'p', cls: 'tag', text: (this.practice() ? 'Practice shot. Nothing counts yet.' : `Round ${this.round} of ${this.opts.rounds}`) + (this.swapped() ? '. Jobs just swapped!' : '') }, { t: 'h', text: J.length ? (this.swapped() ? 'New job' : 'Your job') + (J.length > 1 ? 's: ' : ': ') + title : 'Help your team aim' }];
    if (T.report) items.push({ t: 'p', cls: T.report.startsWith('Hit') ? 'good' : 'danger', text: `Last shot: ${T.report}. ${T.tip}` });
    if (this.round > SETTINGS.calmRounds) items.push({ t: 'p', text: this.windText(T) + '.' });
    if (J.includes('angle')) items.push({ t: 'slide', id: 'angle', label: 'Angle', min: 20, max: 75, value: s.angle, unit: '°' }, { t: 'p', cls: 'note', text: JOBS.angle[1] });
    if (J.includes('power')) items.push({ t: 'slide', id: 'power', label: 'Power', min: 0, max: 100, value: s.power }, { t: 'p', cls: 'note', text: JOBS.power[1] });
    if (J.includes('ammo')) items.push({ t: 'p', cls: 'tag', text: 'What to throw' }, { t: 'grid', cols: 1, items: Object.entries(AMMO).map(([k, [text, sub]]) => ({ t: 'btn', id: 'ammo', v: k, text, sub, sel: s.ammo === k })) });
    if (J.includes('target')) items.push({ t: 'p', cls: 'tag', text: 'Which castle to hit' }, { t: 'grid', cols: 1, items: this.foes(T).map(f => ({ t: 'btn', id: 'target', v: f.t, text: this.teamName(f.t), sel: s.target === f.t })) });
    if (J.includes('shield')) items.push({ t: 'p', cls: 'tag', text: 'Which part of your castle to protect' }, { t: 'grid', cols: 3, items: SIDES.map((text, v) => ({ t: 'btn', id: 'shield', v, text, sel: s.shield === v })) }, { t: 'p', cls: 'note', text: JOBS.shield[1] });
    const rest = this.roles().filter(j => !J.includes(j)); if (rest.length) items.push({ t: 'p', live: 1, cls: 'note', text: 'Teammates: ' + rest.map(j => { const o = this.owner(T, j); return `${o ? this.name(o) + ' has ' : ''}${JOBS[j][0].toLowerCase()} (${this.value(T, j)})`; }).join(', ') });
    items.push({ t: 'btn', id: 'ready', cls: 'go', text: ready ? 'Ready! Tap to change your mind' : "I'm ready" });
    return { ...base, until: this.until, since: this.since, buzz: ['a' + this.round, this.swapped() ? [80, 60, 80] : 60], items };
  }
  results() { return { head: ['Points', 'Blocks knocked down', 'Blocks left'], rows: [...this.teams.values()].sort((a, b) => this.score(b) - this.score(a)).map(T => ({ t: T.t, cells: [this.score(T), T.knocked, this.standing(T)] })) }; }
}
