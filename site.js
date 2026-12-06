const columns = [...document.querySelectorAll('.column')];
const home = document.querySelector('.home');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tablet = matchMedia('(min-width:761px) and (max-width:1199px), (min-width:1200px) and (any-pointer:coarse)');
let active = null;

function setPanel(column, open) {
  column.classList.toggle('open', open);
  column.querySelector('.trigger').setAttribute('aria-expanded', String(open));
  column.querySelector('.drawer').inert = !open;
}

function show(next) {
  for (const column of columns) setPanel(column, column === next);
  active = next;
}

function resetPanels() {
  active = null;
  for (const column of columns) setPanel(column, tablet.matches);
}
tablet.addEventListener('change', resetPanels);
resetPanels();

// Fade each link as a unit so its underline and spaces appear with its text.
function animateWords(sheet) {
  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  let word = 0;
  for (const node of nodes) {
    const link = node.parentElement.closest('a');
    if (link) {
      if (!link.classList.contains('fragment')) {
        link.classList.add('fragment');
        link.style.setProperty('--delay', (95 + word * 27) + 'ms');
        word += link.textContent.trim().split(/\s+/u).length;
      }
      continue;
    }
    const fragment = document.createDocumentFragment();
    for (const token of node.data.split(/([ \t\r\n]+)/u)) {
      if (!token.trim()) { fragment.append(token); continue; }
      const span = document.createElement('span');
      span.className = 'fragment';
      span.style.setProperty('--delay', (95 + word++ * 27) + 'ms');
      span.textContent = token;
      fragment.append(span);
    }
    node.replaceWith(fragment);
  }
}

for (const column of columns) {
  const button = column.querySelector('.trigger');
  animateWords(column.querySelector('.sheet'));
  button.addEventListener('pointerenter', event => {
    if (!tablet.matches && event.pointerType === 'mouse') show(column);
  });
  button.addEventListener('click', event => {
    // A mouse already revealed this panel on entry. Touch and keyboard toggle it.
    if (tablet.matches) setPanel(column, !column.classList.contains('open'));
    else if (event.detail && event.pointerType === 'mouse') show(column);
    else show(active === column ? null : column);
  });
  column.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && active === column &&
        !column.querySelector('.drawer').contains(document.activeElement)) show(null);
  });
  column.addEventListener('focusout', event => {
    if (event.relatedTarget && !column.contains(event.relatedTarget) && active === column) show(null);
  });
}

document.addEventListener('pointerdown', event => {
  if (!tablet.matches && !event.target.closest('.column')) show(null);
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (tablet.matches) {
    const column = document.activeElement.closest('.column.open');
    if (column) {
      setPanel(column, false);
      column.querySelector('.trigger').focus({preventScroll:true});
    }
    return;
  }
  if (!active) return;
  const trigger = active.querySelector('.trigger');
  show(null);
  trigger.focus({preventScroll:true});
});
home.addEventListener('click', event => {
  event.preventDefault();
  resetPanels();
  if (location.hash === '#works') history.replaceState(null, '', '#home');
  window.scrollTo({top:0,behavior:reducedMotion.matches ? 'instant' : 'smooth'});
});

const firstWorks = document.querySelectorAll('#works > .work-row:first-child > *');
document.querySelector('.works').addEventListener('click', event => {
  if (reducedMotion.matches || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  firstWorks.forEach((card, index) => {
    card.animate(
      [{transform:'translateY(min(85svh, 100%))'}, {transform:'translateY(0)'}],
      {duration:850, delay:140 + index * 110, easing:'cubic-bezier(.19, 1, .22, 1)', fill:'backwards'}
    );
  });
});

const eyes = [...home.querySelectorAll('.eye')];
let pointer = null;
let gazeX = 0, gazeY = 0;
let frame = 0, lastTime = 0;
const movingDrawers = new Set();

function follow(time) {
  frame = 0;
  const dt = lastTime ? Math.min(64, time - lastTime) : 16;
  lastTime = time;
  const blend = 1 - Math.exp(-dt / 85);
  let targetX = 0, targetY = 0;
  if (pointer) {
    const rect = home.getBoundingClientRect();
    const dx = pointer.x - rect.left - rect.width * .66;
    const dy = pointer.y - rect.top - rect.height * .51;
    const distance = Math.max(75, Math.hypot(dx, dy));
    targetX = dx / distance * 6;
    targetY = dy / distance * 5;
  }
  gazeX += (targetX - gazeX) * blend;
  gazeY += (targetY - gazeY) * blend;
  for (const eye of eyes) eye.setAttribute('transform', 'translate(' + gazeX.toFixed(2) + ' ' + gazeY.toFixed(2) + ')');
  if (Math.hypot(targetX - gazeX, targetY - gazeY) > .025 || (pointer && movingDrawers.size)) wake();
}

function wake() {
  if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(follow);
}
function rest() {
  pointer = null;
  wake();
}
document.addEventListener('pointermove', event => {
  if (event.pointerType === 'touch') { rest(); return; }
  pointer = {x:event.clientX, y:event.clientY};
  wake();
}, {passive:true});
document.documentElement.addEventListener('pointerleave', rest);
window.addEventListener('blur', rest);
window.addEventListener('resize', wake);
window.addEventListener('scroll', wake, {passive:true});
for (const drawer of document.querySelectorAll('.drawer')) {
  drawer.addEventListener('transitionrun', event => {
    if (event.target !== drawer || event.propertyName === 'visibility') return;
    movingDrawers.add(drawer);
    wake();
  });
  const finished = event => {
    if (event.target === drawer && event.propertyName !== 'visibility') movingDrawers.delete(drawer);
  };
  drawer.addEventListener('transitionend', finished);
  drawer.addEventListener('transitioncancel', finished);
}
reducedMotion.addEventListener('change', () => {
  if (!reducedMotion.matches) { wake(); return; }
  cancelAnimationFrame(frame);
  frame = gazeX = gazeY = 0;
  for (const eye of eyes) eye.removeAttribute('transform');
});

// A quiet, occasional blink; pupil animation stays independent of cursor tracking.
const pupils = eyes.map(eye => eye.querySelector('ellipse:last-child')).filter(Boolean);
for (const pupil of pupils) {
  pupil.style.transformBox = 'fill-box';
  pupil.style.transformOrigin = 'center';
}
let blinkTimer = 0, repeatBlinkTimer = 0;
let blinkAnimations = [];
function blinkMascot() {
  if (document.hidden || reducedMotion.matches) return;
  blinkAnimations.forEach(animation => animation.cancel());
  blinkAnimations = pupils.map(pupil => pupil.animate([
    {transform:'scaleY(1)', offset:0},
    {transform:'scaleY(.025)', offset:.28},
    {transform:'scaleY(.025)', offset:.39},
    {transform:'scaleY(1)', offset:1}
  ], {duration:290, easing:'cubic-bezier(.4, 0, .2, 1)'}));
}
function scheduleMascotBlink() {
  clearTimeout(blinkTimer);
  clearTimeout(repeatBlinkTimer);
  blinkAnimations.forEach(animation => animation.cancel());
  blinkAnimations = [];
  if (document.hidden || reducedMotion.matches) return;
  blinkTimer = setTimeout(() => {
    blinkMascot();
    // An occasional second blink avoids a metronomic rhythm.
    if (Math.random() < .16) repeatBlinkTimer = setTimeout(blinkMascot, 440);
    blinkTimer = setTimeout(scheduleMascotBlink, 600);
  }, 3500 + Math.random() * 4000);
}
document.addEventListener('visibilitychange', scheduleMascotBlink);
reducedMotion.addEventListener('change', scheduleMascotBlink);
window.addEventListener('pagehide', () => {
  clearTimeout(blinkTimer);
  clearTimeout(repeatBlinkTimer);
  blinkAnimations.forEach(animation => animation.cancel());
});
window.addEventListener('pageshow', scheduleMascotBlink);
scheduleMascotBlink();

const homeSlot = home.parentElement;
function pinHome() {
  const slot = homeSlot.getBoundingClientRect();
  const buttonTop = slot.bottom - home.offsetHeight;
  home.classList.toggle('pinned', buttonTop <= slot.left);
}
window.addEventListener('scroll', pinHome, {passive:true});
window.addEventListener('resize', pinHome);
new ResizeObserver(pinHome).observe(document.querySelector('.masthead'));
pinHome();

// Keep each cover visible until its inline video is actually playing.
const visibleFilms = new Set();

function prepareFilm(tile, start = false) {
  if (tile.querySelector('iframe')) return;
  let video = tile.querySelector('video');
  if (!video) {
    const frame = tile.querySelector('template').content.querySelector('iframe');
    const id = new URL(frame.src).pathname.split('/').pop();
    if (tile.dataset.useEmbed) {
      if (start) tile.append(frame.cloneNode());
      return;
    }
    video = document.createElement('video');
    video.defaultMuted = video.muted = video.playsInline = video.loop = true;
    video.preload = 'auto';
    video.setAttribute('aria-label', frame.title);
    video.poster = tile.querySelector('img').currentSrc || tile.querySelector('img').src;
    video.style.opacity = '0';
    video.addEventListener('playing', () => {
      video.style.opacity = '1';
      tile.removeAttribute('role');
      tile.removeAttribute('tabindex');
      tile.removeAttribute('aria-label');
    });
    video.addEventListener('pause', () => { video.style.opacity = '0'; });
    let stallTimer;
    const stopTimer = () => clearTimeout(stallTimer);
    const useBackup = () => {
      video.remove();
      tile.removeAttribute('role');
      tile.removeAttribute('tabindex');
      tile.removeAttribute('aria-label');
      stopTimer();
      tile.dataset.useEmbed = 'true';
      if (visibleFilms.has(tile) && !document.hidden) tile.append(frame.cloneNode());
    };
    const watchBuffer = () => {
      stopTimer();
      if (video.paused || !visibleFilms.has(tile)) return;
      const position = video.currentTime;
      stallTimer = setTimeout(() => {
        if (!document.hidden && visibleFilms.has(tile) && !video.paused && video.readyState < 3) {
          if (video.currentTime === position) useBackup();
          else watchBuffer();
        }
      }, 12000);
    };
    video.addEventListener('waiting', watchBuffer);
    video.addEventListener('play', watchBuffer);
    video.addEventListener('playing', stopTimer);
    video.addEventListener('pause', stopTimer);
    video.addEventListener('error', useBackup, {once:true});
    const connection = navigator.connection;
    const slowNetwork = connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType);
    const pixels = tile.clientWidth * Math.min(window.devicePixelRatio || 1, 2);
    const mobileJournal = tile.classList.contains('journal-film') && tile.clientWidth <= 760;
    const highResolution = id !== 'rw3nr7wPMsMvR3gC2vcXm7' && pixels > 800 && !slowNetwork && !mobileJournal;
    const compact = tile.dataset.compactSrc && (tile.clientWidth <= 240 || slowNetwork);
    video.src = tile.dataset.videoSrc
      ? (highResolution && tile.dataset.videoHdSrc ? tile.dataset.videoHdSrc : tile.dataset.videoSrc)
      : compact ? tile.dataset.compactSrc : id + (highResolution ? '-hd.mp4' : '.mp4');
    tile.append(video);
  }
  return video;
}

function playFilm(tile) {
  const video = prepareFilm(tile, true);
  if (!video) return;
  video.play().catch(error => {
    if (error.name !== 'NotAllowedError' || !video.isConnected || !video.paused) return;
    tile.setAttribute('role', 'button');
    tile.tabIndex = 0;
    tile.setAttribute('aria-label', 'Воспроизвести ' + video.getAttribute('aria-label'));
  });
}

const filmObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (isIntersecting) {
      visibleFilms.add(target);
      playFilm(target);
    } else {
      visibleFilms.delete(target);
      target.querySelector('video')?.pause();
    }
  }
});
const ahead = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (isIntersecting) {
      prepareFilm(target);
      ahead.unobserve(target);
    }
  }
}, {rootMargin:'320px 0px 600px'});
document.querySelectorAll('.film').forEach(tile => {
  if (!navigator.connection?.saveData) ahead.observe(tile);
  filmObserver.observe(tile);
});

// Start the first row during the gesture, before smooth scrolling reaches it.
document.querySelector('.works').addEventListener('click', event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  for (const tile of firstWorks) if (tile.matches('.film')) playFilm(tile);
});
function resumeVisibleFilms() {
  for (const tile of visibleFilms) {
    if (!tile.querySelector('iframe') && tile.querySelector('video')?.paused !== false) playFilm(tile);
  }
}
document.addEventListener('touchend', resumeVisibleFilms, {passive:true});
document.addEventListener('click', resumeVisibleFilms);
document.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.matches('.film[role="button"]')) {
    event.preventDefault();
    playFilm(event.target);
  }
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) resumeVisibleFilms();
});

if (!reducedMotion.matches) {
  const desktop = matchMedia('(min-width:1200px)').matches && !tablet.matches;
  const peak = desktop ? -16 : -5;
  const rebound = desktop ? -7 : -2;
  const hints = columns.map((column,i) => column.querySelector('.wordmark').animate(
    [{translate:'0 0'},{translate:`0 ${peak}px`,offset:.27},{translate:'0 0',offset:.5},{translate:`0 ${rebound}px`,offset:.7},{translate:'0 0'}],
    {duration:560,delay:[950,1660,1260][i],iterations:2,easing:'ease-in-out'}
  ));
  document.querySelector('.masthead').addEventListener('click', () => hints.forEach(hint => hint.cancel()), {once:true,capture:true});
}


