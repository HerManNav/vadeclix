const choice = document.querySelector('[data-workshop-choice]');
const form = choice.form;
const fields = form.querySelectorAll('[data-workshop-fields]');
const days = [...form.querySelectorAll('input[name="dias"]')];
const dayHint = form.querySelector('#day-hint').textContent;

function updateFields() {
  for (const fieldset of fields) {
    const active = fieldset.dataset.workshopFields === choice.value;
    fieldset.hidden = !active;
    fieldset.disabled = !active;
  }
  const needsDays = choice.value === 'weekly';
  const selected = days.filter((day) => day.checked).length;
  days[0].setCustomValidity(needsDays && selected !== 2 ? dayHint : '');
}

form.addEventListener('change', updateFields);
form.addEventListener('reset', () => queueMicrotask(updateFields));
window.addEventListener('pageshow', updateFields);
for (const link of document.querySelectorAll('a[data-workshop]')) {
  link.addEventListener('click', () => {
    choice.value = link.dataset.workshop;
    choice.dispatchEvent(new Event('input', { bubbles: true }));
    updateFields();
  });
}
updateFields();
