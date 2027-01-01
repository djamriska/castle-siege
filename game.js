// Castle Siege: the rules. Every number worth tuning is in SETTINGS.
import { Base, clock, rand, rnd, clamp } from './kit/base.js';
export const SETTINGS = { aimSeconds: 25, launchSeconds: .35, showSeconds: 3.2, calmRounds: 2, windMax: 1.3, gravity: 10, speedMin: 8, speedMax: 28, fallsAt: .5 };
export const B = 1.2, HEIGHTS = [6, 4, 4, 5, 4, 4, 6], DEEP = 2;                  // block size and castle shape
// blast size, most blocks it can take, chance for each block, how many each team gets
export const AMMO = {
  boulder: { name: 'Boulder', sub: 'As many as you like', r: 2.1, cap: 9, p: 1, n: 1 },
  triple: { name: 'Triple', sub: 'Three at once', r: 1.6, cap: 5, p: 1, n: 3, have: 1 },
  fire: { name: 'Fire pot', sub: 'Big blast', r: 3.1, cap: 16, p: .8, n: 1, have: 1 },
};
const FULL = HEIGHTS.reduce((a, b) => a + b, 0) * DEEP;

export class Game extends Base {
  constructor() { super([['Red Keep', '#c43d2b'], ['Violet Tower', '#7a4fd0'], ['Green Hold', '#1d8050'], ['Blue Fort', '#2467c0']]); this.opts.rounds = 8; }
  howto = "Knock down the other castle before yours falls. Take turns: when it's your shot, pull back on your phone like a slingshot and let go. Pull further for more power. Pull lower to shoot higher. Then watch the boulder fly.";
  begin() {
    if (this.teams.size === 1) { const t = [0, 1].find(t => !this.teams.has(t)); this.teams.set(t, { t, dummy: true }); }      // playing alone: something to shoot at
    const N = this.teams.size, r = N === 4 ? 23 : 20; let k = 0;
    for (const T of this.teams.values()) {
      const a = N === 2 ? Math.PI * k : Math.PI * (2 * k / N + (N === 4 ? .25 : .5)); k++;
      T.pos = [Math.cos(a) * r, Math.sin(a) * r]; T.fwd = [-Math.cos(a), -Math.sin(a)]; T.blocks = [];
      HEIGHTS.forEach(h => { for (let j = 0; j < DEEP; j++) T.blocks.push(Array(h).fill(1)); });
      Object.assign(T, { knocked: 0, fallen: false, a: 45, p: 0, ammo: 'boulder', bag: { triple: AMMO.triple.have, fire: AMMO.fire.have }, last: null, tip: '', report: '', target: null });
    }
    this.order = [...this.teams.values()].filter(T => !T.dummy).map(T => T.t); this.i = -1; this.shots = []; this.shot = 0; this.next();
  }
  standing(T) { return T.blocks.reduce((s, c) => s + c.length, 0); }
  // How much castle is left: 100 is untouched, 0 means it has fallen.
  left(T) { return T.fallen ? 0 : Math.max(1, Math.round((this.standing(T) / FULL - SETTINGS.fallsAt) / (1 - SETTINGS.fallsAt) * 100)); }
  foes(T) { const f = [...this.teams.values()].filter(x => x !== T), up = f.filter(x => !x.fallen); return up.length ? up : f; }
  get round() { return Math.floor(Math.max(0, this.i) / this.order.length) + 1; }
  get up() { return this.teams.get(this.order[Math.max(0, this.i) % this.order.length]); }
  next() {
    this.i++;
    if (this.i % this.order.length === 0) { const alive = [...this.teams.values()].filter(T => !T.fallen); if (this.i && (alive.length < 2 || this.round > this.opts.rounds)) return this.end(); }      // everybody gets the same number of shots
    const T = this.up; this.shooter = this.rotate(T); this.stage = 'aim'; this.since = clock(); this.until = this.since + SETTINGS.aimSeconds; this.shots = []; this.shot++;
    this.wind = this.round <= SETTINGS.calmRounds ? 0 : Math.round(rand(-SETTINGS.windMax, SETTINGS.windMax) * 10) / 10; if (Math.abs(this.wind) < .3) this.wind = 0;
    T.p = 0; T.ammo = 'boulder'; const f = this.foes(T); if (!f.some(x => x.t === T.target)) T.target = f[rnd(f.length)].t; this.line(T);
    this.event('horn');
  }
  // Pick the part of the castle the catapult is lined up with. Taller parts are more likely.
  line(T) { const E = this.teams.get(T.target), w = HEIGHTS.map((_, i) => { let n = 0; for (let j = 0; j < DEEP; j++) n += E.blocks[i * DEEP + j].length; return n ** 2; }); let r = Math.random() * w.reduce((a, b) => a + b, 0); this.col = Math.max(0, w.findIndex(x => (r -= x) < 0)); }
  // World position of a block: column i (across), row j (deep), height h.
  at(T, i, j, h) { const [fx, fz] = T.fwd, across = (i - (HEIGHTS.length - 1) / 2) * B, deep = (j - (DEEP - 1) / 2) * B; return [T.pos[0] - fz * across - fx * deep, (h + .5) * B, T.pos[1] + fx * across - fz * deep]; }
  gun(T) { return [T.pos[0] + T.fwd[0] * 5, 4.4, T.pos[1] + T.fwd[1] * 5]; }
  fly(T, ang, pow, turn = 0) {
    const S = SETTINGS, foe = this.teams.get(T.target), p = this.gun(T), goal = this.at(foe, this.col, 0, 0), ox = p[0], oz = p[2], dist = Math.hypot(goal[0] - ox, goal[2] - oz), a0 = Math.atan2(goal[2] - oz, goal[0] - ox) + turn, dx = Math.cos(a0), dz = Math.sin(a0);
    const v = S.speedMin + (S.speedMax - S.speedMin) * pow / 100, a = ang * Math.PI / 180, V = [dx * v * Math.cos(a), v * Math.sin(a), dz * v * Math.cos(a)], path = [[...p]], dt = .02; let hit = null, n = 0;
    while (n < 400) {
      V[0] += dx * this.wind * dt; V[2] += dz * this.wind * dt; V[1] -= S.gravity * dt; for (let k = 0; k < 3; k++) p[k] += V[k] * dt; n++; if (n % 2 === 0) path.push([...p]);
      const qx = p[0] + dx * .7, qz = p[2] + dz * .7;
      for (const E of this.teams.values()) { if (E === T) continue; const rx = qx - E.pos[0], rz = qz - E.pos[1]; if (Math.hypot(rx, rz) > 6) continue; const ac = -rx * E.fwd[1] + rz * E.fwd[0], de = -(rx * E.fwd[0] + rz * E.fwd[1]), i = Math.round(ac / B + (HEIGHTS.length - 1) / 2), j = Math.round(de / B + (DEEP - 1) / 2); if (i >= 0 && i < HEIGHTS.length && j >= 0 && j < DEEP && p[1] < E.blocks[i * DEEP + j].length * B + .7) { hit = E.t; break; } }
      if (hit !== null || p[1] <= 1) break;
    }
    path.push([...p]); return { path, t: n * .02, end: [...p], dir: [dx, dz], hit, miss: (p[0] - ox) * dx + (p[2] - oz) * dz - dist };
  }
  fire() {
    const T = this.up, A = AMMO[T.ammo]; if (T.p < 8) Object.assign(T, { a: 45, p: 40 }); if (A.have) T.bag[T.ammo]--;
    this.stage = 'fly'; this.since = clock(); this.ft = -SETTINGS.launchSeconds; T.volley = 0; this.shots = [];
    for (let k = 0; k < A.n; k++) { const d = k - (A.n - 1) / 2; this.shots.push({ ...this.fly(T, T.a + d * 2, T.p + d * 3, d * .08), from: T.t, ammo: T.ammo, done: false, main: k === (A.n >> 1), gone: [] }); }
    const m = this.shots.find(s => s.main), y = Math.max(1, Math.round(Math.abs(m.miss))); T.last = { path: m.path, end: m.end, a: T.a, p: T.p };
    T.miss = m.miss < 0 ? `${y} ${y === 1 ? 'yard' : 'yards'} short` : `${y} ${y === 1 ? 'yard' : 'yards'} too far`; T.tip = m.miss < 0 ? (T.a > 60 || T.a < 25 ? 'Aim closer to halfway up, or pull back further.' : 'Pull back further.') : "Don't pull back so far."; T.report = ''; this.event('whoosh');
  }
  // The picture moves the boulder along, so if the computer stalls the boulder waits for it.
  advance(dt) { if (this.phase !== 'play' || this.stage !== 'fly') return; this.ft += Math.min(dt, .1); for (const s of this.shots) if (!s.done && this.ft >= s.t) this.blast(s); if (this.shots.every(s => s.done)) this.settle(); }
  blast(s) {
    s.done = true; const A = this.teams.get(s.from), E = s.hit !== null && this.teams.get(s.hit), K = AMMO[s.ammo]; if (!E) { this.event('hit'); return; }
    const near = []; HEIGHTS.forEach((_, i) => { for (let j = 0; j < DEEP; j++) E.blocks[i * DEEP + j].forEach((_, h) => { const q = this.at(E, i, j, h), d = Math.hypot(q[0] - s.end[0], q[1] - s.end[1], q[2] - s.end[2]); if (d < K.r + .6) near.push({ c: i * DEEP + j, h, d, q }); }); });
    near.sort((a, b) => a.d - b.d); let n = 0; for (const x of near) { if (n >= K.cap) break; if (Math.random() > K.p) continue; E.blocks[x.c][x.h] = 0; s.gone.push({ q: x.q, top: x.h >= 4 }); n++; }
    E.blocks = E.blocks.map(c => c.filter(Boolean)); A.knocked += n; A.volley += n; this.event('boom');
    if (!E.fallen && this.standing(E) <= FULL * SETTINGS.fallsAt) { E.fallen = true; E.blocks.forEach((c, k) => { const i = Math.floor(k / DEEP), j = k % DEEP; while (c.length > 1) { s.gone.push({ q: this.at(E, i, j, c.length - 1), top: c.length > 4 }); c.pop(); } }); A.felled = E.t; this.event('rumble'); }
  }
  settle() { const T = this.up; this.stage = 'show'; this.since = clock(); this.until = this.since + SETTINGS.showSeconds; T.hit = T.volley > 0; T.report = T.hit ? `${T.volley} ${T.volley === 1 ? 'block' : 'blocks'} down!` : T.miss; if (T.hit) T.tip = 'Same again!'; T.felledNow = T.felled ?? null; T.felled = null; }
  step(now) {
    const T = this.up;
    if (this.stage === 'aim') { const m = this.members(T.t, true); if (m.length && !m.includes(this.shooter)) this.shooter = this.rotate(T); if (now >= this.until) this.fire(); }
    else if (this.stage === 'fly') { if (now > this.since + 20) { this.shots.forEach(s => s.done || this.blast(s)); this.settle(); } }      // only if the picture has stopped completely
    else if (now >= this.until) this.next();
  }
  score(T) { return this.left(T) + '%'; }
  input(pid, p, id, v, n) {
    const T = this.up; if (this.stage !== 'aim' || n !== this.shot || pid !== this.shooter) return;
    if (id === 'aim' || id === 'fire') { if (!v || !Number.isFinite(v.a) || !Number.isFinite(v.p)) return; T.a = Math.round(clamp(v.a, 10, 80)); T.p = Math.round(clamp(v.p, 0, 100)); if (id === 'fire' && T.p >= 8) this.fire(); }
    if (id === 'ammo' && AMMO[v] && (!AMMO[v].have || T.bag[v] > 0)) T.ammo = v;
    if (id === 'target' && v !== T.target && this.foes(T).some(f => f.t === v)) { T.target = v; T.last = null; this.line(T); }
  }
  windText() { return !this.wind ? '' : (Math.abs(this.wind) > .8 ? 'Strong' : 'Light') + (this.wind > 0 ? ' wind behind you. Shots go further.' : ' wind against you. Shots fall short.'); }
  phone(pid, p, T) {
    const U = this.up, me = pid === this.shooter, base = { score: this.score(T), n: this.shot }, who = this.name(this.shooter);
    if (this.stage === 'fly') return { ...base, mid: 1, items: [{ t: 'big', text: me ? 'Fire!' : 'Incoming!' }, { t: 'p', text: 'Watch the TV.' }].map(x => x.text === 'Incoming!' && U === T ? { ...x, text: 'Fire!' } : x) };
    if (this.stage === 'show') return { ...base, mid: 1, items: U === T ? [{ t: 'big', cls: T.hit ? 'good' : '', text: T.report }, ...(T.hit ? [] : [{ t: 'h', text: 'Next time: ' + T.tip }])] : [{ t: 'big', text: U.report }, { t: 'p', text: `That was the ${this.teamName(U.t)}.` }] };
    const time = { until: this.until, since: this.since };
    if (me) return { ...base, ...time, buzz: ['s' + this.match + '.' + this.shot, [80, 50, 80]], items: [
      { t: 'h', text: 'Your shot! Pull back and let go' },
      ...(this.teams.size > 2 ? [{ t: 'grid', cols: this.foes(T).length, items: this.foes(T).map(f => ({ t: 'btn', id: 'target', v: f.t, text: this.teamName(f.t), sel: T.target === f.t })) }] : []),
      { t: 'sling', k: this.match + '.' + this.shot, color: this.color(T.t), last: T.last && { a: T.last.a, p: T.last.p } },
      { t: 'grid', cols: 3, items: Object.entries(AMMO).map(([k, A]) => ({ t: 'btn', id: 'ammo', v: k, text: A.name, sub: A.have ? `${T.bag[k]} left` : 'Unlimited', sel: T.ammo === k, off: A.have && !T.bag[k] })) },
      ...(T.last ? [{ t: 'p', cls: T.hit ? 'good' : 'danger', text: `Your team's last shot: ${T.report} ${T.hit ? '' : '. ' + T.tip}`.replace(' .', '.') }] : []), ...(this.wind ? [{ t: 'p', text: this.windText() }] : [])] };
    if (U === T) return { ...base, ...time, mid: 1, items: [{ t: 'big', text: `${who} is aiming` }, { t: 'p', text: T.last ? `Last shot: ${T.report}${T.hit ? ' Help them do it again.' : `. Tell them: "${T.tip}"`}` : 'Help them out. The dotted line on the TV shows the start of the shot.' }] };
    return { ...base, ...time, mid: 1, items: [{ t: 'big', text: `${who} is aiming` }, { t: 'p', text: `The ${this.teamName(U.t)} ${U.target === T.t ? 'want to hit your castle' : 'have the shot'}. ${this.order[(this.i + 1) % this.order.length] === T.t ? 'Your team is next.' : ''}` }] };
  }
  results() { return { head: ['Castle left', 'Blocks knocked down'], rows: [...this.teams.values()].sort((a, b) => this.left(b) - this.left(a) || b.knocked - a.knocked).map(T => ({ t: T.t, cells: [this.score(T), T.knocked] })) }; }
}
