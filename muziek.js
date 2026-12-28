// Chakrulo (1957). Browsers staan geluid pas toe na een tik; uitzetten wordt onthouden.
(() => {
  const b = document.getElementById('snd'), K = 'georgia27snd', a = new Audio(); let uit = false, eerste = true;
  a.preload = 'none'; a.src = 'audio/chakrulo.mp3'; a.loop = true; a.volume = .5;
  try { uit = localStorage.getItem(K) === 'uit'; } catch (e) {}
  const toon = () => b.setAttribute('aria-pressed', String(!a.paused)), speel = () => a.play().catch(() => {});
  a.addEventListener('play', toon); a.addEventListener('pause', toon);
  b.addEventListener("click", () => { klaar(); uit = !a.paused; try { localStorage.setItem(K, uit ? 'uit' : 'aan'); } catch (e) {} uit ? a.pause() : speel(); });
  const E = ["click", "touchend", "keydown"], klaar = () => { eerste = false; E.forEach((t) => removeEventListener(t, start, true)); };
  function start(e) { if (!eerste || uit) return klaar(); if (e.target.closest && e.target.closest("#snd, #navb, a[target=_blank]")) return; a.play().then(klaar, () => {}); }
  E.forEach((t) => addEventListener(t, start, {capture:true, passive:true}));
  let liep = false; document.addEventListener('visibilitychange', () => { if (document.hidden) { liep = !a.paused; a.pause(); } else if (liep && !uit) speel(); });
  window.MUZIEK = a;
})();
