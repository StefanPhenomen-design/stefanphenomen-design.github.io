const columns = [...document.querySelectorAll('.column')];
const home = document.querySelector('.home');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const tablet = matchMedia('(min-width:761px) and (max-width:1199px), (min-width:1200px) and (max-width:1366px) and (pointer:coarse)');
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

// Keep nearby players mounted and release offscreen streams on a long scroll.
const filmObserver = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    const frame = target.querySelector('template').content.querySelector('iframe');
    const id = new URL(frame.src).pathname.split('/').pop();
    if (id === 'gLxMqz234xxEM6cziVdcVx') {
      if (isIntersecting && !target.querySelector('iframe')) target.append(frame.cloneNode());
      continue;
    }
    let video = target.querySelector('video');
    if (!isIntersecting) { if (video) video.pause(); continue; }
    if (!video) {
      video = document.createElement('video');
      video.muted = video.loop = video.playsInline = true;
      video.poster = target.querySelector('img').currentSrc || target.querySelector('img').src;
      video.src = id + '.mp4';
      video.setAttribute('aria-label', frame.title);
      video.addEventListener('error', () => {
        video.remove();
        if (!target.querySelector('iframe')) target.append(frame.cloneNode());
      }, {once:true});
      if (target.querySelector('iframe')) continue;
      target.append(video);
    }
    const play = () => video.play().then(() => target.querySelector('.play-film')?.remove()).catch(error => {
      if (error.name !== 'NotAllowedError' || target.querySelector('.play-film')) return;
      const button = document.createElement('button');
      button.className = 'play-film';
      button.textContent = '▶';
      button.setAttribute('aria-label','Воспроизвести ' + frame.title);
      button.onclick = play;
      target.append(button);
    });
    play();
  }
}, {threshold:0.03});
document.querySelectorAll('.film').forEach(film => filmObserver.observe(film));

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
