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

// Keep ordinary fragment links and the full directory when JS is unavailable.
(() => {
  const catalog = document.querySelector('.catalog');
  if (!catalog) return;
  const groups = [...catalog.querySelectorAll('section')];
  const links = [...catalog.querySelectorAll('nav a')];
  const all = catalog.querySelector('a[href="#all"]');
  if (!all) return;
  all.hidden = false;

  function selectGroup() {
    const current = links.find(link => link.hash === location.hash) || links[0];
    for (const link of links) {
      if (link === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    for (const group of groups) {
      group.hidden = current !== all && current.hash !== '#' + group.id;
    }
    // A hidden anchor cannot be scrolled to until its group has opened.
    if (current.hash === location.hash && current !== all) {
      document.getElementById(current.hash.slice(1)).scrollIntoView({block: "start"});
    }
  }
  window.addEventListener('hashchange', selectGroup);
  selectGroup();
})();
