// The pictograms share a 48-unit grid and are rendered locally to keep the app playable offline.
const pictograms = {
  development: [
    ['fill','M23 35C18 29 12 30 6 33v8c7-3 12-2 17 2 6-4 12-5 19-2v-8c-7-3-13-4-19 2Z'],
    ['fill','M24 25c-9 1-13-5-12-13 8 0 13 4 12 13ZM24 19c1-8 6-13 14-12 0 7-5 13-14 12Z'],
    ['line','M6 33c6-3 12-4 17 2 6-6 12-5 19-2v8c-7-3-13-2-19 2-5-4-10-5-17-2v-8ZM23 35v8m-7-25c2 4 5 7 8 8m8-13c-6 4-9 9-9 15v7']
  ],
  crime: [
    ['fill','M32 29l9 8c2 2 0 6-3 5l-10-9 4-4ZM34 20a13 13 0 1 1-26 0 13 13 0 1 1 26 0Z'],
    ['line','M33 20a13 13 0 1 1-26 0 13 13 0 1 1 26 0Zm-3 10 11 10m-27-21a7 7 0 0 1 12-4m-13 9c1-3 1-5 4-7m0 10c2-3 0-7 4-7 3 0 3 4 3 6m-3-3v4']
  ],
  clinical: [
    ['fill','M8 12h32v22H25l-10 7v-7H8z'],
    ['line','M12 11h24a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H25l-10 7v-7h-3a5 5 0 0 1-5-5V16a5 5 0 0 1 5-5ZM12 23h7l3-6 4 12 3-6h7']
  ],
  skills: [
    ['fill','M9 10h30v27H9z'],
    ['line','M9 11v26h31M14 31l7-7 7 3 9-12m-6 0h6v6'],
    ['dot','M17 30a2 2 0 1 1-4 0 2 2 0 1 1 4 0M23 24a2 2 0 1 1-4 0 2 2 0 1 1 4 0M30 27a2 2 0 1 1-4 0 2 2 0 1 1 4 0']
  ],
  year1: [
    ['fill','M24 14c-4-5-10-7-17-6v26c6-1 13 1 17 6 4-5 11-7 17-6V8c-7-1-13 1-17 6Z'],
    ['line','M24 14c-4-5-10-7-17-6v26c6-1 13 1 17 6 4-5 11-7 17-6V8c-7-1-13 1-17 6Zm0 0v26m-12-24c3 0 5 1 7 2m-7 5c3 0 5 1 7 2m10-7c2-1 4-2 7-2m-7 9c2-1 4-2 7-2']
  ],
  star: [
    ['fill','M24 4l5 14 14 6-14 5-5 14-6-14-14-5 14-6Z'],
    ['line','M24 4l5 14 14 6-14 5-5 14-6-14-14-5 14-6Z']
  ],
  bolt: [
    ['fill','M27 4 9 27h13l-2 17 19-25H26z'],
    ['line','M27 4 9 27h13l-2 17 19-25H26z']
  ],
  match: [
    ['fill','M7 12h15v15H7zM26 22h15v15H26z'],
    ['line','M9 11h12a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3Zm18 9h11a3 3 0 0 1 3 3v11a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3v-9m-13-6h8m12 10h6']
  ],
  timeline: [
    ['fill','M22 6h17v8H22zM22 20h17v8H22zM22 34h17v8H22z'],
    ['line','M13 9v30m9-33h17v8H22zm0 14h17v8H22zm0 14h17v8H22z'],
    ['dot','M16 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 1 1 6 0']
  ],
  cards: [
    ['fill','M17 7h22v25H17zM9 14h22v25H9z'],
    ['line','M18 8h21v23m-8 8H9V14h22Zm-16-17h10m-10 7h7']
  ],
  refresh: [
    ['line','M38 19a15 15 0 0 0-24-7c-3 2-5 6-5 9m30-11v11H28M10 29a15 15 0 0 0 24 7c3-2 5-6 5-9M9 38V27h11']
  ],
  arcade: [
    ['fill','M12 14h24c4 0 6 3 7 7l2 10c1 6-4 8-8 4l-5-5H16l-5 5c-4 4-9 2-8-4l2-10c1-4 3-7 7-7Z'],
    ['line','M12 14h24c4 0 6 3 7 7l2 10c1 6-4 8-8 4l-5-5H16l-5 5c-4 4-9 2-8-4l2-10c1-4 3-7 7-7Zm4 5v9m-4-5h8m14-2h1m3 5h1']
  ],
  map: [
    ['fill','M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5z'],
    ['line','M6 12l12-5 12 5 12-5v29l-12 5-12-5-12 5Zm12-5v29m12-24v29']
  ],
  exam: [
    ['fill','M10 7h22l7 7v28H10z'],
    ['line','M10 7h22l7 7v28H10Zm22 0v8h7M16 21h17m-17 7h17m-17 7h11']
  ],
  chart: [
    ['fill','M10 26h6v12h-6zM21 17h6v21h-6zM32 9h6v29h-6z'],
    ['line','M7 39h35M10 26h6v12h-6Zm11-9h6v21h-6Zm11-8h6v29h-6Z']
  ],
  trophy: [
    ['fill','M13 7h22v11c0 8-4 13-11 13-7 0-11-5-11-13Z'],
    ['line','M13 7h22v11c0 8-4 13-11 13-7 0-11-5-11-13Zm0 5H6v5a8 8 0 0 0 8 8m21-13h7v5a8 8 0 0 1-8 8M24 31v9m-8 0h16']
  ],
  flame: [
    ['fill','M24 6c4 7 8 10 6 19 3-1 5-4 6-8 5 7 7 16 3 21-7 9-24 7-29-2-4-8 1-17 9-23-2 6-1 10 2 12 4-6 3-12 3-19Z'],
    ['line','M24 6c4 7 8 10 6 19 3-1 5-4 6-8 5 7 7 16 3 21-7 9-24 7-29-2-4-8 1-17 9-23-2 6-1 10 2 12 4-6 3-12 3-19Zm0 25c5 3 6 7 1 11-5-2-7-6-1-11Z']
  ],
  medal: [
    ['fill','M15 4h18l-3 14H18zM35 31a11 11 0 1 1-22 0 11 11 0 1 1 22 0Z'],
    ['line','M15 4h18l-3 12m-12 0L15 4M35 31a11 11 0 1 1-22 0 11 11 0 1 1 22 0Zm-11-5 1 3 4 1-3 2v4l-2-2-3 2v-4l-3-2 4-1Z']
  ],
  bookmark: [
    ['fill','M13 6h22v35l-11-8-11 8Z'],
    ['line','M13 6h22v35l-11-8-11 8Z']
  ],
  bulb: [
    ['fill','M35 19c0 6-5 8-6 14H19c-1-6-6-8-6-14a11 11 0 1 1 22 0Z'],
    ['line','M35 19c0 6-5 8-6 14H19c-1-6-6-8-6-14a11 11 0 1 1 22 0Zm-16 19h10m-8 5h6m-3-22v12m-4-15 4 4 4-4M5 18h3m32 0h3']
  ],
  check: [['line','M10 25l9 9 20-21']],
  cross: [['line','M14 14l20 20m0-20L14 34']],
  target: [
    ['fill','M39 25a15 15 0 1 1-30 0 15 15 0 1 1 30 0Z'],
    ['line','M39 25a15 15 0 1 1-30 0 15 15 0 1 1 30 0Zm-9 0a6 6 0 1 1-12 0 6 6 0 1 1 12 0Zm-6 0L39 9m0-5v5h5']
  ],
  shield: [
    ['fill','M24 6l15 5v12c0 9-6 14-15 19-9-5-15-10-15-19V11z'],
    ['line','M24 6l15 5v12c0 9-6 14-15 19-9-5-15-10-15-19V11Zm-7 17 5 5 10-11']
  ],
  person: [
    ['fill','M30 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM11 38v-3a13 13 0 0 1 26 0v3z'],
    ['line','M30 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0ZM11 38v-3a13 13 0 0 1 26 0v3Z']
  ],
  play: [
    ['fill','M16 8l24 16-24 16z'],
    ['line','M16 8l24 16-24 16z']
  ]
};

function pictogram(name,classes='') {
  return '<canvas class="pictogram '+classes+'" data-mark="'+name+
    '" width="144" height="144" aria-hidden="true"></canvas>';
}

function drawPictogram(context,name,ink,fill,width=2.5) {
  context.lineWidth=width;
  context.lineCap='round';
  context.lineJoin='round';
  context.strokeStyle=ink;
  for(const [type,instructions] of pictograms[name]||pictograms.star) {
    const path=new Path2D(instructions);
    if(type==='line') context.stroke(path);
    else {
      context.fillStyle=type==='dot'?ink:fill;
      context.fill(path);
    }
  }
}

function campusMind(context) {
  function shape(path,colour,border,width=1) {
    const outline=new Path2D(path);
    if(colour) {context.fillStyle=colour;context.fill(outline);}
    if(border) {context.strokeStyle=border;context.lineWidth=width;context.stroke(outline);}
  }
  function glow(x,y,r,colour) {
    const gradient=context.createRadialGradient(x,y,2,x,y,r);
    gradient.addColorStop(0,colour);
    gradient.addColorStop(1,'#ffffff00');
    context.fillStyle=gradient;
    context.fillRect(x-r,y-r,r*2,r*2);
  }
  function orbit(x,y,rx,ry,tilt,colour) {
    context.beginPath();
    context.ellipse(x,y,rx,ry,tilt,0,Math.PI*2);
    context.strokeStyle=colour;
    context.lineWidth=1;
    context.stroke();
  }
  function tokenArt(mark,x,y,angle,tint,ink,size) {
    context.save();
    context.translate(x,y);
    context.rotate(angle);
    context.scale(size/48,size/48);
    context.shadowColor='#090b2c66';
    context.shadowOffsetY=5;
    context.shadowBlur=9;
    shape('M11 1h26q10 0 10 10v26q0 10-10 10H11Q1 47 1 37V11Q1 1 11 1Z',tint,'#ffffff91',1.2);
    context.shadowColor='transparent';
    context.translate(8,8);
    context.scale(2/3,2/3);
    drawPictogram(context,mark,ink,'#ffffff65',3.2);
    context.restore();
  }

  context.lineJoin='round';
  context.lineCap='round';
  glow(274,171,205,'#a897ff9b');
  orbit(270,193,202,112,-.21,'#c5c0ff65');
  orbit(273,173,127,130,.31,'#c5c0ff49');
  context.setLineDash([3,6]);
  orbit(268,187,226,142,.12,'#c5c0ff66');
  context.setLineDash([]);

  const base=context.createLinearGradient(145,265,386,281);
  base.addColorStop(0,'#7665d3');base.addColorStop(.55,'#b397ff');base.addColorStop(1,'#6b61d2');
  shape('M129 278 266 233l139 45-138 62z','#231f62','#9081de',1.5);
  shape('M129 262 266 219l139 43-138 53z',base,'#d1c3ff',1.5);
  shape('M129 262v16l138 62v-25Z','#5443a5','#9582e5',1.3);
  shape('M267 315v25l138-62v-16Z','#332c80','#8071cf',1.3);
  orbit(266,265,93,23,0,'#eeeaffad');
  orbit(266,265,67,16,0,'#eeeaff85');

  const left=context.createLinearGradient(170,95,275,239);
  left.addColorStop(0,'#f4dcff');left.addColorStop(.58,'#c7afff');left.addColorStop(1,'#8566e6');
  const right=context.createLinearGradient(255,90,376,229);
  right.addColorStop(0,'#efe7ff');right.addColorStop(.52,'#ae96fa');right.addColorStop(1,'#674cca');
  const leftBrain='M264 114c-8-26-37-29-53-11-22-5-42 9-44 28-18 7-25 25-17 42-7 18 3 40 23 45 10 21 35 23 55 12 20 3 36-9 36-28Z';
  const rightBrain='M272 108c11-20 40-24 55-7 24-1 42 13 44 33 17 10 21 27 14 43 4 20-7 36-24 40-12 19-37 21-54 12-25 3-35-10-35-31Z';
  context.shadowColor='#21196b7c';context.shadowOffsetY=9;context.shadowBlur=20;
  shape(leftBrain,left,'#f0ddff',2);
  shape(rightBrain,right,'#eee4ff',2);
  context.shadowColor='transparent';
  shape('M211 103c-9 9-11 18-4 26 9 10 25 10 28 25 3 12-2 21-11 27m-56-50c13-4 19 3 23 11 2 7 8 10 17 11m-58 20c17-12 29-4 32 8 4 13 12 18 23 17m-31 20c6-12 14-15 24-14m30 26c-2-12 5-23 17-25',
    null,'#7551be',3.2);
  shape('M327 101c8 11 6 24-3 31-14 11-30 8-32 28-2 14 7 20 17 22m61-48c-15-3-22 3-25 11-4 10-9 15-21 15m60 17c-14-7-26-3-34 9-8 11-15 13-25 11m35 20c-4-14-14-16-26-14m-27 26c4-14-5-23-16-25',
    null,'#684bb1',3.2);
  shape('M174 123c8-9 16-13 27-13m17 1c11-8 22-8 33-1m26 1c13-11 24-10 34-5m35 12c8 4 13 11 16 19',
    null,'#ffffffa6',3);
  tokenArt('development',59,83,-.14,'#bdfee1','#1d6955',63);
  tokenArt('crime',402,82,.16,'#ffd49e','#823e28',62);
  tokenArt('clinical',62,221,-.15,'#ffc4dd','#87365d',54);
  tokenArt('skills',415,221,.16,'#cbd9ff','#373b94',58);
  for(const [x,y,size] of [[80,177,6],[142,78,8],[376,62,5],[434,161,7],[385,240,4],[296,48,5],[115,301,4]]) {
    shape('M'+x+' '+(y-size)+'q1 '+size+' '+size+' '+size+
      'Q'+x+' '+(y+2)+' '+x+' '+(y+size)+'q-1 '+(-size)+' '+(-size)+' '+(-size)+
      'Q'+x+' '+(y-2)+' '+x+' '+(y-size)+'Z','#f9daaa');
  }
}

function paintVisuals() {
  if(typeof Path2D!=='function'||typeof getComputedStyle!=='function') return;
  for(const canvas of document.querySelectorAll('canvas[data-mark],canvas[data-scene]')) {
    if(canvas.dataset.painted) continue;
    const context=canvas.getContext('2d');
    if(!context) continue;
    canvas.dataset.painted='1';
    if(canvas.dataset.scene) {
      context.scale(canvas.width/520,canvas.height/360);
      campusMind(context);
    } else {
      const style=getComputedStyle(canvas);
      context.scale(3,3);
      drawPictogram(context,canvas.dataset.mark,style.getPropertyValue('--mark-ink').trim()||'#261f60',
        style.getPropertyValue('--mark-fill').trim()||'#ffffff55');
    }
  }
}
