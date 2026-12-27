/* "Фото под камнем": a pile of prints held down by a river stone.
   Move the stone once (drag, click or Enter) and a draught turns the top print over.
   From then on a click on the pile turns the next print; a click on a print that lies under the stone moves the stone aside first.
   The stone is a toggle: a tap, a click or Enter on it takes it off the pile, the next one gathers the prints and puts it back on top,
   however many of them are out. See press() and gather(). When all of them are out, a button on the empty place does the same. Prints nobody has turned yet go nearer the top, under the one marked `first`.
   Dragging (mouse and pen only) just moves the stone: anywhere on the table, back on the pile too. It never gathers anything.
   Prints can be dragged too: off the pile, around the table, back onto the pile. A press without movement is a click.
   Touch has taps only: a finger that moves always scrolls the page, so nothing is dragged by mistake.
   Small screens (this.small) get a closer camera, a higher and wider flight, and a breath of air that stirs the other prints.
   A print never lands under the stone: it takes a free place, and if there is none the stone moves aside.
   The stone gives a little under the cursor (about-stone.css). The caption comes only if nobody touches the pile for CAPTION_AFTER ms
   while it is in view; with reduced motion it is there from the start.
   Before that the pile itself invites: see awaitHint(). It needs in-view.js.
   To put real photos in: edit ITEMS. photo = path to the picture (640 x 815), alt = what is on it, fact = the line on the back, first = always on top of the pile (the rest are shuffled). */
(() => {
  const BASE = new URL('.', document.currentScript.src).href;
  /* Russian and English pages share this file: the language comes from <html lang>, tr(ru, en) picks the text */
  const EN = document.documentElement.lang === 'en';
  const tr = (ru, en) => (EN ? en : ru);
  const ITEMS = [
    { photo: BASE + 'assets/about/elephant.webp', alt: tr('Селфи со слоном', 'Selfie with an elephant'), fact: tr('Слоны шершаво-приятные на ощупь!', 'Elephants feel rough and nice to touch!') },
    { photo: BASE + 'assets/about/ocean.webp', alt: tr('На камнях у океана, остров Ломбок', 'On the rocks by the ocean, Lombok island'), fact: tr('Любимое место в мире — остров Ломбок, Индонезия', 'My favorite place in the world is Lombok, Indonesia') },
    { photo: BASE + 'assets/about/lake.webp', alt: tr('У горного озера, в капюшоне и бафе', 'By a mountain lake, in a hood and a neck gaiter'), fact: tr('Люблю горы и походы, но сейчас нет времени, соскучилась!', 'I love mountains and hiking, but there’s no time for it now, I miss it!') },
    { photo: BASE + 'assets/about/orchid.webp', alt: tr('Фиолетовая орхидея', 'Purple orchid'), fact: tr('Фотографирую все цветы, которые вижу', 'I take photos of every flower I see') },
    { photo: BASE + 'assets/about/rio.webp', alt: tr('Пальмы и статуя Христа на горе в Рио', 'Palm trees and the Christ statue on a mountain in Rio'), fact: tr('Живу в Бразилии и учу португальский', 'I live in Brazil and I’m learning Portuguese') },
    { photo: BASE + 'assets/about/capybara.webp', alt: tr('Капибара в пруду', 'Capybara in a pond'), fact: tr('В парке у дома живут капибары!', 'Capybaras live in the park near my home!') },
    { photo: BASE + 'assets/about/cake.webp', alt: tr('Шоколадный торт с ягодной начинкой', 'Chocolate cake with berry filling'), fact: tr('Недавно открыла в себе чакру кондитера', 'I recently unlocked my pastry chef chakra') },
    { photo: BASE + 'assets/about/falls.webp', alt: tr('На фоне водопадов Игуасу', 'In front of the Iguazu Falls'), fact: tr('Это я!', 'This is me!'), first: true },
    { photo: BASE + 'assets/about/diving.webp', alt: tr('Два дайвера у рифа', 'Two divers by a reef'), fact: tr('Я сертифицированный дайвер, хехе', 'I’m a certified diver, hehe') },
  ];
  const CAPTION_AFTER = 5000;
  /* the invitation: its length, ms */
  const HINT = { ms: 2300 };
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const inOut = (t) => t * t * (3 - 2 * t);
  /* a new order every time, but the print marked `first` stays on top */
  const shuffle = (list, of) => list.map((v) => [of(v).first ? -1 : Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  const div = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent && parent.append(e); return e; };

  class PhotoStone extends HTMLElement {
    connectedCallback() {
      if (this.scene) return;
      this.calm = matchMedia('(prefers-reduced-motion: reduce)');
      this.touch = matchMedia('(hover: none) and (pointer: coarse)');
      const items = shuffle(ITEMS, (v) => v);
      this.scene = div('ps-scene', this);
      this.shade = div('ps-shade', this.scene);
      this.prints = items.map((item, i) => this.makePrint(item, i));
      this.stone = document.createElement('button');
      this.stone.type = 'button';
      this.stone.className = 'ps-stone';
      this.stone.innerHTML = '<img src="' + BASE + 'assets/about/pebble-shadow.webp" alt=""><img src="' + BASE + 'assets/about/pebble.webp" alt=""><span class="ps-hit"></span>';
      /* the button on the place of the pile, under the prints and the stone, see say() */
      this.again = document.createElement('button');
      this.again.type = 'button'; this.again.className = 'ps-again'; this.again.hidden = true;
      this.again.textContent = tr('Собрать снимки', 'Gather the photos');
      this.again.onclick = () => { this.gather(); this.stone.focus({ preventScroll: true }); };
      this.scene.append(this.again, this.stone);
      this.bar = div('ps-bar', this);
      this.live = div('ps-live', this);
      this.live.setAttribute('aria-live', 'polite');
      this.pile = this.prints.slice();
      this.landed = [];
      this.on = true;
      this.s = { x: 0, y: 0, vx: 0, vy: 0, r: 0 };
      this.bindStone();
      this.ro = new ResizeObserver(() => this.layout());
      this.ro.observe(this);
      this.layout();
      /* the photos are heavy: they give way to the first screen and load right after it, or as soon as the pile is a screen away */
      if (document.readyState === 'complete') this.loadPhotos();
      else window.addEventListener('load', () => this.loadPhotos(), { once: true });
      this.photosNear = new IntersectionObserver((list) => { if (list.some((e) => e.isIntersecting)) this.loadPhotos(); }, { rootMargin: '150% 0px' });
      this.photosNear.observe(this);
      this.awaitHint();
    }
    loadPhotos() { this.photosNear && this.photosNear.disconnect(); this.prints.forEach((p) => { if (!p.ph.style.backgroundImage) p.ph.style.backgroundImage = `url("${p.item.photo}")`; }); }
    disconnectedCallback() { this.photosNear && this.photosNear.disconnect(); this.stopIdle && this.stopIdle(); this.unwait && this.unwait(); this.endCurl(); clearTimeout(this.captionTimer); this.ro && this.ro.disconnect(); cancelAnimationFrame(this.raf); clearTimeout(this.timer); }

    makePrint(item, i) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'ps-print';
      const front = div('ps-face ps-front'), ph = div('ps-photo', front);
      const back = div('ps-face ps-back');
      div('ps-fact', back).textContent = item.fact;
      const flat = div('ps-flat', el);
      flat.append(front, back);
      this.scene.append(el);
      const p = { el, flat, front, back, ph, item, i, jx: (Math.random() - 0.5) * 16, jy: (Math.random() - 0.5) * 12, jr: (Math.random() - 0.5) * 11, side: 0, x: 0, y: 0, r: 0 };
      this.bindPrint(p);
      return p;
    }

    layout() {
      const W = this.clientWidth;
      if (!W || W === this.W) return;
      this.W = W;
      this.endCurl();
      const small = this.small = W < 760, w = small ? Math.min(196, W * 0.54) : clamp(W * 0.185, 176, 236), h = w * 1.25;
      this.w = w; this.h = h;
      const st = small ? w * 1.02 : w * 1.12;
      this.style.setProperty('--w', w + 'px'); this.style.setProperty('--h', h + 'px'); this.style.setProperty('--stone', st + 'px');
      /* <photo-stone axis>: on wide screens the pile starts on the page's middle axis (two equal columns, 64px gap) */
      const axis = !small && this.hasAttribute('axis') && matchMedia('(min-width: 1025px)').matches ? W / 2 + 32 : 0;
      this.style.setProperty('--axis', axis + 'px'); this.classList.toggle('on-axis', !!axis);
      this.cx = axis ? axis + w / 2 + 8 : W / 2; this.cy = h / 2 + (small ? 48 : 64);
      this.again.style.left = this.cx + 'px'; this.again.style.top = this.cy + 'px';
      const H = small ? h * 2 + st * 0.6 + 134 : h * 1.55 + 174;
      this.H = H;
      this.room();
      this.scene.style.perspective = small ? '820px' : '';
      this.homeS = { x: this.cx + w * 0.2, y: this.cy + h * 0.24 };
      this.restS = small ? { x: W - st * 0.36, y: H - st * 0.38 } : { x: this.cx + w * 0.02, y: H - st * 0.4 };
      const far = Math.min(W / 2 - w * 0.56, w * 2.3), near = Math.min(w * 1.18, far * 0.62), mid = (far + near) / 2;
      this.slots = small
        ? [[-0.24, 0, -5], [0.24, 0.05, 6], [-0.12, 0.06, 3], [0.18, -0.03, -4], [-0.26, 0.05, 7], [0.05, 0.03, -2], [0.25, 0.08, 4], [-0.2, -0.03, -3], [0.0, 0.07, 5]].map(([a, b, r]) => ({ x: this.cx + a * W, y: this.cy + h * 1.18 + b * h, r }))
        : axis
        ? [[-1.24, 0.0, -5], [1.22, -0.03, 4], [-2.42, 0.05, 5], [-1.72, 0.56, 3], [1.4, 0.55, -4], [-0.98, 0.62, -3], [-2.6, 0.62, -4], [-1.86, 0.02, 4], [1.46, 0.24, 6]].map(([a, b, r]) => ({ x: clamp(this.cx + a * w, w * 0.56, W - w * 0.56), y: this.cy + b * h, r }))
        : [[-near, 0.0, -5], [near, -0.03, 4], [-far, 0.04, 5], [far, 0.05, -5], [-mid, 0.56, 3], [mid, 0.54, -3], [-far * 1.02, 0.6, -4], [far * 1.02, 0.58, 5], [-mid, 0.06, 4]].map(([a, b, r]) => ({ x: this.cx + a, y: this.cy + b * h, r }));
      clearTimeout(this.timer);
      if (this.busy) { this.busy = false; this.prints.forEach((p) => p.fly && this.endFly(p)); this.prints.forEach((p) => { p.side = 0; }); this.pile = this.prints.slice(); this.landed = []; this.on = true; this.opened = false; this.stone.classList.remove('is-lifted'); this.say(); }
      this.st = st;
      this.landed.forEach((p, k) => { p.spot = this.slots[k]; });
      this.classList.remove('is-carrying');
      this.prints.forEach((p) => { p.hold = null; p.el.classList.remove('is-held'); if (p.fly) this.endFly(p); this.place(p); });
      Object.assign(this.s, this.on ? this.homeS : this.restS, { vx: 0, vy: 0 });
      this.target = null;
      this.drawStone();
      this.say();
    }

    /* the caption is only a safety net: it comes when the pile is in view and nobody has done anything for CAPTION_AFTER:
       no scrolling, no pointer, no keys. Any movement starts the count again */
    awaitCaption() {
      const kinds = ['scroll', 'wheel', 'pointermove', 'pointerdown', 'keydown'], opts = { passive: true, capture: true };
      const seen = () => { const r = this.pile[0] ? this.pile[0].el.getBoundingClientRect() : this.getBoundingClientRect(); return document.visibilityState === 'visible' && Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) >= r.height * 0.75; };
      const count = () => { clearTimeout(this.captionTimer); this.captionTimer = setTimeout(() => { if (this.opened || seen()) this.showCaption(); }, CAPTION_AFTER); };
      this.stopIdle = () => { clearTimeout(this.captionTimer); kinds.forEach((k) => window.removeEventListener(k, count, opts)); };
      kinds.forEach((k) => window.addEventListener(k, count, opts));
      count();
    }
    showCaption() {
      this.stopIdle && this.stopIdle();
      if (this.opened || this.known) return;
      this.captioned = true;
      this.say();
      if (!this.calm.matches) this.bar.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease' });
    }

    /* ---- the invitation ----
       Every time the pile comes into view and the stone lies on it, a draught lifts the free corner of the top print: the handwriting on the back shows for a moment.
       The stone holds the print, so the tug rocks it a little: it is loose and can be moved. Then the corner lies down again.
       With reduced motion nothing moves, only the caption comes after a while */
    awaitHint() {
      if (this.closest('x-dc')) return;
      if (!window.whenSettled) return this.showCaption();
      const top = this.pile[0];
      if (this.calm.matches) { this.unwait = whenSettled(top.el, () => {}, () => this.awaitCaption()); return; }
      /* the picture and the handwriting are needed for the curl: without them the pile just lies there */
      const photo = new Image(), font = document.fonts ? document.fonts.load('24px "Bad Script"', top.item.fact) : null;
      photo.src = top.item.photo;
      this.unwait = whenSettled(top.el, () => Promise.all([photo.decode(), font]).catch(() => {}), () => {
        if (photo.naturalWidth && this.pile[0] === top) this.hint(photo);
        if (!this.invited) { this.invited = true; this.captionTimer = setTimeout(() => this.awaitCaption(), HINT.ms); }
      }, () => { if (this.curl) { this.letGo(); this.endCurl(); } });
    }
    hint(photo) {
      if (this.opened || !this.on || this.raf || this.busy || !this.draught(photo)) return;
      const [shadow, body] = this.stone.querySelectorAll('img'), N = 40;
      /* the tug comes when the corner is almost up; the rocking dies out by itself */
      const at = (t) => { const q = t - 0.19; return q < 0 ? [0, 0] : [Math.exp(-q * 5.2) * Math.sin(q * 25), Math.exp(-q * 4.4) * Math.sin(Math.min(q * 25, Math.PI * 1.02) )]; };
      const way = Array.from({ length: N + 1 }, (_, i) => at(i / N));
      this.nudge = [
        body.animate(way.map(([rock, pull]) => ({ transform: `translate(${pull * 4 + rock * 1.4}px, ${-pull * 3}px) rotate(${rock * 5.2}deg)` })), HINT.ms),
        shadow.animate(way.map(([rock, pull]) => ({ transform: `translate(${pull * 4 + rock * 2.4}px, ${-pull * 3 + rock * 0.8}px)` })), HINT.ms),
      ];
    }
    /* both sides of a print as flat pictures for the curl; they repeat .ps-front and .ps-back */
    sides(p, photo) {
      const w = this.w, h = this.h, k = 2;
      const sheet = (paint) => { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); paint(g); return c; };
      const front = sheet((g) => {
        g.fillStyle = '#fdfcf9'; g.fillRect(0, 0, w, h);
        const bw = w - 22, bh = h - 22, z = Math.max(bw / photo.naturalWidth, bh / photo.naturalHeight), sw = bw / z, sh = bh / z;
        g.drawImage(photo, (photo.naturalWidth - sw) / 2, (photo.naturalHeight - sh) / 2, sw, sh, 11, 11, bw, bh);
        const a = 118 * Math.PI / 180, x = Math.sin(a), y = -Math.cos(a), l = (Math.abs(w * x) + Math.abs(h * y)) / 2;
        const shine = g.createLinearGradient(w / 2 - x * l, h / 2 - y * l, w / 2 + x * l, h / 2 + y * l);
        for (const [at, o] of [[0, 0.34], [0.34, 0], [0.7, 0], [1, 0.14]]) shine.addColorStop(at, `rgba(255,255,255,${o})`);
        g.fillStyle = shine; g.fillRect(0, 0, w, h);
      });
      const back = sheet((g) => {
        g.fillStyle = '#f4f1e8'; g.fillRect(0, 0, w, h);
        const size = w * 0.108, step = size * 1.42;
        g.font = `${size}px "Bad Script", cursive`; g.fillStyle = '#2c356f'; g.textBaseline = 'alphabetic';
        g.translate(w / 2, h / 2); g.rotate(-3 * Math.PI / 180); g.translate(-w / 2, -h / 2);
        let line = '', y = 26 + step * 0.72;
        for (const word of p.item.fact.split(' ')) {
          const next = line ? line + ' ' + word : word;
          if (line && g.measureText(next).width > w - 40) { g.fillText(line, 20, y); y += step; line = word; } else line = next;
        }
        g.fillText(line, 20, y);
      });
      return { front, back, k };
    }
    /* The corner bends over a curve that tightens and lets go: the paper is drawn in thin slices across the lift, each a little steeper
       than the one before. The rest of the print stays the usual flat element with the corner clipped away */
    draught(photo) {
      const p = this.pile[0], w = this.w, h = this.h;
      if (!p || p.fly || p.hold || p.side || this.curl) return false;
      const { front, back, k } = this.sides(p, photo), N = 48, PAD = 36, X0 = w * 0.22, Y1 = h * 0.8; /* only the part of the print that the corner can reach is drawn */
      const a = 50 * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), D = w * 0.53, sw = D / N;
      const ox = w - ca * D, oy = sa * D; /* the fold line runs through this point, square to the lift */
      const far = (n, m) => `${ox + sa * n - ca * m}px ${oy + ca * n + sa * m}px`;
      p.flat.style.clipPath = `polygon(${far(-900, -0.6)}, ${far(900, -0.6)}, ${far(900, 1500)}, ${far(-900, 1500)})`;
      const air = document.createElement('canvas'), g = air.getContext('2d');
      air.className = 'ps-curl';
      air.width = Math.round((w - X0 + PAD) * k); air.height = Math.round((Y1 + PAD) * k);
      air.style.cssText = `left:${X0}px;top:${-PAD}px;width:${air.width / k}px;height:${air.height / k}px`;
      p.el.append(air);
      p.el.classList.add('is-curling');
      const job = this.curl = { p, air, t0: performance.now(), free: 0 };
      const draw = job.draw = (t, ease = 1) => {
        /* lifts, flutters against the stone's weight, lies down */
        const env = (t < 0.3 ? inOut(t / 0.3) : t < 0.58 ? 1 : 1 - inOut((t - 0.58) / 0.42)) * ease;
        const bend = (158 + Math.sin((t - 0.34) * 34) * 9 * clamp((t - 0.24) * 6, 0, 1)) * env * Math.PI / 180;
        const at = []; let x = 0, z = 0;
        for (let i = 0; i < N; i++) { const an = bend * Math.min(1, (i + 0.5) / N / 0.56); at.push([x, z, an]); x += Math.cos(an) * sw; z += Math.sin(an) * sw; }
        at.push([x, z, bend]);
        g.setTransform(k, 0, 0, k, 0, 0);
        g.clearRect(0, 0, air.width, air.height);
        g.translate(ox - X0, PAD + oy); g.rotate(-a); /* now x goes along the lift, y along the fold */
        /* the shadow of the lifted paper falls to the lower right, like all the others */
        if (env > 0.01) {
          const cast = (from, clip) => {
            g.save();
            if (clip) { g.beginPath(); g.rect(0, -h * 2, D * 3, h * 4); g.clip(); }
            g.shadowColor = `rgba(40,36,62,${0.5 * Math.min(1, env * 2)})`; g.shadowBlur = (3 + 11 * env) * k; g.shadowOffsetX = 5 * env * k; g.shadowOffsetY = 7 * env * k;
            g.beginPath();
            for (let i = from; i <= N; i++) g.lineTo(at[i][0], -(D - i * sw) * sa / ca);
            for (let i = N; i >= from; i--) g.lineTo(at[i][0], (D - i * sw) * ca / sa);
            g.fillStyle = '#e9e6dd'; g.fill();
            g.restore();
          };
          /* on the print below, and on the photo itself where the corner hangs over it; none along the fold, there the paper is whole */
          cast(0, true);
          const turn = at.findIndex((q) => q[2] > Math.PI / 2);
          if (turn >= 0 && turn < N) cast(turn, false);
        }
        for (let i = 0; i < N; i++) {
          const [px, , an] = at[i], c = Math.cos(an), over = Math.cos(an) < 0;
          if (Math.abs(c) < 0.004) continue;
          g.save();
          g.translate(px, 0); g.scale(c, 1); g.translate(-i * sw, 0);
          g.beginPath(); g.rect(i * sw, -h * 2, Math.min(sw + 0.7 / Math.max(0.12, Math.abs(c)), D - i * sw), h * 4); g.clip();
          g.rotate(a); g.translate(-ox, -oy);
          if (over) { g.save(); g.translate(w, 0); g.scale(-1, 1); g.drawImage(back, 0, 0, w, h); g.restore(); } else g.drawImage(front, 0, 0, w, h);
          /* the lamp is at the upper left: the steeper the paper, the less light it gets */
          const light = over ? -(0.77 * c - 0.13 * Math.sin(an)) : 0.77 * c - 0.13 * Math.sin(an);
          g.fillStyle = `rgba(44,40,60,${clamp((1 - light / 0.77) * 0.36, 0, 0.36)})`; g.fillRect(0, 0, w, h);
          g.restore();
        }
        if (!this.raf) this.pose(p, -1.5 * env, 1 * env);
      };
      const frame = (now) => {
        if (this.curl !== job) return;
        const t = clamp((now - job.t0) / HINT.ms, 0, 1), left = job.free ? 1 - inOut(clamp((now - job.free) / 200, 0, 1)) : 1;
        draw(t, left);
        if (t < 1 && left > 0) requestAnimationFrame(frame); else this.endCurl();
      };
      frame(job.t0);
      return true;
    }
    /* somebody took the stone: the corner drops quickly and the stone stops rocking */
    letGo() { if (this.curl && !this.curl.free) this.curl.free = performance.now(); (this.nudge || []).forEach((n) => n.cancel()); this.nudge = null; }
    endCurl() {
      const c = this.curl;
      if (!c) return;
      this.curl = null;
      c.air.remove();
      c.p.flat.style.clipPath = '';
      c.p.el.classList.remove('is-curling');
      if (!c.p.fly && !c.p.hold && !this.raf) this.pose(c.p);
    }

    /* until the stone is moved there is nothing below the pile, so no empty room is kept there */
    room() {
      this.style.setProperty('--scene', (this.wide ? this.H : this.cy + this.h * 0.5 + 72) + 'px');
    }

    place(p) {
      const k = this.landed.indexOf(p);
      if (k >= 0) { Object.assign(p, p.spot); p.el.style.zIndex = 100 + (p.z || k); }
      else { const n = this.pile.indexOf(p); p.x = this.cx + p.jx; p.y = this.cy + p.jy; p.r = p.jr; p.el.style.zIndex = 50 - n; }
      p.el.classList.toggle('is-down', k >= 0);
      p.el.classList.toggle('is-top', this.pile[0] === p);
      p.el.tabIndex = k >= 0 || this.pile[0] === p ? 0 : -1;
      p.el.setAttribute('aria-hidden', k >= 0 || this.pile[0] === p ? 'false' : 'true');
      this.face(p);
      this.pose(p);
    }
    face(p) {
      p.front.style.visibility = p.side ? 'hidden' : 'visible';
      p.back.style.visibility = p.side ? 'visible' : 'hidden';
      p.el.setAttribute('aria-label', p.side ? tr(`На обороте: ${p.item.fact}. Перевернуть`, `On the back: ${p.item.fact}. Turn over`) : tr(`Снимок: ${p.item.alt}. Перевернуть`, `Photo: ${p.item.alt}. Turn over`));
    }
    pose(p, dx = 0, dy = 0, extra = '') { p.el.style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) rotate(${p.r}deg) ${extra}`; }

    /* a finger has no hover: the thing gives a little under it at once, before the tap is finished */
    pressable(el, which) {
      let on = null;
      const off = () => { if (on) { on.classList.remove('is-press'); on = null; } };
      el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.busy) { off(); on = which(); on.classList.add('is-press'); } });
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, off);
    }
    /* The button can be let go outside the thing, before it is captured: the whole window listens for that.
       A release can also get lost (a context menu, a system shortcut): then the next move comes with no button pressed and ends the drag */
    onRelease(up) {
      const kinds = ['pointerup', 'pointercancel'], once = (e) => { kinds.forEach((k) => window.removeEventListener(k, once, true)); up(e); };
      kinds.forEach((k) => window.addEventListener(k, once, true));
    }
    /* moving paper pushes air: the prints around it stir and lie down again, the nearer the more */
    stir(at, but, power) {
      if (!this.small || this.calm.matches) return;
      this.prints.forEach((q) => {
        if (q === but || q.fly || q.hold) return;
        const n = this.pile.indexOf(q);
        if (n > 3 || (n >= 0 && this.on)) return;
        const dx = q.x - at.x, dy = q.y - at.y, l = Math.hypot(dx, dy) || 1, near = Math.max(0, 1 - l / (this.h * 1.7)) * power;
        if (near < 0.05) return;
        const a = -q.r * Math.PI / 180, ux = dx / l, uy = dy / l;
        const mx = (ux * Math.cos(a) - uy * Math.sin(a)) * near * 7, my = (ux * Math.sin(a) + uy * Math.cos(a)) * near * 7, rot = (q.i % 2 ? 1 : -1) * near * 2.6;
        q.flat.animate([
          { transform: 'none', easing: 'cubic-bezier(.3,0,.3,1)' },
          { transform: `translate(${mx}px, ${my}px) rotate(${rot}deg) scale(${1 + near * 0.022})`, offset: 0.32, easing: 'cubic-bezier(.45,0,.25,1)' },
          { transform: 'none' },
        ], { duration: 950, delay: n > 0 ? n * 45 : 0 });
      });
    }
    /* reduced motion: no flight, the print changes its side with a soft fade */
    fade(p) { p.flat.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease' }); }

    /* ---- stone ---- */
    bindStone() {
      const st = this.stone;
      let d = null;
      this.pressable(st, () => st);
      st.addEventListener('pointerdown', (e) => {
        if (e.button || e.pointerType === 'touch' || this.busy) return;
        d = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: this.s.x, sy: this.s.y, moved: false };
        this.onRelease(up);
        try { st.setPointerCapture(e.pointerId); } catch (_) {}
      });
      st.addEventListener('pointermove', (e) => {
        if (!d || e.pointerId !== d.id) return;
        if (!(e.buttons & 1)) return up(e);
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.moved && Math.hypot(dx, dy) < 6) return;
        d.moved = true;
        this.want = null;
        st.classList.add('is-held');
        this.goStone({ x: clamp(d.sx + dx, this.w * 0.3, this.W - this.w * 0.3), y: clamp(d.sy + dy, this.w * 0.2, this.H - this.w * 0.62) }, true);
      });
      const up = (e) => {
        if (!d || e.pointerId !== d.id) return;
        this.dragged = d.moved;
        const moved = d.moved;
        d = null;
        st.classList.remove('is-held');
        if (moved && this.target && this.pile.length) { /* with no pile there is nothing to hold down: it lies where it was put */
          if (this.over(this.target)) this.goStone(this.homeS);
          else if (this.hits(this.target, this.deck)) {
            /* dropped on the edge of the pile: let it slide the rest of the way off */
            const a = this.deck, q = { ...this.target }, l = Math.hypot(q.x - a.x, q.y - a.y) || 1, ux = (q.x - a.x) / l, uy = (q.y - a.y) / l;
            for (let i = 0; i < 80 && this.hits(q, a); i++) { q.x += ux * 6; q.y += uy * 6; }
            const inside = q.x > this.w * 0.3 && q.x < this.W - this.w * 0.3 && q.y > this.w * 0.2 && q.y < this.H - this.w * 0.5;
            this.goStone(inside ? q : this.park(a));
          }
        }
        setTimeout(() => { this.dragged = false; }, 0);
      };
      st.addEventListener('click', () => { if (!this.dragged) this.press(); });
      st.addEventListener('keydown', (e) => { if (e.repeat && e.key === 'Enter') e.preventDefault(); }); /* a held key is one press */
    }
    /* the first press opens the pile, the next one closes it. The second half of a double click is not an answer to the first */
    press() {
      const now = performance.now();
      if (this.busy || now - (this.lastPress || -1e9) < 600) return;
      this.lastPress = now;
      if (this.pile.length && this.hits(this.target || this.s, this.deck)) this.goStone(this.park(this.deck)); else this.gather();
    }
    /* does the stone at q cover any part of a print at a? (ellipse against rectangle, with a small margin) */
    hits(q, a) {
      /* the pile is a little wider than one print; a single print is taken with its turn */
      const pile = a.r === undefined, hx = pile ? this.w * 0.54 : this.w * 0.5 + 6, hy = pile ? this.h * 0.53 : this.h * 0.5 + 6;
      const t = -(a.r || 0) * Math.PI / 180, ox = q.x + this.st * 0.01 - a.x, oy = q.y + this.st * 0.01 - a.y;
      const dx = Math.max(0, Math.abs(ox * Math.cos(t) - oy * Math.sin(t)) - hx), dy = Math.max(0, Math.abs(ox * Math.sin(t) + oy * Math.cos(t)) - hy);
      return Math.hypot(dx / (this.st * 0.26), dy / (this.st * 0.212)) < 1;
    }
    stoneOn(a) { return this.hits(this.s, a) || (!!this.target && this.hits(this.target, a)); }
    get deck() { return { x: this.cx, y: this.cy }; }
    /* a place on the table for a print: one of the usual ones, else the least crowded spot the stone does not touch */
    pick(p) {
      const others = this.landed.filter((q) => q !== p).map((q) => q.spot);
      const lap = (a, b) => Math.max(0, 1 - Math.abs(a.x - b.x) / this.w) * Math.max(0, 1 - Math.abs(a.y - b.y) / this.h);
      const free = this.slots.filter((s) => !others.includes(s) && !this.stoneOn(s));
      const usual = free.find((s) => others.every((o) => lap(s, o) < 0.4)) || free[0];
      if (usual) return usual;
      let best = null, cost = 1e9;
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 6; j++) {
        const a = { x: lerp(this.w * 0.52, this.W - this.w * 0.52, i / 12), y: lerp(this.cy, this.H - this.h * 0.52, j / 6), r: ((i * 5 + j * 3) % 11) - 5 };
        if (this.stoneOn(a) || lap(a, this.deck) > 0.04) continue;
        const v = others.reduce((sum, o) => sum + lap(a, o), 0) + Math.hypot(a.x - this.cx, a.y - this.cy) / this.W * 0.2;
        if (v < cost) { cost = v; best = a; }
      }
      return best;
    }
    /* where the stone goes by itself to clear a: its usual resting place, else the nearest one, with no print under it if there is such a place */
    park(a) {
      const clear = (q) => !this.hits(q, a) && !(this.pile.length && this.hits(q, this.deck));
      const empty = (q) => clear(q) && !this.landed.some((p) => this.hits(q, p.hold || p.spot || p));
      if (empty(this.restS)) return this.restS;
      let best = null, cost = 1e9;
      for (const fits of [empty, clear]) {
        for (let i = 0; i <= 20; i++) for (let j = 0; j <= 14; j++) {
          const q = { x: lerp(this.w * 0.45, this.W - this.w * 0.45, i / 20), y: lerp(this.w * 0.4, this.H - this.w * 0.45, j / 14) };
          const d = Math.hypot(q.x - this.s.x, q.y - this.s.y);
          if (d < cost && fits(q)) { cost = d; best = q; }
        }
        if (best) return best;
        if (fits(this.restS)) return this.restS;
      }
      return this.restS;
    }
    over(q) { return Math.abs(q.x - this.cx) < this.w * 0.62 && Math.abs(q.y - this.cy) < this.h * 0.6; }

    goStone(to, hand, lifted) {
      this.letGo();
      if (!lifted) this.stone.classList.remove('is-lifted');
      this.target = { x: to.x, y: to.y };
      this.hand = !!hand;
      if (!this.wide) { this.wide = true; this.room(); }
      if (this.calm.matches) { Object.assign(this.s, this.target, { vx: 0, vy: 0 }); this.target = null; this.drawStone(); this.checkStone(); return; }
      if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame((t) => this.tick(t)); }
    }
    /* Heavy, critically damped follow: it lags behind the hand and never bounces */
    tick(now) {
      const dt = Math.min(0.032, (now - this.last) / 1000), s = this.s;
      this.last = now;
      const k = this.hand ? 190 : 46, c = 2 * Math.sqrt(k), g = this.target;
      if (!g) { this.raf = 0; return; }
      for (let i = 0; i < 2; i++) {
        s.vx += (k * (g.x - s.x) - c * s.vx) * dt / 2; s.vy += (k * (g.y - s.y) - c * s.vy) * dt / 2;
        s.x += s.vx * dt / 2; s.y += s.vy * dt / 2;
      }
      s.r += (clamp(s.vx * 0.012 - s.vy * 0.006, -9, 9) - s.r) * Math.min(1, dt * 5);
      this.drawStone();
      this.checkStone();
      const top = this.pile[0];
      this.putDown();
      if (top && !top.fly && this.on && !this.busy && !this.stone.classList.contains('is-lifted')) this.pose(top, clamp((s.x - this.homeS.x) * 0.12, -9, 9), clamp((s.y - this.homeS.y) * 0.12, -9, 9));
      const still = Math.hypot(s.vx, s.vy) < 3 && Math.hypot(g.x - s.x, g.y - s.y) < 0.5 && Math.abs(s.r) < 0.15;
      this.raf = still ? 0 : requestAnimationFrame((t) => this.tick(t));
    }
    /* carried in the air while the prints gather, the stone touches the paper only at the very end */
    putDown() { if (!this.busy && Math.hypot(this.homeS.x - this.s.x, this.homeS.y - this.s.y) < 14) this.stone.classList.remove('is-lifted'); }
    drawStone() { this.stone.style.transform = `translate(${this.s.x}px, ${this.s.y}px) rotate(${this.s.r}deg)`; this.stone.style.setProperty('--turn', -this.s.r + 'deg'); }

    checkStone() {
      const on = this.hits(this.s, this.deck);
      if (on === this.on) return;
      this.on = on;
      if (this.busy) return;
      clearTimeout(this.timer);
      const top = this.pile[0];
      /* the draught comes only the first time; later the stone leaves the pile without any effect on it */
      if (!on && top && !this.opened) this.timer = setTimeout(() => { if (!this.on && this.pile[0] === top && !top.fly) this.blow(top); }, this.calm.matches ? 0 : 260);
      else if (on && top && !top.fly) this.pose(top);
      this.say();
    }

    /* ---- paper ---- */
    raise(p) { p.z = this.top = Math.max(this.top || 0, ITEMS.length) + 1; }
    /* the print that has just become the top one can be taken */
    promote(focus) {
      const next = this.pile[0];
      if (!next) return;
      next.el.classList.add('is-top');
      next.el.tabIndex = 0;
      next.el.setAttribute('aria-hidden', 'false');
      if (focus) next.el.focus({ preventScroll: true });
    }
    bindPrint(own) {
      const el = own.el;
      let d = null, dragged = false;
      this.pressable(el, () => (this.pile.includes(own) ? this.pile[0] : own).el);
      el.addEventListener('pointerdown', (e) => {
        dragged = false;
        /* the edge of a lower print belongs to the pile, so the top one is taken */
        const p = this.pile.includes(own) ? this.pile[0] : own;
        if (e.button || e.pointerType === 'touch' || this.busy || p.fly) return;
        d = { id: e.pointerId, p, x: e.clientX, y: e.clientY, px: p.x, py: p.y, hold: null };
        this.onRelease(up);
      });
      el.addEventListener('pointermove', (e) => {
        if (!d || e.pointerId !== d.id) return;
        if (!(e.buttons & 1)) return up(e);
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!d.hold) {
          if (Math.hypot(dx, dy) < 6 || d.p.fly || this.busy) return;
          try { el.setPointerCapture(e.pointerId); } catch (_) {}
          dragged = true;
          d.hold = this.grab(d.p);
        }
        /* in the hand it goes wherever the pointer goes, but stays whole inside the window; drop() brings it back to the table */
        const v = this.view();
        d.hold.x = clamp(d.px + dx, v.l, v.r);
        d.hold.y = clamp(d.py + dy, v.t, v.b);
      });
      const up = (e) => {
        if (!d || e.pointerId !== d.id) return;
        if (d.hold && d.p.hold === d.hold) this.drop(d.p);
        d = null;
      };
      el.addEventListener('click', () => {
        if (dragged) { dragged = false; return; }
        this.tap(this.pile.includes(own) ? this.pile[0] : own);
      });
    }
    /* where the middle of a print can be for the whole print to be seen in the window */
    view() {
      const x = this.w * 0.5 + 16, y = this.h * 0.5 + 14, s = this.scene.getBoundingClientRect();
      return { l: x - s.left, r: document.documentElement.clientWidth - s.left - x, t: y - s.top, b: window.innerHeight - s.top - y };
    }
    grab(p) {
      this.letGo(); this.endCurl();
      this.classList.add('is-carrying');
      this.opened = this.wide = true;
      this.room();
      clearTimeout(this.timer);
      this.want = null;
      if (this.pile[0] === p) { this.pile.shift(); this.landed.push(p); this.promote(); }
      this.raise(p);
      p.spot = { x: p.x, y: p.y, r: p.r };
      this.place(p);
      if (this.stoneOn(p)) this.goStone(this.park(p)); /* pressed by the stone: it gives way first */
      p.hold = { x: p.x, y: p.y, r: p.r, free: false, tilt: 0, vx: 0, vy: 0, last: performance.now() };
      const hold = p.hold;
      const step = (now) => { if (p.hold === hold) { this.carry(p, hold, now); if (p.hold === hold) requestAnimationFrame(step); } };
      requestAnimationFrame(step);
      this.say();
      return hold;
    }
    /* paper follows the hand almost at once and leans a little against the movement */
    carry(p, h, now) {
      const dt = clamp((now - h.last) / 1000, 0, 0.032);
      h.last = now;
      if (!h.free) {
        if (this.hits(this.s, p)) return;
        h.free = true;
        p.el.style.zIndex = 950;
        p.el.classList.add('is-held');
      }
      if (this.calm.matches) { p.x = h.x; p.y = h.y; p.r = h.r; }
      else {
        const k = h.down ? 150 : 520, c = 2 * Math.sqrt(k);
        for (let i = 0; i < 3; i++) {
          h.vx += (k * (h.x - p.x) - c * h.vx) * dt / 3; h.vy += (k * (h.y - p.y) - c * h.vy) * dt / 3;
          p.x += h.vx * dt / 3; p.y += h.vy * dt / 3;
        }
        p.r += (h.r - p.r) * Math.min(1, dt * 8);
        h.tilt += (clamp(h.vx * 0.006, -7, 7) - h.tilt) * Math.min(1, dt * 7);
      }
      p.el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r + h.tilt}deg)`;
      if (h.down && Math.hypot(h.x - p.x, h.y - p.y) < 0.5 && Math.hypot(h.vx, h.vy) < 4 && Math.abs(h.tilt) < 0.1 && Math.abs(h.r - p.r) < 0.1) this.settle(p);
    }
    drop(p) {
      const h = p.hold;
      h.down = true;
      const v = this.view();
      h.x = clamp(h.x, Math.max(v.l, this.w * 0.2), Math.min(v.r, this.W - this.w * 0.2));
      h.y = clamp(h.y, this.h * 0.4, this.H - this.h * 0.4);
      p.el.classList.remove('is-held');
      const stoneAway = !this.stoneOn(this.deck);
      if (this.pile.length && stoneAway && this.over(h)) {
        /* back onto the pile, whichever side is up */
        this.pile[0].el.classList.remove('is-top');
        this.landed.splice(this.landed.indexOf(p), 1);
        this.pile.unshift(p);
        Object.assign(h, { x: this.cx + p.jx, y: this.cy + p.jy, r: p.jr });
      } else {
        if (this.stoneOn(h)) {
          /* put onto the stone: the paper slides off to the nearest free place */
          let best = null, cost = 1e9;
          for (let i = 0; i <= 24; i++) for (let j = 0; j <= 14; j++) {
            const a = { x: lerp(this.w * 0.45, this.W - this.w * 0.45, i / 24), y: lerp(this.h * 0.5, this.H - this.h * 0.45, j / 14) };
            const v = Math.hypot(a.x - h.x, a.y - h.y);
            if (v < cost && !this.stoneOn({ ...a, r: h.r }) && !(this.pile.length && this.over(a))) { cost = v; best = a; }
          }
          if (best) Object.assign(h, best); else this.goStone(this.park(h));
        }
        p.spot = { x: h.x, y: h.y, r: h.r };
      }
      this.say();
    }
    settle(p) { p.hold = null; this.classList.toggle('is-carrying', this.prints.some((q) => q.hold)); p.el.classList.remove('is-held'); this.pile.forEach((q) => { if (!q.hold && !q.fly) this.place(q); }); if (this.landed.includes(p)) this.place(p); }

    tap(p) {
      if (!p || p.fly || this.busy) return;
      if (p.hold) { Object.assign(p, { x: p.hold.x, y: p.hold.y, r: p.hold.r }); this.settle(p); }
      const go = () => { if (p.fly || this.busy) return; if (this.pile[0] === p) { const now = performance.now(); if (now - (this.lastBlow || 0) > 300) this.blow(p, true); } else if (this.landed.includes(p)) this.turn(p); };
      if (!this.stoneOn(p)) return go();
      const first = !this.opened && this.pile[0] === p;
      this.want = first ? null : p;
      this.goStone(this.park(p));
      if (first) return;
      if (this.calm.matches) return go();
      this.whenClear(p, () => { if (this.want === p) { this.want = null; go(); } });
    }
    whenClear(a, then, n = 0) { if (n > 60 || !this.hits(this.s, a)) then(); else setTimeout(() => this.whenClear(a, then, n + 1), 40); }
    blow(p, click) {
      const spot = this.pick(p) || this.slots.find((s) => !this.landed.some((q) => q.spot === s)) || this.slots[0];
      if (this.stoneOn(spot)) {
        /* no free place at all: the stone makes room first */
        this.goStone(this.park(spot));
        if (!this.calm.matches) { this.opened = true; this.whenClear(spot, () => { if (this.pile[0] === p && !p.fly && !this.busy) this.blow(p, click); }); return; }
      }
      const focused = document.activeElement === p.el;
      this.opened = true;
      this.lastBlow = performance.now();
      p.el.style.pointerEvents = 'none'; /* the next click reaches the pile while this print is in the air */
      p.spot = spot;
      const from = { x: p.x, y: p.y, r: p.r };
      this.pile.shift();
      this.landed.push(p);
      this.raise(p);
      const to = 1 - p.side;
      const done = () => { p.side = to; p.seen = true; this.place(p); if (to) this.live.textContent = tr(`На обороте снимка: ${p.item.fact}`, `On the back of the photo: ${p.item.fact}`); this.say(); if (focused && !this.again.hidden) this.again.focus({ preventScroll: true }); };
      this.promote(focused);
      if (this.calm.matches) { p.el.style.pointerEvents = ''; done(); return this.fade(p); }
      this.stir(from, p, 0.8);
      this.fly(p, from, spot, (click ? 1250 : 1500) + (this.small ? 250 : 0), 1, done, false, true);
      this.say();
    }
    turn(p) {
      this.raise(p);
      const to = 1 - p.side, done = () => { p.side = to; p.seen = true; this.place(p); if (to) this.live.textContent = tr(`На обороте снимка: ${p.item.fact}`, `On the back of the photo: ${p.item.fact}`); };
      if (this.calm.matches) { done(); return this.fade(p); }
      const at = { x: p.x, y: p.y, r: p.r };
      this.fly(p, at, at, this.small ? 1150 : 900, this.small ? 0.8 : 0.55, done);
    }
    /* The stone answers at once: it lifts. The prints slide together, whatever is on the table and in the air, and the stone comes down last */
    gather() {
      if (this.busy) return;
      this.letGo(); this.endCurl();
      clearTimeout(this.timer);
      this.stopIdle && this.stopIdle();
      this.want = null; this.captioned = false; this.known = true;
      /* the order of the new pile is known at once: the bottom print goes first, so nothing changes places at the end */
      if (this.prints.every((p) => p.seen)) this.prints.forEach((p) => { p.seen = false; });
      const rank = (p) => (p.item.first ? 0 : p.seen ? 2 : 1);
      const next = [...this.pile, ...shuffle(this.landed, (p) => p.item)].sort((a, b) => rank(a) - rank(b));
      const finish = () => {
        this.busy = false;
        this.pile = next;
        this.landed = []; this.top = 0; this.opened = false;
        this.prints.forEach((p) => { p.z = 0; p.side = 0; });
        this.prints.forEach((p) => this.place(p));
        this.live.textContent = tr('Снимки снова в стопке', 'The photos are back in the pile');
        this.putDown();
        this.say();
      };
      if (this.calm.matches) { finish(); return this.goStone(this.homeS); }
      this.busy = true;
      const run = this.run = {}, live = () => this.busy && this.run === run;
      /* a print on its way down from the hand goes to the pile from where it is */
      this.prints.forEach((p) => { if (p.hold) { p.hold = null; p.el.classList.remove('is-held'); } if (p.fly) p.fly.rate = 3; });
      this.classList.remove('is-carrying');
      const list = next.filter((p) => this.landed.includes(p) || p.side || p.fly).reverse();
      const aside = this.hits(this.s, this.deck) || list.some((p) => this.hits(this.s, p));
      this.stone.classList.add('is-lifted');
      if (aside) this.goStone(this.restS, false, true);
      const home = () => { if (live()) this.goStone(this.homeS, false, true); };
      next.forEach((p, n) => { if (!list.includes(p)) p.el.style.zIndex = 880 - n; });
      let left = list.length, waiting = left;
      const go = (p) => {
        if (!live()) return;
        if (p.fly) { p.fly.then = () => go(p); return; }
        p.el.style.zIndex = 880 - next.indexOf(p);
        if (!--waiting) setTimeout(home, 260);
        this.sweep(p, { x: this.cx + p.jx, y: this.cy + p.jy, r: p.jr }, p.side ? 640 : 540, () => { if (live() && !--left) finish(); });
      };
      list.forEach((p, i) => setTimeout(() => go(p), (aside ? 240 : 90) + i * 60));
      if (!left) { home(); finish(); }
      this.say();
    }

    /* Nine prints in the air at once are too heavy for the bending sheet of fly(): here each print is one stiff card,
       and its whole way is handed to the browser beforehand, so it stays smooth whatever the page is busy with */
    sweep(p, to, ms, done) {
      const from = { x: p.x, y: p.y, r: p.r }, turns = p.side, dir = to.x >= from.x ? 1 : -1, SWAP = 0.42, N = 24;
      const shade = this.shade.cloneNode(); this.scene.append(shade);
      shade.style.zIndex = 799; shade.style.filter = 'blur(10px)'; shade.style.willChange = 'transform, opacity';
      const card = [], shadow = [];
      const at = (t, phi) => {
        const go = 1 - Math.pow(1 - t, 2.4) * (1 + 1.2 * t), up = Math.sin(Math.PI * t) * (turns ? 1 : 0.45);
        const x = lerp(from.x, to.x, go), y = lerp(from.y, to.y, go), r = lerp(from.r, to.r, go), edge = Math.abs(Math.sin(phi * Math.PI / 180));
        card.push({ offset: t, transform: `translate3d(${x}px, ${y - up * this.h * 0.05}px, ${up * 40 + edge * this.w * 0.5}px) rotateZ(${r}deg) rotateY(${phi}deg)` });
        shadow.push({ offset: t, opacity: up * 0.34, transform: `translate(${x + up * 22}px, ${y + up * 30}px) rotate(${r}deg) scaleX(${Math.max(0.16, 1 - edge)})` });
      };
      for (let i = 0; i <= N; i++) {
        const t = i / N, turn = turns ? inOut(clamp(t / (SWAP * 2), 0, 1)) * 180 : 0;
        at(t, (turn > 90 ? turn - 180 : turn) * dir);
        /* edge-on nobody sees the sheet: the back gives way to the photo here */
        if (turns && t < SWAP && (i + 1) / N > SWAP) { at(SWAP, 90 * dir); at(SWAP, -90 * dir); }
      }
      const anims = [p.el.animate(card, ms), shade.animate(shadow, ms)];
      if (turns) {
        p.front.style.visibility = p.back.style.visibility = 'visible';
        const face = (el, a, b) => anims.push(el.animate([{ offset: 0, opacity: a }, { offset: SWAP, opacity: a }, { offset: SWAP, opacity: b }, { offset: 1, opacity: b }], ms));
        face(p.front, 0, 1); face(p.back, 1, 0);
      }
      p.fly = { anims, shade, side: 0 };
      anims[0].onfinish = () => { Object.assign(p, to); this.endFly(p); this.face(p); this.pose(p); done(); };
    }

    /* The print is cut into strips laid along a curve, so the paper bends as it turns */
    fly(p, a, b, ms, lift, done, noflip, seek) {
      this.endCurl();
      b = { x: b.x, y: b.y, r: b.r };
      const S = this.small, STRIPS = 20, w = this.w, h = this.h, sw = w / STRIPS, dir = b.x >= a.x ? 1 : -1, back = p.side;
      const rise = S ? 0.17 : 0.03, near = S ? 120 : 60, swing = S && seek ? w * 0.2 * dir : 0;
      let felt = false;
      const air = div('ps-air'), strips = [];
      for (let i = 0; i < STRIPS; i++) {
        const s = div('ps-strip', air), A = div('', s), B = div('', s);
        s.style.width = sw + 1 + 'px';
        const fa = (back ? p.back : p.front).cloneNode(true), fb = (back ? p.front : p.back).cloneNode(true);
        fa.style.visibility = fb.style.visibility = 'visible';
        fa.style.left = -i * sw + 'px';
        fb.style.left = -(STRIPS - 1 - i) * sw + 'px';
        B.style.transform = 'rotateY(180deg)';
        A.append(fa); B.append(fb);
        const ia = document.createElement('i'), ib = document.createElement('i');
        A.append(ia); B.append(ib);
        strips.push({ s, ia, ib });
      }
      p.flat.style.display = 'none';
      p.el.append(air);
      p.el.style.transformStyle = 'preserve-3d';
      p.el.style.zIndex = 800;
      const shade = this.shade.cloneNode(); this.scene.append(shade); shade.style.zIndex = 799;
      if (S) { shade.style.filter = 'blur(13px)'; shade.style.willChange = 'transform, opacity'; } /* a blur that changes every frame is too slow on phones */
      const job = { air, shade, clock: 0, last: performance.now(), rate: 1, side: noflip ? p.side : 1 - p.side, leaving: !!seek };
      p.fly = job;
      const frame = (now) => {
        if (p.fly !== job) return;
        job.clock += Math.max(0, now - job.last) * job.rate; job.last = now; /* gather() hurries what is still in the air */
        const t = clamp(job.clock / ms, 0, 1);
        /* the stone was put where the print is heading: steer to another place while still in the air */
        if (seek) {
          if (t < 0.8 && this.stoneOn(p.spot)) p.spot = this.pick(p) || p.spot;
          for (const k of ['x', 'y', 'r']) b[k] += (p.spot[k] - b[k]) * (t > 0.92 ? 0.5 : 0.14);
        }
        /* the edge lifts first, then the sheet lets go, then it settles */
        const turn = noflip ? 0 : inOut(clamp((t - 0.06) / 0.74, 0, 1));
        const go = inOut(clamp((t - 0.16) / 0.78, 0, 1));
        const up = Math.sin(Math.PI * Math.pow(t, 0.8)) * lift;
        const sway = Math.sin(t * Math.PI * 3) * (1 - t) * 7 * lift;
        const bend = (Math.sin(Math.PI * clamp(t / 0.9, 0, 1)) * 78 + Math.sin(t * 13) * 14 * (1 - t)) * (0.45 + 0.55 * lift) * dir;
        const phi = turn * 180 * dir;
        const x = lerp(a.x, b.x, go) + Math.sin(Math.PI * 2 * go) * swing * (1 - go * 0.5), y = lerp(a.y, b.y, go) - up * h * rise, r = lerp(a.r, b.r, go) + sway * 0.6;
        const edge = Math.abs(Math.sin(phi * Math.PI / 180)) * w * 0.5;
        p.el.style.transform = `translate3d(${x}px, ${y}px, ${edge + up * near}px) rotateZ(${r}deg) rotateX(${sway}deg) rotateY(${phi}deg)`;
        let px = 0, pz = 0; const pts = [];
        for (let i = 0; i < STRIPS; i++) {
          const an = ((i + 0.5) / STRIPS - 0.5) * bend, ra = an * Math.PI / 180;
          pts.push([px, pz, an]); px += Math.cos(ra) * sw; pz -= Math.sin(ra) * sw;
        }
        const ox = (w - px) / 2, oz = pz / 2 - Math.min(...pts.map((q) => q[1])) * 0;
        strips.forEach((q, i) => {
          const [qx, qz, an] = pts[i];
          q.s.style.transform = `translate3d(${ox + qx}px, 0, ${qz - oz}px) rotateY(${an}deg)`;
          const n = Math.cos((phi + an - 28) * Math.PI / 180);
          const dark = (1 - Math.abs(n)) * (S ? 0.26 : 0.36) * Math.min(1, t * 8, (1 - t) * 8);
          q.ia.style.opacity = dark; q.ib.style.opacity = dark;
        });
        const hgt = up + edge / w;
        shade.style.transform = `translate(${x + hgt * 46}px, ${y + up * h * rise + hgt * 62}px) rotate(${r}deg) scaleX(${Math.max(0.16, Math.abs(Math.cos(phi * Math.PI / 180)))})`;
        if (!S) shade.style.filter = `blur(${5 + hgt * 20}px)`;
        shade.style.opacity = Math.min(1, t * 7, (1 - t) * 7) * (0.5 - Math.min(0.28, hgt * 0.2));
        if (!felt && t > 0.84 && !noflip) { felt = true; this.stir({ x, y }, p, seek ? 1 : 0.6); }
        if (t < 1) requestAnimationFrame(frame); else {
          this.endFly(p);
          if (!job.then) return done();
          Object.assign(p, b); this.face(p); this.pose(p); job.then();
        }
      };
      frame(job.last);
    }
    endFly(p) {
      if (p.fly.anims) p.fly.anims.forEach((a) => a.cancel()); else p.fly.air.remove();
      p.fly.shade.remove(); p.side = p.fly.side; p.fly = null;
      p.el.style.pointerEvents = '';
      p.flat.style.display = ''; p.el.style.transformStyle = '';
    }

    say() {
      const n = this.pile.length;
      this.stone.setAttribute('aria-label', this.on && n ? tr('Камень на стопке снимков. Сдвинуть', 'Stone on the pile of photos. Move it') : tr('Собрать снимки', 'Gather the photos'));
      this.bar.style.top = (!this.opened ? this.cy + this.h * 0.5 + 72 : this.H) + 'px';
      /* every print is out: the button waits on the empty place of the pile */
      const over = !n && !this.busy && !this.prints.some((p) => p.fly && p.fly.leaving);
      if (over && this.again.hidden && !this.calm.matches) this.again.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, easing: 'ease' });
      this.again.hidden = !over;
      this.bar.textContent = this.busy || !n ? '' : this.opened || !this.captioned ? '' : (this.touch.matches ? tr('Нажмите на камень', 'Tap the stone') : tr('Сдвиньте камень', 'Move the stone'));
    }
  }
  if (!customElements.get('photo-stone')) customElements.define('photo-stone', PhotoStone);
})();
