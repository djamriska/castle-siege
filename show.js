import { Game, B, HEIGHTS, DEEP, AMMO } from './game.js';
import { host, el } from './kit/tv.js';
import { THREE, studio, mat, glowMat, G3, put, sky, canvasTex, figure, Motes } from './kit/three-kit.js';
const box = (w, h, d, m, x, y, z, p) => put(G3.box(w, h, d, .07), m, p, x, y, z);
const G = new Game(), V3 = THREE.Vector3; let S, scene, cam, cur = -1, inst, props, guns, columns, balls = [], bits = [], puffs, shake = 0, smoke, fire, trail, clouds = [], trees = [], dots, arc = null, seen = '', eye = null, aimAt = null;
function setup(cv) {
  S = studio(cv, { fov: 42, env: .22, bloom: .4, sun: { at: [22, 32, 14], size: 36, power: 2.3, color: '#ffdfb4' } }); ({ scene, cam } = S); scene.background = sky([[0, '#3f8fd8'], [.35, '#9fd4f2'], [.55, '#f7e6cf'], [1, '#f7e6cf']]); scene.fog = new THREE.Fog('#d9e6e6', 95, 260); scene.add(new THREE.HemisphereLight('#cfe8ff', '#5f8a44', .35));
  const gt = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#6da24a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { g.fillStyle = ['#64983f55', '#7cb35644', '#5a8c3a44'][i % 3]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 10, 0, 7); g.fill(); } }); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(12, 12); const gnd = put(new THREE.CircleGeometry(190, 64), mat('#fff', { map: gt, roughness: 1 }), scene, 0, 0, 0); gnd.rotation.x = -Math.PI / 2; gnd.castShadow = false;
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + .2, d = 95 + (i % 3) * 14, m = put(G3.ball(1), mat(i % 2 ? '#7fae5c' : '#6b9f58', { roughness: 1 }), scene, Math.cos(a) * d, -3, Math.sin(a) * d, false); m.scale.set(26, 9 + (i % 4) * 4, 22); }
  const leaf = ['#4f8f45', '#6bab52', '#3f7d4a', '#8fbf5a'].map(c => mat(c, { roughness: .9 })), bark = mat('#7a5534'); for (let i = 0; i < 85; i++) { const a = Math.random() * 6.28, d = 34 + Math.random() * 50, k = .8 + Math.random() * .9, t = new THREE.Group(); t.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); t.scale.setScalar(k); scene.add(t); put(G3.cyl(.22, .3, 1.6), bark, t, 0, .8, 0); put(G3.ball(1.35), leaf[i % 4], t, 0, 2.5, 0); put(G3.ball(.95), leaf[i % 4], t, .75, 2, .3); put(G3.ball(.85), leaf[(i + 1) % 4], t, -.5, 3.3, .1); trees.push(t); }
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(), m = mat('#ffffff', { roughness: 1, emissive: '#ffffff', emissiveIntensity: .25 }); [[0, 0, 3], [2.8, -.4, 2.2], [-2.7, -.5, 2], [1, 1.2, 2.1]].forEach(([x, y, r]) => put(G3.ball(1), m, c, x, y, 0, false).scale.set(r, r * .72, r)); c.position.set(-70 + i * 18, 24 + (i % 3) * 5, -52 - (i % 4) * 9); scene.add(c); clouds.push(c); }
  inst = new THREE.InstancedMesh(G3.box(B * .97, B * .97, B * .97, .13), mat('#fff', { roughness: .8 }), 300); inst.castShadow = inst.receiveShadow = true; inst.frustumCulled = false; scene.add(inst); for (let i = 0; i < 300; i++) inst.setColorAt(i, new THREE.Color('#fff'));
  dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff', toneMapped: false }), 400); dots.frustumCulled = false; for (let i = 0; i < 400; i++) dots.setColorAt(i, new THREE.Color('#fff')); scene.add(dots);
  puffs = new THREE.Group(); scene.add(puffs); smoke = new Motes(scene, 260, 2.2, '#efe6d8', { opacity: .45, gravity: -.4 }); fire = new Motes(scene, 260, .9, '#ff8a2a', { add: true, hot: 3, gravity: -1 }); trail = new Motes(scene, 200, 1.3, '#ffffff', { opacity: .7 });
  // The boulders exist from the start, so nothing has to be prepared in the middle of a shot.
  const rock = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#8d8780'; g.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { g.fillStyle = ['#6f6a64', '#a8a29a', '#5b5650'][i % 3]; g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 9, 0, 7); g.fill(); } });
  for (let i = 0; i < 3; i++) { const b = new THREE.Group(), stone = put(new THREE.IcosahedronGeometry(1, 2), mat('#fff', { map: rock, roughness: .9 }), b), pot = put(G3.ball(1), glowMat('#ff5a12', 1.5), b); b.userData = { stone, pot }; scene.add(b); balls.push(b); }
}
function load() {
  cur = G.match; if (props) scene.remove(props); props = new THREE.Group(); scene.add(props); guns = new Map(); columns = new Map(); bits.forEach(b => scene.remove(b.m)); bits = []; puffs.clear(); eye = null; seen = '';
  for (const T of G.teams.values()) {
    const all = new THREE.Group(), g = new THREE.Group(), w = mat('#7a5530'); props.add(all); all.add(g); g.position.set(T.pos[0] + T.fwd[0] * 5.6, 0, T.pos[1] + T.fwd[1] * 5.6); g.rotation.y = Math.atan2(T.fwd[0], T.fwd[1]); g.scale.setScalar(1.45);
    box(1.8, .35, 2.6, w, 0, .6, 0, g); for (const s of [-1, 1]) { box(.2, 1.6, .2, w, s * .7, 1.4, 0, g); for (const q of [-1, 1]) { const c = put(G3.cyl(.52, .52, .2), mat('#5a3a20'), g, s * 1, .5, q * .9); c.rotation.z = Math.PI / 2; put(G3.cyl(.16, .16, .26), mat('#c9a24a', { metalness: .9, roughness: .3 }), g, s * 1, .5, q * .9).rotation.z = Math.PI / 2; } } box(1.5, .18, .18, mat(G.color(T.t)), 0, 2.15, 0, g);
    const arm = new THREE.Group(); arm.position.y = 1.7; g.add(arm); box(.2, .2, 3, w, 0, 0, -.9, arm); box(.9, .3, .9, mat('#4a3018'), 0, .12, -2.3, arm); const p = figure({ color: G.color(T.t) }); p.position.set(1.7, 0, -.4); g.add(p); p.visible = !T.dummy;
    const flags = [0, HEIGHTS.length - 1].map(i => { const f = new THREE.Group(); box(.1, 2, .1, w, 0, 1, 0, f); box(1.1, .7, .06, mat(G.color(T.t), { emissive: G.color(T.t), emissiveIntensity: .25 }), .6, 1.6, 0, f); f.userData.i = i; all.add(f); return f; });
    guns.set(T.t, { all, g, arm, p, flags, swing: -.5 }); columns.set(T.t, T.blocks.map(c => c.map((_, h) => h))); g.visible = !T.dummy;
  }
}
function boom(p, big, color) { shake = Math.max(shake, big ? .55 : .15); const s = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(big ? 1.6 : 1), transparent: true, depthWrite: false })); s.position.copy(p); s.userData = { t: 0, r: big ? 2.6 : 1.2 }; puffs.add(s); for (let i = 0; i < (big ? 26 : 12); i++) smoke.emit(p.x + (Math.random() - .5) * 2, p.y + Math.random(), p.z + (Math.random() - .5) * 2, (Math.random() - .5) * 5, 1 + Math.random() * 3, (Math.random() - .5) * 5, 1 + Math.random() * 1.2); if (color === '#ff7a1a') for (let i = 0; i < 60; i++) fire.emit(p.x, p.y + .3, p.z, (Math.random() - .5) * 10, Math.random() * 7, (Math.random() - .5) * 10, .5 + Math.random() * .9); }
const BIT = G3.box(B * .94, B * .94, B * .94, .13);
function bit(q, dir, color, slow) { const m = new THREE.Mesh(BIT, mat(color, { roughness: .8 })); m.castShadow = true; m.position.set(...q); scene.add(m); bits.push({ m, r: B / 2, v: new V3(dir[0] * (2 + Math.random() * 7) * slow + (Math.random() - .5) * 5, 2 + Math.random() * 7, dir[1] * (2 + Math.random() * 7) * slow + (Math.random() - .5) * 5), w: (Math.random() - .5) * 9, t: 0 }); if (bits.length > 140) scene.remove(bits.shift().m); }
const set = (n, x) => { if (n.textContent !== x) n.textContent = x; };
function hud(H, now) {
  const list = [...G.teams.values()], U = G.up; if (H.dataset.m !== String(G.match)) { H.dataset.m = G.match; H.innerHTML = '<div id="call" class="glass"></div><div id="wind" class="glass"></div><div class="tags"><span class="land"></span><span class="land me"></span></div><div id="res" class="disp"></div><div id="cards2"></div>'; list.forEach(T => { const d = el('div', 'tc'); d.style.setProperty('--c', G.color(T.t)); d.innerHTML = '<div class="tt"><b></b><span></span></div><div class="hp"><i></i></div><p class="disp"></p>'; H.lastChild.append(d); }); }
  const [call, wind, tags, res, cards] = H.children, aim = G.stage === 'aim', who = G.name(G.shooter), sec = Math.max(0, Math.ceil(G.until - now));
  set(call, aim ? (U.p >= 8 ? `${who}: power ${U.p}, angle ${U.a}°` : `${who}, pull back and let go!`) + (sec <= 10 ? `   ${sec}` : '') : G.stage === 'fly' ? AMMO[U.ammo].name + ' away!' : `${G.teamName(U.t)}: ${U.report}`);
  wind.hidden = !aim || !G.wind; set(wind, (G.wind > 0 ? '➤➤  ' : '◀◀  ') + (Math.abs(G.wind) > .8 ? 'Strong wind' : 'Light wind'));
  res.hidden = G.stage !== 'show'; if (!res.hidden) { set(res, U.felledNow !== null ? `${G.teamName(U.felledNow)} has fallen!` : U.report); res.classList.toggle('ok', U.hit); }
  list.forEach((T, i) => { const d = cards.children[i], n = G.left(T), z = q => d.querySelector(q); set(z('b'), T.dummy ? 'Practice castle' : G.teamName(T.t)); set(z('.tt span'), n + '%'); z('.hp i').style.width = n + '%'; d.classList.toggle('on', T === U); set(z('p'), T.fallen ? 'Fallen' + (T.dummy ? '' : ', still firing') : T.dummy ? 'Knock it down' : T === U ? `Shot ${G.round} of ${G.opts.rounds}` : G.order[(G.i + 1) % G.order.length] === T.t ? 'Up next' : 'Waiting'); });
  const pin = (e, p, text, show) => { const v = show && new V3(...p).project(cam); e.hidden = !show || v.z > 1 || Math.abs(v.x) > .96; if (e.hidden) return; e.style.left = (v.x + 1) * 50 + '%'; e.style.top = (1 - v.y) * 50 + '%'; set(e, text); };
  const L = U.last; pin(tags.children[0], L ? [L.end[0], Math.max(1.5, L.end[1]) + 2, L.end[2]] : [0, 0, 0], 'Last shot: ' + U.report, aim && L && !U.hit); const g = guns.get(U.t).g.position; pin(tags.children[1], [g.x, 6.5, g.z], who, aim); tags.children[1].style.background = G.color(U.t);
}
const M = new THREE.Matrix4(), col = new THREE.Color(), tmp = new V3();
// Dotted lines: the start of the shot being aimed, and the whole path of the team's last one.
function lines(now) {
  let k = 0; const dot = (p, r, c) => { if (k > 399) return; M.makeScale(r, r, r).setPosition(p[0], p[1], p[2]); dots.setMatrixAt(k, M); dots.setColorAt(k++, col.set(c)); }, U = G.up;
  if (G.phase === 'play' && G.stage === 'aim') {
    if (U.last) for (let i = 0; i < U.last.path.length; i += 4) dot(U.last.path[i], .13, '#ffffff');
    if (U.p >= 8) { const key = [G.shot, U.a, U.p, U.target].join(); if (arc?.key !== key) arc = { key, path: G.fly(U, U.a, U.p).path }; const P = arc.path, n = Math.floor(P.length * .42), run = (now * 9) % 3; for (let i = 0; i < n; i += 3) { const j = Math.min(n - 1, i + run), a = Math.floor(j), f = j - a, u = P[a], v = P[Math.min(P.length - 1, a + 1)]; dot(u.map((x, z) => x + (v[z] - x) * f), .42 - .18 * j / n, '#ffe08a'); } }
  }
  dots.count = k; dots.instanceMatrix.needsUpdate = true; dots.instanceColor.needsUpdate = true;
}
function place(b, kind, r, show) { b.visible = show; b.scale.setScalar(r); b.userData.stone.visible = kind !== 'fire'; b.userData.pot.visible = kind === 'fire'; }
function frame({ cv, w, h, dt, now, hud: H }) {
  if (!S) setup(cv); if (cur !== G.match) load(); G.advance(dt); if (G.phase !== 'play') { S.draw(w, h); return; }
  clouds.forEach((c, i) => { c.position.x += dt * (.5 + i * .06); if (c.position.x > 95) c.position.x = -95; });
  const U = G.up, E = G.teams.get(U.target), mx = (U.pos[0] + E.pos[0]) / 2, mz = (U.pos[1] + E.pos[1]) / 2, len = Math.hypot(E.pos[0] - U.pos[0], E.pos[1] - U.pos[1]), ux = (E.pos[0] - U.pos[0]) / len, uz = (E.pos[1] - U.pos[1]) / len, fx = uz, fz = -ux, ahead = (x, z) => (x - mx) * fx + (z - mz) * fz;      // side view: whoever is shooting is always on the left
  let k = 0; for (const T of G.teams.values()) {
    const cs = columns.get(T.t), tint = new THREE.Color(G.color(T.t)), q = guns.get(T.t), show = T === U || T === E || ahead(...T.pos) > -2; q.all.visible = show;
    T.blocks.forEach((c, id) => { let ys = cs[id]; if (ys.length !== c.length) ys = cs[id] = c.length ? ys.slice(-c.length) : []; const i = Math.floor(id / DEEP), j = id % DEEP; for (let y = 0; y < ys.length; y++) { ys[y] = Math.max(y, ys[y] - dt * 7); if (!show) continue; const p = G.at(T, i, j, ys[y]); M.makeRotationY(Math.atan2(T.fwd[0], T.fwd[1])).setPosition(p[0], p[1], p[2]); inst.setMatrixAt(k, M); inst.setColorAt(k, col.set('#e6dac2').multiplyScalar(.9 + ((id * 7 + y * 13) % 5) * .035).lerp(tint, y >= 4 ? .7 : .08)); k++; } });
    const goal = T === U && G.stage === 'aim' ? -.45 - .5 * U.p / 100 : T === U && G.stage === 'fly' ? 1.1 : -.45; q.swing += (goal - q.swing) * (1 - Math.exp(-dt * (goal > 0 ? 16 : 9))); q.arm.rotation.x = q.swing; q.p.userData.arms[0].rotation.x = -1 + Math.sin(now * 3 + T.t) * .25; const f2 = E.pos, to = T === U ? f2 : U.pos; q.g.rotation.y = Math.atan2(to[0] - q.g.position.x, to[1] - q.g.position.z);
    q.flags.forEach(f => { const i = f.userData.i, hh = T.blocks[i * DEEP].length, p = G.at(T, i, 0, 0); f.position.set(p[0], Math.max(f.position.y - dt * 7, hh * B), p[2]); f.rotation.y = Math.atan2(-uz, ux) + Math.sin(now * 5 + i) * .2; });
  }
  inst.count = k; inst.instanceMatrix.needsUpdate = true; inst.instanceColor.needsUpdate = true; trees.forEach(t => { t.visible = ahead(t.position.x, t.position.z) > 7; });
  // The boulder: in the catapult, then in the air, then rolling.
  const R = U.ammo === 'triple' ? .8 : 1.15; let see = null; scene.updateMatrixWorld();
  balls.forEach((b, i) => {
    const s = G.shots[i], loaded = G.stage === 'aim' || (G.stage === 'fly' && G.ft < 0);
    if (loaded) { b.userData.roll = null; const on = i < AMMO[U.ammo].n; place(b, U.ammo, U.ammo === 'triple' ? .62 : R, on); guns.get(U.t).arm.localToWorld(tmp.set((i - (AMMO[U.ammo].n - 1) / 2) * .62, .3 + b.scale.x / 1.45, -2.3)); b.position.copy(tmp); return; }
    if (!s) { b.visible = false; return; }
    if (!s.done) { place(b, s.ammo, R, true); const q = Math.min(s.path.length - 1.001, G.ft / .04), j = Math.floor(q), f = q - j, a = s.path[j], c = s.path[j + 1]; b.position.set(...a.map((v, z) => v + (c[z] - v) * f)); b.rotation.x += dt * 5; b.rotation.z += dt * 3; const p = b.position; (s.ammo === 'fire' ? fire : trail).emit(p.x, p.y, p.z, (Math.random() - .5), (Math.random() - .5), (Math.random() - .5), .9); if (s.main) see = p; return; }
    if (!b.userData.roll) { const p = new V3(...s.end); b.userData.roll = new V3(s.dir[0] * (s.hit !== null ? 2.5 : 7), s.hit !== null ? 3 : 4.5, s.dir[1] * (s.hit !== null ? 2.5 : 7)); boom(p, s.hit !== null, s.ammo === 'fire' ? '#ff7a1a' : '#e8dcc0'); s.gone.forEach(g => bit(g.q, s.dir, g.top ? G.color(s.hit) : '#e0d4bc', 1)); if (s.ammo === 'fire') b.visible = false; }
    const v = b.userData.roll; v.y -= 20 * dt; b.position.addScaledVector(v, dt); if (b.position.y < b.scale.x) { b.position.y = b.scale.x; v.y = Math.abs(v.y) > 2 ? -v.y * .4 : 0; v.x *= 1 - dt * 2.2; v.z *= 1 - dt * 2.2; } b.rotation.x += dt * Math.hypot(v.x, v.z);
  });
  if (G.stage === 'show') { const m = G.shots.find(s => s.main); see = tmp.set(...m.end); }
  lines(now);
  bits = bits.filter(b => { b.t += dt; b.v.y -= 20 * dt; b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * b.w; b.m.rotation.z += dt * b.w * .7; if (b.m.position.y < b.r) { b.m.position.y = b.r; b.v.y = Math.abs(b.v.y) > 3 ? -b.v.y * .3 : 0; b.v.x *= .8; b.v.z *= .8; b.w *= .8; } if (b.t > 7) { scene.remove(b.m); return false; } if (b.t > 6) b.m.scale.setScalar(7 - b.t); return true; }); [...puffs.children].forEach(p => { p.userData.t += dt * 2; const f = p.userData.t; p.scale.setScalar(p.userData.r * Math.sqrt(f)); p.material.opacity = Math.max(0, .7 - f); if (f > 1) puffs.remove(p); });
  // Camera: wide from the side while aiming, then close behind the boulder's flight.
  const close = see && (G.stage === 'show' || G.ft > .1), wide = Math.max(len * .5 + 9, 22) / (Math.tan(.3665) * Math.max(.9, cam.aspect)), goalAt = close ? new V3(see.x, Math.max(3.5, see.y), see.z) : new V3(mx, 6.5, mz), D = close ? 25 : wide, goalEye = new V3(goalAt.x - fx * D, close ? goalAt.y + 3.5 : 12, goalAt.z - fz * D);
  if (!eye || seen !== G.match + '.' + G.shot && G.order.length > 0 && eye.distanceTo(goalEye) > 50) { eye = goalEye.clone(); aimAt = goalAt.clone(); } seen = G.match + '.' + G.shot; const e = 1 - Math.exp(-dt * (close ? 7 : 3)); eye.lerp(goalEye, e); aimAt.lerp(goalAt, e); shake = Math.max(0, shake - dt); cam.position.copy(eye); cam.lookAt(aimAt.x + Math.sin(now * 60) * shake, aimAt.y + Math.cos(now * 55) * shake, aimAt.z);
  smoke.step(dt); fire.step(dt); trail.step(dt); S.draw(w, h); hud(H, now);
}
host({ id: 'castle-siege', title: 'Castle Siege', blurb: 'Pull back, let go, and knock their castle down before they get yours.', game: G, options: [{ key: 'rounds', label: 'Shots per team', choices: [[5, '5'], [8, '8'], [12, '12']] }], frame });
