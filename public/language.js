const menu = document.querySelector('.language-menu');
const scrollKey = 'vadeclix_language_scroll';

function restoreLanguageScroll(keepSection) {
  let saved;
  try {
    saved = JSON.parse(sessionStorage.getItem(scrollKey));
    sessionStorage.removeItem(scrollKey);
  } catch {
    return;
  }
  if (saved?.url !== location.href || !Number.isFinite(saved.top)) return;

  const root = document.documentElement;
  root.dataset.restoringLanguageScroll = '';
  const restore = () => window.scrollTo({ top: saved.top, behavior: 'instant' });
  document.addEventListener('DOMContentLoaded', restore, { once: true });
  window.addEventListener('pageshow', () => {
    // Wait for the browser's initial positioning before restoring the fragment.
    requestAnimationFrame(() => {
      if (saved.hash) {
        const url = new URL(location.href);
        url.hash = saved.hash;
        history.replaceState(history.state, '', url);
        keepSection();
      }
      restore();
      // Give scroll-driven section effects a frame to settle before re-enabling anchoring.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => { delete root.dataset.restoringLanguageScroll; });
      });
    });
  }, { once: true });
}

if (menu) {
  const summary = menu.querySelector('summary');
  const links = menu.querySelectorAll('a[hreflang]');

  function keepSection() {
    for (const link of links) link.hash = location.hash;
  }
  keepSection();
  restoreLanguageScroll(keepSection);
  window.addEventListener('hashchange', keepSection);
  window.addEventListener('pageshow', () => { menu.open = false; });

  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener('focusout', (event) => {
    if (event.relatedTarget && !menu.contains(event.relatedTarget)) menu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (menu.open && event.key === 'Escape') {
      event.preventDefault();
      menu.open = false;
      summary.focus();
    }
  });
  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a[hreflang]');
    if (!link || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || event.button !== 0) return;
    if (link.hreflang === document.documentElement.lang) {
      event.preventDefault();
      menu.open = false;
      summary.focus({ preventScroll: true });
      return;
    }
    const destination = new URL(link.href);
    const hash = destination.hash;
    // Restore the fragment in the address bar without triggering a jump to its anchor.
    destination.hash = '';
    try {
      sessionStorage.setItem(scrollKey, JSON.stringify({ url: destination.href, hash, top: window.scrollY }));
    } catch {
      destination.hash = hash;
    }
    event.preventDefault();
    if (location.pathname.includes('/plantillas/')) {
      // Back from a translated showcase should still lead to the gallery that opened it.
      location.replace(destination);
    } else {
      location.assign(destination);
    }
  });
}
