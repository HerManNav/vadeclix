import { flipPlan, setupFormAttention, setupPriceDots, setupSlideCovers } from './motion.js';

function setupPlans() {
  const tablist = document.querySelector('[data-plan-tabs]');
  if (!tablist) return;
  const tabs = [...tablist.querySelectorAll('[data-plan]')];
  const panels = tabs.map((tab) => document.getElementById(`plan-${tab.dataset.plan}`));
  const deck = panels[0].parentElement;
  let current = -1;
  let cancelFlip;

  function select(index, focus = false) {
    if (current !== index) {
      const apply = () => tabs.forEach((tab, position) => {
        const active = index === position;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[position].hidden = !active;
      });
      cancelFlip?.();
      if (current < 0) apply();
      else cancelFlip = flipPlan(deck, panels[current], panels[index], Math.sign(index - current), apply);
      current = index;
    }
    if (focus) tabs[index].focus();
  }

  tablist.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    const panel = panels[index];
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index));
    tab.addEventListener('keydown', (event) => {
      const next = { ArrowLeft: (index + tabs.length - 1) % tabs.length, ArrowRight: (index + 1) % tabs.length, Home: 0, End: tabs.length - 1 }[event.key];
      if (typeof next !== 'number') return;
      event.preventDefault();
      select(next, true);
    });
  });
  select(0);
  tablist.hidden = false;
}

function setupCallback() {
  const form = document.querySelector('.callback-form');
  if (!form) return;
  const button = form.querySelector('[type="submit"]');
  const label = button.textContent;
  const catalan = document.documentElement.lang === 'ca';
  const status = form.querySelector('.form-status');
  const extraFields = form.querySelector('.extra-fields');
  const fields = [...form.querySelectorAll('input, textarea')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  try {
    // Remove numbers left by the former remember-phone option.
    localStorage.removeItem('vadeclix_callback_phone');
  } catch {
    // The form still works when browser storage is unavailable.
  }

  function showError(field, message) {
    const description = document.getElementById(`error-${field.name}`);
    field.setAttribute('aria-invalid', String(Boolean(message)));
    description.textContent = message ?? '';
    description.hidden = !message;
  }

  form.noValidate = true;
  fields.forEach((field) => field.addEventListener('input', () => showError(field)));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (button.disabled) return;
    button.disabled = true;
    button.textContent = catalan ? 'Enviant…' : 'Enviando…';
    status.textContent = '';
    fields.forEach((field) => showError(field));
    const body = new URLSearchParams(new FormData(form));

    try {
      const response = await fetch(form.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body,
        signal: AbortSignal.timeout(12_000),
      });
      const result = await response.json();
      if (response.ok) {
        const { top, bottom } = form.getBoundingClientRect();
        const formInView = bottom > 0 && top < window.innerHeight;
        form.reset();
        extraFields.open = false;
        status.dataset.state = 'success';
        status.textContent = result.message;
        if (formInView) {
          const scrollOptions = { block: 'nearest', behavior: 'instant' };
          if (!reducedMotion.matches) {
            form.scrollIntoView(scrollOptions);
            const panelFlash = { backgroundColor: '#4d3968', borderColor: 'var(--accent)' };
            form.animate([{ ...panelFlash, offset: .18 }, { ...panelFlash, offset: .5 }], { duration: 560 });
            button.animate([
              { backgroundColor: '#f1e6ff', offset: .18 },
              { backgroundColor: '#f1e6ff', offset: .5 },
            ], { duration: 420 });
          }
          // On short screens, keep the confirmation visible after the fields reset.
          status.scrollIntoView(scrollOptions);
        }
        return;
      }

      status.dataset.state = 'error';
      status.textContent = result.message;
      if (result.errors) {
        for (const field of fields) showError(field, result.errors[field.name]);
        const firstInvalid = fields.find((field) => result.errors[field.name]);
        if (firstInvalid) {
          const details = firstInvalid.closest('details');
          if (details) details.open = true;
          firstInvalid.focus();
        }
      }
    } catch {
      status.dataset.state = 'error';
      status.textContent = catalan
        ? 'No hem pogut confirmar l’enviament. Torna-ho a provar o truca’ns.'
        : 'No hemos podido confirmar el envío. Inténtalo de nuevo o llámanos.';
    } finally {
      button.disabled = false;
      button.textContent = label;
    }
  });
}

function setupCookies() {
  const banner = document.querySelector('.cookie-banner');
  if (!banner) return;
  const name = 'vadeclix_preferencia';
  const choices = ['aceptadas', 'rechazadas'];
  const opener = document.querySelector('[data-cookie-open]');
  const copyright = document.querySelector('.copyright');
  let openedManually = false;
  const stored = document.cookie.split(';').map((cookie) => cookie.trim());
  banner.hidden = choices.some((value) => stored.includes(`${name}=${value}`));
  opener.hidden = false;

  const resize = new ResizeObserver(() => {
    if (banner.hidden) return;
    document.documentElement.style.setProperty('--cookie-clearance', `${banner.getBoundingClientRect().height + 32}px`);
    banner.parentElement.style.setProperty('--copyright-clearance', `${copyright.offsetHeight + 8}px`);
  });
  resize.observe(banner);
  resize.observe(copyright);

  opener.addEventListener('click', () => {
    openedManually = true;
    banner.hidden = false;
    banner.querySelector('h2').focus({ preventScroll: true });
  });

  function close() {
    banner.hidden = true;
    if (openedManually) opener.focus({ preventScroll: true });
    openedManually = false;
  }

  banner.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && openedManually) close();
  });
  banner.querySelectorAll('[data-cookie-choice]').forEach((button) => {
    button.addEventListener('click', () => {
      const secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${name}=${button.dataset.cookieChoice}; Max-Age=15552000; Path=/; SameSite=Lax${secure}`;
      close();
    });
  });
}

function setupMap() {
  const art = document.querySelector('.hero-art');
  if (!art) return;
  const canvas = art.querySelector('canvas');
  if (!window.Worker || !canvas.transferControlToOffscreen) return;
  const range = document.createElement('span');
  range.className = 'map-visibility-range';
  range.setAttribute('aria-hidden', 'true');
  art.closest('[data-slide]').append(range);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(pointer: coarse), (max-width: 48rem)').matches;
  let visible = false;
  let covered = false;
  let worker;
  let ready = false;
  let running = false;
  let failed = false;
  let painted = false;
  let drag;
  let scrollIdle;

  function endDrag() {
    if (!drag) return;
    const { pointerId, active } = drag;
    drag = undefined;
    if (canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    if (!active) return;
    delete canvas.dataset.grabbed;
    if (!failed) worker.postMessage('release');
  }

  function fallback() {
    failed = true;
    clearTimeout(scrollIdle);
    endDrag();
    worker?.terminate();
    delete canvas.dataset.rendered;
  }

  function sync() {
    if (motion.matches) delete canvas.dataset.rendered;
    if (failed) return;
    const shouldRun = visible && !covered && !motion.matches && !document.hidden;
    if (!shouldRun) {
      if (running) {
        running = false;
        worker.postMessage('pause');
      }
      endDrag();
      return;
    }

    if (!worker) {
      try {
        worker = new Worker('/city-map.js', { type: 'module' });
        worker.onerror = fallback;
        worker.onmessage = ({ data }) => {
          if (data === 'ready') {
            ready = true;
            sync();
          } else if (data === 'painted') {
            painted = true;
            if (running && !failed) canvas.dataset.rendered = 'true';
          } else if (data === 'unavailable') fallback();
        };
        const surface = canvas.transferControlToOffscreen();
        worker.postMessage({ type: 'init', surface, compact }, [surface]);
      } catch {
        fallback();
      }
    } else if (ready && !running) {
      running = true;
      worker.postMessage('resume');
      if (painted) canvas.dataset.rendered = 'true';
    }
  }

  const visibility = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.target === art) visible = entry.isIntersecting;
      // This range ends when the plans panel reaches the header, even after a direct jump.
      else covered = !entry.isIntersecting;
    }
    sync();
  });
  visibility.observe(art);
  visibility.observe(range);
  motion.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);

  if (compact) {
    window.addEventListener('scroll', () => {
      if (!running || failed) return;
      if (scrollIdle === undefined) worker.postMessage({ type: 'scroll', active: true });
      clearTimeout(scrollIdle);
      scrollIdle = setTimeout(() => {
        scrollIdle = undefined;
        worker.postMessage({ type: 'scroll', active: false });
      }, 160);
    }, { passive: true });
  }

  function grab() {
    drag.active = true;
    canvas.dataset.grabbed = '';
    worker.postMessage('grab');
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (!running || !painted || drag || !event.isPrimary || event.button !== 0) return;
    const turnWidth = canvas.clientWidth * (event.pointerType === 'touch' ? 1.9 : 1.6);
    const radiansPerPixel = 2 * Math.PI / turnWidth;
    drag = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, radiansPerPixel, active: false };
    canvas.setPointerCapture(event.pointerId);
    if (event.pointerType !== 'touch') grab();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (event.pointerId !== drag?.pointerId) return;
    if (event.pointerType === 'mouse' && !(event.buttons & 1)) {
      endDrag();
      return;
    }
    const distance = event.clientX - drag.x;
    // A touch only grabs the map once the gesture is clearly horizontal.
    if (!drag.active) {
      if (Math.abs(distance) < 8 || Math.abs(distance) <= Math.abs(event.clientY - drag.y)) return;
      grab();
    }
    worker.postMessage({ type: 'drag', offset: distance * drag.radiansPerPixel });
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(type, (event) => {
      if (event.pointerId === drag?.pointerId) endDrag();
    });
  }
  // Pointerup can arrive on the last button of a mouse chord, after the left button was released.
  canvas.addEventListener('mouseup', (event) => {
    if (event.button === 0 && drag?.active) endDrag();
  });
}

setupPlans();
setupSlideCovers();
setupCallback();
setupCookies();
setupMap();
setupPriceDots();
setupFormAttention();
const year = document.querySelector('[data-year]');
if (year) year.textContent = new Date().getFullYear();
