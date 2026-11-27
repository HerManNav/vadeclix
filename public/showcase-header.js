const header = document.querySelector('.showcase-header');
const page = document.documentElement;

function updateHeaderHeight() {
  page.style.setProperty('--showcase-header-height', `${header.offsetHeight}px`);
}

// Keep the CSS fallback for direct links until the final fonts are laid out.
document.fonts.ready.then(() => {
  updateHeaderHeight();
  new ResizeObserver(updateHeaderHeight).observe(header);
});
