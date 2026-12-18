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

  function create(meter) {
    const count = 40;
    const bars = Array.from({length:count}, () => meter.appendChild(document.createElement('i')));
    const canvas = meter.appendChild(document.createElement('canvas'));
    const ctx = canvas.getContext('2d');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let model = 'classic', level = 8, moving = false, frame, last = 0;

    function drawLines(t, strength, ja) {
      const w = canvas.width, h = canvas.height;
      if (!w || !h) return;
      ctx.clearRect(0, 0, w, h);
      const gradient = ctx.createLinearGradient(0,0,w,0);
      const colors = ja ? ['#70ecff','#a69bff','#ff96cc','#ffcf83'] : ['#81dacc','#fff2be','#97e7da'];
      colors.forEach((c,i) => gradient.addColorStop(i/(colors.length-1),c));
      ctx.fillStyle = ctx.strokeStyle = gradient;
      if (ja) {
        // A segmented equalizer with migrating, overlapping frequency peaks.
        const dx = w / 30, dy = h / 10;
        for (let i=0;i<30;i++) {
          const x = i / 29;
          const peak = .54 + .46 * Math.cos(15*x + t*2.8 + 2*noise(t*1.5,47));
          const energy = voices(t - x*.7) * (.48 + peak*.64) + noise(t*8,i+3)*.26;
          const height = Math.min(10,Math.ceil(1 + 9*energy*strength));
          for (let j=0;j<10;j++) {
            ctx.globalAlpha = j < height ? 1 : .09;
            ctx.beginPath();
            ctx.roundRect((i+.1)*dx, h-(j+.88)*dy, dx*.77, dy*.70, dy*.21);
            ctx.fill();
          }
        }
      } else {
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
      const strength = Math.pow(level/10,1.26);
      if (model !== 'classic') return drawLines(t, strength, model === 'ja');
      for (let i=0;i<level*4;i++) {
        const age = (level*4-i)*.045;
        const sample = t - age;
        const accent = .32 + .82 * noise(sample*14,49);
        const energy = Math.min(1, Math.pow(voices(sample),1.35) * accent * 1.42);
        bars[i].style.height = (10 + 90 * strength * energy) + '%';
      }
    }

    function tick(now) {
      if (now-last >= 32) {
        last = now;
        paint(Date.now()/1000);
      }
      frame=requestAnimationFrame(tick);
    }

    function stop() {
      cancelAnimationFrame(frame);
      moving = false;
    }

    function refresh() {
      cancelAnimationFrame(frame);
      const animate = moving && !reduced.matches;
      paint(animate ? Date.now()/1000 : 7);
      if (animate) frame=requestAnimationFrame(tick);
    }
    reduced.addEventListener('change', refresh);
    new ResizeObserver(() => {
      const scale = Math.min(devicePixelRatio,2);
      canvas.width = Math.round(meter.clientWidth*scale);
      canvas.height = Math.round(meter.clientHeight*scale);
      refresh();
    }).observe(meter);

    function draw(next, active, design) {
      level = next;
      moving = active;
      model = models.includes(design) ? design : 'classic';
      meter.dataset.model = model;
      meter.setAttribute('aria-valuenow', level);
      bars.forEach((bar,i) => {
        bar.classList.toggle('lit',i<level*4);
        if (i>=level*4) bar.style.height = '';
      });
      refresh();
    }
    return {draw,stop};
  }

  return { models, create, voices };
})();
if (typeof module !== 'undefined') module.exports = QuietMeter;
