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

  const thread = document.querySelector('#thread');
  if (!thread) return;
  const channel = document.querySelector('#channel');
  const actions = document.querySelector('#replies');
  const choices = document.querySelectorAll('[data-case]');
  const examples = {
    hotel: {
      channel: 'WhatsApp',
      conversation: Array.from(thread.children, bubble => bubble.textContent),
      times: ['Fri, 4 pm', 'Sat, 10 am'],
      appointment: 'venue tour',
      team: 'events coordinator'
    },
    dealer: {
      channel: 'Website chat',
      conversation: [
        'Can I test drive a hybrid this week?',
        'Sure. Do you prefer a sedan or an SUV?',
        'An SUV, after work.',
        'We have a hybrid SUV ready. Would Tuesday or Thursday evening work?'
      ],
      times: ['Tue, 6 pm', 'Thu, 7 pm'],
      appointment: 'test drive',
      team: 'sales advisor'
    }
  };
  function bubble(text, visitor) {
    const p = document.createElement('p');
    p.textContent = text;
    if (visitor) p.className = 'visitor';
    thread.append(p);
  }
  function action(label, handler) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', handler);
    actions.append(button);
  }
  function showExample(key) {
    const example = examples[key];
    for (const choice of choices) {
      choice.setAttribute('aria-pressed', String(choice.dataset.case === key));
    }
    channel.textContent = example.channel;
    thread.replaceChildren();
    example.conversation.forEach((text, index) => bubble(text, index % 2 === 0));
    actions.replaceChildren();
    function finish(reply, answer) {
      bubble(reply, true);
      bubble(answer, false);
      actions.replaceChildren();
      action('Try again ↺', () => {
        showExample(key);
        actions.firstElementChild.focus({ preventScroll: true });
      });
      actions.firstElementChild.focus({ preventScroll: true });
      actions.scrollIntoView({ block: 'nearest' });
    }
    for (const time of example.times) {
      action(time, () => finish(time, 'Your ' + example.appointment + ' is booked for ' + time + '. I’ll send a reminder the day before.'));
    }
    action('Ask a person', () => finish('Can someone call me?', 'Of course. I’ll pass our conversation to the ' + example.team + ' so you don’t have to repeat yourself.'));
  }
  for (const choice of choices) {
    choice.addEventListener('click', () => showExample(choice.dataset.case));
  }
  showExample('hotel');
})();
