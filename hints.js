/* Handwritten notes for <button class="term" data-note="...">: mouse hover, keyboard focus or tap.
   A note is put in one place by the word and stays there; it never moves the text and never follows the cursor. */
(() => {
  if (window.__hints) return;
  window.__hints = true;
  const made = new WeakMap();
  let count = 0, open = null, timer = 0;

  const make = (term) => {
    let el = made.get(term);
    if (!el) {
      el = document.createElement('div');
      el.className = 'hint';
      el.id = 'hint-' + (++count);
      el.setAttribute('role', 'tooltip');
      el.innerHTML = '<div class="h-body">'
        + '<svg class="h-side" viewBox="0 0 34 20" aria-hidden="true"><path pathLength="1" d="M1 15.5C8 18.6 17.5 17.4 32 9.6"/></svg>'
        + '<svg class="h-up" viewBox="0 0 18 16" aria-hidden="true"><path pathLength="1" d="M1 14.6C8 15 14 10.4 16 1.4"/></svg><p></p></div>';
      document.body.append(el);
      made.set(term, el);
      term.setAttribute('aria-describedby', el.id);
    }
    el.querySelector('p').textContent = term.dataset.note;
    return el;
  };

  // right edge of the dates standing above the title on narrow screens
  const datesEnd = (term, r) => {
    const row = term.closest('[data-grid="exp"]'), d = row && row.firstElementChild;
    if (!d) return 0;
    const g = document.createRange();
    g.selectNodeContents(d);
    const b = g.getBoundingClientRect();
    return b.bottom <= r.top + 4 ? b.right : 0;
  };

  const place = (term, el) => {
    const r = term.getBoundingClientRect(), vw = document.documentElement.clientWidth;
    el.classList.remove('is-above');
    el.style.maxWidth = '';
    el.style.left = el.style.top = '0';
    let x = r.right + 8, y = r.bottom - el.offsetHeight + 1;
    if (x + el.offsetWidth > vw - 20) {
      el.classList.add('is-above');
      const from = datesEnd(term, r) + 16;
      el.style.maxWidth = Math.max(144, vw - 14 - from) + 'px';
      const g = document.createRange();
      g.selectNodeContents(el.querySelector('p'));
      const w = Math.ceil(g.getBoundingClientRect().width) + 12;   // balanced lines are shorter than the box
      el.style.maxWidth = w + 5 + 'px';
      x = Math.min(Math.max(from, r.left, r.right + 22 - w), vw - 8 - w);
      const top = Math.min(r.top, term.parentNode.getBoundingClientRect().top - 2); // a wrapped title: above its first line
      y = top - el.offsetHeight - 2;
      const up = el.querySelector('.h-up'), at = r.right + 5;
      up.style.left = at - x + 'px';
      up.style.top = r.top - 2 - y + 'px';
      up.style.visibility = at + 18 < vw - 6 && at + 14 > x && r.top - top < 6 ? '' : 'hidden';
    }
    const o = (el.offsetParent || document.documentElement).getBoundingClientRect();
    el.style.left = x - o.left + 'px';
    el.style.top = y - o.top + 'px';
  };

  const show = (term) => {
    clearTimeout(timer);
    if (open && open.term === term) return;
    hide();
    const el = make(term);
    place(term, el);
    el.getBoundingClientRect();
    el.classList.add('is-on');
    term.setAttribute('aria-expanded', 'true');
    open = { term, el };
  };
  const hide = () => {
    clearTimeout(timer);
    if (!open) return;
    open.el.classList.remove('is-on');
    open.term.setAttribute('aria-expanded', 'false');
    open = null;
  };
  const later = (term, ms) => { clearTimeout(timer); timer = setTimeout(() => (term ? show(term) : hide()), ms); };
  const termOf = (e) => (e.target.closest ? e.target.closest('.term[data-note]') : null);
  const isOpen = (t) => !!(open && open.term === t);

  document.addEventListener('pointerover', (e) => { const t = termOf(e); if (t && e.pointerType === 'mouse') later(t, 90); });
  document.addEventListener('pointerout', (e) => {
    const t = termOf(e);
    if (t && e.pointerType === 'mouse' && !t.contains(e.relatedTarget)) later(null, 180);
  });
  document.addEventListener('focusin', (e) => { const t = termOf(e); if (t && t.matches(':focus-visible')) show(t); });
  document.addEventListener('focusout', (e) => { const t = termOf(e); if (t && isOpen(t)) hide(); });
  document.addEventListener('click', (e) => {
    const t = termOf(e);
    if (t) { if (e.pointerType === 'mouse' || !isOpen(t)) show(t); else hide(); }
    else if (!(e.target.closest && e.target.closest('.hint'))) hide();
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  window.addEventListener('resize', hide);
})();
