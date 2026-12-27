const canvas = document.querySelector('#garden');
const ctx = canvas.getContext('2d', { alpha: false });
const replay = document.querySelector('#replay');
const telegram = window.Telegram?.WebApp;
telegram?.ready?.();
telegram?.expand?.();

// All artwork is laid out on a 390 × 844 portrait board, then uniformly fitted.
const DESIGN = { width: 390, height: 844 };
let view = { width: 0, height: 0, scale: 1, left: 0, top: 0, dpr: 1 };
const DURATION = 34;
const requestedPreview = Number(new URLSearchParams(location.search).get('preview'));
let startedAt = performance.now() - (Number.isFinite(requestedPreview) ? Math.max(0,Math.min(DURATION,requestedPreview)) * 1000 : 0);
let finished = false;
const palette = {
  bg: '#080b10', stem: '#718b73', leaf: '#88a486', leafHi: '#b3c49a',
  rose: ['#a94e5d', '#c56b76', '#d48a8e', '#efb3a8'],
  gold: ['#a9823e', '#c6a050', '#e0bd70', '#f0d99a'],
  heart: ['#a63f55', '#c34f65', '#df7581', '#f1a0a1'],
};

// Composition anchors are normalized to the design board (x / 390, y / 844).
const N = (x, y) => ({ x, y });
const stems = [
  { a: N(.50,.99), b: N(.50,.27), start: 0.7, bend: 0 },
  { a: N(.46,.99), b: N(.14,.50), start: 1.1, bend: -19 },
  { a: N(.54,.99), b: N(.86,.50), start: 1.3, bend: 19 },
  { a: N(.42,.99), b: N(.12,.67), start: 1.8, bend: -15 },
  { a: N(.58,.99), b: N(.88,.67), start: 2.0, bend: 15 },
];
const roses = [
  { p:N(.50,.27), r:36, start:6.4, phase:0.4 },
  { p:N(.14,.50), r:30, start:6.8, phase:1.7 }, { p:N(.86,.50), r:30, start:7.0, phase:2.4 },
  { p:N(.12,.67), r:27, start:7.3, phase:3.1 }, { p:N(.88,.67), r:27, start:7.5, phase:4.2 },
];
const leaves = [
  { p:N(.435,.82), rx:48, ry:19, a:-.55, start:3.2 }, { p:N(.565,.82), rx:48, ry:19, a:.55, start:3.5 },
  { p:N(.385,.91), rx:57, ry:23, a:-.30, start:4.1 }, { p:N(.615,.91), rx:57, ry:23, a:.30, start:4.4 },
  { p:N(.30,.86), rx:38, ry:16, a:-.72, start:4.8 }, { p:N(.70,.86), rx:38, ry:16, a:.72, start:5.0 },
  { p:N(.24,.94), rx:34, ry:15, a:-.44, start:5.1 }, { p:N(.76,.94), rx:34, ry:15, a:.44, start:5.3 },
  { p:N(.33,.72), rx:36, ry:15, a:-.9, start:6.5 }, { p:N(.67,.72), rx:36, ry:15, a:.9, start:6.8 },
  { p:N(.29,.54), rx:31, ry:13, a:-1.05, start:8.1 }, { p:N(.71,.54), rx:31, ry:13, a:1.05, start:8.4 },
];

const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
const ease = v => { v = clamp(v); return v*v*(3-2*v); };
const hash = n => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function resize() {
  const rect = canvas.getBoundingClientRect();
  view.width = rect.width; view.height = rect.height;
  view.dpr = Math.min(devicePixelRatio || 1, 2);
  view.scale = Math.min(view.width / DESIGN.width, view.height / DESIGN.height);
  view.left = (view.width - DESIGN.width * view.scale) / 2;
  view.top = (view.height - DESIGN.height * view.scale) / 2;
  canvas.width = Math.round(view.width * view.dpr);
  canvas.height = Math.round(view.height * view.dpr);
}
function designPoint(p) { return { x:p.x*390, y:p.y*844 }; }
function text(g, x, y, size, color, alpha=1) {
  ctx.globalAlpha = alpha; ctx.fillStyle = color;
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Consolas, monospace`;
  ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(g,x,y);
}
function stemLine(s, t, now) {
  const q = ease((t-s.start)/5.2); if (!q) return;
  const a=designPoint(s.a), b=designPoint(s.b), end=q;
  ctx.beginPath();
  for(let i=0;i<=28*end;i++) {
    const u=Math.min(end,i/28), x=a.x+(b.x-a.x)*u+s.bend*Math.sin(u*Math.PI)*.55;
    const y=a.y+(b.y-a.y)*u;
    if(i===0) ctx.moveTo(x,y); else ctx.lineTo(x,y);
  }
  ctx.strokeStyle=palette.stem; ctx.globalAlpha=.68; ctx.lineWidth=1.1; ctx.stroke();
  // Paired leaf buds sit on the predefined branch curve and fill in as the stem grows.
  for(const u of [.30,.49,.68,.84]) {
    if(q<u+.04) continue;
    const x=a.x+(b.x-a.x)*u+s.bend*Math.sin(u*Math.PI)*.55;
    const y=a.y+(b.y-a.y)*u;
    const side=(u*10|0)%2 ? -1:1;
    drawLeafAt(x,y,13,7,side*(.55+u*.45),ease((t-s.start-1.5-u*1.6)/2.1),now,u*23+s.bend);
  }
}
function drawLeafAt(x,y,rx,ry,angle,progress,now,seed) {
  if(progress<=0) return;
  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  const step=5.4, rows=Math.ceil(ry/step), cols=Math.ceil(rx/step);
  for(let j=-rows;j<=rows;j++) for(let i=-cols;i<=cols;i++) {
    const xx=i/cols, yy=j/rows;
    // Pointed oval with a gentle central crease, all inside the leaf silhouette.
    if(Math.abs(xx) > (1-Math.abs(yy))*.95 || yy*yy+xx*xx*.46>.98) continue;
    const id=seed+i*7.1+j*13.3;
    if(hash(id)>progress) continue;
    const shimmer=hash(id+Math.floor(now/570));
    const glyph=Math.abs(yy)<.19 ? (i%2?'·':'─') : (shimmer>.5?':':'+');
    text(glyph,i*step,j*step,7,shimmer>.93?palette.leafHi:palette.leaf,.65+shimmer*.25);
  }
  ctx.restore();
}
function drawLeaf(l,t,now) {
  const p=designPoint(l.p); drawLeafAt(p.x,p.y,l.rx,l.ry,l.a,ease((t-l.start)/2.3),now,l.start*31);
}
function drawRose(f,t,now) {
  const reveal=ease((t-f.start)/5.0); if(!reveal) return;
  const p=designPoint(f.p), opening=ease((t-f.start)/3.4), grow=.12+.88*opening;
  // Separate petal rings create a readable bloom silhouette instead of one dense disk.
  const rings=[{count:9,dist:.48,len:.50,wide:.27,tone:0},{count:7,dist:.28,len:.42,wide:.24,tone:1},{count:5,dist:.12,len:.32,wide:.20,tone:2}];
  for(let ring=0;ring<rings.length;ring++) {
    const layer=rings[ring];
    for(let petal=0;petal<layer.count;petal++) {
      const angle=petal*Math.PI*2/layer.count+f.phase+ring*.31;
      const petalOpen=.58+.42*opening;
      const ox=Math.cos(angle)*f.r*layer.dist*petalOpen, oy=Math.sin(angle)*f.r*layer.dist*petalOpen;
      const ca=Math.cos(angle),sa=Math.sin(angle);
      for(let v=-4;v<=4;v++) for(let u=-5;u<=5;u++) {
        const nx=u/5, ny=v/4;
        if(nx*nx+ny*ny>1)continue;
        const id=ring*1000+petal*83+u*11.7+v*19.3+f.phase*97;
        const show=ease(reveal*1.2-hash(id)*.32);if(!show)continue;
        const lx=nx*f.r*layer.len*petalOpen,ly=ny*f.r*layer.wide*petalOpen;
        const x=p.x+(ox+lx*ca-ly*sa)*grow,y=p.y+(oy+lx*sa+ly*ca)*grow;
        const edge=Math.abs(nx)>.72||Math.abs(ny)>.78;
        const g=edge?(hash(id)>.5?':':'*'):(hash(id)>.5?'+':'#');
        const c=palette.rose[clamp(layer.tone+(edge?0:1),0,3)|0];
        text(g,x,y,7,c,show*(.72+hash(id+4)*.2));
      }
    }
  }
  const center=ease((t-f.start-1.8)/1.8);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)
    text(i===0&&j===0?'@':'.',p.x+i*4*grow,p.y+j*4*grow,7,palette.gold[3],center*.95);
}
function drawAzalea(f,t,now) {
  const reveal=ease((t-f.start)/4.0); if(!reveal)return;
  const p=designPoint(f.p), step=5.0;
  // Five overlapping rounded petals form one compact, recognizable flower.
  for(let petal=0;petal<5;petal++) {
    const a=-Math.PI/2+petal*Math.PI*2/5, ox=Math.cos(a)*f.r*.43, oy=Math.sin(a)*f.r*.43;
    for(let j=-3;j<=3;j++) for(let i=-4;i<=4;i++) {
      const d=(i/4)**2+(j/3)**2; if(d>.98)continue;
      const id=petal*71+i*9.3+j*17.1+f.start*19;
      const show=ease(reveal*1.25-hash(id)*.42);if(!show)continue;
      const x=p.x+ox+i*step, y=p.y+oy+j*step;
      const c=hash(id+Math.floor(now/720))>.97?'#f0d5ae':(petal%2?palette.rose[2]:palette.rose[3]);
      text(hash(id)>.48?'+':'*',x,y,7,c,show*.77);
    }
  }
  const center=ease((t-f.start-1.5)/2);
  for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++) text(i===0&&j===0?'@':'.',p.x+i*5,p.y+j*5,7,palette.gold[3],center*.9);
}
function heartPoint(t) {
  return { x:16*Math.sin(t)**3, y:-(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t)) };
}
function drawHeart(t,now) {
  const outline=ease((t-17.0)/4.0), fill=ease((t-19.0)/8.0); if(!outline)return;
  const cx=195,cy=422,sx=5.05,sy=5.15,step=7.1;
  // A traced formula outline, followed by a dense, deterministic interior point field.
  const count=360, visible=Math.floor(count*outline);
  const heartPolygon=Array.from({length:240},(_,i)=>heartPoint(i/240*Math.PI*2));
  for(let k=0;k<visible;k++) {
    const u=k/count*Math.PI*2,p=heartPoint(u);
    const sparkle=hash(k+Math.floor(now/760));
    text(sparkle>.94?'♥':(k%5===0?'*':'+'),cx+p.x*sx,cy+p.y*sy,8,sparkle>.94?palette.heart[3]:palette.heart[k%3],.86);
  }
  if(fill<=0)return;
  // Scan horizontal rows through the sampled heart curve, filling only its silhouette.
  for(let y=-18;y<=18;y+=step/sy) {
    const intersections=[];
    for(let a=0,b=heartPolygon.length-1;a<heartPolygon.length;b=a++) {
      const pa=heartPolygon[a],pb=heartPolygon[b];
      if((pa.y>y)!==(pb.y>y)) intersections.push((pb.x-pa.x)*(y-pa.y)/(pb.y-pa.y)+pa.x);
    }
    intersections.sort((a,b)=>a-b);
    for(let edge=0;edge+1<intersections.length;edge+=2) {
      const left=intersections[edge],right=intersections[edge+1];
      for(let x=Math.ceil(left/(step/sx))*(step/sx);x<=right;x+=step/sx) {
      const revealAt=clamp((fill-(y+18)/36*.18)/.82);
      if(hash(Math.round(x*100)+Math.round(y*100)*7)>revealAt)continue;
      const id=Math.round(x*31+y*19), glint=hash(id+Math.floor(now/910));
      text(glint>.988?'♥':(glint>.68?'*':(id%3?'#':'+')),cx+x*sx,cy+y*sy,8,
        glint>.98?palette.heart[3]:palette.heart[glint>.62?2:(glint>.31?1:0)],.56+revealAt*.38);
      }
    }
  }
}
function background(now) {
  ctx.fillStyle=palette.bg;ctx.fillRect(0,0,390,844);
  const halo=ctx.createRadialGradient(195,430,25,195,430,340);
  halo.addColorStop(0,'rgba(94,36,51,.12)');halo.addColorStop(1,'rgba(8,11,16,0)');
  ctx.fillStyle=halo;ctx.fillRect(0,0,390,844);
  const drift=now*.018;
  for(let y=(drift)%7;y<844;y+=7){ctx.fillStyle='rgba(170,190,177,.035)';ctx.fillRect(0,y,390,.7);}
  // Slowly breathing aurora ribbons add gentle motion behind the flowers.
  for(let band=0;band<3;band++) {
    const yy=200+band*205+Math.sin(now*.00042+band*1.8)*22;
    const glow=ctx.createRadialGradient(195+Math.sin(now*.00025+band)*65,yy,4,195,yy,175);
    glow.addColorStop(0,band===1?'rgba(89,53,77,.09)':'rgba(53,91,82,.075)');
    glow.addColorStop(1,'rgba(8,11,16,0)');ctx.fillStyle=glow;ctx.fillRect(0,yy-180,390,360);
  }
  for(let i=0;i<32;i++) {
    const x=23+hash(i*8.1)*344+Math.sin(now*.00065+i)*9;
    const y=(hash(i*4.4)*844-now*(.012+hash(i)*.012)+844)%844;
    const pulse=(Math.sin(now*.0011+i*2)+1)*.5;
    const a=.1+hash(i*3.7)*.19+pulse*.12;
    ctx.fillStyle=`rgba(202,185,143,${a})`;ctx.fillRect(x,y,1+pulse,1+pulse);
  }
}
function drawBotanicalFrame(t,now) {
  const reveal=ease((t-5)/4);
  if(reveal<=0)return;
  ctx.save();ctx.globalAlpha=.24*reveal;ctx.strokeStyle=palette.stem;ctx.lineWidth=.8;
  for(const side of [-1,1]) {
    const edge=side<0?15:375, inward=side<0?1:-1;
    ctx.beginPath();
    for(let i=0;i<=24;i++) {
      const u=i/24,y=120+u*680,x=edge+inward*(5+Math.sin(u*Math.PI*3+now*.00022)*5);
      if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.stroke();
    for(let i=0;i<9;i++) {
      const u=.12+i*.095,y=120+u*680,x=edge+inward*(5+Math.sin(u*Math.PI*3+now*.00022)*5);
      const direction=(i%2?1:-1)*inward;
      drawLeafAt(x,y,12,5,direction*.72,ease((t-7-i*.22)/2),now,side*101+i*13);
      if(i%2===0) {
        ctx.globalAlpha=.26*reveal;
        text('·',x+direction*13,y,8,palette.gold[2],.7);
      }
    }
  }
  ctx.restore();
}
function frame(now) {
  const t=Math.min((now-startedAt)/1000,DURATION);
  ctx.setTransform(view.dpr*view.scale,0,0,view.dpr*view.scale,view.dpr*view.left,view.dpr*view.top);
  ctx.globalAlpha=1;
  background(now);
  stems.forEach(s=>stemLine(s,t,now));
  leaves.forEach(l=>drawLeaf(l,t,now));
  roses.forEach(f=>drawRose(f,t,now));
  drawHeart(t,now);
  drawBotanicalFrame(t,now);
  // The centered replay control appears only after the full composition settles.
  if(t>=DURATION && !finished) { finished=true; replay.classList.add('visible'); }
  requestAnimationFrame(frame);
}
replay.addEventListener('click',()=>{startedAt=performance.now();finished=false;replay.classList.remove('visible');});
window.addEventListener('resize',resize,{passive:true});
resize();requestAnimationFrame(frame);
