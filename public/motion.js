const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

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

export function setupSectionTransitions() {
  const slides = [...document.querySelectorAll('[data-slide]')];
  const header = document.querySelector('.site-header');
  let frame;

  function update() {
    frame = undefined;
    const tops = slides.map((slide) => slide.getBoundingClientRect().top);
    const viewport = window.innerHeight;
    const headerHeight = header.offsetHeight;
    for (let index = 0; index < slides.length - 1; index++) {
      const slide = slides[index];
      const next = tops[index + 1];
      const travel = reducedMotion.matches || next <= headerHeight ? 0 : Math.min(viewport * .92 - next, headerHeight - tops[index] - 16);
      if (travel <= 0) {
        delete slide.dataset.leaving;
        continue;
      }
      slide.dataset.leaving = '';
      slide.style.setProperty('--slide-offset', `${travel * .76}px`);
      slide.style.setProperty('--slide-blur', `${Math.min(1, travel / (viewport * .55)) * 2.6}px`);
    }
  }

  function schedule() { frame ??= requestAnimationFrame(update); }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reducedMotion.addEventListener('change', schedule);
  const layout = new ResizeObserver(schedule);
  slides.forEach((slide) => layout.observe(slide));
  update();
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
