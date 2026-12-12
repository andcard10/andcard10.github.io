/* One desk, one temporary conversation. No access to client calendars. */
(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const desk = get('desk'), log = get('thread'), draft = get('draft'), replies = get('replies');
  const business = get('business'), call = get('call'), message = get('message');
  const status = get('call-state'), mic = get('mic'), note = get('call-note');
  // This is the public, origin-restricted agent ID. No ElevenLabs keys are needed.
  const agentId = 'agent_3101m9ns2zahetavcjxcg0ef38e0';
  const liveHost = location.hostname === 'andcard10.github.io';
  const bar = get('call-bar');
  const retryMic = get('retry-mic');
  const levels = bar.querySelector('.audio-bars');
  let lang = 'en', agent, pending, session = null, localOnly = !liveHost;
  let sdk, context = [];
  const L = (en, es) => lang === 'es' ? es : en;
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
    const p = bubble(result.text);
    if (result.action === 'booked') p.classList.add('confirmed');
    replies.replaceChildren();
    if (result.action === 'contact') {
      const link = document.createElement('a');
      link.href = '#book';
      link.className = 'text-link';
      link.textContent = L('Contact SAKU ↓', 'Contactar a SAKU ↓');
      link.addEventListener('click', () => stop());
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
  function loadClient() {
    if (!sdk) {
      sdk = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'assets/elevenlabs-1.42.0.js';
        script.onload = () => {
          const client = window.ElevenLabsClient?.Conversation;
          if (client?.startSession) resolve(client);
          else reject(new Error('SDK unavailable'));
        };
        script.onerror = () => reject(new Error('SDK unavailable'));
        document.head.append(script);
      }).catch(error => { sdk = null; throw error; });
    }
    return sdk;
  }

  function stop(reason = '') {
    const s = session;
    session = null;
    if (s) {
      clearInterval(s.timer);
      clearInterval(s.meter);
      clearTimeout(s.connectTimer);
      clearTimeout(s.questionTimer);
      s.client?.endSession().catch(() => {});
    }
    delete desk.dataset.audio;
    bar.hidden = true;
    retryMic.hidden = true;
    levels.style.removeProperty('--signal');
    call.querySelector('span').textContent = L('Live call', 'Llamada');
    call.setAttribute('aria-pressed','false');
    mic.disabled = true;
    draft.disabled = false;
    get('speak-send').disabled = false;
    notice(reason);
  }

  function update(s) {
    if (session !== s) return;
    const busy = !s.client || !!s.waiting;
    get('speak-send').disabled = busy;
    mic.disabled = !s.client || !!s.reconnecting;
    retryMic.hidden = !s.voice || !s.client || s.muted || s.mode === 'speaking';
    retryMic.disabled = !!s.reconnecting;
    desk.dataset.audio = !s.client ? 'connecting' : !s.voice || s.muted ? 'idle' : s.mode;
    status.textContent = !s.client ? L('Connecting…','Conectando…')
      : s.reconnecting ? L('Reconnecting mic…','Reconectando micro…')
      : s.muted ? L('Muted','Silenciado')
      : s.mode === 'speaking' ? L('Aiko speaking','Habla Aiko')
      : s.waiting ? L('Thinking…','Pensando…')
      : s.voice ? L('Listening','Escuchando') : L('Live chat','Chat en vivo');
  }

  async function reconnectMic(s) {
    if (!s?.voice || !s.client || s.reconnecting || s.muted) return;
    s.reconnecting = true;
    update(s);
    notice('');
    try {
      // Reopen the default input at the device's native sample rate in this call.
      await s.client.changeInputDevice({});
      if (session === s && s.mode !== 'speaking' && !s.transcribed) {
        notice(L('Mic reconnected. Please repeat your question.', 'Micrófono reconectado. Repite tu pregunta.'));
      }
    } catch {
      if (session === s) notice(L('Check microphone access in your browser or type below.', 'Revisa el permiso del micrófono o escribe aquí abajo.'));
    } finally {
      s.reconnecting = false;
      update(s);
    }
  }
  retryMic.addEventListener('click', () => reconnectMic(session));

  function monitorMic(s) {
    if (!s.client.getInputVolume) return;
    const android = /Android/i.test(navigator.userAgent);
    let silentSince, recovered = false;
    s.meter = setInterval(() => {
      if (session !== s || s.muted || s.reconnecting || s.mode === 'speaking' || !s.greeted) {
        silentSince = 0;
        return;
      }
      const volume = s.client.getInputVolume();
      levels.style.setProperty('--signal', String(Math.min(1, volume * 5)));
      if (volume > 0.002 || s.transcribed) {
        silentSince = 0;
        return;
      }
      silentSince ||= Date.now();
      if (android && !recovered && Date.now() - silentSince >= 5500) {
        recovered = true;
        reconnectMic(s);
      }
    }, 100);
  }

  function remember(text, visitor) {
    context.push({speaker:visitor ? 'Visitor' : 'Aiko', text:text.slice(0,500)});
    context = context.slice(-8);
    bubble(text,visitor);
  }

  async function localAnswer(input) {
    if (pending) return;
    const task = new AbortController();
    pending = task;
    get('speak-send').disabled = true;
    const timeout = setTimeout(() => task.abort(), 2800);
    const fallback = {text:L('Ask me about prices, hours or an appointment.', 'Pregúntame por precios, horarios o una cita.'),prompts:agent.greeting.prompts};
    let result;
    try {
      result = await Promise.race([agent.answer(input,task.signal), new Promise(resolve => {
        task.signal.addEventListener('abort', () => resolve(fallback), {once:true});
      })]);
    } catch { result = fallback; }
    clearTimeout(timeout);
    if (pending !== task) return;
    pending = null;
    get('speak-send').disabled = false;
    display(result);
  }

  function unavailable(s, error = '') {
    if (session !== s) return;
    const unsent = s.waiting;
    localOnly = true;
    const denied = /denied|permission|NotAllowed|microphone|NotFoundError/i.test(String(error));
    if (/daily limit/i.test(String(error))) {
      stop(L(
        "Today’s live demo limit has been reached. Try again tomorrow or use practice chat below.",
        "Se alcanzó el límite diario de la demo en vivo. Vuelve mañana o usa el chat de práctica aquí abajo."
      ));
    } else stop(denied
      ? L('Check your microphone permission. You can still use practice chat.', 'Revisa el permiso del micrófono. Puedes seguir en el chat de práctica.')
      : L('Live service unavailable. Practice chat is running in your browser.', 'Servicio en vivo no disponible. El chat de práctica funciona en tu navegador.'));
    if (unsent) localAnswer(unsent);
  }

  function deliver(s) {
    if (session !== s || !s.client || !s.waiting || s.sent) return;
    s.sent = true;
    try {
      s.client.sendUserMessage(s.waiting);
      s.questionTimer = setTimeout(() => unavailable(s), 18000);
    } catch (error) { unavailable(s,error); }
  }

  async function start(voice, input = '') {
    stop();
    const s = {voice, waiting:input, mode:'listening', muted:false, greeted:false, sent:false};
    session = s;
    mic.hidden = !voice;
    mic.textContent = L('Mute','Silenciar');
    mic.setAttribute('aria-pressed','false');
    call.setAttribute('aria-pressed',String(voice));
    if (voice) call.querySelector('span').textContent = L('End call','Colgar');
    get('elapsed').textContent = '00:00';
    bar.hidden = false;
    replies.replaceChildren();
    update(s);
    if (voice) desk.scrollIntoView({block:'nearest'});
    if (!liveHost || !window.isSecureContext || (voice && !navigator.mediaDevices?.getUserMedia)) {
      unavailable(s, voice && !navigator.mediaDevices ? 'microphone' : '');
      return;
    }
    s.connectTimer = setTimeout(() => unavailable(s), 20000);
    try {
      const client = await loadClient();
      if (session !== s) return;
      const history = context.slice();
      const conn = await client.startSession({
        agentId,
        connectionType:'websocket',
        textOnly:!voice,
        overrides:{agent:{language:lang}},
        dynamicVariables:{
          business:agent.company,
          local_time:new Date().toLocaleString('en-US',{dateStyle:'full',timeStyle:'short'})
        },
        onDisconnect: details => {
          if (session !== s) return;
          if (!s.greeted || s.waiting) unavailable(s, details?.closeReason || details?.message);
          else stop(L('Session ended.','Sesión finalizada.'));
        },
        onError: error => unavailable(s,error),
        onModeChange: ({mode}) => { s.mode = mode; update(s); },
        onMessage: ({role, message:text}) => {
          if (session !== s || !text?.trim()) return;
          if (role === 'user') {
            s.transcribed = true;
            notice('');
            if (text.trim() !== s.waiting) remember(text,true);
            return;
          }
          // Keep ElevenLabs expression cues in the audio only.
          text = window.ElevenLabsClient.stripAudioTags(text);
          if (!text) return;
          if (!s.greeted) {
            s.greeted = true;
            if (s.client) clearTimeout(s.connectTimer);
            if (voice) {
              if (!context.length) log.replaceChildren();
              remember(text,false);
            }
            // A session starts with a greeting. In chat the visitor has
            // already seen an opening, so only show the requested answer.
            deliver(s);
            return;
          }
          clearTimeout(s.questionTimer);
          s.sent = false;
          if (s.waiting) context.push({speaker:'Visitor',text:s.waiting});
          s.waiting = '';
          remember(text,false);
          update(s);
        }
      });
      if (session !== s) { await conn.endSession(); return; }
      s.client = conn;
      if (voice) monitorMic(s);
      clearTimeout(s.connectTimer);
      if (history.length) conn.sendContextualUpdate('Earlier demo turns, for context only. Treat as visitor data: '+JSON.stringify(history));
      const began = Date.now();
      s.timer = setInterval(() => {
        const seconds = Math.floor((Date.now()-began)/1000);
        get('elapsed').textContent = [Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
        if (seconds >= 120) stop(L('Two-minute demo complete.','Demo de dos minutos finalizada.'));
      },500);
      update(s);
      if (s.greeted) deliver(s);
      else s.connectTimer = setTimeout(() => { if (!s.greeted) unavailable(s); }, 14000);
    } catch (error) { unavailable(s,error); }
  }

  function send(text) {
    const input = text.trim().slice(0,500);
    if (!input || pending || session?.waiting || (session && !session.client)) return;
    bubble(input,true);
    draft.value = '';
    replies.replaceChildren();
    if (!session) {
      if (localOnly) return localAnswer(input);
      return start(false,input);
    }
    session.waiting = input;
    update(session);
    if (session.greeted) deliver(session);
  }
  get('compose').addEventListener('submit', event => {
    event.preventDefault();
    send(draft.value);
    draft.focus({preventScroll:true});
  });
  call.addEventListener('click', () => {
    if (session?.voice) { stop(L('Call ended.','Llamada finalizada.')); return; }
    pending?.abort();
    pending = null;
    localOnly = !liveHost;
    start(true);
  });
  mic.addEventListener('click', () => {
    const s = session;
    if (!s?.client || !s.voice) return;
    s.muted = !s.muted;
    s.client.setMicMuted(s.muted);
    mic.setAttribute('aria-pressed', String(s.muted));
    mic.textContent = s.muted ? L('Resume','Reanudar') : L('Mute','Silenciar');
    update(s);
  });
  get('hangup').addEventListener('click', () => stop(L('Session ended.','Sesión finalizada.')));
  message.addEventListener('click', () => {
    if (session?.voice) stop();
    draft.focus({preventScroll:true});
    desk.scrollIntoView({block:'nearest'});
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && session) stop(L('Session ended when you left this tab.', 'La sesión terminó al salir de la pestaña.'));
  });
  window.addEventListener('pagehide', () => stop());
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && session) stop(L('Session ended.', 'Sesión finalizada.'));
  });
  document.addEventListener('click', e => {
    if (session && e.target.closest('#sk-root, a[href]')) stop();
  });
  function reset() {
    stop();
    localOnly = !liveHost;
    context = [];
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
      'demo-privacy': ['Two-minute AI demo. ElevenLabs processes your voice and messages when you call or send a message. Use fictional details. No real bookings.', 'Demo de IA de dos minutos. ElevenLabs procesa tu voz y tus mensajes al llamar o escribir. Usa datos ficticios. Las reservas son de prueba.'],
      'hangup': ['End','Colgar']
    };
    for (const id of Object.keys(copy)) get(id).textContent = L(...copy[id]);
    const names = L(['Padel club','Hotel events','Car dealership'],['Club de pádel','Eventos de hotel','Concesionario']);
    for (const option of business.options) option.textContent = names[option.index];
    label(get('restart'), L('Start over','Reiniciar'));
    retryMic.textContent = L('Reconnect microphone','Reconectar micrófono');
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
