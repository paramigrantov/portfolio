/* Showreel player: one behaviour for every case page. 
   Markup: [data-reel] > .reel-cover > video[data-reel-video]; .reel-bar > button[data-reel-toggle] + [data-reel-ch][data-from][data-to].
   - plays only while at least a quarter of it is on screen; with Reduce Motion it waits for the viewer;
   - a pause by the viewer holds until they press play or pick a chapter;
   - pauses while a dialog ([aria-modal="true"]) is open;
   - the toggle sits left of the chapters; a click on the video also toggles;
   - each chapter shows its progress and seeks to its start on click; on a phone the chapters form one timeline (reel.css, flex-grow = length);
   - the band takes the colour the browser draws for the video's background, so the edge is seamless. */
(function () {
  if (window.Reel) return;
  var reduce = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var reels = [];
  var ru = (document.documentElement.lang || "").indexOf("ru") === 0;
  var T = ru ? { play: "Смотреть ролик", pause: "Поставить ролик на паузу" } : { play: "Play video", pause: "Pause video" };

  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  function sync(r) {
    var v = r.video;
    var held = !!document.querySelector('[aria-modal="true"]');
    if (r.visible && !held && !r.userPaused && (!reduce.matches || r.userPlay)) play(v);
    else if (!v.paused) v.pause();
  }

  function mount(root) {
    if (root.__reel) return;
    var v = root.querySelector("[data-reel-video]");
    if (!v) return;
    var r = { root: root, video: v, visible: false, userPaused: false, userPlay: false };
    root.__reel = r; reels.push(r);
    v.loop = true; v.muted = true; v.defaultMuted = true; v.playsInline = true;
    v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");

    var btn = root.querySelector("[data-reel-toggle]");
    var chs = Array.prototype.slice.call(root.querySelectorAll("[data-reel-ch]"));
    var show = function () {
      if (!btn) return;
      btn.setAttribute("data-state", v.paused ? "paused" : "playing");
      btn.setAttribute("aria-label", v.paused ? (btn.getAttribute("data-label-play") || T.play) : (btn.getAttribute("data-label-pause") || T.pause));
    };
    var toggle = function () {
      if (v.paused) { r.userPaused = false; r.userPlay = true; play(v); }
      else { r.userPaused = true; r.userPlay = false; v.pause(); }
    };
    if (btn) btn.addEventListener("click", toggle);
    v.addEventListener("click", toggle);
    v.addEventListener("play", show);
    v.addEventListener("pause", show);
    show();

    // Segment length on phones. The page runtime clears inline styles when it renders, so put the value back when that happens.
    chs.forEach(function (c) {
      var len = String(Math.max(0.1, parseFloat(c.getAttribute("data-to")) - parseFloat(c.getAttribute("data-from"))));
      var size = function () { if (!c.style.flexGrow) c.style.flexGrow = len; };
      size();
      new MutationObserver(size).observe(c, { attributes: true, attributeFilter: ["style"] });
    });
    var paint = function () {
      var t = v.currentTime || 0;
      chs.forEach(function (c, i) {
        var a = parseFloat(c.getAttribute("data-from")), b = parseFloat(c.getAttribute("data-to"));
        var on = t >= a && (t < b || i === chs.length - 1);
        c.classList.toggle("is-on", on);
        c.setAttribute("aria-current", on ? "true" : "false");
        var f = c.querySelector(".reel-fill");
        if (f) f.style.width = (t >= b ? 100 : on ? ((t - a) / (b - a)) * 100 : 0).toFixed(2) + "%";
      });
    };
    var raf = null;
    var loop = function () { paint(); raf = v.paused ? null : requestAnimationFrame(loop); };
    v.addEventListener("play", function () { if (!raf) raf = requestAnimationFrame(loop); });
    v.addEventListener("seeked", paint);
    paint();
    chs.forEach(function (c) {
      c.addEventListener("click", function () {
        r.userPaused = false; r.userPlay = true;
        var go = function () { v.currentTime = parseFloat(c.getAttribute("data-from")) + 0.01; play(v); };
        if (v.readyState >= 1) go(); else { v.preload = "auto"; v.addEventListener("loadedmetadata", go, { once: true }); v.load(); }
      });
    });

    var band = root.closest(".reel-band");
    var match = function () {
      try {
        var c = document.createElement("canvas"); c.width = 4; c.height = 4;
        var g = c.getContext("2d", { willReadFrequently: true });
        g.drawImage(v, 0, 0, 8, 8, 0, 0, 4, 4);
        var d = g.getImageData(1, 1, 1, 1).data;
        if (band && d[3] > 0) band.style.background = "rgb(" + d[0] + "," + d[1] + "," + d[2] + ")";
      } catch (e) {}
    };
    v.addEventListener("loadeddata", match);
    v.addEventListener("playing", match, { once: true });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { es.forEach(function (e) { r.visible = e.isIntersecting; }); sync(r); }, { threshold: 0.25 }).observe(v);
    }
  }

  function scan() { Array.prototype.forEach.call(document.querySelectorAll("[data-reel]"), mount); reels = reels.filter(function (r) { return document.contains(r.root); }); reels.forEach(sync); }
  if (reduce.addEventListener) reduce.addEventListener("change", function () { reels.forEach(sync); });
  var start = function () {
    scan();
    new MutationObserver(scan).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-modal"] });
  };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
  window.Reel = { scan: scan };
})();
