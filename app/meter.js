'use strict';

// Simulate overlapping groups of voices, with short syllables and longer
// pauses. Sampling by time keeps the operator and projector in sync.
const QuietMeter = (() => {
  const models = ['classic', 'serene', 'ja'];
  function noise(t, seed) {
    const hash = i => {
      let n = Math.imul(i + seed * 1103, 0x45d9f3b);
      n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
      return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const i = Math.floor(t), f = t - i;
    return hash(i) + (hash(i + 1) - hash(i)) * f * f * (3 - 2 * f);
  }

  function voices(t) {
    let sum = 0;
    for (let i = 0; i < 4; i++) {
      const phrase = noise(t * (.68 + i * .17), 13 + i);
      const syllable = noise(t * (6.4 + i * 1.2), 27 + i);
      sum += Math.max(0, phrase - .19) * (.18 + .82 * syllable);
    }
    return .10 + .9 * Math.tanh(sum * (1.1 + .55 * noise(t * 24, 41)));
  }

  // The requested level is discrete. Two cascaded time-based filters keep
  // both the visible level and its velocity continuous when retargeted.
  function smoothLevel(value) {
    let first = value;
    return {
      get value() { return value; },
      advance(target, seconds) {
        const dt = seconds / .32;
        const decay = Math.exp(-dt);
        value = target + (value - target + dt * (first - target)) * decay;
        first = target + (first - target) * decay;
        return value;
      }
    };
  }

  function create(meter) {
    const count = 40;
    const bars = Array.from({length:count}, () => meter.appendChild(document.createElement('i')));
    const canvas = meter.appendChild(document.createElement('canvas'));
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let model = 'classic', target = 8, moving = false, frame = null, last = 0;
    let level = smoothLevel(target);

    function drawLines(t, strength, ja) {
      const w = canvas.width, h = canvas.height;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      if (ja) {
        // Continuous heights instead of a ten-step LED grid.
        const dx = w / 29;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.min(dx * .54, h * .13);
        ctx.strokeStyle = '#94d7eb';
        for (let i=0;i<29;i++) {
          const x = i/28;
          const envelope = .28 + .72 * Math.sin(Math.PI*x);
          const band = .62 + .38 * Math.cos(17*x + t*2.7 + noise(t,47));
          const energy = .14 + .63*voices(t-x*.84)*band + .22*noise(t*3.6,i+3);
          const half = h * .46 * energy * strength * envelope;
          ctx.globalAlpha = .55 + .45*envelope;
          ctx.beginPath();
          ctx.moveTo((i+.5)*dx, h/2-half);
          ctx.lineTo((i+.5)*dx, h/2+half);
          ctx.stroke();
        }
      } else {
        const gradient = ctx.createLinearGradient(0,0,w,0);
        gradient.addColorStop(0,'#81dacc');
        gradient.addColorStop(.5,'#fff2be');
        gradient.addColorStop(1,'#97e7da');
        ctx.strokeStyle = gradient;
        for (let k=0;k<3;k++) {
          ctx.globalAlpha = [1,.62,.34][k];
          ctx.lineWidth = Math.max(1,h*(k === 0 ? .043 : .029));
          ctx.beginPath();
          for (let i=0;i<=150;i++) {
            const x = i/150;
            const amplitude = strength * (.32 + voices(t-x*.5)*.68) * Math.sin(Math.PI*x);
            const angle = 15*x - 3*t + 1.2*k + noise(t*1.1,8)*2;
            const y = .5 + amplitude * (.38*Math.sin(angle) + .18*Math.sin(23*x+2*t-k));
            ctx.lineTo(x*w,y*h);
          }
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    }

    function paint(t) {
      const strength = Math.pow(level.value/10,1.26);
      if (model !== 'classic') return drawLines(t, strength, model === 'ja');
      for (let i=0;i<count;i++) {
        // Keep the time sample anchored to the bar, not the moving edge.
        const sample = t - (count-i)*.045;
        const accent = .38 + .76 * noise(sample*10,49);
        const energy = Math.min(1, Math.pow(voices(sample),1.35) * accent * 1.42);
        const x = Math.min(1,Math.max(0, .5+(level.value*4-i-.5)/4));
        const weight = x*x*(3-2*x);
        bars[i].style.height = (11 + 89 * strength * energy * weight) + '%';
        bars[i].style.opacity = .20 + .80 * weight;
      }
    }

    function tick(now) {
      if (now-last >= 15) {
        level.advance(target, Math.min(.08,(now-last)/1000));
        last = now;
        paint((performance.timeOrigin+now)/1000);
      }
      frame=requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(frame);
      frame = null;
      moving = false;
    }

    function refresh() {
      if (!moving || reduced.matches) {
        cancelAnimationFrame(frame);
        frame = null;
        level = smoothLevel(target);
        paint(7);
      } else if (frame === null) {
        level = smoothLevel(target);
        last = performance.now();
        paint((performance.timeOrigin+last)/1000);
        frame=requestAnimationFrame(tick);
      }
    }
    reduced.addEventListener('change', refresh);
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio,2);
      canvas.width = Math.round(meter.clientWidth*scale);
      canvas.height = Math.round(meter.clientHeight*scale);
      refresh();
      if (moving && !reduced.matches) paint((performance.timeOrigin+performance.now())/1000);
    }).observe(meter);

    function draw(next, active, design) {
      target = next;
      moving = active;
      model = models.includes(design) ? design : 'classic';
      meter.dataset.model = model;
      meter.setAttribute('aria-valuenow', target);
      refresh();
    }
    return {draw,stop};
  }

  return { models, create, voices, smoothLevel };
})();
if (typeof module !== 'undefined') module.exports = QuietMeter;
