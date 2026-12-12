/* Shared conversation for the text and voice demo. Sample inventory only. */
(() => {
  'use strict';
  const scenarios = {
    padel: {
      company: 'Sol Padel Club',
      times: [9, 11, 14, 17, 18, 20],
      greeting: [
        'Hi, I’m Aiko at Sol Padel Club. Looking for a court, or have a question about the club?',
        'Hola, soy Aiko de Sol Padel Club. ¿Buscas cancha o tienes alguna pregunta sobre el club?'
      ],
      prompts: [
        ['How much is a court?', 'Book tomorrow evening', 'Do you rent rackets?'],
        ['¿Cuánto cuesta la cancha?', 'Reservar mañana por la tarde', '¿Alquilan palas?']
      ],
      service: ['a 60-minute court', 'una cancha de 60 minutos'],
      price: ['A court is $32 for an hour, or $8 each for four players. Racket rental is $4 per person.',
        'La cancha cuesta 32 dólares por hora, u 8 por persona si son cuatro. Alquilar una pala cuesta 4 dólares.'],
      hours: ['We open daily from 8 am to 10 pm. The last court starts at 9 pm.', 'Abrimos todos los días de 8 de la mañana a 10 de la noche. El último turno empieza a las 9 de la noche.'],
      features: ['We have three covered doubles courts, a practice wall, and rackets for $4. You can play without a membership.',
        'Tenemos tres canchas dobles cubiertas, un muro de práctica y palas por 4 dólares. No hace falta ser socio.'],
      arrival: ['Check in at the club reception 10 minutes early. Parking and lockers are free.',
        'Pasa por recepción 10 minutos antes. El estacionamiento y las taquillas son gratis.'],
      policy: ['You can move or cancel a court free of charge up to 12 hours before your game.',
        'Puedes cambiar o cancelar la cancha sin costo hasta 12 horas antes del partido.']
    },
    hotel: {
      company: 'Hotel Mar Azul',
      times: [10, 12, 15, 16, 18],
      greeting: ['Welcome to Hotel Mar Azul. I’m Aiko. Would you like to tour our event spaces or ask about a celebration?',
        'Soy Aiko de Hotel Mar Azul. ¿Quieres visitar los salones o consultar algo sobre tu evento?'],
      prompts: [['A wedding for 80', 'What does it cost?', 'Tour this Saturday'], ['Una boda para 80', '¿Cuánto cuesta?', 'Visita este sábado']],
      service: ['a 30-minute venue tour', 'una visita de 30 minutos'],
      price: ['Tours are free. The garden room starts at $1,200 and the ballroom at $2,000. Catering is separate.',
        'La visita es gratis. El salón jardín cuesta desde 1.200 dólares y el salón principal desde 2.000. La comida se cotiza aparte.'],
      hours: ['We run tours every day from 10 am to 7 pm. Allow 30 minutes for a visit.',
        'Hay visitas todos los días de 10 de la mañana a 7 de la tarde. Duran 30 minutos.'],
      features: ['The garden room seats 100, and the ballroom seats 180. Both are accessible and have space for a dance floor.',
        'El salón jardín tiene espacio para 100 personas y el principal para 180. Ambos son accesibles y tienen pista de baile.'],
      arrival: ['Meet the events team at the hotel’s main lobby. We validate parking for tours.',
        'El equipo de eventos te espera en la recepción principal del hotel. La visita incluye estacionamiento.'],
      policy: ['Tours can be moved or canceled at no charge. Booking a tour doesn’t reserve a wedding date.',
        'Puedes mover o cancelar la visita gratis. La visita no reserva la fecha de tu boda.']
    },
    dealer: {
      company: 'Hikari Motors',
      times: [9, 11, 13, 15, 17, 18, 19],
      greeting: ['Hi, I’m Aiko at Hikari Motors. I can help you compare our hybrids or set up a test drive. What are you looking for?',
        'Hola, soy Aiko de Hikari Motors. Puedo ayudarte a comparar nuestros híbridos o agendar una prueba de manejo. ¿Qué buscas?'],
      prompts: [['Which models can I drive?', 'Test drive after work', 'What should I bring?'], ['¿Qué modelos tienen?', 'Probar un SUV mañana', '¿Qué debo llevar?']],
      service: ['a 30-minute test drive', 'una prueba de 30 minutos'],
      price: ['Test drives are free. Our hybrid sedan starts at $26,000 and the hybrid SUV at $33,000.',
        'La prueba es gratis. El sedán híbrido cuesta desde 26.000 dólares y el SUV desde 33.000.'],
      hours: ['We’re open every day from 9 am to 8 pm. Test drives take 30 minutes.',
        'Abrimos todos los días de 9 de la mañana a 8 de la noche. Las pruebas duran 30 minutos.'],
      features: ['We have two hybrids. The sedan seats five and uses less fuel. The SUV has extra luggage space and room for seven.',
        'Tenemos dos híbridos. El sedán tiene cinco plazas y consume menos combustible. El SUV tiene siete plazas y más maletero.'],
      arrival: ['Bring a valid driver’s license to the showroom. Please don’t share a photo or license number here.',
        'Trae tu licencia de conducir vigente al concesionario. Evita compartir fotos o números de licencia aquí.'],
      policy: ['You can reschedule or cancel a test drive at no charge.', 'Puedes cambiar o cancelar la prueba sin costo.']
    }
  };

  const clean = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '').replace(/\ba\.\s*m\.?/g, 'am').replace(/\bp\.\s*m\.?/g, 'pm')
    .replace(/[^a-z0-9: ]/g, ' ').replace(/\s+/g, ' ').trim();

  // Small bilingual nearest-neighbor intent classifier. Train on examples in
  // memory. Unknown questions can use an already installed browser model.
  const intents = {
    price: 'how much does it cost|price list|what are your rates|how expensive|any fees|pricing|what do you charge|cost per hour|is it free|cuanto vale|cuanto sale|cuanto cuesta|precio por hora|tarifas|es gratis|costo|cuanto cobran',
    hours: 'what time do you open|when do you close|opening times|business hours|are you open on weekends|open on sundays|closing time|horario|a que hora abren|cuando cierran|abren los domingos|hasta que hora',
    arrival: 'what do i need to bring|where do i go|how do i get there|parking|where are you located|address|directions|drivers license|location|como llego|donde estan|que debo llevar|licencia|direccion|estacionamiento|aparcamiento',
    features: 'what services do you offer|what is included|tell me about it|more information|what is available for rent|amenities|facilities|capacity|what do you have|servicios|que ofrecen|que incluye|informacion|instalaciones|capacidad|tienes',
    policy: 'what is your cancellation policy|what if i need to cancel|can i change it later|any penalty for cancellation|politica de cancelacion|se puede cambiar despues|que pasa si cancelo',
    booking: 'book a slot|i need an appointment|what times are available|when are you free|any availability|show me openings|can i come by|next available time|when can i come|schedule a visit|make a reservation|quiero agendar|hacer una reserva|quiero reservar|hay disponibilidad|que horas tienen|quiero una cita|turnos disponibles|cuando puedo ir',
    staff: 'i want to talk to a person|call me back|speak with staff|speak to a human|manager|let me speak to someone|quiero hablar con una persona|asesor|que me llamen|agente humano'
  };
  const ignore = new Set('the a an i is it in on for do does at can to about you your me have and are of please my we el la que en de y se mi por las los con una un puedo favor'.split(' '));
  function features(text) {
    const terms = new Set();
    for (const word of clean(text).split(' ')) {
      if (word.length < 2 || ignore.has(word)) continue;
      terms.add(word);
      if (word.length < 5) continue;
      const padded = '^' + word + '$';
      for (let i = 0; i + 3 <= padded.length; i++) terms.add('~' + padded.slice(i, i+3));
    }
    return terms;
  }
  const training = Object.entries(intents).flatMap(([intent, phrases]) =>
    phrases.split('|').map(phrase => ({intent, terms: features(phrase)})));
  function classify(text) {
    const terms = features(text);
    let best = 0.49, answer = '';
    for (const example of training) {
      let common = 0;
      for (const term of example.terms) if (terms.has(term)) common++;
      const score = common / Math.sqrt(terms.size * example.terms.size);
      if (score > best) { best = score; answer = example.intent; }
    }
    return answer;
  }

  // Only request an intent label, never a free-form promise or a booking.
  // Don't trigger a model download or send the conversation to a backend.
  async function interpret(text, business, signal) {
    const model = globalThis.LanguageModel;
    if (!model?.availability) return '';
    const opts = { expectedInputs: [{type:'text', languages:['en','es']}],
      expectedOutputs: [{type:'text', languages:['en']}] };
    let session;
    try {
      if (await model.availability(opts) !== 'available' || signal?.aborted) return '';
      session = await model.create({...opts, signal});
      const result = await session.prompt(
        'Classify a customer question for a ' + business + ' receptionist. Return exactly one label: ' +
        Object.keys(intents).join(', ') + ', unknown. Question: ' + JSON.stringify(text), {signal});
      const label = result.trim().toLowerCase();
      return Object.hasOwn(intents, label) ? label : '';
    } catch { return ''; }
    finally { session?.destroy(); }
  }

  const weekdays = [
    ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'],
    ['domingo','lunes','martes','miercoles','jueves','viernes','sabado']
  ];
  function dayFrom(t, now) {
    if (/\b(day after tomorrow|pasado manana)\b/.test(t)) return 2;
    if (/\b(today|tonight|hoy|esta noche|esta tarde|esta manana)\b/.test(t)) return 0;
    if (/\btomorrow\b/.test(t) || /\bmanana\b/.test(t.replace(/(por |de )?la manana/g,''))) return 1;
    if (/\b(weekend|fin de semana)\b/.test(t)) return (6-now.getDay()+7)%7;
    for (const names of weekdays) {
      const i = names.findIndex(name => t.split(' ').includes(name));
      if (i !== -1) return (i - now.getDay() + 7) % 7 || (/\b(next|proximo|proxima)\b/.test(t) ? 7 : 0);
    }
    return null;
  }
  function timeFrom(t) {
    const period = /\b(evening|tonight|after work|night|noche|despues del trabajo)\b/.test(t) ? 'evening'
      : /\b(afternoon|tarde)\b/.test(t) ? 'afternoon'
      : /\b(morning|early|temprano|la manana)\b/.test(t) ? 'morning' : '';
    const words = 'one two three four five six seven eight nine ten eleven twelve'.split(' ');
    const numbers = 'una dos tres cuatro cinco seis siete ocho nueve diez once doce'.split(' ');
    t = t.replace(/\b[a-z]+\b/g, w => {
      const n = Math.max(words.indexOf(w), numbers.indexOf(w));
      return n >= 0 && (w !== 'una' || t.includes('la una')) ? String(n+1) : w;
    });
    const match = t.match(/\b(?:at |after |before |a las |a la |desde |las |tomorrow |manana )(\d\d?)(?::(\d\d))? *(am|pm)?\b/)
      || t.match(/\b(\d\d?)(?::(\d\d))? *(am|pm)\b/) || t.match(/^(\d\d?)(?::(\d\d))?$/);
    if (!match) return {period};
    let hour = Number(match[1]);
    if (!match[3] && hour < 8 && period !== 'morning') hour += 12;
    if (match[3] === 'pm' && hour < 12) hour += 12;
    if (match[3] === 'am' && hour === 12) hour = 0;
    return {hour, minutes: Number(match[2] || 0), period,
      after: /\b(after|despues de)\b/.test(t), before: /\b(before|antes de)\b/.test(t)};
  }

  function create(key, lang = 'en', clock = () => new Date()) {
    const config = scenarios[key];
    const es = lang === 'es';
    const L = (en, spanish) => es ? spanish : en;
    const local = pair => pair[Number(es)];
    const locale = es ? 'es-ES' : 'en-US';
    const day = date => date.toLocaleDateString(locale, {weekday:'long',month:'short',day:'numeric'});
    const time = date => date.toLocaleTimeString(locale, {hour:'numeric',minute:'2-digit'});
    const stamp = date => day(date) + L(' at ', ' a las ') + time(date);
    const initial = local(config.prompts);
    const opening = L('Show available times', 'Ver horarios disponibles');
    const confirm = L('Confirm booking','Confirmar reserva');
    const change = L('Change time','Cambiar hora');
    const cancel = L('Cancel booking','Cancelar reserva');
    const done = [change, cancel];
    let holds = [], selection, booked, page = 0, available = [], dayContext = null;
    let awaitingGuests = false, service = local(config.service);
    const reply = (text, prompts, action) => ({
      text, prompts: prompts || (selection ? [confirm, change] : booked ? done : [opening]), action
    });
    function propose(slot) {
      if (slot <= clock()) return showSlots({}, null);
      selection = slot;
      dayContext = slot;
      const prompt = L('Shall I confirm ', '¿Confirmo ') + service + L(' for ', ' para el ') + stamp(slot) + '?';
      return reply(prompt, [confirm, change]);
    }
    function showSlots(filter, offset, more = false) {
      const now = clock();
      const fit = h => {
        if (filter.hour != null) {
          if (filter.after) return h > filter.hour;
          if (filter.before) return h < filter.hour;
          return h === filter.hour && !filter.minutes;
        }
        if (filter.period === 'morning') return h < 12;
        if (filter.period === 'afternoon') return h >= 12 && h < 18;
        if (filter.period === 'evening') return h >= 17;
        return true;
      };
      let note = '';
      if (!more) {
        selection = null;
        const dates = [];
        for (let d = 0; d <= 7; d++) {
          if (offset != null && d !== offset) continue;
          for (const hour of config.times) {
            const date = new Date(now.getFullYear(),now.getMonth(),now.getDate()+d,hour);
            if (date > now && date.getTime() !== booked?.getTime()) dates.push(date);
          }
        }
        dayContext = offset == null ? null : dates[0];
        available = dates.filter(date => fit(date.getHours()));
        if (!available.length) {
          if (!dates.length) return reply(L('There are no more openings that day. Shall we try tomorrow?', 'Ese día ya no hay horas libres. ¿Probamos mañana?'), [L('Tomorrow','Mañana')]);
          available = dates;
          note = L('That time isn’t available. ', 'Esa hora no está libre. ');
        }
        if (offset != null) dayContext = available[0];
        page = 0;
        if (filter.hour != null && !filter.after && !filter.before && !note) {
          holds = available.slice(0,2);
          return propose(holds[0]);
        }
      } else {
        page = page + 2 < available.length ? page + 2 : 0;
      }
      holds = available.slice(page,page+2);
      const choices = holds.map(stamp);
      const options = choices.join(L(' or ', ' o '));
      if (available.length > 2) choices.push(L('Other times','Más horas'));
      return reply(note + L('I have ', 'Tengo ') + options + L('. Does that work?', '. ¿Te viene bien?'), choices);
    }
    async function answer(raw, signal) {
      const t = clean(raw);
      const now = clock();
      if (/^(hello|hi|hey|hola|buenas|good morning|buenos dias|hello aiko|hi aiko|hola aiko)$/.test(t)) return reply(local(config.greeting), initial);
      const chosen = holds.find(date => clean(stamp(date)) === t);
      if (chosen) return propose(chosen);
      const yes = /^(yes|yep|yeah|sure|ok|okay|please do|book it|confirm|sounds good|go ahead|si|vale|claro|confirmar|confirmo|de acuerdo|perfecto|dale|reserva esa)\b/.test(t);
      const no = /^(no|nope|never mind|mejor no|no gracias|otra hora)\b/.test(t);
      if (/\b(cancellation policy|cancelation policy|politica de cancelacion|what if i cancel|can i cancel|puedo cancelar|penalty)\b/.test(t)) return reply(local(config.policy));
      if (/\b(cancel|cancelar|cancela|anular|anula)\b/.test(t)) {
        const exists = booked || selection;
        booked = selection = dayContext = null; holds = []; available = [];
        return reply(exists ? L('The sample booking has been cleared. Want to try another time?', 'He eliminado la reserva de prueba. ¿Buscamos otra hora?') : L('You don’t have a booking yet.', 'Todavía no tienes reserva.'), initial);
      }
      if (/^(what did i book|my booking|what time did|when is my|mi reserva|a que hora reserve)/.test(t)) {
        return reply(booked ? L('Your demo is booked for ', 'Tu reserva de prueba es para el ') + stamp(booked) + '.' : L('No time is confirmed yet.', 'Todavía no confirmaste la hora.'));
      }
      let offset = dayFrom(t, now);
      const filter = timeFrom(t);
      if (offset == null && dayContext && (filter.period || filter.hour != null)) {
        const midnight = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const days = Math.round((midnight(dayContext)-midnight(now))/86400000);
        if (days >= 0 && days <= 7) offset = days;
      }
      const when = offset != null || filter.period || filter.hour != null;
      if (selection && yes && !when && !/\b(but|pero|instead|another|other|no|not|mejor|otra)\b/.test(t)) {
        if (selection <= now) return showSlots({}, null);
        booked = selection; selection = null; holds = []; available = [];
        return reply(L('Demo booking confirmed for ', 'Reserva de prueba confirmada para el ') + stamp(booked)
          + L('. No real appointment was made. You can change or cancel it here.', '. Es una simulación. Puedes cambiarla o cancelarla aquí.'), done, 'booked');
      }
      if (holds.length && /^(1|2|one|two|uno|dos)$/.test(t)) {
        const idx = /^(2|dos|two)$/.test(t) ? 1 : 0;
        if (holds[idx]) return propose(holds[idx]);
      }
      if (!when && holds.length && (yes || /^(first|second|the first|the second|one|two|earlier|later one|la primera|la segunda|primera|segunda)\b/.test(t))) {
        const which = /\b(second|two|later|segunda)\b/.test(t) ? 1 : 0;
        if (yes && holds.length > 1 && !/\b(first|second|primera|segunda)\b/.test(t)) {
          return reply(L('Which time would you prefer?', '¿Qué hora prefieres?'), holds.map(stamp));
        }
        if (holds[which]) return propose(holds[which]);
      }
      if (no && !when && selection) {
        selection = null;
        return reply(L('I’ll leave that time open. When would you prefer?', 'Dejo esa hora libre. ¿Qué hora prefieres?'));
      }
      if (/^(other times|more times|mas horas|otra hora|later|mas tarde|other options|what else is open)$/.test(t) && available.length) {
        selection = null;
        return showSlots({}, null, true);
      }
      if (/\b(saku|andres|real appointment|real demo|actual demo|demo real|persona|human|hablar con alguien|speak to someone|call me)\b/.test(t)) {
        return reply(L('This is a practice desk. For a real conversation with SAKU, use the contact form below.',
          'Esta recepción es de prueba. Para hablar con SAKU de verdad, usa el formulario de abajo.'), [], 'contact');
      }
      if (/\b(price|prices|pricing|cost|costs|how much|fees|precio|cuanto|costo|cuesta|tarifa|tarifas)\b/.test(t) && !/\b(how much time|cuanto dura)\b/.test(t)) return reply(local(config.price));
      if (/\b(hours|opening hours|how late|open today|are you open|when do you open|close|closing|how long|horarios?|abren|cierran|cuanto dura|a que hora abre)\b/.test(t) && !/\b(available|disponibles|booking)\b/.test(t)) return reply(local(config.hours));
      if (/\b(parking|park|bring|llevar|licencia|driver.?s license|aparcamiento|estacionamiento)\b/.test(t)) return reply(local(config.arrival));
      if (key === 'padel' && /\b(lesson|lessons|classes|coach|training|clases|profesor|entrenador)\b/.test(t)) {
        return reply(L('I can reserve a court for a game. Lessons need a coach, so I can’t schedule those here.', 'Puedo reservar una cancha para jugar. Las clases dependen del entrenador y no se agendan aquí.'));
      }
      if (/\b(credit card|card|cash|deposit|payment|pay|tarjeta|efectivo|deposito|pagar)\b/.test(t)) return reply(L('There’s no payment in this demo. Please keep card details private.', 'Esta demo no realiza cobros. No compartas datos de tarjeta.'));
      if (key === 'hotel') {
        const count = awaitingGuests && /^\d{1,4}$/.test(t) ? Number(t) : Number((t.match(/\b(\d{1,4})\s*(?:guests|personas|invitados|people)\b/) || t.match(/\b(?:wedding for|boda para|party of|para)\s+(\d{1,3})\b/))?.[1]);
        if (count) awaitingGuests = false;
        if (count > 180) return reply(L('Our largest room seats 180. Your party would need a larger venue.', 'El salón más grande admite 180 personas. Tu evento requiere más espacio.'),initial);
        if (count > 0) {
          service = count <= 100 ? L('a garden room tour','una visita al salón jardín') : L('a ballroom tour','una visita al salón principal');
          if (!when) return reply((count <= 100 ? L('The garden room seats 100.', 'El salón jardín admite 100 personas.') : L('The ballroom seats 180.','El salón principal admite 180 personas.')) + L(' When would you like a tour?', ' ¿Cuándo quieres visitarlo?'));
        }
        if (/\b(rooms?|capacity|guests|capacity|salon|salones|personas|invitados)\b/.test(t) && !when) return reply(local(config.features));
        if (/\b(wedding|boda|celebration|celebracion|event|evento)\b/.test(t) && !count && !when) {
          awaitingGuests = true;
          return reply(L('How many people will be attending?', '¿Cuántas personas asistirán?'), [L('80 guests','80 invitados'), L('150 guests','150 invitados')]);
        }
      }
      if (key === 'dealer' && /\b(suv|sedan)\b/.test(t)) {
        service = /\bsuv\b/.test(t) ? L('an SUV test drive','una prueba del SUV') : L('a sedan test drive','una prueba del sedán');
      }
      if (!when && /\b(racket|rackets|racquet|racquets|pala|palas|alquilan|membership|miembro|socio|covered|indoor|cubierta|cubiertas|models?|modelos|seats|features|hybrids|hibridos|what cars|que coches|amenities|wheelchair|accesible|accessible|catering)\b/.test(t)) return reply(local(config.features));
      if (/\b(next year|next month|proximo mes|proximo ano)\b/.test(t) || /\b\d{1,2}\/\d{1,2}\b/.test(raw)) return reply(L('This demo shows the next seven days. Which weekday works for you?', 'La demo cubre los próximos siete días. ¿Qué día te conviene?'));
      if (no && !when && !selection) return reply(L('No problem. What else can I help you with?', 'De acuerdo. ¿En qué más puedo ayudarte?'), initial);
      if (when || /\b(book|booking|reserve|schedule|reschedule|tour|test drive|openings|availability|available|change time|move it|reservar|reserva|cambiar|mover|agendar|visita|prueba|disponibilidad|disponibles|turnos|suv|sedan)\b/.test(t)) return showSlots(filter, offset);

      if (/^(thank|thanks|bye|gracias|adios)\b/.test(t)) return reply(L('You’re welcome. I’m here if you need anything else.', 'Con gusto. Aquí estoy si necesitas algo más.'), booked ? done : initial);
      const intent = classify(t) || await interpret(raw,key,signal);
      if (intent === 'booking') return showSlots({}, null);
      if (intent === 'staff') return reply(L('You can reach the SAKU team using the form below.', 'Puedes escribir al equipo de SAKU en el formulario de abajo.'), [], 'contact');
      if (intent && config[intent]) return reply(local(config[intent]));
      return reply(L('I can help with prices, hours or a booking at ', 'Puedo consultar precios, horarios o reservas en ') + config.company + L('. Which would you like?', '. ¿Qué prefieres?'),initial);
    }
    return { company: config.company, greeting: reply(local(config.greeting), initial), answer };
  }
  window.SakuReception = { create };
})();
