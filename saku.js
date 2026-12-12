(() => {
  const menu = document.querySelector('#menu');
  const toggle = document.querySelector('.menu-toggle');
  function setMenu(open) {
    menu.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  toggle.addEventListener('click', () => {
    const opening = !menu.classList.contains('open');
    setMenu(opening);
    if (opening) menu.querySelector('a').focus({ preventScroll: true });
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.classList.contains('open')) {
      setMenu(false);
      toggle.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target) && !toggle.contains(event.target)) setMenu(false);
  });
  matchMedia('(min-width: 921px)').addEventListener('change', () => setMenu(false));

  const amount = document.querySelector('#value');
  if (amount) {
    const result = document.querySelector('#break-even');
    const fee = Number(result.dataset.monthly);
    function recalculate() {
      if (!amount.validity.valid) {
        result.textContent = 'Enter $0.01 to $10,000,000, with up to two decimal places.';
        return;
      }
      const cents = Math.round(amount.valueAsNumber * 100);
      const count = Math.ceil(fee * 100 / cents);
      result.textContent = count === 1
        ? '1 additional booking a month covers $' + fee + '.'
        : count.toLocaleString('en-US') + ' additional bookings a month cover $' + fee + '.';
    }
    amount.addEventListener('input', recalculate);
    window.addEventListener('pageshow', recalculate);
    recalculate();
  }
})();
