const confirmations = {
  es: 'Prueba completada. Los datos solo se han usado en esta demostración.',
  ca: 'Prova completada. Les dades només s’han fet servir en aquesta demostració.',
  en: 'Demo complete. Your details were only used in this demonstration.',
};
for (const form of document.querySelectorAll('[data-demo-form]')) {
  const status = form.querySelector('[data-demo-status]');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    form.reset();
    status.textContent = confirmations[document.documentElement.lang];
  });
  form.addEventListener('input', () => { status.textContent = ''; });
  form.querySelector('button[type="submit"]').disabled = false;
}
