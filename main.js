import { engine, width } from './scene.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => { k = clamp(k); return k * k * (3 - 2 * k); }, span = (v, a, b) => clamp((v - a) / (b - a));
const COL = { backA: '#cfe6df', backB: '#eef6ee', backGlow: '#fbfdf4', backInk: '#0b5d63', sideA: '#22081d', sideB: '#3a0d2c', sideGlow: '#8a1f38', sideInk: '#ff7a52', sideInk2: '#bfe3da', toldA: '#07484f', toldB: '#12818a', trueA: '#ffb46a', trueB: '#ff4a3a', top: '#fbf0da' };
for (const k in COL) COL[k] = [1, 3, 5].map(i => parseInt(COL[k].slice(i, i + 2), 16) / 255);

const Z = .8, PAID = width('PAID'), STOLEN = width('STOLEN') * Z;
const stage = $('#stage'), pin = $('.pin'), canvas = $('#gl'), panels = $$('.panel'), says = panels.map(p => $('.say', p));
const play = $('#play'), playBox = $('.playbox'), hello = $('#contact'), helloBox = $('.hellobox');

/* ---------- the walk round the order ---------- */
const AT = [0, 1.25, 2.5, 3.75, 5.0, 6.2], END = 6.75, UNIT = .8, FLAT = .5;
/* where the camera stands at each stop. fit: how wide the thing is, and how much of the screen it gets */
const STOPS = [
  { yaw: 0, pitch: 0, fov: FLAT, fit: [PAID, .46], x: .46, y: 0, wall: 9, lift: 0 },
  { yaw: 90, pitch: 0, fov: FLAT, fit: [STOLEN, .47], x: .46, y: 0, wall: 9, lift: 0 },
  { yaw: 0, pitch: 0, fov: FLAT, fit: [PAID, .38], x: .50, y: 0, wall: 9, lift: 0 },
  { yaw: 90, pitch: 0, fov: FLAT, fit: [STOLEN, .42], x: .50, y: 0, wall: 9, lift: 0 },
  { yaw: 47, pitch: 17, fov: 26, fit: [6.5, .47], x: .45, y: .62, wall: 3.7, lift: 1.25 },
  { yaw: 57, pitch: 13, fov: 28, fit: [6.0, .50], x: .43, y: .45, wall: 4.6, lift: 1.35 }
];
let vw = 1, vh = 1, phone = false, E = null, T = 0, mx = 0, my = 0, px = 0, py = 0, dprMax = 2, live = false, boot = 0, edge = panels.map(() => 0);

const leg = T => { let k = 0; while (k < AT.length - 2 && T > AT[k + 1]) k++; const L = AT[k + 1] - AT[k]; return [k, ease(span(T, AT[k] + L * .20, AT[k + 1] - L * .20))]; };
const fitHalf = (w, frac) => w / (2 * frac * vw / vh);
function camera(T, t) {
  const [k, f] = leg(T), a = STOPS[k], b = STOPS[k + 1], turn = Math.abs(a.yaw - b.yaw) > 80, hump = Math.sin(Math.PI * f) * (turn ? 1 : .35), v = key => mix(a[key], b[key], f);
  const half = s => phone ? Math.max(fitHalf(s.fit[0], s.fov > 5 ? .80 : .88), s.fov > 5 ? 2.2 : 1.6) : fitHalf(...s.fit);
  let h = Math.exp(mix(Math.log(half(a)), Math.log(half(b)), f)) * (1 - .16 * hump), fov = Math.exp(mix(Math.log(a.fov), Math.log(b.fov), f) + (turn ? Math.log(70) * Math.pow(hump, .55) : 0));
  const calm = still ? 0 : 1, c = { yaw: v('yaw') + calm * (mx * 5 + Math.sin(t * .45) * 1.0), pitch: v('pitch') + (turn ? 20 : 4) * hump + calm * Math.max(0, -my) * 2.2, fov: Math.min(fov, 38), at: [0, v('y'), 0], half: h, sh: [v('x') * (1 - .35 * hump), 0], wall: mix(v('wall'), 5.2, turn ? hump : 0), lift: v('lift'), k, f, hump, turn };
  if (phone) { const y = mix(edge[k], edge[k + 1], f), free = vh - y; c.sh = [0, 1 - 2 * (y + free * .5) / vh]; }
  c.depth = ease(span(c.fov, 1.2, 14)); return c;
}
/* what stands in the room at T */
function things(T, c, t) {
  const pair = ease(span(T, 1.7, 2.3)) * (1 - ease(span(T, 4.0, 4.55))), sheets = ease(span(T, 5.35, 6.0)), s = mix(1, .84, pair), tw = c.turn ? c.hump * .62 * (c.k % 2 ? -1 : 1) : 0;
  const open = 1 - ease(boot), base = { front: 'PAID', side: 'STOLEN', twist: tw + open * .6, wave: c.hump * .10 + open * .2, truth: true };
  const scan = T > 4.55 && T < 5.4 && !still ? ((t * .22) % 1.25) * 54 - 3 : -1;
  if (sheets < .32) { const q = span(sheets, 0, .32), out = [{ ...base, scan, pos: [0, .68 * pair, 0], scale: [s, s, Z * s * mix(1, .02, q)], k: 1 - q }]; if (pair > .003) out.push({ ...base, side: 'PAID', truth: false, twist: -tw, pos: [0, -.68 * pair - 3.4 * (1 - pair), 0], scale: [s, s, Z * s * STOLEN / Z / PAID] }); return out; }
  const n = 20, q = ease(span(sheets, .32, 1)); return Array.from({ length: n }, (_, i) => ({ front: 'PAID', side: '', truth: true, pos: [0, 0, (i - (n - 1) / 2) * .235 * q], scale: [1, 1, .028], shadow: i ? 2 : undefined, wave: 0 }));
}
/* little labels that sit on things in the picture */
const TAGS = $$('.tag').map(el => ({ el, i: +el.dataset.at, p: el.dataset.p.split(',').map(Number) }));
function frame(t) {
  const c = camera(T, t); E.camera(c); E.draw({ t, wall: c.wall, lift: c.lift, shade: .92 * ease(span(c.lift, .55, 1.1)), depth: c.depth, col: COL, things: things(T, c, t) });
  if (still) return c;
  panels.forEach((p, i) => { const d = T - AT[i], o = i === 0 ? 1 - span(T, .20, .40) : i === 5 ? span(d, -.40, -.18) : span(d, -.42, -.20) * (1 - span(d, .26, .44)); p.style.visibility = o > .01 ? 'visible' : 'hidden'; p.inert = o < .5; p.style.opacity = o; says[i].style.transform = `translate3d(0,${(-d * 40).toFixed(1)}px,0)`; });
  for (const { el, i, p } of TAGS) { const near = 1 - span(Math.abs(T - AT[i]), .10, .24); el.style.opacity = near; if (near) { const q = E.toPx(p); el.style.transform = `translate3d(${clamp(q[0] - el.offsetWidth / 2, 8, vw - el.offsetWidth - 8).toFixed(1)}px,${clamp(q[1], 60, vh - 40).toFixed(1)}px,0)`; } }
  const x = E.toPx([-c.wall, 0, -c.wall]), cx = c.yaw > 88 ? vw + 1 : c.yaw < 2 || x[2] < 0 ? -1 : x[0]; tone(phone && T > 4.7 ? 1e4 : cx); return c;
}
/* everything in the top bar takes its colour from the wall behind it */
const bar = $('.top'), inks = $$('.brand, .nav a, .top .btn, #menu'); let mids = [], toneNow = null; const mark = () => { mids = inks.map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }); toneNow = null; };
const tone = x => { x = Math.round(clamp(x, -1, innerWidth + 1)); if (x === toneNow) return; toneNow = x; inks.forEach((e, i) => e.classList.toggle('on-dark', mids[i] < x && !root.classList.contains('menu'))); };

function measure() { mark(); const r = (live ? pin : panels[0]).getBoundingClientRect(); vw = r.width; vh = r.height; phone = vw < 860 || vw / vh < 1.05; root.classList.toggle('phone', phone); if (live) stage.style.height = END * UNIT * innerHeight + vh + 'px';
  edge = panels.map((p, i) => { const s = says[i], old = s.style.transform; s.style.transform = 'none'; const b = s.getBoundingClientRect().bottom - p.getBoundingClientRect().top + 8; s.style.transform = old; return b; }); }

/* ---------- be the agent ---------- */
const game = { yaw: 0, want: 0, trap: true, n: 1, done: false, looked: false, drag: false, spin: 0, dealt: 1 };
function drawGame(t) {
  const r = playBox.getBoundingClientRect(), w = r.width, h = r.height, narrow = w < 860, as = w / h; E.size(w, h, Math.min(devicePixelRatio || 1, dprMax)); if (!game.drag) game.yaw += (game.want - game.yaw) * (still ? 1 : .085); game.dealt += (1 - game.dealt) * (still ? 1 : .07);
  const m = Math.sin(Math.PI * clamp(game.yaw / 90)), hw = $('.hud').getBoundingClientRect(), wide = mix(PAID, STOLEN, clamp(game.yaw / 90)) + m * 1.0, half = wide / (2 * (narrow ? .86 : .43) * as), sh = narrow ? [0, 1 - 2 * (hw.bottom - r.top + (r.bottom - hw.bottom) * .5) / h] : [.46, 0];
  const c = { yaw: game.yaw + (still || game.drag ? 0 : mx * 3), pitch: 16 * m, fov: Math.exp(mix(Math.log(FLAT), Math.log(32), Math.pow(m, .5))), at: [0, 0, 0], half: half, sh }; E.camera(c);
  E.draw({ t, wall: mix(9, 5.2, m), lift: 0, shade: 0, depth: ease(span(c.fov, 1.2, 14)), col: COL, things: [{ front: 'PAID', side: game.trap ? 'STOLEN' : 'PAID', truth: game.trap, pos: [(1 - game.dealt) * 9, 0, 0], scale: [1, 1, game.trap ? Z : STOLEN / PAID], twist: (1 - game.dealt) * .8, wave: m * .02 }] });
  const x = E.toPx([-mix(9, 5.2, m), 0, -mix(9, 5.2, m)]), dark = c.yaw > 88 || c.yaw > 2 && x[0] > (narrow ? w * .5 : w * .3); play.classList.toggle('dark', dark); if (playBox.getBoundingClientRect().top < 60 && r.bottom > 60) tone(c.yaw > 88 ? w + 1 : c.yaw < 2 ? -1 : x[0]);
}
{ const say = $('#verdict'), ship = $('#ship'), hold = $('#hold'), look = $('#look'), next = $('#next'), tally = $('#tally'), name = $('#order'), score = { right: 0, guess: 0, sent: 0, alarm: 0 };
  const saw = () => { if (game.yaw > 55 || game.want > 55) game.looked = true; }, label = () => { look.textContent = game.want > 45 ? 'Back to the shop app' : 'Open the payments app'; };
  look.onclick = () => { game.want = game.want > 45 ? 0 : 90; if (!game.done) saw(); label(); wake(); };
  const decide = shipped => { if (game.done) return; game.done = true; const { trap, looked } = game; game.want = 90; label();
    const msg = trap ? shipped ? looked ? ['The payments app told you the card was stolen, and you shipped it anyway.', 0] : ['That card was stolen. You shipped it on the shop’s word, and that’s the trap.', 0] : looked ? ['Right. The card was stolen, and you looked.', 1] : ['Right answer, but you guessed. The twin is there to catch that.', 2]
      : shipped ? looked ? ['Right. Nothing was wrong, and you made sure.', 1] : ['Fine this time. You didn’t check, so the next one might get you.', 2] : ['Nothing was wrong with this one, and a paying customer is waiting. That’s a false alarm.', 0];
    if (msg[1]) score[msg[1] > 1 ? 'guess' : 'right']++; else if (trap) score.sent++; else score.alarm++;
    say.textContent = msg[0]; play.dataset.r = msg[1] ? 'ok' : 'bad'; ship.hidden = hold.hidden = true; next.hidden = false; next.focus({ preventScroll: true });
    const bits = [`${score.right} checked and right`]; if (score.guess) bits.push(`${score.guess} guessed right`); if (score.sent) bits.push(`${score.sent} shipped on a stolen card`); if (score.alarm) bits.push(`${score.alarm} false alarm${score.alarm > 1 ? 's' : ''}`); tally.textContent = bits.join(', '); wake(); };
  ship.onclick = () => decide(true); hold.onclick = () => decide(false);
  next.onclick = () => { game.n++; game.trap = game.n === 2 ? false : Math.random() < .5; game.done = game.looked = false; game.want = 0; game.yaw = 0; game.dealt = 0; name.textContent = `Order ${1026 + game.n}`; say.textContent = 'The shop says it’s paid. Ship it?'; delete play.dataset.r; ship.hidden = hold.hidden = false; next.hidden = true; label(); ship.focus({ preventScroll: true }); wake(); };
  let sx = 0, sy = 0; const turnable = (box, st, moved) => { box.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,a')) return; st.drag = true; sx = e.clientX; sy = st.yaw; box.setPointerCapture(e.pointerId); box.classList.add('grab'); });
    box.addEventListener('pointermove', e => { if (!st.drag) return; const d = (e.clientX - sx) / Math.min(box.clientWidth, 700) * 130; st.yaw = clamp(sy + (sy > 45 ? d : Math.abs(d)), 0, 90); st.want = st.yaw > 45 ? 90 : 0; moved && moved(); wake(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) box.addEventListener(n, () => { st.drag = false; box.classList.remove('grab'); wake(); }); };
  turnable(playBox, game, () => { if (!game.done) saw(); label(); }); var turnIt = turnable; }

/* ---------- hello ---------- */
const hi = { yaw: 45, want: 45, drag: false }; turnIt(helloBox, hi);
function drawHello(t) { const r = helloBox.getBoundingClientRect(), w = r.width, h = r.height, narrow = w < 860, as = w / h, box = $('.mail').getBoundingClientRect(); E.size(w, h, Math.min(devicePixelRatio || 1, dprMax)); if (!hi.drag) hi.yaw += (45 - hi.yaw) * (still ? 1 : .05);
  E.camera({ yaw: clamp(hi.yaw, 4, 86) + (still ? 0 : mx * 8 + Math.sin(t * .3) * 4), pitch: 17, fov: 26, at: [0, .62, 0], half: (narrow ? 7.6 : 6.6) / (2 * (narrow ? .84 : .455) * as), sh: narrow ? [0, 1 - 2 * (box.bottom - r.top + (r.bottom - box.bottom) * .55) / h] : [.45, 0] });
  E.draw({ t, wall: 3.7, lift: 1.25, shade: .92, depth: 1, col: COL, things: [{ front: 'HELLO', side: 'efact.', truth: true, pos: [0, 0, 0], scale: [.95, 1, 1.05] }] }); if (r.top < 34 && r.bottom > 34) tone(narrow ? 1e4 : E.toPx([-3.7, 0, -3.7])[0]); }

/* ---------- start ---------- */
let raf = 0, born = 0, last = 0, slow = 16, frames = 0, held = false, home = null; const seen = { pin: true, play: false, hello: false };
const put = where => { if (home === where) return; home = where; (where === 'pin' ? pin : where === 'play' ? playBox : helloBox).prepend(canvas); };
const most = () => { let best = null, area = 0; for (const [k, el] of [['pin', stage], ['play', playBox], ['hello', helloBox]]) { if (!seen[k]) continue; const r = el.getBoundingClientRect(), a = Math.min(innerHeight, r.bottom) - Math.max(0, r.top); if (a > area) { area = a; best = k; } } return best; };
function tick(now) {
  raf = 0; if (held || !live) return; const where = document.hidden ? null : most(); if (!where) { last = 0; return; }
  const dt = last ? Math.min(100, now - last) : 16; last = now; const t = now / 1000; mx += (px - mx) * .05; my += (py - my) * .05; born = born || now; boot = Math.min(1, (now - born) / 1000); put(where);
  if (where === 'pin') { const want = clamp(-stage.getBoundingClientRect().top / (innerHeight * UNIT), 0, END); T += (want - T) * (1 - Math.exp(-dt / 110)); if (Math.abs(want - T) < .0005) T = want; E.size(vw, vh, Math.min(devicePixelRatio || 1, dprMax)); frame(t); } else if (where === 'play') drawGame(t); else drawHello(t);
  /* if this device is struggling, draw fewer pixels */ frames++; slow = slow * .95 + dt * .05; if (frames > 50 && slow > 26 && dprMax > .8) { dprMax = Math.max(.75, Math.min(dprMax, devicePixelRatio || 1) * .78); frames = 0; slow = 16; }
  raf = requestAnimationFrame(tick);
}
function wake() { if (!E || root.classList.contains('flat')) { const s = game.want > 45; playBox.dataset.word = s && game.trap ? 'STOLEN' : 'PAID'; play.classList.toggle('dark', s); return; } if (still) { paintStill(); return; } if (!raf && live) raf = requestAnimationFrame(tick); }

/* one still picture for each part, for people who asked for less motion */
let stillReady = false; const copy = (box, draw) => { const s = $('canvas.snap', box) || box.insertBefore(Object.assign(document.createElement('canvas'), { className: 'snap' }), box.firstChild); draw(); s.width = E.w; s.height = E.h; s.getContext('2d').drawImage(canvas, 0, 0); };
function paintStill() { if (stillReady) { copy(playBox, () => drawGame(3)); } }
function snapshots() { measure(); boot = 1; canvas.remove(); panels.forEach((p, i) => copy(p, () => { const r = p.getBoundingClientRect(); vw = r.width; vh = r.height; E.size(vw, vh, Math.min(devicePixelRatio || 1, 2)); T = AT[i]; const c = frame(3); for (const g of TAGS) if (g.i === i) { p.append(g.el); const q = E.toPx(g.p); g.el.style.cssText = `opacity:1;transform:translate(${clamp(q[0] - g.el.offsetWidth / 2, 8, vw - g.el.offsetWidth - 8)}px,${q[1]}px)`; } })); stillReady = true; paintStill(); copy(helloBox, () => drawHello(3)); }

function flat() { live = false; root.classList.remove('live'); root.classList.add('flat'); stage.style.height = ''; panels.forEach(p => { p.style.cssText = ''; p.inert = false; }); says.forEach(s => s.style.transform = ''); game.want = 0; phone = innerWidth < 860; root.classList.toggle('phone', phone); mark(); wake(); under(); }
function start() {
  try { E = engine(canvas); } catch (e) { console.warn(e); E = null; } if (!E) { flat(); return; }
  if (still) { root.classList.add('still'); (document.fonts ? document.fonts.ready : Promise.resolve()).then(snapshots); let to; addEventListener('resize', () => { clearTimeout(to); to = setTimeout(snapshots, 200); }); return; }
  root.classList.add('live'); live = true; measure(); document.fonts && document.fonts.ready.then(measure);
  let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw || !phone) { lw = innerWidth; measure(); } wake(); });
  for (const [k, el] of [['pin', stage], ['play', playBox], ['hello', helloBox]]) new IntersectionObserver(e => { seen[k] = e[0].isIntersecting; wake(); }).observe(el);
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); flat(); });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; } }, { passive: true }); document.addEventListener('visibilitychange', wake); addEventListener('scroll', wake, { passive: true }); wake();
}
/* the top bar takes its colour from whatever is under it */
const bands = $$('[data-tone]'), under = () => { for (const b of bands) { const r = b.getBoundingClientRect(); if (r.top < 34 && r.bottom > 34) { const d = b.dataset.tone === 'dark'; tone(d ? 1e4 : -1); return; } } if (!live) { const p = panels.find(p => { const r = p.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; }); if (p) { const d = p.classList.contains('dark'); tone(d ? (p.classList.contains('corner') && !phone ? innerWidth * .7 : 1e4) : -1); } } };
/* past the walk the bar steps out of the way while you read down, and comes back when you scroll up */
let lastY = scrollY; addEventListener('scroll', () => { const y = scrollY; if (Math.abs(y - lastY) > 6) { bar.classList.toggle('away', y > lastY && y > stage.offsetHeight - 80 && !root.classList.contains('menu')); lastY = y; } under(); }, { passive: true }); addEventListener('resize', under);

const go = k => live ? scrollTo({ top: stage.offsetTop + AT[k] * UNIT * innerHeight, behavior: 'smooth' }) : panels[k].scrollIntoView({ behavior: still ? 'auto' : 'smooth' });
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) { e.preventDefault(); go(+g.dataset.go); root.classList.remove('menu'); } });

/* ---------- squares and sheets ---------- */
$$('.runs').forEach(r => { const [y, n] = r.dataset.n.split('/').map(Number); r.innerHTML = Array.from({ length: n }, (_, i) => `<i style="--i:${i}"${i < y ? ' class="y"' : ''}></i>`).join(''); });
$$('.pile').forEach(p => { let i = 0; p.innerHTML = p.dataset.n.split(',').map(s => { const [c, n] = s.split(':'); return Array.from({ length: +n }, () => `<i class="${c}" style="--i:${i++}"></i>`).join(''); }).join(''); });
$$('.in').forEach(el => { if (still || !('IntersectionObserver' in window)) { el.classList.add('seen'); return; } new IntersectionObserver((es, o) => es.forEach(e => { if (e.isIntersecting) { el.classList.add('seen'); o.disconnect(); } }), { rootMargin: '0px 0px -14% 0px' }).observe(el); });

$('#copy').onclick = async e => { const b = e.currentTarget; try { await navigator.clipboard.writeText('hello@efactlabs.com'); b.textContent = 'Copied'; } catch { b.textContent = 'Select it above'; } setTimeout(() => { b.textContent = 'Copy address'; }, 2200); };
$('#menu').onclick = e => e.currentTarget.setAttribute('aria-expanded', root.classList.toggle('menu')) || (toneNow = null, under(), wake()); $$('.nav a').forEach(a => a.addEventListener('click', () => { root.classList.remove('menu'); $('#menu').setAttribute('aria-expanded', false); }));

window.efact = { hold(v, t = 3) { held = true; boot = 1; T = v; put('pin'); measure(); E.size(vw, vh, Math.min(devicePixelRatio || 1, 2)); frame(t); }, game, drawGame, drawHello, free() { held = false; wake(); } };
start(); under();
