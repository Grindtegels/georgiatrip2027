// Chakrulo (1957). Staat standaard uit; alleen het knopje zet hem aan.
(() => {
  const b = document.getElementById('snd'), a = new Audio(); let liep = false;
  a.preload = 'none'; a.src = 'audio/chakrulo.mp3'; a.loop = true; a.volume = .5;
  const toon = () => b.setAttribute('aria-pressed', String(!a.paused)), speel = () => a.play().catch(() => {});
  a.addEventListener('play', toon); a.addEventListener('pause', toon);
  b.addEventListener('click', () => { a.paused ? speel() : a.pause(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { liep = !a.paused; a.pause(); } else if (liep) speel(); });
  window.MUZIEK = a;
})();
