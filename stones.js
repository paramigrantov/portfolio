/* <falling-stones scene="hero|lean">: stones that fall and settle on the first screen ("hero") and lean on each other in the footer ("lean").
   Every stone has its own shadow, rendered for one lamp (upper left) at several heights: the higher the stone, the wider, paler and farther
   from it the shadow. While a stone falls, the shadow goes through these pictures by the stone's height.
   The thin dark line of contact (-foot, -touch) is there only while the stone touches: light gets into the gap at once.
   The first screen: the heading and the stones are one entrance. The page holds the text back until 'stones-ready' (never longer than HOLD in the page's
   reveal script), so the first stone is already falling while the text appears. The footer plays every time it comes into view.
   With reduced motion the stones simply lie there. Size: --k in stones.css.
   To replay by hand: document.querySelector('falling-stones').play() */
(() => {
  const BASE = new URL('.', document.currentScript.src).href;
  const DIR = BASE + 'assets/stones/';
  /* pictures of each scene, bottom to top */
  const LAYERS = {
    hero: [1, 2, 3].flatMap((n) => [0, 1, 2, 3].map((h) => `hero-${n}-ground-${h}`)).concat([1, 2, 3].flatMap((n) => [`hero-${n}`, `hero-${n}-foot`])),
    lean: ['a-ground', 'b-ground', 'a', 'a-shade', 'b', 'b-shade', 'a-foot-0', 'a-foot-1', 'a-foot-2', 'b-foot-0', 'b-foot-1', 'b-foot-2', 'lean-touch'],
  };
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const T = 'transform', O = 'opacity';
  /* height of a body: falls from h, lands at t1, then hops of the given heights and lengths */
  const fall = (t, t0, t1, h, hops) => {
    if (t <= t0) return h;
    if (t < t1) return h * (1 - ((t - t0) / (t1 - t0)) ** 2);
    let a = t1;
    for (const [up, len] of hops) { if (t < a + len) { const k = (t - a) / len; return up * 4 * k * (1 - k); } a += len; }
    return 0;
  };
  /* rocking that dies out */
  const rock = (t, t0, size, period, fade) => (t < t0 ? 0 : size * Math.sin((t - t0) / period * 2 * Math.PI) * Math.exp(-(t - t0) / fade));

  /* shadow for the height h: the two nearest pictures are mixed */
  const shadow = (set, name, levels, h, seen) => levels.forEach((l, i) => {
    const a = levels[i - 1], b = levels[i + 1];
    set(`${name}-${i}`, O, seen * (h >= l ? (b === undefined ? 1 : clamp((b - h) / (b - l))) : a === undefined ? 1 : clamp((h - a) / (l - a))));
  });
  const touch = (gap) => Math.exp(-Math.max(0, gap) / 0.9);

  /* how each stone of the footer rolls on its own outline, without slipping, per degree of tilt: shift of the middle and its rise, px */
  const ROLL = {a: {x: [-0.0, -0.593, -1.189, -1.789, -2.391, -2.996, -3.603, -4.212, -4.824, -5.438, -6.053], up: [0.0, 0.189, 0.368, 0.536, 0.694, 0.841, 0.978, 1.104, 1.219, 1.324, 1.437]}, b: {x: [0.0, 0.795, 1.595, 2.4, 3.208, 4.02, 4.837, 5.658, 6.483], up: [0.0, 0.273, 0.532, 0.777, 1.008, 1.224, 1.479, 1.731, 1.969]}};
  const pose = (n, turn) => {
    const q = Math.abs(turn), i = Math.min(Math.floor(q), ROLL[n].x.length - 2), mix = (list) => list[i] + (list[i + 1] - list[i]) * (q - i);
    return { turn, x: mix(ROLL[n].x), up: mix(ROLL[n].up) };
  };

  const SCENES = {
    hero: {
      length: 1130,
      frame(t, set) {
        [1, 2, 3].forEach((n, i) => {
          const t0 = 100 + i * 170, up = fall(t, t0, t0 + 330, 18, [[1.3, 130], [0.3, 70]]), seen = clamp((t - t0) / 170), high = up / 18;
          const turn = [-2.2, 2.6, 5][i] * high + rock(t, t0 + 330, [0.35, 0.7, 1.3][i], 300, 130);
          set('hero-' + n, T, `translateY(${-up}px) rotate(${turn}deg)`); set('hero-' + n, O, seen);
          shadow(set, 'hero-' + n + '-ground', [0, 2.67, 8, 18], up, seen); set('hero-' + n + '-foot', O, seen * touch(up));
        });
      },
    },
    /* two stones lean on each other: each is tilted inwards and would fall alone */
    lean: {
      length: 1140,
      frame(t, set) {
        /* both stand almost upright, lose balance and meet: clink; a small recoil and one more, quieter */
        const START = 20, CLINK = 480;
        const away = t < START ? 1 : t < CLINK ? 1 - ((t - START) / (CLINK - START)) ** 2 : fall(t, 0, CLINK, 0, [[0.13, 190], [0.03, 100]]);
        const a = pose('a', -10 * away), b = pose('b', 8 * away);
        for (const [n, p] of [['a', a], ['b', b]]) {
          for (const l of [n, n + '-shade']) set(l, T, `translate(${p.x}px, ${-p.up}px) rotate(${p.turn}deg)`);
          set(n + '-ground', T, `translateX(${p.x}px)`);
          set(n + '-shade', O, 1 - away * 0.4);
          shadow(set, n + '-foot', [0, 0.5, 1], away, 1);
        }
        set('lean-touch', O, touch(away * 12));
      },
    },
  };

  /* the motion is sampled into keyframes once, so the browser plays it by itself */
  const tracks = (scene) => {
    const out = {}, step = 1000 / 60, n = Math.ceil(scene.length / step);
    for (let i = 0; i <= n; i++) scene.frame(i / n * scene.length, (id, prop, v) => { ((out[id] ||= {})[prop] ||= []).push(v); });
    return out;
  };
  /* pictures ready, but never wait longer than 1.2 s: some phones leave decode() unanswered */
  const pictures = (el) => Promise.race([
    Promise.all([...el.querySelectorAll('img')].map((i) => (i.decode ? i.decode() : Promise.resolve()).catch(() => {}))),
    new Promise((go) => { setTimeout(go, 1200); }),
  ]);

  class FallingStones extends HTMLElement {
    connectedCallback() {
      /* in the source page the runtime reads the markup inside x-dc and draws it again elsewhere: leave that copy empty */
      if (this.moves || this.closest('x-dc')) return;
      this.scene = SCENES[this.getAttribute('scene')];
      this.setAttribute('aria-hidden', 'true');
      this.innerHTML = '<div>' + LAYERS[this.getAttribute('scene')].map((n) => `<img data-l="${n}" src="${DIR}${n}.webp" alt="" draggable="false">`).join('') + '</div>';
      this.moves = [];
      const hero = this.scene === SCENES.hero, tell = () => { window.stonesReady = true; window.dispatchEvent(new Event('stones-ready')); };
      if (calm.matches || !window.whenSettled) { if (hero) tell(); return; }
      this.ready();
      const r = this.getBoundingClientRect();
      if (hero && r.bottom > 0 && r.top < window.innerHeight) {
        /* a frame is drawn only in an open tab: in a background one both the text and the stones wait for the visitor */
        pictures(this).then(() => requestAnimationFrame(() => { if (this.isConnected) { tell(); this.play(); } }));
        return;
      }
      if (hero) tell();
      this.unwait = whenSettled(this, () => pictures(this), () => this.play(), hero ? undefined : () => this.ready());
    }
    disconnectedCallback() { this.unwait && this.unwait(); }
    /* the first frame, waiting */
    ready() {
      this.moves.forEach((m) => m.cancel());
      this.moves = Object.entries(tracks(this.scene)).map(([id, frames]) => this.querySelector(`[data-l="${id}"]`).animate(frames, { duration: this.scene.length }));
      this.moves.forEach((m) => m.pause());
    }
    play() { this.ready(); this.moves.forEach((m) => m.play()); }
  }
  if (!customElements.get('falling-stones')) customElements.define('falling-stones', FallingStones);
})();
