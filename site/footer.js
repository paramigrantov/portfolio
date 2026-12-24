/* Footer: copies the address on click instead of opening a mail app, and shows Kate's local time */
(() => {
  if (window.__ftReady) return;
  window.__ftReady = true;
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (_) {}
    /* no clipboard access (an embedded page, an old browser): the classic way */
    const t = document.createElement('textarea');
    t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(t); t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) {}
    t.remove();
    return ok;
  };
  document.addEventListener('click', async (e) => {
    const b = e.target.closest && e.target.closest('.ft-copy');
    if (!b) return;
    const ok = await copy(b.dataset.copy);
    b.focus({ preventScroll: true });
    if (!ok) { /* could not copy: select the address so it can be copied by hand */
      const r = document.createRange(); r.selectNodeContents(b.querySelector('.ft-value'));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      return;
    }
    b.classList.add('is-done');
    const said = b.parentNode.querySelector('.ft-said');
    if (said) said.textContent = b.dataset.said || '';
    clearTimeout(b._t);
    b._t = setTimeout(() => { b.classList.remove('is-done'); if (said) said.textContent = ''; }, 2200);
  });
  if (!customElements.get('local-time')) customElements.define('local-time', class extends HTMLElement {
    connectedCallback() {
      const f = new Intl.DateTimeFormat('ru', { hour: '2-digit', minute: '2-digit', timeZone: this.getAttribute('zone') || 'America/Sao_Paulo' });
      const show = () => { this.textContent = f.format(new Date()); };
      show(); clearInterval(this.t); this.t = setInterval(show, 5000);
    }
    disconnectedCallback() { clearInterval(this.t); }
  });
})();
