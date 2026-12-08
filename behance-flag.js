(() => {
  const flag = document.querySelector('.behance-flag');
  if (!flag) return;
  const ribbon = flag.querySelector('.flag-ribbon');
  const mark = flag.querySelector('.flag-mark');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let hovered = false, focused = false, visible = false, suspended = false;
  let pull = 0, frame = 0, last = 0, elapsed = 0;

  function draw(time, stretch) {
    const height = 88 + stretch * 17, phase = time * 2.1;
    const shift = y => Math.sin(y / height * 2.7 - phase) * 2.1 * Math.pow(y / height, 1.3);
    // Both upper corners remain fixed on the video's top edge.
    let path = 'M0 0 L56 0';
    for (let i = 1; i <= 14; i++) {
      const y = height * i / 14;
      path += ` L${(56 + shift(y)).toFixed(3)} ${y.toFixed(3)}`;
    }
    path += ` L${(28 + shift(height - 14)).toFixed(3)} ${(height - 14).toFixed(3)}`;
    for (let i = 14; i >= 0; i--) {
      const y = height * i / 14;
      path += ` L${shift(y).toFixed(3)} ${y.toFixed(3)}`;
    }
    ribbon.setAttribute('d', path + ' Z');
    mark.setAttribute('transform', `translate(${shift(45).toFixed(3)} ${(stretch * 6).toFixed(3)}) rotate(${(Math.cos(phase - 1.4) * 1.3).toFixed(3)} 28 45)`);
  }

  function animate(now) {
    frame = 0;
    const dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    elapsed += dt;
    const cycle = elapsed % 7.6;
    const nudge = cycle > 2.8 && cycle < 4.3 ? Math.sin((cycle - 2.8) / 1.5 * Math.PI) ** 2 : 0;
    const target = Math.max((hovered || focused) ? .9 : 0, nudge);
    pull += (target - pull) * (1 - Math.exp(-dt / .14));
    draw(elapsed, pull);
    if (visible && !document.hidden && !reduced.matches && !suspended) frame = requestAnimationFrame(animate);
  }

  function resume() {
    cancelAnimationFrame(frame);
    frame = last = 0;
    if (reduced.matches) {
      pull = 0;
      ribbon.setAttribute('d', 'M0 0H56V88L28 74L0 88Z');
      mark.removeAttribute('transform');
    } else if (visible && !document.hidden && !suspended) frame = requestAnimationFrame(animate);
  }
  flag.addEventListener('pointerenter', event => { if (event.pointerType !== 'touch') hovered = true; });
  flag.addEventListener('pointerleave', () => { hovered = false; });
  flag.addEventListener('focus', () => { focused = true; });
  flag.addEventListener('blur', () => { focused = false; });
  new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    resume();
  }).observe(flag);
  document.addEventListener('visibilitychange', resume);
  reduced.addEventListener('change', resume);
  window.addEventListener('pagehide', () => { suspended = true; resume(); });
  window.addEventListener('pageshow', () => { suspended = false; resume(); });
})();
