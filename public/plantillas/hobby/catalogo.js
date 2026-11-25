const shelf = document.querySelector('.shelf');
const controls = document.querySelector('[data-shelf-controls]');
const buttons = controls.querySelectorAll('button');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function updateControls() {
  const maxScroll = shelf.scrollWidth - shelf.clientWidth;
  controls.hidden = maxScroll < 2;
  buttons[0].setAttribute('aria-disabled', String(shelf.scrollLeft <= 2));
  buttons[1].setAttribute('aria-disabled', String(shelf.scrollLeft >= maxScroll - 2));
}

function shiftShelf(direction) {
  const cardWidth = shelf.children[1].offsetLeft - shelf.children[0].offsetLeft;
  shelf.scrollBy({ left: direction * cardWidth, behavior: reducedMotion.matches ? 'instant' : 'smooth' });
}

controls.addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button && button.getAttribute('aria-disabled') !== 'true') {
    shiftShelf(Number(button.dataset.direction));
  }
});
shelf.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    shiftShelf(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
shelf.addEventListener('scroll', updateControls, { passive: true });
window.addEventListener('resize', updateControls);
updateControls();
