/* Enlarging a picture: one behaviour for every case page. Look: case.css. 
   Markup: <button type="button" class="zoom" data-full="big.webp" aria-label="Увеличить: ..."><img src="..." alt="..."></button>; without data-full the same picture opens.
   - the picture opens whole; where that would be too small to read (phones, narrow windows) it opens at reading size and is dragged around;
   - a tap on such a picture switches between reading size and the whole picture;
   - Esc, the close button or a click beside the picture closes it, and the focus goes back to where it was. */
(function () {
  if (window.Zoom) return;
  window.Zoom = true;
  var ru = (document.documentElement.lang || "").indexOf("ru") === 0;
  var box = null, area, img, close, from, overflow, big;

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }

  function fit() {
    if (!box || !img.naturalWidth) return;
    var s = getComputedStyle(area);
    var w = area.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    var h = area.clientHeight - parseFloat(s.paddingTop) - parseFloat(s.paddingBottom);
    var whole = Math.min(w, h * img.naturalWidth / img.naturalHeight, img.naturalWidth);
    var read = img.naturalWidth / 2;               // screenshots are saved at double size, so half of it is life size
    var small = whole < read * 0.75;
    box.classList.toggle("is-small", small);
    box.classList.toggle("is-big", small && big);
    img.style.width = Math.round(small && big ? read : whole) + "px";
    if (small) area.tabIndex = 0; else area.removeAttribute("tabindex");
  }

  function open(btn) {
    var pic = btn.querySelector("img");
    from = btn; big = true;
    box = el("div", "lightbox");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", pic.alt);
    close = el("button", "lightbox-close");
    close.type = "button"; close.textContent = "×"; close.setAttribute("aria-label", ru ? "Закрыть" : "Close");
    area = el("div", "lightbox-area"); area.setAttribute("role", "group"); area.setAttribute("aria-label", pic.alt);
    img = el("img"); img.alt = pic.alt; img.onload = fit;
    img.src = btn.getAttribute("data-full") || pic.getAttribute("src");
    area.appendChild(img); box.appendChild(close); box.appendChild(area); document.body.appendChild(box);
    overflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    fit(); close.focus();
  }

  function shut() {
    if (!box) return;
    box.remove(); box = null;
    document.documentElement.style.overflow = overflow || "";
    if (from) from.focus({ preventScroll: true });
  }

  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    if (!box) { var b = e.target.closest(".zoom"); if (b) open(b); return; }
    if (e.target !== img) { shut(); return; }
    if (!box.classList.contains("is-small")) return;
    // the tapped point stays under the finger
    var r = img.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    big = !big; fit();
    r = img.getBoundingClientRect();
    area.scrollLeft += r.left + x * r.width - e.clientX;
    area.scrollTop += r.top + y * r.height - e.clientY;
  });
  document.addEventListener("keydown", function (e) {
    if (!box) return;
    if (e.key === "Escape") shut();
    else if (e.key === "Tab") { e.preventDefault(); (area.tabIndex === 0 && document.activeElement === close ? area : close).focus(); }
  });
  window.addEventListener("resize", fit);
})();
