/* One desk, one temporary conversation. No access to client calendars. */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const desk = get('desk'), log = get('thread'), draft = get('draft'), replies = get('replies');
  const business = get('business'), call = get('call'), message = get('message');
  const status = get('call-state'), mic = get('mic'), note = get('call-note');
  const synthesis = window.speechSynthesis;
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let lang = 'en', agent, pending, latest, callState = null;
  const L = (en, es) => lang === 'es' ? es : en;
  const code = () => L('en-US', 'es-ES');
  // Keep the site FAQ launcher clear of the live conversation on narrow screens.
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      document.body.classList.toggle('desk-visible', entry.isIntersecting);
    }).observe(desk);
  }
  const languageButtons = document.querySelectorAll('[data-lang]');
  function label(button, str) {
    button.title = str;
    button.setAttribute('aria-label', str);
  }
  function notice(text) {
    note.textContent = text;
    note.hidden = !text;
  }
  function bubble(text, visitor = false) {
    const p = document.createElement('p');
    p.textContent = text;
    if (visitor) p.className = 'visitor';
    log.append(p);
    while (log.childElementCount > 42) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
    return p;
  }
  function display(result) {
    latest = result.text;
    const p = bubble(result.text);
    if (result.action === 'booked') p.classList.add('confirmed');
    replies.replaceChildren();
    if (result.action === 'contact') {
      const link = document.createElement('a');
      link.href = '#book';
      link.className = 'text-link';
      link.textContent = L('Contact SAKU ↓', 'Contactar a SAKU ↓');
      link.addEventListener('click', () => endCall());
      replies.append(link);
    }
    for (const prompt of result.prompts) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.textContent = prompt;
      choice.addEventListener('click', () => send(prompt));
      replies.append(choice);
    }
  }
  async function send(text) {
    const input = text.trim().slice(0,500);
    if (!input || pending) return;
    silence();
    bubble(input, true);
    replies.replaceChildren();
    const marker = bubble(L('Checking…','Consultando…'));
    const task = new AbortController();
    pending = task;
    const timeout = setTimeout(() => task.abort(), 2800);
    const fallback = {text:L('Could you ask about a price, hours or an appointment?', '¿Puedes preguntarme por precios, horarios o una cita?'),prompts:agent.greeting.prompts};
    let result;
    try {
      result = await Promise.race([agent.answer(input, task.signal), new Promise(resolve => {
        task.signal.addEventListener('abort', () => resolve(fallback), {once:true});
      })]);
    } catch { result = fallback; }
    clearTimeout(timeout);
    if (pending !== task) return;
    pending = null;
    marker.remove();
    display(result);
    if (callState?.muted) status.textContent = L('Muted','En pausa');
    else if (callState) speak(result.text);
  }
  get('compose').addEventListener('submit', event => {
    event.preventDefault();
    if (pending || !draft.value.trim()) return;
    send(draft.value);
    draft.value = '';
    draft.focus({preventScroll:true});
  });

  // Ignore late browser events from previous calls, utterances or recognizers.
  function silence() {
    const session = callState;
    if (!session) return;
    clearTimeout(session.next);
    clearTimeout(session.timeout);
    const rec = session.rec;
    session.rec = null;
    if (rec) { try { rec.abort(); } catch {} }
    if (session.speech) {
      session.speech = null;
      synthesis.cancel();
    }
    get('interrupt').hidden = true;
    get('listening').hidden = true;
    get('listening').textContent = '';
    desk.dataset.audio = 'idle';
    status.textContent = L('Thinking…','Pensando…');
  }
  function endCall(text = '') {
    if (callState) {
      silence();
      clearInterval(callState.timer);
      callState = null;
    }
    delete desk.dataset.audio;
    get('call-bar').hidden = true;
    call.querySelector('span').textContent = L('Live call', 'Llamada');
    call.setAttribute('aria-pressed','false');
    notice(text);
  }
  function failed(type) {
    const errors = {
      'not-allowed': L('Microphone blocked. Allow it in your browser settings, then try again. Chat is still available.', 'Micrófono bloqueado. Actívalo en tu navegador y vuelve a llamar. Puedes seguir por chat.'),
      'audio-capture': L('No microphone was detected. Connect one or continue by chat.', 'No se detectó micrófono. Conecta uno o sigue por chat.'),
      network: L('The speech service couldn’t connect. Try again or keep chatting here.', 'No se pudo conectar el servicio de voz. Inténtalo de nuevo o sigue por chat.'),
      silent: L('Call ended after a pause. Your conversation is still here.', 'La llamada terminó por inactividad. El chat sigue aquí.'),
      voice: L('Voice playback is unavailable. Check your sound settings or continue by chat.', 'No se pudo reproducir la voz. Comprueba el sonido o continúa por chat.')
    };
    endCall(errors[type] || L('Voice isn’t available here. Open this page in Chrome with microphone access or use live chat below.', 'La voz no está disponible aquí. Abre esta página en Chrome con permiso de micrófono o usa el chat.'));
  }
  function listen() {
    const session = callState;
    if (!session || session.muted || pending || session.rec || session.speech) return;
    desk.dataset.audio = 'connecting';
    status.textContent = L('Starting mic…','Iniciando micro…');
    let rec;
    try {
      rec = new Recognition();
      session.rec = rec;
      rec.lang = code();
      rec.continuous = false;
      rec.interimResults = true;
      rec.onstart = () => {
        if (session.rec !== rec) return;
        status.textContent = L('Listening','Escuchando');
        desk.dataset.audio = 'listening';
      };
      rec.onresult = event => {
        if (session.rec !== rec) return;
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const phrase = event.results[i][0].transcript.trim();
          if (!phrase) continue;
          if (event.results[i].isFinal) {
            session.pauses = 0;
            if (/^(end (the )?call|hang up|colgar|terminar (la )?llamada)[.!]?$/i.test(phrase)) {
              endCall(L('Call ended.','Llamada finalizada.'));
            } else send(phrase);
            return;
          }
          get('listening').textContent = phrase;
          get('listening').hidden = false;
        }
      };
      rec.onerror = event => {
        if (session.rec !== rec || event.error === 'no-speech') return;
        failed(event.error);
      };
      rec.onend = () => {
        if (session.rec !== rec) return;
        silence();
        if (++session.pauses > 2) { failed('silent'); return; }
        session.next = setTimeout(listen, 350);
      };
      rec.start();
      session.timeout = setTimeout(() => { if (session.rec === rec) failed('silent'); }, 30000);
    } catch { failed('unavailable'); }
  }
  function speak(text) {
    const session = callState;
    if (!session || session.muted) return;
    silence();
    status.textContent = L('Aiko speaking','Habla Aiko');
    desk.dataset.audio = 'speaking';
    try {
      const line = new SpeechSynthesisUtterance(text);
      session.speech = line;
      line.lang = code();
      const voices = synthesis.getVoices().filter(v => v.lang.toLowerCase().startsWith(lang));
      const voice = voices.find(v => /natural|enhanced|premium/i.test(v.name)) || voices.find(v => v.lang === code());
      if (voice) line.voice = voice;
      get('interrupt').hidden = false;
      line.onend = () => {
        if (session.speech === line) get('interrupt').hidden = true;
        if (session.speech !== line) return;
        session.speech = null;
        clearTimeout(session.timeout);
        session.next = setTimeout(listen,260);
      };
      line.onerror = () => { if (session.speech === line) failed('voice'); };
      session.timeout = setTimeout(() => { if (session.speech === line) failed('voice'); }, 30000);
      synthesis.speak(line);
    } catch { failed('voice'); }
  }
  function reveal() {
    desk.scrollIntoView({block:'nearest'});
  }
  call.addEventListener('click', () => {
    if (callState) { endCall(L('Call ended.', 'Llamada finalizada.')); return; }
    if (!window.isSecureContext || !Recognition || !synthesis || !window.SpeechSynthesisUtterance) {
      failed('unavailable');
      reveal();
      return;
    }
    notice('');
    const started = Date.now();
    callState = {muted:false, pauses:0, timer:setInterval(() => {
      const s = Math.floor((Date.now()-started)/1000);
      get('elapsed').textContent = [Math.floor(s/60),s%60].map(n => String(n).padStart(2,'0')).join(':');
      if (s >= 300) endCall(L('Five-minute demo complete. Continue by chat.', 'La demo de cinco minutos terminó. Puedes seguir por chat.'));
    },1000)};
    get('elapsed').textContent = '00:00';
    mic.textContent = L('Mute','Silenciar');
    mic.setAttribute('aria-pressed','false');
    call.setAttribute('aria-pressed','true');
    call.querySelector('span').textContent = L('End call','Colgar');
    get('call-bar').hidden = false;
    if (pending) status.textContent = L('Thinking…','Pensando…');
    else speak(latest);
    reveal();
  });
  get('interrupt').addEventListener('click', () => {
    if (!callState?.speech) return;
    silence();
    listen();
  });
  mic.addEventListener('click', () => {
    if (!callState) return;
    callState.muted = !callState.muted;
    mic.setAttribute('aria-pressed', String(callState.muted));
    mic.textContent = callState.muted ? L('Resume','Reanudar') : L('Mute','Silenciar');
    if (callState.muted) {
      silence();
      status.textContent = L('Muted','En pausa');
    } else listen();
  });
  get('hangup').addEventListener('click', () => endCall(L('Call ended. Keep chatting below.', 'Llamada finalizada. Sigue por chat.')));
  message.addEventListener('click', () => {
    endCall();
    draft.focus({preventScroll:true});
    reveal();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && callState) endCall(L('Call ended when you left the tab.', 'La llamada terminó al salir de la pestaña.'));
  });
  window.addEventListener('pagehide', () => endCall());
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && callState) endCall(L('Call ended.', 'Llamada finalizada.'));
  });
  document.addEventListener('click', e => {
    if (callState && e.target.closest('#sk-root, a[href]')) endCall();
  });
  function reset() {
    endCall();
    pending?.abort();
    pending = null;
    agent = window.SakuReception.create(business.value, lang);
    log.replaceChildren();
    draft.value = '';
    get('desk-company').textContent = agent.company;
    display(agent.greeting);
  }
  function language(next) {
    lang = next;
    get('industries').lang = lang;
    for (const button of languageButtons) button.setAttribute('aria-pressed', String(button.dataset.lang === lang));
    const copy = {
      'demo-kicker': ['Live demo','Demo en vivo'],
      'demo-title': ['Talk to Aiko','Habla con Aiko'],
      'demo-description': ['Call or chat with SAKU’s virtual receptionist. Ask about prices, find a time that works, then try changing your booking.', 'Llama o chatea con la recepcionista virtual de SAKU. Pregunta por los precios, reserva una hora y prueba cambiarla.'],
      'business-label': ['Choose a business','Elige un negocio'],
      'demo-privacy': ['Sample bookings only. Calls use your microphone and your browser’s speech service, which may process audio online. Leave out personal details.', 'Reservas de prueba. Las llamadas usan el micrófono y el servicio de voz del navegador, que puede procesar audio en línea. Evita dar datos personales.'],
      'interrupt': ['Speak now','Hablar ahora'],
      'hangup': ['End','Colgar']
    };
    for (const id of Object.keys(copy)) get(id).textContent = L(...copy[id]);
    const names = L(['Padel club','Hotel events','Car dealership'],['Club de pádel','Eventos de hotel','Concesionario']);
    for (const option of business.options) option.textContent = names[option.index];
    label(get('restart'), L('Start over','Reiniciar'));
    label(get('speak-send'), L('Send message','Enviar mensaje'));
    log.setAttribute('aria-label', L('Demo conversation','Conversación de prueba'));
    draft.placeholder = L('Message Aiko…','Escribe a Aiko…');
    draft.setAttribute('aria-label', draft.placeholder);
    message.querySelector('span').textContent = L('Live chat','Chat en vivo');
    reset();
  }
  for (const button of languageButtons) {
    button.addEventListener('click', () => { if (lang !== button.dataset.lang) language(button.dataset.lang); });
  }
  get('restart').addEventListener('click', reset);
  business.addEventListener('change',reset);
  language(lang);
})();
