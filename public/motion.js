const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function observeCoverBlur(slide) {
  const inView = {};
  const crossings = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      inView[target.dataset.coverMark] = isIntersecting;
    }
    // The marks are less than one viewport apart. During overlap, the first
    // has passed the top while the last is still on screen, even after a jump.
    if (!inView.start && inView.end) {
      slide.dataset.softness = inView.middle ? 'light' : 'full';
    } else {
      delete slide.dataset.softness;
    }
  });
  for (const point of ['start', 'middle', 'end']) {
    const mark = document.createElement('span');
    mark.dataset.coverMark = point;
    mark.setAttribute('aria-hidden', 'true');
    slide.append(mark);
    crossings.observe(mark);
  }
}

export function setupSlideCovers() {
  if (!window.ResizeObserver) return;
  // The pin point depends on content height, including line wrapping and plan changes.
  // Only resize events update geometry. The browser handles every scroll position.
  const observer = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? entry.target.offsetHeight;
      const slide = entry.target.parentElement;
      slide.style.setProperty('--slide-height', `${height}px`);
      slide.dataset.cover = '';
    }
  });
  document.querySelectorAll('[data-slide]:not(:last-child) > section').forEach((section) => {
    observer.observe(section, { box: 'border-box' });
    if (window.IntersectionObserver) observeCoverBlur(section.parentElement);
  });

  // A pinned link can be inside the viewport yet hidden behind the next section.
  // When keyboard navigation reaches it, return to where its panel can be read.
  document.addEventListener('focusin', ({ target }) => {
    const slide = target.closest('[data-cover]');
    if (!slide || reducedMotion.matches || !target.matches(':focus-visible')) return;
    requestAnimationFrame(() => {
      if (document.activeElement !== target) return;
      const control = target.getBoundingClientRect();
      const incomingTop = slide.nextElementSibling.getBoundingClientRect().top;
      const viewport = document.documentElement.clientHeight;
      const header = document.querySelector('.site-header').getBoundingClientRect().bottom;
      const fits = control.height <= viewport - header;
      const clipped = fits && (control.top < header || control.bottom > viewport);
      if (!clipped && incomingTop >= Math.min(control.bottom, viewport)) return;
      const section = slide.firstElementChild;
      const inset = parseFloat(getComputedStyle(section).top);
      if (!Number.isFinite(inset)) return;
      const offset = control.top - section.getBoundingClientRect().top;
      const readingTop = header + Math.max(0, (viewport - header - control.height) / 2);
      const panelStart = window.scrollY + slide.getBoundingClientRect().top;
      window.scrollTo({ top: panelStart + Math.min(offset - readingTop, -inset), behavior: 'instant' });
    });
  });
}

export function flipPlan(deck, previous, next, direction, select) {
  if (reducedMotion.matches) {
    select();
    return () => {};
  }

  const oldCard = previous.querySelector('.price-card');
  const newCard = next.querySelector('.price-card');
  const copy = oldCard.cloneNode(true);
  copy.classList.add('flip-copy');
  copy.querySelector('canvas')?.remove();
  delete copy.dataset.dots;
  copy.inert = true;
  copy.setAttribute('aria-hidden', 'true');
  copy.style.width = `${oldCard.offsetWidth}px`;
  copy.style.height = `${oldCard.offsetHeight}px`;
  select();
  deck.append(copy);

  // Fade each face before it reaches the handoff, keeping it away from an edge-on angle.
  const sideways = (degrees) => ({ transform: `perspective(1100px) rotateY(${degrees}deg)`, opacity: 0 });
  const flat = { transform: 'perspective(1100px) rotateY(0deg)', opacity: 1 };
  const handoff = 165;
  const exit = copy.animate([flat, sideways(direction * 52)], { duration: handoff, easing: 'ease-in', fill: 'both' });
  const enter = newCard.animate([sideways(-direction * 52), flat], { delay: handoff, duration: 235, easing: 'ease-out', fill: 'backwards' });
  exit.finished.then(() => copy.remove(), () => copy.remove());
  return () => { exit.cancel(); enter.cancel(); copy.remove(); };
}

export function setupPriceDots() {
  const canHover = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  for (const card of document.querySelectorAll('.price-card')) {
    let canvas;
    let context;
    let frame;
    let dots = [];
    let width, height, x, y;
    let strength = 0;
    let hovering = false;

    function paint() {
      frame = undefined;
      strength += ((hovering ? 1 : 0) - strength) * .22;
      if (!hovering && strength < .025) {
        strength = 0;
        delete card.dataset.dots;
        canvas.hidden = true;
        return;
      }
      context.clearRect(0, 0, width, height);
      context.fillStyle = '#d4b7ff';
      for (const dot of dots) {
        const dx = dot.x - x;
        const dy = dot.y - y;
        const distance = Math.hypot(dx, dy);
        const push = Math.max(0, 1 - distance / 88) ** 1.7 * strength * 33 / Math.max(distance, 1);
        context.globalAlpha = dot.opacity;
        context.beginPath();
        context.arc(dot.x + dx * push, dot.y + dy * push, 1, 0, Math.PI * 2);
        context.fill();
      }
      if (!hovering || strength < .99) frame = requestAnimationFrame(paint);
    }

    function schedule() { frame ??= requestAnimationFrame(paint); }

    card.addEventListener('pointermove', (event) => {
      if (!canHover.matches || event.pointerType === 'touch') return;
      const rect = card.getBoundingClientRect();
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.className = 'card-dots';
        canvas.setAttribute('aria-hidden', 'true');
        context = canvas.getContext('2d');
        if (!context) return;
        card.prepend(canvas);
      }
      if (!context) return;
      if (width !== card.clientWidth || height !== card.clientHeight) {
        width = card.clientWidth;
        height = card.clientHeight;
        const scale = Math.min(devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(width * scale);
        canvas.height = Math.round(height * scale);
        context.setTransform(scale, 0, 0, scale, 0, 0);
        dots = [];
        for (let row = 5.5; row < height; row += 11) {
          for (let col = 5.5; col < width; col += 11) {
            const distance = Math.hypot(col / width - .94, row / height - .09);
            const opacity = .42 * Math.max(0, 1 - distance / .83) ** 1.28;
            if (opacity > .015) dots.push({ x: col, y: row, opacity });
          }
        }
      }
      x = event.clientX - rect.left;
      y = event.clientY - rect.top;
      hovering = true;
      canvas.hidden = false;
      card.dataset.dots = '';
      schedule();
    });
    function release() {
      if (!hovering) return;
      hovering = false;
      schedule();
    }
    card.addEventListener('pointerleave', release);
    canHover.addEventListener('change', release);
  }
}

export function setupFormAttention() {
  const form = document.querySelector('.callback-form');
  let observer;
  let timeout;

  for (const link of document.querySelectorAll('[data-plan-interest]')) {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      observer?.disconnect();
      clearTimeout(timeout);
      delete form.dataset.highlight;
      const fromKeyboard = event.detail === 0;
      observer = new IntersectionObserver(([entry]) => {
        if (entry.intersectionRatio < .22) return;
        observer.disconnect();
        if (fromKeyboard) form.focus({ preventScroll: true });
        form.dataset.highlight = '';
        timeout = setTimeout(() => { delete form.dataset.highlight; }, 1500);
      }, { threshold: .22 });
      observer.observe(form);
    });
  }
}
