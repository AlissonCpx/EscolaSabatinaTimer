'use strict';

// A static, seeded landscape. CSS animates the light separately so the
// drawing needs no work per frame, even on a high-resolution projector.
(() => {
  const canvas = document.getElementById('landscape');
  const ctx = canvas.getContext('2d');
  const width = 1920, height = 1080;
  let seed;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function pine(x, y, h) {
    const w = h * (.11 + random() * .11);
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    for (const dir of [-1,1]) {
      for (let i = 1; i <= 14; i++) {
        const fraction = i / 14;
        const branch = w * (.16 + fraction * .84) * (.57 + random() * .5);
        const base = y - h * (1 - .87 * fraction);
        ctx.lineTo(x + branch * dir, base);
        ctx.lineTo(x + branch * dir * .42, base - h * .028);
      }
      ctx.lineTo(x + dir * w * .08, y);
      ctx.lineTo(x, y);
      ctx.lineTo(x, y - h);
    }
    ctx.fill();
  }
  function ridge(points, texture, color, trees = 0) {
    const profile = [];
    function divide(a,b,scale) {
      if (b[0] - a[0] <= 2) { profile.push(a); return; }
      const mid = [(a[0]+b[0])/2,(a[1]+b[1])/2 + (random()-.5)*scale];
      divide(a,mid,scale*.62);
      divide(mid,b,scale*.62);
    }
    for (let i=1;i<points.length;i++) divide(points[i-1],points[i],texture);
    profile.push(points.at(-1));
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0,height);
    for (const [x,y] of profile) ctx.lineTo(x,y);
    ctx.lineTo(width,height);
    ctx.fill();
    if (trees) {
      for (const [x,y] of profile) {
        if (random() < .66) pine(x,y+3,4+trees * random() ** 2 * (.25 + .85*Math.abs(x-960)/960));
      }
    }
  }
  function render() {
    if (!canvas.clientWidth || !document.body.classList.contains('scenic')) return;
    seed = 317;
    const ratio = Math.min(1.8, devicePixelRatio);
    canvas.width = Math.round(Math.min(3200,canvas.clientWidth*ratio));
    canvas.height = Math.round(Math.min(1920,canvas.clientHeight*ratio));
    ctx.scale(canvas.width / width, canvas.height / height);
    const pale = document.body.classList.contains('light');
    const base = document.body.style.backgroundColor;
    function tint(color, strength) {
      ctx.fillStyle = base;
      const [r,g,b] = ctx.fillStyle.slice(1).match(/../g).map(v=>parseInt(v,16));
      return 'rgb(' + color.map((channel,i)=>Math.round(channel*strength+[r,g,b][i]*(1-strength))).join(',') + ')';
    }
    const sky=ctx.createLinearGradient(0,0,0,900);
    sky.addColorStop(0, tint([22,32,68],pale ? .06:.48));
    sky.addColorStop(.43,tint([65,83,142],pale ? .13:.63));
    sky.addColorStop(.73,tint([163,139,177],pale ? .18:.75));
    sky.addColorStop(1,tint([255,190,132],pale ? .26:.85));
    ctx.fillStyle=sky;
    ctx.fillRect(0,0,width,height);
    const aurora=ctx.createRadialGradient(280,700,0,280,700,850);
    aurora.addColorStop(0,'#ffe3ae');
    aurora.addColorStop(.14,'#ffba8ec9');
    aurora.addColorStop(.46,'#d181903d');
    aurora.addColorStop(1,'#8f639000');
    ctx.fillStyle=aurora;
    ctx.fillRect(0,0,width,height);
    if (!pale) {
      for (let i=0;i<170;i++) {
        const x=random()*width, y=random()*520;
        ctx.fillStyle='rgba(255,245,225,'+((1-y/550)*(.18+random()*.6))+')';
        ctx.beginPath();
        ctx.arc(x,y,.45+random()*1.35,0,Math.PI*2);
        ctx.fill();
      }
    }
    const layers = pale
      ? ['#c4b6a944','#a7979140','#79838f42','#62778b42','#58667755','#47556a55']
      : [[168,130,152],[125,111,147],[83,84,127],[49,59,97],[28,39,69],[10,19,41]].map((c,i)=>tint(c,.89-i*.057));
    ridge([[0,600],[100,647],[165,625],[300,718],[445,657],[533,692],[764,606],[980,766],[1200,650],[1465,626],[1580,571],[1670,607],[1795,508],[1920,580]],47,layers[0]);
    ridge([[0,708],[110,683],[265,772],[410,725],[534,673],[684,751],[880,701],[1070,788],[1470,665],[1590,692],[1830,595],[1920,632]],52,layers[1]);
    ridge([[0,685],[145,747],[255,762],[438,828],[682,758],[970,900],[1200,830],[1340,733],[1550,697],[1725,708],[1920,606]],43,layers[2]);
    ridge([[0,744],[172,827],[300,839],[550,938],[845,898],[1100,910],[1270,829],[1440,828],[1670,720],[1830,766],[1920,715]],36,layers[3],13);
    ridge([[0,793],[180,886],[366,928],[544,985],[790,998],[1080,1029],[1350,915],[1460,909],[1780,815],[1920,770]],31,layers[4],35);
    ridge([[0,897],[165,942],[300,1020],[593,1068],[1070,1100],[1420,1006],[1730,971],[1920,861]],25,layers[5],88);
    const haze=ctx.createRadialGradient(276,710,0,276,710,480);
    haze.addColorStop(0,'#ffd09dae');
    haze.addColorStop(.47,'#ffa98435');
    haze.addColorStop(1,'#ff997500');
    ctx.fillStyle=haze;
    ctx.fillRect(0,0,width,height);

  }
  let frame;
  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(render);
  }
  new ResizeObserver(schedule).observe(canvas);
  window.addEventListener('landscapechange',schedule);
})();
