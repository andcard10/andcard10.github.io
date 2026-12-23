// The still print stays in place until the first frame is painted.
(() => {
  const pond = document.querySelector('.pond');
  const print = pond.querySelector('img');
  const canvas = pond.querySelector('canvas');
  const button = pond.querySelector('button');
  const ctx = canvas.getContext('2d');
  if (!ctx || !window.IntersectionObserver) return;

  const { sin, cos, PI, hypot } = Math;
  const tau = 2 * PI;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const drops = [];

  // Sample the perimeter by distance so a koi travels at the same speed
  // through the turns as it does along the straighter banks.
  const path = [];
  let perimeter = 0;
  let previous = [345, 0];
  for (let i = 0; i <= 1440; i++) {
    const a = i * tau / 1440;
    const x = 345 * cos(a), y = -216 * sin(a);
    const step = hypot(x - previous[0], y - previous[1]);
    perimeter += step;
    while (path.length <= perimeter) {
      path.push(step ? a - (perimeter - path.length) / step * tau/1440 : 0);
    }
    previous = [x, y];
  }

  // Nose position, length, lane and pigment patches (distance, side, radii, ink).
  const shoal = [
    [90, 418, 3,  [[12,0,8,7], [25,6,9,6,1], [34,-5,13,7,1], [44,3,14,5,1], [61,0,7,3,1]]],
    [394, 236, -18, [[8,3,6,5,1], [20,-3,9,7,1], [33,4,8,6,1], [48,0,10,5,1]]],
    [756, 304, 9, [[9,0,6,5], [26,3,11,7], [40,-2,9,5], [52,0,4,3]]],
    [1056, 233, -8, [[8,0,6,5], [23,-3,13,7], [41,3,9,5], [22,4,7,6,1], [34,-3,6,5,1], [51,0,5,3,1]]],
    [1406, 293, 13, [[16,0,9,6], [30,2,9,7], [44,-3,7,4], [53,1,6,4]]]
  ];

  function stroke(color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function fill(color) {
    ctx.fillStyle = color;
    ctx.fill();
  }

  function swim([start, length, lane, patches], index, time) {
    const beat = time * (3.4 + index * .24) + start;
    const distance = start + 40 * time + 15 * sin(.54 * time + index) + 2 * sin(beat);
    const scale = length / 100;
    const spine = [];
    // A lateral wave travels from the shoulders into the forked tail.
    // The head stays almost rigid while the tail sweeps a much wider arc.
    for (let u = -5; u <= 108; u++) {
      const d = (distance - u * scale + perimeter) % perimeter;
      const k = Math.floor(d);
      const next = path[k+1] ?? tau;
      const a = path[k] + (next - path[k]) * (d-k) / Math.min(1, perimeter-k);
      const bend = sin(beat - u * .081) * (.8 + u * u * .00076) * scale;
      const r = lane + 21 * sin(time * .57 + index + a * 2) + bend;
      spine[u] = [490 + (345 + r) * cos(a), 322 - (216 + r) * sin(a)];
    }
    function point(u, v = 0) {
      const i = Math.floor(u), f = u - i;
      const [x,y] = spine[i];
      const dx = spine[i+1][0] - x, dy = spine[i+1][1] - y;
      const normal = v * scale / (hypot(dx, dy) || 1);
      return [x + f*dx - normal*dy, y + f*dy + normal*dx];
    }
    function begin(u,v) { ctx.beginPath(); ctx.moveTo(...point(u,v)); }
    function curve(a,b,c,d,e,f) { ctx.bezierCurveTo(...point(a,b), ...point(c,d), ...point(e,f)); }

    // Translucent fin rays fan out from a common joint on each side.
    for (const s of [-1, 1]) {
      const sweep = 18 + 2.5 * sin(beat - 2 + s * .55);
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        begin(18+5*f, 5*s);
        curve(24, s*(13-f*5), 28+5*f, s*(sweep-f*9), 34+3*sin(f*PI), s*(sweep-f*10));
        stroke('rgba(48,39,29,' + (.45-.31*f) + ')', scale*(i ? .64 : .28));
      }
      // The rays narrow to hairlines at the tips.
      for (let i = 0; i <= 24; i++) {
        const f = i / 24;
        const tip = 101-21*f + sin(i*8)*1.5;
        begin(59, s*(1.9-f*2));
        curve(73, s*(1-f), 80-6*f, s*(13-f*12), tip, s*(10-f*10));
        stroke('rgba(40,34,26,' + ((index ? .38 : .55)*(1-.68*f)) + ')', scale*(.55-.25*f));
      }
    }

    ctx.save();
    begin(0,0);
    curve(0,-5,10,-8,19,-8);
    curve(29,-8,34,-6.5,40,-5);
    curve(48,-3,56,-2,64,-1.7);
    ctx.lineTo(...point(64,1.7));
    curve(56,2,48,3,40,5);
    curve(34,6.5,29,8,19,8);
    curve(10,8,0,5,0,0);
    fill('#fff9ec');
    stroke('#514235', .34*scale);
    ctx.clip();

    // Broken edges of the vermilion and charcoal washes.
    for (const [u,v,w,h,ink] of patches) {
      begin(u+w,v);
      for (let j = 0; j <= 56; j++) {
        const a = tau*j/56;
        const r = 1 + .11*sin(7*a+u) + .09*cos(19*a+v);
        ctx.lineTo(...point(u + w*r*cos(a), v + h*r*sin(a)));
      }
      fill(ink ? '#292722' : '#db3917');
    }
    for (let i = 0; i < 16; i++) {
      const u = 17 + i*2.85;
      for (let j = -4; j <= 4; j++) {
        const v = (j + (i % 2)*.5)*2.1;
        begin(u,v-1.6);
        curve(u+3,v-1.2,u+3,v+1.2,u,v+1.6);
        fill('rgba(129,99,66,' + (.025 + Math.abs(v)*.035) + ')');
        stroke(i%2 ? '#62584688' : '#967854aa', .16*scale);
      }
    }
    for (const s of [-1,1]) {
      begin(12,7*s);
      curve(16,6*s,17,4*s,17,2*s);
      stroke('#52402cc0', scale*.32);
      ctx.beginPath();
      ctx.arc(...point(8,5.75*s), scale*1.03, 0,tau);
      fill('#191a18');
      stroke('#fff2d6',scale*.28);
    }
    begin(23,0);
    curve(33,-2,43,0,49,0);
    fill('#42271540');
    stroke('#fff8e4a0',scale*.35);
    ctx.restore();
    for (const s of [-1,1]) {
      begin(2,3*s);
      curve(0,6*s,4,8*s,6,10*s);
      stroke('#55442e99',scale*.2);
    }
  }

  function ripple(x, y, radius, opacity) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.ellipse(x,y,radius+8*i,radius*.57+4*i,0,i*2.1+radius*.004,i*2.1+2+radius*.004);
      stroke('rgba(99,76,51,' + opacity + ')', 1.8-i*.44);
    }
  }

  // Isolate the vermilion pigment once. The rest of the paper is transparent.
  const sun = document.createElement('canvas');
  function prepareSun() {
    sun.width = 354;
    sun.height = 300;
    const brush = sun.getContext('2d');
    brush.drawImage(print, -566, -303);
    const pixels = brush.getImageData(0,0,354,300);
    const rgba = pixels.data;
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i+3] = Math.max(0, (rgba[i] - rgba[i+1] - 12) * 2.2);
    }
    brush.putImageData(pixels,0,0);
  }

  function paint(time) {
    ctx.clearRect(0,0,1000,668);
    // Retain the sun and its brushwork from the original SAKU print.
    ctx.drawImage(sun, 0,0,354,156, 372,196,236,104);
    for (let i = 0; i < 144; i += 6) {
      const sway = (2 + i*.035) * sin(2*time + i*.14);
      ctx.drawImage(sun, 0,156+i,354,6, 372+sway,300+i*2/3,236,4.2);
    }
    for (let i = 0; i < 4; i++) {
      const age = (time*.095+i*.25)%1;
      ripple(490,322,123+age*315,.33*sin(PI*age));
    }
    shoal.forEach((fish, i) => swim(fish, i, time));
    for (const drop of drops) {
      const age = (time - drop.time)/2;
      if (age < 1) ripple(drop.x,drop.y,6+age*135,.7*(1-age));
    }
  }

  let visible = false, paused = false, frame = 0, last = 0, time = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (now - last < 1000/32) return;
    if (last) time += Math.min(now - last, 80)/1000;
    last = now;
    paint(time);
  }

  let ready = false;
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    const still = reduced.matches || !print.complete || !print.naturalWidth;
    if (still) {
      button.hidden = canvas.hidden = true;
      print.hidden = false;
      return;
    }
    if (!visible || document.hidden) return;
    if (!ready) {
      try {
        prepareSun();
        ready = true;
      } catch {
        // Keep the print if the browser blocks canvas pixel access.
        return;
      }
    }
    const width = Math.min(1400, Math.round(pond.clientWidth * devicePixelRatio));
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(width * 2/3);
    }
    ctx.setTransform(width/1000,0,0,width/1000,0,0);
    paint(time);
    print.hidden = true;
    canvas.hidden = button.hidden = false;
    if (!paused) frame = requestAnimationFrame(tick);
  }
  canvas.addEventListener('pointerdown', event => {
    if (paused) return;
    const bounds = canvas.getBoundingClientRect();
    const scale = 1000/bounds.width;
    drops.push({x: event.offsetX*scale, y: event.offsetY*scale, time});
    if (drops.length > 4) drops.shift();
  });
  button.addEventListener('click', () => {
    paused = !paused;
    button.setAttribute('aria-label', paused ? 'Play koi animation' : 'Pause koi animation');
    button.classList.toggle('paused',paused);
    sync();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(pond);
  print.addEventListener('load', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  window.addEventListener('resize', sync);
})();
