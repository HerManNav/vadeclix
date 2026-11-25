import { flipPlan, setupFormAttention, setupPriceDots, setupSectionTransitions } from './motion.js';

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
  let frame;
  const stored = document.cookie.split(';').map((cookie) => cookie.trim());
  banner.hidden = choices.some((value) => stored.includes(`${name}=${value}`));
  opener.hidden = false;

  function positionBanner() {
    frame = undefined;
    if (banner.hidden) return;
    const clearance = Math.max(0, window.innerHeight - copyright.getBoundingClientRect().top + 8);
    banner.style.setProperty('--cookie-footer-clearance', `${clearance}px`);
  }

  function schedulePosition() {
    if (!banner.hidden) frame ??= requestAnimationFrame(positionBanner);
  }

  const resize = new ResizeObserver(() => {
    if (banner.hidden) return;
    document.documentElement.style.setProperty('--cookie-clearance', `${banner.getBoundingClientRect().height + 32}px`);
    schedulePosition();
  });
  resize.observe(banner);
  resize.observe(copyright.closest('footer'));
  window.addEventListener('scroll', schedulePosition, { passive: true });
  window.addEventListener('resize', schedulePosition);
  schedulePosition();

  opener.addEventListener('click', () => {
    openedManually = true;
    banner.hidden = false;
    schedulePosition();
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
  const hero = art.closest('[data-slide]');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let pending = false;
  let loadRequested = false;

  function update() {
    pending = false;
    const heroBounds = hero.getBoundingClientRect();
    const progress = motion.matches ? 0 : Math.min(1, Math.max(0, -heroBounds.top / (heroBounds.height * .78)));
    art.style.setProperty('--map-opacity', String(1 - progress * .94));
    art.style.setProperty('--map-blur', `${progress * 13}px`);
    art.style.setProperty('--map-shift', `${progress * 148}px`);
  }

  function schedule() {
    if (!pending) {
      pending = true;
      requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  motion.addEventListener('change', () => {
    schedule();
    loadMap();
  });
  update();

  async function loadMap() {
    if (motion.matches || loadRequested) return;
    loadRequested = true;
    try {
      const { animateCity } = await import('./city-map.js');
      animateCity(art.querySelector('canvas'), motion);
    } catch {
      // The static illustration remains available if the renderer is unavailable.
      loadRequested = false;
    }
  }
  const visibility = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) loadMap(); });
  visibility.observe(art);
}

setupPlans();
setupCallback();
setupCookies();
setupMap();
setupSectionTransitions();
setupPriceDots();
setupFormAttention();
const year = document.querySelector('[data-year]');
if (year) year.textContent = new Date().getFullYear();
