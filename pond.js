// The poster is frame zero. Keep it for reduced motion and while the canvas loads.
(() => {
  const pond = document.querySelector('.pond');
  const poster = pond.querySelector('img');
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

  // The ink contours are constant in fish coordinates. Bend them with the
  // spine each frame without recalculating the brush texture.
  const contours = shoal.map(([,,,patches]) => patches.map(([u,v,w,h,ink]) => {
    const points = [];
    for (let j = 0; j < 56; j++) {
      const a = tau*j/56;
      const r = 1 + .11*sin(7*a+u) + .09*cos(19*a+v);
      points.push(u + w*r*cos(a), v + h*r*sin(a));
    }
    return {points, color: ink ? '#292722' : '#db3917'};
  }));

  // Reuse the spine and its normals for the thousands of points on each fish.
  const x = new Float64Array(110), y = new Float64Array(110);
  const nx = new Float64Array(110), ny = new Float64Array(110);

  function px(u,v) {
    const i = Math.floor(u);
    return x[i] + (u-i)*(x[i+1]-x[i]) + v*nx[i];
  }
  function py(u,v) {
    const i = Math.floor(u);
    return y[i] + (u-i)*(y[i+1]-y[i]) + v*ny[i];
  }
  function move(u,v) { ctx.moveTo(px(u,v), py(u,v)); }
  function begin(u,v) { ctx.beginPath(); move(u,v); }
  function curve(a,b,c,d,e,f) {
    ctx.bezierCurveTo(px(a,b),py(a,b),px(c,d),py(c,d),px(e,f),py(e,f));
  }

  function stroke(color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }

  function fill(color) {
    ctx.fillStyle = color;
    ctx.fill();
  }

  function swim([start, length, lane], index, time) {
    const beat = time * (3.4 + index * .24) + start;
    const distance = start + 60 * time + 15 * sin(.54 * time + index) + 2 * sin(beat);
    const scale = length / 100;
    // A lateral wave travels from the shoulders into the forked tail.
    // The head stays almost rigid while the tail sweeps a much wider arc.
    for (let u = 0; u <= 108; u++) {
      const d = (distance - u * scale + perimeter) % perimeter;
      const k = Math.floor(d);
      const next = path[k+1] ?? tau;
      const a = path[k] + (next - path[k]) * (d-k) / Math.min(1, perimeter-k);
      const bend = sin(beat - u * .081) * (.8 + u * u * .00076) * scale;
      const r = lane + 21 * sin(time * .57 + index + a * 2) + bend;
      x[u] = 490 + (345 + r) * cos(a);
      y[u] = 322 - (216 + r) * sin(a);
      // Ease tight turns inward so the longest fins stay inside the pond.
      const edge = Math.min(y[u], 2000/3 - y[u]);
      if (length > 400 && edge < 130) {
        const inset = 130 - edge - 36 * Math.tanh((130 - edge) / 36);
        y[u] += y[u] < 130 ? inset : -inset;
      }
      if (u) {
        const dx = x[u]-x[u-1], dy = y[u]-y[u-1];
        const normal = scale / (hypot(dx,dy) || 1);
        nx[u-1] = -dy*normal;
        ny[u-1] = dx*normal;
      }
    }

    // Group translucent rays by tone instead of painting each ray separately.
    for (const s of [-1, 1]) {
      const sweep = 18 + 2.5 * sin(beat - 2 + s * .55);
      for (let band = 0; band < 3; band++) {
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const f = (band*4 + i)/11;
          move(18+5*f, 5*s);
          curve(24, s*(13-f*5), 28+5*f, s*(sweep-f*9), 34+3*sin(f*PI), s*(sweep-f*10));
        }
        stroke(['#30271d78','#30271d52','#30271d32'][band], scale*.79);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const f = (band*6 + i)/17;
          const tip = 101-21*f + sin(f*192)*1.5;
          move(59, s*(1.9-f*2));
          curve(73, s*(1-f), 80-6*f, s*(13-f*12), tip, s*(10-f*10));
        }
        const ink = index ? ['#28221a72','#28221a47','#28221a28'] : ['#28221a99','#28221a6a','#28221a39'];
        stroke(ink[band], scale*(.72-band*.12));
      }
    }

    ctx.save();
    begin(0,0);
    curve(0,-5,10,-8,19,-8);
    curve(29,-8,34,-6.5,40,-5);
    curve(48,-3,56,-2,64,-1.7);
    ctx.lineTo(px(64,1.7),py(64,1.7));
    curve(56,2,48,3,40,5);
    curve(34,6.5,29,8,19,8);
    curve(10,8,0,5,0,0);
    fill('#fff9ec');
    stroke('#514235', .34*scale);
    ctx.clip();

    // Broken edges of the vermilion and charcoal washes.
    for (const {points, color} of contours[index]) {
      ctx.beginPath();
      for (let j = 0; j < points.length; j += 2) {
        const u = points[j], v = points[j+1];
        ctx.lineTo(px(u,v),py(u,v));
      }
      fill(color);
    }

    // Scales outside the narrowing body would be clipped anyway.
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const u = 17 + i*2.85;
      const rows = i < 6 ? 3 : i < 10 ? 2 : 1;
      for (let j = -rows; j <= rows; j++) {
        const v = (j + (i % 2)*.5)*2.1;
        move(u,v-1.6);
        curve(u+3,v-1.2,u+3,v+1.2,u,v+1.6);
      }
    }
    fill('#8163421c');
    stroke('#82684c88', .16*scale);
    for (const s of [-1,1]) {
      begin(12,7*s);
      curve(16,6*s,17,4*s,17,2*s);
      stroke('#52402cc0', scale*.32);
      ctx.beginPath();
      ctx.arc(px(8,5.75*s), py(8,5.75*s), scale*1.03, 0,tau);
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

  // Sample just the sun in the 1500 x 1000 poster. No second image,
  // full-resolution pixel readback, or flash of the old illustration.
  function paint(time) {
    // Browser context restoration can reset the transform between frames.
    // Fit the 1000 × 666⅔ drawing to the actual bitmap on every paint.
    ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height * 3 / 2000, 0, 0);
    ctx.clearRect(0,0,1000,668);
    ctx.drawImage(poster, 558,321,354,129, 372,214,236,86);
    for (let i = 0; i < 144; i += 6) {
      const sway = (2 + i*.035) * (sin(2*time + i*.14) - sin(i*.14));
      ctx.drawImage(poster, 558,450+i,354,6, 372+sway,300+i*2/3,236,4.1);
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

  let visible = false, paused = false, frame = 0, last = null, time = 0;
  let next = 0;
  function tick(now) {
    frame = requestAnimationFrame(tick);
    // Follow the display clock, rendering at most 60 frames per second.
    if (now < next - 1) return;
    if (last !== null) time += Math.min(now - last, 80)/1000;
    last = now;
    next = (now - next > 1000/60 ? now : next) + 1000/60;
    paint(time);
  }

  function sync() {
    cancelAnimationFrame(frame);
    last = null;
    next = 0;
    if (reduced.matches || !poster.complete || !poster.naturalWidth) {
      button.hidden = canvas.hidden = true;
      poster.hidden = false;
      return;
    }
    if (!visible || document.hidden) return;
    const width = Math.min(1400, Math.round(pond.clientWidth * Math.min(devicePixelRatio, 2)));
    if (canvas.width !== width) {
      canvas.width = width;
      canvas.height = Math.round(width * 2/3);
    }
    paint(time);
    poster.hidden = true;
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
  canvas.addEventListener('contextrestored', sync);
  poster.addEventListener('load', sync);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', sync);
  // Mobile address-bar changes resize the viewport but not the pond.
  if (window.ResizeObserver) new ResizeObserver(sync).observe(pond);
  else window.addEventListener('resize', sync);
})();
