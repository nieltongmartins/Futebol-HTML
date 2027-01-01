
'use strict';
// V12.12.1: initialize pass tracking before the first settings()/spawn().
const narrationPasses=new WeakMap(),clearanceNarrations=new WeakMap();

// V12.17 — Neon 3: independent presentation, shared simulation coordinates.
let n3PauseAt=0;
function neon3Layout(){return neonVisual()==='neon3';}

// V12.17.1 — presentation-only perspective and adjustable illumination.
const N3_DEFAULTS={n3Perspective:'32',n3LineGlow:'75',n3EdgeGlow:'80',n3Ambient:'35'};
const N3_CONTROLS=Object.keys(N3_DEFAULTS);
function n3Setting(id){const v=Number($(id)?.value??N3_DEFAULTS[id]);return Math.max(0,Math.min(100,Number.isFinite(v)?v:Number(N3_DEFAULTS[id])))/100;}
function n3SyncControls(){const panel=$('n3VisualGroup');if(!panel)return;panel.hidden=!neon3Layout();for(const id of N3_CONTROLS)$(id+'Out').textContent=Math.round(n3Setting(id)*100)+'%';}
function initN3Visual(){for(const id of N3_CONTROLS)$(id).oninput=()=>{n3SyncControls();if(neon3Layout())draw();};n3SyncControls();}
// Projective transform of the rendered plane: top recedes, bottom grows.
// World positions and collision radii are never modified.
function n3PerspectivePoint(x,y,W,H,strength){
 const p=.24*Math.max(0,Math.min(1,strength)),t=y/H,k=(1-p)/(1-p*t);
 return {x:W/2+(x-W/2)*k,y:H*t*k,k};
}
function n3Warp(strength){
 if(strength<=0)return;
 const W=c.width,H=c.height,src=n3Warp.layer??(n3Warp.layer=document.createElement('canvas'));
 if(src.width!==W)src.width=W;if(src.height!==H)src.height=H;
 const ctx=src.getContext('2d');ctx.clearRect(0,0,W,H);ctx.drawImage(c,0,0);
 g.save();g.setTransform(1,0,0,1,0,0);g.fillStyle='#030c12';g.fillRect(0,0,W,H);
 const strip=4;
 for(let y=0;y<H;y+=strip){const end=Math.min(H,y+strip),a=n3PerspectivePoint(0,y,W,H,strength),b=n3PerspectivePoint(0,end,W,H,strength),m=n3PerspectivePoint(0,(y+end)/2,W,H,strength);g.drawImage(src,0,y,W,end-y,m.x,a.y,W*m.k,b.y-a.y+.65);}
 g.restore();
}
function n3NetClearance(){return 82+24*Math.max(0,(opt.netFlex??1)-1);}
function n3GoalStandRows(L,span){return Array.from({length:4},(_,row)=>({row,y:L+n3NetClearance()+8+row*9,span:span-4*row}));}
function n3GlowPath(path,col,strength,width=2,halo=true){
 g.save();g.lineCap='round';g.lineJoin='round';
 if(strength>0&&halo){g.globalAlpha=.22*strength;g.strokeStyle=col;g.lineWidth=width+10*strength;g.shadowColor=col;g.shadowBlur=20*strength;path();g.stroke();g.globalAlpha=.55*strength;g.lineWidth=width+3.5*strength;g.shadowBlur=9*strength;path();g.stroke();}
 g.globalAlpha=1;g.shadowBlur=5*strength;g.shadowColor=col;g.strokeStyle=neonBlend('#f4fff5',col,.16*strength);g.lineWidth=width;path();g.stroke();g.restore();
}
function n3Ring(verts,depth,rect){
 if(!rect)return arenaStandRing(verts,depth*100);
 const [x0,y0,x1,y1]=grassBounds(verts),x=x1+depth*Math.max(126,n3NetClearance()+48),y=y1+depth*114,bevel=Math.min(21,depth*28);
 return [[-x+bevel,-y],[x-bevel,-y],[x,-y+bevel],[x,y-bevel],[x-bevel,y],[-x+bevel,y],[-x,y-bevel],[-x,-y+bevel]];
}
function n3View(verts=n2Vertices(rectangular(),customArena()),gs=goals()){
 const vp=c.parentElement,aspect=Math.max(.15,(vp.clientWidth||c.width)/(vp.clientHeight||c.height)),angle=arenaRotation(),turn=rectangular()&&aspect<1?-Math.PI/2:0,co=Math.cos(angle+turn),si=Math.sin(angle+turn);
 let X=0,Y=0;const add=(x,y)=>{X=Math.max(X,Math.abs(x));Y=Math.max(Y,Math.abs(y));};
 for(const [x,y] of n3Ring(verts,1,rectangular()))add(x*co-y*si,x*si+y*co);
 for(const h of gs)for(const u of [-half-10,half+10])for(const v of [goalLine(h),goalLine(h)+82+24*Math.max(0,(opt.netFlex??1)-1)]){const p=world(u,v,h),x=p.x-cx,y=p.y-cy;add(x*Math.cos(turn)-y*Math.sin(turn),x*Math.sin(turn)+y*Math.cos(turn));}
 const k=Math.max(.01,Math.min((c.width*aspect-10)/(2*Math.max(1,X)),(c.height-10)/(2*Math.max(1,Y))));
 const tilt=n3Setting('n3Perspective'),point=(x,y,z=0)=>{const q=n3PerspectivePoint(cx+k/aspect*((x-cx)*Math.cos(turn)-(y-cy)*Math.sin(turn)),cy+k*((x-cx)*Math.sin(turn)+(y-cy)*Math.cos(turn)),c.width,c.height,tilt);return {x:q.x,y:q.y-z*k*q.k*Math.sin(tilt*Math.PI*.38),k:q.k*k};};return {aspect,turn,k,tilt,point};
}
// Fixed supporter sectors: home and away do not exchange seats at halftime.
function n3CrowdTeam(x,y){return x<0?0:1;}
function n3Stadium(verts,gs){
 const rect=rectangular(),angle=arenaRotation(),pal=stadiumCrowdPalettes(),rel=gs.map(h=>({angle:h.angle-angle,L:goalLine(h),owner:h.owner})),key=JSON.stringify([verts,pal,rel.map(h=>[Math.round(h.angle*1000),h.L,h.owner]),half,opt.netFlex]);
 let cache=n3Stadium.cache;
 if(!cache||cache.key!==key){
  const outer=n3Ring(verts,1,rect),[x0,y0,x1,y1]=grassBounds(outer),pad=8,cv=document.createElement('canvas'),ox=x0-pad,oy=y0-pad;cv.width=Math.ceil((x1-x0+pad*2)*2);cv.height=Math.ceil((y1-y0+pad*2)*2);const ctx=cv.getContext('2d');ctx.setTransform(2,0,0,2,-ox*2,-oy*2);
  const path=pts=>{ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();};
  const fill=(pts,col)=>{path(pts);ctx.fillStyle=col;ctx.fill();};
  const stroke=(pts,col,w,glow=0)=>{ctx.save();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineJoin='round';ctx.shadowColor=col;ctx.shadowBlur=glow;path(pts);ctx.stroke();ctx.restore();};
  const ring=d=>n3Ring(verts,d,rect),fans=[];
  fill(outer,'#02080d');stroke(outer,'#314e5b',2);
  fill(ring(.91),'#12212c');fill(ring(.79),'#060c14');fill(ring(.66),'#25333c');fill(ring(.56),'#07151d');fill(ring(.47),'#172c35');fill(ring(.36),'#0a2025');fill(ring(.22),'#081216');
  const clear=(x,y,pad=0)=>!rel.some(h=>{const co=Math.cos(h.angle),si=Math.sin(h.angle),v=x*co+y*si,u=-x*si+y*co;return v>h.L-5&&v<h.L+82+24*Math.max(0,(opt.netFlex??1)-1)+pad&&Math.abs(u)<half+12+pad;});
  const fan=(x,y,i,row,k)=>{const team=n3CrowdTeam(x,y),col=stadiumCrowdColor(pal[team],i,row,k),size=2.8+stadiumCrowdHash(i,row,k+9)*.8;fans.push({x,y,team,col,size,row,phase:stadiumCrowdHash(i,row,k+77)*Math.PI*2,flag:k%17===5&&row%2===0,skin:stadiumCrowdHash(i+9,row,k)>.5?'#c19775':'#74513f'});};
  for(let row=0;row<7;row++){
   const ringPts=ring(.43+row*.084);
   for(let i=0;i<ringPts.length;i++){
    if(rect&&(i===2||i===6))continue;const a=ringPts[i],b=ringPts[(i+1)%ringPts.length],d=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(1,Math.floor(d/8.2));
    for(let k=0;k<n;k++){if(k%13===12||stadiumCrowdHash(i+3,row,k)<.12)continue;const t=(k+.5)/n,x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;if(!clear(x,y,4))continue;
     fan(x,y,i,row,k);
    }
   }
  }
  // Full-width end stands beyond the maximum net deflection. No gap behind the center of either net.
  if(rect){
   const span=Math.max(...verts.map(p=>Math.abs(p[1])))+23;
   for(let index=0;index<rel.length;index++){
    const h=rel[index],co=Math.cos(h.angle),si=Math.sin(h.angle),local=(u,v)=>[v*co-u*si,v*si+u*co];
    for(const {row,y,span:w} of n3GoalStandRows(h.L,span)){
     const strip=[local(-w,y-5),local(w,y-5),local(w,y+4),local(-w,y+4)];
     fill(strip,row%2?'#1c303c':'#101f2a');stroke(strip,'#3a515a',.6);
     const n=Math.floor(w*2/8.2);
     for(let k=0;k<n;k++){if(k%18===17)continue;const u=-w+(k+.5)*2*w/n,[x,y0]=local(u,y);if(clear(x,y0,3))fan(x,y0,20+index,row,k);}
    }
    const v=h.L+n3NetClearance()-4;
    ctx.save();ctx.strokeStyle='#44616e';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(...local(-span,v));ctx.lineTo(...local(span,v));ctx.stroke();ctx.strokeStyle='#b8f9ff';ctx.shadowColor='#28cfff';ctx.shadowBlur=12;ctx.lineWidth=2;for(const u of [-span*.72,span*.72]){ctx.beginPath();ctx.moveTo(...local(u-11,v));ctx.lineTo(...local(u+11,v));ctx.stroke();}ctx.restore();
   }
  }
  // Inner dark barriers and cyan LED fixtures; goal mouths remain clear.
  const rail=ring(.25);for(let i=0;i<rail.length;i++){const a=rail[i],b=rail[(i+1)%rail.length],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/11));for(let k=0;k<n;k++){const p=[a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n],q=[a[0]+(b[0]-a[0])*(k+1)/n,a[1]+(b[1]-a[1])*(k+1)/n];if(!clear((p[0]+q[0])/2,(p[1]+q[1])/2,2))continue;ctx.lineWidth=3;ctx.strokeStyle='#314a56';ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();if(k%7===1){ctx.save();ctx.strokeStyle='#a7f5ff';ctx.lineWidth=2.3;ctx.shadowColor='#1bcfff';ctx.shadowBlur=12;ctx.beginPath();ctx.moveTo(...p);ctx.lineTo(...q);ctx.stroke();ctx.restore();}}}
  if(rect){const [a,b,d,e]=grassBounds(verts);for(const sign of [-1,1])for(const f of [-.48,.48]){const x=d*f,y=sign*(e+24);ctx.save();ctx.translate(x,y);ctx.rotate(sign<0?Math.PI:0);ctx.fillStyle='#08151d';ctx.fillRect(-27,-13,54,26);ctx.strokeStyle='#34515b';ctx.lineWidth=.8;ctx.strokeRect(-27,-13,54,26);ctx.strokeStyle=neonBlend(neonColor(sign<0?1:0),'#ffffff',.20);ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=9;ctx.lineWidth=3;for(const off of [-5,5]){ctx.beginPath();ctx.moveTo(off-3,9);ctx.lineTo(off+3,-9);ctx.stroke();}ctx.restore();}}
  // Keep the tunnel floor, but no LED rails beside the net that resemble supports.
  for(const h of rel){ctx.save();ctx.rotate(h.angle-Math.PI/2);ctx.fillStyle='#07141d';ctx.fillRect(-half-12,h.L,half*2+24,86);ctx.restore();}
  cache=n3Stadium.cache={key,cv,ox,oy,fans};
 }
 g.save();g.translate(cx,cy);g.rotate(angle);g.drawImage(cache.cv,cache.ox,cache.oy,cache.cv.width/2,cache.cv.height/2);g.restore();
}

// Neon 3 uses the same floor homography but projects height independently.
function n3WorldFromLocal(x,y,a){return [cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a)];}
function n3Line(v,pts,col,width=1,glow=0){if(pts.length<2)return;g.save();g.scale(1/v.aspect,1);g.lineCap='round';g.lineJoin='round';g.strokeStyle=col;g.lineWidth=width;g.shadowColor=col;g.shadowBlur=glow;g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p.x*v.aspect,p.y):g.moveTo(p.x*v.aspect,p.y));g.stroke();g.restore();}
const n3FanSprites=new Map();
function n3FanSprite(f){const key=f.col+f.skin;if(n3FanSprites.has(key))return n3FanSprites.get(key);const cv=document.createElement('canvas');cv.width=cv.height=40;const ctx=cv.getContext('2d');ctx.translate(20,20);const shirt=ctx.createLinearGradient(-9,-5,9,12);shirt.addColorStop(0,neonBlend(f.col,'#ffffff',.36));shirt.addColorStop(.5,f.col);shirt.addColorStop(1,neonBlend(f.col,'#000000',.64));ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(2,10,10,5,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=shirt;ctx.beginPath();ctx.ellipse(0,4,8,11,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=f.skin;ctx.beginPath();ctx.arc(0,-8,5.4,0,Math.PI*2);ctx.fill();if(n3FanSprites.size>64)n3FanSprites.clear();n3FanSprites.set(key,cv);return cv;}
function n3Crowd(v,a){
 const time=replayDrawTime??performance.now(),cheer=goalAnim&&time>=goalAnim.start?{who:goalAnim.scoringTeam,age:(time-goalAnim.start)/1000}:null;
 const fans=n3Stadium.cache?.fans||[],items=fans.map(f=>{const [x,y]=n3WorldFromLocal(f.x,f.y,a),foot=v.point(x,y,3+f.row*3);return {f,x,y,foot};}).sort((a,b)=>a.foot.y-b.foot.y);
 g.save();g.scale(1/v.aspect,1);
 for(const {f,x,y,foot} of items){const phase=f.phase+time*.004,active=cheer?.who===f.team,jump=active?Math.max(0,Math.sin(time*.017+f.phase))*8:Math.sin(phase)*.9,sz=Math.max(1.8,f.size*foot.k),p=v.point(x,y,3+f.row*3+jump),X=p.x*v.aspect,Y=p.y-jump*p.k*.28;
  g.drawImage(n3FanSprite(f),X-sz*2,Y-sz*2,sz*4,sz*4);
  if(active||f.flag||Math.sin(phase)>.96){g.strokeStyle=f.col;g.lineWidth=Math.max(.65,sz*.23);g.beginPath();g.moveTo(X-sz*.5,Y);g.lineTo(X-sz*1.35,Y-sz*(1.3+.3*Math.sin(phase)));g.moveTo(X+sz*.5,Y);g.lineTo(X+sz*1.35,Y-sz*(1.3-.3*Math.sin(phase)));g.stroke();}
  if(f.flag){const tip=Y-sz*3.6;g.strokeStyle='#a9d3d8';g.lineWidth=.8;g.beginPath();g.moveTo(X+sz,Y);g.lineTo(X+sz,tip);g.stroke();g.fillStyle=f.col;g.beginPath();g.moveTo(X+sz,tip);g.lineTo(X+sz*(3.4+.35*Math.sin(phase)),tip+sz*.55);g.lineTo(X+sz*3,tip+sz*1.7);g.lineTo(X+sz,tip+sz*1.2);g.closePath();g.fill();}
 }
 g.restore();
}
// Stable frame anchored to the projected grass, with bounded vertical lift only.
function n3GoalHeightScale(v,h,L,D,H){
 const f=world(0,L,h),b=world(0,L+D,h),F=v.point(f.x,f.y),B=v.point(b.x,b.y),T=v.point(f.x,f.y,H),U=v.point(b.x,b.y,H);
 const lift=Math.max(F.y-T.y,B.y-U.y,0),depth=Math.hypot((B.x-F.x)*v.aspect,B.y-F.y),room=Math.max(0,Math.min(F.y,B.y)-14);
 if(lift<1e-6)return 1;
 return Math.min(1,depth*.76/lift,room/lift);
}
function n3Goal3D(v,h,imp,front=false){
 const L=goalLine(h),w=half,D=72,H=Math.max(72,Number($('ballSize').value)+8),now=replayDrawTime??performance.now(),age=imp?Math.max(0,(now-imp.at)/1000):9,dur=(imp?.duration||2000)/1000,amp=imp&&age<dur?(imp.strength||0)*Math.exp(-age*2)*Math.sin(age*13):0,hit=clip(imp?.u||0,-w,w),col=neonBlend(neonColor(h.owner===1?1:0),'#ffffff',.30),mesh=neonBlend(col,'#ffffff',.40)+'a0',height=n3GoalHeightScale(v,h,L,D,H);
 const P=(u,t,z,rigid=false)=>{
  const spread=Math.exp(-((u-hit)**2)/Math.max(1,w*w*1.4)),interior=Math.max(0,1-(u/w)**2),def=rigid?0:amp*interior*t*spread,side=rigid||imp?.surface!=='side'?0:Math.sign(hit||1)*amp*Math.pow(Math.abs(u)/w,4)*Math.sin(Math.PI*t)*spread*.85;
  const p=world(u+side,L+Math.max(0,D*t+def),h);return v.point(p.x,p.y,z*height*(1-.26*t));
 };
 const line=(pts,c=mesh,width=.75,glow=0)=>n3Line(v,pts,c,width,glow);
 const trace=(fn,n=12,c=mesh,width=.75,glow=0)=>line(Array.from({length:n+1},(_,i)=>fn(i/n)),c,width,glow);
 const cols=Math.max(8,Math.ceil(w*2/10));
 if(!front){
  for(let j=0;j<=6;j++){const z=H*j/6;trace(t=>P(-w+2*w*t,1,z),cols);for(const u of [-w,w])trace(t=>P(u,t,z),8,mesh,.5);}
  for(let i=0;i<=cols;i++){const u=-w+2*w*i/cols;line([P(u,1,0),P(u,1,H)]);}
  for(const u of [-w,w])for(let i=0;i<=7;i++)line([P(u,i/7,0),P(u,i/7,H)],mesh,.5);
  return;
 }
 for(let i=0;i<=cols;i++){const u=-w+2*w*i/cols;trace(t=>P(u,t,H),12,mesh,i===0||i===cols?.5:.75);}
 for(let j=1;j<=8;j++)trace(t=>P(-w+2*w*t,j/8,H),cols);
 // Only the front posts and crossbar are rigid. All other edges are flexible net seams.
 const glow=1.5*n3Setting('n3EdgeGlow'),f=world(0,L,h),width=Math.max(1.8,v.point(f.x,f.y).k*3),white='#ffffff';
 for(const u of [-w,w])line([P(u,0,0,true),P(u,0,H,true)],white,width,glow);
 line([P(-w,0,H,true),P(w,0,H,true)],white,width,glow);
}
function n3Shadow(v,p){
 const q=v.point(p.x,p.y),px=v.point(p.x+p.rad,p.y),py=v.point(p.x,p.y+p.rad),mx=v.point(p.x-p.rad,p.y),my=v.point(p.x,p.y-p.rad);
 const dx=(px.x-mx.x)*v.aspect/2,dy=(px.y-mx.y)/2,ex=(py.x-my.x)*v.aspect/2,ey=(py.y-my.y)/2;
 const rx=Math.max(1,Math.hypot(dx,ex)),ry=Math.max(.7,Math.hypot(dy,ey)*(1-.58*v.tilt)),z=p.i===2?(p.z||0):0,depth=clip(q.y/c.height,0,1);
 return {x:q.x*v.aspect+rx*(.12+.10*v.tilt),y:q.y+ry*(.12+.18*v.tilt)+z*q.k*.09,rx:rx*(1+z*.002),ry:ry*(1+z*.002),alpha:(.39-.09*z/Math.max(1,z+50))*(.94+depth*.06)};
}
function n3Actor(v,p){
 const z=p.i===2?(p.z||0):0,center=v.point(p.x,p.y,p.rad+z),r=Math.max(1,p.rad*center.k),sh=n3Shadow(v,p);
 g.save();g.scale(1/v.aspect,1);
 g.save();g.translate(sh.x,sh.y);g.scale(sh.rx,sh.ry);const shade=g.createRadialGradient(0,0,.08,0,0,1.25);shade.addColorStop(0,'rgba(0,0,0,'+sh.alpha+')');shade.addColorStop(.57,'rgba(0,0,0,'+(sh.alpha*.7)+')');shade.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=shade;g.beginPath();g.arc(0,0,1.25,0,Math.PI*2);g.fill();g.restore();
 const x=center.x*v.aspect,y=center.y;
 if(p.i===2){const cv=renderBallSurface(p);g.drawImage(cv,x-r,y-r,2*r,2*r);}else drawPlayerSphere(g,p,x,y,r,replayDrawTime??performance.now(),imgs[p.i],null,false,false);
 g.restore();
}
function n3DrawDepth(v,gs,a){
 n3Crowd(v,a);
 const actors=[...balls,...(goalAnim?[goalAnim.obj]:[])].sort((a,b)=>v.point(a.x,a.y).y-v.point(b.x,b.y).y),drawn=new Set(),near=[];
 for(const h of gs){const L=goalLine(h),f=world(0,L,h),b=world(0,L+72,h),imp=goalWaves.slice().reverse().find(k=>k.index===gs.indexOf(h));n3Goal3D(v,h,imp);
  // A far goal belongs behind the field players, but its own ball remains under the net.
  if(v.point(b.x,b.y).y<v.point(f.x,f.y).y-1){for(const p of actors){const q=local(p,h);if(!drawn.has(p)&&q.v>=L&&q.v<=L+72+p.rad&&Math.abs(q.u)<=half+p.rad){n3Actor(v,p);drawn.add(p);}}n3Goal3D(v,h,imp,true);}
  else near.push({h,imp});
 }
 for(const p of actors)if(!drawn.has(p))n3Actor(v,p);
 for(const {h,imp} of near)n3Goal3D(v,h,imp,true);
}

function drawNeon3Scene(){
 document.body.classList.remove('n3-projection');const gs=goals(),verts=n2Vertices(rectangular(),customArena()),v=n3View(verts,gs),a=arenaRotation();
 g.clearRect(0,0,c.width,c.height);g.fillStyle='#030c12';g.fillRect(0,0,c.width,c.height);g.save();g.translate(cx,cy);g.scale(v.k/v.aspect,v.k);g.rotate(v.turn);g.translate(-cx,-cy);
 n3Stadium(verts,gs);
 const path=()=>{g.beginPath();const co=Math.cos(a),si=Math.sin(a);verts.forEach(([x,y],i)=>{const X=cx+x*co-y*si,Y=cy+x*si+y*co;i?g.lineTo(X,Y):g.moveTo(X,Y);});g.closePath();};
 g.save();path();g.clip();g.translate(cx,cy);g.rotate(a);const bounds=grassBounds(verts);paintGrass(bounds);const art=n2Markings(rectangular(),gs.length===1),ambient=n3Setting('n3Ambient'),lineGlow=n3Setting('n3LineGlow');
 if(ambient>0){const rr=Math.max(Math.abs(bounds[0]),Math.abs(bounds[1]),Math.abs(bounds[2]),Math.abs(bounds[3])),light=g.createRadialGradient(0,0,rr*.08,0,0,rr*1.34);light.addColorStop(0,'rgba(0,45,16,'+(.25*ambient)+')');light.addColorStop(.62,'rgba(0,25,10,'+(.15*ambient)+')');light.addColorStop(1,'rgba(0,8,12,'+(.48*ambient)+')');g.fillStyle=light;g.fillRect(bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]);const wash=g.createLinearGradient(bounds[0],bounds[1],bounds[2],bounds[3]);wash.addColorStop(0,'rgba(34,255,87,'+(.23*ambient)+')');wash.addColorStop(.5,'rgba(34,255,87,0)');wash.addColorStop(1,'rgba(34,255,87,'+(.15*ambient)+')');g.fillStyle=wash;g.fillRect(bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]);}
 n3GlowPath(()=>{g.beginPath();for(const [p,q] of art.lines){g.moveTo(...p);g.lineTo(...q);}},'#3bff73',lineGlow,Math.max(1.5,fieldMarkWidth()));
 g.fillStyle='#f4fff5';g.shadowColor='#4eff91';g.shadowBlur=10*lineGlow;for(const [x,y,r] of art.dots){circle(x,y,r);g.fill();}g.restore();
 if(logo){g.save();path();g.clip();g.globalAlpha=.08;imageInside(logo,cx,cy,150);g.restore();}
 n3GlowPath(path,'#27ff62',n3Setting('n3EdgeGlow'),2.4);
 refereeMarkings();
 for(const h of gs)paintGoalTurf(h,half,goalLine(h));
 if(customArena()&&$('arenaShape').value==='obstacles'){for(const [x,y] of obstacles){circle(cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a),12);g.fillStyle='#58708a';g.fill();}}drawClassicObstacles();drawSprintIndicators();
 if(goalAnim&&goalBanner&&replayDrawTime==null&&(!replay||replay.start===null))neonFireworks(Math.max(0,(performance.now()-goalAnim.start)/1000),goalBanner.who);
 g.restore();n3Warp(n3Setting('n3Perspective'));n3DrawDepth(v,gs,a);
 if(goalAnim&&goalBanner&&replayDrawTime==null&&(!replay||replay.start===null)){g.save();g.translate(cx,cy);g.scale(1/v.aspect,1);g.textAlign='center';g.textBaseline='middle';g.shadowColor='#000';g.shadowBlur=10;g.fillStyle='#fff';g.font='900 '+Math.min(65,c.width*v.aspect*.13)+'px Arial';g.fillText('GOOOOL!',0,-25,c.width*v.aspect*.8);g.font='900 26px Arial';g.fillText(neonAbbr(goalBanner.who),0,25);g.restore();}
}
function n3CanPause(){return running&&['normal','extra'].includes(stage)&&!goalAnim&&!setPiece&&!finalCoast&&!sideChange&&!restartUntil;}
function n3TogglePlay(){if(n3PauseAt){const now=performance.now(),gap=Math.max(0,now-last);if(stage==='extra')extraStart+=gap;else started+=gap;last=now;n3PauseAt=0;$('notice').textContent='A bola está rolando!';return;}if(!$('start').disabled){$('start').click();return;}if(n3CanPause()){n3PauseAt=performance.now();$('notice').textContent='Partida pausada';}}
function n3SyncPlay(){const b=$('n2Play');if(!neon2Layout()){b.classList.remove('n3-playing','n3-paused');b.setAttribute('aria-label','Iniciar partida');return;}b.classList.toggle('n3-playing',running&&!n3PauseAt);b.classList.toggle('n3-paused',!!n3PauseAt);b.disabled=$('start').disabled&&!n3CanPause()&&!n3PauseAt;const label=n3PauseAt?'Continuar partida':running?'Pausar partida':'Iniciar partida';b.title=label;b.setAttribute('aria-label',label);}


// V12.16 — turf choices are fixed for a match, shared by all cameras.
const GRASS_PATTERNS={wide:'Listras largas',fine:'Listras finas',checker:'Quadriculado',diamond:'Diamante',wave:'Ondulado',rings:'Anéis concêntricos',diagonal:'Faixas diagonais',center:'Faixa central destacada'};
const GRASS_PALETTES={natural:['Verde natural','#39752f','#55913d',3],vibrant:['Verde vibrante','#287923','#419f2b',3],dark:['Verde escuro','#154923','#246337',1],neon:['Verde neon','#5f9e18','#8fca24',1],dry:['Verde seco','#747c35','#959d49',1],tv_classic:['Verde clássico TV','#236136','#377d45',3]};
const GRASS_CONTROLS=['fieldMarkColor','fieldMarkWidth','fieldSideNeon','grassPattern','grassPalette','grassContrast','grassTexture','grassWeighted'];
let grassMatch=null,grassLast=null,grassAnnounceUntil=0;
const grassGeometries=new Map(),grassSurfaces=new Map();
function grassPick(keys,weights,rng=Math.random){let n=rng()*weights.reduce((a,b)=>a+b,0);for(let i=0;i<keys.length;i++){n-=weights[i];if(n<0)return keys[i];}return keys.at(-1);}
function grassPrefs(){return {pattern:$('grassPattern').value,palette:$('grassPalette').value,contrast:$('grassContrast').value,texture:$('grassTexture').value,weighted:$('grassWeighted').checked};}
function grassResolve(p,random=false,rng=Math.random,last=grassLast){
 const patterns=Object.keys(GRASS_PATTERNS),palettes=Object.keys(GRASS_PALETTES);
 return {pattern:patterns.includes(p.pattern)?p.pattern:random?grassPick(patterns,patterns.map(()=>1),rng):last?.pattern||'wide',palette:palettes.includes(p.palette)?p.palette:random?grassPick(palettes,palettes.map(k=>p.weighted?GRASS_PALETTES[k][3]:1),rng):last?.palette||'natural',contrast:['soft','medium','strong'].includes(p.contrast)?p.contrast:'medium',texture:['smooth','real','neon','tv'].includes(p.texture)?p.texture:'real'};
}
function grassCurrent(){return grassMatch||grassResolve(grassPrefs());}
function grassLabel(t=grassCurrent()){return GRASS_PATTERNS[t.pattern]+' · '+GRASS_PALETTES[t.palette][0];}
function grassStatus(){const p=grassPrefs(),random=p.pattern==='random'||p.palette==='random';$('grassStatus').textContent=grassMatch?'Nesta partida: '+grassLabel():random?'Prévia: '+grassLabel()+' · novo sorteio ao iniciar.':'Selecionado: '+grassLabel();$('grassWeighted').disabled=$('settingsPanel').hidden||p.palette!=='random';}
function grassStart(now){grassMatch=Object.freeze(grassResolve(grassPrefs(),true));grassLast=grassMatch;grassAnnounceUntil=now+5500;grassStatus();}
function grassReset(){grassMatch=null;grassAnnounceUntil=0;grassStatus();}
function grassBounds(verts){const xs=verts.map(p=>p[0]),ys=verts.map(p=>p[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];}
function grassRect(sx,sy){return [-sx,-sy,sx,sy];}

// V12.16.1 — fixed, non-turf surface around and under each goal.
function goalApronBounds(w,L,flex=1){const margin=24*Math.max(0,flex-1);return {u:w+18,front:L,back:L+72+margin+10};}
function goalApronQuad(h,w,L,flex=1){const a=goalApronBounds(w,L,flex);return [[-a.u,a.front],[a.u,a.front],[a.u,a.back],[-a.u,a.back]].map(([u,v])=>{const p=world(u,v,h);return [p.x,p.y,0];});}
function paintGoalApron(h,neon){const a=goalApronBounds(h.w??half,h.L??goalLine(h),opt.netFlex??1);g.save();g.translate(cx,cy);g.rotate(h.angle-Math.PI/2);g.fillStyle=neon?'#081a24':'#102920';g.fillRect(-a.u,a.front,a.u*2,a.back-a.front);g.restore();}

function grassMix(a,b,t){const A=parseInt(a.slice(1),16),B=parseInt(b.slice(1),16);return '#'+[16,8,0].map(k=>Math.round(Math.max(0,Math.min(255,((A>>k)&255)*(1-t)+((B>>k)&255)*t))).toString(16).padStart(2,'0')).join('');}
function grassColors(t){const [,a,b]=GRASS_PALETTES[t.palette],f={soft:.5,medium:1,strong:1.65}[t.contrast];let dark=grassMix(a,b,.5-.5*f),light=grassMix(a,b,.5+.5*f);if(t.texture==='neon'){dark=grassMix(dark,'#002027',.15);light=grassMix(light,'#bcff78',.10);}else if(t.texture==='tv'){dark=grassMix(dark,'#1a3026',.12);light=grassMix(light,'#b6d7a2',.10);}return [dark,light];}
function grassCachePut(cache,key,value){if(cache.size>=16)cache.delete(cache.keys().next().value);cache.set(key,value);return value;}
function grassGeometry(bounds,t=grassCurrent(),extent=bounds){
 const key=JSON.stringify([bounds,t,extent]);if(grassGeometries.has(key))return grassGeometries.get(key);
 const [x0,y0,x1,y1]=bounds,w=x1-x0,h=y1-y0,mx=(x0+x1)/2,my=(y0+y1)/2,span=Math.hypot(w,h),unit=Math.min(w,h);
 const [ex0,ey0,ex1,ey1]=extent,reach=Math.max(Math.hypot(ex0-mx,ey0-my),Math.hypot(ex1-mx,ey1-my),Math.hypot(ex0-mx,ey1-my),Math.hypot(ex1-mx,ey0-my))*2;const [dark,light]=grassColors(t),shapes=[],rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d]],add=(pts,col=light)=>shapes.push({pts,col});
 function clipped(pts,col=light){for(const [axis,edge,sign] of [[0,ex0,1],[0,ex1,-1],[1,ey0,1],[1,ey1,-1]]){const out=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length],inside=p=>(p[axis]-edge)*sign>=-1e-7,ia=inside(a),ib=inside(b);if(ia)out.push(a);if(ia!==ib){const k=(edge-a[axis])/(b[axis]-a[axis]);out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]);}}pts=out;if(!pts.length)break;}if(pts.length>=3)add(pts,col);}
 add(rect(ex0,ey0,ex1,ey1),dark);
 if(t.pattern==='wide'||t.pattern==='fine'){const count=t.pattern==='wide'?8:16;for(let i=2*Math.floor((ex0-x0)/(2*w/count));i<Math.ceil((ex1-x0)/(w/count));i+=2)clipped(rect(x0+i*w/count,ey0,x0+(i+1)*w/count,ey1));}
 else if(['checker','diamond','diagonal'].includes(t.pattern)){const a=t.pattern==='checker'?0:Math.PI/4,co=Math.cos(a),si=Math.sin(a),size=unit/(t.pattern==='diagonal'?7:6),n=Math.ceil(reach/size/2)+1,rot=([x,y])=>[mx+x*co-y*si,my+x*si+y*co];for(let i=-n;i<n;i++){if(t.pattern==='diagonal'){if(i%2===0)clipped(rect(i*size,-reach,(i+1)*size,reach).map(rot));continue;}for(let j=-n;j<n;j++)if((i+j)%2===0)clipped(rect(i*size,j*size,(i+1)*size,(j+1)*size).map(rot));}}
 else if(t.pattern==='rings'){const band=unit/11,n=Math.ceil(reach/2/band);for(let i=n;i>=1;i--){const radius=i*band;clipped(Array.from({length:72},(_,k)=>[mx+radius*Math.cos(k*Math.PI/36),my+radius*Math.sin(k*Math.PI/36)]),i%2?light:dark);}}
 else if(t.pattern==='wave'){const band=h/7,amp=h*.045,curve=x=>amp*Math.sin((x-x0)/w*Math.PI*4);for(let j=2*Math.floor((ey0-y0-amp)/(2*band));j<Math.ceil((ey1-y0+amp)/band);j+=2)for(let k=Math.floor((ex0-x0)*32/w);k<Math.ceil((ex1-x0)*32/w);k++){const a=x0+k*w/32,b=x0+(k+1)*w/32,ya=y0+j*band+curve(a),yb=y0+j*band+curve(b);clipped([[a,ya],[b,yb],[b,yb+band],[a,ya+band]]);}}
 else if(t.pattern==='center')clipped(rect(mx-w*.15,ey0,mx+w*.15,ey1));
 return grassCachePut(grassGeometries,key,{shapes,dark,light});
}
function grassPolygon(ctx,pts,col){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=col;ctx.fill();}
function grassSurface(bounds,t=grassCurrent(),extent=bounds){
 const key=JSON.stringify([bounds,t,extent]);if(grassSurfaces.has(key))return grassSurfaces.get(key);
 const [x0,y0,x1,y1]=extent,w=x1-x0,h=y1-y0,cv=document.createElement('canvas');cv.width=Math.ceil(w);cv.height=Math.ceil(h);const ctx=cv.getContext('2d');ctx.scale(cv.width/w,cv.height/h);ctx.translate(-x0,-y0);
 for(const {pts,col} of grassGeometry(bounds,t,extent).shapes)grassPolygon(ctx,pts,col);
 if(t.texture!=='smooth'){let seed=81923;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const alpha=t.texture==='real'?.09:t.texture==='tv'?.045:.055;for(let i=0,n=Math.min(42000,Math.ceil(w*h*.12));i<n;i++){const x=x0+rand()*w,y=y0+rand()*h,v=rand();ctx.fillStyle=v<.5?'rgba(0,0,0,'+alpha+')':'rgba(235,255,214,'+alpha+')';ctx.fillRect(x,y,t.texture==='real'?1.2:1,t.texture==='real'?2.2:1);}if(t.texture==='neon'||t.texture==='tv'){const grad=ctx.createRadialGradient((x0+x1)/2,(y0+y1)/2,0,(x0+x1)/2,(y0+y1)/2,Math.hypot(w,h)/2);grad.addColorStop(0,'#ffffff09');grad.addColorStop(1,t.texture==='neon'?'#00182038':'#071b1422');ctx.fillStyle=grad;ctx.fillRect(x0,y0,w,h);}}
 return grassCachePut(grassSurfaces,key,cv);
}
function paintGrass(bounds){const [x0,y0,x1,y1]=bounds;g.drawImage(grassSurface(bounds),x0,y0,x1-x0,y1-y0);}
function projectGrass(bounds,project,poly){for(const {pts,col} of grassGeometry(bounds).shapes)poly(pts.map(p=>project(...p)),col);}

// Continue the field's mowing coordinates through the goal line, clipped to the net floor.
function goalTurfCorners(w,L,D=72){return [[-w,L],[w,L],[w,L+D],[-w,L+D]];}
function goalTurfLocal(h,w,L,angle,D=72){const a=h.angle-angle,co=Math.cos(a),si=Math.sin(a);return goalTurfCorners(w,L,D).map(([u,v])=>[v*co-u*si,v*si+u*co]);}
function paintGoalTurf(h,w,L,D=72){
 const angle=arenaRotation(),bounds=grassBounds(n2Vertices(rectangular(),customArena())),pts=goalTurfLocal(h,w,L,angle,D),extent=grassBounds(pts);
 g.save();g.translate(cx,cy);g.rotate(angle);g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.clip();g.drawImage(grassSurface(bounds,grassCurrent(),extent),extent[0],extent[1],extent[2]-extent[0],extent[3]-extent[1]);g.restore();
}
function projectGoalTurf(bounds,pts,project,poly,ctx=g){
 ctx.save();if(poly(pts.map(p=>project(...p)),grassColors(grassCurrent())[0])!==false){ctx.clip();for(const {pts:shape,col} of grassGeometry(bounds,grassCurrent(),grassBounds(pts)).shapes)poly(shape.map(p=>project(...p)),col);}ctx.restore();
}


function fieldWhite(){return '#f5fff5';}
function fieldMarkTeam(){return $('fieldMarkColor').value==='team';}
function fieldMarkWidth(){return Number($('fieldMarkWidth').value)||2;}
function endEdge(a,b,gs){const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1;return gs.some(h=>Math.abs((-dy*Math.cos(h.angle)+dx*Math.sin(h.angle))/d)>.7071);}
function drawSplitBorder(verts,gs,n2){
 const angle=arenaRotation(),co=Math.cos(angle),si=Math.sin(angle),pt=([x,y])=>[cx+x*co-y*si,cy+x*si+y*co],edges=verts.map((p,i)=>[pt(p),pt(verts[(i+1)%verts.length])]);
 for(const end of [false,true]){
 const path=()=>{g.beginPath();for(const [a,b] of edges)if(endEdge(a,b,gs)===end){g.moveTo(...a);g.lineTo(...b);}};
 if(!end&&$('fieldSideNeon').checked){if(n2)n2Wall(path);else paintNeonWall(path);}
 else{g.save();g.strokeStyle=fieldWhite();g.shadowBlur=0;g.lineWidth=fieldMarkWidth()+.5;g.lineCap='round';path();g.stroke();g.restore();}
 }
}
function goalBarOverlap(b,h,w,L,D=72){
 const z=b.z||0,rad=b.rad*(1+Math.min(.18,z/500)),q=local({x:b.x,y:b.y-z*.38},h);
 return z<Math.max(72,2*b.rad+8)&&Math.abs(q.u)<=w+rad+3&&q.v>=L-rad-3&&q.v<=L+D+rad+3;
}
function drawOverheadBar(h,w,L){const a=world(-w,L,h),b=world(w,L,h);g.save();g.globalAlpha=1;g.shadowBlur=0;g.lineCap='round';g.strokeStyle='#eaf5ed';g.lineWidth=4;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.strokeStyle='#ffffff';g.lineWidth=2;g.stroke();g.restore();}


// V12.16.5: extend mowing coordinates onto the replay-only perimeter floor.
function replayGrassExtent(bounds,goals,angle,flex=1){
 const pad=Math.max(100,72+24*Math.max(0,flex-1)+18),extent=[bounds[0]-pad,bounds[1]-pad,bounds[2]+pad,bounds[3]+pad];
 for(const h of goals){for(const [x,y] of goalTurfLocal(h,h.w,h.L,angle,72+24*Math.max(0,flex-1))){extent[0]=Math.min(extent[0],x);extent[1]=Math.min(extent[1],y);extent[2]=Math.max(extent[2],x);extent[3]=Math.max(extent[3],y);}}
 return extent;
}
function projectReplayGrass(bounds,goals,angle,project,poly){
 const t=grassCurrent(),extent=replayGrassExtent(bounds,goals,angle,opt.netFlex??1);
 for(const {pts,col} of grassGeometry(bounds,t,extent).shapes)poly(pts.map(p=>project(...p)),col);
}

function initGrass(){for(const id of GRASS_CONTROLS)$(id).onchange=()=>{if($('settingsPanel').hidden)return;grassReset();draw();};grassStatus();}
function drawGrassAnnouncement(now){if(!grassMatch||now>=grassAnnounceUntil||goalAnim||setPiece||finalCoast)return;const V=visibleArenaHeight(),y=cy+V/2-28,w=Math.min(c.width*.82,480);g.save();g.globalAlpha=Math.min(1,Math.max(0,(grassAnnounceUntil-now)/450));g.fillStyle='#06141be8';g.fillRect(cx-w/2,y-24,w,25);g.fillStyle='#ddfbe3';g.textAlign='center';g.textBaseline='middle';g.font='600 13px system-ui';g.fillText('GRAMADO · '+grassLabel(),cx,y-11,w-12);g.restore();}

const $=id=>document.getElementById(id),c=$('field');let g=c.getContext('2d');g.imageSmoothingEnabled=true;try{g.imageSmoothingQuality='high';}catch(e){}const cx=c.width/2,cy=c.height/2,R=275;let r=23,half=34,postY=cy+Math.sqrt(R*R-half*half),bottom=postY+64,football=false,teamSize=1,shooter=null,lastTouch=null,previousTouch=null,lastFieldTouch=null,lastFieldTouchByTeam=[null,null];const colors=['#2478ee','#e94b51'],imgs=[null,null];let logo=null,balls=[],scores=[0,0],running=false,started=0,last=0,elapsed=0,halfDone=false,flashUntil=0,kickUntil=0;const speed=490, GOAL_ANIM_MS=2000, RESTART_MS=2000;let obstaclePhase=0;const OBSTACLE_RATE=1.35;let restartUntil=0,sidesSwapped=false,kickoff=null,firstHalfTeam=0,extraFirstTeam=0;const sideSign=i=>(i===1?1:-1)*(sidesSwapped?-1:1);let names=['Time Azul','Time Vermelho'];
function matchBallRadius(){return Number($('ballSize').value)/2;}
function neutralKick(b){setPieceShot=null;narrationPasses.delete(b);clearanceNarrations.delete(b);if(typeof stats!=="undefined"&&stats){stats.last=stats.previous=null;}b.z=0;b.vz=0;b.forcedAir=false;b.trap=null;b.trapCooldown=0;const a=Math.random()*Math.PI*2;b.vx=Math.cos(a)*speed*.55;b.vy=Math.sin(a)*speed*.55;b.still=0;shooter=null;lastTouch=previousTouch=lastFieldTouch=null;lastFieldTouchByTeam=[null,null];}
function spawn(){setPieceShot=null;clearDefensiveCoverage();kickoff=null;if(typeof frames!=="undefined")frames=[];if(totoMode()){spawnToto();return}balls=[];const count=football?teamSize:($('classicTeamSize').value==='2'?2:1);const numsByCount={1:[9],2:[9,10],3:[9,10,7],7:[9,10,7,11,8,6,5]};const formations={1:[[0,0]],2:[[0,-56],[0,56]],3:[[0,-96],[0,0],[0,96]],7:[[-70,-138],[-70,0],[-70,138],[20,-180],[20,-60],[20,60],[20,180]]};for(let i=0;i<2;i++){for(let k=0;k<count;k++){let a=Math.random()*Math.PI*2;let x,y;if(football){const pos=(formations[count]||formations[1])[k]||[0,(k-(count-1)/2)*90];x=cx+sideSign(i)*(110+pos[0]);y=cy+(rectangular()?pos[1]/180*Math.min(180,RY-r-4):pos[1]);}else{x=cx+sideSign(i)*(count===1?85:110);y=cy+(count===1?(i?30:-40):(k-(count-1)/2)*115);}const ang=arenaRotation(),dx=x-cx,dy=y-cy;x=cx+dx*Math.cos(ang)-dy*Math.sin(ang);y=cy+dx*Math.sin(ang)+dy*Math.cos(ang);balls.push({x,y,vx:Math.cos(a)*speed*(football?1:.65),vy:Math.sin(a)*speed*(football?1:.65),i,uid:i*20+k,number:(numsByCount[count]||numsByCount[1])[k]??(20+k),rad:r,mass:1});}}if(football){if($('matchKeepers').checked){for(const h of goals()){const k={i:h.owner,uid:60+h.owner,number:1,rad:Number($('matchKeeperSize').value)/2,mass:Infinity,keeper:true,phase:Math.random()*Math.PI*2,vx:0,vy:0};positionKeeper(k,0);balls.push(k);}}const ball={x:cx,y:cy,vx:0,vy:0,i:2,rad:matchBallRadius(),mass:ballMass(),angle:0,omega:0,still:0};balls.push(ball);neutralKick(ball);}shooter=null;lastTouch=previousTouch=lastFieldTouch=null;lastFieldTouchByTeam=[null,null];}
function updateScore(){scores.forEach((s,i)=>{$('score'+i).textContent=s;let el=$('summaryScore'+i);if(el)el.textContent=s;})}
function reset(){$('events').innerHTML='<div class="empty">Nenhum gol registrado.</div>';running=false;elapsed=0;halfDone=false;flashUntil=0;kickUntil=0;scores=[0,0];spawn();updateScore();$('phase').textContent='PRÉ-JOGO';$('clock').textContent='00:00';$('bar').style.width='0%';setRing(0);$('notice').textContent='Tudo pronto para começar';$('start').disabled=false;$('goalWidth').disabled=false;$('playerSize').disabled=false;$('mode').disabled=false;$('teamSize').disabled=!football;closeSummaryModal();draw()}
$('reset').onclick=reset;$('start').onclick=()=>{reset();running=true;started=performance.now();last=started;$('start').disabled=true;$('goalWidth').disabled=true;$('playerSize').disabled=true;$('mode').disabled=true;$('teamSize').disabled=true;$('notice').textContent='Bola em jogo!'};
function trimAlpha(im){const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;const ctx=cv.getContext('2d');ctx.drawImage(im,0,0);const {data}=ctx.getImageData(0,0,cv.width,cv.height);let l=cv.width,t=cv.height,rr=-1,bb=-1;for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(data[(y*cv.width+x)*4+3]>8){l=Math.min(l,x);t=Math.min(t,y);rr=Math.max(rr,x);bb=Math.max(bb,y)}if(rr<0|| (l===0&&t===0&&rr===cv.width-1&&bb===cv.height-1))return im;const out=document.createElement('canvas');out.width=rr-l+1;out.height=bb-t+1;out.getContext('2d').drawImage(cv,l,t,out.width,out.height,0,0,out.width,out.height);return out;}
const imageLoadEpoch=new WeakMap();
function invalidateImageLoad(input){imageLoadEpoch.set(input,(imageLoadEpoch.get(input)||0)+1);input.value='';}
function load(input,cb){input.onchange=()=>{const token=(imageLoadEpoch.get(input)||0)+1;imageLoadEpoch.set(input,token);const f=input.files[0];if(!f)return;const u=URL.createObjectURL(f),im=new Image(),current=()=>imageLoadEpoch.get(input)===token;im.onload=()=>{try{if(current()){cb(im,current);draw();}}finally{URL.revokeObjectURL(u);}};im.onerror=()=>{URL.revokeObjectURL(u);if(current())$('notice').textContent='Imagem inválida';};im.src=u;};}
// V10.2: fit the actual alpha silhouette inside a circle, preserving aspect ratio.
const crestFitCache=new WeakMap();
function fittedCrest(im){
 let cached=crestFitCache.get(im);if(cached)return cached;
 const w=im.naturalWidth||im.width,h=im.naturalHeight||im.height;
 const sample=document.createElement('canvas'),ratio=Math.min(1,512/Math.max(w,h));sample.width=Math.max(1,Math.round(w*ratio));sample.height=Math.max(1,Math.round(h*ratio));
 const ctx=sample.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0,sample.width,sample.height);
 const sw=sample.width,sh=sample.height;let x0=sw,y0=sh,x1=-1,y1=-1,alpha;
 try{alpha=ctx.getImageData(0,0,sw,sh).data;}catch(e){}
 if(alpha)for(let y=0;y<sh;y++)for(let x=0;x<sw;x++)if(alpha[(y*sw+x)*4+3]>8){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 if(x1<0){x0=0;y0=0;x1=sw-1;y1=sh-1;}
 const mx=(x0+x1+1)/2,my=(y0+y1+1)/2;let radius=0;
 if(alpha)for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)if(alpha[(y*sw+x)*4+3]>8)radius=Math.max(radius,Math.hypot(Math.abs(x+.5-mx)+.5,Math.abs(y+.5-my)+.5));
 if(!radius)radius=Math.hypot(sw,sh)/2;
 const out=document.createElement('canvas');out.width=out.height=512;const k=248/(radius+1);out.getContext('2d').drawImage(im,256-mx*k,256-my*k,sw*k,sh*k);
 cached={canvas:out,url:null};crestFitCache.set(im,cached);return cached;
}
function crestClone(im){const fit=fittedCrest(im);const el=new Image();el.alt='';el.src=fit.url||(fit.url=fit.canvas.toDataURL('image/png'));return el;}
function paintFittedCrest(ctx,im,x,y,diameter){const fit=fittedCrest(im).canvas;ctx.drawImage(fit,x-diameter/2,y-diameter/2,diameter,diameter);}
function setCrest(i,im){imgs[i]=im;let el=$('crest'+i);el.classList.add('has-image');el.replaceChildren(crestClone(im));}
for(let i=0;i<2;i++){ $('team'+i).oninput=e=>{names[i]=e.target.value||('Time '+(i+1));$('name'+i).textContent=names[i]};load($('file'+i),(im,current)=>{const cropped=trimAlpha(im);if(cropped!==im){im=new Image();im.onload=()=>{if(current()){setCrest(i,im);draw();}};im.src=cropped.toDataURL('image/png');}else setCrest(i,im);});}load($('logo'),im=>logo=im);
function settings(){football=$('mode').value==='football'||$('mode').value==='toto';teamSize=[1,2,3,7].includes(Number($('teamSize').value))?Number($('teamSize').value):1;const rectMode=$('arenaShape').value!=='circle'&&$('mode').value!=='penalty';if(rectMode)$('classicGoals').value='2';$('classicGoals').disabled=$('mode').value!=='classic'||rectMode;$('sizeHelp').textContent=football?(`${teamSize===7?'7 × 7 — quatorze jogadores':teamSize+' × '+teamSize+' — '+(teamSize*2)+' jogadores'}${$('matchKeepers').checked?' + 2 goleiros':''} e uma bola, com colisões entre todos.`):'Disponível no modo futebol.';r=Number($('playerSize').value)/2;$('playerValue').textContent=r*2;$('ballValue').textContent=Number($('ballSize').value);$('matchKeeperValue').textContent=$('matchKeeperSpeed').value;$('matchKeeperSizeValue').textContent=$('matchKeeperSize').value;const minGoal=totoMode()?Math.max(110,Number($('totoBall').value)*2+10):$('mode').value==='football'?Math.max(54,Number($('ballSize').value)+8,$('matchKeepers').checked?Number($('matchKeeperSize').value)+2*Number($('ballSize').value)+8:0):Math.max(54,r*2+8);$('goalWidth').max=totoMode()?220:180;$('goalWidth').min=minGoal;if(Number($('goalWidth').value)<minGoal)$('goalWidth').value=minGoal;half=Number($('goalWidth').value)/2;postY=cy+Math.sqrt(R*R-half*half);bottom=postY+64;$('goalValue').textContent=half*2;$('modeHelp').textContent=football?'Dois gols opostos, um por equipe. Somente a bola independente pontua.':'Cada jogador pontua ao entrar no gol.';$('rule').textContent=football?'As equipes trocam de lado a cada tempo; o placar mantém a ordem original. Gol contra favorece o adversário, conforme a regra selecionada. Rebotes válidos; sem toque de jogador não há gol.':'Cada jogador pontua ao atravessar o gol.';if(rectMode&&$('mode').value==='classic'){$('modeHelp').textContent='No campo retangular, o modo clássico usa sempre dois gols individuais.';$('rule').textContent='No campo retangular, somente entrar no gol adversário marca ponto.';}reset()}
$('playerSize').oninput=settings;$('ballSize').oninput=settings;$('goalWidth').oninput=settings;$('mode').onchange=settings;$('teamSize').onchange=settings;$('classicTeamSize').onchange=()=>settings();
// Impulso tangencial de atrito em uma bola contra uma superfície fixa.
function spinWall(b,nx,ny){if(b.i!==2)return;narrationPasses.delete(b);let tx=-ny,ty=nx,slip=b.vx*tx+b.vy*ty-b.omega*b.rad;let impulse=-slip*b.mass*.16;b.vx+=impulse*tx/b.mass;b.vy+=impulse*ty/b.mass;b.omega-=impulse*b.rad/(.4*b.mass*b.rad*b.rad);}
function spinPair(a,b,nx,ny,normalImpulse){if(b.i!==2)return;let tx=-ny,ty=nx,I=.4*b.mass*b.rad*b.rad;let slip=(b.vx-a.vx)*tx+(b.vy-a.vy)*ty-b.omega*b.rad;let jt=-slip/(1/a.mass+1/b.mass+b.rad*b.rad/I);let cap=.24*normalImpulse;jt=Math.max(-cap,Math.min(cap,jt));a.vx-=jt*tx/a.mass;a.vy-=jt*ty/a.mass;b.vx+=jt*tx/b.mass;b.vy+=jt*ty/b.mass;b.omega-=jt*b.rad/I;}

function collidePoint(b,x,y,rad){let dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy);if(d<rad){let nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;b.x=x+nx*rad;b.y=y+ny*rad;let w=rotationRate(),svx=-w*(y-cy),svy=w*(x-cx);let dot=(b.vx-svx)*nx+(b.vy-svy)*ny;if(dot<0){b.vx-=svx;b.vy-=svy;b.vx-=(1+wallElastic(b))*dot*nx;b.vy-=(1+wallElastic(b))*dot*ny;spinWall(b,nx,ny);impactEvent(b,Math.abs(dot),true);b.vx+=svx;b.vy+=svy}}}
// Coordenadas locais: u ao longo da boca, v para fora da arena.
let RX=250, RY=190,widePitch=false;
function pitchDimensions(){const isToto=totoMode(),isRect=isToto||($('arenaShape').value==='rect'&&$('mode').value!=='penalty'),choice=$('fieldProportion').value;const wide=isRect&&(choice==='wide'||(choice==='auto'&&mobileLayout.matches&&landscapeLayout.matches));return {wide,x:wide?300:isToto?285:(mobileLayout.matches&&isRect?292:250),y:wide?168:isToto?220:(mobileLayout.matches&&isRect?224:190)};}
function applyPitchDimensions(){const d=pitchDimensions();RX=d.x;RY=d.y;widePitch=d.wide;}
function rectangular(){return (totoMode()||$('arenaShape').value==='rect')&&$('mode').value!=='penalty'&&!['pen','penEnd'].includes(stage)}
function goalLine(h){if(customArena())return customGoalLine(h);return rectangular()?(twoGoals()?RX:RY):postY-cy;}
function arenaPoint(x,y){let a=arenaRotation(),co=Math.cos(a),si=Math.sin(a);return {x:x*co+y*si,y:-x*si+y*co}}
function reflectRect(b,nx,ny,px,py){let a=arenaRotation(),co=Math.cos(a),si=Math.sin(a);let wx=nx*co-ny*si,wy=nx*si+ny*co;let x=px*co-py*si,y=px*si+py*co;let rate=rotationRate(),sx=-rate*y,sy=rate*x;let dot=(b.vx-sx)*wx+(b.vy-sy)*wy;if(dot>0){b.vx-=(1+wallElastic(b))*dot*wx;b.vy-=(1+wallElastic(b))*dot*wy;spinWall(b,-wx,-wy);if(!football||b.i===2)audioEvent("wall",dot)}}
function rectangleBoundary(b){let p=arenaPoint(b.x-cx,b.y-cy),q=b.rad,gs=allowedGoals(b);
for(const axis of ['x','y']){let other=axis==='x'?'y':'x',limit=axis==='x'?RX:RY,sign=Math.sign(p[axis])||1;
 if(Math.abs(p[axis])>limit-q){let opening=gs.some(h=>{let z=local(b,h);return Math.abs(goalLine(h)-limit)<.01&&z.v>0&&Math.abs(z.u)<half&&Math.abs(p[other])<half});if(!opening){p[axis]=sign*(limit-q);reflectRect(b,axis==='x'?sign:0,axis==='y'?sign:0,axis==='x'?sign*limit:p.x,axis==='y'?sign*limit:p.y)}}}
let a=arenaRotation(),co=Math.cos(a),si=Math.sin(a);b.x=cx+p.x*co-p.y*si;b.y=cy+p.x*si+p.y*co;
for(const h of gs){let L=goalLine(h);for(const sign of [-1,1]){let p=world(sign*half,L,h);collidePoint(b,p.x,p.y,q+2);let v=local(b,h).v;if(v>L&&v<L+64){p=world(sign*half,v,h);collidePoint(b,p.x,p.y,q+2)}}}}
function twoGoals(){return $('mode').value!=='penalty'&&(football||rectangular()||customArena()||$('classicGoals').value==='2')&&!['pen','penEnd'].includes(stage)}
function allowedGoals(b){return football?(b.i===2?goals():[]):goals().filter(h=>h.owner===null||h.owner!==b.i);}
function registerTouch(a){kickoff=null;if(lastTouch?.uid!==a.uid){previousTouch=lastTouch;lastTouch={uid:a.uid,team:a.i,number:a.number};}if(!a.keeper){lastFieldTouch={uid:a.uid,team:a.i,number:a.number};if(a.i===0||a.i===1)lastFieldTouchByTeam[a.i]=lastFieldTouch;}shooter=a.i;}
function validOwnGoal(actor){return $('ownEnabled').checked&&(!$('strictOwn').checked||(lastTouch!==null&&previousTouch!==null&&lastTouch.team===actor&&previousTouch.team===actor&&lastTouch.uid!==previousTouch.uid));}
function goals(){let a=arenaRotation();return twoGoals()?[{owner:sidesSwapped?1:0,angle:Math.PI+a},{owner:sidesSwapped?0:1,angle:a}]:[{owner:null,angle:Math.PI/2+a}]}
function local(b,h){let x=b.x-cx,y=b.y-cy,co=Math.cos(h.angle),si=Math.sin(h.angle);return {u:-x*si+y*co,v:x*co+y*si}}
function world(u,v,h){let co=Math.cos(h.angle),si=Math.sin(h.angle);return {x:cx+v*co-u*si,y:cy+v*si+u*co}}
function boundary(b){fieldBoundary(b);collideClassicObstacles(b);}
function fieldBoundary(b){if(b.i===2&&highGoalBounce(b))return;if(customArena()){polygonBoundary(b);return}if(rectangular()){rectangleBoundary(b);return}let dx=b.x-cx,dy=b.y-cy,d=Math.hypot(dx,dy),q=b.rad,L=postY-cy;let gs=allowedGoals(b);let opening=gs.some(h=>{let p=local(b,h);return p.v>0&&Math.abs(p.u)<half});if(!opening&&d>R-q){let nx=dx/d,ny=dy/d;b.x=cx+nx*(R-q);b.y=cy+ny*(R-q);let dot=b.vx*nx+b.vy*ny;if(dot>0){b.vx-=(1+wallElastic(b))*dot*nx;b.vy-=(1+wallElastic(b))*dot*ny;spinWall(b,-nx,-ny);if(!football||b.i===2)audioEvent("wall",dot)}}for(const h of gs){for(const sign of [-1,1]){let p=world(sign*half,L,h);collidePoint(b,p.x,p.y,q+2);let v=local(b,h).v;if(v>L&&v<L+64){p=world(sign*half,v,h);collidePoint(b,p.x,p.y,q+2)}}}}
function recordGoal(who,own,actor,number,scoredBall){goalStats(who,own,actor,number,scoredBall);let root=$('events');if(root.querySelector('.empty'))root.replaceChildren();let row=document.createElement('div');row.className='event';let crest=document.createElement('div');crest.className='event-crest';crest.style.background=colors[who];if(neonLayout())neonDecorateCrest(crest,who);if(imgs[who]){crest.classList.add('has-image');crest.append(crestClone(imgs[who]))}else if(!neonLayout())crest.textContent=who?'B':'A';let info=document.createElement('div');info.className='event-info';let title=document.createElement('strong');title.textContent=(own?'Gol contra':'Gol')+(number!=null?' • Camisa '+number:'');if(own)title.className='own';let detail=document.createElement('small');detail.textContent=own?names[who]+' • contra de '+names[actor]:names[who];info.append(title,detail);let time=document.createElement('span');time.className='event-time';time.textContent=$('clock').textContent;row.append(crest,info,time);root.append(row);root.scrollTop=root.scrollHeight;}
function scoredGoal(b){if(football&&b.i!==2)return null;return allowedGoals(b).find(h=>{let p=local(b,h);return p.v-b.rad>goalLine(h)&&Math.abs(p.u)<=half-b.rad&&goalHeightOK(b)})||null}
// V8.1: camera attribution is independent of goal attribution and scoring rules.
function selectReplayShooter(src,h,scoringTeam){
 if(src.i!==2)return {uid:src.uid,team:src.i,number:src.number};
 // Never select the defending player or keeper just because they deflected the ball.
 const candidates=balls.filter(p=>p.i===scoringTeam&&!p.keeper);
 const touch=lastFieldTouchByTeam[scoringTeam];
 if(touch&&candidates.some(p=>p.uid===touch.uid))return {...touch};
 // No contact by the beneficiary: use its nearest outfield player at goal time.
 // Prefer the more advanced player if distances are equal; keep the chosen UID throughout the replay.
 const distance=p=>Math.hypot(p.x-src.x,p.y-src.y);
 const p=candidates.sort((a,b)=>distance(a)-distance(b)||local(b,h).v-local(a,h).v||a.uid-b.uid)[0];
 return p?{uid:p.uid,team:p.i,number:p.number}:null;
}
function startGoalAnimation(src,h,now,index){
  const q=local(src,h), L=goalLine(h), duration=GOAL_ANIM_MS;
  const goalIndex=goals().findIndex(k=>k.angle===h.angle);
  const classic=src.i!==2;
  const replayShooter=selectReplayShooter(src,h,index);
  playerSphereFlush();neonTraceScene();
  beginReplay(src,now,{goalAngle:h.angle,goalIndex,scoringTeam:index,classic,focusUid:classic?src.uid:null,shooterUid:replayShooter?.uid??null,shooterTeam:replayShooter?.team??index,shooterNumber:replayShooter?.number??null});
  const sideLimit=Math.max(0,half-src.rad-2), depth=Math.max(72,2*src.rad+6), frontLimit=L-src.rad*1.25;
  goalAnim={obj:{...src}, angle:h.angle, start:now, netEnd:now+duration, end:now+duration, depth, sideLimit, frontLimit, goalIndex,scoringTeam:index};
  if(classic){
    goalAnim.obj.z=0;goalAnim.obj.vz=0;
    const lateral=clip(q.u,-sideLimit,sideLimit),pos=world(lateral,L+src.rad+4,h);
    goalAnim.obj.x=pos.x;goalAnim.obj.y=pos.y;
    goalWaves.push({index:goalIndex,u:-lateral,at:now,strength:netVisualStrength(Math.hypot(src.vx,src.vy),6,14,.018),duration});
  }else{
    // The goal line is an event, not an impact. Preserve all six motion components.
    goalAnim.obj=snapBall(src);goalAnim.obj.z=src.z||0;goalAnim.obj.vz=src.vz||0;
    goalAnim.netWidth=half;goalAnim.netCable=$('sideGoalModel').value==='cable';
  }
  balls=balls.filter(b=>b!==src);
  // Passive post-goal braking uses the same curve as the final whistle.
  // Keep the live motion state out of replay snapshots (which spread goalAnim).
  Object.defineProperty(goalAnim,'coast',{value:createCoast(now,false,totoMode(),0,'goal'),enumerable:false});
  if(neonLayout())neonTrace(goalAnim.obj);
  if(!classic&&replay){captureReplayGoal(now);lastFrame=now;}
}
// V12.5: one referee whistle per post-goal restart, inside the existing pause.
let restartWhistle=null;
function prepareGoalRestart(now){const who=goalAnim?.scoringTeam;goalAnim=null;replay=null;goalWaves=[];kickUntil=0;flashUntil=0;spawn();if(football&&(who===0||who===1))setupKickoff(1-who);restartUntil=now+RESTART_MS;restartWhistle=opt.sound&&Number($('audioWhistle').value)>0&&Number($('volume').value)>0?{due:now+Math.max(0,RESTART_MS-ArenaAudio.whistleDuration*1000),started:false,done:false}:null;$('notice').textContent=kickoff?'Saída de bola: '+names[kickoff.team]:'O jogo vai recomeçar...';}
function updateRestartWhistle(now){const pending=restartWhistle;if(!pending||!restartUntil)return;if(!pending.started&&now>=pending.due){pending.started=true;ArenaAudio.boundary('restart',()=>{},()=>{if(restartWhistle===pending)pending.done=true;});}if(!pending.done&&now>=restartUntil)restartUntil=now+1;if(pending.done&&now>=restartUntil)restartWhistle=null;}

// V9.5 — shared 3-D post-goal physics. z is the clearance under the sphere.
function goalNetSag(u,w,D,cable){const t=clip((Math.abs(u)/Math.max(1,w)-.56)/.44,0,1);return cable?Math.min(D*.22,w*.25)*(1-t*t*(3-2*t)):0;}
// V10.2 — independent normal restitution and recorded visual amplitude.
function netRestitution(surface='back'){const base=opt.netElastic??.24;return clip(base*({back:1,side:28/24,roof:30/24}[surface]??1),0,.8);}
function netVisualStrength(speed,min,max,scale){return clip(speed*scale,min,max)*(opt.netFlex??1);}
function netBallResting(b){return (b.z||0)===0&&Math.abs(b.vz||0)<.01&&Math.hypot(b.vx,b.vy)<.01&&Math.hypot(b.rollX||0,b.rollY||0,b.omega||0)<.01;}
function stepBallInNet(b,h,L,w,D,cable,dt,onContact){
 const co=Math.cos(h.angle),si=Math.sin(h.angle),r=b.rad,gh=Math.max(72,2*r+8);
 const airborne=(b.z||0)>0||(b.vz||0)>0;
 // Keep the same gravity as the match, with stronger resistance on the turf/net.
 const drag=Math.exp(-(airborne?.24:3.8)*dt);
 let vu=(-b.vx*si+b.vy*co)*drag,vv=(b.vx*co+b.vy*si)*drag;
 let z=b.z||0,vz=b.vz||0,p=local(b,h),u=p.u+vu*dt,v=p.v+vv*dt;
 if(airborne){z+=vz*dt-325*dt*dt;vz-=650*dt;}
 const contacts=[];
 const hit=(surface,speed)=>{if(speed>3)contacts.push({surface,u,v,z:z+r,speed});};
 const side=Math.max(0,w-r),back=L+D-goalNetSag(u,w,D,cable)-r;
 if(v>=L-r&&Math.abs(u)>side){u=Math.sign(u)*side;if(u*vu>0){hit('side',Math.abs(vu));vu*=-netRestitution('side');vv*=.72;vz*=.8;}}
 if(v>back&&Math.abs(u)<=w){v=back;if(vv>0){hit('back',vv);vv*=-netRestitution('back');vu*=.72;vz*=.78;}}
 // The upper net is a surface as well; an upward shot can strike it.
 if(v>=L){const depth=clip((v-L)/Math.max(1,D-goalNetSag(u,w,D,cable)),0,1),roof=gh-(cable?Math.min(8,w*.10)*(1-(u/w)**2)*depth:0),cap=Math.max(0,roof-2*r);
   if(z>cap){z=cap;if(vz>0){hit('roof',vz);vz*=-netRestitution('roof');vu*=.82;vv*=.82;}}
 }
 if(z<=0){if((b.z||0)>0&&vz<-20)audioEvent('bounce',-vz);z=0;if(vz<-45){vz=-vz*.38;vu*=.80;vv*=.80;}else vz=0;}
 // Allow a genuine rebound out of the mouth, then let the ball roll to rest.
 b.x=world(u,v,h).x;b.y=world(u,v,h).y;b.vx=vv*co-vu*si;b.vy=vv*si+vu*co;b.z=z;b.vz=vz;
 b.omega=(b.omega||0)*Math.exp(-(z>0?1.2:4.8)*dt);
 if(!z&&!vz&&Math.hypot(b.vx,b.vy)<3){b.vx=b.vy=0;}
 b.angle=(b.angle||0)+b.omega*dt;advanceBallRoll(b,dt,z>0||vz>0);
 if(!z&&!vz&&!b.vx&&!b.vy&&Math.hypot(b.rollX||0,b.rollY||0,b.omega||0)<.18){b.rollX=b.rollY=b.omega=0;}
 for(const contact of contacts)onContact(contact);
}
function tickGoalAnimation(now,dt){
  if(!goalAnim)return false;
  const A=goalAnim,o=A.obj,h={angle:A.angle},L=goalLine(h),co=Math.cos(h.angle),si=Math.sin(h.angle);
 if(A.netDone){if(now>=A.end){prepareGoalRestart(now);return false;}return true;}
 if(A.coast&&A.coast.elapsed<FINAL_COAST_MS/1000)tickFinalCoast(now,A.coast);
 const physical=o.i===2;
 dt=Math.min(dt,Math.max(0,(now-A.start)/1000));
 if(!physical)dt=Math.min(dt,Math.max(0,(A.netEnd-Math.max(A.start,now-dt*1000))/1000));
  const n=Math.max(1,Math.ceil(dt/.0025)),step=dt/n;
  for(let j=0;j<n;j++){
    if(physical){
      const at=now-dt*1000+(j+1)*step*1000;
      stepBallInNet(o,h,L,A.netWidth,A.depth,A.netCable,step,contact=>{
        audioEvent('net',contact.speed);goalWaves.push({index:A.goalIndex,u:-contact.u,z:contact.z,surface:contact.surface,at,strength:netVisualStrength(contact.speed,5,14,.028),duration:1100});
        if(replay&&at>replay.frames.at(-1).time)captureReplayGoal(at);
      });
      continue;
    }
    const drag=Math.exp(-2.2*step);
    let vu=(-o.vx*si+o.vy*co)*drag,vv=(o.vx*co+o.vy*si)*drag;
    let p=local(o,h),u=p.u+vu*step,v=p.v+vv*step;
    const back=L+A.depth-o.rad-2,front=A.frontLimit??(L-o.rad*.8);
    if(Math.abs(u)>A.sideLimit){u=Math.sign(u)*A.sideLimit;if(u*vu>0){goalWaves.push({index:A.goalIndex,u:-u,surface:'side',at:now,strength:netVisualStrength(Math.abs(vu),5,14,.028),duration:1100});vu*=-netRestitution('side');}}
    if(v<front){if(vv<0)vv*=.93; if(v<front-o.rad*2.2){v=front-o.rad*2.2; vv=Math.abs(vv)*.14;}}
    if(v>back){v=back;if(vv>0){audioEvent("net",vv);goalWaves.push({index:A.goalIndex,u:-u,at:now,strength:netVisualStrength(vv,5,14,.028),duration:Math.max(1,A.netEnd-now)});vv*=-netRestitution('back');vu*=.72;}}
    const oldX=o.x,oldY=o.y,oldVX=o.vx,oldVY=o.vy,pos=world(u,v,h);o.x=pos.x;o.y=pos.y;o.vx=vv*co-vu*si;o.vy=vv*si+vu*co;
    o.z=0;o.vz=0;o.omega=(o.omega||0)*Math.exp(-2.6*step);o.angle=(o.angle||0)+o.omega*step;if(o.i===2)advanceBallRoll(o,step);else {playerSphereAdvance(o,o.x-oldX,o.y-oldY,step,oldVX,oldVY);if(neonLayout())neonTrace(o,step);}
  }
  const done=now>=A.netEnd&&(!physical||netBallResting(o));
  if(replay&&(now-lastFrame>=(matchExclusiveReplay()?16:40)||done)){lastFrame=now;const at=physical?now:Math.min(now,A.netEnd);if(at>replay.frames.at(-1).time)captureReplayGoal(at);}
  if(done){A.netDone=true;if(replay){A.end=Infinity;const saved=replay;ArenaAudio.replayIntro(()=>{if(goalAnim!==A||replay!==saved)return;const t=performance.now();replay.start=t;A.end=t+replayTotalDuration(replay.frames,REPLAY_MS);});}else{A.end=Infinity;ArenaAudio.afterGoalNarration(()=>{if(goalAnim===A)A.end=performance.now();});}}
  if(A.netDone&&now>=A.end){prepareGoalRestart(now);return false;}
  return true;
}
// V12.15.1: reactive keeper can leave the line to clear a grounded slow ball.
function keeperClearEnabled(){return $('mode').value==='football'&&$('matchKeepers').checked&&$('reactKeeper').checked&&$('keeperAreaClear').checked;}
function keeperClearCandidate(k,b,h){
 return !!b&&keeperClearEnabled()&&refereeInside(b,h)&&refereeFieldPoint(b.x,b.y,b.rad)&&Math.hypot(b.vx||0,b.vy||0)<45&&(b.z||0)<2&&Math.abs(b.vz||0)<20&&(b.still||0)>=.18;
}
function keeperMoveToward(k,p,dt,max){
 const dx=p.x-k.x,dy=p.y-k.y,d=Math.hypot(dx,dy),step=Math.min(d,max*dt),f=d>1e-8?step/d:0;
 k.x+=dx*f;k.y+=dy*f;k.vx=dt>0?dx*f/dt:0;k.vy=dt>0?dy*f/dt:0;return d-step;
}
function keeperClearBall(k,b,h){clearanceNarrations.delete(b);
 const u=clip(-local(b,h).u*.35+(Math.random()-.5)*35,-65,65),aim=world(u,goalLine(h)-230,h);
 const dx=aim.x-b.x,dy=aim.y-b.y,d=Math.hypot(dx,dy)||1,power=clip(440*(opt.kickPower||1)*Math.sqrt(opt.keeperBoost||2),390,940);
 b.vx=dx/d*power;b.vy=dy/d*power;b.z=0;b.vz=opt.air&&Math.random()<.7?170+Math.random()*60:0;b.forcedAir=b.vz>0;b.omega=(Math.random()-.5)*7;b.still=0;b.trap=null;b.trapCooldown=.7;
 k.lastImpact=power;k.clearActive=false;k.clearReturning=true;k.clearDelay=.9;k.vx=k.vy=0;registerTouch(k);audioEvent('kick',power);flashUntil=performance.now()+750;$('notice').textContent='Goleiro afasta a bola!';
}
function positionKeeper(k,dt){
 const h=goals().find(h=>h.owner===k.i);if(!h)return;
 const span=Math.max(0,half-k.rad-3),max=Number($('matchKeeperSpeed').value);
 k.phase+=dt*max/Math.max(1,span);
 const u=keeperOffset(k,h,span,dt),v=goalLine(h)-k.rad-2,line=world(u,v,h);
 k.clearDelay=Math.max(0,(k.clearDelay||0)-dt);
 if(dt>0&&running&&!goalAnim&&!setPiece&&!finalCoast){
   const b=balls.find(p=>p.i===2),candidate=keeperClearCandidate(k,b,h);
   if(candidate&&!k.clearReturning&&!k.clearDelay)k.clearActive=true;
   if(k.clearActive){
     if(candidate){
       const gap=Math.hypot(k.x-b.x,k.y-b.y),contact=k.rad+b.rad+1;
       if(gap<=contact+.05){keeperClearBall(k,b,h);return;}
       const travel=Math.min(Math.max(0,gap-contact),max*1.12*dt),f=travel/gap;
       const target={x:k.x+(b.x-k.x)*f,y:k.y+(b.y-k.y)*f};
       if(refereeFieldPoint(target.x,target.y,k.rad)){keeperMoveToward(k,target,dt,max*1.12);return;}
     }
     k.clearActive=false;k.clearReturning=true;
   }
   if(k.clearReturning){
     if(keeperMoveToward(k,line,dt,max*1.25)>1)return;
     k.clearReturning=false;
   }
 }
 const co=Math.cos(h.angle),si=Math.sin(h.angle),vu=k.reactiveVelocity??span*Math.cos(k.phase)*max/Math.max(1,span),w=rotationRate();
 k.x=line.x;k.y=line.y;k.vx=-si*vu-w*(k.y-cy);k.vy=co*vu+w*(k.x-cx);
}
// Classic: build pace per rally and reward real closing-speed impacts; never change football/toto.
function classicTarget(p){return speed*Math.min(2.2,.65+Math.min(1,(p.classicAge||0)*.09)+(p.classicBoost||0));}
function classicDrive(p,dt){p.classicAge=(p.classicAge||0)+dt;const target=classicTarget(p),v=Math.hypot(p.vx,p.vy);if(v<1){const a=Math.random()*Math.PI*2;p.vx=Math.cos(a)*target*.65;p.vy=Math.sin(a)*target*.65;}else if(v<target){const k=Math.min(target,v+speed*.65*dt)/v;p.vx*=k;p.vy*=k;}}
function classicImpact(a,b,v){if(v<speed*.15)return;const gain=Math.min(.25,v/speed*.12);for(const p of [a,b])p.classicBoost=Math.min(.65,(p.classicBoost||0)+gain);}
function step(dt,now){if(stepKickoff(dt,now))return;if(totoMode()){stepToto(dt,now);return}arenaAngle=(arenaAngle+rotationRate()*dt)%(2*Math.PI);advanceClassicObstacles(dt);updateDefensiveCoverage(dt);for(const b of balls){if(b.keeper){positionKeeper(b,dt);continue;}if(b.i===2)ballDynamics(b,dt);else if(!football)classicDrive(b,dt);else playerDynamics(b,dt);b.x+=b.vx*dt;b.y+=b.vy*dt;if(b.i===2){b.omega=Math.max(-45,Math.min(45,b.omega))*Math.exp(-1.8*dt);if(Math.abs(b.omega)<.08)b.omega=0;b.angle=(b.angle+b.omega*dt)%(2*Math.PI);advanceBallRoll(b,dt);}boundary(b);if(b.i===2)checkClearanceNarration(b)}
for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){let a=balls[i],b=balls[j];if(a.keeper&&b.keeper)continue;if(b.i===2&&!canTouch(a,b))continue;let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),limit=a.rad+b.rad;if(d<limit){let nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0,ia=1/a.mass,ib=1/b.mass,p=(limit-d)/(ia+ib);a.x-=nx*p*ia;a.y-=ny*p*ia;b.x+=nx*p*ib;b.y+=ny*p*ib;let v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;if(v>0){if(refereeContact(a,b,nx,ny,v,now))return;const oldVz=b.vz||0;if(b.i===2)narrationBeforeContact(a,b);let impulse=(1+pairElastic())*v/(ia+ib);a.vx-=impulse*ia*nx;a.vy-=impulse*ia*ny;b.vx+=impulse*ib*nx;b.vy+=impulse*ib*ny;if(!football)classicImpact(a,b,v);if(b.i===2){spinPair(a,b,nx,ny,impulse);kickEffects(a,b,v);narrationAfterContact(a,b,oldVz);registerTouch(a)}}}}
for(const b of [...balls]){if(b.keeper)continue;boundary(b);let h=scoredGoal(b);if(h){let actor=football?shooter:b.i;let who=actor===null?null:h.owner!==null?1-h.owner:actor;let own=football&&h.owner!==null&&actor!==null&&actor===h.owner;const keeperDeflection=own&&lastTouch?.team===h.owner&&lastTouch?.number===1&&previousTouch?.team===1-h.owner;if(keeperDeflection){actor=1-h.owner;own=false;}let rejected=own&&!validOwnGoal(actor);if(rejected)who=null;if(who!==null){scores[who]++;updateScore();recordGoal(who,own,actor,football?(keeperDeflection?previousTouch?.number:lastTouch?.number):($('classicTeamSize').value==='2'?b.number:null),b);$('notice').textContent=(own?'GOL CONTRA! ':'GOL! ')+names[who];startGoalAnimation(b,h,now,who);}else{$('notice').textContent=rejected?($('ownEnabled').checked?'Gol contra anulado — falta toque de companheiro':'Gol contra anulado — regra desativada'):'Sem gol — nenhum jogador tocou na bola';spawn();}flashUntil=now+1100;kickUntil=now+(who===null?0:GOAL_ANIM_MS);return}if(Math.hypot(b.x-cx,b.y-cy)>(rectangular()?Math.hypot(RX,RY)+100:R+100)){spawn();return}let s=Math.hypot(b.vx,b.vy);if(b.i===2){if(releaseTrappedBall(b,dt,now))s=Math.hypot(b.vx,b.vy);b.still=(b.z||0)>0||b.vz>0?0:s<35?b.still+dt:0;if(b.still>=.65&&!(b.still<1.8&&balls.some(k=>k.keeper&&k.clearActive))){neutralKick(b);s=Math.hypot(b.vx,b.vy);}}if(football&&b.i!==2&&!advancedPlayers()&&s<speed*.7){if(s<1){b.vx=speed;b.vy=0}else{b.vx*=speed*.7/s;b.vy*=speed*.7/s}}let max=b.i===2?speed*2.4:!football?Math.min(speed*2.2,classicTarget(b)*1.2):speed*1.35*(b.sprinting?1.3:1);if(s>max){b.vx*=max/s;b.vy*=max/s}}}
function circle(x,y,rad){g.beginPath();g.arc(x,y,rad,0,Math.PI*2)}function imageInside(im,x,y,size){let f=size/Math.max(im.width,im.height);g.drawImage(im,x-im.width*f/2,y-im.height*f/2,im.width*f,im.height*f)}
// Orientation in world coordinates: rolling about horizontal axes plus contact-induced spin.
function advanceBallRoll(b,dt,freeSpin=false){
 const q=b.orientation||[1,0,0,0],r=Math.max(1,b.rad),a=1-Math.exp(-dt*22);
 if(freeSpin){b.rollX=(b.rollX||0)*Math.exp(-1.2*dt);b.rollY=(b.rollY||0)*Math.exp(-1.2*dt);}
 else{b.rollX=(b.rollX||0)+(-b.vy/r-(b.rollX||0))*a;b.rollY=(b.rollY||0)+(b.vx/r-(b.rollY||0))*a;}
 const x=b.rollX,y=b.rollY,z=b.omega||0,mag=Math.hypot(x,y,z);
 if(mag<.0001)return;
 const h=mag*dt/2,k=Math.sin(h)/mag,w=Math.cos(h),i=x*k,j=y*k,l=z*k;
 const [A,B,C,D]=q;
 const Q=[w*A-i*B-j*C-l*D,w*B+i*A+j*D-l*C,w*C-i*D+j*A+l*B,w*D+i*C-j*B+l*A];
 const n=Math.hypot(...Q);b.orientation=Q.map(v=>v/n);
}
// The classic 32-panel ball is a spherical projection of a truncated icosahedron.
let ballSurface=null,ballCustom=null,ballRequest=0,ballRaster=null;
function buildBallSurface(){
 const phi=(1+Math.sqrt(5))/2,vs=[];
 for(const a of [-1,1])for(const b of [-1,1])vs.push([0,a,b*phi],[a,b*phi,0],[b*phi,0,a]);
 const norm=v=>{const d=Math.hypot(...v);return v.map(x=>x/d)},dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
 const v=vs.map(norm),north=v[0],right=[1,0,0],down=[0,north[2],-north[1]];
 const orient=n=>[dot(n,right),dot(n,down),dot(n,north)];
 const adj=(a,b)=>dot(a,b)>.44&&dot(a,b)<.46;
 const pent=(2+1/Math.sqrt(5))/3;
 const faces=v.map(n=>({n:orient(n).map(x=>x/pent),black:true}));
 for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++)for(let k=j+1;k<v.length;k++)if(adj(v[i],v[j])&&adj(v[i],v[k])&&adj(v[j],v[k])){const n=norm(v[i].map((x,m)=>x+v[j][m]+v[k][m])),d=dot(n,v[i]);faces.push({n:orient(n).map(x=>x/d),black:false});}
 const W=512,H=256,data=new Uint8ClampedArray(W*H*3);
 for(let y=0;y<H;y++){const lat=Math.PI*((y+.5)/H-.5),sy=Math.sin(lat),c=Math.cos(lat);for(let x=0;x<W;x++){const lon=2*Math.PI*((x+.5)/W-.5),sx=c*Math.sin(lon),sz=c*Math.cos(lon);let best=-Infinity,second=-Infinity,black=false;for(const f of faces){const n=f.n,d=n[0]*sx+n[1]*sy+n[2]*sz;if(d>best){second=best;best=d;black=f.black;}else if(d>second)second=d;}
 const seam=Math.min(1,Math.max(0,(best-second)/.021)),grain=1.4*Math.sin(x*1.7+y*2.3),base=black?28:239,value=(base+grain)*(.69+.31*seam),p=(y*W+x)*3;data[p]=value;data[p+1]=value+(black?3:1);data[p+2]=value+(black?6:0);
 }}return {W,H,data};
}
function makeBallRaster(N=112){const cv=document.createElement('canvas');cv.width=cv.height=N;const ctx=cv.getContext('2d'),im=ctx.createImageData(N,N),points=[];
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=(i+.5-N/2)/(N/2-1),y=(j+.5-N/2)/(N/2-1),d=x*x+y*y;if(d>1.035)continue;const z=Math.sqrt(Math.max(0,1-d)),alpha=Math.min(1,Math.max(0,(1.025-Math.sqrt(d))*N/2));const lam=Math.max(0,-.43*x-.49*y+.758*z),light=.43+.57*lam,shine=18*Math.pow(Math.max(0,-.23*x-.27*y+.935*z),40);points.push({x,y,z,alpha,light,shine,p:(j*N+i)*4});}return {N,cv,ctx,im,points};}
let ballReplayRaster=null;
function renderBallSurface(b,basis=null,highDetail=false){
 if(!ballSurface)ballSurface=buildBallSurface();
 if(!ballRaster)ballRaster=makeBallRaster();
 if(highDetail&&!ballReplayRaster)ballReplayRaster=makeBallRaster(224);
 const {cv,ctx,im,points}=highDetail?ballReplayRaster:ballRaster,d=im.data,tex=ballCustom||ballSurface;
 const [w,x,y,z]=b.orientation||[1,0,0,0];
 // inverse quaternion rotation maps visible normals back onto the ball texture
 const m00=1-2*(y*y+z*z),m01=2*(x*y+w*z),m02=2*(x*z-w*y),m10=2*(x*y-w*z),m11=1-2*(x*x+z*z),m12=2*(y*z+w*x),m20=2*(x*z+w*y),m21=2*(y*z-w*x),m22=1-2*(x*x+y*y);
 // Convert screen-space sphere normals to world-space, then to material coordinates.
 const rows=[[m00,m01,m02],[m10,m11,m12],[m20,m21,m22]];
 const M=basis?rows.map(row=>basis.map(axis=>row[0]*axis[0]+row[1]*axis[1]+row[2]*axis[2])):rows;
 const [[a0,a1,a2],[b0,b1,b2],[c0,c1,c2]]=M;
 for(const p of points){const X=a0*p.x+a1*p.y+a2*p.z,Y=b0*p.x+b1*p.y+b2*p.z,Z=c0*p.x+c1*p.y+c2*p.z;let u,v;
 if(tex.disk){u=(X+1)/2;v=(Y+1)/2;}else{u=Math.atan2(X,Z)/(2*Math.PI)+.5;v=Math.asin(Math.max(-1,Math.min(1,Y)))/Math.PI+.5;}
 const ix=Math.max(0,Math.min(tex.W-1,Math.floor(u*tex.W))),iy=Math.max(0,Math.min(tex.H-1,Math.floor(v*tex.H))),idx=(iy*tex.W+ix)*3;
 for(let k=0;k<3;k++)d[p.p+k]=tex.data[idx+k]*p.light+p.shine;d[p.p+3]=255*p.alpha;
 }ctx.putImageData(im,0,0);return cv;
}
function drawFootball(b){
 const r=b.rad,cv=renderBallSurface(b);
 g.save();g.translate(b.x+r*.15,b.y+r*.67);g.scale(1,.46);let sh=g.createRadialGradient(0,0,0,0,0,r*1.23);sh.addColorStop(0,'#0007');sh.addColorStop(1,'#0000');g.fillStyle=sh;circle(0,0,r*1.23);g.fill();g.restore();
 const height=b.z||0,scale=1+Math.min(.18,height/500);g.drawImage(cv,b.x-r*scale,b.y-r*scale-height*.38,r*2*scale,r*2*scale);
}
function loadBallTexture(im){
 const ratio=im.naturalWidth/im.naturalHeight,panorama=ratio>=1.9&&ratio<=2.1;
 const cv=document.createElement('canvas'),ctx=cv.getContext('2d',{willReadFrequently:true});cv.width=panorama?512:384;cv.height=panorama?256:384;
 ctx.fillStyle='#eaeaea';ctx.fillRect(0,0,cv.width,cv.height);
 if(panorama)ctx.drawImage(im,0,0,cv.width,cv.height);else{const trimmed=trimAlpha(im),size=Math.min(trimmed.width,trimmed.height);ctx.drawImage(trimmed,(trimmed.width-size)/2,(trimmed.height-size)/2,size,size,0,0,cv.width,cv.height);}
 const rgba=ctx.getImageData(0,0,cv.width,cv.height).data,data=new Uint8ClampedArray(cv.width*cv.height*3);for(let i=0,j=0;i<rgba.length;i+=4,j+=3){data[j]=rgba[i];data[j+1]=rgba[i+1];data[j+2]=rgba[i+2];}ballCustom={W:cv.width,H:cv.height,data,disk:!panorama};
 $('ballStatus').textContent=panorama?'Imagem aplicada como textura panorâmica 360°.':'Imagem aplicada aos dois hemisférios da bola.';
}
function drawRectField(){g.save();g.translate(cx,cy);g.rotate(arenaRotation());paintGrass(grassRect(RX,RY));g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth();g.beginPath();g.moveTo(0,-RY);g.lineTo(0,RY);g.stroke();circle(0,0,54);g.stroke();circle(0,0,3);g.fillStyle='#ffffff88';g.fill();for(const sign of [-1,1]){let x=sign*RX;g.strokeRect(Math.min(x,x-sign*84),-110,84,220);g.strokeRect(Math.min(x,x-sign*32),-Math.min(100,half+13),32,Math.min(100,half+13)*2);circle(x-sign*61,0,3);g.fill();g.beginPath();g.arc(x-sign*61,0,45,sign===1?Math.PI*.67:-Math.PI*.33,sign===1?Math.PI*1.33:Math.PI*.33);g.stroke()}g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth()+.5;g.beginPath();function seg(x,y,X,Y){g.moveTo(x,y);g.lineTo(X,Y)}seg(-RX,-RY,RX,-RY);if(twoGoals()){seg(-RX,RY,RX,RY);for(const x of [-RX,RX]){seg(x,-RY,x,-half);seg(x,half,x,RY)}}else{seg(-RX,-RY,-RX,RY);seg(RX,-RY,RX,RY);seg(-RX,RY,-half,RY);seg(half,RY,RX,RY)}g.stroke();g.globalAlpha=.20;if(logo)imageInside(logo,0,0,155);else{g.fillStyle='#fff';g.textAlign='center';g.font='bold 28px system-ui';g.fillText('ARENA',0,-4);g.font='14px system-ui';g.fillText('FUTEBOL',0,19)}g.restore()}
function draw(){if(neonScene())return drawNeonScene();g.clearRect(0,0,c.width,c.height);if(!['pen','penEnd'].includes(stage))for(const h of goals())paintGoalApron(h,false);if(customArena()){drawCustomField()}else if(rectangular()){drawRectField()}else{circle(cx,cy,R);g.fillStyle='#123d2b';g.fill();g.save();g.clip();g.translate(cx,cy);g.rotate(arenaRotation());paintGrass(grassRect(R,R));g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth();circle(0,0,90);g.stroke();g.beginPath();if(twoGoals()){g.moveTo(0,-R);g.lineTo(0,R);}else{g.moveTo(-R,0);g.lineTo(R,0);}g.stroke();g.beginPath();circle(0,0,3);g.fillStyle='#ffffff88';g.fill();g.globalAlpha=.20;if(logo)imageInside(logo,0,0,155);else{g.fillStyle='#fff';g.textAlign='center';g.font='bold 28px system-ui';g.fillText('ARENA',0,-4);g.font='14px system-ui';g.fillText('FUTEBOL',0,19)}g.restore();let a=Math.asin(half/R),L=postY-cy;g.save();g.translate(cx,cy);g.rotate(arenaRotation());g.translate(-cx,-cy);g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth()+.5;g.beginPath();if(twoGoals()){g.arc(cx,cy,R,a,Math.PI-a);g.moveTo(cx+R*Math.cos(Math.PI+a),cy+R*Math.sin(Math.PI+a));g.arc(cx,cy,R,Math.PI+a,2*Math.PI-a)}else g.arc(cx,cy,R,Math.PI/2+a,Math.PI/2-a+Math.PI*2);g.stroke();g.restore();}
refereeMarkings();const goalList=goals(),isPen=['pen','penEnd'].includes(stage);
if(!isPen){for(const h of goalList){let imp=goalWaves.slice().reverse().find(k=>k.index===goalList.indexOf(h));
 paintGoalTurf(h,half,goalLine(h),$('sideGoalModel').value==='cable'&&!football?Math.max(72,2*r+6):72);
 paintGoal(h,imp);drawArenaGoalLine(h,half,goalLine(h),false);
 if(h.owner!==null){let p=world(0,goalLine(h)+104,h);g.save();if(imgs[h.owner])imageInside(imgs[h.owner],p.x,p.y,30);else{g.fillStyle='#ffffffcc';g.font='bold 14px system-ui';g.textAlign='center';g.textBaseline='middle';g.fillText(h.owner?'B':'A',p.x,p.y)}g.restore();}}
}else drawPenaltyNet(pen);
drawClassicObstacles();
drawSprintIndicators();

for(const b of balls){if(b.i===2){drawFootball(b);continue}const q=b.rad;g.save();circle(b.x,b.y,q);if(imgs[b.i]){g.clip();g.fillStyle=colors[b.i];g.fillRect(b.x-q,b.y-q,2*q,2*q);paintFittedCrest(g,imgs[b.i],b.x,b.y,1.92*q);g.restore()}else{g.fillStyle=colors[b.i];g.shadowColor=colors[b.i];g.shadowBlur=12;g.fill();g.shadowBlur=0;g.fillStyle='white';g.font=`900 ${q*1.04}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(b.i?'B':'A',b.x,b.y);g.restore();circle(b.x,b.y,q);g.lineWidth=2;g.strokeStyle='#ffffffcc';g.stroke()}}
if(goalAnim){const b=goalAnim.obj;if(b.i===2)drawFootball(b);else{const q=b.rad;g.save();circle(b.x,b.y,q);if(imgs[b.i]){g.clip();g.fillStyle=colors[b.i];g.fillRect(b.x-q,b.y-q,2*q,2*q);paintFittedCrest(g,imgs[b.i],b.x,b.y,1.92*q);g.restore()}else{g.fillStyle=colors[b.i];g.shadowColor=colors[b.i];g.shadowBlur=12;g.fill();g.shadowBlur=0;g.fillStyle='white';g.font=`900 ${q*1.04}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillText(b.i?'B':'A',b.x,b.y);g.restore();circle(b.x,b.y,q);g.lineWidth=2;g.strokeStyle='#ffffffcc';g.stroke()}}}
// Redraw only the net above objects that are inside the goal; never overlay the keeper in the field.
if(isPen){if(pen&&pen.ball.y+pen.ball.rad>=pen.L){g.save();clipGoalObject(pen.ball);drawPenaltyNet(pen,true);g.restore();}}
else for(const h of goalList){const imp=goalWaves.slice().reverse().find(k=>k.index===goalList.indexOf(h));for(const b of [...balls,...(goalAnim?[goalAnim.obj]:[])]){const p=local(b,h),L=goalLine(h),frontOverlayStart=L-Math.max(4,b.rad*1.05);if(p.v>=frontOverlayStart&&Math.abs(p.u)<half+b.rad&&p.v<L+90){g.save();clipGoalObject(b);paintGoal(h,imp);g.restore();}}drawOverheadBar(h,half,goalLine(h));}}

let stage='normal',pen=null,extraStart=0,extraHalf=false;

// V12.15 — live-match referee and set pieces. The shootout remains independent.
let setPiece=null,setPieceShot=null,foulCooldown=0;
const FOUL_COAST_MS=2000;
function refereeEnabled(){return $('mode').value==='football'&&$('foulsEnabled').checked;}
function refereeArea(h){
 const L=goalLine(h);
 if(rectangular()){
   if(neon2Layout()){
     const gw=Math.max(22,half)*2,small=clip(gw*.46,28,RX*.18),sh=Math.min(RY-8,gw/2+clip(gw*.24,10,RY*.12)),depth=clip(small*2.55,small+26,RX*.34);
     return {L,front:L-3-depth,width:Math.min(RY-6,sh+clip(gw*.34,16,RY*.18)),spot:L-3-clip(depth*.72,small+8,depth-8)};
   }
   return {L,front:L-84,width:Math.min(110,RY-5),spot:L-61};
 }
 const depth=clip(half*.85+65,90,140);
 return {L,front:L-depth,width:Math.min(half+39,112),spot:L-depth*.72};
}
function refereeInside(p,h){const a=refereeArea(h),q=local(p,h);return q.v>=a.front&&q.v<=a.L+1&&Math.abs(q.u)<=a.width;}
function refereeFieldPoint(x,y,rad=0){
 const p=arenaPoint(x-cx,y-cy);
 if(rectangular())return Math.abs(p.x)<=RX-rad&&Math.abs(p.y)<=RY-rad;
 if(!customArena())return Math.hypot(p.x,p.y)<=R-rad;
 const verts=arenaPoly();
 for(let i=0;i<verts.length;i++){const [ax,ay]=verts[i],[bx,by]=verts[(i+1)%verts.length],dx=bx-ax,dy=by-ay,d=Math.hypot(dx,dy);if(d&&((p.x-ax)*dy-(p.y-ay)*dx)/d>-rad)return false;}
 return $('arenaShape').value!=='obstacles'||obstacles.every(([ox,oy])=>Math.hypot(p.x-ox,p.y-oy)>=rad+14);
}
function refereeMarkings(){
 if((!refereeEnabled()&&!keeperClearEnabled())||replayDrawTime!=null||['pen','penEnd'].includes(stage))return;
 // Rectangular layouts already paint their own boxes; use the matching geometry.
 if(rectangular()&&!neonLayout())return;
 if(rectangular()&&neon2Layout())return;
 g.save();g.strokeStyle=neonLayout()?'#a8fff3bd':'#ffffff88';g.fillStyle=g.strokeStyle;g.lineWidth=1.6;
 for(const h of goals()){
   const a=refereeArea(h);
   if(!rectangular()){
     const pts=[world(-a.width,a.front,h),world(a.width,a.front,h)];g.beginPath();g.moveTo(pts[0].x,pts[0].y);g.lineTo(pts[1].x,pts[1].y);
     for(const sign of [-1,1]){const start=world(sign*a.width,a.front,h);let end=start;for(let v=a.front;v<=a.L;v+=1){const p=world(sign*a.width,v,h);if(!refereeFieldPoint(p.x,p.y))break;end=p;}g.moveTo(start.x,start.y);g.lineTo(end.x,end.y);}g.stroke();
   }
   const spot=world(0,a.spot,h);circle(spot.x,spot.y,2.7);g.fill();
 }g.restore();
}
function refereeContact(a,b,nx,ny,impact,now){
 if(!refereeEnabled()||setPiece||goalAnim||kickoff||restartUntil||now<foulCooldown||!running||a.i===b.i||a.i===2||b.i===2||a.keeper||b.keeper)return false;
 const ball=balls.find(p=>p.i===2);if(!ball||!canTouch(a,ball)||!canTouch(b,ball))return false;
 const av=a.vx*nx+a.vy*ny,bv=-b.vx*nx-b.vy*ny;
 const offender=av>=bv?a:b,victim=offender===a?b:a,drive=Math.max(av,bv);
 const vd=Math.hypot(victim.x-ball.x,victim.y-ball.y),od=Math.hypot(offender.x-ball.x,offender.y-ball.y);
 // Require a genuine challenge on the player nearest the ball, not random collisions.
 const goal=goals().find(h=>h.owner===offender.i);if(!goal)return false;
 const point={x:victim.x,y:victim.y};
 const penalty=$('matchFoulsPenalty').checked&&refereeInside(point,goal);
 const gap=penalty?Math.max(4,offender.rad*.2):Math.max(10,offender.rad*.55);
 if(vd>victim.rad+ball.rad+48||od<vd+gap||drive<impact*.58)return false;
 const strict=Number($('foulStrictness').value)||1,threshold=([620,510,400][strict-1]||620)*(penalty?.88:1);
 const fromBehind=(offender.x-victim.x)*victim.vx+(offender.y-victim.y)*victim.vy<0;
 const severity=impact*(offender.sprinting?1.18:1)*(fromBehind?1.10:1);
 if(lastTouch?.team===offender.i&&stats?.last?.uid===offender.uid&&stats.clock-stats.last.at<.18)return false;
 if(severity<threshold){if(severity>=threshold*.90)ArenaAudio.nearFoul(now);return false;}
 playerSphereFlush();
 beginSetPiece(now,offender,victim,point,goal,penalty);return true;
}
function beginSetPiece(now,offender,victim,point,goal,penalty){
 const ball=balls.find(p=>p.i===2);if(!ball)return;
 setPieceShot=null;foulCooldown=now+9000;
 const A={start:now,phase:'coast',team:victim.i,offender:offender.uid,victim:victim.uid,point,goal:{...goal},penalty,ball,coast:createCoast(now,false,false,0,'setPiece')};
 setPiece=A;frames=[];lastFrame=0;
 if(stats){stats.fouls[offender.i]++;stats.foulsWon[victim.i]++;if(penalty)stats.penalties[victim.i]++;updateStats();}
 $('notice').textContent=(penalty?'PÊNALTI! ':'FALTA! ')+names[A.team];
 ArenaAudio.boundary('foulMarked');
}
// Use the tip of the D for gameplay, retaining the official painted mark.
function refereePenaltySpot(h,area,shooter,b){
 let v=area.front-Math.max(30,shooter.rad+b.rad);
 if(rectangular()&&neon2Layout()){
  const gw=Math.max(22,half)*2,small=clip(gw*.46,28,RX*.18),sh=Math.min(RY-8,gw/2+clip(gw*.24,10,RY*.12)),depth=clip(small*2.55,small+26,RX*.34),bh=Math.min(RY-6,sh+clip(gw*.34,16,RY*.18)),sd=clip(depth*.72,small+8,depth-8),arc=Math.max(depth-sd+8,clip(bh*.64,24,Math.min(RY*.34,depth*1.08)));
  v=area.L-sd-arc;
 }
 // Extreme sizes/custom polygons: choose the farthest valid position near the desired point, with run-up room.
 const run=shooter.rad+b.rad+5+Math.min(42,shooter.rad+15);
 for(let i=0;i<=Math.ceil(area.L*2);i+=2){for(const k of i?[v+i,v-i]:[v]){if(k>=area.spot)continue;const p=world(0,k,h),q=world(0,k-run,h);if(refereeFieldPoint(p.x,p.y,b.rad+5)&&refereeFieldPoint(q.x,q.y,shooter.rad+2))return p;}}
 return world(0,area.spot,h);
}
function refereePlace(A){
 const h=A.goal,area=refereeArea(h),b=A.ball;
 const attack=balls.filter(p=>p.i===A.team&&!p.keeper),defense=balls.filter(p=>p.i===1-A.team&&!p.keeper);
 const shooter=attack.find(p=>p.uid===A.victim)||attack[0];if(!shooter)return false;
 const keeper=balls.find(p=>p.i===1-A.team&&p.keeper)||(A.penalty?defense[0]:null);
 A.shooter=shooter;A.keeper=keeper;
 let spot=A.penalty?refereePenaltySpot(h,area,shooter,b):{...A.point};
 if(!refereeFieldPoint(spot.x,spot.y,b.rad+5)){
   for(let k=0;k<30&&!refereeFieldPoint(spot.x,spot.y,b.rad+5);k++){spot.x=cx+(spot.x-cx)*.9;spot.y=cy+(spot.y-cy)*.9;}
 }
 const center=world(0,area.L,h),dx=center.x-spot.x,dy=center.y-spot.y,len=Math.hypot(dx,dy)||1;
 A.dx=dx/len;A.dy=dy/len;A.spot=spot;
 const approach=shooter.rad+b.rad+5,run=approach+Math.min(42,shooter.rad+15);
 let sx=spot.x-A.dx*run,sy=spot.y-A.dy*run;
 if(!refereeFieldPoint(sx,sy,shooter.rad+2)){sx=spot.x-A.dx*approach;sy=spot.y-A.dy*approach;}
 A.runFrom={x:sx,y:sy};A.runTo={x:spot.x-A.dx*approach,y:spot.y-A.dy*approach};
 const occupied=[],targets=new Map();
 function add(p,x,y){targets.set(p,{x,y});occupied.push({x,y,rad:p.rad});}
 function fits(p,x,y){return refereeFieldPoint(x,y,p.rad+2)&&occupied.every(o=>Math.hypot(x-o.x,y-o.y)>=p.rad+o.rad+4);}
 function place(p,x,y,extra=()=>true){
   if(fits(p,x,y)&&extra(x,y)){add(p,x,y);return;}
   let best=null,dist=Infinity;
   for(let yy=cy-R;yy<=cy+R;yy+=12)for(let xx=cx-R;xx<=cx+R;xx+=12){const d=Math.hypot(xx-x,yy-y);if(d<dist&&fits(p,xx,yy)&&extra(xx,yy)){best={x:xx,y:yy};dist=d;}}
   if(best)add(p,best.x,best.y);
   else { // Extreme player-size settings may make a legal arrangement impossible.
     for(let yy=cy-R;yy<=cy+R;yy+=12)for(let xx=cx-R;xx<=cx+R;xx+=12){const d=Math.hypot(xx-x,yy-y);if(d<dist&&fits(p,xx,yy)){best={x:xx,y:yy};dist=d;}}
     if(best)add(p,best.x,best.y);else add(p,p.x,p.y);
   }
 }
 add(b,spot.x,spot.y);add(shooter,sx,sy);
 if(keeper){const q=world(0,area.L-keeper.rad-2,h);add(keeper,q.x,q.y);}
 const available=defense.filter(p=>p!==keeper);
 if(!A.penalty){
   const distance=Math.hypot(dx,dy),count=Math.min(available.length,teamSize===7?3:teamSize===3?2:1);
   if(distance>approach+75&&distance<290){
     const wallDistance=Math.min(distance*.55,Math.max(70,b.rad+shooter.rad*2+20));
     for(let i=0;i<count;i++){const p=available[i],u=(i-(count-1)/2)*(p.rad*2+6);place(p,spot.x+A.dx*wallDistance-A.dy*u,spot.y+A.dy*wallDistance+A.dx*u);}
   }
 }
 const outside=(x,y)=>!A.penalty||(!refereeInside({x,y},h)&&local({x,y},h).v<local(spot,h).v-8&&Math.hypot(x-spot.x,y-spot.y)>60);
 for(const p of balls){if(targets.has(p))continue;if(p.keeper){const own=goals().find(q=>q.owner===p.i),q=world(0,goalLine(own)-p.rad-2,own);add(p,q.x,q.y);continue;}
   const preferred=A.penalty?world((p.uid%5-2)*55,area.front-65-(p.uid%3)*38,h):{x:p.x,y:p.y};
   place(p,preferred.x,preferred.y,(x,y)=>outside(x,y)&&Math.hypot(x-spot.x,y-spot.y)>b.rad+p.rad+35);
 }
 A.positions=[...targets].map(([p,q])=>({p,x:p.x,y:p.y,toX:q.x,toY:q.y}));
 return true;
}
// Penalties awarded during play: patrol the goal line continuously until the kick.
function refereePenaltyKeeper(A,now){
 const k=A.keeper;if(!A.penalty||!k)return;
 const span=Math.max(0,half-k.rad-3),max=Math.max(0,Number($('matchKeeperSpeed').value)||0);
 const t=Math.max(0,(now-A.keeperAt)/1000),phase=A.keeperDirection*t*max/Math.max(1,span);
 const u=span*Math.sin(phase),v=goalLine(A.goal)-k.rad-2,q=world(u,v,A.goal),ox=k.x,oy=k.y;
 k.x=q.x;k.y=q.y;k.z=k.vz=0;k.phase=phase;k.offset=u;k.target=u;k.reaction=0;
 k.reactiveVelocity=span*Math.cos(phase)*A.keeperDirection*max/Math.max(1,span);
 k.vx=-Math.sin(A.goal.angle)*k.reactiveVelocity;k.vy=Math.cos(A.goal.angle)*k.reactiveVelocity;
 playerSphereAdvance(k,k.x-ox,k.y-oy,Math.max(.001,Math.min(.05,(now-(A.keeperLast??now))/1000)),0,0,false);A.keeperLast=now;
}
function refereeShoot(A,now){
 const b=A.ball,p=A.shooter,h=A.goal,area=refereeArea(h);clearanceNarrations.delete(b);
 const side=(Math.random()<.5?-1:1),target=world(side*(Math.max(0,half-b.rad-3))*(.35+Math.random()*.65)+(Math.random()-.5)*(A.penalty?12:32),area.L+b.rad*2,h);
 const dx=target.x-b.x,dy=target.y-b.y,d=Math.hypot(dx,dy)||1;
 const power=clip((A.penalty?820:730)*(opt.kickPower||1)*(.83+Math.random()*.33),420,1100);
 b.vx=dx/d*power;b.vy=dy/d*power;b.z=0;b.vz=opt.air&&Math.random()<(A.penalty?.24:.48)?130+Math.random()*120:0;b.forcedAir=b.vz>0;b.omega=(Math.random()-.5)*12;b.still=0;b.trap=null;b.trapCooldown=0;
 for(const q of balls){if(q===b)continue;q.sprinting=false;q.vx=q.vy=0;if(!q.keeper){const vx=b.x-q.x,vy=b.y-q.y,d=Math.hypot(vx,vy)||1;q.vx=vx/d*speed*.55;q.vy=vy/d*speed*.55;}else{if(!(A.penalty&&q===A.keeper)){q.phase=0;q.offset=0;q.reactiveVelocity=undefined;}q.reaction=0;q.clearActive=false;q.clearReturning=false;q.clearDelay=0;}}
 if(A.penalty&&A.keeper){const k=A.keeper;if(k.keeper){k.target=k.offset;k.reaction=.19;}k.vx=-Math.sin(h.angle)*(k.reactiveVelocity||0);k.vy=Math.cos(h.angle)*(k.reactiveVelocity||0);}
 p.vx=A.dx*speed*.7;p.vy=A.dy*speed*.7;
 lastTouch=previousTouch=lastFieldTouch=null;lastFieldTouchByTeam=[null,null];shooter=null;if(stats){stats.last=stats.previous=null;}
 p.lastImpact=power;registerTouch(p);setPieceShot={team:A.team,uid:p.uid,penalty:A.penalty};setPiece=null;foulCooldown=now+6500;
 audioEvent('kick',power);$('notice').textContent='Cobrança executada — bola em jogo!';flashUntil=now+850;
}
function tickSetPiece(now){
 const A=setPiece;if(!A)return;
 $('notice').textContent=(A.penalty?'PÊNALTI! ':'FALTA! ')+names[A.team];
 if(A.phase==='coast'){tickFinalCoast(now,A.coast);if(now-A.start<FOUL_COAST_MS)return;
   if(!refereePlace(A)){setPiece=null;return;}A.phase='position';A.at=now;
 }
 if(A.phase==='position'){
   const k=clip((now-A.at)/950,0,1),f=k*k*(3-2*k);
   for(const m of A.positions){const p=m.p,ox=p.x,oy=p.y;p.x=m.x+(m.toX-m.x)*f;p.y=m.y+(m.toY-m.y)*f;p.vx=p.vy=p.vz=p.z=0;if(p.i!==2)playerSphereAdvance(p,p.x-ox,p.y-oy,.016,0,0,false);}
   if(k<1)return;A.phase='ready';A.at=now;A.keeperAt=now;A.keeperLast=now;A.keeperDirection=Math.random()<.5?-1:1;A.whistleDone=false;ArenaAudio.boundary('foulResume',()=>{if(setPiece===A)A.whistleDone=true;},()=>{if(setPiece===A)A.whistleDone=true;});
 }
 if(A.phase==='ready'||A.phase==='run')refereePenaltyKeeper(A,now);
 if(A.phase==='ready'){if(now-A.at<(A.penalty?1200:650)||(!A.whistleDone&&now-A.at<3500))return;A.phase='run';A.at=now;frames=[];lastFrame=0;}
 if(A.phase==='run'){
   const k=clip((now-A.at)/420,0,1),p=A.shooter,ox=p.x,oy=p.y;
   p.x=A.runFrom.x+(A.runTo.x-A.runFrom.x)*k;p.y=A.runFrom.y+(A.runTo.y-A.runFrom.y)*k;playerSphereAdvance(p,p.x-ox,p.y-oy,.016,0,0,false);
   if(opt.replayEnabled&&now-lastFrame>=40){lastFrame=now;frames.push(snapScene(now));}
   if(k>=1)refereeShoot(A,now);
 }
}
function drawSetPieceOverlay(now){
 const A=setPiece;if(!A)return;
 const viewH=visibleArenaHeight(),top=(c.height-viewH)/2;
 if($('foulCamera').checked&&['ready','run'].includes(A.phase)&&A.spot){
   const k=clip((now-A.at)/450,0,1),z=1+.32*(A.phase==='run'?1:k*k*(3-2*k));
   const scale=neonLayout()?n2Fit(goals(),arenaStandRing(n2Vertices(rectangular(),customArena()),desktopArenaLayout()?desktopStandDepth()+6:142),arenaRotation(),$('rotateArena').checked||$('rotateExtra').checked&&$('extra').checked):1;
   const focus=neon3Layout()?n3View().point(A.spot.x,A.spot.y):{x:cx+(A.spot.x-cx)*scale,y:cy+(A.spot.y-cy)*scale},x0=focus.x,y0=focus.y,w=c.width/z,hh=viewH/z;
   copyCanvas??=document.createElement('canvas');copyCanvas.width=c.width;copyCanvas.height=c.height;copyCanvas.getContext('2d').drawImage(c,0,0);
   g.clearRect(0,top,c.width,viewH);g.drawImage(copyCanvas,clip(x0-w/2,0,c.width-w),clip(y0-hh/2,top,top+viewH-hh),w,hh,0,top,c.width,viewH);
 }
 g.save();const y=top+Math.max(20,viewH*.045),w=Math.min(c.width*.68,470),x=cx-w/2;
 g.fillStyle='#08141aee';g.fillRect(x,y,w,66);g.fillStyle='#ffcf58';g.fillRect(x,y,5,66);g.textAlign='center';g.textBaseline='middle';g.font='900 24px system-ui';g.fillText(A.penalty?'PÊNALTI':'FALTA',cx,y+21);g.fillStyle='#f3ffff';g.font='600 15px system-ui';g.fillText(names[A.team]+' · '+({coast:'Infração marcada',position:'Organizando jogadores',ready:'Preparando cobrança',run:'Camisa '+A.shooter?.number+' · Cobrança'}[A.phase]||''),cx,y+47,w-16);g.restore();
}

const FINAL_COAST_MS=2000,PEN_WAIT_MS=800,PEN_FIRST_READY_MS=1200;let finalCoast=null,penStartAt=0,sideChange=null,periodBanner=null;
const SIDE_CHANGE_MS=5000, PERIOD_BANNER_MS=1500, END_BANNER_MS=1200;
const REPLAY_MS=4000, BALL_REPLAY_RATE=.40;
let arenaAngle=0, goalWaves=[], goalAnim=null;
function rotationRate(){if(setPiece)return 0;const mode=$('mode').value;if(!['classic','football'].includes(mode)||['pen','penEnd','penWait'].includes(stage))return 0;const enabled=$('rotateExtra').checked?stage==='extra':$('rotateArena').checked;return enabled?Number($('rotationSpeed').value)*Math.PI/30:0;}
function arenaRotation(){return ['pen','penEnd'].includes(stage)?0:arenaAngle;}
const baseReset=reset,baseDraw=draw,baseSettings=settings;
function penaltyWidth(){const br=Number($('penBall').value)/2;return Math.max(Number($('penWidth').value),2*r+4*br+12,Math.ceil(2.2*r*2),Math.ceil(br*5));}
function lock(v){for(const id of ['arenaShape','fieldProportion','sideGoalModel','goalWidth','playerSize','mode','teamSize','ownEnabled','strictOwn','matchKeepers','matchKeeperSpeed','matchKeeperSize','totoFormation','totoBall','totoPlayer','totoBoost','totoCount','totoSpeed','totoVariation','extra','extraDuration','penEnabled','penWidth','keeperSpeed','classicGoals','classicTeamSize','classicObstacles','rotateArena','rotateExtra','rotationSpeed','team0','team1','file0','file1','logo','clear_file0','clear_file1','clear_logo','ballFile','ballDefault','ballSize',...newControlIds])$(id).disabled=v;$('settingsPanel').hidden=v; if(!v){$('teamSize').disabled=!football;$('ownEnabled').disabled=!football;$('strictOwn').disabled=!football||!$('ownEnabled').checked;$('matchKeepers').disabled=!football;$('matchKeeperSpeed').disabled=!football||!$('matchKeepers').checked;$('matchKeeperSize').disabled=!football||!$('matchKeepers').checked;$('classicGoals').disabled=$('mode').value!=='classic'||rectangular();}$('start').disabled=v;showGroups();if(!v)syncNeonDiscOptions();grassStatus();}
reset=function(){n3PauseAt=0;grassReset();setPiece=null;setPieceShot=null;foulCooldown=0;sideChange=null;periodBanner=null;neonWinner=null;obstaclePhase=0;kickoff=null;firstHalfTeam=0;extraFirstTeam=0;applyPitchDimensions();penStartAt=0;restartUntil=0;sidesSwapped=false;finalCoast=null;penFrames=[];penReplay=null;penLastFrame=0;resetStats();goalWaves=[];goalAnim=null;arenaAngle=0;stage='normal';pen=null;extraHalf=false;$('penPanel').hidden=true;baseReset();lock(false);if($('mode').value==='penalty'){$('phase').textContent='PÊNALTIS';$('notice').textContent='Tudo pronto para a disputa de pênaltis';} $('penWidthValue').textContent=penaltyWidth();};
settings=function(){readOptions();baseSettings();const rectMode=$('arenaShape').value!=='circle'&&$('mode').value!=='penalty';if($('mode').value==='classic'&&$('classicGoals').value==='2'){$('modeHelp').textContent='Dois gols individuais: cada jogador só entra no gol adversário.';$('rule').textContent=$('modeHelp').textContent;}if(rectMode&&$('mode').value==='classic'){$('modeHelp').textContent='No campo retangular, o modo clássico usa sempre dois gols individuais.';$('rule').textContent='No campo retangular, somente entrar no gol adversário marca ponto.';}if($('mode').value==='penalty'){$('modeHelp').textContent='Disputa direta: cobrador contra goleiro.';$('rule').textContent='Cinco cobranças por equipe, com alternadas se necessário.';} if(totoMode()){$('modeHelp').textContent='Totó: linhas fixas, bola livre e sprints por equipe.';$('rule').textContent='Totó: dois gols, jogadores restritos às próprias faixas e regras de gol contra configuráveis.';}showGroups(); $('penWidthValue').textContent=penaltyWidth();syncMobileLayout();};
for(const id of ['playerSize','ballSize','goalWidth','mode','teamSize','penWidth'])$(id)[id==='mode'||id==='teamSize'?'onchange':'oninput']=settings;
$('sideGoalModel').onchange=settings;
$('classicGoals').onchange=settings;$('classicObstacles').onchange=settings;$('arenaShape').onchange=settings;
$('arenaShape').onchange=settings;
$('rotateArena').onchange=()=>{if($('rotateArena').checked)$('rotateExtra').checked=false;settings();};$('rotateExtra').onchange=()=>{if($('rotateExtra').checked){$('rotateArena').checked=false;$('extra').checked=true;}settings();};$('fieldProportion').onchange=settings;
$('matchKeepers').onchange=settings;
$('matchKeeperSpeed').oninput=()=>{$('matchKeeperValue').textContent=$('matchKeeperSpeed').value;settings();};$('matchKeeperSize').oninput=()=>{$('matchKeeperSizeValue').textContent=$('matchKeeperSize').value;settings();};
$('rotationSpeed').oninput=()=>{$('rotationValue').textContent=$('rotationSpeed').value;};
$('reset').onclick=reset;
$('start').onclick=()=>{initAudio();reset();ArenaAudio.start();const now=performance.now();grassStart(now);lock(true);if($('mode').value==='penalty'){startPenaltySequence(now);}else{firstHalfTeam=Math.random()<.5?0:1;preparePeriodStart(now,'first');}};
function setRing(p,penalty=false){p=Math.max(0,Math.min(1,p));const arc=$('timerArc'), ring=$('timerRing'), clock=$('clock');arc.style.strokeDashoffset=String(1-p);arc.dataset.empty=String(p===0);ring.classList.toggle('penalty',penalty);if(!penalty){const hue=Math.max(0,120*(1-p));const color=`hsl(${hue} 85% 55%)`;arc.style.stroke=color;clock.style.color=color;}else{clock.style.color='#f0fff7';}}
function clockAt(m){let sec=Math.floor(m*60+1e-6);$('clock').textContent=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');}
// V5.7: final whistle freezes the result. Only passive movement survives,
// driven by a gradually shrinking time scale, without AI, kicks or scoring.
function finish(winner=null,now=performance.now()){
 if(finalCoast||['end','penEnd'].includes(stage))return;
 const isPen=stage==='pen', isToto=totoMode(), rate=rotationRate();
 running=false;ArenaAudio.finishMatch(winner);
 neonWinner=winner;updateStats();stage=isPen?'penEnd':'end';
 $('phase').textContent='FIM DE JOGO';$('notice').textContent=winner===null?'Fim de jogo • empate!':names[winner]+' venceu!'+(pen?' nos pênaltis':'');
 startCoast(now,isPen,isToto,rate,'final');
 closeSummaryModal();lock(true);
}
function startCoast(now,isPen,isToto,rate,kind){
 kickoff=null;
 finalCoast=createCoast(now,isPen,isToto,rate,kind);
}
function createCoast(now,isPen,isToto,rate,kind){
 const objects=isPen?[pen.striker,pen.keeper,pen.ball]:balls.slice();
 const motion=objects.map(b=>{
   let vx=b.vx||0,vy=b.vy||0,omega=b.omega||0,keeperU=null,keeperVU=0;
   if(!isPen&&!isToto&&b.keeper&&!b.clearActive&&!b.clearReturning){const h=goals().find(h=>h.owner===b.i);if(h){keeperU=local(b,h).u;keeperVU=-(vx+rate*(b.y-cy))*Math.sin(h.angle)+(vy-rate*(b.x-cx))*Math.cos(h.angle);}}
   return {b,vx,vy,omega,keeperU,keeperVU};
 });
 return {start:now,elapsed:0,isPen,isToto,rate,motion,kind};
}
function coastBound(value,velocity,lo,hi){
 if(hi<=lo)return [(lo+hi)/2,0];
 if(value<lo)return [lo,Math.abs(velocity)*.65];
 if(value>hi)return [hi,-Math.abs(velocity)*.65];
 return [value,velocity];
}
function coastNet(b){
 for(const h of allowedGoals(b)){
   const p=local(b,h),L=goalLine(h);
   if(p.v<=L||Math.abs(p.u)>half+b.rad)continue;
   const co=Math.cos(h.angle),si=Math.sin(h.angle),depth=72;
   let vu=-b.vx*si+b.vy*co,vv=b.vx*co+b.vy*si;
   let [u,nu]=coastBound(p.u,vu,-Math.max(0,half-b.rad),Math.max(0,half-b.rad));
   let v=p.v;if(v>L+depth-b.rad){v=L+depth-b.rad;vv=-Math.abs(vv)*.24;}
   let pos=world(u,v,h);b.x=pos.x;b.y=pos.y;b.vx=vv*co-nu*si;b.vy=vv*si+nu*co;break;
 }
}
function coastCollisions(motion,isToto){
 for(let i=0;i<motion.length;i++)for(let j=i+1;j<motion.length;j++){
   const a=motion[i].b,b=motion[j].b;
   if((isToto&&a.i!==2&&b.i!==2)||(a.keeper&&b.keeper))continue;
   if(b.i===2&&!canTouch(a,b))continue;
   if(a.i===2&&!canTouch(b,a))continue;
   const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),limit=a.rad+b.rad;
   if(d>=limit)continue;
   const nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0,ia=a.keeper||isToto&&a.i!==2?0:1/(a.mass||1),ib=b.keeper||isToto&&b.i!==2?0:1/(b.mass||1),sum=ia+ib;
   if(!sum)continue;
   const p=(limit-d)/sum;a.x-=nx*p*ia;a.y-=ny*p*ia;b.x+=nx*p*ib;b.y+=ny*p*ib;
   const v=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(v>0){const impulse=1.45*v/sum;a.vx-=impulse*ia*nx;a.vy-=impulse*ia*ny;b.vx+=impulse*ib*nx;b.vy+=impulse*ib*ny;}
 }
}
function tickFinalCoast(now,A=finalCoast){
 if(!A)return;
 const until=clip((now-A.start)/1000,0,FINAL_COAST_MS/1000),T=FINAL_COAST_MS/1000;
 // Smooth deceleration: f(0)=1, f(T)=0, with zero slope at both ends.
 const factor=t=>{const x=clip(t/T,0,1);return 1-x*x*(3-2*x);};
 for(const m of A.motion){m.b.vx=m.vx;m.b.vy=m.vy;m.b.omega=m.omega;}
 while(A.elapsed<until-1e-8){
   const real=Math.min(.008,until-A.elapsed),f=factor(A.elapsed+real*.5),dt=real*f;A.elapsed+=real;
   const rollSample=playerSphereSample(A.motion.map(m=>m.b),dt);
   if(!A.isPen&&A.kind!=='goal'&&A.kind!=='setPiece'){arenaAngle=(arenaAngle+A.rate*dt)%(2*Math.PI);advanceClassicObstacles(dt);}
   for(const m of A.motion){const b=m.b;
     if(A.isToto&&b.i!==2){[b.y,b.vy]=coastBound(b.y+b.vy*dt,b.vy,b.base-b.amp,b.base+b.amp);b.vx=0;b.phase=(b.phase||0)+dt*(b.f||1);b.ring=(b.ring||0)+5*dt;continue;}
     if(m.keeperU!==null){const h=goals().find(h=>h.owner===b.i);if(h){const span=Math.max(0,half-b.rad-3);[m.keeperU,m.keeperVU]=coastBound(m.keeperU+m.keeperVU*dt,m.keeperVU,-span,span);const p=world(m.keeperU,goalLine(h)-b.rad-2,h);b.x=p.x;b.y=p.y;b.vx=-Math.sin(h.angle)*m.keeperVU-A.rate*(b.y-cy);b.vy=Math.cos(h.angle)*m.keeperVU+A.rate*(b.x-cx);b.phase=(b.phase||0)+dt*2;continue;}}
     b.x+=b.vx*dt;b.y+=b.vy*dt;
     if(b.i===2){
       // Vertical motion continues to land naturally, independently of the slowdown.
       if((b.z||0)>0||(b.vz||0)>0){b.vz=(b.vz||0)-650*real;b.z=(b.z||0)+b.vz*real;if(b.z<=0){b.z=0;b.vz=Math.abs(b.vz)>45?-b.vz*.3:0;}}
       b.angle=(b.angle||0)+b.omega*dt;advanceBallRoll(b,dt);b.omega*=Math.exp(-1.8*dt);
     }
     if(!A.isPen){boundary(b);coastNet(b);}
     else if(b===pen.ball&&b.y>=pen.L&&Math.abs(b.x-cx)<pen.w/2+b.rad){const span=Math.max(0,pen.w/2-b.rad);let [x,vx]=coastBound(b.x-cx,b.vx,-span,span);b.x=cx+x;b.vx=vx;if(b.y>pen.L+72-b.rad){b.y=pen.L+72-b.rad;b.vy=-Math.abs(b.vy)*.24;}}
   }
   if(!A.isPen){coastCollisions(A.motion,A.isToto);for(const m of A.motion)if((!m.b.keeper||m.keeperU===null)&&(!A.isToto||m.b.i===2)){boundary(m.b);coastNet(m.b);}}
   playerSphereCommit(rollSample);if(neonLayout())for(const m of A.motion)neonTrace(m.b,real);
 }
 const scale=factor(until);
 for(const m of A.motion){const b=m.b;m.vx=b.vx;m.vy=b.vy;m.omega=b.omega;b.vx*=scale;b.vy*=scale;b.omega*=scale;if(until>=T){b.vx=b.vy=b.vz=b.omega=b.rollX=b.rollY=0;b.z=0;b.sprinting=false;b.trailPath=[[b.x,b.y]];b.trailLast=[b.x,b.y];b.trailDir=null;}}
 if(until>=T){
   if(A.kind==='goal'||A.kind==='setPiece')return;
   finalCoast=null;
   const label=A.kind==='final'?'FIM DE JOGO':A.kind==='half'?'1º TEMPO':A.kind==='extraHalf'?'1º TEMPO DA PRORROGAÇÃO':A.kind==='extraStart'?'TEMPO NORMAL':stage==='extra'?'PRORROGAÇÃO':'TEMPO NORMAL';
   // The stop animation finishes unobstructed; announce only while everyone is stationary.
   showPeriodBanner(now,'TERMINOU!',label,END_BANNER_MS,t=>{
     ArenaAudio.afterBoundary(t=>{if(A.kind==='final'){openSummaryModal();lock(false);}
     else if(A.kind==='penStart'){stage='penWait';penStartAt=t+PEN_WAIT_MS;$('notice').textContent='A disputa por pênaltis vai começar...';}
     else beginSideChange(t,A.kind);});
   });
 }
}
// V9.9: cinematic halftime in the live overhead view. No gameplay clock or stats advance.
// V9.9: a banner is a stationary, clock-free stage with one completion action.
function showPeriodBanner(now,title,sub,duration,complete){running=false;periodBanner={start:now,title,sub,duration,complete};}
function tickPeriodBanner(now){const B=periodBanner;if(!B||now-B.start<B.duration)return;periodBanner=null;B.complete(now);}
function preparePeriodStart(now,kind){
 const extra=kind==='extraStart'||kind==='extraHalf';
 if(extra)stage='extra';
 if(kind==='extraStart'){extraHalf=false;extraFirstTeam=Math.random()<.5?0:1;}
 const label=(extra?'PRORROGAÇÃO • ':'')+(['first','extraStart'].includes(kind)?'1º TEMPO':'2º TEMPO');
 const minute=kind==='first'?0:kind==='extraStart'?90:kind==='extraHalf'?105:45;
 clockAt(minute);setRing(0);$('phase').textContent=label;$('notice').textContent='Tudo pronto para a saída de bola';
 // Keep the newly generated velocities, but do not integrate them before the banner ends.
 // The first rendered live frame is stationary; simulation begins on the following frame.
 showPeriodBanner(now,'COMEÇOU!',label,PERIOD_BANNER_MS,()=>ArenaAudio.boundary('start',()=>{const t=performance.now();
   if(kind==='first')started=t;
   else if(kind==='extraStart')extraStart=t;
   else if(kind==='extraHalf')extraStart=t-(Number($('extraDuration').value)+2)*500;
   else started=t-31000;
   if(football)setupKickoff(kind==='first'?firstHalfTeam:kind==='extraStart'?extraFirstTeam:kind==='extraHalf'?1-extraFirstTeam:1-firstHalfTeam);
   frames=[];lastFrame=0;kickUntil=0;flashUntil=0;last=t;running=true;
   $('notice').textContent=kickoff?'Saída de bola: '+names[kickoff.team]:'A bola está rolando!';
 },undefined,kind==='extraStart'?'extraIntro':null));
}
function beginSideChange(now,kind){
 const old=balls.slice(),oldBall=old.find(p=>p.i===2);
 const oldPlayers=old.filter(p=>p.i!==2);
 sidesSwapped=!sidesSwapped;
 // Generate the ordinary starting formation with the new team sides, but don't display it yet.
 spawn();const target=balls.slice(),targetBall=target.find(p=>p.i===2);
 // V12.14.1: the destination is the center of each keeper's new goal.
 // Synchronize the oscillation/reaction state, so the first live frame cannot jump sideways.
 for(const k of target.filter(p=>p.keeper)){
   k.phase=0;k.offset=0;k.target=0;k.reaction=0;k.reactiveVelocity=0;k.vx=0;k.vy=0;
   if(totoMode())k.y=k.base;
   else{const h=goals().find(h=>h.owner===k.i);if(h){const pos=world(0,goalLine(h)-k.rad-2,h);k.x=pos.x;k.y=pos.y;}}
 }
 if(targetBall&&oldBall?.orientation)targetBall.orientation=oldBall.orientation.slice();
 const motions=target.filter(p=>p.i!==2).map(dest=>{
   const src=oldPlayers.find(p=>p.i===dest.i&&p.uid===dest.uid)||dest;
   const dx=dest.x-src.x,dy=dest.y-src.y,d=Math.hypot(dx,dy);
   // Opposite directions take opposite lanes; both keepers leave at the same time.
   const bend=Math.min(d*.20,dest.keeper?Math.max(42,dest.rad*2+10):Math.max(20,dest.rad*1.15));
   return {src,dest,x:src.x,y:src.y,dx,dy,nx:d>1e-6?-dy/d:0,ny:d>1e-6?dx/d:0,bend};
 });
 balls=motions.map(m=>m.src);
 if(oldBall){oldBall.x=cx;oldBall.y=cy;oldBall.z=oldBall.vz=oldBall.vx=oldBall.vy=oldBall.omega=oldBall.rollX=oldBall.rollY=0;oldBall.still=0;oldBall.trap=null;oldBall.forcedAir=false;balls.push(oldBall);}
 else if(targetBall){balls.push({...targetBall,vx:0,vy:0});}
 sideChange={start:now,kind,target,motions,elapsed:0};
 periodBanner=null;frames=[];lastFrame=0;kickoff=null;running=false;
 $('notice').textContent='Troca de lados • jogadores se posicionando';
}
function tickSideChange(now){
 const A=sideChange;if(!A)return;
 const elapsed=clip(now-A.start,0,SIDE_CHANGE_MS),dt=Math.max(0,(elapsed-A.elapsed)/1000);A.elapsed=elapsed;
 // A short stationary beat, then smooth acceleration and braking, then a brief ready pose.
 const u=clip((elapsed-250)/(SIDE_CHANGE_MS-500),0,1),t=u*u*(3-2*u),arc=Math.sin(Math.PI*t);
 for(const m of A.motions){const p=m.src;p.prevX=p.x;p.prevY=p.y;p.x=m.x+m.dx*t+m.nx*m.bend*arc;p.y=m.y+m.dy*t+m.ny*m.bend*arc;}
 // Soft visual spacing only. Never run gameplay collisions, kicks or AI during this animation.
 // The ordinary formation is reached exactly at the end; obstacles retain their frozen positions.
 const influence=Math.min(1,u*12,(1-u)*12),fixed=classicObstacleDefs().map(o=>({x:cx+o.x,y:cy+o.y,rad:o.rad}));
 if(customArena()&&$('arenaShape').value==='obstacles'){const a=arenaRotation();for(const [x,y] of obstacles)fixed.push({x:cx+x*Math.cos(a)-y*Math.sin(a),y:cy+x*Math.sin(a)+y*Math.cos(a),rad:12});}
 const b=balls.find(p=>p.i===2);if(b)fixed.push(b);
 const movers=A.motions.map(m=>m.src);
 if(influence>0)for(let pass=0;pass<4;pass++){
   for(let i=0;i<movers.length;i++){const p=movers[i];for(let j=i+1;j<movers.length;j++){const q=movers[j];let dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),gap=p.rad+q.rad+2;if(d>=gap)continue;if(d<1e-6){dx=Math.cos((i+j)*2.4);dy=Math.sin((i+j)*2.4);d=1;}const k=(gap-d)*influence*.5/d;p.x-=dx*k;p.y-=dy*k;q.x+=dx*k;q.y+=dy*k;}
   for(const q of fixed){let dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy),gap=p.rad+q.rad+2;if(d>=gap)continue;if(d<1e-6){dx=Math.cos(i*2.4);dy=Math.sin(i*2.4);d=1;}const k=(gap-d)*influence/d;p.x+=dx*k;p.y+=dy*k;}}
 }
 for(const p of movers){p.vx=dt?(p.x-p.prevX)/dt:0;p.vy=dt?(p.y-p.prevY)/dt:0;playerSphereAdvance(p,p.x-p.prevX,p.y-p.prevY,dt,0,0,false);p.sprinting=false;p.trailPath=[[p.x,p.y]];p.trailLast=[p.x,p.y];p.trailIdle=0;p.trailDir=null;}
 if(elapsed<SIDE_CHANGE_MS)return;
 // Finish the entire visible crossing before showing the next start announcement.
 for(const m of A.motions){m.dest.orientation=m.src.orientation?.slice();m.dest.sphereSpin=0;}sideChange=null;balls=A.target;frames=[];lastFrame=0;
 preparePeriodStart(now,A.kind);
}
function drawPeriodBanner(now){
 const B=periodBanner;
 if(!B||running||finalCoast||sideChange||goalAnim)return;
 const age=now-B.start;if(age<0||age>=B.duration)return;
 const alpha=clip(Math.min(age/120,(B.duration-age)/320),0,1);
 g.save();g.globalAlpha=alpha;g.textAlign='center';g.textBaseline='middle';g.shadowColor=neonLayout()?neonColor(0):'#09261a';g.shadowBlur=18;g.fillStyle='#f4ffff';g.font='900 62px Arial';g.fillText(B.title,cx,cy-32,Math.min(c.width*.82,660));g.font='900 27px Arial';g.fillStyle='#ecfff5';g.fillText(B.sub,cx,cy+26,Math.min(c.width*.82,660));g.restore();
}
function beginInterval(now,kind){
 const rate=rotationRate();running=false;ArenaAudio.boundary('half');
 if(kind==='extraStart'){stage='extraWait';clockAt(90);$('phase').textContent='PRORROGAÇÃO';$('notice').textContent='A prorrogação vai começar...';$('bar').style.width='100%';}
 else {if(kind==='extraHalf')extraHalf=true;else halfDone=true;$('bar').style.width='50%';clockAt(kind==='extraHalf'?105:45);$('phase').textContent=(kind==='extraHalf'?'PRORROGAÇÃO • ':'')+'INTERVALO';$('notice').textContent='Intervalo da partida';}
 setRing(1);startCoast(now,false,totoMode(),rate,kind);
}
function endPeriod(now){if(scores[0]!==scores[1])finish(scores[0]>scores[1]?0:1,now);else if(stage==='normal'&&$('extra').checked){beginInterval(now,'extraStart');}else if($('penEnabled').checked)preparePen(now);else finish(null,now);}
function preparePen(now){
 const rate=rotationRate();running=false;ArenaAudio.boundary('half');clockAt(stage==='extra'?120:90);setRing(1);$('bar').style.width='100%';
 $('phase').textContent='PÊNALTIS EM BREVE';$('notice').textContent='Empate no tempo normal • decisão a seguir';
 startCoast(now,false,totoMode(),rate,'penStart');
}
function tickPenWait(now){if(stage!=='penWait'||!penStartAt)return;if(now>=penStartAt){penStartAt=0;startPenaltySequence(now);}else $('notice').textContent='A disputa por pênaltis vai começar...';}
// V12.7 — shootout geometry captured from the originating pitch, in goal-down coordinates.
// V12.9 — common penalty stadium; all cameras use the same real pitch and shot states.
function penaltyGeometry(w){
 w=Math.max(40,Number(w)||160);const br=Number($('penBall').value)/2;
 const dist=clip(w*1.12,150,260),L=Math.max(190,dist*.9+28),markSpot=L-dist;
 const arcRadius=Math.max(dist*.46,dist*.24+10),spot=markSpot-arcRadius;
 const approach=spot-Math.max(86,r+br+46),front=approach-Math.max(52,r+15);
 const smallHalf=w/2+Math.max(12,w*.12),bigHalf=smallHalf+Math.max(20,w*.20);
 const width=Math.max(185,bigHalf+25),smallDepth=dist*.40,bigDepth=dist*1.24;
 const verts=[[-width,front],[width,front],[width,L],[-width,L]];
 return {shape:'stadium',originShape:$('arenaShape').value,verts,L,front,spot,markSpot,approach,width,depth:Math.max(L,-front),goalWidth:w,smallHalf,bigHalf,smallDepth,bigDepth,arcRadius};
}
function penaltyVerts(p){return p.geometry?.verts||n2Vertices(false,false);}
function penaltyPath(p){g.beginPath();if(!p.geometry?.verts){g.arc(cx,cy,R,0,2*Math.PI);return;}p.geometry.verts.forEach(([x,y],i)=>i?g.lineTo(cx+x,cy+y):g.moveTo(cx+x,cy+y));g.closePath();}
function penaltyOutside(p,b){const vs=p.geometry?.verts;if(!vs)return Math.hypot(b.x-cx,b.y-cy)>R-b.rad;const x=b.x-cx,y=b.y-cy;let area=0;for(let i=0;i<vs.length;i++){const a=vs[i],q=vs[(i+1)%vs.length];area+=a[0]*q[1]-a[1]*q[0];}const sign=Math.sign(area)||1;for(let i=0;i<vs.length;i++){const a=vs[i],q=vs[(i+1)%vs.length],dx=q[0]-a[0],dy=q[1]-a[1],len=Math.hypot(dx,dy);if(len>1e-6&&sign*(dx*(y-a[1])-dy*(x-a[0]))/len<b.rad)return true;}return false;}
function penaltyMarkings(p){const geo=p.geometry||penaltyGeometry(p.w),L=p.L-cy,spot=geo.markSpot??((p.spotY??cy+geo.spot)-cy),lines=[],dots=[[0,spot,3]];const chain=pts=>{for(let i=1;i<pts.length;i++)lines.push([pts[i-1],pts[i]]);};
 const sh=geo.smallHalf,bh=geo.bigHalf,sd=geo.smallDepth,bd=geo.bigDepth,edge=L-bd;
 chain([[-sh,L],[-sh,L-sd],[sh,L-sd],[sh,L]]);chain([[-bh,L],[-bh,edge],[bh,edge],[bh,L]]);
 const rad=geo.arcRadius,a=Math.asin(clip((spot-edge)/rad,0,1));chain(Array.from({length:65},(_,i)=>{const t=Math.PI+a+(Math.PI-2*a)*i/64;return [rad*Math.cos(t),spot+rad*Math.sin(t)];}));return {lines,dots};}
// V12.14.5 — show the first penalty setup before the introduction/whistle.
function startPenaltySequence(now){
 running=false;beginPen(now);const first=pen;first.state='ready';first.readyElapsed=0;
 $('notice').textContent='Preparando a primeira cobrança: '+names[first.team];
 ArenaAudio.boundary('start',()=>{},()=>{
   if(stage!=='pen'||pen!==first)return;
   const t=performance.now();started=last=t;running=true;
 },'penIntro');
}
function beginPen(now){goalWaves=[];stage='pen';setRing(0,true);pen={results:[[],[]],team:Math.random()<.5?0:1,first:null};pen.first=pen.team;$('penPanel').hidden=false;$('phase').textContent='PÊNALTIS';$('bar').style.width='100%';if($('mode').value==='penalty')$('clock').textContent='PEN';newShot(now);renderPen();}
function renderPen(){let root=$('penRows');root.replaceChildren();for(let i=0;i<2;i++){let row=document.createElement('div');row.className='penrow';let crest=document.createElement('div');crest.className='event-crest';if(imgs[i]){crest.classList.add('has-image');crest.append(crestClone(imgs[i]))}else{crest.style.background=colors[i];crest.textContent=i?'B':'A'}row.append(crest);let name=document.createElement('strong');name.textContent=names[i];row.append(name);let total=document.createElement('span');total.className='pen-total';total.textContent=pen.results[i].filter(Boolean).length;row.append(total);let marks=document.createElement('div');marks.className='pen-marks';row.append(marks);for(let j=0;j<Math.max(5,pen.results[i].length,pen.results[1-i].length);j++){let x=document.createElement('span'),v=pen.results[i][j];x.className='mark '+(v===undefined?'':v?'ok':'no');x.textContent=v===undefined?'·':v?'✓':'×';x.title='Cobrança '+(j+1)+': '+(v===undefined?'pendente':v?'convertida':'perdida');marks.append(x)}root.append(row)}}
function newShot(now){penFrames=[];penReplay=null;penLastFrame=0;let requested=penaltyWidth(),geometry=penaltyGeometry(requested),w=geometry.goalWidth||requested,L=cy+geometry.L,spotY=cy+geometry.spot,approachY=cy+geometry.approach;Object.assign(pen,{w,L,geometry,spotY,approachY,begin:now,state:'approach',approachElapsed:0,end:0,flightTime:0,netImpact:null,reboundUntil:null,hitKeeper:false,hitPost:false,reaction:0,target:null,keeper:{x:cx,y:L-r-12,rad:r,i:1-pen.team},kphase:Math.random()*Math.PI*2,aim:cx+(Math.random()*2-1)*(w/2+18),ball:{x:cx,y:spotY,rad:Number($('penBall').value)/2,i:2,mass:ballMass(),angle:0,omega:0,vx:0,vy:0},striker:{x:cx,y:approachY,rad:r,i:pen.team}});$('notice').textContent='Vai para a cobrança: '+names[pen.team];}
function shotResult(ok,reason,now){if(pen.state==='result'||pen.state==='net'||pen.state==='out')return;pen.state='result';pen.end=now;pen.results[pen.team].push(ok);renderPen();$('notice').textContent=(ok?'GOOOL! ':'')+reason;}
function penMiss(reason,now){if(pen.state==='result'||pen.state==='net'||pen.state==='out')return;pen.state='out';pen.end=now;pen.results[pen.team].push(false);if(pen.hitKeeper)ArenaAudio.penSave();else if(pen.hitPost)ArenaAudio.penPost();else ArenaAudio.penOut();renderPen();$('notice').textContent=reason;}
function nextShot(now){let a=pen.results[0],b=pen.results[1],sa=a.filter(Boolean).length,sb=b.filter(Boolean).length;let winner=null;if(a.length<=5&&b.length<=5){if(sa>sb+5-b.length)winner=0;if(sb>sa+5-a.length)winner=1;}if(a.length===b.length&&a.length>=5&&sa!==sb)winner=sa>sb?0:1;if(winner!==null){finish(winner,now);return}pen.team=1-pen.team;newShot(now);}
// Pênaltis: impactos não encerram a cobrança; a primeira colisão abre 1,5 s de rebotes. Chutes perdidos seguem vivos brevemente para mostrar a bola saindo.
function penBounce(p,b,x,y,limit,surfaceVX=0,restitution=.75,kind='post'){
  let dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy);
  if(d>=limit)return false;
  let nx=d>1e-8?dx/d:0,ny=d>1e-8?dy/d:-1;
  b.x=x+nx*(limit+.01);b.y=y+ny*(limit+.01);
  let vn=(b.vx-surfaceVX)*nx+b.vy*ny;
  if(vn<0){
    b.vx-=(1+restitution)*vn*nx;b.vy-=(1+restitution)*vn*ny;
    let tx=-ny,ty=nx,slip=(b.vx-surfaceVX)*tx+b.vy*ty-b.omega*b.rad;
    let friction=Math.max(-Math.abs(vn)*.18,Math.min(Math.abs(vn)*.18,-slip*.12));
    b.vx+=friction*tx;b.vy+=friction*ty;b.omega=Math.max(-45,Math.min(45,b.omega-friction/(.4*b.rad)));
    if(p.reboundUntil===null)p.reboundUntil=p.flightTime+1.5;
    if(kind==='keeper'){p.hitKeeper=true;stats.defense[1-p.team]++;audioEvent('kick',Math.abs(vn));}else{p.hitPost=true;stats.posts[p.team]++;audioEvent('post',Math.abs(vn));}
    $('notice').textContent=kind==='keeper'?'TOCOU NO GOLEIRO! Segue o lance':'NA TRAVE! Quase gol';
  }
  return true;
}
function penTick(now,dt){
  let p=pen;
  if(p.state==='ready'){
    p.readyElapsed+=Math.min(.05,Math.max(0,dt))*1000;
    if(p.readyElapsed>=PEN_FIRST_READY_MS){p.state='approach';p.begin=now;p.approachElapsed=0;$('notice').textContent='Vai para a cobrança: '+names[p.team];if(opt.replayEnabled)capturePenScene(now,true);}
    return;
  }
  if(p.state==='replay'){if(now-penReplay.start>=replayTotalDuration(penReplay.frames,penReplay.duration,true)){penReplay=null;p.state='result';p.end=now-950+RESTART_MS;$('notice').textContent='Gol confirmado • próxima cobrança';}return;}if(p.state==='net'){netTick(p,now,dt);return}if(p.state==='out'){let b=p.ball,n=Math.max(1,Math.ceil(dt/.0025)),h=dt/n;for(let j=0;j<n;j++){b.x+=b.vx*h;b.y+=b.vy*h;b.angle+=b.omega*h;advanceBallRoll(b,h);b.vx*=Math.exp(-.12*h);b.vy*=Math.exp(-.12*h);b.omega*=Math.exp(-1.2*h);} if(now-p.end>=900)nextShot(now);return}if(p.state==='result'){if(now-p.end>=950)nextShot(now);return}
  let t=(now-p.begin)/1000,span=p.w/2-r,kspeed=Number($('keeperSpeed').value);
  const keeperAt=time=>cx+span*Math.sin(p.kphase+time*kspeed/Math.max(span,1));
  if(p.state==='approach'){
    p.approachElapsed+=Math.min(.05,Math.max(0,dt));t=p.approachElapsed;p.begin=now-t*1000;
    p.keeper.x=keeperAt(t);
    let f=Math.min(1,t/.65),dx=p.aim-cx,dy=p.L-p.ball.y,len=Math.hypot(dx,dy),nx=dx/len,ny=dy/len;
    let tx=p.ball.x-nx*(r+p.ball.rad),ty=p.ball.y-ny*(r+p.ball.rad);
    p.striker.x=cx+(tx-cx)*f;p.striker.y=(p.approachY??cy-65)+(ty-(p.approachY??cy-65))*f;
    if(f>=1){let v=(430+Math.random()*250)*opt.kickPower;p.ball.vx=nx*v;p.ball.vy=ny*v;p.ball.omega=(Math.random()-.5)*18;stats.shots[p.team]++;stats.touches[p.team]++;stats.max[p.team]=Math.max(stats.max[p.team],v);if(Math.abs(p.aim-cx)<p.w/2-p.ball.rad)stats.on[p.team]++;liftBall(p.ball,v);audioEvent('kick',v);ArenaAudio.strongShot(Math.hypot(p.ball.vx,p.ball.vy));p.state='flight'}return;
  }
  let b=p.ball,n=Math.max(1,Math.ceil(dt/.002)),h=dt/n;
  for(let j=0;j<n;j++){
    let kt=t-dt+(j+1)*h,old=p.keeper.x;
    if(opt.reactKeeper){p.reaction=(p.reaction??0)-h;if(p.reaction<=0){p.target=clip(b.x+(Math.random()-.5)*span*.65,cx-span,cx+span);p.reaction=.19+Math.random()*.17;}let target=p.target??old;p.keeper.x=clip(old+clip((target-old)*3,-kspeed*.72,kspeed*.72)*h,cx-span,cx+span);}else p.keeper.x=keeperAt(kt);
    let kv=(p.keeper.x-old)/Math.max(h,.0001);
    p.flightTime+=h;ballDynamics(b,h);b.x+=b.vx*h;b.y+=b.vy*h;b.angle+=b.omega*h;advanceBallRoll(b,h);b.omega*=Math.exp(-1.8*h);
    if(canTouch(p.keeper,b))penBounce(p,b,p.keeper.x,p.keeper.y,r+b.rad,kv,.72,'keeper');
    let postHit=false;
    for(let sign of [-1,1]){
      let x=cx+sign*p.w/2;
      postHit=penBounce(p,b,x,p.L,b.rad+2,0,.84,'post')||postHit;
      if(b.y>p.L&&b.y<p.L+64)postHit=penBounce(p,b,x,b.y,b.rad+2,0,.84,'post')||postHit;
    }
    if(b.y-b.rad>=p.L&&Math.abs(b.x-cx)<=p.w/2-b.rad&&!goalHeightOK(b)){b.y=p.L-b.rad-.1;b.vy=-Math.abs(b.vy)*.72;b.vz=-Math.abs(b.vz||0)*.5;p.hitPost=true;if(p.reboundUntil===null)p.reboundUntil=p.flightTime+1.5;audioEvent("post",300);}if(b.y-b.rad>=p.L&&Math.abs(b.x-cx)<=p.w/2-b.rad&&goalHeightOK(b)){shotResult(true,'Gol de '+names[p.team],now);p.state='net';ArenaAudio.goal(false,b);p.netStart=now;p.netImpact=null;if(opt.replayEnabled)capturePenScene(now,true);return}
    // A parede fora da boca continua sendo saída; não confundir a trave com a parede.
    let d=Math.hypot(b.x-cx,b.y-cy),inMouth=b.y>cy&&Math.abs(b.x-cx)<=p.w/2+b.rad+2;
    if(penaltyOutside(p,b)&&!inMouth&&!postHit){penMiss(p.hitKeeper?'DEFENDEU!':'PARA FORA!',now);return}
    if(p.reboundUntil!==null&&p.flightTime>=p.reboundUntil){penMiss(p.hitKeeper?'DEFENDEU!':'NA TRAVE — sem gol',now);return}
    if(p.reboundUntil===null&&p.flightTime>=Math.max(2.35,(p.L-p.spotY)/150)){penMiss('Cobrança perdida',now);return}
  }
}
// Rede: colisão amortecida após a validação do gol, sem alterar o resultado.
function netTick(p,now,dt){
 if(p.audioReplayPending)return;const b=p.ball,h={angle:Math.PI/2},L=p.L-cy;
 dt=Math.min(dt,Math.max(0,(now-p.netStart)/1000));
 const n=Math.max(1,Math.ceil(dt/.002)),step=dt/n;
 for(let j=0;j<n;j++){
   const at=now-dt*1000+(j+1)*step*1000;
   stepBallInNet(b,h,L,p.w/2,72,false,step,contact=>{
     const pos=world(contact.u,contact.v,h);audioEvent('net',contact.speed);
     p.netImpact={x:pos.x,y:pos.y,z:contact.z,surface:contact.surface,at,strength:netVisualStrength(contact.speed,6,24,.065),duration:1100};
     if(opt.replayEnabled&&at>penLastFrame)capturePenScene(at,true);
   });
 }
 if(now-p.netStart>=2000&&netBallResting(b)){
   if(replayModes(true).length){capturePenScene(now,true);const saved={frames:penFrames.slice(),start:now,duration:Math.max(REPLAY_MS,(penFrames.at(-1).time-penFrames[0].time)*1.15)};p.audioReplayPending=true;ArenaAudio.replayIntro(()=>{if(pen!==p)return;saved.start=performance.now();penReplay=saved;p.audioReplayPending=false;p.state='replay';});}
   else{p.audioReplayPending=true;ArenaAudio.afterGoalNarration(()=>{if(pen!==p)return;p.audioReplayPending=false;p.state='result';p.end=performance.now()-950+RESTART_MS;});}
 }
}
// Goal with clearer side perspective and independent front/side/roof meshes.
function drawGoalMesh(w,L,D,lift,frameColor,netColor,imp,strong){
  const inset=Math.min(w*.18,26), sideLean=Math.min(w*.1,14), top=L-lift, seam=L+D*.2;
  const age=imp?Math.max(0,(netTime()-imp.at)/1000):99;
  const strength=imp?imp.strength:0, duration=(imp&&imp.duration?imp.duration/1000:(strong?1.5:2.0));
  function jiggle(x,y,u,v,bias=0){
    if(age>=duration)return [x,y];
    const center=imp.u??0, dist=Math.hypot(x-center,y-(L+D*.62));
    const env=Math.sin(Math.PI*Math.min(1,age/duration))*Math.exp(-(strong?1.0:1.45)*age);
    const wave=strength*(strong?1.9:1.18)*env*Math.cos((strong?16:13)*age-dist*.03)*Math.exp(-dist*dist/(strong?12000:6800))*(.3+.7*Math.sin(Math.PI*Math.min(.98,v)))*(1-.35*Math.abs(u));
    return [x+wave*(u*.34+bias*.2),y+wave];
  }
  function front(u,v){const x=u*(w-inset*Math.max(0,v-.12)), y=L+D*v; return jiggle(x,y,u,v,0)}
  function roof(u,v){const x=u*(w-inset*v)-u*sideLean*v, y=top+(seam-top)*v; return jiggle(x,y,u,v,u)}
  function side(sign,u,v){const x=sign*(w-sideLean*u-inset*v), y=top+(L+D-top)*v; return jiggle(x,y,sign*(1-u*.25),v,sign)}
  function line(fn,n=24){g.beginPath();for(let i=0;i<=n;i++){const p=fn(i/n);i?g.lineTo(...p):g.moveTo(...p)}g.stroke()}
  function path(pts,fill=null){g.beginPath();pts.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.closePath(); if(fill){g.fillStyle=fill;g.fill();} g.stroke();}
  g.save();g.lineJoin='round';g.lineCap='round';
  g.strokeStyle=netColor;g.globalAlpha=.18;g.lineWidth=1.1;
  path([roof(-1,0),roof(1,0),front(1,.02),front(-1,.02)],'#ffffff07');
  path([side(-1,0,0),side(-1,1,0),front(-1,1),front(-1,0)],'#ffffff06');
  path([side(1,0,0),side(1,1,0),front(1,1),front(1,0)],'#ffffff06');
  path([front(-1,0),front(1,0),front(1,1),front(-1,1)],'#ffffff08');
  g.strokeStyle=netColor;g.globalAlpha=.62;g.lineWidth=.82;
  const cols=Math.max(6,Math.ceil(w*2/10));
  for(let i=0;i<=cols;i++)line(t=>front(-1+2*i/cols,t),18);
  for(let i=0;i<=10;i++)line(t=>front(2*t-1,i/10),24);
  for(let i=0;i<=cols;i++)line(t=>roof(-1+2*i/cols,t),10);
  for(let i=0;i<=4;i++)line(t=>roof(2*t-1,i/4),24);
  for(let i=0;i<=7;i++)line(t=>side(-1,i/7,t),16);
  for(let i=0;i<=4;i++)line(t=>side(-1,t,i/4),16);
  for(let i=0;i<=7;i++)line(t=>side(1,i/7,t),16);
  for(let i=0;i<=4;i++)line(t=>side(1,t,i/4),16);
  g.globalAlpha=1;g.strokeStyle=frameColor;g.lineWidth=3.4;
  g.beginPath(); let p=front(-1,0); g.moveTo(...p); p=side(-1,0,0); g.lineTo(...p); p=roof(-1,0); g.lineTo(...p); p=roof(1,0); g.lineTo(...p); p=side(1,0,0); g.lineTo(...p); p=front(1,0); g.lineTo(...p); g.stroke();
  g.beginPath(); p=front(-1,0); g.moveTo(...p); p=front(-1,1); g.lineTo(...p); p=front(1,1); g.lineTo(...p); p=front(1,0); g.lineTo(...p); g.stroke();
  g.strokeStyle=netColor;g.globalAlpha=.92;g.lineWidth=1.4;
  g.beginPath(); p=side(-1,0,0); g.moveTo(...p); p=side(-1,1,0); g.lineTo(...p); p=front(-1,1); g.lineTo(...p); g.stroke();
  g.beginPath(); p=side(1,0,0); g.moveTo(...p); p=side(1,1,0); g.lineTo(...p); p=front(1,1); g.lineTo(...p); g.stroke();
  g.restore();
}
// V5.2 — layered goal rendering. Physical mouth stays at L in every model.
let replayDrawTime=null;
function netTime(){return replayDrawTime??performance.now();}
function clipGoalObject(b){const z=b.z||0,r=b.rad*(1+Math.min(.18,z/500))+1;g.beginPath();g.arc(b.x,b.y-z*.38,r,0,2*Math.PI);g.clip();}
function paintGoal(h,imp){g.save();g.translate(cx,cy);g.rotate(h.angle-Math.PI/2);const L=goalLine(h),model=$('sideGoalModel').value;drawSideGoal(half,L,model==='cable'&&!football?Math.max(72,2*r+6):72,model,imp);g.restore();}
function drawSideGoalLegacy(w,L,D,model,imp){
 const taper=model==='box'?0:model==='slope'?.18:.09,roof=model==='box'?18:model==='slope'?13:22;
 const age=imp?Math.max(0,(netTime()-imp.at)/1000):99,duration=imp?((imp.duration||2000)/1000):2;
 function point(u,v){let y=L+D*v,x=u*w*(1-taper*v);if(age<duration){const e=Math.sin(Math.PI*age/duration)*Math.exp(-age*1.1),d=x-(imp.u||0);y+=imp.strength*1.35*e*Math.sin(age*17-v*3-d*.035)*Math.sin(Math.PI*v*.9)*Math.exp(-d*d/7000);}return [x,Math.max(L,y)];}
 function trace(fn,n=22){g.beginPath();for(let i=0;i<=n;i++){const q=fn(i/n);i?g.lineTo(...q):g.moveTo(...q);}g.stroke();}
 function strokePath(points){g.beginPath();points.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();}
 g.save();g.lineCap='round';g.lineJoin='round';
 const a=point(-1,0),b=point(1,0),d=point(-1,1),e=point(1,1);
 g.fillStyle='#08171042';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.lineTo(...e);g.lineTo(...d);g.closePath();g.fill();
 const cols=Math.max(6,Math.ceil(w*2/9));g.strokeStyle='#effaf0a8';g.lineWidth=.85;
 for(let i=0;i<=cols;i++)trace(t=>point(-1+2*i/cols,t));
 for(let j=1;j<=9;j++)trace(t=>point(t*2-1,j/9));
 g.strokeStyle='#a7b7b1';g.lineWidth=4;strokePath([a,d,e,b]);g.strokeStyle='#f5faf7';g.lineWidth=2.6;strokePath([a,d,e,b]);
 // The ground line is drawn separately, in the arena style, below the players.
 const band=model==='box'?.16:model==='slope'?.055:.12;
 for(const sign of [-1,1]){
   const edge=t=>point(sign,t),inner=t=>point(sign*(1-band*Math.sin(Math.PI*t/2)),t);
   g.fillStyle='#d8f0e90a';g.beginPath();g.moveTo(...edge(0));for(let j=1;j<=20;j++)g.lineTo(...edge(j/20));for(let j=20;j>=0;j--)g.lineTo(...inner(j/20));g.closePath();g.fill();
   g.strokeStyle='#d2e1d9a8';g.lineWidth=.9;trace(inner);
   for(let j=1;j<=6;j++){const v=j/7;strokePath([edge(v),inner(v)]);} 
   if(model!=='slope'){g.strokeStyle='#d9e8df8c';g.lineWidth=.75;trace(t=>{let a=edge(t),b=inner(t);return [(a[0]+b[0])/2,(a[1]+b[1])/2];});}
 }
 g.restore();
}
// V5.5: exact overhead projection, x across the mouth, y OUTSIDE the pitch.
// Only the front bar and the two detached anchor points are rigid.
function drawSideGoalCable(w,L,D,imp){
 const sag=Math.min(D*.22,w*.25), gap=18, poleR=3;
 const age=imp?Math.max(0,(netTime()-imp.at)/1000):99;
 const duration=imp?(imp.duration||2000)/1000:2;
 const active=!!(imp&&age<duration);
 const envelope=active?Math.sin(Math.PI*Math.min(1,age/duration))*Math.exp(-age*1.18):0;
 const impactU=active?(imp.u||0)/Math.max(1,w):0;
 function rear(u){
   const k=Math.max(0,Math.min(1,(Math.abs(u)-.56)/.44));
   return D-sag+sag*k*k*(3-2*k);
 }
 function point(u,t){
   let x=u*w,y=L+rear(u)*t;
   if(active){
     const du=u-impactU;
     const dpx=(u*w)-(imp.u||0);
     const spread=Math.exp(-(dpx*dpx)/(w*w*1.65));
     const ripple=Math.cos(14.5*age-2.3*t-Math.abs(dpx)*.05);
     const base=(imp.strength||8)*1.9*envelope*spread*ripple;
     const rearWeight=.28+.98*t;
     const sideBoost=.55+.95*Math.pow(Math.abs(u),1.25)*(.25+.75*t);
     const weight=Math.min(1.95,rearWeight*sideBoost);
     y+=base*weight;
     const sway=Math.sin(Math.PI*Math.min(.98,t))*(.22+.78*Math.pow(Math.abs(u),1.15));
     x+=base*.22*sway*Math.sign(du||u||1);
   }
   return [Math.max(-w-Math.min(w*.65,10*(opt.netFlex??1)),Math.min(w+Math.min(w*.65,10*(opt.netFlex??1)),x)),Math.max(L,y)];
 }
 function trace(fn,n=32){g.beginPath();for(let j=0;j<=n;j++){let p=fn(j/n);j?g.lineTo(...p):g.moveTo(...p);}g.stroke();}
 function outline(){g.beginPath();g.moveTo(-w,L);g.lineTo(w,L);for(let j=0;j<=16;j++)g.lineTo(...point(1,j/16));for(let j=1;j<=64;j++)g.lineTo(...point(1-2*j/64,1));for(let j=15;j>=0;j--)g.lineTo(...point(-1,j/16));g.closePath();}
 g.save();g.lineCap='round';g.lineJoin='round';
 outline();g.fillStyle='#c4d6ca12';g.fill();
 g.save();outline();g.clip();
 const cols=Math.max(6,Math.round(w*2/8)),rows=Math.max(6,Math.round(D/8));
 g.strokeStyle='#dfeee3a0';g.lineWidth=.85;
 for(let j=0;j<=cols;j++){let u=-1+2*j/cols;trace(t=>point(u,t),18);}
 for(let j=1;j<=rows;j++){const v=j/rows*D;trace(t=>{const u=2*t-1;return point(u,v/rear(u));},48);}
 g.restore();
 // reveal the hidden lower side net during strong lateral deformation
 if(active){
   for(const sign of [-1,1]){
     const sideEnergy=envelope*Math.max(0,.22+.78*Math.abs(impactU*sign));
     if(sideEnergy<.03)continue;
     const expose=Math.min(12*(opt.netFlex??1), (imp.strength||8)*.34*sideEnergy);
     const side=t=>point(sign,t), hidden=t=>{const a=side(t);return [a[0]-sign*expose*(.25+.75*Math.sin(Math.PI*t)), a[1]+expose*(.18+.82*t)];};
     g.fillStyle='rgba(223,238,227,'+(0.05+.10*sideEnergy)+')';
     g.beginPath(); let s0=side(0), h0=hidden(0); g.moveTo(...s0); g.lineTo(...h0);
     for(let j=1;j<=18;j++)g.lineTo(...hidden(j/18));
     for(let j=18;j>=0;j--)g.lineTo(...side(j/18));
     g.closePath(); g.fill();
     g.strokeStyle='rgba(223,238,227,'+(0.28+.30*sideEnergy)+')'; g.lineWidth=.78;
     for(let j=1;j<=4;j++){const mix=j/5; trace(t=>{const a=side(t),b=hidden(t); return [a[0]+(b[0]-a[0])*mix,a[1]+(b[1]-a[1])*mix];},16);}   
   }
 }
 g.strokeStyle='#dfeee3a0';g.lineWidth=.85;outline();g.stroke();
 for(const sign of [-1,1]){
   const px=sign*w,py=L+D+gap,edge=point(sign,1);
   g.beginPath();g.moveTo(px,py);g.lineTo(...edge);g.strokeStyle='#e2eee6b8';g.lineWidth=.85;g.stroke();
   g.beginPath();g.arc(px,py,poleR,0,2*Math.PI);g.fillStyle='#f4f8f4';g.fill();
   g.beginPath();g.arc(px,py,1.1,0,2*Math.PI);g.fillStyle='#456254';g.fill();
 }
 g.restore();
}
function drawSideGoal(w,L,D,model,imp){
 if(model==='cable') return drawSideGoalCable(w,L,D,imp);
 return drawSideGoalLegacy(w,L,D,model,imp);
}
function drawPenaltyNet(p,overlay=false){if(!p)return;g.save();g.translate(cx,0);const imp=p.netImpact?{...p.netImpact,u:p.netImpact.x-cx}:null;drawGoalMesh(p.w/2,p.L,72,22,'#ffffff','#ffffff',imp,true);g.restore();if(!overlay)drawArenaGoalLine({angle:Math.PI/2},p.w/2,p.L-cy,false);}
function paintPenaltyMarks(p,color){const art=penaltyMarkings(p);g.save();g.translate(cx,cy);g.strokeStyle=color;g.fillStyle=color;g.lineWidth=1.8;g.beginPath();for(const [a,b] of art.lines){g.moveTo(...a);g.lineTo(...b);}g.stroke();for(const [x,y,r] of art.dots){circle(x,y,r);g.fill();}g.restore();}
function drawPen(){if(pen)drawPenaltyStadium(pen,false); }
function shortName(name){return Array.from(String(name||'').trim().replace(/\s+/g,'').toLocaleUpperCase('pt-BR')).slice(0,3).join('');}
function drawBroadcastScorebug(){if(mobileLayout.matches||!rectangular()||$('mode').value==='penalty')return;g.save();const x=18,y=16,w=330,h=58,r=16;g.fillStyle='rgba(6,16,13,.86)';g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=1.2;g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();g.fill();g.stroke();g.fillStyle='rgba(112,233,160,.2)';g.fillRect(x+116,y+9,98,40);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='700 13px system-ui';g.fillText(shortName(names[0]),x+58,y+19);g.fillText(shortName(names[1]),x+272,y+19);g.font='900 24px system-ui';g.fillText(scores[0],x+138,y+30);g.fillText('×',x+166,y+30);g.fillText(scores[1],x+194,y+30);g.font='700 12px system-ui';g.fillStyle='#8fd4ad';g.fillText($('clock').textContent+' • '+$('phase').textContent,x+166,y+48);for(let i=0;i<2;i++){const cx0=i===0?x+26:x+240, cy0=y+29, rr=15;g.save();g.beginPath();g.arc(cx0,cy0,rr,0,Math.PI*2);g.clip();if(imgs[i]){paintFittedCrest(g,imgs[i],cx0,cy0,1.92*rr);}else{g.fillStyle=colors[i];g.fillRect(cx0-rr,cy0-rr,rr*2,rr*2);g.fillStyle='#fff';g.font='900 15px system-ui';g.fillText(i?'B':'A',cx0,cy0+1);}g.restore();g.beginPath();g.arc(cx0,cy0,rr,0,Math.PI*2);g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=1.4;g.stroke();}g.restore();}
function loop(now){if(n3PauseAt){const d=Math.max(0,now-last);if(stage==='extra')extraStart+=d;else started+=d;if(kickUntil>last)kickUntil+=d;if(flashUntil>last)flashUntil+=d;last=now;syncNeonHUD();syncN2HudRail(now);ArenaAudio.tick(now);Studio.tick(now);requestAnimationFrame(loop);return;}goalWaves=goalWaves.filter(k=>now-k.at<(k.duration||650));if(running){let dt=Math.min(Math.max(0,(now-last)/1000),.05);if(stage==='pen'){penTick(now,dt);if(opt.replayEnabled&&pen&&['approach','flight','net'].includes(pen.state))capturePenScene(now);}else if(stage==='extraWait'){/* Passive transition is handled by tickFinalCoast. */}else{let isExtra=stage==='extra';if(goalAnim||restartUntil||setPiece){if(restartUntil)updateRestartWhistle(now);const paused=setPiece?Math.max(0,now-Math.max(last,setPiece.start)):goalAnim?Math.max(0,now-Math.max(last,goalAnim.start)):Math.max(0,Math.min(now,restartUntil)-last);if(isExtra)extraStart+=paused;else started+=paused;if(restartUntil&&now>=restartUntil){dt=Math.min(dt,Math.max(0,(now-Math.max(last,restartUntil))/1000));restartUntil=0;$('notice').textContent=kickoff?'Saída de bola: '+names[kickoff.team]:'A bola está rolando!';}}let total=isExtra?Number($('extraDuration').value):60,interval=2,period=(total-interval)/2,real=(now-(isExtra?extraStart:started))/1000,base=isExtra?90:0,minutes=isExtra?15:45;let m=real<period?base+real/period*minutes:real<period+interval?base+minutes:base+minutes+Math.min(1,(real-period-interval)/period)*minutes;clockAt(m);setRing(real<period?real/period:real<period+interval?1:(real-period-interval)/period);$('bar').style.width=Math.min(100,real/total*100)+'%';$('phase').textContent=(isExtra?'PRORROGAÇÃO • ':'')+(real<period?'1º TEMPO':real<period+interval?'INTERVALO':'2º TEMPO');if(goalAnim){tickGoalAnimation(now,dt);}else if(setPiece){tickSetPiece(now);}else if(restartUntil){/* Reposição parada por dois segundos, sem consumir relógio. */}else if(real>=total){endPeriod(now)}else if(real>=period&&(isExtra?!extraHalf:!halfDone)){beginInterval(now,isExtra?'extraHalf':'half');}else{if(now>flashUntil&&!kickoff)$('notice').textContent='A bola está rolando!';if(now<kickUntil){arenaAngle=(arenaAngle+rotationRate()*dt)%(2*Math.PI);}if(now>=kickUntil){let n=Math.max(1,Math.ceil(dt/.003));for(let j=0;j<n;j++){statsTick(dt/n);step(dt/n,now);if(now<kickUntil||setPiece)break}}}}last=now;}if(finalCoast)tickFinalCoast(now);if(sideChange)tickSideChange(now);tickPeriodBanner(now);tickPenWait(now);renderFrame(now);drawSetPieceOverlay(now);drawPeriodBanner(now);drawGrassAnnouncement(now);syncN2HudRail(now);ArenaAudio.tick(now);Studio.tick(now);requestAnimationFrame(loop)}
$('ownEnabled').onchange=()=>{$('strictOwn').disabled=!football||!$('ownEnabled').checked;};

let totoTime=0,totoRound=-1,totoActive=new Set();
function totoMode(){return $('mode').value==='toto';}
function showGroups(){const mode=$('mode').value;$('keeperAreaClear').disabled=$('settingsPanel').hidden||mode!=='football'||!$('matchKeepers').checked||!$('reactKeeper').checked;for(const el of document.querySelectorAll('[data-modes]'))el.hidden=!el.dataset.modes.split(' ').includes(mode);$('fieldProportionGroup').hidden=!(mode==='toto'||(['classic','football'].includes(mode)&&$('arenaShape').value==='rect'));const size=Number($('teamSize').value),applicable=mode==='football'&&(size===3||size===7);$('coverageGroup').hidden=!applicable;$('defensiveCoverage').disabled=$('settingsPanel').hidden||!applicable||num('ai')===0;$('coverageHelp').textContent=num('ai')===0?'Selecione IA semiautomática ou tática para habilitar a cobertura.':(size===7?'Dois jogadores de linha':'Um jogador de linha')+' cobre'+(size===7?'m':'')+' o gol; os demais atacam. Os papéis alternam durante a partida; o goleiro é independente.';}
function totoChoose(){totoActive=new Set();const count=Number($('totoCount').value);for(let team=0;team<2;team++){const pool=balls.filter(p=>p.i===team&&!p.keeper);for(let j=0;j<Math.min(count,pool.length);j++){const k=Math.floor(Math.random()*(pool.length-j));[pool[k],pool[pool.length-1-j]]=[pool[pool.length-1-j],pool[k]];totoActive.add(pool[pool.length-1-j].uid);}}}
function spawnToto(){
 balls=[];totoTime=0;totoRound=0;
 const count=Number($('totoFormation').value),n=(count-3)/2,rad=Number($('totoPlayer').value)/2;
 const lines=count===433?[1,4,3,3]:count===352?[1,3,5,2]:[1,n,n,2],dist=[rad+8,100*RX/285,170*RX/285,235*RX/285],numbers=[[1],[2,3,4,6],[5,8,10,11,12],[7,9,13]];
 for(let i=0;i<2;i++)for(let line=0;line<4;line++)for(let j=0;j<lines[line];j++){
  const k=lines[line],base=cy-RY+(j+.5)*2*RY/k,spreadBoost=count<=9?16:0,amp=line===0?Math.max(0,half-rad-4):Math.max(0,Math.min(RY-rad-Math.abs(base-cy)-3,Math.max(18,Math.min(104,RY/k-rad-5+spreadBoost+(k<=2?20:0)))));
  const phase=Math.random()*Math.PI*2,f=.95+Math.random()*.25;
  balls.push({i,uid:i*100+line*10+j,number:numbers[line][j],keeper:line===0,rad,mass:Infinity,x:cx+sideSign(i)*(RX-dist[line]),y:base+amp*Math.sin(phase),base,amp,phase,f,target:f,change:.4+Math.random()*1.5,ring:Math.random()*Math.PI*2,vx:0,vy:0});
 }
 const b={x:cx,y:cy,vx:0,vy:0,i:2,rad:Number($('totoBall').value)/2,mass:ballMass(),angle:0,omega:0,still:0};balls.push(b);neutralKick(b);totoChoose();
}
// V7.4 — release into the entitled team's half, not into a stationary player.
function setupKickoff(team){
 const b=balls.find(p=>p.i===2),h=goals().find(g=>g.owner===team);if(!b||!h)return;
 narrationPasses.delete(b);b.x=cx;b.y=cy;b.z=0;b.vz=0;b.omega=0;b.rollX=0;b.rollY=0;b.still=0;b.forcedAir=false;b.trap=null;b.trapCooldown=0;
 shooter=null;lastTouch=previousTouch=lastFieldTouch=null;lastFieldTouchByTeam=[null,null];if(stats)stats.last=stats.previous=null;
 // A freely rolling ball, with randomized side and angle. Prefer a clear initial lane.
 const players=balls.filter(p=>p.i!==2),side=Math.random()<.5?-1:1;
 const candidates=Array.from({length:12},(_,i)=>h.angle+(i<6?side:-side)*(28+Math.random()*37)*Math.PI/180);
 const clearance=a=>{const nx=Math.cos(a),ny=Math.sin(a);return Math.min(...players.map(p=>{const t=clip((p.x-cx)*nx+(p.y-cy)*ny,0,85);return Math.hypot(p.x-cx-nx*t,p.y-cy-ny*t)-p.rad-b.rad;}));};
 const a=candidates.find(a=>clearance(a)>12)??candidates.reduce((best,a)=>clearance(a)>clearance(best)?a:best,candidates[0]);
 const v=190+Math.random()*65;b.vx=Math.cos(a)*v;b.vy=Math.sin(a)*v;
 kickoff={team,remaining:.85};
}
function stepKickoff(dt,now){
 // Merely a short notice; every player and every normal collision remains active.
 if(kickoff){kickoff.remaining-=dt;if(kickoff.remaining<=0)kickoff=null;}
 return false;
}
function stepToto(dt,now){
 totoTime+=dt;if(Math.floor(totoTime/4)!==totoRound){totoRound=Math.floor(totoTime/4);totoChoose();}
 const base=Number($('totoSpeed').value),varPct=Number($('totoVariation').value)/100,b=balls.find(p=>p.i===2);if(!b)return;
 for(const p of balls){if(p.i===2)continue;p.change-=dt;if(p.change<=0){p.target=Math.max(.12,1+(Math.random()*2-1)*varPct);p.change=.65+Math.random()*2;}p.f+=(p.target-p.f)*Math.min(1,dt*3);const rate=base*p.f*1.8;totoMove(p,b,dt,rate);p.ring=(p.ring+5*dt)%(2*Math.PI);}
 ballDynamics(b,dt);b.x+=b.vx*dt;b.y+=b.vy*dt;b.angle+=b.omega*dt;b.omega*=Math.exp(-1.8*dt);advanceBallRoll(b,dt);
 for(const p of balls){if(p.i===2||!canTouch(p,b))continue;let dx=b.x-p.x,dy=b.y-p.y,d=Math.hypot(dx,dy),a=Math.atan2(dy,dx),delta=Math.atan2(Math.sin(a-p.ring),Math.cos(a-p.ring)),power=((p.keeper&&!(p.cool>0))||(!p.keeper&&totoActive.has(p.uid)&&!(p.cool>0)&&Math.abs(delta)<.85)),lim=p.rad+b.rad+(power?7:0);if(d>=lim)continue;let nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;b.x=p.x+nx*(lim+.01);b.y=p.y+ny*(lim+.01);let vn=b.vx*nx+(b.vy-p.vy)*ny;if(vn<0){const oldVz=b.vz||0;narrationBeforeContact(p,b);let e=opt.original?1.96:1+pairElastic(),impulse=-e*vn*b.mass;b.vx-=e*vn*nx;b.vy-=e*vn*ny;spinPair(p,b,nx,ny,impulse);kickEffects(p,b,-vn);registerTouch(p);if(power){let mult=p.keeper?Math.max(2.1,Number($('totoBoost').value)):Number($('totoBoost').value);sprintImpact(p,b,nx,ny,mult);if(p.keeper&&Math.random()<.7){b.forcedAir=true;b.vz=Math.max(b.vz||0,clip(180+Math.hypot(b.vx,b.vy)*.16,185,330));}flashUntil=now+400;$('notice').textContent=p.keeper?'🧤 Sprint fixo do goleiro • '+names[p.i]:'⚡ Sprint • '+names[p.i];}narrationAfterContact(p,b,oldVz);}}
 boundary(b);checkClearanceNarration(b);const h=scoredGoal(b);if(h){let actor=shooter,who=actor===null?null:1-h.owner,own=actor===h.owner;const deflection=own&&lastTouch?.number===1&&previousTouch?.team===1-h.owner;if(deflection){actor=1-h.owner;own=false;}if(own&&!validOwnGoal(actor))who=null;if(who!==null){scores[who]++;updateScore();recordGoal(who,own,actor,deflection?previousTouch?.number:lastTouch?.number,b);$('notice').textContent=(own?'GOL CONTRA! ':'GOL! ')+names[who];startGoalAnimation(b,h,now,who);kickUntil=now+GOAL_ANIM_MS;}else{spawn();$('notice').textContent='Gol anulado';flashUntil=now+900;}return;}
 if(Math.abs(b.x-cx)>RX+100||Math.abs(b.y-cy)>RY+100){spawn();return;}
 releaseTrappedBall(b,dt,now);let v=Math.hypot(b.vx,b.vy);b.still=(b.z||0)>0||b.vz>0?0:v<35?b.still+dt:0;if(b.still>.65){neutralKick(b);v=Math.hypot(b.vx,b.vy);}if(v>850){b.vx*=850/v;b.vy*=850/v;}else if(!opt.friction&&v>1&&v<140){b.vx*=140/v;b.vy*=140/v;}
 b.omega=Math.max(-45,Math.min(45,b.omega));
}
function drawSprintIndicators(){if(['pen','penEnd'].includes(stage)||!opt.footballSprint)return;for(const p of balls){const showKeeper=p.keeper&&(totoMode()||football);const showToto=totoMode()&&totoActive.has(p.uid);const showFootball=football&&!p.keeper&&p.sprinting;if(p.i===2||!(showKeeper||showToto||showFootball))continue;g.save();g.shadowColor='#ffc839';g.shadowBlur=10;g.strokeStyle=showKeeper?'#ffda63':p.cool>0?'#a6a6a6':'#ffcf4b';g.lineWidth=3.5;g.lineCap='round';const a=showKeeper?(p.phase||0)*1.7:(p.ring||0);if(showKeeper){g.globalAlpha=.98;g.lineWidth=5;const rr=p.rad+10;const bars=3;for(let i=0;i<bars;i++){const start=a+i*(Math.PI*2/bars)+.12,end=start+.82;g.beginPath();g.arc(p.x,p.y,rr,start,end);g.stroke();}}else{g.lineWidth=4;const rr=p.rad+6;const bars=showFootball?2:1;if(showFootball){for(let i=0;i<bars;i++){const start=(p.ring||0)+i*Math.PI+.18,end=start+.82;g.beginPath();g.arc(p.x,p.y,rr,start,end);g.stroke();}}else{g.beginPath();g.arc(p.x,p.y,rr,a-.85,a+.85);g.stroke();}}g.restore();}}

for(const id of ['totoBall','totoPlayer','totoBoost','totoCount','totoSpeed','totoVariation'])$(id).oninput=()=>{$(id+'Value').textContent=$(id).value;settings();};
$('totoFormation').onchange=settings;

$('ballFile').onchange=()=>{const f=$('ballFile').files[0];if(!f)return;const token=++ballRequest,u=URL.createObjectURL(f),im=new Image();im.onload=()=>{try{if(token===ballRequest){loadBallTexture(im);draw();}}catch(e){$('ballStatus').textContent='Não foi possível aplicar a imagem.';}finally{URL.revokeObjectURL(u);}};im.onerror=()=>{URL.revokeObjectURL(u);if(token===ballRequest)$('ballStatus').textContent='Imagem inválida.';};im.src=u;};
$('ballDefault').onclick=()=>{ballRequest++;ballCustom=null;$('ballFile').value='';$('ballStatus').textContent='Bola 3D original restaurada.';draw();};

/* V5 modules */
// Module 1: settings and physics. All values are cached outside the inner loop.
const newControlIds=[...GRASS_CONTROLS,...N3_CONTROLS,'keeperAreaClear','foulsEnabled','matchFoulsPenalty','foulStrictness','foulCamera','neonPlayerModel','neonCrestMode','neonSphereQuality','neonSphereResidual','neonSphereShadow','neonSphereRoll','netElastic','netFlex','replayAdText','neonDiscStyle','neonTrailEnabled','neonTrailLength','classicVisual','neonTitle','neonColor0','neonColor1','neonColor0Second','neonColor1Second','neonColor0Third','neonColor1Third','neonTricolor0','neonTricolor1','neonRotateColors','normalReplay','replayProfile','replayOrder','resetReplayOrder','sideGoalModel','classicObstacles','footballSprint','suspendedReplay','craneReplay','craneStyle','frontGoalReplay','suspendedHeight','keeperBoost','penBall','profile','friction','mass','curve','elastic','kickPower','air','airChance','ai','avoidOwn','defensiveCoverage','reactKeeper','attributes','fatigue','freeSprint','directional','cooldown','coordinated','environment','replayEnabled','ballReplay','keeperGoalReplay','shooterReplay','oppositeKeeperReplay','camera','sound','volume','voice','audioVoice','audioCrowd','audioBounce','audioWhistle','audioFx','audioDuckAmount','audioDuck','audioDynamicCrowd','audioImpactDynamic','savePrefs','restorePrefs','exportPrefs','importPrefs'];
const opt={};const num=id=>Number($(id).value),yes=id=>$(id).checked,clip=(x,a,b)=>Math.max(a,Math.min(b,x));
function readOptions(){opt.netElastic=clip(num('netElastic')/100,0,.8);opt.netFlex=clip(num('netFlex'),.5,3);$('netElasticOut').textContent=Math.round(opt.netElastic*100)+'%';$('netFlexOut').textContent=opt.netFlex.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'×';opt.suspendedHeight=clip(num('suspendedHeight')||1.5,1,5);$('suspendedHeightOut').textContent=opt.suspendedHeight.toLocaleString('pt-BR',{minimumFractionDigits:1,maximumFractionDigits:1})+'×';$('keeperBoostOut').textContent=num('keeperBoost').toFixed(1)+'×';opt.keeperBoost=num('keeperBoost');$('penBallValue').textContent=$('penBall').value;for(const id of ['friction','mass','curve','elastic','kickPower','airChance','volume']){opt[id]=num(id)/100;$(id+'Out').textContent=num(id)+'%';}for(const id of ['air','reactKeeper','attributes','fatigue','freeSprint','directional','cooldown','coordinated','replayEnabled','ballReplay','keeperGoalReplay','shooterReplay','oppositeKeeperReplay','suspendedReplay','craneReplay','frontGoalReplay','camera','sound','voice'])opt[id]=yes(id);opt.normalReplay=yes('normalReplay');opt.replayEnabled=opt.replayEnabled&&replayCameraOrder().some(m=>$(REPLAY_CAMERA_IDS[m]).checked);opt.ai=num('ai');opt.avoidOwn=yes('avoidOwn');opt.defensiveCoverage=yes('defensiveCoverage');opt.environment=$('environment').value;opt.original=$('profile').value==='original';opt.footballSprint=yes('footballSprint');opt.classicObstacles=num('classicObstacles');}
const presets={original:[0,32,0,98,100,0,25,false,false,false,false,false,false,false,false],arcade:[8,28,35,95,120,0,20,false,false,false,true,true,false,false,false],sim:[22,32,35,90,108,1,15,true,true,true,true,true,true,true,true],real:[42,36,65,82,105,2,25,true,true,true,true,true,true,true,true]};
function applyProfile(){let p=presets[$('profile').value];if(!p)return;$('avoidOwn').checked=true;$('defensiveCoverage').checked=['sim','real'].includes($('profile').value);['friction','mass','curve','elastic','kickPower','ai','airChance','air','reactKeeper','attributes','freeSprint','directional','fatigue','cooldown','coordinated'].forEach((id,i)=>{if($(id).type==='checkbox')$(id).checked=p[i];else $(id).value=p[i];});settings();}
function ballMass(){return opt.mass||.32}function pairElastic(){return opt.elastic??.98}function wallElastic(b){return opt.original?1:pairElastic()}
function ballDynamics(b,dt){let v=Math.hypot(b.vx,b.vy),z=b.z||0;if(opt.curve&&v>1){let a=clip((b.omega||0)*opt.curve*.028,-1.8,1.8)*dt,co=Math.cos(a),si=Math.sin(a);[b.vx,b.vy]=[b.vx*co-b.vy*si,b.vx*si+b.vy*co];}let f=Math.exp(-opt.friction*(z>0?.12:opt.environment==='rain'?.65:1.35)*dt);b.vx*=f;b.vy*=f;if(opt.air||b.forcedAir){b.vz=(b.vz||0)-650*dt;b.z=z+b.vz*dt;if(b.z<=0){if(z>0&&b.vz<-20)audioEvent('bounce',-b.vz);b.z=0;b.vz=Math.abs(b.vz)>45?-b.vz*.43:0;if(!b.vz)b.forcedAir=false;}}else{b.z=0;b.vz=0;}}
function liftBall(b,v){if(opt.air&&v>160&&(b.z||0)<5&&Math.random()<opt.airChance){b.vz=clip(90+v*.28,110,300);}}
function releaseTrappedBall(b,dt,now){
 b.trapCooldown=Math.max(0,(b.trapCooldown||0)-dt);if(!opt.ai||b.trapCooldown>0||(b.z||0)>5||b.vz>20){b.trap=null;return false;}
 const near=balls.filter(p=>p.i!==2&&Math.hypot(p.x-b.x,p.y-b.y)<p.rad+b.rad+16);
 if(near.length<2){if(b.trap){b.trap.gap=(b.trap.gap||0)+dt;if(b.trap.gap>.09)b.trap=null;}return false;}
 let q=b.trap;if(!q||Math.hypot(b.x-q.x,b.y-q.y)>32){q=b.trap={x:b.x,y:b.y,t:0,gap:0};}q.gap=0;q.t+=dt;if(q.t<.34)return false;
 let dx=cx-b.x,dy=cy-b.y,L=Math.hypot(dx,dy);if(L<35){dx=b.x-near.reduce((a,p)=>a+p.x,0)/near.length;dy=b.y-near.reduce((a,p)=>a+p.y,0)/near.length;L=Math.hypot(dx,dy);}if(L<1){dx=1;dy=0;L=1;}
 narrationPasses.delete(b);if(narrationNearEdge(b))ArenaAudio.longPass();b.vx=dx/L*310;b.vy=dy/L*310;b.z=Math.max(...near.map(p=>p.keeper?50:Math.max(25,p.rad*1.5)))+b.rad*.25+4;b.vz=235;b.forcedAir=true;b.still=0;b.trap=null;b.trapCooldown=1.15;
 if(now!==undefined){flashUntil=now+650;$('notice').textContent='A bola escapou por cima da marcação!';}return true;
}
function canTouch(p,b){return (b.z||0)<(p.keeper?50:Math.max(25,p.rad*1.5))+b.rad*.25;}
function goalHeightOK(b){return b.i!==2||(b.z||0)+2*b.rad<=Math.max(72,2*b.rad+8);}
// V12.14.2: only a real airborne football crossing in the upper half of the mouth.
function upperGoalAudio(b){return !!b&&b.i===2&&Number.isFinite(b.rad)&&b.rad>0&&Number.isFinite(b.z)&&b.z>0&&goalHeightOK(b)&&b.z+b.rad>=Math.max(72,2*b.rad+8)*.5;}
function highGoalBounce(b){if(goalHeightOK(b))return false;for(const h of allowedGoals(b)){let p=local(b,h),L=goalLine(h);if(p.v>L-b.rad&&p.v<L+b.rad*3&&Math.abs(p.u)<half){let pos=world(p.u,L-b.rad-.1,h),co=Math.cos(h.angle),si=Math.sin(h.angle),v=b.vx*co+b.vy*si;b.x=pos.x;b.y=pos.y;if(v>0){b.vx-=1.72*v*co;b.vy-=1.72*v*si;b.vz=-Math.abs(b.vz||0)*.5;impactEvent(b,v,true);}return true;}}return false;}
function kickEffects(p,b,v){ArenaAudio.header(p,b,v);p.lastImpact=v;let power=opt.kickPower*(opt.attributes?attribute(p).force:1);if(p.keeper){power*=opt.keeperBoost||2;stats.sprints[p.i]++;}b.vx*=power;b.vy*=power;
 // Optional intent only at an actual contact, never a remote or guaranteed goal.
 if(opt.ai&&v>80&&!p.keeper&&!totoMode()&&stats.clock-(p.lastKick??-1)>.32){const h=goals().find(h=>h.owner===1-p.i);if(h){let aim=world((Math.random()-.5)*half*.95,goalLine(h),h),dx=aim.x-b.x,dy=aim.y-b.y,L=Math.hypot(dx,dy)||1,normalX=b.x-p.x,normalY=b.y-p.y,normalL=Math.hypot(normalX,normalY)||1;if((dx*normalX+dy*normalY)/(L*normalL)>.25){let impulse=(opt.ai===2?170:105)*power*(.75+Math.random()*.5);b.vx+=dx/L*impulse;b.vy+=dy/L*impulse;p.lastKick=stats.clock;}}}
 if(p.keeper){if(Math.random()<.7){b.forcedAir=true;b.vz=Math.max(b.vz||0,clip(230+Math.hypot(b.vx,b.vy)*.12,240,325));}}else liftBall(b,v);if(v>25){audioEvent('kick',Math.max(v,p.keeper?260:0));}}
function attribute(p){let n=p.number;return n===1?{force:.9,speed:.95,stamina:1.15}:n===9?{force:1.12,speed:1.02,stamina:.92}:n===7?{force:.98,speed:1.16,stamina:.96}:n===10?{force:1.02,speed:.98,stamina:1.12}:{force:1,speed:1,stamina:1};}
function advancedPlayers(){return football&&(opt.ai||opt.fatigue||opt.freeSprint||opt.attributes)}
// V6.6 — defensive awareness, not an own-goal veto. Short prediction window and finite steering.
function ownGoalRisk(p,b,vx,vy){
 if(!opt.ai||!opt.avoidOwn||p.keeper||!canTouch(p,b))return 0;
 const h=goals().find(h=>h.owner===p.i);if(!h)return 0;
 const L=goalLine(h),co=Math.cos(h.angle),si=Math.sin(h.angle),z=local(b,h),mouth=Math.max(1,half-b.rad);
 if(z.v<L-230||z.v>L+b.rad)return 0;
 const onGoal=(x,y,dx,dy)=>{const vv=dx*co+dy*si,vu=-dx*si+dy*co,t=(L-y)/vv;return vv>30&&t>=0&&t<1.2&&Math.abs(x+vu*t)<mouth+3;};
 // Never encourage evasion of a shot already headed into the goal.
 if(onGoal(z.u,z.v,b.vx,b.vy))return 0;
 const dx=b.x-p.x,dy=b.y-p.y,rx=b.vx-vx,ry=b.vy-vy,rr=p.rad+b.rad+(totoMode()&&totoActive.has(p.uid)?7:0);
 const aa=rx*rx+ry*ry,bb=dx*rx+dy*ry,cc=dx*dx+dy*dy-rr*rr,disc=bb*bb-aa*cc;
 if(aa<1||bb>=0||disc<0)return 0;
 const t=Math.max(0,(-bb-Math.sqrt(disc))/aa),horizon=opt.ai===2?.43:.27;
 if(t>horizon)return 0;
 const nx0=dx+rx*t,ny0=dy+ry*t,norm=Math.hypot(nx0,ny0)||1,nx=nx0/norm,ny=ny0/norm,closing=-(rx*nx+ry*ny);
 if(closing<=0)return 0;
 const impulse=(1+pairElastic())*closing/(1+b.mass/p.mass),ox=b.vx+impulse*nx,oy=b.vy+impulse*ny;
 const u=z.u+(-b.vx*si+b.vy*co)*t,v=z.v+(b.vx*co+b.vy*si)*t;
 return onGoal(u,v,ox,oy)?1:0;
}
function avoidOwnGoalVelocity(p,b,vx,vy,maxSpeed,dt){
 if(!opt.ai||!opt.avoidOwn||p.keeper)return null;
 if(!ownGoalRisk(p,b,vx,vy)&&!ownGoalRisk(p,b,p.vx,p.vy))return null;
 const h=goals().find(h=>h.owner===p.i);if(!h)return null;
 const a=h.angle,co=Math.cos(a),si=Math.sin(a),bv=Math.hypot(b.vx,b.vy)||1;
 const candidates=[[-si*maxSpeed,co*maxSpeed],[si*maxSpeed,-co*maxSpeed],[-co*maxSpeed,-si*maxSpeed],[-b.vy/bv*maxSpeed,b.vx/bv*maxSpeed],[b.vy/bv*maxSpeed,-b.vx/bv*maxSpeed],[0,0]];
 let best=null,score=Infinity;
 for(const [x,y] of candidates){const q={x:p.x+x*.2,y:p.y+y*.2};if(rectangular()){const z=arenaPoint(q.x-cx,q.y-cy);if(Math.abs(z.x)>RX-p.rad||Math.abs(z.y)>RY-p.rad)continue;}else if(!customArena()&&Math.hypot(q.x-cx,q.y-cy)>R-p.rad)continue;
  const k=ownGoalRisk(p,b,x,y)*100+Math.hypot(x-vx,y-vy)/Math.max(1,maxSpeed)+(x*co+y*si)/Math.max(1,maxSpeed)*.2;
  if(k<score){score=k;best=[x,y];}}
 return score<100?best:null;
}
// V6.8 — dynamic outfield coverage. Roles are intentions, not physical constraints.
let coverageRoles=[null,null],coverageRefresh=0;
function clearDefensiveCoverage(){coverageRoles=[null,null];coverageRefresh=0;}
function defensiveCoverageActive(){return $('mode').value==='football'&&(teamSize===3||teamSize===7)&&!!opt.ai&&!!opt.defensiveCoverage;}
function coverageAnchor(h,b,count,slot){
 const L=goalLine(h),z=local(b,h),co=Math.cos(h.angle),si=Math.sin(h.angle);
 const vu=-b.vx*si+b.vy*co,vv=b.vx*co+b.vy*si;
 // Move the line up with an attack, drop back when the ball threatens our half.
 const v=clip(L*.48+z.v*.27,L*.23,Math.min(L*.75,L-Math.max(44,r*2+10)));
 const t=vv>45?clip((v-z.v)/vv,0,opt.ai===2?.42:.26):0;
 const predicted=z.u+vu*t;
 const width=rectangular()?RY:Math.min(200,L*.76);
 const spread=count===2?clip(half*.48+r*.65,32,width*.32):0;
 const u=clip(predicted*.52+(count===2?(slot===0?-spread:spread):0),-width*.62,width*.62);
 return {u,v};
}
function updateDefensiveCoverage(dt){
 if(!defensiveCoverageActive()){if(coverageRoles[0]||coverageRoles[1])clearDefensiveCoverage();return;}
 coverageRefresh-=dt;if(coverageRefresh>0)return;
 coverageRefresh=opt.ai===2?.22:.34;
 const b=balls.find(q=>q.i===2);if(!b)return;
 const gs=goals(),count=teamSize===7?2:1;
 for(let i=0;i<2;i++){
   const h=gs.find(q=>q.owner===i),pool=balls.filter(q=>q.i===i&&!q.keeper),prev=coverageRoles[i];
   if(!h||pool.length<=count){coverageRoles[i]=null;continue;}
   const future={x:b.x+b.vx*.09,y:b.y+b.vy*.09};
   const anchors=Array.from({length:count},(_,j)=>{const a=coverageAnchor(h,b,count,j);return world(a.u,a.v,h);});
   const dist=(a,q)=>Math.hypot(a.x-q.x,a.y-q.y);
   // Whoever is best placed to chase may leave coverage. A nearby teammate takes over.
   // A small handover cost prevents constant switching, especially if nobody is behind the ball.
   const chaseCost=p=>{
      let cost=dist(p,future)-(prev?.chaser===p.uid?12:0);
      if(prev?.defenders.includes(p.uid)){
        const slot=prev.defenders.indexOf(p.uid),a=anchors[slot];
        const backup=pool.filter(q=>q!==p&&!prev.defenders.includes(q.uid)).reduce((m,q)=>Math.min(m,dist(q,a)),Infinity);
        cost+=clip((backup-dist(p,a)-25)*.34,0,55);
      }
      return cost;
   };
   const chaser=pool.reduce((a,p)=>chaseCost(p)<chaseCost(a)?p:a);
   // Find the best assignment of one or two covering players; continuity is a preference, not a lock.
   const rest=pool.filter(p=>p!==chaser);let best=null,bestCost=Infinity;
   const cost=(p,j)=>dist(p,anchors[j])-(prev?.defenders[j]===p.uid?24:0);
   for(const p of rest){if(count===1){let c=cost(p,0);if(c<bestCost){bestCost=c;best=[p.uid];}}else for(const q of rest){if(q===p)continue;let c=cost(p,0)+cost(q,1);if(c<bestCost){bestCost=c;best=[p.uid,q.uid];}}}
   const support=rest.filter(p=>!best.includes(p.uid)).sort((a,q)=>local(a,h).u-local(q,h).u).map(p=>p.uid);
   coverageRoles[i]={chaser:chaser.uid,defenders:best,support};
 }
}
function coverageSafeTarget(u,v,h,p){
 // Keep targets inside the real geometry, including rotating and polygonal arenas.
 const target=world(u,v,h),margin=p.rad+7;
 let a=arenaPoint(target.x-cx,target.y-cy),x=a.x,y=a.y;
 if(rectangular()){x=clip(x,-RX+margin,RX-margin);y=clip(y,-RY+margin,RY-margin);}
 else if(customArena()){
   const poly=arenaPoly();for(let pass=0;pass<3;pass++)for(let j=0;j<poly.length;j++){
      const [ax,ay]=poly[j],[bx,by]=poly[(j+1)%poly.length],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1,nx=dy/len,ny=-dx/len,d=(x-ax)*nx+(y-ay)*ny+margin;
      if(d>0){x-=d*nx;y-=d*ny;}
   }
 }else{const d=Math.hypot(x,y),lim=R-margin;if(d>lim){x*=lim/d;y*=lim/d;}}
 const a0=arenaRotation(),co=Math.cos(a0),si=Math.sin(a0);return {x:cx+x*co-y*si,y:cy+x*si+y*co};
}
function coverageVelocity(p,b,maxSpeed){
 if(!defensiveCoverageActive())return null;
 const role=coverageRoles[p.i],h=goals().find(q=>q.owner===p.i);if(!role||!h)return null;
 const z=local(b,h),L=goalLine(h),j=role.defenders.indexOf(p.uid),co=Math.cos(h.angle),si=Math.sin(h.angle),vu=-b.vx*si+b.vy*co,vv=b.vx*co+b.vy*si;
 let u,v,gain;
 if(j>=0){const a=coverageAnchor(h,b,role.defenders.length,j);u=a.u;v=a.v;gain=opt.ai===2?4.8:3.6;}
 else if(role.chaser===p.uid){
    // Approach from the defending side when possible, not by pushing toward our own goal.
    const lead=opt.ai===2?.075:.035;u=z.u+vu*lead;v=z.v+vv*lead+Math.min(18,(p.rad+b.rad)*.4);gain=7;
 }else{
    const k=role.support.indexOf(p.uid),n=role.support.length,width=rectangular()?RY:Math.min(200,L*.76);
    // Spread the other attackers into passing lanes, follow play and advance toward the opposite goal.
    let lane=n===1?(local(p,h).u>=z.u?1:-1)*width*.4:((k+.5)/n*2-1)*width*.9;
    u=clip(z.u*.40+lane,-width*.82,width*.82);
    v=clip(z.v-(n>1&&k%2?L*.27:L*.40),-L*.77,L*.22);gain=opt.ai===2?4.3:3.3;
 }
 const q=coverageSafeTarget(u,v,h,p),dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy),s=Math.min(maxSpeed,d*gain),rate=rotationRate();
 // Finite acceleration and target arrival; no teleporting or fixed positions.
 const vx=d>.01?dx/d*s:0,vy=d>.01?dy/d*s:0;
 return [vx-rate*(p.y-cy),vy+rate*(p.x-cx)];
}
function playerDynamics(p,dt){if(!advancedPlayers())return;const b=balls.find(b=>b.i===2);if(!b)return;let at=opt.attributes?attribute(p):{speed:1,stamina:1},d=Math.hypot(b.x-p.x,b.y-p.y),f=p.energy??1;const allowFootballSprint=true;p.sprintTimer=(p.sprintTimer??0)-dt;if(opt.freeSprint&&allowFootballSprint&&p.sprintTimer<=-2&&d<130&&f>.35){p.sprintTimer=.55+Math.random()*.4;}p.sprinting=opt.freeSprint&&allowFootballSprint&&p.sprintTimer>0;if(opt.fatigue){f=clip(f+dt*(p.sprinting?-.27:Math.hypot(p.vx,p.vy)>450?-.021:.043)*at.stamina,.38,1);p.energy=f;}let target=speed*.83*at.speed*(.6+.4*f)*(p.sprinting?1.32:1);let vx=p.vx,vy=p.vy,v=Math.hypot(vx,vy)||1;let tx=vx/v,ty=vy/v;if(Math.hypot(tx,ty)<.01){tx=Math.cos(p.uid*2.4);ty=Math.sin(p.uid*2.4);}if(opt.ai){let x=b.x,y=b.y;if(opt.ai===2){let mates=balls.filter(q=>q.i===p.i&&!q.keeper),nearest=mates.reduce((a,q)=>Math.hypot(q.x-b.x,q.y-b.y)<Math.hypot(a.x-b.x,a.y-b.y)?q:a,p);if(nearest!==p){x=cx+sideSign(p.i)*115;y=cy+(p.uid%3-1)*108;}else{let goal=goals().find(h=>h.owner===1-p.i),angle=goal?.angle??(sideSign(p.i)>0?Math.PI:0);x+=b.vx*.065-Math.cos(angle)*(p.rad+b.rad)*.7;y+=b.vy*.065-Math.sin(angle)*(p.rad+b.rad)*.7;}}let dx=x-p.x,dy=y-p.y,L=Math.hypot(dx,dy)||1,w=opt.ai===2?.88:.38;tx=tx*(1-w)+dx/L*w;ty=ty*(1-w)+dy/L*w;}let L=Math.hypot(tx,ty)||1,dx=tx/L*target,dy=ty/L*target;const coverage=coverageVelocity(p,b,target);if(coverage){[dx,dy]=coverage;}const safe=avoidOwnGoalVelocity(p,b,dx,dy,target,dt);if(safe){[dx,dy]=safe;p.sprinting=false;}let a=1-Math.exp(-dt*(safe?(opt.ai===2?10:6):coverage?(opt.ai===2?5.5:3.6):(opt.ai===2?4:2)));p.vx+=(dx-p.vx)*a;p.vy+=(dy-p.vy)*a;}
function keeperOffset(k,h,span,dt){if(!opt.reactKeeper){k.reactiveVelocity=undefined;return span*Math.sin(k.phase);}let b=balls.find(x=>x.i===2),prev=k.offset??span*Math.sin(k.phase),target=span*Math.sin(k.phase);k.reaction=(k.reaction??0)-dt;if(b&&k.reaction<=0){let p=local(b,h),near=p.v>goalLine(h)*.25;k.target=near?clip(p.u+(Math.random()-.5)*span*.45,-span,span):target;k.reaction=.18+Math.random()*.16;}target=k.target??target;let v=clip((target-prev)*3,-num('matchKeeperSpeed')*.78,num('matchKeeperSpeed')*.78);k.offset=clip(prev+v*dt,-span,span);k.reactiveVelocity=v;return k.offset;}
function totoMove(p,b,dt,rate){let old=p.y;p.cool=Math.max(0,(p.cool||0)-dt);if(opt.fatigue){p.energy=clip((p.energy??1)+dt*(p.cool>0?-.06:.025),.4,1);rate*=p.energy;}if(opt.attributes)rate*=attribute(p).speed;p.phase+=rate*dt;let target=p.base+p.amp*Math.sin(opt.coordinated?p.phase*.7+totoTime*.65:p.phase);if((opt.reactKeeper&&p.keeper)||opt.ai>0){let blend=p.keeper?.45:opt.ai===2?.24:.10;target=target*(1-blend)+clip(b.y,p.base-p.amp,p.base+p.amp)*blend;}let a=opt.coordinated||opt.ai>0||opt.reactKeeper?1-Math.exp(-dt*10):1;let next=clip(old+(target-old)*a,p.base-p.amp,p.base+p.amp);
 if(dt&&opt.ai&&opt.avoidOwn&&!p.keeper&&ownGoalRisk(p,b,0,(next-old)/dt)){
  const rateLimit=Math.max(60,Math.min(340,p.amp*rate*1.3));
  const options=[clip(old-rateLimit*dt,p.base-p.amp,p.base+p.amp),clip(old+rateLimit*dt,p.base-p.amp,p.base+p.amp),old];
  const safe=options.filter(y=>!ownGoalRisk(p,b,0,(y-old)/dt));if(safe.length)next=safe.sort((a,b)=>Math.abs(a-next)-Math.abs(b-next))[0];
 }
 p.y=next;p.vy=dt?(p.y-old)/dt:0;}
function sprintImpact(p,b,nx,ny,mult){b.vx*=mult;b.vy*=mult;if(opt.directional){let power=Math.min(220,Math.hypot(b.vx,b.vy)*.24);b.vx-=ny*power;b.vy+=nx*power;b.omega=clip((b.omega||0)+power/(b.rad*2),-45,45);}if(opt.cooldown)p.cool=1.4;if(opt.fatigue)p.energy=Math.max(.4,(p.energy??1)-.13);stats.sprints[p.i]++;audioEvent('kick',700);}
// Module 2: alternative convex arenas with flat goal openings.
function customArena(){return !totoMode()&&!['pen','penEnd'].includes(stage)&&$('mode').value!=='penalty'&&['oval','oct','round','hex','diamond','obstacles'].includes($('arenaShape').value);}
function customGoalLine(h){return ['oval','obstacles'].includes($('arenaShape').value)?245:250;}
let polyCache={};function arenaPoly(){let shape=$('arenaShape').value;if(polyCache[shape])return polyCache[shape];let p=[];if(shape==='oct')p=[[-250,-125],[-185,-190],[185,-190],[250,-125],[250,125],[185,190],[-185,190],[-250,125]];else if(shape==='hex')p=[[-250,-125],[0,-220],[250,-125],[250,125],[0,220],[-250,125]];else if(shape==='diamond')p=[[-250,-100],[0,-240],[250,-100],[250,100],[0,240],[-250,100]];else if(shape==='round'){for(let [x,y,a] of [[205,-145,-Math.PI/2],[205,145,0],[-205,145,Math.PI/2],[-205,-145,Math.PI]])for(let j=0;j<=8;j++){let t=a+j*Math.PI/16;p.push([x+45*Math.cos(t),y+45*Math.sin(t)]);}}else{let a=Math.acos(245/300);for(let j=0;j<=32;j++){let t=a+(Math.PI-2*a)*j/32;p.push([300*Math.cos(t),(shape==='obstacles'?285:220)*Math.sin(t)]);}for(let j=0;j<=32;j++){let t=Math.PI+a+(Math.PI-2*a)*j/32;p.push([300*Math.cos(t),(shape==='obstacles'?285:220)*Math.sin(t)]);} }return polyCache[shape]=p;}
const obstacles=[[-100,-92],[100,-92],[-100,92],[100,92]];
function classicObstacleDefs(phase=obstaclePhase){
 const count=Number($('classicObstacles').value);if($('mode').value!=='classic'||!count||['pen','penEnd'].includes(stage))return [];
 const rad=16,orbit=count===1?30:42;
 return Array.from({length:count},(_,i)=>{const a=phase+i*2*Math.PI/count,x=Math.cos(a)*orbit,y=Math.sin(a)*orbit;return {x,y,rad,vx:-y*OBSTACLE_RATE,vy:x*OBSTACLE_RATE};});
}
function advanceClassicObstacles(dt){if($('mode').value==='classic'&&Number($('classicObstacles').value))obstaclePhase=(obstaclePhase+dt*OBSTACLE_RATE)%(2*Math.PI);}
function collideClassicObstacles(b){
 for(const o of classicObstacleDefs()){
   const x=cx+o.x,y=cy+o.y,dx=b.x-x,dy=b.y-y,d=Math.hypot(dx,dy),limit=b.rad+o.rad;
   if(d>=limit)continue;
   const nx=d>1e-8?dx/d:1,ny=d>1e-8?dy/d:0;
   b.x=x+nx*(limit+.01);b.y=y+ny*(limit+.01);
   const vn=(b.vx-o.vx)*nx+(b.vy-o.vy)*ny;
   if(vn<0){if(b.i===2)narrationPasses.delete(b);b.vx-=(1+wallElastic(b))*vn*nx;b.vy-=(1+wallElastic(b))*vn*ny;if(!football||b.i===2)audioEvent('wall',-vn);}
 }
}
function drawClassicObstacles(){const list=classicObstacleDefs();if(!list.length)return;g.save();for(const o of list){const x=cx+o.x,y=cy+o.y;circle(x,y,o.rad);g.fillStyle='#647c70';g.shadowColor='rgba(8,20,15,.45)';g.shadowBlur=8;g.fill();g.shadowBlur=0;g.lineWidth=2;g.strokeStyle='#e7f4ea';g.stroke();circle(x,y,Math.max(3,o.rad*.28));g.fillStyle='#eff8f1';g.fill();}g.restore();}
function polygonBoundary(b){let p=arenaPoint(b.x-cx,b.y-cy),verts=arenaPoly(),q=b.rad,gs=allowedGoals(b),inGoal=gs.some(h=>{let z=local(b,h);return z.v>goalLine(h)-q&&Math.abs(z.u)<half;});if(!inGoal)for(let i=0;i<verts.length;i++){let [ax,ay]=verts[i],[bx,by]=verts[(i+1)%verts.length],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy);if(len<.001)continue;let nx=dy/len,ny=-dx/len,d=(p.x-ax)*nx+(p.y-ay)*ny;if(d>-q){let opening=Math.abs(dx)<.01&&gs.some(h=>{let z=local(b,h);return z.v>0&&Math.abs(z.u)<half&&Math.sign(ax)===Math.sign(Math.cos(h.angle-arenaRotation()));});if(!opening){p.x-=nx*(d+q);p.y-=ny*(d+q);reflectRect(b,nx,ny,ax,ay);}}}let a=arenaRotation();b.x=cx+p.x*Math.cos(a)-p.y*Math.sin(a);b.y=cy+p.x*Math.sin(a)+p.y*Math.cos(a);for(const h of gs){for(const sign of [-1,1]){let z=world(sign*half,goalLine(h),h);collidePoint(b,z.x,z.y,q+2);let v=local(b,h).v;if(v>goalLine(h)&&v<goalLine(h)+64){let side=world(sign*half,v,h);collidePoint(b,side.x,side.y,q+2);}}}if($('arenaShape').value==='obstacles')for(let [x,y] of obstacles){let a=arenaRotation();collidePoint(b,cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a),q+12);}}
function drawCustomField(){let p=arenaPoly();g.save();g.translate(cx,cy);g.rotate(arenaRotation());g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.save();g.clip();paintGrass(grassBounds(p));g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth();g.beginPath();g.moveTo(0,-250);g.lineTo(0,250);g.stroke();circle(0,0,65);g.stroke();if(logo){g.globalAlpha=.2;imageInside(logo,0,0,155);}g.restore();g.strokeStyle=fieldWhite();g.lineWidth=fieldMarkWidth()+.5;g.beginPath();for(let i=0;i<p.length;i++){let [x,y]=p[i],[xx,yy]=p[(i+1)%p.length];g.moveTo(x,y);if(Math.abs(x-xx)<.01&&Math.abs(x)>230){let sign=Math.sign(y);g.lineTo(x,sign*half);g.moveTo(x,-sign*half);}g.lineTo(xx,yy);}g.stroke();if($('arenaShape').value==='obstacles')for(let [x,y] of obstacles){circle(x,y,12);g.fillStyle='#60786b';g.fill();g.strokeStyle='#e4f2e9';g.lineWidth=2;g.stroke();}g.restore();}
// Module 3: statistics and broadcast audio.
let stats,frames=[],replay=null,lastFrame=0,lastStats=0,goalBanner=null;const pair=()=>[0,0];
function resetStats(){stats={fouls:pair(),foulsWon:pair(),penalties:pair(),penaltyGoals:pair(),freeKickGoals:pair(),possession:pair(),touches:pair(),shots:pair(),on:pair(),defense:pair(),posts:pair(),sprints:pair(),passes:pair(),max:pair(),assist:pair(),scorers:{},contactAt:{},last:null,previous:null,clock:0};frames=[];replay=null;goalBanner=null;lastFrame=lastStats=0;updateStats();}
function statsTick(dt){if(!stats)return;stats.clock+=dt;if(shooter!==null&&football)stats.possession[shooter]+=dt;}
const oldTouch=registerTouch;registerTouch=function(p){if(setPieceShot)setPieceShot=null;const b=balls.find(q=>q.i===2),prev=stats.last;if((p.lastImpact??100)>20&&stats.clock-(stats.contactAt[p.uid]??-1)>.14){stats.contactAt[p.uid]=stats.clock;let i=p.i;stats.touches[i]++;if(prev&&prev.uid!==p.uid&&prev.team===i)stats.passes[i]++;if(p.keeper&&prev&&prev.team!==i&&prev.on){stats.defense[i]++;ArenaAudio.save();}let h=goals().find(h=>h.owner===1-i),on=false;if(h&&b){let z=local(b,h),co=Math.cos(h.angle),si=Math.sin(h.angle),v=b.vx*co+b.vy*si,u=-b.vx*si+b.vy*co;if(v>100&&z.v<goalLine(h)){stats.shots[i]++;on=Math.abs(z.u+u*(goalLine(h)-z.v)/v)<half-b.rad;if(on)stats.on[i]++;}stats.max[i]=Math.max(stats.max[i],Math.hypot(b.vx,b.vy));}stats.previous=prev;stats.last={uid:p.uid,team:i,number:p.number,at:stats.clock,on};ArenaAudio.touch(p,b);}oldTouch(p);};
function impactEvent(b,v,post){if(finalCoast||setPiece||b.i!==2||v<25)return;if(post){if(shooter!==null)stats.posts[shooter]++;flashUntil=Math.max(flashUntil||0,performance.now()+850);$('notice').textContent='NA TRAVE! Quase gol';}audioEvent(post?'post':'kick',v);}
function goalStats(who,own,actor,number,scoredBall){let ball=balls.find(b=>b.i===2);goalBanner={who,own,number,minute:$('clock').textContent,velocity:ball?Math.round(Math.hypot(ball.vx,ball.vy)):null};if(stats){if(setPieceShot&&setPieceShot.team===who&&!own)stats[setPieceShot.penalty?'penaltyGoals':'freeKickGoals'][who]++;setPieceShot=null;let k=who+':'+(own?'contra':number??'—');stats.scorers[k]=(stats.scorers[k]||0)+1;if(!own&&stats.previous?.team===who&&stats.previous.uid!==stats.last?.uid)stats.assist[who]++;}ArenaAudio.goal(own,scoredBall,who);updateStats();}
function syncSummaryCrests(){for(let i=0;i<2;i++){let target=$('summaryCrest'+i);if(!target)continue;target.className='crest';target.style.background=colors[i];target.classList.remove('palette-crest','palette-image');if(neonLayout())neonDecorateCrest(target,i);target.replaceChildren();if(imgs[i]){target.classList.add('has-image');target.append(crestClone(imgs[i]));}else if(!neonLayout())target.textContent=i?'B':'A';$('summaryName'+i).textContent=names[i];$('summaryScore'+i).textContent=scores[i];}}
function closeSummaryModal(){$('endModal').classList.add('hidden');$('endModal').classList.remove('neon-details');document.body.classList.remove('summary-open');}
function dismissSummaryModal(){closeSummaryModal();ArenaAudio.stopResultCrowd();}
function openSummaryModal(){updateStats();syncSummaryCrests();syncNeonResult();let se=$('summaryEvents');se.innerHTML=$('events').innerHTML;let ss=$('summaryStats');ss.innerHTML=$('statsRows').innerHTML||'<div class="empty">Sem estatísticas disponíveis.</div>';$('endModal').classList.remove('hidden');document.body.classList.add('summary-open');$('endModal').querySelector('.summary-card').scrollTop=0;}

function updateStats(){if(!stats)return;let total=stats.possession[0]+stats.possession[1],poss=total?Math.round(stats.possession[0]/total*100):0;let data=[['Posse estimada (%)',total?[poss,100-poss]:[0,0]],['Contatos',stats.touches],['Finalizações estimadas',stats.shots],['No alvo (projeção)',stats.on],['Defesas estimadas',stats.defense],['Traves / laterais do gol',stats.posts],['Passes (toques seguidos)',stats.passes],['Assistências estimadas',stats.assist],['Sprints efetivos',stats.sprints],['Pico do chute (px/s)',stats.max.map(Math.round)],['Faltas cometidas',stats.fouls],['Faltas sofridas',stats.foulsWon],['Pênaltis a favor',stats.penalties],['Gols de pênalti',stats.penaltyGoals],['Gols de falta direta',stats.freeKickGoals]];let root=$('statsRows');root.replaceChildren();for(let [label,v] of data){let row=document.createElement('div');row.className='statline';for(let value of [v[0],label,v[1]]){let el=document.createElement('span');el.textContent=value;row.append(el);}root.append(row);}for(let [k,v] of Object.entries(stats.scorers)){let [i,n]=k.split(':');let el=document.createElement('small');el.style.display='block';el.textContent=names[i]+' · '+(n==='contra'?'gol contra':'camisa '+n)+': '+v;root.append(el);}}
let audio=null;function initAudio(){return ArenaAudio.init();}function audioEvent(kind,power=350){ArenaAudio.effect(kind,power);}
// Module 4: snapshots, optional camera and stadium atmosphere.
// Module 4B — multi-angle replay cameras. Read-only reconstruction of recorded scenes.
const REPLAY_CAMERA_IDS={normal:'normalReplay',suspended:'suspendedReplay',crane:'craneReplay',frontgoal:'frontGoalReplay',shooter:'shooterReplay',keeper:'keeperGoalReplay',opposite:'oppositeKeeperReplay',ball:'ballReplay'};
const DEFAULT_REPLAY_ORDER=Object.keys(REPLAY_CAMERA_IDS);
const REPLAY_PRESETS={quick:['normal','suspended','shooter'],pro:['normal','suspended','crane','frontgoal','shooter'],full:DEFAULT_REPLAY_ORDER.slice()};
function replayCameraOrder(){const raw=$('replayOrder').value.split(',');return [...new Set([...raw.filter(m=>DEFAULT_REPLAY_ORDER.includes(m)),...DEFAULT_REPLAY_ORDER])];}
function selectedReplayModes(){return replayCameraOrder().filter(m=>$(REPLAY_CAMERA_IDS[m]).checked);}
function updateReplayConfig(){
 const order=replayCameraOrder(),list=$('replayOrderList'),active=selectedReplayModes();$('replayOrder').value=order.join(',');
 order.forEach((m,i)=>{const row=list.querySelector('[data-replay-mode="'+m+'"]');list.append(row);row.querySelector('.replay-order-num').textContent=i+1;row.querySelector('[data-move="-1"]').disabled=i===0;row.querySelector('[data-move="1"]').disabled=i===order.length-1;});
 const preset=Object.keys(REPLAY_PRESETS).find(k=>REPLAY_PRESETS[k].join(',')===active.join(','));$('replayProfile').value=preset||'custom';
 $('replayProfileInfo').textContent=!$('replayEnabled').checked?'Replay automático desligado. '+active.length+' câmera(s) selecionada(s).':active.length+' câmera(s) selecionada(s) • '+(active.length*5.2).toFixed(1)+' s ou mais de replay em câmera lenta.';
}
function applyReplayPreset(name){const modes=REPLAY_PRESETS[name];if(!modes)return;for(const m of DEFAULT_REPLAY_ORDER)$(REPLAY_CAMERA_IDS[m]).checked=modes.includes(m);$('replayOrder').value=[...modes,...DEFAULT_REPLAY_ORDER.filter(m=>!modes.includes(m))].join(',');$('replayEnabled').checked=true;updateReplayConfig();readOptions();draw();}
function initReplayConfig(){
 $('replayProfile').onchange=()=>applyReplayPreset($('replayProfile').value);
 $('resetReplayOrder').onclick=()=>{$('replayOrder').value=DEFAULT_REPLAY_ORDER.join(',');updateReplayConfig();readOptions();};
 $('replayOrderList').addEventListener('click',e=>{const button=e.target.closest('button[data-move]');if(!button||running||finalCoast)return;const m=button.closest('[data-replay-mode]').dataset.replayMode,order=replayCameraOrder(),i=order.indexOf(m),j=i+Number(button.dataset.move);if(j<0||j>=order.length)return;[order[i],order[j]]=[order[j],order[i]];$('replayOrder').value=order.join(',');updateReplayConfig();readOptions();});
 for(const id of Object.values(REPLAY_CAMERA_IDS))$(id).addEventListener('change',()=>{if($(id).checked)$('replayEnabled').checked=true;if(!selectedReplayModes().length)$('replayEnabled').checked=false;updateReplayConfig();readOptions();draw();});
 $('replayEnabled').addEventListener('change',()=>{if($('replayEnabled').checked&&!selectedReplayModes().length)$('normalReplay').checked=true;updateReplayConfig();readOptions();draw();});
 updateReplayConfig();
}
function replayModes(isPenalty=false){if(!opt.replayEnabled)return [];return selectedReplayModes().filter(m=>m!=='opposite'||!isPenalty||$('mode').value!=='penalty');}
function exclusiveReplayModes(isPenalty=false){return replayModes(isPenalty).filter(m=>m!=='normal');}
function exclusiveReplayEnabled(isPenalty=false){return exclusiveReplayModes(isPenalty).length>0;}
function matchExclusiveReplay(){return exclusiveReplayEnabled(false)&&['classic','football','toto'].includes($('mode').value);}
function ballReplayDuration(fs,normalDuration){const sourceDuration=Math.max(0,fs.at(-1).time-fs[0].time);return Math.ceil(Math.max(normalDuration*2,sourceDuration/BALL_REPLAY_RATE));}
// All replay views, including the overhead camera, share the same slow-motion pacing.
function replaySchedule(fs,normalDuration,isPenalty=false){let end=0;const modes=replayModes(isPenalty);if(!modes.length||!fs.length)return [];const duration=Math.max(1,Math.round(.65*ballReplayDuration(fs,normalDuration)));return modes.map(mode=>{const start=end;end+=duration;return {mode,start,end};});}
function replayTotalDuration(fs,normalDuration,isPenalty=false){return replaySchedule(fs,normalDuration,isPenalty).at(-1)?.end||0;}
function replaySegment(record,normalDuration,isPenalty,now){const schedule=replaySchedule(record.frames,normalDuration,isPenalty),elapsed=Math.max(0,now-record.start);if(!schedule.length)return null;const index=schedule.findIndex(s=>elapsed<s.end),i=index<0?schedule.length-1:index,seg=schedule[i];return {record,index:i,count:schedule.length,mode:seg.mode,end:seg.end,progress:clip((elapsed-seg.start)/(seg.end-seg.start),0,1),normalDuration,isPenalty};}
let displayedReplay=null;
function activeReplaySegment(now){
 if(stage==='pen'&&penReplay&&pen?.state==='replay')return replaySegment(penReplay,penReplay.duration,true,now);
 if(goalAnim&&replay&&replay.start!==null)return replaySegment(replay,REPLAY_MS,false,now);
 return null;
}
function syncReplayTools(now){
 const current=activeReplaySegment(now);let cheeringTeam=null;
 if(neonLayout()&&current){const fs=current.record.frames,t=fs[0].time+(fs.at(-1).time-fs[0].time)*current.progress;cheeringTeam=replayCelebration(fs,t)?.who??null;}
 if(neonLayout()&&!current){if(goalAnim&&!goalAnim.netDone)cheeringTeam=goalAnim.scoringTeam;else if(stage==='pen'&&pen?.state==='net')cheeringTeam=pen.team;}
 document.body.classList.toggle('neon-cheer-a',cheeringTeam===0);document.body.classList.toggle('neon-cheer-b',cheeringTeam===1);
 const box=$('replayTools'),s=activeReplaySegment(now),button=$('skipReplay');
 displayedReplay=s;box.hidden=!s;if(!s)return;
 const labels={normal:'Visão superior',ball:'Câmera da bola',keeper:'Visão do goleiro',shooter:'Visão do chutador',opposite:'Visão do outro goleiro',suspended:'Transmissão de TV',crane:'Grua atrás do gol',frontgoal:'Câmera central elevada'};
 $('replayToolsTitle').textContent=(s.mode!=='normal'?'REPLAY EXCLUSIVO':'REPLAY')+' · '+(s.index+1)+'/'+s.count;
 const classic=!s.isPenalty&&s.record.meta?.classic;
 const label=classic?({ball:'Câmera do jogador',shooter:'Visão do jogador que marcou',keeper:'Visão do gol',opposite:'Visão do lado oposto',crane:'Grua atrás do gol'}[s.mode]||labels[s.mode]):labels[s.mode];
 $('replayToolsCamera').textContent=label+(s.mode==='crane'?' · '+CRANE_NAMES[cranePlan(s.record.frames,s.isPenalty).style]:'')+' · Câmera lenta';
 const last=s.index===s.count-1;button.textContent='Próxima câmera ›';button.disabled=last;
 $('endReplay').disabled=false;
 $('replayToolsProgress').style.width=(100*s.progress)+'%';

}
function skipCurrentReplay(){
 const shown=displayedReplay,now=performance.now(),current=activeReplaySegment(now);
 if(!shown||!current||shown.record!==current.record||shown.index!==current.index)return;
 const record=current.record,advance=current.end-(now-record.start);
 if(advance<=0)return;
 // Shift only replay time. The match clock and the net/restart phases remain untouched.
 record.start-=advance;
 if(!current.isPenalty)goalAnim.end=record.start+replayTotalDuration(record.frames,current.normalDuration);
 $('skipReplay').disabled=true;displayedReplay=null;
}
// Leave through the existing completion path so the restart, score and penalty result remain intact.
function endAllReplays(){
 const now=performance.now(),current=activeReplaySegment(now);if(!current)return;
 const record=current.record,total=replayTotalDuration(record.frames,current.normalDuration,current.isPenalty);
 record.start=now-total-1;
 if(!current.isPenalty)goalAnim.end=now;
 $('skipReplay').disabled=true;$('endReplay').disabled=true;displayedReplay=null;$('replayTools').hidden=true;
}

// Shortest-arc interpolation of the exact recorded physical orientation.
function replayOrientation(a,b,k){
 const q=a||[1,0,0,0],r=b||q;
 if(k<=0)return q.slice();if(k>=1)return r.slice();
 let dot=q.reduce((sum,x,i)=>sum+x*r[i],0),sign=dot<0?-1:1;
 dot=clip(Math.abs(dot),0,1);let u=1-k,v=k;
 if(dot<.9995){const angle=Math.acos(dot),den=Math.sin(angle);u=Math.sin((1-k)*angle)/den;v=Math.sin(k*angle)/den;}
 const out=q.map((x,i)=>u*x+v*sign*r[i]),n=Math.hypot(...out)||1;return out.map(x=>x/n);
}
function replaySample(fs,progress,isPenalty=false){
 const t=fs[0].time+(fs.at(-1).time-fs[0].time)*clip(progress,0,1);
 let i=0;while(i+1<fs.length&&fs[i+1].time<=t)i++;
 const a=fs[i],b=fs[Math.min(i+1,fs.length-1)],k=b.time>a.time?clip((t-a.time)/(b.time-a.time),0,1):0;
 const mix=(x,y)=>x+(y-x)*k;
 function blend(p,q){if(!p)return q?{...q}:null;if(!q)return {...p};const out={...p};for(const id of ['x','y','z','vx','vy','vz','phase','ring','omega','rollX','rollY'])if(Number.isFinite(p[id])||Number.isFinite(q[id]))out[id]=mix(p[id]||0,q[id]||0);if(p.orientation||q.orientation||p.i===2)out.orientation=replayOrientation(p.orientation,q.orientation,k);return out;}
 if(isPenalty){let p=a.pen,q=b.pen;return {time:t,angle:0,ball:blend(p.ball,q.ball),players:[{...blend(p.striker,q.striker),uid:p.striker.uid??-10,keeper:false},{...blend(p.keeper,q.keeper),uid:p.keeper.uid??-11,keeper:true}],goal:p.state==='net',celebration:replayCelebration(fs,t),goalAngle:Math.PI/2,goalIndex:0,penGeometry:p.geometry,penSnapshot:p,waves:p.netImpact?[{...p.netImpact,u:p.netImpact.x-cx,index:0,duration:p.netImpact.duration||2000,at:p.netImpact.at??t}]:[],goals:[{angle:Math.PI/2,L:p.L-cy,w:p.w/2,owner:1-p.team,index:0}],pen:true,active:[],meta:{shooterUid:p.striker.uid??-10,shooterTeam:p.striker.i,shooterNumber:p.striker.number,scoringTeam:p.team,goalAngle:Math.PI/2,goalIndex:0}};}
 const list=f=>[...f.balls,...(f.goal?[f.goal.obj]:[])],aa=list(a),bb=list(b),meta=replay?.meta||null,classic=!!meta?.classic;
 const isFocus=p=>classic?p.uid===meta.focusUid:p.i===2;
 const ball=blend(aa.find(isFocus),bb.find(isFocus));
 const angle=a.angle+Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))*k;
 const gs=goals().map((h,index)=>({angle:h.angle-arenaAngle+angle,L:goalLine(h),w:half,owner:h.owner,index}));
 return {time:t,angle,ball,classic,obstaclePhase:(a.obstaclePhase||0)+Math.atan2(Math.sin((b.obstaclePhase||0)-(a.obstaclePhase||0)),Math.cos((b.obstaclePhase||0)-(a.obstaclePhase||0)))*k,players:aa.filter(p=>p.i!==2).map(p=>blend(p,bb.find(q=>q.uid===p.uid&&q.i===p.i))),goal:!!a.goal,celebration:replayCelebration(fs,t),goalAngle:a.goal?.angle??replay?.meta?.goalAngle??goalAnim?.angle,goalIndex:a.goal?.goalIndex??replay?.meta?.goalIndex??goalAnim?.goalIndex,waves:a.waves,goals:gs,pen:false,active:a.active,meta:replay?.meta||null};
}
// Goal effects are reconstructed on the source timeline, independently of playback speed.
function replayCelebration(fs,t){
 const penaltyHit=fs.find(f=>f.pen?.state==='net'&&Number.isFinite(f.pen.netStart))?.pen;
 if(penaltyHit)return t<penaltyHit.netStart?null:{age:(t-penaltyHit.netStart)/1000,who:penaltyHit.team,angle:Math.PI/2,index:0};
 const hit=fs.find(f=>f.goal)?.goal;
 if(!hit||t<hit.start)return null;
 return {age:Math.max(0,(t-hit.start)/1000),who:hit.scoringTeam,angle:hit.angle,index:hit.goalIndex};
}
function selectReplayGoal(s){
 return s.pen?s.goals[0]:s.goals.find(h=>h.index===s.goalIndex)||s.goals.reduce((best,h)=>Math.abs(Math.atan2(Math.sin(h.angle-(s.goalAngle??h.angle)),Math.cos(h.angle-(s.goalAngle??best.angle))))<Math.abs(Math.atan2(Math.sin(best.angle-(s.goalAngle??best.angle)),Math.cos(best.angle-(s.goalAngle??best.angle))))?h:best,s.goals[0]);
}
function replayGoalCenter(goal,extra=28){return world(0,goal.L+extra,goal);}
// Fixed central mount, unrestricted pan and tilt. Look at the recorded target,
// not the scoring goal, including the half behind the camera and rebounds.
function centralReplayPose(s,goal){
 const fieldPlayers=s.players.filter(p=>!p.keeper),pool=fieldPlayers.length?fieldPlayers:s.players;
 const playerHeight=pool.length?pool.reduce((sum,p)=>sum+2*p.rad,0)/pool.length:46;
 const eye=[cx,cy,playerHeight*opt.suspendedHeight],ball=s.ball;
 const dx=ball.x-eye[0],dy=ball.y-eye[1],dz=(ball.z||0)+ball.rad-eye[2];
 const horizontal=Math.hypot(dx,dy);
 const yaw=horizontal>1e-6?Math.atan2(dy,dx):goal.angle;
 const pitch=Math.atan2(-dz,horizontal);
 return {eye,yaw,pitch};
}
// V10.5 — one deterministic shot plan per recorded goal; no frame-by-frame randomness.
const CRANE_NAMES={cinema:'Cinema',dynamic:'Dinâmica',tv:'TV',netcam:'Rede interna'};
const cranePlans=new WeakMap();
function cranePlan(fs,isPenalty=false){
 const selected=isPenalty?'penalty-auto':$('craneStyle').value;
 let p=cranePlans.get(fs);
 if(p&&p.selected===selected)return p;
 const n=scores[0]+scores[1]+(isPenalty&&pen?pen.results.reduce((sum,a)=>sum+a.filter(Boolean).length,0):0);
 const style=isPenalty?Object.keys(CRANE_NAMES)[Math.floor(Math.random()*4)]:selected==='auto'?['cinema','dynamic','tv','netcam'][Math.max(0,n-1)%4]:Object.hasOwn(CRANE_NAMES,selected)?selected:'cinema';
 const impactIndex=Math.max(0,fs.findIndex(f=>f.goal||f.pen?.state==='net'));
 const impact=fs[impactIndex]||fs[0];
 const total=Math.max(1,fs.at(-1).time-fs[0].time);
 const hit=clip(((impact?.time??fs[0].time)-fs[0].time)/total,.12,.85);
 const seed=(Math.floor(fs[0].time)*2654435761+(n+1)*1013904223)>>>0;
 const random=(seed%1009)/1009;
 // Choose the mount from the actual approach to the goal, once per replay.
 const exactHit=clip((impact.time-fs[0].time)/total,0,1);
 const impactState=replaySample(fs,exactHit,isPenalty),impactGoal=selectReplayGoal(impactState);
 const beforeSample=replaySample(fs,clip(exactHit-180/total,0,1),isPenalty);
 const impactLocal=local(impactState.ball||beforeSample.ball,impactGoal);
 const beforeLocal=local(beforeSample.ball||impactState.ball,selectReplayGoal(beforeSample));
 const lateral=impactLocal.u-beforeLocal.u;
 // Prefer the opposite corner, looking diagonally across the incoming shot.
 const sideSign=Math.abs(lateral)>2?-Math.sign(lateral):Math.abs(impactLocal.u)>2?-Math.sign(impactLocal.u):random<.5?-1:1;
 const contacts=new Map();
 for(const f of fs){const waves=isPenalty?(f.pen?.netImpact?[{...f.pen.netImpact,index:0,u:f.pen.netImpact.x-cx}]:[]):(f.waves||[]);
   for(const wave of waves)if(wave.index===impactGoal.index&&Number.isFinite(wave.at)&&wave.at>=impact.time-2){const key=wave.at+':'+(wave.surface||'back');contacts.set(key,wave);}}
 p={selected,style,sign:random<.5?-1:1,variation:Math.sin(random*2*Math.PI),hit,sideSign,contacts:[...contacts.values()].sort((a,b)=>a.at-b.at)};
 cranePlans.set(fs,p);return p;
}
function craneReplayPose(s,goal,progress,fs,isPenalty=false){
 const plan=cranePlan(fs,isPenalty),t=clip(progress,0,1),ease=x=>{x=clip(x,0,1);return x*x*(3-2*x);}, lerp=(a,b,k)=>a+(b-a)*k;
 const ball=s.ball,w=goal.w,gh=Math.max(72,2*ball.rad+8),v=plan.variation,sign=plan.sign;
 // V10.6: fixed wide-angle goal camera, not an exterior crane fit.
 if(plan.style==='netcam'){
   const inset=Math.min(12,w*.24),u0=(isPenalty?1:plan.sideSign)*(w-inset),cable=!s.pen&&$('sideGoalModel').value==='cable';
   const back=72-goalNetSag(u0,w,72,cable),depth=back-12;
   const z0=gh-12-(cable?Math.min(8,w*.10)*(1-(u0/w)**2)*.85:0);
   // A small damped response to recorded net contacts. No movement before contact.
   let shake=0,tilt=0,twist=0;
   for(const q of plan.contacts){const age=(s.time-q.at)/1000;if(age<=0||age>1.35)continue;
     const force=clip((q.strength||0)/42,0,1.7),distance=Math.abs(u0+(q.u||0))/Math.max(1,2*w);
     const amplitude=force*(1-.40*clip(distance,0,1))*Math.exp(-age*4.4);
     shake+=amplitude*Math.sin(age*22);tilt+=amplitude*Math.sin(age*19);twist+=amplitude*Math.sin(age*25);
   }
   shake=clip(shake,-1,1);tilt=clip(tilt,-1,1);twist=clip(twist,-1,1);
   const point=world(u0+shake*1.5,goal.L+depth+tilt*1.8,goal),eye=[point.x,point.y,z0+shake*1.3];
   // Fixed optical axis: diagonal towards the centre of the pitch, even after goal.
   const target=world(0,goal.L-92,goal),dx=target.x-point.x,dy=target.y-point.y;
   const yaw=Math.atan2(dy,dx)+twist*.012,pitch=Math.atan2(eye[2]-18,Math.hypot(dx,dy))+tilt*.014;
   return {eye,yaw,pitch,lens:1,style:'netcam',roll:twist*.009};
 }
 const pre=ease(t/plan.hit),post=ease((t-plan.hit)/Math.max(.15,1-plan.hit));
 const base=72+Math.max(95,w*1.15)+Math.max(0,(opt.netFlex-1)*16);
 const heightScale=clip(1+(opt.suspendedHeight-1.5)*.12,.85,1.4);
 let u,depth,z,lens;
 if(plan.style==='cinema'){
   // A sweeping jib descends towards the net, then rises to reveal the stadium.
   u=sign*w*lerp(.82,-.46,ease(t));depth=base+lerp(36,0,pre)+28*post;
   z=gh*(lerp(1.52,.70,pre)+.58*post+.13*v)*heightScale;lens=.96+.09*pre-.06*post;
 }else if(plan.style==='dynamic'){
   // A faster approach and lateral sweep, braking before the net impact.
   u=sign*w*(lerp(-1.0,.62,pre)-.45*post);depth=base+lerp(62,-12,pre)+26*post;
   z=gh*(lerp(.62,1.26,pre)-.48*post+.08*v)*heightScale;lens=.94+.18*pre-.10*post;
 }else{
   // A restrained broadcast crane: nearly fixed mount, small pan and lift.
   u=sign*w*(.34+.16*v+.14*Math.sin(Math.PI*t));depth=base+27+9*v-8*pre;
   z=gh*(1.12+.12*v+.13*ease(t))*heightScale;lens=.92;
 }
 // Clearance remains outside the back net and its maximum animated displacement.
 depth=Math.max(depth,72+Math.max(76,w*.95)+Math.max(0,(opt.netFlex-1)*18));
 let point=world(u,goal.L+depth,goal),eye=[point.x,point.y,Math.max(40,z)];
 // A centred temporal filter reduces sudden pans at bounces and collisions.
 const samples=[[-.034,1],[-.017,2],[0,3],[.017,2],[.034,1]];
 let bx=0,by=0,bz=0,sum=0;
 for(const [offset,weight] of samples){const b=offset===0?ball:replaySample(fs,clip(t+offset,0,1),isPenalty).ball||ball;bx+=b.x*weight;by+=b.y*weight;bz+=((b.z||0)+b.rad)*weight;sum+=weight;}
 const bl=local({x:bx/sum,y:by/sum},goal),tracking=plan.style==='dynamic'?.76:plan.style==='tv'?.51:.63;
 const target=world(clip(bl.u,-w*2.7,w*2.7)*tracking,lerp(goal.L+18,clip(bl.v,-goal.L,goal.L+80),tracking),goal);
 const targetZ=lerp(gh*.48,clip(bz/sum,0,gh*1.3),tracking*.65);
 const dx=target.x-eye[0],dy=target.y-eye[1],dz=targetZ-eye[2],yaw=Math.atan2(dy,dx),pitch=Math.atan2(-dz,Math.hypot(dx,dy));
 return {eye,yaw,pitch,lens,style:plan.style};
}
function drawReplayCamera(fs,progress,mode,isPenalty=false){if(neon3Layout())document.body.classList.add('n3-projection');
 const labels={ball:'CÂMERA DA BOLA',keeper:'VISÃO DO GOLEIRO',shooter:'VISÃO DO CHUTADOR',opposite:'VISÃO DO OUTRO GOLEIRO',suspended:'TRANSMISSÃO DE TV',crane:'GRUA ATRÁS DO GOL',frontgoal:'CÂMERA CENTRAL ELEVADA'};g.imageSmoothingEnabled=true;try{g.imageSmoothingQuality='high';}catch(e){};
 $("notice").textContent='Replay exclusivo • câmera lenta';const s=replaySample(fs,progress,isPenalty),ball=s.ball;if(!ball)return;
 const V=visibleArenaHeight(),top=(c.height-V)/2,W=c.width,H=V,mid=top+H*(mode==='crane'?.50:.39);
 const goal=selectReplayGoal(s);
 const goalCenter=replayGoalCenter(goal,28);
 const goalField=world(0,Math.max(12,goal.L-44),goal);
 const direction=Math.hypot(ball.vx||0,ball.vy||0)>18?Math.atan2(ball.vy,ball.vx):Math.atan2(goalCenter.y-ball.y,goalCenter.x-ball.x);
 let eye=[ball.x,ball.y,(ball.z||0)+ball.rad*.72],yaw=direction,pitch=0,hiddenUid=null,hideBall=mode==='ball',cranePose=null;
 const keeperPlayer=s.players.filter(p=>p.keeper&&p.i===goal.owner).sort((a,b)=>Math.hypot(a.x-goalCenter.x,a.y-goalCenter.y)-Math.hypot(b.x-goalCenter.x,b.y-goalCenter.y))[0];
 const attackerGoal=s.goals.find(h=>h.owner!==goal.owner);
 const oppositeGoal=attackerGoal||{angle:goal.angle+Math.PI,L:goal.L,w:goal.w,owner:goal.owner===0?1:0,index:-1};
 const oppositeCenter=attackerGoal?replayGoalCenter(attackerGoal,28):world(0,goal.L+28,{angle:goal.angle+Math.PI});
 const shooterUid=s.meta?.shooterUid;
 const shooterPlayer=(shooterUid!=null?s.players.find(p=>p.uid===shooterUid):null)||s.players.filter(p=>p.i===s.meta?.shooterTeam&&(isPenalty||!p.keeper)).sort((a,b)=>Math.hypot(a.x-ball.x,a.y-ball.y)-Math.hypot(b.x-ball.x,b.y-ball.y))[0];
 const oppositeKeeper=s.players.filter(p=>p.keeper&&p.i!==goal.owner).sort((a,b)=>Math.hypot(a.x-oppositeCenter.x,a.y-oppositeCenter.y)-Math.hypot(b.x-oppositeCenter.x,b.y-oppositeCenter.y))[0];
 if(mode==='ball'){
   const dx=goalCenter.x-ball.x,dy=goalCenter.y-ball.y;
   yaw=s.goal?goal.angle:(Math.hypot(ball.vx||0,ball.vy||0)>18?Math.atan2(ball.vy,ball.vx):Math.atan2(dy,dx));
   eye=[ball.x,ball.y,(ball.z||0)+ball.rad*.72];
   if(s.classic)hiddenUid=ball.uid;
 }else if(mode==='keeper'){
   const gx=keeperPlayer?keeperPlayer.x:goalCenter.x,gy=keeperPlayer?keeperPlayer.y:goalCenter.y,gz=Math.max(16,(keeperPlayer?.rad||Math.max(20,ball.rad))*.72);
   yaw=Math.atan2((ball.y||goalField.y)-gy,(ball.x||goalField.x)-gx); eye=[gx+Math.cos(yaw)*2,gy+Math.sin(yaw)*2,gz]; hiddenUid=keeperPlayer?.uid??null;
 }else if(mode==='shooter'){
   if(shooterPlayer){
     const px=shooterPlayer.x,py=shooterPlayer.y;
     const baseYaw=Math.atan2(goalCenter.y-py,goalCenter.x-px);
     const ballYaw=s.classic?direction:Math.atan2(ball.y-py,ball.x-px);
     const delta=Math.atan2(Math.sin(ballYaw-baseYaw),Math.cos(ballYaw-baseYaw));
     const tracking=s.classic?.72:clip(0.32+Math.hypot(ball.x-px,ball.y-py)/170,0.34,0.8);
     yaw=baseYaw+delta*tracking;
     eye=[px+Math.cos(yaw)*Math.max(2,shooterPlayer.rad*.16),py+Math.sin(yaw)*Math.max(2,shooterPlayer.rad*.16),Math.max(16,shooterPlayer.rad*.72)];
     hiddenUid=shooterPlayer.uid;
   }
   else {yaw=Math.atan2(goalCenter.y-ball.y,goalCenter.x-ball.x); eye=[ball.x-Math.cos(yaw)*8,ball.y-Math.sin(yaw)*8,(ball.z||0)+ball.rad*.78];}
 }else if(mode==='opposite'){
   const gx=oppositeKeeper?oppositeKeeper.x:oppositeCenter.x,gy=oppositeKeeper?oppositeKeeper.y:oppositeCenter.y,gz=Math.max(16,(oppositeKeeper?.rad||Math.max(20,ball.rad))*.72);
   yaw=Math.atan2(goalCenter.y-gy,goalCenter.x-gx); eye=[gx+Math.cos(yaw)*2,gy+Math.sin(yaw)*2,gz]; hiddenUid=oppositeKeeper?.uid??null;
 }else if(mode==='suspended'){
   const fieldPlayers=s.players.filter(p=>!p.keeper),pool=fieldPlayers.length?fieldPlayers:s.players;
   const playerHeight=pool.length?pool.reduce((sum,p)=>sum+2*p.rad,0)/pool.length:46;
   const lift=playerHeight*opt.suspendedHeight;
   // Transmissão de TV: câmera lateral elevada, com visão ampla, acompanhando a bola.
   const sideDistance=(s.pen?R:rectangular()?RY:R)*.72;
   const axisX=Math.cos(goal.angle),axisY=Math.sin(goal.angle);
   const along=clip((ball.x-cx)*axisX+(ball.y-cy)*axisY,-goal.L,goal.L)*.16;
   eye=[cx-axisY*sideDistance+axisX*along,cy+axisX*sideDistance+axisY*along,lift];
   const dx=ball.x-eye[0],dy=ball.y-eye[1],dz=lift-((ball.z||0)+ball.rad);
   yaw=Math.hypot(dx,dy)>1?Math.atan2(dy,dx):goal.angle;
   pitch=Math.atan2(dz,Math.max(1,Math.hypot(dx,dy)));
   pitch=clip(pitch,-Math.PI/2+.015,Math.PI/2-.015);
 }else if(mode==='crane'){
   const pose=craneReplayPose(s,goal,progress,fs,isPenalty);cranePose=pose;
   eye=pose.eye;yaw=pose.yaw;pitch=pose.pitch;
 }else if(mode==='frontgoal'){
   const pose=centralReplayPose(s,goal);
   eye=pose.eye;yaw=pose.yaw;pitch=pose.pitch;
 }
 const fx=Math.cos(yaw),fy=Math.sin(yaw),rx=-fy,ry=fx;
 let focal=(mode==='suspended')?Math.min(W*.48,H*.62):(mode==='crane'?Math.min(W*.61,H*.80)*cranePose.lens:(mode==='frontgoal'?Math.min(W*.57,H*.76):Math.min(W*.68,H*.91)));const internalCam=cranePose?.style==='netcam';if(internalCam)focal=Math.min(W*.43,H*.49);const near=internalCam?8:4;
 const cp=Math.cos(pitch),sp=Math.sin(pitch);
 const cam=([x,y,z=0])=>{const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2],forward=dx*fx+dy*fy;return [dx*rx+dy*ry,dz*cp+forward*sp,forward*cp-dz*sp];};
 // Fit the whole rear and front goal frames into the shot, including on a cropped phone canvas.
 if(cranePose&&!internalCam){const gh=Math.max(72,2*ball.rad+8),margin=Math.min(18,Math.max(0,(opt.netFlex-1)*8));
   const points=[];for(const u of [-goal.w-margin,goal.w+margin])for(const v of [goal.L,goal.L+72+margin])for(const z of [0,gh+margin]){const p=world(u,v,goal);points.push([p.x,p.y,z]);}
   points.push([ball.x,ball.y,(ball.z||0)+ball.rad]);
   for(const p of points){const q=cam(p);if(q[2]>near){const ax=Math.abs(q[0]/q[2]),ay=Math.abs(q[1]/q[2]);focal=Math.min(focal,W*.43/Math.max(.001,ax),H*.43/Math.max(.001,ay));}}
 }
 const horizon=clip(mid-focal*Math.tan(pitch),top-H*.18,top+H);
 const screen=p=>{const x=focal*p[0]/p[2],y=-focal*p[1]/p[2],r=cranePose?.roll||0;return [W/2+x*Math.cos(r)-y*Math.sin(r),mid+x*Math.sin(r)+y*Math.cos(r)];};
 function nearClip(points){let out=[];for(let i=0;i<points.length;i++){const a=points[i],b=points[(i+1)%points.length],ia=a[2]>=near,ib=b[2]>=near;if(ia)out.push(a);if(ia!==ib){const t=(near-a[2])/(b[2]-a[2]);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,near]);}}return out;}
 function poly(points,fill){const ps=nearClip(points.map(cam));if(ps.length<3)return false;g.beginPath();ps.forEach((p,i)=>{const v=screen(p);i?g.lineTo(...v):g.moveTo(...v);});g.closePath();if(fill){g.fillStyle=fill;g.fill();}return true;}
 const queue=[];
 function line(a,b,color,width=.8,sorted=false){let p=cam(a),q=cam(b);if(p[2]<near&&q[2]<near)return;if(p[2]<near||q[2]<near){const t=(near-p[2])/(q[2]-p[2]),r=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,near];if(p[2]<near)p=r;else q=r;}const P=screen(p),Q=screen(q),d=(p[2]+q[2])/2;const draw=()=>{g.strokeStyle=color;g.lineWidth=clip(width*focal/Math.max(near,d),.55,16);g.beginPath();g.moveTo(...P);g.lineTo(...Q);g.stroke();};if(sorted)queue.push({d,draw});else draw();}
 const rot=(x,y,z=0)=>[cx+x*Math.cos(s.angle)-y*Math.sin(s.angle),cy+x*Math.sin(s.angle)+y*Math.cos(s.angle),z];
 const rect=!s.pen&&rectangular(),custom=!s.pen&&customArena();
 const verts=s.pen&&s.penGeometry?.verts?s.penGeometry.verts:rect?[[-RX,-RY],[RX,-RY],[RX,RY],[-RX,RY]]:custom?arenaPoly():Array.from({length:96},(_,i)=>[R*Math.cos(i*Math.PI/48),R*Math.sin(i*Math.PI/48)]);
 const neon=neonLayout()||s.pen;
 g.save();g.beginPath();g.rect(0,top,W,H);g.clip();g.fillStyle=neon?'#061622':'#071710';g.fillRect(0,top,W,H);
 if(!neon){
 const sky=g.createLinearGradient(0,top,0,horizon+H*.18);sky.addColorStop(0,opt.environment==='night'?'#0b1925':'#152e38');sky.addColorStop(.72,'#476963');sky.addColorStop(1,'#759184');g.fillStyle=sky;g.fillRect(0,top,W,H);
 g.fillStyle='#18382a';g.fillRect(0,horizon,W,H);g.fillStyle=opt.environment==='night'?'#15262d':'#2b4847';g.fillRect(0,horizon-H*.13,W,H*.13);
 drawNeonReplayCrowd(s,verts,rot,cam,screen,poly,focal,near,W,top,H,cranePose?goal:null);
 g.fillStyle='#102920';g.fillRect(0,horizon-H*.014,W,H*.017);
 }else{
   const sky=g.createLinearGradient(0,top,0,top+H);sky.addColorStop(0,'#020a17');sky.addColorStop(.55,'#0d263b');sky.addColorStop(1,'#061923');g.fillStyle=sky;g.fillRect(0,top,W,H);
   if(s.pen&&s.penSnapshot){drawPenaltyReplayStands(s,cam,screen,poly,focal,near,W,top,H,{hideRear:mode==='crane'});}else drawNeonReplayCrowd(s,verts,rot,cam,screen,poly,focal,near,W,top,H,cranePose?goal:null);
 }
 // Perspective replays only: the floor continues behind the official boundaries.
 projectReplayGrass(grassBounds(verts),s.goals,s.angle,rot,poly);
 g.save();if(poly(verts.map(p=>rot(...p)),null)){g.clip();if(!neon||(!neon2Layout()&&!s.pen&&football)){
 const mark=(a,b)=>line(rot(...a),rot(...b),neon&&fieldMarkTeam()?arenaLineColor(.75):fieldWhite(),fieldMarkWidth());
 if(!s.pen){if(s.goals.length===1&&!rect)mark([-R,0],[R,0]);else mark([0,-360],[0,360]);for(let i=0;i<64;i++){let a=i*Math.PI/32,b=(i+1)*Math.PI/32,rr=rect?54:65;mark([rr*Math.cos(a),rr*Math.sin(a)],[rr*Math.cos(b),rr*Math.sin(b)]);}if(rect){for(const sign of [-1,1]){for(const [dep,hh] of [[84,110],[32,Math.min(100,half+13)]]){const x=sign*RX,X=x-sign*dep;mark([x,-hh],[X,-hh]);mark([X,-hh],[X,hh]);mark([X,hh],[x,hh]);}}}}
 }else if(neon2Layout()||s.pen)n2ReplayPitch(s,rect,verts,rot,poly,line); }g.restore();
 // The extended turf already covers the net floor, without a separate dark apron.
 // V10.9 — a uniform perimeter material, including the goal-mouth marking.
 const homePalette=neon?neonPalette(0):null;
 const n2pal=neon2Layout()?n2Palette():null,n2phase=neon2Layout()?n2Phase():0;function perimeterSegment(p,q,sorted=true){if(!neon||!$('fieldSideNeon').checked||endEdge(p,q,s.goals)){line(p,q,fieldWhite(),fieldMarkWidth()+.5,sorted);return;}if(n2pal){const col=n2RailColor((p[0]+q[0])/2,(p[1]+q[1])/2,0,n2phase,n2pal);line(p,q,col+'30',12,sorted);line(p,q,col,6,sorted);line(p,q,neonBlend(col,'#ffffff',.35),2,sorted);}else{line(p,q,neon?arenaLineColor():'#a4f0b5',neon?5:2.3,sorted);if(neon)line(p,q,arenaLineColor(.32),1.5,sorted);}}
 // Ground marking is drawn before depth-sorted objects and does not deform with the net.
 for(const h of s.goals){const count=Math.max(1,Math.ceil(2*h.w/12));for(let j=0;j<count;j++){const a=world(-h.w+2*h.w*j/count,h.L,h),b=world(-h.w+2*h.w*(j+1)/count,h.L,h);line([a.x,a.y,0],[b.x,b.y,0],fieldWhite(),fieldMarkWidth()+.5,false);}}
 if(neon&&s.celebration&&!(s.pen&&internalCam))drawNeonReplayFireworks(s.celebration,goal,cam,screen,focal,near,W,top,H);
 for(let i=0;i<verts.length;i++){const a=rot(...verts[i]),b=rot(...verts[(i+1)%verts.length]);const pieces=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/12));for(let j=0;j<pieces;j++){const p=a.map((v,k)=>v+(b[k]-v)*j/pieces),q=a.map((v,k)=>v+(b[k]-v)*(j+1)/pieces),m={x:(p[0]+q[0])/2,y:(p[1]+q[1])/2};if(s.goals.some(h=>{const l=local(m,h);return l.v>h.L-14&&Math.abs(l.u)<h.w;}))continue;perimeterSegment(p,q,true);}}
 function goalMesh(h){
   const w=h.w,L=h.L,D=72,gh=Math.max(72,2*ball.rad+8),cable=!s.pen&&$('sideGoalModel').value==='cable',imp=s.waves.filter(w=>w.index===h.index).at(-1),age=imp?Math.max(0,(s.time-imp.at)/1000):9,dur=imp?(imp.duration||2000)/1000:2;
   const pt=(u,v,z)=>{let p=world(u,v,h);return [p.x,p.y,z];};
   const sag=u=>goalNetSag(u,w,D,cable);
   function mesh(u,t,z){let d=D-sag(u),v=L+d*t;let wave=0;if(imp&&age<dur){const dd=u+(imp.u||0),heightWeight=Number.isFinite(imp.z)?Math.exp(-((z-imp.z)**2)/Math.max(90,gh*gh*.10)):1;wave=heightWeight*(imp.strength||8)*1.7*Math.sin(Math.PI*age/dur)*Math.exp(-age*1.15-dd*dd/(w*w*1.5))*Math.sin(age*15-t*2-Math.abs(dd)*.045);}const edge=Math.pow(Math.abs(u)/w,3),weight=t*(.35+.65*Math.sin(Math.PI*z/gh*.8)),sideWeight=imp?.surface==='side'?1.5:.48,backWeight=imp?.surface==='roof'?.18:imp?.surface==='side'?.25:1,roofWave=imp?.surface==='roof'?wave*.65*t*Math.pow(z/gh,3):0;return pt(u+Math.sign(u)*wave*sideWeight*edge*Math.sin(Math.PI*t)*Math.sin(Math.PI*z/gh),v+wave*weight*backWeight,z+roofWave+(cable?-Math.min(8,w*.10)*(1-(u/w)**2)*t*Math.pow(z/gh,2):0)+wave*.16*t*Math.sin(Math.PI*z/gh));}
   const palette=neon?goalNeonPalette(h):null;
   const tintAt=(u,light,alpha,fallback)=>neon?goalNeonColor(palette,(u+w)/(2*w),light)+alpha:fallback;
   const netAt=u=>tintAt(u,.25,'aa','#e7f3e3b8'),postAt=u=>tintAt(u,.35,'ff','#f5faf5');
   let cols=Math.max(6,Math.round(w*2/10)),rows=8,depth=7;
   function strand(fn,n=10){for(let i=0;i<n;i++){const p=fn(i/n),q=fn((i+1)/n),u=local({x:(p[0]+q[0])/2,y:(p[1]+q[1])/2},h).u;if(internalCam&&h.index===goal.index){const d=Math.min(cam(p)[2],cam(q)[2]);if(d<near+5)continue;else line(p,q,netAt(u),Math.min(.66,2.0*Math.max(near,d)/focal),true);}else line(p,q,netAt(u),.66,true);}}
   for(let i=0;i<=cols;i++){const u=-w+2*w*i/cols;strand(t=>mesh(u,1,gh*t));strand(t=>mesh(u,t,gh));}
   for(let j=0;j<=rows;j++){const z=gh*j/rows;strand(t=>mesh(-w+2*w*t,1,z),cols);for(const sign of [-1,1])strand(t=>mesh(sign*w,t,z),depth);}
   for(let j=0;j<=depth;j++){const t=j/depth;strand(u=>mesh(-w+2*w*u,t,gh),cols);for(const sign of [-1,1])strand(z=>mesh(sign*w,t,gh*z),rows);}
   for(const sign of [-1,1]){const u=sign*w;line(pt(u,L,0),pt(u,L,gh),postAt(u),4,true);if(cable){line(pt(u,L+D+18,0),pt(u,L+D+18,gh),tintAt(u,.15,'ff','#cad8cd'),2,true);line(mesh(u,1,gh),pt(u,L+D+18,gh),netAt(u),.65,true);}else{line(pt(u,L+D,0),pt(u,L+D,gh),tintAt(u,.15,'ff','#d8e7db'),2,true);line(pt(u,L,gh),pt(u,L+D,gh),tintAt(u,.15,'ff','#d8e7db'),1.8,true);}}
   if(neon){for(let i=0;i<32;i++){const u=-w+2*w*i/32,v=-w+2*w*(i+1)/32;line(pt(u,L,gh),pt(v,L,gh),postAt((u+v)/2),4,true);}}else line(pt(-w,L,gh),pt(w,L,gh),'#f5faf5',4,true);
 }
 // V9.4 — a full ring of LED boards, fixed with the grandstands, outside the playable area.
 if(neon&&$('replayAdText').value.trim()){
   const label=$('replayAdText').value.trim();
   for(const quad of replayAdPanels(verts)){
     if(cranePose&&quad.every(p=>local({x:p[0],y:p[1]},goal).v>goal.L+72))continue;
     const ps=quad.map(cam);if(ps.every(p=>p[2]<near))continue;
     const d=ps.reduce((a,p)=>a+p[2],0)/4;
     if(ps.every(p=>p[2]>=near)){const xy=ps.map(screen);if(xy.every(p=>p[0]<0)||xy.every(p=>p[0]>W)||xy.every(p=>p[1]<top)||xy.every(p=>p[1]>top+H))continue;}
     queue.push({d,draw:()=>{
       g.save();if(!poly(quad,'#081c2b')){g.restore();return;}g.clip();
       if(ps.every(p=>p[2]>=near)){
         let [bl,br,tr,tl]=ps.map(screen);
         if(br[0]<bl[0]){[bl,br]=[br,bl];[tl,tr]=[tr,tl];}
         const w=Math.hypot(br[0]-bl[0],br[1]-bl[1]),height=Math.hypot(bl[0]-tl[0],bl[1]-tl[1]);
         if(w>3&&height>1.5){
           g.transform((tr[0]-tl[0])/240,(tr[1]-tl[1])/240,(bl[0]-tl[0])/64,(bl[1]-tl[1])/64,tl[0],tl[1]);
           const gr=g.createLinearGradient(0,0,240,0);homePalette.forEach((col,k)=>gr.addColorStop(k/(homePalette.length-1),col));
           g.fillStyle=gr;g.globalAlpha=.25;g.fillRect(0,0,240,64);g.globalAlpha=1;
           g.fillStyle=gr;g.fillRect(0,0,240,4);g.fillRect(0,60,240,4);
           g.font='900 27px Arial';g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f4ffff';g.shadowColor='#000';g.shadowBlur=3;g.fillText(label,120,32,224);
         }
       }g.restore();
     }});
   }
 }
 for(const h of s.goals)goalMesh(h);
 function sprite(p,obstacle=false){if(hiddenUid!=null&&p.uid===hiddenUid)return;const center=cam([p.x,p.y,p.rad]);if(center[2]<near)return;const d=center[2],q=screen(center),rad=Math.min(Math.max(W,H)*.28,p.rad*focal/d);if(q[0]+rad<0||q[0]-rad>W||q[1]+rad<top||q[1]-rad>top+H)return;const foot=cam([p.x,p.y,0]);if(foot[2]>near&&(!neon||!playerSphereEnabled()||$('neonSphereShadow').checked)){const xy=screen(foot);g.fillStyle='#06170b70';g.beginPath();g.ellipse(xy[0],xy[1],rad*.8,Math.max(1,rad*.18),0,0,Math.PI*2);g.fill();}queue.push({d,draw:()=>{if(neon&&!obstacle)neonPaintRecordedTrail(g,p,(x,y)=>{const t=cam([x,y,p.rad]);if(t[2]<near)return null;const xy=screen(t);return [xy[0],xy[1],Math.min(Math.max(W,H)*.28,p.rad*focal/t[2])];});if(obstacle){
 g.save();
 const height=Math.max(p.rad*3.8,28), cylRad=Math.max(8,p.rad*.92), sides=28, TAU=Math.PI*2;
 const pt=(ang,z)=>[p.x+cylRad*Math.cos(ang),p.y+cylRad*Math.sin(ang),z];
 const viewAng=Math.atan2(eye[1]-p.y,eye[0]-p.x);
 const strips=[];
 for(let i=0;i<sides;i++){
   const a=i*TAU/sides,b=(i+1)*TAU/sides,m=(a+b)/2;
   const quad=[pt(a,height),pt(b,height),pt(b,0),pt(a,0)];
   const cams=quad.map(cam),avg=cams.reduce((s,v)=>s+v[2],0)/cams.length;
   const facing=Math.cos(m-viewAng);
   const light=clip(.38+.42*facing,.16,.93);
   strips.push({avg,quad,light,facing});
 }
 strips.sort((A,B)=>B.avg-A.avg);
 for(const seg of strips){
   const c1=Math.round(78+150*seg.light),c2=Math.round(92+158*seg.light),c3=Math.round(102+154*seg.light);
   poly(seg.quad,`rgba(${c1},${c2},${c3},0.96)`);
 }
 const topPts=Array.from({length:sides},(_,i)=>pt(i*TAU/sides,height));
 poly(topPts,neon?'rgba(225,250,255,0.97)':'rgba(238,245,248,0.97)');
 for(const seg of strips.filter(s=>s.facing>.15)){
   const q=seg.quad;
   line(q[0],q[3],'#ffffff24',.52,false);
 }
 for(let i=0;i<sides;i++){
   const a=i*TAU/sides,b=(i+1)*TAU/sides;
   line(pt(a,height),pt(b,height),neon?'#f2ffffdd':'#f8fcffdd',1.1,false);
 }
 const top3=cam([p.x,p.y,height]),base3=cam([p.x,p.y,0]);
   if(top3[2]>=near&&base3[2]>=near){
     const top2=screen(top3),base2=screen(base3),tr=Math.min(Math.max(W,H)*.26,cylRad*focal/top3[2]);
     const bodyH=Math.abs(base2[1]-top2[1]);
     if(tr>2&&bodyH>5){
       const hlx=top2[0]-tr*.22,hw=Math.max(1.5,tr*.16);
       const grad=g.createLinearGradient(hlx,top2[1],hlx+hw,top2[1]);
       grad.addColorStop(0,'rgba(255,255,255,0)');
       grad.addColorStop(.5,'rgba(255,255,255,0.30)');
       grad.addColorStop(1,'rgba(255,255,255,0)');
       g.fillStyle=grad;g.fillRect(hlx,top2[1],hw,bodyH);
     }
   }
 g.restore();
 }else if(neon){drawPlayerSphere(g,p,q[0],q[1],rad,s.time,imgs[p.i],playerSphereBasis(p,eye,[rx,ry,0],cranePose?.roll||0),true);}else{g.save();g.beginPath();g.arc(...q,rad,0,Math.PI*2);if(neon&&!obstacle){g.save();g.shadowColor=neonColor(p.i);g.shadowBlur=Math.min(24,rad*.6);g.fillStyle='#04141f';g.fill();g.lineWidth=clip(rad*.10,2,5);g.strokeStyle=neonColor(p.i);g.stroke();g.restore();}if(!obstacle&&imgs[p.i]){g.clip();g.fillStyle=colors[p.i];g.fillRect(q[0]-rad,q[1]-rad,2*rad,2*rad);paintFittedCrest(g,imgs[p.i],q[0],q[1],1.92*rad);}else{g.fillStyle=obstacle?'#73877d':neon?'#071c2b':colors[p.i];g.fill();g.strokeStyle=neon&&!obstacle?neonColor(p.i):'#ffffffdb';g.lineWidth=clip(rad*.08,1,5);g.stroke();if(!obstacle){g.font=`900 ${rad}px system-ui`;g.textAlign='center';g.textBaseline='middle';g.fillStyle='#fff';g.fillText(p.i?'B':'A',...q);}}g.restore();}if(!obstacle&&opt.footballSprint&&(s.active.includes(p.uid)||p.sprinting||p.keeper&&(totoMode()||football))){g.strokeStyle='#ffd15a';g.lineWidth=clip(rad*.13,1,5);const angle=p.keeper?(p.phase||0)*1.7:(p.ring||0);for(let j=0;j<(p.keeper?3:1);j++){g.beginPath();g.arc(...q,rad*1.22,angle+j*2*Math.PI/3,angle+j*2*Math.PI/3+.82);g.stroke();}}}});}
 for(const p of s.players)sprite(p);if(s.classic){for(const o of classicObstacleDefs(s.obstaclePhase))sprite({x:cx+o.x,y:cy+o.y,rad:o.rad},true);}if(custom&&$('arenaShape').value==='obstacles')for(const [x,y] of obstacles){const v=rot(x,y);sprite({x:v[0],y:v[1],rad:12},true);} 
 const ballZ=(ball.z||0)+ball.rad,ballCenter=cam([ball.x,ball.y,ballZ]);
 if(!s.classic&&!hideBall&&ballCenter[2]>=near){
   const q=screen(ballCenter),rad=Math.min(Math.max(W,H)*.24,ball.rad*focal/ballCenter[2]);
   // Ground shadow follows recorded height; no fake vertical or rolling animation.
   const foot=cam([ball.x,ball.y,0]);
   if(foot[2]>=near){const xy=screen(foot),sr=Math.min(rad*1.1,ball.rad*focal/foot[2]);g.save();g.translate(...xy);g.scale(1,.32);const sh=g.createRadialGradient(0,0,0,0,0,Math.max(1,sr*1.2));sh.addColorStop(0,`rgba(0,0,0,${.32/(1+(ball.z||0)/45)})`);sh.addColorStop(1,'#0000');g.fillStyle=sh;circle(0,0,Math.max(1,sr*1.2));g.fill();g.restore();}
   queue.push({d:ballCenter[2],draw:()=>drawBallSprite(q[0],q[1],rad,ball,eye,[rx,ry,0])});
 } 
 queue.sort((a,b)=>b.d-a.d);for(const item of queue)item.draw();
 if(opt.environment==='rain'){g.strokeStyle='#d9f4ff38';g.lineWidth=1.4;g.beginPath();for(let i=0;i<54;i++){let x=(i*97+s.time*.2)%W,y=top+(i*137+s.time*.5)%H;g.moveTo(x,y);g.lineTo(x-6,y+16);}g.stroke();}
 g.restore();
}

// V12.13.3 — crowd identity is independent of shirt color and replay time.
function stadiumCrowdPalettes(){return [neonPalette(0),neonPalette(1)];}
function stadiumCrowdTeam(x,y,oneGoal){return (oneGoal?x:y)>=0?0:1;}
function stadiumCrowdHash(a,b,c){let h=(Math.imul(a+113,73856093)^Math.imul(b+79,19349663)^Math.imul(c+37,83492791))>>>0;h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;h=Math.imul(h^(h>>>16),0x45d9f3b)>>>0;return ((h^(h>>>16))>>>0)/4294967296;}
function stadiumCrowdColor(palette,sector,row,seat){
 const n=palette.length;if(n<=1)return palette[0]||'#ffffff';
 const block=Math.floor(seat/6),slot=((seat%6)+6)%6;
 const preferred=Math.floor(stadiumCrowdHash(sector,row,block)*n);
 // Guarantee all selected colors in each full six-seat block, then favor small clusters.
 const shift=Math.floor(stadiumCrowdHash(sector+43,row,block)*6),step=stadiumCrowdHash(sector,row+31,block)<.5?1:5;
 const rank=(slot*step+shift)%6,pick=rank<n?(preferred+rank)%n:stadiumCrowdHash(sector+19,row,seat)<.72?preferred:Math.floor(stadiumCrowdHash(sector,row+91,seat)*n);
 return palette[pick];
}
function stadiumCrowdFlag(ctx,pal,y0,y1){const gr=ctx.createLinearGradient(0,y0,0,y1===y0?y1+1:y1);for(let i=0;i<pal.length;i++){gr.addColorStop(i/pal.length,pal[i]);gr.addColorStop((i+1)/pal.length,pal[i]);}return gr;}
function neonCrowdSection(i,totalSections){
  const idx=((i%totalSections)+totalSections)%totalSections;
  return idx%2;
}
// V8.9: the HUD crowd is separate from the alternating stadium sectors.
function buildNeonCrowdSvg(){
 const host=document.querySelector('#neonFoot .neon-crowd');if(!host)return;
 const palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]||'#ffffff');
 const key=JSON.stringify(palettes);if(host.dataset.paletteKey===key&&host.querySelector('svg[data-hud-palette]'))return;
 // V12.13.4.3: inline stroke overrides the legacy .fan-a/.fan-b CSS. Keep team classes for animation.
 const teamColor=(team,sector,row,seat)=>stadiumCrowdColor(palettes[team]&&palettes[team].length?palettes[team]:[cols[team]],sector,row,seat);
 const secBase=(team,row)=>team===0?row*7:60+row*7;
 let svg='<svg data-hud-palette="true" viewBox="0 0 600 150" preserveAspectRatio="none" aria-hidden="true">';
 svg+='<defs><filter id="hudGlowA" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter><filter id="hudGlowB" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2.3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>';
 svg+='<defs>';
 for(let team=0;team<2;team++){
   const pal=palettes[team];svg+=`<linearGradient id="hudFlagPalette${team}" x1="0%" y1="0%" x2="0%" y2="100%">`;
   pal.forEach((color,i)=>{svg+=`<stop offset="${i/pal.length}" stop-color="${color}"/><stop offset="${(i+1)/pal.length}" stop-color="${color}"/>`;});svg+='</linearGradient>';
 }
 svg+='</defs>';
 svg+='<rect x="0" y="0" width="600" height="150" fill="#07131d"/>';
 svg+='<path d="M18 148 Q95 68 286 74" fill="none" stroke="#3ea4ff44" stroke-width="2.2"/>';
 svg+='<path d="M582 148 Q505 68 314 74" fill="none" stroke="#3ea4ff44" stroke-width="2.2"/>';
 svg+='<g opacity=".82"><g transform="translate(24,47)"><rect x="0" y="0" width="4" height="26" rx="2" fill="#a8c5d6"/><g fill="#dff3ff"><rect x="6" y="0" width="5" height="5" rx="1.2"/><rect x="14" y="2" width="5" height="5" rx="1.2"/><rect x="22" y="4" width="5" height="5" rx="1.2"/><rect x="6" y="10" width="5" height="5" rx="1.2"/><rect x="14" y="12" width="5" height="5" rx="1.2"/><rect x="22" y="14" width="5" height="5" rx="1.2"/></g></g><g transform="translate(546,47)"><rect x="23" y="0" width="4" height="26" rx="2" fill="#a8c5d6"/><g fill="#dff3ff"><rect x="0" y="4" width="5" height="5" rx="1.2"/><rect x="8" y="2" width="5" height="5" rx="1.2"/><rect x="16" y="0" width="5" height="5" rx="1.2"/><rect x="0" y="14" width="5" height="5" rx="1.2"/><rect x="8" y="12" width="5" height="5" rx="1.2"/><rect x="16" y="10" width="5" height="5" rx="1.2"/></g></g></g>';
 const terraces=[{y:100,h:26,inset:0},{y:80,h:22,inset:18},{y:62,h:18,inset:36}];
 for(let team=0;team<2;team++){
   const col='#71818c';
   terraces.forEach((t,idx)=>{
     const left=team?312+t.inset:34;
     const width=254-t.inset;
     svg+=`<g filter="url(${team?'#hudGlowB':'#hudGlowA'})"><rect x="${left}" y="${t.y}" width="${width}" height="${t.h}" rx="2" fill="${col}" opacity="${idx===0?'.16':idx===1?'.13':'.10'}"/><line x1="${left}" y1="${t.y+t.h-1}" x2="${left+width}" y2="${t.y+t.h-1}" stroke="${col}" stroke-width="2.1" opacity=".95"/></g>`;
   });
 }
 svg+='<rect class="aisle" x="286" y="60" width="28" height="62" rx="1"/><g stroke="#cfe7ff" stroke-width="1"><line x1="300" y1="62" x2="300" y2="122"/><line x1="286" y1="72" x2="314" y2="72"/><line x1="286" y1="82" x2="314" y2="82"/><line x1="286" y1="92" x2="314" y2="92"/><line x1="286" y1="102" x2="314" y2="102"/><line x1="286" y1="112" x2="314" y2="112"/></g>';
 function addFans(team,row,y,count,start,end){
   const cls=team?'fan-b':'fan-a', bodyW=row===0?16:13, head=row===0?6.8:5.5;
   for(let i=0;i<count;i++){
     const t=(i+.5)/count, x=start+(end-start)*t + ((i%2)?1.5:-1.5), bounce=((i*13+row*7)%5)-2;
     const base=y+bounce*.35, style=`animation-delay:${-((i+row*count)%9)*.05}s`, col=teamColor(team,secBase(team,row),row,i);
     svg+=`<g class="${cls} fan-person" style="${style};stroke:${col};fill:${neonBlend('#07111a',col,.24)}" fill="#07111a" stroke="${col}" stroke-opacity="${row===0?'.9':'.82'}" stroke-width="1.3"><circle cx="${x}" cy="${base-11}" r="${head}"/><path d="M${x-bodyW/2} ${base+10} V${base-1} Q${x-bodyW/2} ${base-7} ${x} ${base-7} Q${x+bodyW/2} ${base-7} ${x+bodyW/2} ${base-1} V${base+10}"/><path class="fan-arm" d="M${x-4.8} ${base-1} L${x-10.5} ${base-17} M${x+4.8} ${base-1} L${x+10.5} ${base-17}" fill="none" stroke-width="2.9" stroke-linecap="round"/></g>`;
   }
 }
 addFans(0,0,112,8,44,254); addFans(1,0,112,8,346,556);
 addFans(0,1,92,7,61,238); addFans(1,1,92,7,362,539);
 addFans(0,2,74,6,78,222); addFans(1,2,74,6,378,522);
 function addFlag(team,x,y,w=20,h=10,slot=0){ const col=teamColor(team,secBase(team,0)+slot,0,slot), cls=team?'fan-b':'fan-a'; svg+=`<g class="${cls} fan-flag"><path d="M${x} ${y+16} V${y}" stroke="#b6cddd" stroke-width="1.6"/><path d="M${x+1} ${y+1} Q${x+w*.48} ${y-2} ${x+w} ${y+2} V${y+h} Q${x+w*.46} ${y+h-3} ${x+1} ${y+h}Z" fill="url(#hudFlagPalette${team})" stroke="none"/></g>`; }
 function addScarf(team,x,y,w=26,slot=0){ const col=palettes[team][slot%palettes[team].length], cls=team?'fan-b':'fan-a'; svg+=`<g class="${cls} fan-flag"><path d="M${x-w/2} ${y} Q${x} ${y-8} ${x+w/2} ${y}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round"/><path d="M${x-w/2-3} ${y-1} v7 M${x+w/2+3} ${y-1} v7" stroke="${col}" stroke-width="2" stroke-linecap="round"/></g>`; }
 addFlag(0,54,56,20,10,0); addFlag(0,94,69,18,9,1); addFlag(0,132,55,20,10,2); addScarf(0,180,56,26,3); addScarf(0,226,73,22,4);
 addFlag(1,526,56,20,10,0); addFlag(1,486,69,18,9,1); addFlag(1,448,55,20,10,2); addScarf(1,402,56,26,3); addScarf(1,356,73,22,4);
 svg+='<line class="divider" x1="300" y1="58" x2="300" y2="122"/>';
 host.innerHTML=svg+'</svg>';host.dataset.paletteKey=key;
}
// V8.8: 24 alternating fixed sectors, three tiers, flags and recorded reactions.
function drawNeonReplayCrowd(s,verts,rot,cam,screen,poly,focal,near,W,top,H,craneGoal=null){
 const outer=Math.max(...verts.map(p=>Math.hypot(...p)))+112;
 const cheer=s.celebration, fans=[], rows=14,N=240, sectors=120;
 const palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]),oneGoal=s.goals.length===1;
 const crowdBlocks=24, aisleSectors=new Set(Array.from({length:24},(_,i)=>i*5));
 const point=(r,a,z)=>rot(r*Math.cos(a),r*Math.sin(a),z);
 const clearCrane=(r,a)=>{const [x,y]=point(r,a,0);return !craneGoal||local({x,y},craneGoal).v<=craneGoal.L+65;};
 const terrace=(r0,z0,r1,z1,fill)=>{
   for(let i=0;i<sectors;i++){
     const a=i*2*Math.PI/sectors,b=(i+1)*2*Math.PI/sectors;
     if(!clearCrane((r0+r1)/2,(a+b)/2))continue;
     poly([point(r0,a,z0),point(r0,b,z0),point(r1,b,z1),point(r1,a,z1)],typeof fill==='function'?fill(i):fill);
   }
 };
 const sectorTeam=i=>{const a=(Math.floor(i/(sectors/crowdBlocks))+.5)*2*Math.PI/crowdBlocks;return stadiumCrowdTeam(Math.cos(a),Math.sin(a),oneGoal);};
 const flags=[], scarves=[];
 const rowR=row=>outer+row*18+Math.floor(row/4)*24;
 const rowZ=row=>16+row*22+Math.floor(row/4)*32;
 const back=rowR(rows-1)+23,roof=rowZ(rows-1)+36;
 terrace(back,0,back,roof,'#0c2033');
 terrace(back,roof-7,back,roof,'#47647f');
 for(let row=rows-1;row>=0;row--){
   const rr=rowR(row),z=rowZ(row);
   terrace(rr,z,rr+18,z+3,i=> aisleSectors.has(i) ? '#08131d' : cols[sectorTeam(i)]+(row%2?'1f':'33'));
   terrace(rr,z-7,rr,z,i=> aisleSectors.has(i) ? '#08131d' : '#233e54');
   if(row%4===0){
     terrace(rr,z-16,rr,z-7,'#0a1726');
     terrace(rr-5,z-4,rr-5,z-1,i=> aisleSectors.has(i) ? '#d2e5f6' : '#9eb4ca');
     terrace(rr-4,z-15,rr-4,z-8,i=>aisleSectors.has(i)?'#122333':cols[sectorTeam(i)]+'b8');
   }
   for(let i=0;i<N;i++){
     const sector=Math.floor(i*sectors/N);
     if(aisleSectors.has(sector)) continue;
     const a=(i+.5+(row%2)*.28)*2*Math.PI/N, team=sectorTeam(sector);
     if(!clearCrane(rr+8,a))continue;
     const excited=!!cheer&&team===cheer.who, phase=i*2.39996+row*.83;
     const jump=excited?Math.max(0,Math.sin(cheer.age*18+phase))*12:0;
     const idle=cheer?0:Math.sin(s.time*.0018+phase)*.75;
     const p=cam(point(rr+8,a+idle/(rr+8),z+12+jump)); if(p[2]<near)continue;
     const q=screen(p),k=clip(focal/p[2],.08,5),size=5.2*k;
     if(q[0]<-size*4||q[0]>W+size*4||q[1]<top-size*4||q[1]>top+H+size*4)continue;
     fans.push({q,k,size,d:p[2],team,excited,phase,i,row,shirt:stadiumCrowdColor(palettes[team],Math.floor(sector/(sectors/crowdBlocks)),row,i%10)});
     if((row===2||row===6||row===10)&&i%12===0){
       scarves.push({q:[q[0],q[1]-size*3.7],k,d:p[2]-0.01,team,excited,phase});
     }
   }
   if(row===3||row===7||row===11)for(let b=0;b<crowdBlocks;b++){
     const a=(b+.58)*2*Math.PI/crowdBlocks,team=sectorTeam(b*sectors/crowdBlocks),excited=!!cheer&&cheer.who===team;
     if(!clearCrane(rr+9,a))continue;
     const root=point(rr+9,a,z+13),p=cam(root);if(p[2]<near)continue;
     const q=screen(p),k=clip(focal/p[2],.08,5);if(q[0]<-40*k||q[0]>W+40*k||q[1]<top-40*k||q[1]>top+H+40*k)continue;
     flags.push({q,k,d:p[2],team,excited,phase:b*.93+row});
   }
 }
 fans.sort((a,b)=>b.d-a.d); g.save(); g.lineCap='round'; g.lineJoin='round';
 for(const f of fans){
   const [x,y]=f.q,r=f.size,k=f.k,col=f.shirt;
   g.strokeStyle=col+(f.excited?'ff':'dd'); g.lineWidth=clip(k*1.35,.7,2.8);
   g.fillStyle=col+'c8';
   circle(x,y-r*.78,r*.78); g.fill(); g.stroke();
   g.beginPath();
   g.moveTo(x-r*.95,y+r*.95);
   g.lineTo(x-r*.95,y-r*.02);
   g.quadraticCurveTo(x-r*.95,y-r*.85,x,y-r*.85);
   g.quadraticCurveTo(x+r*.95,y-r*.85,x+r*.95,y-r*.02);
   g.lineTo(x+r*.95,y+r*.95);
   g.closePath();g.fill();g.stroke();
   if(f.excited){
     const swing=Math.sin(cheer.age*17+f.phase)*r*.58;
     g.beginPath();
     g.moveTo(x-r*.48,y-r*.1); g.lineTo(x-r*1.22,y-r*1.88+swing);
     g.moveTo(x+r*.48,y-r*.1); g.lineTo(x+r*1.22,y-r*1.88-swing);
     g.stroke();
   }else{
     g.beginPath();
     g.moveTo(x-r*.42,y-r*.02); g.lineTo(x-r*.9,y-r*.65);
     g.moveTo(x+r*.42,y-r*.02); g.lineTo(x+r*.9,y-r*.65);
     g.stroke();
   }
 }
 scarves.sort((a,b)=>b.d-a.d); for(const srf of scarves){
   const [x,y]=srf.q,k=srf.k,col=cols[srf.team],wig=srf.excited?Math.sin((cheer?cheer.age:0)*16+srf.phase)*1.9*k:0;
   g.strokeStyle=col+(srf.excited?'ff':'b6'); g.lineWidth=clip(k*1.6,.6,2.6); g.beginPath();
   g.moveTo(x-8*k,y+wig); g.quadraticCurveTo(x,y-5*k+wig,x+8*k,y+wig); g.stroke();
   g.beginPath(); g.moveTo(x-10*k,y+wig); g.lineTo(x-10*k,y+6*k+wig); g.moveTo(x+10*k,y+wig); g.lineTo(x+10*k,y+6*k+wig); g.stroke();
 }
 flags.sort((a,b)=>b.d-a.d);for(const f of flags){
   const [x,y]=f.q,k=f.k,col=cols[f.team],t=f.excited?cheer.age*14:s.time*.0017;
   const sway=cheer&&!f.excited?0:Math.sin(t+f.phase)*(f.excited?7:1.1)*k,w=24*k,h=13*k,yy=y-34*k;
   g.strokeStyle='#a9c7d7';g.lineWidth=clip(k*1.3,.6,2.5);g.beginPath();g.moveTo(x,y);g.lineTo(x+sway*.25,yy);g.stroke();
   g.fillStyle=stadiumCrowdFlag(g,palettes[f.team],yy-Math.abs(sway)*.3,yy+h+Math.abs(sway)*.3);g.beginPath();g.moveTo(x+sway*.25,yy);g.quadraticCurveTo(x+w*.5,yy+sway,x+w,yy+sway*.35);g.lineTo(x+w,yy+h+sway*.35);g.quadraticCurveTo(x+w*.5,yy+h+sway,x+sway*.25,yy+h);g.closePath();g.fill();
   g.strokeStyle='#ffffff99';g.lineWidth=clip(k*.65,.4,1.2);g.stroke();
 }
 g.restore();
}
function neonReplaySparks(event,goal,emit,overhead=false){
 // Higher bursts behind the scored goal; spread across the remaining source time.
 const color=neonColor(event.who);
 for(let batch=0;batch<6;batch++){
   const age=event.age-batch*.29;if(age<0||age>1.18)continue;
   const u=(batch%2?1:-1)*(goal.w*.9+26)+(batch===4?goal.w*.45:0),v=goal.L+(overhead?80:145)+(batch%3)*(overhead?12:23);
   const z=175+(batch%3)*65;
   // Rising sparks before each burst; no effects before the actual goal.
   const rise=.16;
   if(age<rise){const pos=world(u,v,goal);for(let j=0;j<5;j++){const h=Math.max(75,z*age/rise-j*15);emit(pos.x,pos.y,h,(1-j/5)*.85,color,2.1);}continue;}
   const t=age-rise;
   for(let i=0;i<36;i++){
     const a=i*2.399963,b=i*1.618034,vel=56+(i*19%88),d=t*vel;
     const pos=world(u+Math.cos(a)*d,v+Math.sin(a)*Math.cos(b)*d,goal);
     const h=z+Math.sin(a)*Math.sin(b)*d-28*t*t;
     const alpha=Math.min(1,t*25)*Math.max(0,1-t/1.02),col=i%4?color:'#f1eaff';
     emit(pos.x,pos.y,h,alpha,col,1.8+i%3*.8);
     if(i%3===0&&t>.08){const tail=d*.83,trail=world(u+Math.cos(a)*tail,v+Math.sin(a)*Math.cos(b)*tail,goal);emit(trail.x,trail.y,z+Math.sin(a)*Math.sin(b)*tail-23*t*t,alpha*.35,col,1.1);}
   }
 }
}
function drawNeonReplayFireworks(event,goal,cam,screen,focal,near,W,top,H){
 g.save();g.globalCompositeOperation='lighter';
 neonReplaySparks(event,goal,(x,y,z,alpha,col,r)=>{const p=cam([x,y,z]);if(p[2]<near)return;const q=screen(p),rad=clip(r*focal/p[2],.7,8);if(q[0]<-rad*4||q[0]>W+rad*4||q[1]<top-rad*4||q[1]>top+H+rad*4)return;g.globalAlpha=alpha;g.fillStyle=col;g.shadowColor=col;g.shadowBlur=rad*3;circle(q[0],q[1],rad);g.fill();});g.restore();
}
function drawBallSprite(x,y,rad,b,eye,screenRight){
 // Same 32-panel sphere (or uploaded texture) used by the overhead camera.
 // The visible hemisphere depends on the eye's real position in the scene.
 const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
 const toward=normalize([eye[0]-b.x,eye[1]-b.y,eye[2]-((b.z||0)+b.rad)]);
 const dot=screenRight.reduce((sum,v,i)=>sum+v*toward[i],0);
 const right=normalize(screenRight.map((v,i)=>v-dot*toward[i]));
 const down=[toward[1]*right[2]-toward[2]*right[1],toward[2]*right[0]-toward[0]*right[2],toward[0]*right[1]-toward[1]*right[0]];
 const cv=renderBallSurface(b,[right,down,toward],rad>60);
 g.drawImage(cv,x-rad,y-rad,2*rad,2*rad);
}
function beginReplay(src,now,meta=null){replay=opt.replayEnabled?{frames:[...frames.filter(f=>now-f.time<1200),snapScene(now)],start:null,meta:meta?{...meta}:null}:null;frames=[];}
function captureReplayGoal(time){if(replay)replay.frames.push(snapScene(time));}
function interpolatedReplayFrame(fs,t,isPen=false){
 let lo=0,hi=fs.length-1;while(lo<hi){const m=(lo+hi+1)>>1;if(fs[m].time<=t)lo=m;else hi=m-1;}const a=fs[lo],b=fs[lo+1];if(!b||b.time<=a.time)return a;const k=clip((t-a.time)/(b.time-a.time),0,1);
 const blend=(p,q)=>{if(!q||!p)return p;const r={...p};for(const id of ['x','y','z','vx','vy','vz','omega','phase','ring','rollX','rollY'])if(Number.isFinite(p[id])&&Number.isFinite(q[id]))r[id]=p[id]+(q[id]-p[id])*k;if(p.orientation||q.orientation)r.orientation=replayOrientation(p.orientation,q.orientation,k);return r;};
 if(isPen){if(!a.pen||!b.pen)return a;const pen={...a.pen};for(const id of ['ball','striker','keeper'])pen[id]=blend(a.pen[id],b.pen[id]);return {...a,time:t,pen};}
 if(!a.balls||!b.balls)return a;const list=[...b.balls,...(b.goal?[b.goal.obj]:[])],find=p=>list.find(q=>q.i===p.i&&q.uid===p.uid);return {...a,time:t,angle:a.angle+Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle))*k,obstaclePhase:(a.obstaclePhase||0)+Math.atan2(Math.sin((b.obstaclePhase||0)-(a.obstaclePhase||0)),Math.cos((b.obstaclePhase||0)-(a.obstaclePhase||0)))*k,balls:a.balls.map(p=>blend(p,find(p))),goal:a.goal?{...a.goal,obj:blend(a.goal.obj,find(a.goal.obj))}:null};
}
function replayFrame(now){
 const segment=replaySegment(replay,REPLAY_MS,false,now);if(!segment)return false;
 if(segment.mode!=='normal'){drawReplayCamera(replay.frames,segment.progress,segment.mode);return true;}
 const f0=replay.frames[0],f1=replay.frames.at(-1),t=f0.time+(f1.time-f0.time)*segment.progress;const f=interpolatedReplayFrame(replay.frames,t);
 const save=balls,ga=goalAnim,ang=arenaAngle,obs=obstaclePhase,waves=goalWaves,active=totoActive;balls=f.balls;goalAnim=f.goal;arenaAngle=f.angle;obstaclePhase=f.obstaclePhase??obs;goalWaves=f.waves;totoActive=new Set(f.active);replayDrawTime=t;baseDraw();replayDrawTime=null;balls=save;goalAnim=ga;arenaAngle=ang;obstaclePhase=obs;goalWaves=waves;totoActive=active;}
let penFrames=[],penReplay=null,penLastFrame=0;
function capturePenScene(now,force=false){playerSphereFlush();if(!force&&now-penLastFrame<(exclusiveReplayEnabled(true)?16:40))return;penLastFrame=now;if(penFrames.at(-1)?.time===now)penFrames.pop();penFrames.push({time:now,pen:{...pen,striker:snapBall(pen.striker),keeper:snapBall(pen.keeper),ball:snapBall(pen.ball),netImpact:pen.netImpact?{...pen.netImpact}:null}});while(pen.state!=='net'&&penFrames.length>(exclusiveReplayEnabled(true)?360:130))penFrames.shift();}
function drawPenReplay(now){
 const segment=replaySegment(penReplay,penReplay.duration,true,now);if(!segment)return false;
 if(segment.mode!=='normal'){drawReplayCamera(penReplay.frames,segment.progress,segment.mode,true);return true;}
 const fs=penReplay.frames,t=fs[0].time+(fs.at(-1).time-fs[0].time)*segment.progress;const f=interpolatedReplayFrame(fs,t,true);let saved=pen;pen=f.pen;replayDrawTime=t;drawPenaltyStadium(pen,true,t);replayDrawTime=null;pen=saved;return true;}
function snapBall(b){return {...b,orientation:b.orientation?.slice(),trailPath:b.trailPath?.slice()};}
function snapScene(time){return {balls:balls.map(snapBall),angle:arenaAngle,obstaclePhase,time,active:[...totoActive],waves:goalWaves.map(w=>({...w})),goal:goalAnim?{...goalAnim,obj:snapBall(goalAnim.obj)}:null};}
let copyCanvas=null;function renderFrame(now){syncArenaCrop();syncReplayTools(now);syncNeonHUD();if(stage==='pen'||stage==='penEnd'){if(stage==='pen'&&penReplay){if(drawPenReplay(now))return;}else drawPen();}else if(goalAnim&&replay&&replay.start!==null){if(replayFrame(now))return;}else{baseDraw();if(running&&!goalAnim&&!restartUntil&&!setPiece&&['normal','extra'].includes(stage)&&opt.replayEnabled&&now-lastFrame>(matchExclusiveReplay()?16:40)){lastFrame=now;frames.push(snapScene(now));if(frames.length>(matchExclusiveReplay()?140:55))frames.shift();}if(goalAnim&&opt.camera){copyCanvas??=document.createElement('canvas');copyCanvas.width=c.width;copyCanvas.height=c.height;copyCanvas.getContext('2d').drawImage(c,0,0);let z=1+.22*Math.sin(Math.PI*clip((now-goalAnim.start)/2000,0,1)),viewH=visibleArenaHeight(),top=(c.height-viewH)/2,w=c.width/z,h=viewH/z,focus=neon3Layout()?n3View().point(goalAnim.obj.x,goalAnim.obj.y):goalAnim.obj,x=clip(focus.x-w/2,0,c.width-w),y=clip(focus.y-h/2,top,top+viewH-h);g.clearRect(0,0,c.width,c.height);g.drawImage(copyCanvas,x,y,w,h,0,top,c.width,viewH);}}
if(!neonLayout()&&opt.environment!=='original'){g.save();g.globalCompositeOperation='destination-over';const palettes=stadiumCrowdPalettes(),oneGoal=goals().length===1,angle=arenaRotation();for(let i=0;i<360;i++){let a=i*2.39996,rr=365+35*Math.sin(i*7),team=stadiumCrowdTeam(Math.cos(a-angle),Math.sin(a-angle),oneGoal);g.fillStyle=stadiumCrowdColor(palettes[team],Math.floor(((a%(2*Math.PI))/(2*Math.PI))*24),Math.floor(i/60),i%60);g.fillRect(cx+Math.cos(a)*rr,cy+Math.sin(a)*rr,5,3);}g.fillStyle=opt.environment==='day'?'#36483a':'#111e26';g.fillRect(0,0,c.width,c.height);g.restore();if(opt.environment==='night'){let gr=g.createRadialGradient(cx,cy,160,cx,cy,500);gr.addColorStop(0,'#0000');gr.addColorStop(1,'#0008');g.fillStyle=gr;g.fillRect(0,0,c.width,c.height);}if(opt.environment==='rain'){g.strokeStyle='#b8e7ff35';g.lineWidth=1.2;g.beginPath();for(let i=0;i<65;i++){let x=(i*97+now*.18)%c.width,y=(i*137+now*.48)%c.height;g.moveTo(x,y);g.lineTo(x-7,y+17);}g.stroke();}}if(!neonLayout())drawBroadcastScorebug();if(!neonScene()&&goalAnim&&goalBanner&&(!replay||replay.start===null)){const v=goalBanner;g.save();if(mobileCrop())g.translate(0,(c.height-visibleArenaHeight())/2-10);g.fillStyle='#071b14e8';g.fillRect(140,22,560,67);g.fillStyle=colors[v.who];g.fillRect(140,22,5,67);if(imgs[v.who])imageInside(imgs[v.who],178,55,42);g.fillStyle='#fff';g.textAlign='left';g.font='bold 19px system-ui';g.fillText((v.own?'GOL CONTRA • ':'GOL • ')+names[v.who],210,49,465);g.font='14px system-ui';g.fillStyle='#c5e3d3';g.fillText(v.minute+(v.number!=null?' · Camisa '+v.number:'')+(v.velocity!=null?' · '+v.velocity+' px/s':''),210,72,465);g.restore();}if(now-lastStats>1000){lastStats=now;updateStats();}}
// Module 5: local library, preferences and portable JSON backup.
let storageKey='arena-futebol-v5',savedBallSource=null;
function assetData(im){if(!im)return null;let cv=document.createElement('canvas'),k=1;cv.width=Math.max(1,Math.round(im.width*k));cv.height=Math.max(1,Math.round(im.height*k));cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);return cv.toDataURL('image/png');}
function getState(){let values={};for(let el of $('settingsPanel').querySelectorAll('input,select,textarea'))if(el.id&&el.type!=='file')values[el.id]=el.type==='checkbox'?el.checked:el.value;return {version:5,values,images:imgs.map(assetData),logo:assetData(logo),ball:savedBallSource};}
function validImage(v){return typeof v==='string'&&/^data:image\/(png|jpeg|webp);base64,/.test(v)&&v.length<64000000;}
function imageFrom(v){return new Promise(resolve=>{if(!validImage(v)){resolve(null);return;}let im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src=v;});}
function clearCrest(i){imgs[i]=null;let el=$('crest'+i);el.classList.remove('has-image','palette-image');el.textContent=i?'B':'A';}
function initImageReset(){for(let i=0;i<2;i++)$('clear_file'+i).onclick=()=>{invalidateImageLoad($('file'+i));clearCrest(i);neonRefs[i]=undefined;syncNeonHUD();syncSummaryCrests();draw();};$('clear_logo').onclick=()=>{invalidateImageLoad($('logo'));logo=null;draw();};}
async function restoreState(data){if(!data||data.version!==5||!data.values||typeof data.values!=='object'||Array.isArray(data.values))throw Error('Backup incompatível');const assets=[data.images?.[0],data.images?.[1],data.logo,data.ball];const decoded=await Promise.all(assets.map(imageFrom));if(assets.some((v,i)=>v!=null&&!decoded[i]))throw Error('Uma imagem do arquivo não pôde ser restaurada.');for(const [id,v] of Object.entries({...N3_DEFAULTS,fieldMarkColor:'white',fieldMarkWidth:'2',fieldSideNeon:true,grassPattern:'random',grassPalette:'random',grassContrast:'medium',grassTexture:'real',grassWeighted:true})){$(id)[typeof v==='boolean'?'checked':'value']=v;}$('neonPlayerModel').value='sphere';$('neonCrestMode').value='rolling';$('neonSphereQuality').value='auto';$('neonSphereResidual').checked=true;$('neonSphereShadow').checked=true;$('neonSphereRoll').value='100';$('netElastic').value='24';$('netFlex').value='1';$('classicVisual').value='neon';$('neonDiscStyle').value='core';$('neonTrailEnabled').checked=true;$('neonTrailLength').value='1';$('neonTitle').value='ARENA FUTEBOL';$('replayAdText').value='ARENA FUTEBOL';$('neonColor0').value='#12d6a1';$('neonColor1').value='#f4da26';$('neonColor0Second').value='#f4ffff';$('neonColor1Second').value='#164fbb';for(let i=0;i<2;i++){$('neonColor'+i+'Third').value='#f4ffff';$('neonTricolor'+i).checked=false;}$('neonRotateColors').checked=true;$('rotateExtra').checked=false;$('classicTeamSize').value='1';$('suspendedHeight').value='1.5';$('craneStyle').value='auto';$('replayOrder').value=DEFAULT_REPLAY_ORDER.join(',');for(const m of DEFAULT_REPLAY_ORDER)$(REPLAY_CAMERA_IDS[m]).checked=m==='normal';if(!Object.prototype.hasOwnProperty.call(data.values,'defensiveCoverage'))$('defensiveCoverage').checked=['sim','real'].includes(data.values.profile);for(let [id,v] of Object.entries(data.values)){let el=$(id);if(!el||!$('settingsPanel').contains(el)||el.type==='file'||!['INPUT','SELECT','TEXTAREA'].includes(el.tagName))continue;if(el.type==='checkbox')el.checked=!!v;else if(typeof v==='string'||typeof v==='number')el.value=v;}
if(!$('neonCrestMode').value)$('neonCrestMode').value='rolling';updateReplayConfig();syncNeonDiscOptions();neonRefs=[undefined,undefined];for(let i=0;i<2;i++){$('team'+i).oninput({target:$('team'+i)});let im=decoded[i];if(im)setCrest(i,im);else clearCrest(i);}logo=decoded[2];let b=decoded[3];ballCustom=null;savedBallSource=null;if(b){loadBallTexture(b);savedBallSource=data.ball;}else $('ballStatus').textContent='Bola 3D original.';for(const id of ['file0','file1','logo'])invalidateImageLoad($(id));ballRequest++;$('ballFile').value='';settings();buildNeonCrowdSvg();for(let id of ['totoBall','totoPlayer','totoBoost','totoCount','totoSpeed','totoVariation','rotationSpeed']){let output=$(id==='rotationSpeed'?'rotationValue':id+'Value');if(output)output.textContent=$(id).value;}}
function saveLocal(){try{localStorage.setItem(storageKey,JSON.stringify(getState()));$('storageStatus').textContent='Configurações salvas.';}catch(e){$('storageStatus').textContent='Armazenamento indisponível ou cheio. Exporte o backup JSON.';}}
function backupMessage(t){$('storageStatus').textContent=t;}
function exportState(){if(running||finalCoast||sideChange||periodBanner)return;try{const state=getState();if([...state.images,state.logo,state.ball].some(x=>x!=null&&!validImage(x)))throw Error('Imagem grande demais para o backup.');let a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));a.href=u;a.download='arena-futebol-configuracoes-v10_0.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),2000);backupMessage('Arquivo de configurações gerado com as imagens.');}catch(e){backupMessage('Não foi possível exportar: '+e.message);}}
function initV5(){$('keeperAreaClear').onchange=()=>showGroups();for(const id of ['foulsEnabled','matchFoulsPenalty','foulStrictness','foulCamera'])$(id).onchange=()=>draw();readOptions();for(const id of ['netElastic','netFlex'])$(id).oninput=()=>{readOptions();draw();};buildNeonCrowdSvg();$('suspendedHeight').oninput=()=>{readOptions();draw();};$('craneStyle').onchange=()=>{readOptions();draw();};$('sideGoalModel').onchange=()=>draw();$('footballSprint').oninput=()=>{readOptions();draw();};$('keeperBoost').oninput=()=>{readOptions();draw();};$('penBall').oninput=settings;$('profile').onchange=applyProfile;for(let id of ['friction','mass','curve','elastic','kickPower','airChance','air','ai','avoidOwn','defensiveCoverage','reactKeeper','attributes','fatigue','freeSprint','directional','cooldown','coordinated'])$(id).oninput=()=>{$('profile').value='custom';settings();};for(let id of ['environment','replayEnabled','ballReplay','keeperGoalReplay','shooterReplay','oppositeKeeperReplay','suspendedReplay','craneReplay','frontGoalReplay','camera','sound','volume','voice'])$(id).oninput=()=>{readOptions();draw();};$('fullBtn').onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{});}catch(e){}};initReplayConfig();$('closeSummary').onclick=dismissSummaryModal;$('savePrefs').onclick=saveLocal;$('restorePrefs').onclick=async()=>{try{let d=JSON.parse(localStorage.getItem(storageKey));await restoreState(d);$('storageStatus').textContent='Configuração restaurada.';}catch(e){$('storageStatus').textContent='Nenhum backup local válido.';}};$('exportPrefs').onclick=exportState;$('importPrefs').onchange=async()=>{const input=$('importPrefs'),file=input.files[0];if(!file||running||finalCoast)return;lock(true);$('reset').disabled=true;try{await restoreState(JSON.parse(await file.text()));backupMessage('Configurações e imagens carregadas. Pronto para jogar.');}catch(e){backupMessage('Não foi possível carregar: '+e.message);}finally{input.value='';$('reset').disabled=false;lock(false);}};const oldLoad=loadBallTexture;loadBallTexture=function(im){oldLoad(im);savedBallSource=assetData(im);};const oldDefault=$('ballDefault').onclick;$('ballDefault').onclick=()=>{oldDefault();savedBallSource=null;};}

const mobileLayout=matchMedia('(max-width:760px), (max-width:900px) and (orientation:portrait), (max-width:1200px) and (max-height:540px) and (orientation:landscape)');
const arenaEl=document.querySelector('.arena'),matchPanel=document.querySelector('.match-panel'),matchHead=document.querySelector('.match-head');
const landscapeLayout=matchMedia('(orientation:landscape)');
function mobileCrop(){return !neonLayout()&&mobileLayout.matches&&rectangular()&&(totoMode()||!($('rotateExtra').checked?$('extra').checked:$('rotateArena').checked));}
function visibleArenaHeight(){if(neon3Layout())return c.height;if(neon2Layout()){const vp=c.parentElement,w=vp.clientWidth,h=vp.clientHeight;return w>0&&h>0?Math.min(c.height,c.width*h/w):c.height;}return mobileCrop()?Math.min(c.height,widePitch?2*(RY+40):c.height/1.62):c.height;}
let lastArenaCrop=null;
function syncArenaCrop(){if(neon2Layout())return;const ratio=c.width/visibleArenaHeight();if(ratio!==lastArenaCrop){lastArenaCrop=ratio;arenaEl.style.setProperty('--arena-ratio',String(ratio));}}
function syncMobileLayout(){syncNeonLayout();if(neonLayout()){if(matchHead.parentElement!==matchPanel)matchPanel.prepend(matchHead);syncArenaCrop();return;}if(mobileLayout.matches){arenaEl.prepend(matchHead);$('fullBtn').title='Modo arena';$('fullBtn').setAttribute('aria-label','Alternar modo arena');}else{matchPanel.prepend(matchHead);document.body.classList.remove('arena-focus');$('fullBtn').title='Tela cheia';$('fullBtn').setAttribute('aria-label','Tela cheia');}syncArenaCrop();}

// V8.2 — Presentation only. No use of Math.random in visual effects.
let neonWinner=null,neonRefs=[null,null],neonWasActive=false;
function neonVisual(){return $('classicVisual').value;}
function neon2Layout(){return ['neon2','neon3'].includes(neonVisual());}
function neonLayout(){return ['neon','neon2','neon3'].includes(neonVisual());}
function neonScene(){return neonLayout()&&!['pen','penEnd'].includes(stage);}
function neonColor(i){return $('neonColor'+i).value;}
function neonPalette(i){const a=[neonColor(i),$('neonColor'+i+'Second').value];if($('neonTricolor'+i).checked)a.push($('neonColor'+i+'Third').value);return a;}
// V11.1 — animated team-color field lines, shared by Neon and Neon 2.
function arenaLineColor(light=0){
 const col=neonColor(0),rgb=[1,3,5].map(k=>parseInt(col.slice(k,k+2),16));
 const peak=Math.max(...rgb),baseLift=peak<95?(95-peak)/(255-peak):0;
 const lift=baseLift+(1-baseLift)*light;
 return '#'+rgb.map(v=>Math.round(v+(255-v)*lift).toString(16).padStart(2,'0')).join('');
}
function neonFieldPalette(){const p=[...neonPalette(0),...neonPalette(1)];return [...new Set(p)];}
function neonFieldPhase(){return $('neonRotateColors').checked?((replayDrawTime??performance.now())/8500)%1:0;}
function neonBlend(a,b,t,light=0){return '#'+[1,3,5].map(i=>{const x=parseInt(a.slice(i,i+2),16),y=parseInt(b.slice(i,i+2),16),c=x+(y-x)*t,d=c+(255-c)*light;return Math.round(d).toString(16).padStart(2,'0');}).join('');}
function neonFieldColor(t,light=0){const pal=neonFieldPalette();if(!pal.length)return arenaLineColor(light);const cyc=((t%1)+1)%1*pal.length,j=Math.floor(cyc)%pal.length,f=cyc-j,k=f*f*(3-2*f);return neonBlend(pal[j],pal[(j+1)%pal.length],k,light);}
function neonFieldGradient(ctx,x0,y0,x1,y1,alpha='ff'){const gr=ctx.createLinearGradient(x0,y0,x1,y1),phase=neonFieldPhase();for(let i=0;i<=40;i++){gr.addColorStop(i/40,neonFieldColor(i/40+phase)+(alpha||''));}return gr;}
// V9.4 — goals belong to their defending team; a shared goal combines both palettes.
function goalNeonPalette(h){return h.owner===0||h.owner===1?neonPalette(h.owner):[...neonPalette(0),...neonPalette(1)];}
function goalNeonColor(palette,t,light=0){
 const v=clip(t,0,1)*(palette.length-1),j=Math.min(palette.length-2,Math.floor(v)),f=v-j,k=f*f*(3-2*f);
 return '#'+[1,3,5].map(i=>{const a=parseInt(palette[j].slice(i,i+2),16),b=parseInt(palette[j+1].slice(i,i+2),16),c=a+(b-a)*k;return Math.round(c+(255-c)*light).toString(16).padStart(2,'0');}).join('');
}
function goalNeonGradient(ctx,w,palette,light=0,alpha='ff'){
 // In the overhead goal transform, local canvas x is the negative of world lateral u.
 const gr=ctx.createLinearGradient(w,0,-w,0);
 for(let i=0;i<=48;i++)gr.addColorStop(i/48,goalNeonColor(palette,i/48,light)+alpha);
 return gr;
}
// Fixed stadium perimeter, just outside every goal and in front of the stands.
function replayAdPanels(verts){
 const radius=Math.max(...verts.map(p=>Math.hypot(...p)))+100,count=32,step=2*Math.PI/count;
 const point=(a,z)=>[cx+radius*Math.cos(a),cy+radius*Math.sin(a),z];
 return Array.from({length:count},(_,i)=>{const a=(i+.025)*step,b=(i+.975)*step;return [point(a,1),point(b,1),point(b,26),point(a,26)];});
}
function paintNeonWall(path){
 g.save();g.globalAlpha=1;g.lineJoin='round';g.lineCap='round';
 const glow=neonFieldColor(neonFieldPhase(),.18);
 g.strokeStyle=neonFieldGradient(g,cx-360,cy,cx+360,cy);g.shadowColor=glow;g.shadowBlur=8;g.lineWidth=4.8;path();g.stroke();
 g.shadowBlur=0;g.restore();
}
// Ground line in world coordinates, sharing the same colors and widths as the arena border.
function drawArenaGoalLine(h,w,L,neon=neonLayout()){
 const a=world(-w,L,h),b=world(w,L,h),path=()=>{g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);};
 g.save();g.strokeStyle=fieldWhite();g.shadowBlur=0;g.lineWidth=fieldMarkWidth()+.5;path();g.stroke();g.restore();
}
function neonPaletteGradient(i,conic=false){
 const a=neonPalette(i),n=a.length,span=100/n,edge=Math.min(span*.26,12),parts=[];
 for(let j=0;j<n;j++){
   const start=j*span,end=(j+1)*span,innerStart=Math.min(end,start+edge),innerEnd=Math.max(start, end-edge);
   if(j===0)parts.push(`${a[j]} 0%`);
   parts.push(`${a[j]} ${innerStart.toFixed(2)}%`);
   parts.push(`${a[j]} ${innerEnd.toFixed(2)}%`);
   parts.push(`${a[(j+1)%n]} ${end.toFixed(2)}%`);
 }
 return (conic?'conic-gradient(from 0deg,':'linear-gradient(90deg,')+parts.join(',')+')';
}
function neonPaletteVars(){for(let i=0;i<2;i++){const a=neonPalette(i),key=i?'b':'a';document.body.style.setProperty('--n-'+key,a[0]);document.body.style.setProperty('--n-'+key+'-palette',neonPaletteGradient(i));document.body.style.setProperty('--n-'+key+'-disc',neonPaletteGradient(i,true));}document.body.classList.toggle('neon-rotate-colors',$('neonRotateColors').checked);}
function neonDecorateCrest(el,i){el.classList.add('palette-crest');el.style.setProperty('--disc-palette',neonPaletteGradient(i,true));el.style.setProperty('--crest-color',neonColor(i));el.classList.toggle('palette-image',!!imgs[i]);}

function syncNeonLayout(){
 const active=neonLayout(),controls=document.querySelector('.buttons'),tools=$('replayTools');
 document.body.classList.toggle('neon',active);
 document.body.classList.toggle('neon2',neon2Layout());document.body.classList.toggle('neon3',neon3Layout());n3SyncControls();if(!neon3Layout())document.body.classList.remove('n3-projection');
 document.body.classList.toggle('arena-desktop',desktopArenaLayout());
 if(active){if(controls.parentElement!==$('neonControls'))$('neonControls').append(controls);if(tools.parentElement!==$('neonReplaySlot'))$('neonReplaySlot').append(tools);document.body.classList.remove('arena-focus');}
 else if(neonWasActive){matchPanel.append(tools,controls);}
 neonWasActive=active;syncNeonHUD();
}
function neonSet(id,t){const e=$(id);t=String(t);if(e.textContent!==t)e.textContent=t;}
function neonAbbr(i){const n=names[i].trim();return /^Time Azul$/i.test(n)?'AZU':/^Time Vermelho$/i.test(n)?'VER':shortName(n)||String(i+1);}
function neonCrest(id,i){const el=$(id);neonDecorateCrest(el,i);if(imgs[i])el.replaceChildren(crestClone(imgs[i]));else el.replaceChildren();}
function syncNeonHUD(){if(!neonLayout())return;
 buildNeonCrowdSvg();
 for(let i=0;i<2;i++){const col=neonColor(i);document.body.style.setProperty(i?'--n-b':'--n-a',col);neonSet('neonName'+i,neonAbbr(i));const e=$('neonCrest'+i);const paletteKey=neonPalette(i).join(',');if(neonRefs[i]!==imgs[i]||e.dataset.palette!==paletteKey){neonCrest('neonCrest'+i,i);neonRefs[i]=imgs[i];e.dataset.palette=paletteKey;}}
 neonSet('neonHeading',neon2Layout()?'NEON SOCCER ARENA':($('neonTitle').value.trim()||'ARENA FUTEBOL'));const direct=$('mode').value==='penalty',inPen=pen&&['pen','penEnd'].includes(stage),penScore=inPen?pen.results.map(r=>r.filter(Boolean).length):[0,0];neonSet('n2ScoreText',(direct?penScore:scores).join(' - '));neonSet('neonPenaltyHud',inPen?(direct?'COBRANÇA · ':'PÊNALTIS '+penScore.join(' - ')+' · ')+(stage==='penEnd'?'ENCERRADO':neonAbbr(pen.team)):direct?'DISPUTA DE PÊNALTIS':'');
 const marks=$('neonPenaltyMarks');marks.hidden=!inPen;if(inPen){const key=JSON.stringify(pen.results);if(marks.dataset.key!==key){marks.dataset.key=key;marks.replaceChildren();for(let i=0;i<2;i++){const row=document.createElement('div');row.className='neon-pen-row';for(let j=0;j<Math.max(5,pen.results[0].length,pen.results[1].length);j++){const v=pen.results[i][j],mark=document.createElement('span');mark.className=v===undefined?'pending':v?'ok':'no';mark.textContent=v===undefined?'·':v?'✓':'×';mark.title=neonAbbr(i)+' · cobrança '+(j+1);row.append(mark);}marks.append(row);}}}neonSet('neonPhase',$('phase').textContent);neonSet('neonClock',$('clock').textContent);
 const text=$('phase').textContent;let phase=['pen','penEnd','penWait'].includes(stage)?4:stage==='extra'||stage==='extraWait'?3:text.includes('INTERVALO')?1:text.includes('2º')||stage==='end'?2:0;
 for(const el of $('neonTimeline').children){const k=+el.dataset.step;el.hidden=direct?k!==4:k===3&&!$('extra').checked||k===4&&!$('penEnabled').checked&&phase!==4;el.classList.toggle('active',k===(direct?4:phase));}
 $('neonSettingsBtn').disabled=$('settingsPanel').hidden;if(neon2Layout()){$('n2Settings').disabled=$('settingsPanel').hidden;$('n2Play').disabled=$('start').disabled;n3SyncPlay();}else $('n2Drawer').hidden=true;
}
function syncNeonResult(){if(!neonLayout())return;for(let i=0;i<2;i++){neonCrest('neonFinalCrest'+i,i);neonSet('neonFinalName'+i,neonAbbr(i));}neonSet('neonFinalScore',($('mode').value==='penalty'&&pen?pen.results.map(r=>r.filter(Boolean).length):scores).join(' - '));neonSet('neonVerdict',neonWinner===null?'EMPATE':'VITÓRIA');neonSet('neonWinnerName',neonWinner===null?'TUDO IGUAL':names[neonWinner]);$('endModal').style.setProperty('--result-color',neonWinner===null?'#b9d7ef':neonColor(neonWinner));$('endModal').style.setProperty('--result-palette',neonWinner===null?'#b9d7ef':neonPaletteGradient(neonWinner));neonSet('neonResultTime',$('clock').textContent+' · SIMULAÇÃO CONCLUÍDA');neonSet('neonPenaltyResult',pen?'Pênaltis: '+pen.results.map(r=>r.filter(Boolean).length).join(' - '):'');}
function initNeon(){
 $('classicVisual').onchange=()=>{syncMobileLayout();buildNeonCrowdSvg();draw();};for(const id of ['neonTitle','neonColor0','neonColor1','neonColor0Second','neonColor1Second','neonColor0Third','neonColor1Third','neonTricolor0','neonTricolor1','neonRotateColors'])$(id).oninput=()=>{neonRefs=[undefined,undefined];syncNeonDiscOptions();syncNeonHUD();buildNeonCrowdSvg();draw();};for(const id of ['neonDiscStyle','neonTrailEnabled','neonTrailLength','neonPlayerModel','neonCrestMode','neonSphereQuality','neonSphereResidual','neonSphereShadow','neonSphereRoll'])$(id).oninput=()=>{syncNeonDiscOptions();buildNeonCrowdSvg();draw();};syncNeonDiscOptions();
 $('neonSettingsBtn').onclick=()=>{document.body.classList.remove('arena-focus');$('settingsPanel').open=true;$('settingsPanel').scrollIntoView({block:'start',behavior:'smooth'});};$('neonClose').onclick=dismissSummaryModal;$('neonDetails').onclick=()=>$('endModal').classList.add('neon-details');
}
// V8.6 — cached procedural neon tokens, independent of collision radii and RNG.
const neonTokenCache=new Map();
function neonTokenTexture(col,style){
 const key=col+':'+style;if(neonTokenCache.has(key))return neonTokenCache.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d');
 const C=128,R=78;ctx.translate(C,C);
 const rgb=[1,3,5].map(i=>parseInt(col.slice(i,i+2),16));
 const tint=(light,alpha=1)=>`rgba(${rgb.map(v=>Math.round(light<0?v*(1+light):v+(255-v)*light)).join(',')},${alpha})`;
 const disk=(r,fill)=>{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fillStyle=fill;ctx.fill();};
 const ring=(r,w,stroke)=>{ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.lineWidth=w;ctx.strokeStyle=stroke;ctx.stroke();};
 const radial=(r,stops)=>{const grad=ctx.createRadialGradient(0,0,0,0,0,r);for(const [p,v] of stops)grad.addColorStop(p,v);return grad;};
 disk(R*1.59,radial(R*1.59,[[0,tint(0,0)],[.56,tint(0,.08)],[.63,tint(.12,.55)],[.76,tint(0,.16)],[1,tint(0,0)]]));
 if(style==='rings'){
   disk(R*.98,radial(R,[[0,tint(-.94)],[.72,tint(-.88)],[1,tint(-.15)]]));
   ring(R*.81,6,tint(0,.56));ring(R*.81,2,tint(.88));ring(R*.97,3,tint(.25));ring(R*1.22,3,tint(.08,.22));ring(R*1.43,2,tint(.12,.09));
 }else if(style==='fusion'){
   disk(R*.99,radial(R,[[0,tint(.98)],[.10,tint(.82)],[.28,tint(.28)],[.55,tint(-.10)],[.82,tint(-.72)],[1,tint(-.86)]]));
   ctx.save();ctx.globalCompositeOperation='screen';
   for(let i=0;i<5;i++){
     ctx.save();ctx.rotate(i*Math.PI/2.5 + .24);
     const beam=ctx.createLinearGradient(-R*.18,-R*.88,R*.72,R*.22);
     beam.addColorStop(0,tint(1,.12));beam.addColorStop(.28,tint(.92,.68));beam.addColorStop(.62,tint(.45,.24));beam.addColorStop(1,tint(0,0));
     ctx.fillStyle=beam;ctx.beginPath();ctx.ellipse(R*.16,-R*.04,R*.72,R*.24,.42,0,Math.PI*2);ctx.fill();ctx.restore();
   }
   const halo=ctx.createLinearGradient(-R*.78,-R*.74,R*.55,R*.48);
   halo.addColorStop(0,tint(1,.82));halo.addColorStop(.35,tint(.78,.26));halo.addColorStop(1,tint(0,0));
   ctx.fillStyle=halo;ctx.beginPath();ctx.ellipse(-R*.18,-R*.32,R*.66,R*.34,-.62,0,Math.PI*2);ctx.fill();
   disk(R*.32,radial(R*.32,[[0,tint(1,.96)],[.22,tint(.88,.70)],[.60,tint(.40,.18)],[1,tint(0,0)]]));
   ctx.restore();
   ring(R*.93,4,tint(.68,.62));ring(R*.985,10,tint(0,.18));ring(R*.985,2.4,tint(.88,.82));ring(R*1.16,3,tint(.28,.18));
 }else{
   disk(R*.985,radial(R,[[0,tint(.96)],[.085,tint(.77)],[.23,tint(.20)],[.43,tint(-.08)],[.72,tint(-.73)],[.94,tint(-.91)],[1,tint(-.5)]]));
   if(style==='glass'){
     ctx.save();ctx.beginPath();ctx.arc(0,0,R*.91,0,Math.PI*2);ctx.clip();
     const sh=ctx.createLinearGradient(-R*.6,-R*.9,R*.1,R*.27);sh.addColorStop(0,tint(.98,.9));sh.addColorStop(.45,tint(.6,.38));sh.addColorStop(1,tint(.25,0));ctx.fillStyle=sh;ctx.beginPath();ctx.ellipse(-R*.16,-R*.40,R*.66,R*.38,-.58,0,Math.PI*2);ctx.fill();ctx.restore();
     ring(R*.89,1.7,tint(.5,.24));
   }
   if(style==='plasma'){
     ctx.save();ctx.globalCompositeOperation='screen';
     for(let i=0;i<8;i++){ctx.save();ctx.rotate(i*Math.PI/4);const flow=ctx.createLinearGradient(0,0,R,0);flow.addColorStop(0,tint(.9,.86));flow.addColorStop(.35,tint(.2,.44));flow.addColorStop(1,tint(0,0));ctx.fillStyle=flow;ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(R*.18,-R*.43,R*.88,-R*.54,R*.92,R*.09);ctx.bezierCurveTo(R*.65,-R*.27,R*.25,-R*.06,0,0);ctx.fill();ctx.restore();}
     disk(R*.40,radial(R*.40,[[0,tint(1,.9)],[.15,tint(.8,.7)],[.5,tint(.35,.25)],[1,tint(0,0)]]));ctx.restore();
   }
   ring(R*.985,8,tint(0,.35));ring(R*.985,3,tint(.70));
 }
 if(neonTokenCache.size>=30)neonTokenCache.clear();neonTokenCache.set(key,cv);return cv;
}
const neonPaletteCache=new Map();
function neonMultiTexture(team,style){
 const palette=neonPalette(team),key=palette.join(',')+':'+style;if(neonPaletteCache.has(key))return neonPaletteCache.get(key);
 const cv=document.createElement('canvas');cv.width=cv.height=256;const ctx=cv.getContext('2d'),n=palette.length;
 const src=palette.map(col=>neonTokenTexture(col,style).getContext('2d').getImageData(0,0,256,256).data),out=ctx.createImageData(256,256);
 const blendWidth=n===2?.82:.78;
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const q=((Math.atan2(y-127.5,x-127.5)+2*Math.PI)%(2*Math.PI))*n/(2*Math.PI),k=(y*256+x)*4;
   let weights=new Array(n).fill(0),sum=0;
   for(let j=0;j<n;j++){
     let d=Math.abs(q-(j+.5));d=Math.min(d,n-d);
     let w=Math.max(0,1-d/blendWidth);w=w*w*(3-2*w);weights[j]=w;sum+=w;
   }
   if(sum<=1e-6){weights[Math.floor(q)%n]=1;sum=1;}
   for(let z=0;z<4;z++){
     let v=0;
     for(let j=0;j<n;j++)v+=src[j][k+z]*weights[j];
     out.data[k+z]=Math.round(v/sum);
   }
 }
 ctx.putImageData(out,0,0);
 if(neonPaletteCache.size>=20)neonPaletteCache.clear();neonPaletteCache.set(key,cv);return cv;
}
function neonPaintToken(ctx,x,y,rad,team,time=replayDrawTime??performance.now(),im=null){
 const texture=neonMultiTexture(team,$('neonDiscStyle').value),size=rad*256/78,angle=$('neonRotateColors').checked?time*.0018:0;
 ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.drawImage(texture,-size/2,-size/2,size,size);ctx.restore();
 // Crest is always upright; only the luminous surround rotates.
 if(im){ctx.save();ctx.beginPath();ctx.arc(x,y,rad*.86,0,Math.PI*2);ctx.clip();ctx.fillStyle='#04141f';ctx.fillRect(x-rad,y-rad,rad*2,rad*2);paintFittedCrest(ctx,im,x,y,rad*1.68);ctx.restore();}
}
// Reuse the football raster geometry, but sample a colored spherical material.
const playerSphereGeometry=new Map(),playerSphereRasters=new Map(),playerSphereMaterials=new Map(),playerSphereCrests=new WeakMap();
function playerSphereSize(rad,detail){const mode=$('neonSphereQuality').value;if(mode!=='auto')return {low:64,medium:96,high:128,max:256}[mode]||96;const mobile=mobileLayout.matches,heavy=balls.length>10;return detail?(rad>95?(mobile?128:224):rad>45?(mobile?96:128):64):(heavy||mobile?48:64);}
function playerSphereMaterial(team,style){const palette=neonPalette(team),key=palette.join(',')+':'+style;let data=playerSphereMaterials.get(key);if(data)return data;
 const rgb=palette.map(c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16))),n=rgb.length,N=512;data=new Uint8ClampedArray(N*3);
 for(let i=0;i<N;i++){const a=i/N*n,j=Math.floor(a),f=a-j;const t=clip((f-.82)/.36+.5,0,1),k=t*t*(3-2*t);for(let ch=0;ch<3;ch++)data[i*3+ch]=rgb[j%n][ch]*(1-k)+rgb[(j+1)%n][ch]*k;}
 if(playerSphereMaterials.size>30)playerSphereMaterials.clear();playerSphereMaterials.set(key,data);return data;
}
function playerSphereCrest(im){let tex=playerSphereCrests.get(im);if(tex)return tex;const cv=document.createElement('canvas');cv.width=cv.height=96;const ct=cv.getContext('2d',{willReadFrequently:true});
// V12.14.3 — bigger crest fill inside the 3-D player sphere medallions.
// Keep a tiny safety margin to avoid clipping while making the emblem much more visible.
paintFittedCrest(ct,im,48,48,102);tex=ct.getImageData(0,0,96,96).data;playerSphereCrests.set(im,tex);return tex;}
function playerSphereBasis(p,eye,screenRight,roll=0){const normalize=v=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};const toward=normalize([eye[0]-p.x,eye[1]-p.y,eye[2]-p.rad]);const dot=screenRight.reduce((a,v,i)=>a+v*toward[i],0),right=normalize(screenRight.map((v,i)=>v-dot*toward[i]));const down=[toward[1]*right[2]-toward[2]*right[1],toward[2]*right[0]-toward[0]*right[2],toward[0]*right[1]-toward[1]*right[0]];return roll?[right.map((v,i)=>v*Math.cos(roll)-down[i]*Math.sin(roll)),down.map((v,i)=>v*Math.cos(roll)+right[i]*Math.sin(roll)),toward]:[right,down,toward];}
function renderPlayerSphere(p,rad,basis=null,detail=false,im=null){
 const N=playerSphereSize(rad,detail);
 // Separate mutable drawing surfaces by team and player. WebKit may defer
 // drawImage(canvas), so reusing one canvas for different players is unsafe.
 const rasterKey=N+':'+p.i+':'+(p.uid??(p.keeper?'keeper':p.number??'preview'));
 if(!playerSphereRasters.has(rasterKey)){
   if(playerSphereRasters.size>=128)playerSphereRasters.clear();
   let points=playerSphereGeometry.get(N);
   if(!points){points=makeBallRaster(N).points;for(const f of points)f.sphereShine=f.shine+Math.pow(Math.max(0,-.35*f.x-.4*f.y+.846*f.z),16)*75;playerSphereGeometry.set(N,points);}
   const cv=document.createElement('canvas');cv.width=cv.height=N;const ctx=cv.getContext('2d');
   playerSphereRasters.set(rasterKey,{cv,ctx,im:ctx.createImageData(N,N),points});
 }
 const {cv,ctx,im:img,points}=playerSphereRasters.get(rasterKey),d=img.data,style=$('neonDiscStyle').value,tex=playerSphereMaterial(p.i,style),n=neonPalette(p.i).length;
 const [w,x,y,z]=($('neonRotateColors').checked||im&&$('neonCrestMode').value!=='none')?(p.orientation||[1,0,0,0]):[1,0,0,0];
 const rows=[[1-2*(y*y+z*z),2*(x*y+w*z),2*(x*z-w*y)],[2*(x*y-w*z),1-2*(x*x+z*z),2*(y*z+w*x)],[2*(x*z+w*y),2*(y*z-w*x),1-2*(x*x+y*y)]];
 const [[a0,a1,a2],[b0,b1,b2],[c0,c1,c2]]=basis?rows.map(row=>basis.map(axis=>row[0]*axis[0]+row[1]*axis[1]+row[2]*axis[2])):rows;
 const crest=im&&$('neonCrestMode').value!=='none'?playerSphereCrest(im):null;
 const gloss=style==='glass'?1.35:style==='core'?1.15:.85;
 for(const f of points){const X=a0*f.x+a1*f.y+a2*f.z,Y=b0*f.x+b1*f.y+b2*f.z,Z=c0*f.x+c1*f.y+c2*f.z;
   // Two hemispheres, or three longitudinal sectors. Color seams belong to the material, not the camera.
   const u=(Math.atan2(Y,X)/(Math.PI*2)+1)%1;let idx=Math.min(511,Math.floor(u*512))*3;
   let light=.25+.75*f.light,shine=f.sphereShine*gloss;
   if(style==='rings')light*=.82+.18*Math.cos(Z*22);else if(style==='plasma')light*=.88+.12*Math.sin(Y*15+X*9);else if(style==='fusion')light*=.90+.10*Z;
   let R=tex[idx],G=tex[idx+1],B=tex[idx+2];
   if(crest){
     // Six circular bingo-style medallions on +/-X, +/-Y and +/-Z.
     // The dominant component selects the nearest pole; local tangent coordinates
     // are attached to the material and therefore roll with the quaternion.
     const ax=Math.abs(X),ay=Math.abs(Y),az=Math.abs(Z);let U,V,pole;
     if(ax>=ay&&ax>=az){pole=ax;U=X>0?-Z:Z;V=Y;}
     else if(ay>=az){pole=ay;U=X;V=Y>0?-Z:Z;}
     else{pole=az;U=Z>0?X:-X;V=Y;}
     // Larger bingo-style crest medallions so the emblem occupies more of each colored panel.
     // The threshold stays conservative enough to avoid visible overlap between neighboring faces.
     const edge=clip((pole-.775)*N*.72+.5,0,1);
     if(edge>0){
       let pr=246,pg=248,pb=249;
       const extent=.57;
       if(U*U+V*V<extent*extent){
         const i=(Math.min(95,Math.max(0,Math.floor((U/extent+1)*48)))+96*Math.min(95,Math.max(0,Math.floor((V/extent+1)*48))))*4;
         const alpha=crest[i+3]/255;pr=pr*(1-alpha)+crest[i]*alpha;pg=pg*(1-alpha)+crest[i+1]*alpha;pb=pb*(1-alpha)+crest[i+2]*alpha;
       }
       R+=(pr-R)*edge;G+=(pg-G)*edge;B+=(pb-B)*edge;
     }
   }
   d[f.p]=R*light+shine;d[f.p+1]=G*light+shine;d[f.p+2]=B*light+shine;d[f.p+3]=255*f.alpha;
 }ctx.putImageData(img,0,0);return cv;
}
function drawPlayerSphere(ctx,p,x,y,rad,time,im,basis=null,detail=false,topShadow=false){
 if(!playerSphereEnabled()){neonPaintToken(ctx,x,y,rad,p.i,time,im);return;}
 if(topShadow&&$('neonSphereShadow').checked){ctx.save();ctx.fillStyle='#0008';ctx.beginPath();ctx.ellipse(x+rad*.16,y+rad*.44,rad*.95,rad*.70,0,0,Math.PI*2);ctx.fill();ctx.restore();}
 const texture=renderPlayerSphere(p,rad,basis,detail,im);ctx.save();ctx.shadowColor=neonColor(p.i);ctx.shadowBlur=Math.min(14,rad*.32);ctx.drawImage(texture,x-rad,y-rad,2*rad,2*rad);ctx.restore();
 ctx.save();ctx.lineWidth=Math.max(.65,rad*.035);ctx.strokeStyle='#e9ffffa0';ctx.beginPath();ctx.arc(x,y,rad*.975,0,Math.PI*2);ctx.stroke();
 ctx.restore();
}
// V12.14.3: visual rolling orientation and larger 3-D crests. No impulses are applied to game physics.
function playerSphereEnabled(){return $('neonPlayerModel').value==='sphere';}
function playerSphereAdvance(p,dx,dy,dt,oldVX=0,oldVY=0,impact=true){
 if(!p||p.i===2||!Number.isFinite(dx)||!Number.isFinite(dy))return;
 const r=Math.max(1,p.rad),gain=Number($('neonSphereRoll').value)/100;
 const q=p.orientation||[1,0,0,0];
 let spin=p.sphereSpin||0;
 if($('neonSphereResidual').checked){
   const vx=p.vx||0,vy=p.vy||0,oldSpeed=Math.hypot(oldVX,oldVY),change=Math.hypot(vx-oldVX,vy-oldVY);
   if(impact&&oldSpeed>35&&change>Math.max(45,oldSpeed*.25))spin=clip(spin+(oldVX*vy-oldVY*vx)/Math.max(1,oldSpeed*r)*.18,-12,12);
   spin*=Math.exp(-5.5*Math.max(0,dt));if(Math.abs(spin)<.025)spin=0;
 }else spin=0;
 p.sphereSpin=spin;
 const x=-dy/r*gain,y=dx/r*gain,z=spin*dt*gain,mag=Math.hypot(x,y,z);
 if(mag<1e-8){if(!p.orientation)p.orientation=q;return;}
 const k=Math.sin(mag/2)/mag,w=Math.cos(mag/2),i=x*k,j=y*k,l=z*k,[A,B,C,D]=q;
 const Q=[w*A-i*B-j*C-l*D,w*B+i*A+j*D-l*C,w*C-i*D+j*A+l*B,w*D+i*C-j*B+l*A],n=Math.hypot(...Q)||1;
 p.orientation=Q.map(v=>v/n);
}
function playerSphereSample(list,dt){return {dt,items:list.filter(p=>p&&p.i!==2).map(p=>({p,x:p.x,y:p.y,vx:p.vx||0,vy:p.vy||0})),done:false};}
function playerSphereCommit(sample,impact=true){if(!sample||sample.done)return;sample.done=true;for(const m of sample.items){const p=m.p;playerSphereAdvance(p,p.x-m.x,p.y-m.y,sample.dt,m.vx,m.vy,impact);}}
// A frame may be captured inside a physics substep (e.g. a goal). Flush once before snapshotting.
let playerSpherePending=null;
function playerSphereFlush(){playerSphereCommit(playerSpherePending);}
// V8.8 — distance-based trail sampled at physics substeps, independent of rendering.
function neonTrace(p,dt=0){
 if(!p||p.i===2||!Number.isFinite(p.x)||!Number.isFinite(p.y))return;
 const pos=[p.x,p.y],old=p.trailLast,limit=Math.max(30,p.rad*3);
 if(!p.trailPath||!old||Math.hypot(pos[0]-old[0],pos[1]-old[1])>limit){p.trailPath=[pos];p.trailLast=pos;p.trailIdle=0;p.trailDir=null;return;}
 const dx=pos[0]-old[0],dy=pos[1]-old[1],d=Math.hypot(dx,dy);
 if(d<1e-5){p.trailIdle=Math.min(.35,(p.trailIdle||0)+dt);if(p.trailIdle>=.35){p.trailPath=[pos];p.trailDir=null;}return;}
 p.trailIdle=0;
 const path=p.trailPath,dir=[dx/d,dy/d],prev=p.trailDir;
 // Save the last physical point before a turn, even if the sample spacing was not reached.
 if(prev&&dir[0]*prev[0]+dir[1]*prev[1]<.94&&Math.hypot(old[0]-path.at(-1)[0],old[1]-path.at(-1)[1])>.02)path.push(old);
 if(Math.hypot(pos[0]-path.at(-1)[0],pos[1]-path.at(-1)[1])>=Math.max(1.6,p.rad*.15))path.push(pos);
 p.trailLast=pos;p.trailDir=dir;
 // Bound memory by arc length, not displacement; folds at rebounds must be retained.
 let dist=0,keep=path.length-1,max=p.rad*9.5+12;
 for(let i=path.length-1;i>0;i--){dist+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);keep=i-1;if(dist>max)break;}
 if(keep>0)path.splice(0,keep);if(path.length>240)path.splice(0,path.length-240);
}
function neonTraceScene(dt=0){if(!neonLayout())return;for(const p of balls)neonTrace(p,dt);}
function neonTracePen(p,dt=0){if(neonLayout()&&p){neonTrace(p.striker,dt);neonTrace(p.keeper,dt);}}
function neonTrailPoints(p){
 const len=p.rad*2.7*(Number($('neonTrailLength').value)||1)*(1-clip((p.trailIdle||0)/.35,0,1));
 if(!$('neonTrailEnabled').checked||len<=.02||!p.trailPath?.length)return [];
 const pts=[[p.x,p.y,0]],path=p.trailPath;let arc=0;
 for(let i=path.length-1;i>=0&&arc<len;i--){const last=pts.at(-1),q=path[i],d=Math.hypot(q[0]-last[0],q[1]-last[1]);if(d<.02)continue;const take=Math.min(d,len-arc),k=take/d;arc+=take;pts.push([last[0]+(q[0]-last[0])*k,last[1]+(q[1]-last[1])*k,arc]);}
 // Last point fades to zero; length increases naturally as actual distance is recorded.
 return pts.map(([x,y,a])=>[x,y,a/(arc||1)]);
}
function neonPaintRecordedTrail(ctx,p,project=null){
 const pts=neonTrailPoints(p);if(pts.length<2)return;
 const col=neonColor(p.i),toScreen=project||((x,y)=>[x,y,p.rad]);
 const screenPts=pts.map(q=>toScreen(q[0],q[1]));
 const normal=(a,b)=>{if(!a||!b)return null;const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);return d>.0001?[-dy/d,dx/d]:null;};
 const normals=screenPts.slice(1).map((q,i)=>normal(screenPts[i],q));
 // Mitered strip with capped joins: preserve the actual bounce corner without
 // accumulating the opacity of dozens of overlapping round-capped strokes.
 const join=(i,n)=>{const a=normals[i-1],b=normals[i];if(!a||!b||a[0]*b[0]+a[1]*b[1]<.25)return n;const x=a[0]+b[0],y=a[1]+b[1],d=Math.hypot(x,y)||1;const k=1/Math.max(.8,(x/d)*n[0]+(y/d)*n[1]);return [x/d*k,y/d*k];};
 const alpha=f=>Math.round(175*Math.pow(clip(f,0,1),1.25)).toString(16).padStart(2,'0');
 ctx.save();
 for(let i=pts.length-1;i>0;i--){const A=screenPts[i],B=screenPts[i-1],n=normals[i-1];if(!A||!B||!n)continue;
   const fa=1-pts[i][2],fb=1-pts[i-1][2],wa=A[2]*.88*fa,wb=B[2]*.88*fb,na=join(i,n),nb=join(i-1,n);
   const grad=ctx.createLinearGradient(A[0],A[1],B[0],B[1]);grad.addColorStop(0,col+alpha(fa));grad.addColorStop(1,col+alpha(fb));
   ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(A[0]+na[0]*wa,A[1]+na[1]*wa);ctx.lineTo(B[0]+nb[0]*wb,B[1]+nb[1]*wb);ctx.lineTo(B[0]-nb[0]*wb,B[1]-nb[1]*wb);ctx.lineTo(A[0]-na[0]*wa,A[1]-na[1]*wa);ctx.closePath();ctx.fill();
   // Round only a sharp reversal, not each sampled point.
   const next=normals[i];if(next&&n[0]*next[0]+n[1]*next[1]<.25&&wa>.2){ctx.fillStyle=col+alpha(fa);ctx.beginPath();ctx.arc(A[0],A[1],wa,0,Math.PI*2);ctx.fill();}
 }ctx.restore();
}
function neonPaintTrail(ctx,x,y,rad,col,angle,len){
 if(!$('neonTrailEnabled').checked||!Number.isFinite(angle)||len<=0)return;
 len*=Number($('neonTrailLength').value)||1;ctx.save();ctx.translate(x,y);ctx.rotate(angle);const gr=ctx.createLinearGradient(-rad-len,0,0,0);gr.addColorStop(0,col+'00');gr.addColorStop(1,col+'dd');ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(0,-rad);ctx.quadraticCurveTo(-rad-len*.55,-rad*.65,-rad-len,0);ctx.quadraticCurveTo(-rad-len*.55,rad*.65,0,rad);ctx.closePath();ctx.fill();ctx.restore();
}
function syncNeonDiscOptions(){
 neonPaletteVars();for(let i=0;i<2;i++){$('neonThirdWrap'+i).hidden=!$('neonTricolor'+i).checked;$('neonColor'+i+'Third').disabled=!$('neonTricolor'+i).checked||$('settingsPanel').hidden;}
 $('neonSphereRollOut').textContent=$('neonSphereRoll').value+'%';
 $('neonTrailOut').textContent=Number($('neonTrailLength').value).toFixed(1).replace('.',',')+'×';
 $('neonTrailLength').disabled=!$('neonTrailEnabled').checked||$('settingsPanel').hidden;
 const cv=$('neonDiscPreview'),ctx=cv.getContext('2d');ctx.clearRect(0,0,cv.width,cv.height);
 for(let i=0;i<2;i++){const x=95+i*145,col=neonColor(i);neonPaintTrail(ctx,x,50,22,col,-.15,19);drawPlayerSphere(ctx,{i,rad:22,orientation:[.9238795,.270598,.270598,0]},x,50,22,0,imgs[i]);}
}
function neonDisc(p){neonPaintRecordedTrail(g,p);drawPlayerSphere(g,p,p.x,p.y,p.rad,replayDrawTime??performance.now(),imgs[p.i],null,false,true);}
function neonGoal(h,imp,overlay=false){
 const L=h.L??goalLine(h),D=72,w=h.w??half,palette=goalNeonPalette(h);
 g.save();g.translate(cx,cy);g.rotate(h.angle-Math.PI/2);
 const age=imp?Math.max(0,((replayDrawTime??performance.now())-imp.at)/1000):3;
 const dur=(imp?.duration||2000)/1000,amp=imp&&age<dur?(imp.strength||0)*Math.exp(-age*2)*Math.sin(age*13):0;
 const sideHit=imp?.surface==='side',roofHit=imp?.surface==='roof',hitU=clip(imp?.u||0,-w,w);
 const point=(u,t)=>{const center=sideHit?Math.sign(hitU||1)*w:hitU,spread=Math.exp(-((u-center)**2)/Math.max(1,w*w*1.4));
   const sideWeight=sideHit?Math.pow(Math.abs(u)/w,4):0;
   const x=u+Math.sign(hitU||1)*amp*sideWeight*Math.sin(Math.PI*t)*spread*.85;
   const y=L+D*t+amp*(1-(u/w)**2)*t*(sideHit?.22:roofHit?.45:1)*spread;
   return [x,Math.max(L,y)];};
 const trace=(fn,n=24)=>{g.beginPath();for(let i=0;i<=n;i++){const p=fn(i/n);i?g.lineTo(...p):g.moveTo(...p);}g.stroke();};
 // The net floor is painted in field coordinates before drawing the mesh.
 g.strokeStyle=goalNeonGradient(g,w,palette,.25,'aa');g.lineWidth=.9;
 const cols=Math.ceil(w*2/9);
 for(let i=0;i<=cols;i++)trace(t=>point(-w+2*w*i/cols,t),12);
 for(let j=1;j<=8;j++)trace(t=>point(-w+2*w*t,j/8));
 g.strokeStyle=goalNeonGradient(g,w,palette,.30,'ee');g.shadowColor=goalNeonColor(palette,.5);g.shadowBlur=3;g.lineWidth=1.25;
 trace(t=>point(-w,t));trace(t=>point(-w+2*w*t,1));trace(t=>point(w,t));
 // Draw the arena-style ground line outside the goal-local transform.
 g.restore();if(!overlay)drawArenaGoalLine(h,w,L,true);
}
// Static architecture is cached; only the real players, ball, net and crowd reactions are redrawn.
let penaltyStadiumCache=null;
function penaltyStadiumProjection(p,overhead,V){
 const geo=p.geometry,W=c.width,H=V,top=(c.height-H)/2,hw=geo.width,L=geo.L,F=geo.front,len=L-F;
 const span=Math.min(W,H*1.48),k0=span*.82/(2*hw),standZScale=H*.38/260;
 if(overhead){const k=Math.min((W-12)/(2*(hw+180)),(H-12)/(len+422));const mid=top+H/2+(L+F+62)*k/2;const project=(x,y,z=0)=>[W/2-x*k,mid-y*k];return {W,H,top,span,project,projectPlay:project,scale:()=>k};}
 const k=y=>1/Math.max(.62,1.35-.35*(L-y)/len);
 const at=(x,y,z,zScale)=>{const t=(L-y)/len,m=k(y);return [W/2-x*k0*m,top+H*(.43+.36*t*m)-z*zScale*m];};
 // Goal, net and actors share one world-unit scale: cropping the viewport
 // must not flatten their vertical axis. Preserve the independent stadium scenery.
 return {W,H,top,span,project:(x,y,z=0)=>at(x,y,z,standZScale),projectPlay:(x,y,z=0)=>at(x,y,z,k0),scale:y=>k0*k(y)};
}
// Four continuous stands, with chamfered corners, aisles, LED rails and two supporter colours.
function penaltyStadiumRing(geo,d){const x=geo.width+d,a=geo.front-d,b=geo.L+d+62,cut=Math.min(42,18+d*.23);return [[-x+cut,a],[x-cut,a],[x,a+cut],[x,b-cut],[x-cut,b],[-x+cut,b],[-x,b-cut],[-x,a+cut]];}
function penaltyStadiumSections(geo){
 const key=[geo.width,geo.front,geo.L].join(':');if(penaltyStadiumSections.cache?.key===key)return penaltyStadiumSections.cache.rows;
 const rows=[],levels=9,counts=[4,1,4,1,4,1,4,1];
 const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
 for(let row=0;row<levels;row++){
   const tier=Math.floor(row/3),d=18+row*14+tier*12,z=12+row*23+tier*32;
   const inner=penaltyStadiumRing(geo,d),outer=penaltyStadiumRing(geo,d+14);let sector=0;
   for(let i=0;i<inner.length;i++){const j=(i+1)%inner.length,A=inner[i],B=inner[j],U=outer[i],V=outer[j],n=counts[i],length=Math.hypot(B[0]-A[0],B[1]-A[1]);
     for(let k=0;k<n;k++,sector++){
       const gap=Math.min(.13,5*n/Math.max(1,length)),t=(k+gap)/n,T=(k+1-gap)/n;
       const a=mix(A,B,t),b=mix(A,B,T),u=mix(U,V,t),v=mix(U,V,T),team=stadiumCrowdTeam((a[0]+b[0])/2,0,true);
       const count=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/17)),fans=[];
       for(let f=0;f<count;f++){const q=mix(mix(a,u,.5),mix(b,v,.5),(f+.5)/count);fans.push({x:q[0],y:q[1],z:z+3,team,sector,row,seat:f,flag:row%3===2&&f===Math.floor(count/2)&&count>=3});}
       rows.push({a,b,u,v,z,row,tier,side:i,sector,team,fans});
     }
   }
 }
 penaltyStadiumSections.cache={key,rows};return rows;
}
// V12.10 — only the scoring team's supporters move, on the recorded goal timeline.
function penaltyCrowdMotion(team,phase,cheer){const active=!!cheer&&cheer.who===team;return {active,jump:active?(.20+.80*Math.max(0,Math.sin(cheer.age*17+phase))):0,swing:active?Math.sin(cheer.age*19+phase):0};}
function penaltyCrowdArms(ctx,sz,motion,col){if(!motion.active)return;ctx.strokeStyle=col;ctx.lineWidth=Math.max(1,sz*.18);ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-sz*.65,sz*.12);ctx.lineTo(-sz*1.35,-sz*(1.65+motion.swing*.30));ctx.moveTo(sz*.65,sz*.12);ctx.lineTo(sz*1.35,-sz*(1.65-motion.swing*.30));ctx.stroke();}
function penaltyPaintStands(ctx,p,project,scale,overhead,foreground=false,cheer=null){
 const geo=p.geometry,palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]),sections=penaltyStadiumSections(geo);
 const polygon=(pts,fill,stroke=null,lw=1)=>{ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}};
 const P=(q,z=0)=>project(q[0],q[1],z),stroke=(a,b,col,w)=>{ctx.strokeStyle=col;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();};
 const fan=(f,row)=>{const [x,y]=project(f.x,f.y,overhead?0:f.z+5),k=scale(f.y),sz=clip(k*(overhead?5:8.3),2.4,15),col=stadiumCrowdColor(palettes[f.team],f.sector,f.row,f.seat),motion=penaltyCrowdMotion(f.team,f.x*.071+f.y*.033+row,cheer);ctx.save();ctx.translate(x,y-motion.jump*sz*.95);penaltyCrowdArms(ctx,sz,motion,col);ctx.lineWidth=Math.max(.65,sz*.15);ctx.strokeStyle=col;ctx.fillStyle=col+'c8';ctx.beginPath();ctx.moveTo(-sz*1.02,sz*.86);ctx.lineTo(-sz*1.02,sz*.06);ctx.quadraticCurveTo(-sz*1.02,-sz*.55,0,-sz*.55);ctx.quadraticCurveTo(sz*1.02,-sz*.55,sz*1.02,sz*.06);ctx.lineTo(sz*1.02,sz*.86);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,-sz*.58,sz*.65,0,Math.PI*2);ctx.fill();ctx.stroke();if(f.flag){ctx.strokeStyle='#c9eef6';ctx.lineWidth=Math.max(.8,sz*.12);ctx.beginPath();ctx.moveTo(sz*.7,sz*.2);ctx.lineTo(sz*.7,-sz*3.1);ctx.stroke();ctx.fillStyle=stadiumCrowdFlag(ctx,palettes[f.team],-sz*3.6,-sz*1.5);ctx.beginPath();ctx.moveTo(sz*.7,-sz*3.1);ctx.quadraticCurveTo(sz*1.75,-sz*(3.5+motion.swing*.45),sz*2.9,-sz*(2.9+motion.swing*.30));ctx.lineTo(sz*2.9,-sz*1.6);ctx.quadraticCurveTo(sz*1.7,-sz*2.1,sz*.7,-sz*1.8);ctx.fill();}ctx.restore();};
 // Front stands only after the pitch and actors. Side stands and rear tiers before it.
 const chosen=sections.filter(s=>overhead?!foreground:([0,1,7].includes(s.side)===foreground));
 chosen.sort((a,b)=>overhead?b.row-a.row:((b.a[1]+b.b[1]+b.u[1]+b.v[1])-(a.a[1]+a.b[1]+a.u[1]+a.v[1]))||b.row-a.row);
 for(const s of chosen){const {a,b,u,v,z,row}=s,col=cols[s.team];const zz=overhead?0:z;
   polygon([P(a,zz),P(b,zz),P(v,zz),P(u,zz)],row%2?'#173748':'#0d2635','#1a4350',.8);
   if(!overhead)polygon([P(a,zz-(row%3===0?29:12)),P(b,zz-(row%3===0?29:12)),P(b,zz),P(a,zz)],'#071521');
   if(row%3===0){stroke(P(a,zz+1),P(b,zz+1),col,Math.max(1.1,scale((a[1]+b[1])/2)*3));stroke(P(a,zz+3),P(b,zz+3),'#c9e6edaa',.85);}else stroke(P(a,zz),P(b,zz),'#355363',.65);
   const list=s.fans.slice().sort((a,b)=>b.y-a.y);for(const f of list)fan(f,row);
 }
}
function penaltyStadiumBackdrop(p,overhead,pr,cheer=null){
 const {W,H,top,project:P,scale}=pr,geo=p.geometry,palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]);
 const key=JSON.stringify([overhead,W,H,p.w,geo.front,geo.L,geo.width,palettes,neon2Layout(),grassCurrent()]);
 if(penaltyStadiumCache?.key===key){penaltyStadiumCache.refresh(cheer);return penaltyStadiumCache;}
 const layer=document.createElement('canvas');layer.width=c.width;layer.height=c.height;let ctx=layer.getContext('2d');ctx.save();ctx.beginPath();ctx.rect(0,top,W,H);ctx.clip();
 const bg=ctx.createRadialGradient(W/2,top+H*.52,10,W/2,top+H*.50,Math.max(W,H)*.68);bg.addColorStop(0,'#123b40');bg.addColorStop(.65,'#081c2b');bg.addColorStop(1,'#020a1400');ctx.fillStyle=bg;ctx.fillRect(0,top,W,H);
 const path=pts=>{ctx.beginPath();pts.forEach((q,i)=>i?ctx.lineTo(...q):ctx.moveTo(...q));ctx.closePath();};const poly=(pts,fill)=>{path(pts);ctx.fillStyle=fill;ctx.fill();};
 const line=(a,b,col,w,glow=0)=>{ctx.save();ctx.lineCap='round';ctx.strokeStyle=col;ctx.lineWidth=w;if(glow){ctx.shadowColor=col;ctx.shadowBlur=glow;}ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.restore();};
 const roof=penaltyStadiumRing(geo,170);path(roof.map(([x,y])=>P(x,y,overhead?0:270)));ctx.strokeStyle='#3c7e99';ctx.lineWidth=3;ctx.shadowColor='#52caff';ctx.shadowBlur=8;ctx.stroke();ctx.shadowBlur=0;
 ctx.restore();
 const stands=document.createElement('canvas');stands.width=W;stands.height=c.height;const sc=stands.getContext('2d');
 const pitch=document.createElement('canvas');pitch.width=W;pitch.height=c.height;ctx=pitch.getContext('2d');ctx.save();ctx.beginPath();ctx.rect(0,top,W,H);ctx.clip();
 // Surrounding walkway and advertising panels; never cover the goal or play area.
 const surround=[[-geo.width-12,geo.front-12],[geo.width+12,geo.front-12],[geo.width+12,geo.L+66],[-geo.width-12,geo.L+66]];poly(surround.map(q=>P(...q)),'#0c2830');
 const field=geo.verts.map(q=>P(...q));path(field);ctx.save();ctx.clip();
 projectGrass(grassBounds(geo.verts),P,poly);
 // Fine turf grain, generated once, not every frame.
 let seed=12345;for(let i=0;i<(grassCurrent().texture==='smooth'?0:grassCurrent().texture==='real'?16000:7000);i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=seed%W;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=top+seed%Math.ceil(H);ctx.fillStyle=i%2?'#c8ffd008':'#00000012';ctx.fillRect(x,y,1.3,1.3);}
 ctx.restore();
 const apron=goalApronBounds(p.w/2,geo.L,opt.netFlex??1);poly([P(-apron.u,apron.front),P(apron.u,apron.front),P(apron.u,apron.back),P(-apron.u,apron.back)],'#081a24');projectGoalTurf(grassBounds(geo.verts),goalTurfCorners(p.w/2,geo.L),P,poly,ctx);
 for(let i=0;i<4;i++){const a=field[i],b=field[(i+1)%4],col=i===1?cols[0]:i===3?cols[1]:'#d5ffff';line(a,b,col+'55',7,10);line(a,b,col,3,9);line(a,b,'#e6ffffbb',.9);}
 const art=penaltyMarkings(p);for(const [a,b] of art.lines)line(P(...a),P(...b),'#f2fff3',Math.max(1.1,scale((a[1]+b[1])/2)*1.9));for(const [x,y,r] of art.dots){const q=P(x,y);ctx.fillStyle='#f8fff8';ctx.beginPath();ctx.ellipse(q[0],q[1],Math.max(1.7,scale(y)*r),Math.max(1,scale(y)*r*(overhead?1:.55)),0,0,Math.PI*2);ctx.fill();}
 // LED boards run the full length of both sides, outside the collision limits.
 for(const sign of [-1,1])for(let j=0;j<5;j++){const a=geo.front+12+j*(geo.L-geo.front)/5,b=a+(geo.L-geo.front)/5*.69,x=sign*(geo.width+7),col=cols[sign>0?0:1];if(overhead){line(P(x,a),P(x,b),col,3,4);}else{const q=[P(x,a,4),P(x,b,4),P(x,b,16),P(x,a,16)];poly(q,'#081a24');path(q);ctx.strokeStyle=col;ctx.lineWidth=1.2;ctx.shadowColor=col;ctx.shadowBlur=5;ctx.stroke();ctx.shadowBlur=0;}}
 if(!overhead){const bx=W/2,by=top+H*.125,bw=pr.span*.33,bh=H*.065;const board=[[bx-bw/2,by-bh/2],[bx+bw/2,by-bh/2],[bx+bw*.43,by+bh/2],[bx-bw*.43,by+bh/2]];poly(board,'#0b2234');path(board);ctx.strokeStyle='#8ce5ff';ctx.lineWidth=1.8;ctx.shadowColor='#33bfff';ctx.shadowBlur=13;ctx.stroke();ctx.shadowBlur=0;ctx.fillStyle='#f4ffff';ctx.font=`900 ${Math.max(14,bh*.52)}px system-ui`;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('PÊNALTIS',bx,by,bw*.86);
 for(let i=0;i<5;i++){const xx=W/2+(i-2)*pr.span*.175,yy=top+H*(.027+.024*Math.abs(i-2));ctx.shadowColor='#a1efff';ctx.shadowBlur=12;ctx.fillStyle='#defbff';for(let j=0;j<4;j++)ctx.fillRect(xx+(j-1.5)*8,yy,5,4);ctx.shadowBlur=0;}}
 ctx.restore();
 const front=document.createElement('canvas');front.width=W;front.height=c.height;const fc=front.getContext('2d');function paintFront(cheer){fc.clearRect(0,0,W,c.height);if(!overhead){fc.save();fc.beginPath();fc.rect(0,top,W,H);fc.clip();fc.save();fc.beginPath();fc.rect(0,top+H*.76,W,H*.24);fc.clip();penaltyPaintStands(fc,p,P,scale,false,true,cheer);fc.restore();
 // Near-camera silhouettes make the front stand read as a genuine foreground tier.
 const sw=Math.min(W,H*1.48),left=W/2-sw*.50,right=W/2+sw*.50,base=top+H*.945;
 fc.beginPath();fc.moveTo(left,top+H*.80);fc.quadraticCurveTo(W/2,top+H*.89,right,top+H*.80);fc.lineTo(right,top+H);fc.lineTo(left,top+H);fc.closePath();const fg=fc.createLinearGradient(0,top+H*.83,0,top+H);fg.addColorStop(0,'#173646');fg.addColorStop(1,'#03121c');fc.fillStyle=fg;fc.fill();fc.strokeStyle='#387d9a';fc.lineWidth=2;fc.stroke();
 for(let row=0;row<3;row++){const n=row===0?21:row===1?17:13;for(let i=0;i<n;i++){const t=(i+.5)/n,x=left+t*(right-left),side=Math.abs(t-.5)*2,y=base-H*(row===0?.095:row===1?.042:-.008)-H*(row===0?.050:row===1?.045:.038)*side*side,sz=Math.min(sw/(n+1)*(row===0?.40:row===1?.44:.49),H*(row===0?.023:row===1?.030:.038)),team=t<.5?0:1,col=stadiumCrowdColor(palettes[team],Math.floor(t*4),row,i),motion=penaltyCrowdMotion(team,i*2.39996+row*.83,cheer);fc.save();fc.translate(x,y-motion.jump*sz*.7);penaltyCrowdArms(fc,sz,motion,col);fc.fillStyle=col+'c8';fc.strokeStyle=col;fc.lineWidth=Math.max(1.2,sz*.10);fc.shadowColor=col;fc.shadowBlur=row===1?5:2;fc.beginPath();fc.moveTo(-sz*1.18,sz*1.8);fc.lineTo(-sz*1.18,sz*.55);fc.quadraticCurveTo(-sz*1.18,-sz*.08,0,-sz*.08);fc.quadraticCurveTo(sz*1.18,-sz*.08,sz*1.18,sz*.55);fc.lineTo(sz*1.18,sz*1.8);fc.closePath();fc.fill();fc.stroke();fc.beginPath();fc.arc(0,-sz*.25,sz*.80,0,Math.PI*2);fc.fill();fc.stroke();fc.restore();}}
 for(const t of [.15,.83]){const x=left+t*sw,y=top+H*.87,team=t<.5?0:1,col=cols[team],z=H*.058,motion=penaltyCrowdMotion(team,t*12,cheer);fc.strokeStyle='#d4f4ff';fc.lineWidth=1.8;fc.beginPath();fc.moveTo(x,y+z*.7);fc.lineTo(x,y-z);fc.stroke();fc.fillStyle=stadiumCrowdFlag(fc,palettes[team],y-z*1.25,y-z*.2);fc.beginPath();fc.moveTo(x,y-z);fc.quadraticCurveTo(x+z*.55,y-z*(1.15+motion.swing*.22),x+z,y-z*(.8+motion.swing*.16));fc.lineTo(x+z,y-z*.27);fc.quadraticCurveTo(x+z*.55,y-z*.6,x,y-z*.45);fc.closePath();fc.fill();}
 fc.restore();}}
 // Reuse two small animation layers; update at 20 Hz of recorded time, not the game FPS.
 let lastCheerKey=null;
 function refresh(event){const step=event?Math.floor(Math.max(0,event.age)*20):0,k=event?event.who+':'+step:'idle';if(lastCheerKey===k)return;lastCheerKey=k;const current=event?{who:event.who,age:step/20}:null;sc.clearRect(0,0,W,c.height);sc.save();sc.beginPath();sc.rect(0,top,W,H);sc.clip();penaltyPaintStands(sc,p,P,scale,overhead,false,current);sc.restore();paintFront(current);}
 refresh(cheer);return penaltyStadiumCache={key,layer,stands,pitch,front,refresh};
}
function drawPenaltyStadium(p,overhead=false,time=replayDrawTime??performance.now()){if(neon3Layout())document.body.classList.add('n3-projection');
 if(!p)return;const V=visibleArenaHeight(),pr=penaltyStadiumProjection(p,overhead,V),{projectPlay:q,scale,W,H,top}=pr;
 const cheer=p.state==='net'&&Number.isFinite(p.netStart)&&time>=p.netStart?{who:p.team,age:(time-p.netStart)/1000}:null;const bg=penaltyStadiumBackdrop(p,overhead,pr,cheer);g.clearRect(0,0,c.width,c.height);g.save();g.beginPath();g.rect(0,top,W,H);g.clip();g.drawImage(bg.layer,0,0);g.drawImage(bg.stands,0,0);g.drawImage(bg.pitch,0,0);
 const L=p.L-cy,w=p.w/2,D=72,gh=Math.max(72,2*p.ball.rad+8),imp=p.netImpact,age=imp?Math.max(0,(time-imp.at)/1000):9,dur=(imp?.duration||1100)/1000,col=neonColor(1-p.team);
 const stroke=(a,b,color,width=1,glow=0)=>{g.save();g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';if(glow){g.shadowColor=color;g.shadowBlur=glow;}g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();g.restore();};
 const mesh=(u,t,z)=>{let wave=0;if(imp&&age<dur){const d=u-(imp.x-cx);wave=imp.strength*1.5*Math.sin(Math.PI*age/dur)*Math.exp(-age*1.15-d*d/(w*w*1.5))*Math.sin(age*15-t*2-Math.abs(d)*.045);}const side=imp?.surface==='side'?1.1:.25,back=imp?.surface==='side'?.3:1;return q(u+Math.sign(u)*wave*side*Math.pow(Math.abs(u)/w,3)*Math.sin(Math.PI*t),L+D*t+wave*t*back,z+(imp?.surface==='roof'?wave*t*Math.pow(z/gh,3)*.6:0));};
 const strand=(fn,n=8)=>{g.beginPath();for(let i=0;i<=n;i++){const pt=fn(i/n);i?g.lineTo(...pt):g.moveTo(...pt);}g.stroke();};
 const net=()=>{g.save();g.strokeStyle='#c6f4eb9c';g.lineWidth=Math.max(.65,scale(L)*.8);const cols=Math.max(8,Math.round(p.w/12));if(overhead){for(let i=0;i<=cols;i++){const u=-w+2*w*i/cols;strand(t=>mesh(u,t,gh));}for(let j=0;j<=7;j++){const t=j/7;strand(u=>mesh(-w+2*w*u,t,gh),cols);}}else{for(let i=0;i<=cols;i++){const u=-w+2*w*i/cols;strand(t=>mesh(u,1,gh*t));strand(t=>mesh(u,t,gh));}for(let j=0;j<=8;j++){const z=gh*j/8;strand(u=>mesh(-w+2*w*u,1,z),cols);for(const s of [-1,1])strand(t=>mesh(s*w,t,z));}for(let j=0;j<=6;j++){const t=j/6;strand(u=>mesh(-w+2*w*u,t,gh),cols);}}g.restore();};
 // Rear and roof frame, then real actors, then front posts for natural occlusion.
 g.save();g.beginPath();[q(-w,L),q(w,L),q(w,L+D),q(-w,L+D)].forEach((v,i)=>i?g.lineTo(...v):g.moveTo(...v));g.closePath();g.fillStyle='#0517220c';g.fill();g.restore();
 net();for(const s of [-1,1]){stroke(q(s*w,L+D,0),q(s*w,L+D,gh),col+'ba',Math.max(1.2,scale(L)*2));stroke(q(s*w,L,gh),q(s*w,L+D,gh),'#d5f7f4bb',Math.max(1.2,scale(L)*1.6));}stroke(q(-w,L+D,gh),q(w,L+D,gh),'#d7f8f0cc',Math.max(1.2,scale(L)*2));
 if(!overhead)g.drawImage(bg.front,0,0);
 const actors=[p.striker,p.keeper,p.ball].slice().sort((a,b)=>b.y-a.y);
 for(const b of actors){const x=b.x-cx,y=b.y-cy,z=(b.z||0),rad=b.rad*scale(y),foot=q(x,y,0),pos=q(x,y,overhead?0:(b.i===2?z+b.rad:b.rad*.82));if(rad<=0)continue;
 if(b.i===2||(overhead&&(!playerSphereEnabled()||$('neonSphereShadow').checked))){g.save();g.fillStyle='#00120e88';g.beginPath();g.ellipse(foot[0],foot[1],Math.max(1,rad*.83),Math.max(1,rad*(overhead?.75:.23)),0,0,Math.PI*2);g.fill();g.restore();}
 if(b.i===2){if(overhead){g.save();g.translate(pos[0],pos[1]);g.scale(scale(y),scale(y));g.translate(-b.x,-b.y);drawFootball(b);g.restore();}else drawBallSprite(pos[0],pos[1],rad,b,[cx,cy+p.geometry.front-120,140],[-1,0,0]);}
 else {drawPlayerSphere(g,b,pos[0],pos[1],rad,time,imgs[b.i],overhead?[[-1,0,0],[0,-1,0],[0,0,1]]:playerSphereBasis(b,[cx,cy+p.geometry.front-120,140],[-1,0,0]),!overhead);}
 }
 if(p.ball.y+p.ball.rad>=p.L&&p.ball.y-p.ball.rad<=p.L+D){g.save();g.globalAlpha=.54;net();g.restore();}
 for(const s of [-1,1])stroke(q(s*w,L,0),q(s*w,L,gh),'#f1ffff',Math.max(2,scale(L)*3.5),5);stroke(q(-w,L,gh),q(w,L,gh),'#f1ffff',Math.max(2,scale(L)*3.5),5);if(overhead)stroke(q(-w,L),q(w,L),'#effff5',Math.max(1.5,scale(L)*2.2));
 if(p.state==='net'&&Number.isFinite(p.netStart)&&time>=p.netStart){const t=(time-p.netStart)/1000;if(t<1.8){g.save();g.globalAlpha=clip(1-t/1.8,0,1);g.fillStyle=neonColor(p.team);g.shadowColor=g.fillStyle;g.shadowBlur=10;for(let i=0;i<36;i++){const a=i*2.39996,d=t*(32+i%7*9),x=W/2+Math.cos(a)*d*2,y=top+H*.26+Math.sin(a)*d*.45;circle(x,y,1.5+i%3*.5);g.fill();}g.restore();}}
 g.restore();
}

function drawPenaltyReplayStands(s,cam,screen,poly,focal,near,W,top,H,opts={}){const p=s.penSnapshot,geo=p.geometry,palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]),sections=penaltyStadiumSections(geo),hideRear=!!opts.hideRear;const pt=(q,z)=>[cx+q[0],cy+q[1],z];const depth=q=>cam(q)[2];const visibleSections=sections.filter(sec=>{if(!hideRear)return true;const avgY=(sec.a[1]+sec.b[1]+sec.u[1]+sec.v[1])/4,avgX=(sec.a[0]+sec.b[0]+sec.u[0]+sec.v[0])/4;return sec.side!==4&&!(avgY>geo.L+62&&Math.abs(avgX)<geo.width*.92);});visibleSections.sort((a,b)=>depth(pt(b.a,b.z))-depth(pt(a.a,a.z)));for(const sec of visibleSections){const {a,b,u,v,z,row,team}=sec;poly([pt(a,z),pt(b,z),pt(v,z),pt(u,z)],row%2?'#173748':'#102a38');poly([pt(a,z-(row%3===0?31:14)),pt(b,z-(row%3===0?31:14)),pt(b,z),pt(a,z)],row%3===0?'#203b50':'#0b1d2b');if(row%3===0){poly([pt(a,z-6),pt(b,z-6),pt(b,z-2),pt(a,z-2)],cols[team]);poly([pt(a,z+1),pt(b,z+1),pt(b,z+3),pt(a,z+3)],'#c8e4ef');}}const fans=visibleSections.flatMap(sec=>sec.fans).map(f=>{const motion=penaltyCrowdMotion(f.team,f.x*.071+f.y*.033+f.z*.083,s.celebration);return {f,motion,p:cam([cx+f.x,cy+f.y,f.z+5+motion.jump*10])};}).filter(o=>o.p[2]>near).sort((a,b)=>b.p[2]-a.p[2]);g.save();g.lineJoin='round';for(const {f,motion,p:q} of fans){const [x,y]=screen(q),sz=clip(focal/q[2]*6,1.5,14),col=stadiumCrowdColor(palettes[f.team],f.sector,f.row,f.seat);if(x<-sz*3||x>W+sz*3||y<top-sz*3||y>top+H+sz*3)continue;g.save();g.translate(x,y);penaltyCrowdArms(g,sz,motion,col);g.restore();g.fillStyle=col+'c8';g.strokeStyle=col;g.lineWidth=clip(sz*.15,.65,2.5);g.beginPath();g.moveTo(x-sz,y+sz);g.lineTo(x-sz,y);g.quadraticCurveTo(x,y-sz,x+sz,y);g.lineTo(x+sz,y+sz);g.closePath();g.fill();g.stroke();circle(x,y-sz*.55,sz*.65);g.fill();g.stroke();if(f.flag){g.strokeStyle='#c9eef6';g.lineWidth=Math.max(.65,sz*.12);g.beginPath();g.moveTo(x+sz*.7,y);g.lineTo(x+sz*.7,y-sz*3);g.stroke();g.fillStyle=stadiumCrowdFlag(g,palettes[f.team],y-sz*3.5,y-sz*1.5);g.beginPath();g.moveTo(x+sz*.7,y-sz*3);g.quadraticCurveTo(x+sz*1.8,y-sz*(3.4+motion.swing*.4),x+sz*2.8,y-sz*2.8);g.lineTo(x+sz*2.8,y-sz*1.6);g.lineTo(x+sz*.7,y-sz*1.8);g.closePath();g.fill();}}g.restore();}
function drawNeonPenalty(p){drawPenaltyStadium(p,false);}
function n2Palette(team=0){return neonPalette(team).map(col=>{const rgb=[1,3,5].map(k=>parseInt(col.slice(k,k+2),16)),peak=Math.max(...rgb);return peak<90?neonBlend(col,'#ffffff',(90-peak)/(255-peak)):col;});}
function n2Hue(t,light=0,pal=n2Palette()){let f=((t%1)+1)%1*pal.length,j=Math.floor(f),k=clip((f-j-.64)/.36,0,1);return neonBlend(pal[j],pal[(j+1)%pal.length],k*k*(3-2*k),light);}
function n2Phase(){return $('neonRotateColors').checked?((replayDrawTime??performance.now())/11000)%1:0;}
function n2RailColor(x,y,light=0,phase=n2Phase(),pal=n2Palette()){return n2Hue((Math.atan2(y-cy,x-cx)/(Math.PI*2))*4+phase,light,pal);}
let lastN2HudRail=-Infinity;
function syncN2HudRail(now){
 if(!neon2Layout()||now-lastN2HudRail<32)return;
 lastN2HudRail=now;
 // HUD flow is independent of the pitch neon switch; positive phase moves colors left.
 const phase=(now/4200)%1;
 for(let i=0;i<2;i++){
 const pal=n2Palette(i),el=$('neonName'+i).closest('.neon-side');if(!el)continue;
 const colors=Array.from({length:25},(_,k)=>n2Hue(k/24+phase,0,pal));
 el.style.setProperty('--hud-rail','linear-gradient(90deg,'+colors.join(',')+')');
 el.style.setProperty('--hud-glow',colors[12]+'55');
 el.style.setProperty('--hud-edge',pal[0]);
 el.style.setProperty('--hud-edge-left',neonBlend(pal[0],colors[0],.25));
 el.style.setProperty('--hud-edge-right',neonBlend(pal[0],colors[24],.25));
 }
}
function n2RailGradient(light=0){const pal=n2Palette(),phase=n2Phase(),gr=g.createConicGradient(0,cx,cy);for(let i=0;i<=120;i++)gr.addColorStop(i/120,n2Hue(4*i/120+phase,light,pal));return gr;}
function n2Wall(path,goalLineOnly=false){g.save();g.lineJoin='round';g.lineCap='round';const gr=n2RailGradient();path();if(!goalLineOnly){g.strokeStyle=gr;g.save();g.globalAlpha=.42;g.lineWidth=15;g.shadowColor=n2Palette()[0];g.shadowBlur=20;if('filter' in g)g.filter='blur(13px)';g.stroke();g.restore();g.save();g.globalAlpha=.68;g.lineWidth=12;if('filter' in g)g.filter='blur(4px)';g.stroke();g.restore();}g.strokeStyle=gr;g.lineWidth=goalLineOnly?3:12;g.stroke();g.strokeStyle=goalLineOnly?'#effff5':n2RailGradient(.22);g.lineWidth=goalLineOnly?1.6:4;g.stroke();g.restore();}
function n2Vertices(rect,custom){return rect?[[-RX,-RY],[RX,-RY],[RX,RY],[-RX,RY]]:custom?arenaPoly():Array.from({length:96},(_,i)=>[R*Math.cos(i*Math.PI/48),R*Math.sin(i*Math.PI/48)]);}
function n2Fit(gs,verts,angle=0,rotate=false){let x=0,y=0,r=0;const add=(a,b)=>{x=Math.max(x,Math.abs(a));y=Math.max(y,Math.abs(b));r=Math.max(r,Math.hypot(a,b));};for(const [a,b] of verts)add(a*Math.cos(angle)-b*Math.sin(angle),a*Math.sin(angle)+b*Math.cos(angle));const margin=24*Math.max(0,(opt.netFlex??1)-1);for(const h of gs)for(const u of [-(h.w??half)-margin,(h.w??half)+margin])for(const v of [h.L??goalLine(h),(h.L??goalLine(h))+72+margin]){const p=world(u,v,h);add(p.x-cx,p.y-cy);}if(rotate)x=y=r;return Math.max(.05,Math.min((c.width-36)/(2*(x+18)),(visibleArenaHeight()-26)/(2*(y+18))));}
let n2GrassTile=null;
function n2Grass(){if(n2GrassTile)return n2GrassTile;const tile=document.createElement('canvas');tile.width=tile.height=192;const ctx=tile.getContext('2d'),im=ctx.createImageData(192,192);let seed=91823;for(let i=0;i<im.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=seed>>>24;im.data[i]=im.data[i+1]=im.data[i+2]=v>128?235:0;im.data[i+3]=Math.abs(v-128)*.19;}ctx.putImageData(im,0,0);return n2GrassTile=g.createPattern(tile,'repeat');}
// All markings use the same geometry in the top view and every projected camera.
function n2Markings(rect,oneGoal,penalty=false){const lines=[],dots=[];const seg=(a,b)=>lines.push([a,b]);const poly=(pts,closed=false)=>{for(let i=1;i<pts.length;i++)seg(pts[i-1],pts[i]);if(closed)seg(pts.at(-1),pts[0]);};const arc=(x,y,r,a,b,n=40)=>poly(Array.from({length:n+1},(_,i)=>{const t=a+(b-a)*i/n;return [x+r*Math.cos(t),y+r*Math.sin(t)];}));
 const span=rect?RY:R,rr=rect?Math.min(RX*.21,RY*.38):R*.24;
 if(!penalty){if(oneGoal&&!rect)seg([-R*1.2,0],[R*1.2,0]);else seg([0,-420],[0,420]);arc(0,0,rr,0,Math.PI*2,64);dots.push([0,0,3]);}
 if(rect){
  const inset=0,goalHalf=Math.max(22,half),goalW=goalHalf*2;
  const smallDepth=clip(goalW*.46,28,RX*.18);
  const smallH=Math.min(RY-8,goalHalf+clip(goalW*.24,10,RY*.12));
  const boxDepth=clip(smallDepth*2.55,smallDepth+26,RX*.34);
  const boxH=Math.min(RY-6,smallH+clip(goalW*.34,16,RY*.18));
  const spotDepth=clip(boxDepth*.72,smallDepth+8,boxDepth-8);
  const arcRadius=Math.max(boxDepth-spotDepth+8,clip(boxH*.64,24,Math.min(RY*.34,boxDepth*1.08)));
  for(const sign of [-1,1]){
   const x=sign*(RX-inset),edge=x-sign*boxDepth,small=x-sign*smallDepth;
   poly([[x,-boxH],[edge,-boxH],[edge,boxH],[x,boxH]]);
   poly([[x,-smallH],[small,-smallH],[small,smallH],[x,smallH]]);
   const spot=x-sign*spotDepth,offset=Math.abs(edge-spot),a=Math.acos(clip(offset/arcRadius,0,1));
   arc(spot,0,arcRadius,sign>0?Math.PI-a:-a,sign>0?Math.PI+a:a,32);
   dots.push([spot,0,2.7]);
  }
  const cr=RY*.065;for(const sx of [-1,1])for(const sy of [-1,1]){const x=sx*RX,y=sy*RY,a=sx===1?(sy===1?Math.PI:Math.PI/2):(sy===1?1.5*Math.PI:0);arc(x,y,cr,a,a+Math.PI/2,12);}
 }
 return {lines,dots};}
function n2Pitch(path,rect,custom,angle,oneGoal,penalty=false,penState=null){const verts=penState?penaltyVerts(penState):n2Vertices(rect,custom),spanX=Math.max(...verts.map(p=>Math.abs(p[0]))),spanY=Math.max(...verts.map(p=>Math.abs(p[1])));g.save();path();g.clip();g.translate(cx,cy);g.rotate(angle);paintGrass(grassBounds(verts));const art=penState?penaltyMarkings(penState):n2Markings(rect,oneGoal,penalty);g.strokeStyle=fieldMarkTeam()?neonFieldGradient(g,-spanX,0,spanX,0):fieldWhite();g.lineWidth=fieldMarkWidth();g.lineCap='round';g.lineJoin='round';g.beginPath();for(const [a,b] of art.lines){g.moveTo(...a);g.lineTo(...b);}g.stroke();g.fillStyle='#effff2';for(const [x,y,r] of art.dots){circle(x,y,r);g.fill();}g.restore();
 // Boundary is drawn once by drawSplitBorder, at the actual pitch perimeter.
}
function n2ReplayPitch(s,rect,verts,rot,poly,line){const art=s.pen&&s.penSnapshot?penaltyMarkings(s.penSnapshot):n2Markings(rect,s.goals.length===1,s.pen);for(const [a,b] of art.lines)line(rot(...a),rot(...b),fieldMarkTeam()&&!s.pen?arenaLineColor(.75):fieldWhite(),fieldMarkWidth(),false);for(const [x,y,r] of art.dots)poly(Array.from({length:16},(_,i)=>rot(x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8))),'#effff2');// Boundary is drawn once by the perspective perimeter pass.
}

// V12.13.1 — stadium tiers are outside the actual collision outline, not a filled rectangle.
function arenaStandRing(verts,d){
 const area=verts.reduce((sum,p,i)=>{const q=verts[(i+1)%verts.length];return sum+p[0]*q[1]-q[0]*p[1];},0),sign=Math.sign(area)||1;
 const normal=(a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;return [sign*dy/l,-sign*dx/l];};
 return verts.map((p,i)=>{const n=normal(verts[(i+verts.length-1)%verts.length],p),m=normal(p,verts[(i+1)%verts.length]),k=d/Math.max(.35,1+n[0]*m[0]+n[1]*m[1]);return [p[0]+(n[0]+m[0])*k,p[1]+(n[1]+m[1])*k];});
}
// V12.13.2 — alternating supporter sectors, two rows per tier and continuous aisles.
function drawArenaPerimeterCrowd2D(verts,gs){
 const palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]),angle=arenaRotation(),now=netTime(),oneGoal=gs.length===1;
 const cheer=goalAnim&&now>=goalAnim.start?{who:goalAnim.scoringTeam,age:(now-goalAnim.start)/1000}:null;
 const timeKey=cheer?cheer.who+':'+Math.floor(cheer.age*15):'idle';
 const relGoals=gs.map(h=>({angle:h.angle-angle,L:goalLine(h)}));
 const key=JSON.stringify([verts,palettes,relGoals.map(h=>[Math.round(h.angle*1000),h.L]),half,opt.netFlex,timeKey]);
 let cache=drawArenaPerimeterCrowd2D.cache;
 if(!cache||cache.key!==key){
   const extent=arenaStandRing(verts,142),radius=Math.ceil(Math.max(...extent.map(p=>Math.max(Math.abs(p[0]),Math.abs(p[1])))))+8;
   const layer=cache?.layer||document.createElement('canvas');layer.width=layer.height=radius*2;const ctx=layer.getContext('2d');ctx.translate(radius,radius);ctx.lineJoin='round';
   const clear=(x,y,pad=0)=>!relGoals.some(h=>{const co=Math.cos(h.angle),si=Math.sin(h.angle),u=-x*si+y*co,v=x*co+y*si,m=24*Math.max(0,(opt.netFlex??1)-1);return v>h.L-6&&v<h.L+72+m+pad&&Math.abs(u)<half+8+pad;});
   const lengths=verts.map((p,i)=>Math.hypot(verts[(i+1)%verts.length][0]-p[0],verts[(i+1)%verts.length][1]-p[1])),cum=[0];lengths.forEach(l=>cum.push(cum.at(-1)+l));const total=cum.at(-1),sectors=24;
   const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
   const at=(ring,d)=>{d=clip(d,0,total);let i=0;while(i<lengths.length-1&&d>cum[i+1])i++;return mix(ring[i],ring[(i+1)%ring.length],(d-cum[i])/Math.max(.001,lengths[i]));};
   const poly=(ps,fill)=>{ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
   const line=(a,b,color,w)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();};
   const fan=(x,y,team,phase,flag,sec,row,seat)=>{const col=stadiumCrowdColor(palettes[team],sec,row,seat),sz=4.7,m=penaltyCrowdMotion(team,phase,cheer);ctx.save();ctx.translate(x,y-m.jump*sz*.8);penaltyCrowdArms(ctx,sz,m,col);ctx.fillStyle=col+'c8';ctx.strokeStyle=col;ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-sz,sz*.95);ctx.lineTo(-sz,sz*.15);ctx.quadraticCurveTo(-sz,-sz*.52,0,-sz*.52);ctx.quadraticCurveTo(sz,-sz*.52,sz,sz*.15);ctx.lineTo(sz,sz*.95);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,-sz*.55,sz*.62,0,Math.PI*2);ctx.fill();ctx.stroke();if(flag){line([5,0],[5,-13],'#d5eff4',.9);poly([[5,-13],[15,-12+m.swing*2],[15,-6],[5,-7]],stadiumCrowdFlag(ctx,palettes[team],-13,-5));}ctx.restore();};
   // V12.14.8: fill the reserved outer strip on mobile; keep the 142 px stadium fit.
   for(let row=6;row>=0;row--){const tier=Math.floor(row/2),d=row===6?128:18+row*15+tier*10,depth=row===6?14:15,inner=arenaStandRing(verts,d),outer=arenaStandRing(verts,d+depth),mid=arenaStandRing(verts,d+depth/2);
     for(let sec=0;sec<sectors;sec++){
       const start=sec*total/sectors+4,end=(sec+1)*total/sectors-4;if(end<=start)continue;const team=stadiumCrowdTeam(...at(mid,(start+end)/2),oneGoal);
       // Split at every original corner and along curved edges, so aisles and goals are never bridged.
       const cuts=[start,...cum.filter(q=>q>start&&q<end),end];
       for(let j=1;j<cuts.length;j++){const A=cuts[j-1],B=cuts[j],n=Math.max(1,Math.ceil((B-A)/9));for(let k=0;k<n;k++){const t=A+(B-A)*k/n,T=A+(B-A)*(k+1)/n,M=at(mid,(t+T)/2);if(!clear(...M,10))continue;const a=at(inner,t),b=at(inner,T),u=at(outer,t),v=at(outer,T);poly([a,b,v,u],row%2?'#173747':'#0d2634');line(u,v,'#496578aa',.65);if(row%2===0){line(a,b,cols[team]+'cc',2.4);line(at(mid,t),at(mid,T),'#d4e7ed50',.6);}}}
       const midLength=Math.hypot(...at(mid,end).map((v,i)=>v-at(mid,start)[i]));const count=Math.max(1,Math.round(midLength/15));
       for(let j=0;j<count;j++){const q=at(mid,start+(end-start)*(j+.5)/count);if(clear(...q,12))fan(...q,team,sec*3.1+j*1.7+row,row%2===1&&j===Math.floor(count/2)&&count>2,sec,row,j);}
     }
   }
   cache=drawArenaPerimeterCrowd2D.cache={key,layer,radius};
 }
 g.save();g.translate(cx,cy);g.rotate(angle);g.drawImage(cache.layer,-cache.radius,-cache.radius);g.restore();
}

// V12.13.4 — PC only, original mobile renderer remains unchanged.
function desktopArenaLayout(){return !/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)&&matchMedia('(hover: hover) and (pointer: fine)').matches;}
function desktopStandDepth(){return Math.max(155,127+24*Math.max(0,(opt.netFlex??1)-1));}
function drawDesktopPerimeterCrowd2D(verts,gs){
 const palettes=stadiumCrowdPalettes(),cols=palettes.map(p=>p[0]),angle=arenaRotation(),now=netTime(),oneGoal=gs.length===1;
 const cheer=goalAnim&&now>=goalAnim.start?{who:goalAnim.scoringTeam,age:(now-goalAnim.start)/1000}:null;
 const timeKey=cheer?cheer.who+':'+Math.floor(cheer.age*15):'idle';
 const relGoals=gs.map(h=>({angle:h.angle-angle,L:goalLine(h)}));
 const key=JSON.stringify([verts,palettes,relGoals.map(h=>[Math.round(h.angle*1000),h.L]),half,opt.netFlex,timeKey]);
 let cache=drawDesktopPerimeterCrowd2D.cache;
 if(!cache||cache.key!==key){
   const extent=arenaStandRing(verts,desktopStandDepth()),radius=Math.ceil(Math.max(...extent.map(p=>Math.max(Math.abs(p[0]),Math.abs(p[1])))))+8;
   const layer=cache?.layer||document.createElement('canvas');layer.width=layer.height=radius*4;const ctx=layer.getContext('2d');ctx.setTransform(2,0,0,2,radius*2,radius*2);ctx.lineJoin='round';
   const clear=(x,y,pad=0)=>!relGoals.some(h=>{const co=Math.cos(h.angle),si=Math.sin(h.angle),u=-x*si+y*co,v=x*co+y*si,m=24*Math.max(0,(opt.netFlex??1)-1);return v>h.L-6&&v<h.L+72+m+pad&&Math.abs(u)<half+8+pad;});
   const lengths=verts.map((p,i)=>Math.hypot(verts[(i+1)%verts.length][0]-p[0],verts[(i+1)%verts.length][1]-p[1])),cum=[0];lengths.forEach(l=>cum.push(cum.at(-1)+l));const total=cum.at(-1),sectors=24;
   const mix=(p,q,t)=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];
   const at=(ring,d)=>{d=clip(d,0,total);let i=0;while(i<lengths.length-1&&d>cum[i+1])i++;return mix(ring[i],ring[(i+1)%ring.length],(d-cum[i])/Math.max(.001,lengths[i]));};
   const poly=(ps,fill)=>{ctx.beginPath();ps.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.fillStyle=fill;ctx.fill();};
   const line=(a,b,color,w)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();};
   const fan=(x,y,team,phase,flag,sec,row,seat)=>{const col=stadiumCrowdColor(palettes[team],sec,row,seat),sz=4.7,m=penaltyCrowdMotion(team,phase,cheer);ctx.save();ctx.translate(x,y-m.jump*sz*.8);penaltyCrowdArms(ctx,sz,m,col);ctx.fillStyle=col+'c8';ctx.strokeStyle=col;ctx.lineWidth=.9;ctx.beginPath();ctx.moveTo(-sz,sz*.95);ctx.lineTo(-sz,sz*.15);ctx.quadraticCurveTo(-sz,-sz*.52,0,-sz*.52);ctx.quadraticCurveTo(sz,-sz*.52,sz,sz*.15);ctx.lineTo(sz,sz*.95);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(0,-sz*.55,sz*.62,0,Math.PI*2);ctx.fill();ctx.stroke();if(flag){line([5,0],[5,-13],'#d5eff4',.9);poly([[5,-13],[15,-12+m.swing*2],[15,-6],[5,-7]],stadiumCrowdFlag(ctx,palettes[team],-13,-5));}ctx.restore();};
   for(let row=6;row>=0;row--){const tier=Math.floor(row/2),d=row===6?desktopStandDepth()-18:18+row*15+tier*10,inner=arenaStandRing(verts,d),outer=arenaStandRing(verts,d+15),mid=arenaStandRing(verts,d+7.5);
     for(let sec=0;sec<sectors;sec++){
       const start=sec*total/sectors+4,end=(sec+1)*total/sectors-4;if(end<=start)continue;const team=stadiumCrowdTeam(...at(mid,(start+end)/2),oneGoal);
       // Split at every original corner and along curved edges, so aisles and goals are never bridged.
       const cuts=[start,...cum.filter(q=>q>start&&q<end),end];
       for(let j=1;j<cuts.length;j++){const A=cuts[j-1],B=cuts[j],n=Math.max(1,Math.ceil((B-A)/9));for(let k=0;k<n;k++){const t=A+(B-A)*k/n,T=A+(B-A)*(k+1)/n,M=at(mid,(t+T)/2);if(!clear(...M,10))continue;const a=at(inner,t),b=at(inner,T),u=at(outer,t),v=at(outer,T);poly([a,b,v,u],row%2?'#173747':'#0d2634');line(u,v,'#496578aa',.65);if(row%2===0){line(a,b,cols[team]+'cc',2.4);line(at(mid,t),at(mid,T),'#d4e7ed50',.6);}}}
       const midLength=Math.hypot(...at(mid,end).map((v,i)=>v-at(mid,start)[i]));const count=Math.max(1,Math.round(midLength/15));
       for(let j=0;j<count;j++){const q=at(mid,start+(end-start)*(j+.5)/count);if(clear(...q,12))fan(...q,team,sec*3.1+j*1.7+row,row%2===1&&j===Math.floor(count/2)&&count>2,sec,row,j);}
     }
   }
   cache=drawDesktopPerimeterCrowd2D.cache={key,layer,radius};
 }
 g.save();g.translate(cx,cy);g.rotate(angle);g.drawImage(cache.layer,-cache.radius,-cache.radius,cache.radius*2,cache.radius*2);g.restore();
}
function drawNeonScene(){if(neon3Layout())return drawNeon3Scene();g.clearRect(0,0,c.width,c.height);g.save();const gs=goals(),n2=neon2Layout(),verts=n2Vertices(rectangular(),customArena());const scale=n2Fit(gs,arenaStandRing(verts,desktopArenaLayout()?desktopStandDepth()+6:142),arenaRotation(),$('rotateArena').checked||$('rotateExtra').checked&&$('extra').checked);g.translate(cx,cy);g.scale(scale,scale);g.translate(-cx,-cy);
 if(desktopArenaLayout())drawDesktopPerimeterCrowd2D(verts,gs);else drawArenaPerimeterCrowd2D(verts,gs);
 for(const h of gs)paintGoalApron(h,true);
 const path=()=>{g.beginPath();if(rectangular()||customArena()){const pts=rectangular()?[[-RX,-RY],[RX,-RY],[RX,RY],[-RX,RY]]:arenaPoly();const co=Math.cos(arenaRotation()),si=Math.sin(arenaRotation());pts.forEach(([x,y],i)=>{let X=cx+x*co-y*si,Y=cy+x*si+y*co;i?g.lineTo(X,Y):g.moveTo(X,Y);});g.closePath();}else g.arc(cx,cy,R,0,Math.PI*2);};
 if(n2){n2Pitch(path,rectangular(),customArena(),arenaRotation(),gs.length===1);}else{path();g.fillStyle='#062430';g.fill();}
 if(!n2){g.save();path();g.clip();g.translate(cx,cy);g.rotate(arenaRotation());paintGrass(grassBounds(verts));if(football){
   const spanX=rectangular()?RX:(R*1.04),spanY=rectangular()?RY:(R*1.04),pitchW=spanX*2,pitchH=spanY*2;
   const lineStyle=fieldMarkTeam()?neonFieldGradient(g,-spanX,0,spanX,0,'ff'):fieldWhite();
   g.lineWidth=fieldMarkWidth();g.strokeStyle=lineStyle;g.shadowBlur=0;
   g.beginPath();g.moveTo(0,-spanY);g.lineTo(0,spanY);g.stroke();
   circle(0,0,rectangular()?54:65);g.stroke();
   g.beginPath();circle(0,0,3.2);g.fillStyle=n2?'#f6fff9':'#efffff';g.fill();
   if(rectangular())for(const sign of [-1,1]){const x=sign*RX;const depth=Math.min(110,RY-5);g.strokeRect(Math.min(x,x-sign*84),-depth,84,2*depth);if(n2){const sx=Math.min(x,x-sign*40);g.strokeRect(sx,-38,40,76);g.beginPath();const arcX=sign>0?x-84:x+84;g.arc(arcX,0,34,sign>0?-Math.PI/2:Math.PI/2,sign>0?Math.PI/2:Math.PI*1.5);g.stroke();}}
   if(n2&&rectangular()){const cr=24;g.beginPath();g.arc(-RX+cr,-RY+cr,cr,Math.PI,Math.PI*1.5);g.stroke();g.beginPath();g.arc(RX-cr,-RY+cr,cr,Math.PI*1.5,Math.PI*2);g.stroke();g.beginPath();g.arc(-RX+cr,RY-cr,cr,Math.PI*.5,Math.PI);g.stroke();g.beginPath();g.arc(RX-cr,RY-cr,cr,0,Math.PI*.5);g.stroke();}
   g.shadowBlur=0;}g.restore();
 }

 if(logo){g.save();path();g.clip();g.globalAlpha=n2?.08:.15;imageInside(logo,cx,cy,150);g.restore();}
 refereeMarkings();drawSplitBorder(verts,gs,n2);
 for(const h of gs){paintGoalTurf(h,half,goalLine(h));neonGoal(h,goalWaves.slice().reverse().find(k=>k.index===gs.indexOf(h)));}
 if(customArena()&&$('arenaShape').value==='obstacles'){for(const [x,y] of obstacles){const a=arenaRotation();circle(cx+x*Math.cos(a)-y*Math.sin(a),cy+x*Math.sin(a)+y*Math.cos(a),12);g.fillStyle='#58708a';g.fill();g.strokeStyle='#d1c7ff';g.lineWidth=2;g.stroke();}}drawClassicObstacles();
 drawSprintIndicators();for(const p of balls){if(p.i===2)drawFootball(p);else neonDisc(p);}if(goalAnim){if(goalAnim.obj.i===2)drawFootball(goalAnim.obj);else neonDisc(goalAnim.obj);} 
 for(const h of gs){const L=goalLine(h);for(const b of [...balls,...(goalAnim?[goalAnim.obj]:[])])if(goalBarOverlap(b,h,half,L)){g.save();clipGoalObject(b);neonGoal(h,goalWaves.slice().reverse().find(k=>k.index===gs.indexOf(h)),true);g.restore();}drawOverheadBar(h,half,L);}
 if(goalAnim&&replayDrawTime!=null&&replayDrawTime>=goalAnim.start){const h=gs[goalAnim.goalIndex];if(h){g.save();g.globalCompositeOperation='lighter';neonReplaySparks({age:(replayDrawTime-goalAnim.start)/1000,who:goalAnim.scoringTeam}, {...h,L:goalLine(h)-35,w:half}, (x,y,z,alpha,col,r)=>{g.globalAlpha=alpha;g.fillStyle=col;g.shadowColor=col;g.shadowBlur=7;circle(x,y,r);g.fill();},true);g.restore();}}
 if(goalAnim&&goalBanner&&replayDrawTime==null&&(!replay||replay.start===null)){const t=Math.max(0,(performance.now()-goalAnim.start)/1000);neonFireworks(t,goalBanner.who);g.save();g.textAlign='center';g.textBaseline='middle';g.shadowColor=neonColor(goalBanner.who);g.shadowBlur=19;g.fillStyle='#f4ffff';g.font='900 72px Arial';g.fillText('GOOOOL!',cx,cy-30,440);g.fillStyle='#ffffff';g.shadowColor='#000c';g.shadowBlur=5;g.font='900 28px Arial';g.fillText(neonAbbr(goalBanner.who),cx,cy+27);g.restore();}
 g.restore();}
function neonFireworks(t,who){g.save();const col=neonColor(who);for(let i=0;i<136;i++){let batch=i%4,age=t-batch*.20;if(age<0||age>1.6)continue;let a=i*2.399963,vel=55+(i*37%170),x=cx+Math.cos(batch*1.8)*135+Math.cos(a)*vel*age,y=cy+Math.sin(batch*1.8)*125+Math.sin(a)*vel*age+30*age*age;g.globalAlpha=Math.min(1,age*9)*(1-age/1.65);g.fillStyle=i%3?col:'#e9f9ff';g.shadowColor=g.fillStyle;g.shadowBlur=7;circle(x,y,1.4+i%3*.6);g.fill();}g.restore();}

const traceBaseStep=step;step=function(dt,now){playerSpherePending=playerSphereSample(balls,dt);try{if(neonLayout()){for(const p of balls)if(!p.trailPath)neonTrace(p);}traceBaseStep(dt,now);playerSphereFlush();neonTraceScene(dt);}finally{playerSpherePending=null;}};
const traceBasePenTick=penTick;penTick=function(now,dt){const p=pen;if(p&&!['replay','result'].includes(p.state)){playerSpherePending=playerSphereSample([p.striker,p.keeper],dt);try{if(!p.striker.trailPath)neonTracePen(p);traceBasePenTick(now,dt);playerSphereFlush();if(pen===p&&p.state!=='replay')neonTracePen(p,dt);}finally{playerSpherePending=null;}}else traceBasePenTick(now,dt);};
$('skipReplay').addEventListener('click',skipCurrentReplay);$('endReplay').addEventListener('click',endAllReplays);

function initN2(){const drawer=$('n2Drawer'),body=$('n2DrawerBody');const close=()=>drawer.hidden=true;$('n2Close').onclick=close;$('n2Settings').onclick=()=>{close();$('neonSettingsBtn').click();};$('n2Play').onclick=()=>{close();if(neon2Layout())n3TogglePlay();else $('start').click();};$('n3Reset').onclick=()=>{close();$('reset').click();};function show(title){body.replaceChildren();$('n2DrawerTitle').textContent=title;drawer.hidden=false;}function action(label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{close();fn();};body.append(b);}
 $('n2Field').onclick=()=>{if(!drawer.hidden){close();return;}show('Arena');body.className='n2-actions';action('Voltar ao campo',()=>{});action('Reiniciar partida',()=>$('reset').click());action('Histórico de gols',()=>$('n2History').click());action('Táticas',()=>$('n3Tactics').click());action('Equipes',()=>$('n2Teams').click());action('Reativar áudio',()=>ArenaAudio.recover(true));action('Tela cheia',()=>$('fullBtn').click());if(!$('settingsPanel').hidden)action('Configurações',()=>$('neonSettingsBtn').click());};
 $('n3Tactics').onclick=()=>{show('Táticas');body.className='n2-actions';for(const [label,id] of [['Inteligência artificial','ai'],['Formação','teamSize'],['Goleiro reativo','reactKeeper'],['Proteção da área','keeperAreaClear'],['Cobertura defensiva','defensiveCoverage'],['Sprint livre','freeSprint']]){const el=$(id),row=document.createElement('div');row.className='n3-tactic-row';const a=document.createElement('span'),b=document.createElement('strong');a.textContent=label;b.textContent=el.type==='checkbox'?(el.checked?'Ativado':'Desativado'):(el.selectedOptions?.[0]?.textContent||el.value);row.append(a,b);body.append(row);}if(!$('settingsPanel').hidden)action('Alterar configurações',()=>$('neonSettingsBtn').click());};$('n2Stats').onclick=()=>{show('Estatísticas da partida');body.className='';updateStats();body.innerHTML=$('statsRows').innerHTML;if(neon2Layout()&&!$('settingsPanel').hidden)action('Configurações',()=>$('neonSettingsBtn').click());};$('n2History').onclick=()=>{show('Histórico de gols');body.className='';body.innerHTML=$('events').innerHTML;};$('n2Teams').onclick=()=>{show('Equipes');body.className='';for(let i=0;i<2;i++){const row=document.createElement('div');row.className='n2-team';if(imgs[i])row.append(crestClone(imgs[i]));const label=document.createElement('strong');label.textContent=names[i];label.style.color=neonColor(i);row.append(label);body.append(row);}};document.addEventListener('keydown',e=>{if(e.key==='Escape'&&neon2Layout())close();});}

// Default startup preset supplied by the user (V12.16.8).
for(const [id,v] of Object.entries({"mode":"football","classicVisual":"neon2","neonTitle":"ARENA FUTEBOL","replayAdText":"ARENA FUTEBOL","neonColor0":"#008000","neonColor0Second":"#f4ffff","neonColor0Third":"#f4ffff","neonTricolor0":false,"neonColor1":"#ff0000","neonColor1Second":"#000000","neonColor1Third":"#f4ffff","neonTricolor1":false,"neonRotateColors":true,"neonPlayerModel":"sphere","neonCrestMode":"rolling","neonSphereQuality":"auto","neonSphereResidual":true,"neonSphereShadow":true,"neonSphereRoll":"100","neonDiscStyle":"core","neonTrailEnabled":false,"neonTrailLength":"1","sideGoalModel":"cable","arenaShape":"rect","fieldProportion":"auto","goalWidth":"150","playerSize":"36","ballSize":"20","classicTeamSize":"1","classicGoals":"2","classicObstacles":"0","rotateArena":false,"rotateExtra":false,"rotationSpeed":"6","teamSize":"3","matchKeepers":true,"matchKeeperSpeed":"300","matchKeeperSize":"38","grassPattern":"random","grassPalette":"random","grassContrast":"medium","grassTexture":"real","grassWeighted":true,"fieldMarkColor":"white","fieldMarkWidth":"2","fieldSideNeon":false,"totoFormation":"11","totoBall":"36","totoPlayer":"26","totoBoost":"1.8","totoCount":"3","totoSpeed":"1","totoVariation":"35","ownEnabled":true,"strictOwn":false,"extra":false,"extraDuration":"30","penEnabled":false,"penWidth":"240","penBall":"20","keeperSpeed":"216","team0":"TM1","team1":"TM2","profile":"custom","friction":"15","mass":"25","curve":"60","elastic":"90","kickPower":"115","netElastic":"20","netFlex":"2.5","air":true,"airChance":"45","keeperBoost":"3","ai":"1","avoidOwn":true,"defensiveCoverage":false,"reactKeeper":true,"keeperAreaClear":true,"attributes":true,"fatigue":false,"freeSprint":true,"directional":false,"cooldown":false,"coordinated":true,"environment":"original","replayEnabled":true,"replayProfile":"custom","replayOrder":"normal,suspended,frontgoal,crane,shooter,keeper,opposite,ball","normalReplay":true,"suspendedReplay":false,"frontGoalReplay":true,"craneReplay":true,"shooterReplay":true,"keeperGoalReplay":false,"oppositeKeeperReplay":false,"ballReplay":false,"craneStyle":"netcam","suspendedHeight":"3","camera":true,"footballSprint":false,"sound":true,"volume":"45","voice":true,"audioVoice":"100","audioCrowd":"25","audioBounce":"65","audioWhistle":"35","audioFx":"65","audioDuckAmount":"50","audioDuck":true,"audioDynamicCrowd":true,"audioImpactDynamic":true,"foulsEnabled":true,"matchFoulsPenalty":true,"foulStrictness":"3","foulCamera":false,"asMode":"off","asSound":true,"asAudioVoice":false,"asAudioCrowd":false,"asAudioBounce":false,"asAudioWhistle":false,"asAudioFx":true,"asAdaptive":true,"asView":"interface","asPreset":"custom","asRatio":"original","asResolution":"720","asFPS":"30","asQuality":"balanced","asBitrate":"8","asCodec":"mp4"})){const el=$(id);if(el)el[typeof v==='boolean'?'checked':'value']=v;}
for(let i=0;i<2;i++)$('team'+i).oninput({target:$('team'+i)});initNeon();initV5();initN2();initImageReset();initGrass();initN3Visual();settings();syncMobileLayout();
// V12.7: coalesce iOS orientation/toolbar resize events, avoid resize feedback.
let orientationTimer=0,lastStableHeight=0;
function settleArenaLayout(){const vv=window.visualViewport;const height=Math.round(vv&&Math.abs(vv.scale-1)<.02?Math.min(window.innerHeight,vv.height):window.innerHeight);if(height>0&&height!==lastStableHeight){lastStableHeight=height;document.documentElement.style.setProperty('--n2-stable-height',height+'px');}syncMobileLayout();if(!running&&!finalCoast&&!penStartAt&&stage==='normal'&&!$('start').disabled){const d=pitchDimensions();if(d.x!==RX||d.y!==RY||d.wide!==widePitch)reset();}syncArenaCrop();}
function queueArenaLayout(){clearTimeout(orientationTimer);orientationTimer=setTimeout(settleArenaLayout,180);}
for(const mq of [mobileLayout,landscapeLayout]){if(mq.addEventListener)mq.addEventListener('change',queueArenaLayout);else mq.addListener(queueArenaLayout);}
window.addEventListener('resize',queueArenaLayout,{passive:true});window.addEventListener('orientationchange',queueArenaLayout,{passive:true});window.visualViewport?.addEventListener('resize',queueArenaLayout,{passive:true});settleArenaLayout();
const desktopFullscreen=$('fullBtn').onclick;
$('fullBtn').onclick=()=>{if(!mobileLayout.matches){desktopFullscreen();return;}const active=document.body.classList.toggle('arena-focus');$('fullBtn').setAttribute('aria-pressed',String(active));$('fullBtn').title=active?'Sair do modo arena':'Modo arena';window.scrollTo(0,0);};

$('start').addEventListener('click',()=>{if(matchMedia('(max-width:760px), (max-width:900px) and (orientation:portrait), (max-width:1200px) and (max-height:540px) and (orientation:landscape)').matches){window.scrollTo(0,0);document.querySelector('.match-panel').scrollTop=0;}});

(function initBackToMatch(){
 const btn=$('backToMatch'),panel=$('settingsPanel');
 function update(){const rect=panel.getBoundingClientRect(),y=window.scrollY||document.documentElement.scrollTop;const show=!!(panel.open&&!panel.hidden&&panel.getClientRects().length&&y>120&&rect.top<window.innerHeight*.5&&rect.bottom>0);btn.hidden=!show;document.body.classList.toggle("studio-scrolled",show);}
 window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update,{passive:true});panel.addEventListener('toggle',update);
 new MutationObserver(update).observe(panel,{attributes:true,attributeFilter:['hidden','open','style','class']});
 new MutationObserver(update).observe(document.body,{attributes:true,attributeFilter:['class']});
 btn.addEventListener('click',()=>{window.scrollTo({top:0,left:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});});update();
})();
// ARENA STUDIO V12.4 — real self-tab capture, cropped to the original live interface; explicit canvas compatibility modes.
const ARENA_AUDIO_ASSETS={
  "bomb": "audios/narracao/a-bomba.mp3",
  "end": "audios/narracao/acabou.mp3",
  "own": "audios/narracao/autogol.mp3",
  "header": "audios/narracao/cabecada.mp3",
  "start": "audios/narracao/comecou.mp3",
  "goal1": "audios/narracao/gol-gol.mp3",
  "goal2": "audios/narracao/gol-longo.mp3",
  "goalEmotion": "audios/narracao/gooool.mp3",
  "yes": "audios/narracao/yes.mp3",
  "play": "audios/narracao/grande-jogada.mp3",
  "half": "audios/narracao/meio-tempo.mp3",
  "now": "audios/narracao/nao.mp3",
  "danger": "audios/narracao/perigo.mp3",
  "replay": "audios/narracao/repeticao.mp3",
  "whistle": "audios/efeitos/apito.wav",
  "bounce": "audios/efeitos/quique.mp3",
  "crowd": "audios/efeitos/torcida.mp3",
  "save": "audios/narracao/defesa.mp3",
  "intercept": "audios/narracao/interceptou.mp3",
  "longPass": "audios/narracao/passe-longo.mp3",
  "clearance": "audios/narracao/despejou.mp3",
  "extraIntro": "audios/narracao/tempo-extra.mp3",
  "penIntro": "audios/narracao/oe-penalti.mp3",
  "pretty": "audios/narracao/jogo-bonito.mp3",
  "strongBomb": "audios/narracao/forte-bomba.mp3",
  "penSave": "audios/narracao/oe-goleiro.mp3",
  "penOut": "audios/narracao/uh-quase.mp3",
  "penPost": "audios/narracao/perigo.mp3",
  "foul": "audios/narracao/falta.mp3",
  "nearFoul": "audios/narracao/uma-falta-eh.mp3"
};
// V12.12: optional narration extensions; missing sounds do not block a match.
const EXTRA_AUDIO_KEYS=['save','intercept','longPass','clearance','extraIntro','penIntro','pretty','strongBomb','penSave','penOut','penPost','yes','goalEmotion','foul','nearFoul'];
// Only narration state, never physics: a predicted pass target belongs to one ball.
function narrationReceiver(b,team,exclude){
 const v=Math.hypot(b.vx,b.vy);if(v<80||v>=1000)return null;
 const ux=b.vx/v,uy=b.vy/v;let best=null,rank=Infinity;
 for(const p of balls){if(p.i!==team||p.uid===exclude||p.keeper)continue;
   const dx=p.x-b.x,dy=p.y-b.y,d=dx*ux+dy*uy,side=Math.abs(dx*uy-dy*ux);
   if(d<Math.max(12,b.rad)||d>Math.min(420,v*1.5)||side>p.rad+b.rad+12)continue;
   if(d+side*2<rank){rank=d+side*2;best=p;}
 }return best;
}
function narrationBeforeContact(p,b){
 clearanceNarrations.delete(b);
 const pass=narrationPasses.get(b);narrationPasses.delete(b);
 if(!pass||p.keeper||pass.team===p.i||stats.clock-pass.at>1.6)return;
 const target=balls.find(q=>q.uid===pass.uid&&q.i===pass.team);if(!target)return;
 const v=Math.hypot(b.vx,b.vy);if(v<65)return;
 const ux=b.vx/v,uy=b.vy/v,dx=target.x-b.x,dy=target.y-b.y;
 if(dx*ux+dy*uy>Math.max(12,b.rad)&&Math.abs(dx*uy-dy*ux)<=target.rad+b.rad+18)ArenaAudio.intercept();
}
function narrationNearEdge(b){
 const p=arenaPoint(b.x-cx,b.y-cy);if(rectangular())return Math.abs(p.x)>RX*.66&&Math.abs(p.y)>RY*.66;
 return Math.hypot(p.x,p.y)>R*.72;
}
// Mark only an actual strong forward kick in the defender's own area.
function markClearanceNarration(p,b){if(p.keeper||!football||!running||!['normal','extra'].includes(stage))return false;const h=goals().find(h=>h.owner===p.i);if(!h||!refereeInside(b,h))return false;const v=Math.hypot(b.vx,b.vy),forward=-(b.vx*Math.cos(h.angle)+b.vy*Math.sin(h.angle));if(v<speed*.85||forward<speed*.65||forward<v*.65)return false;clearanceNarrations.set(b,{team:p.i,until:stats.clock+1.1});return true;}
function checkClearanceNarration(b){const a=clearanceNarrations.get(b);if(!a)return;const h=goals().find(h=>h.owner===a.team);if(!h||stats.clock>a.until||!running||!['normal','extra'].includes(stage)){clearanceNarrations.delete(b);return;}const area=refereeArea(h),q=local(b,h),forward=-(b.vx*Math.cos(h.angle)+b.vy*Math.sin(h.angle));if(Math.abs(q.u)>area.width||q.v>area.L+1||forward<=0){clearanceNarrations.delete(b);return;}if(q.v<area.front){clearanceNarrations.delete(b);ArenaAudio.clearance();}}
function narrationAfterContact(p,b,oldVz){
 const v=Math.hypot(b.vx,b.vy),target=narrationReceiver(b,p.i,p.uid);
 if(target)narrationPasses.set(b,{uid:target.uid,team:p.i,at:stats.clock});
 const rising=(b.vz||0)>80&&(b.vz||0)>oldVz+25;
 const inward=(b.x-cx)*b.vx+(b.y-cy)*b.vy<0;
 if(markClearanceNarration(p,b))return;
 if(v>=1000)ArenaAudio.strongShot(v);
 else if(!p.keeper&&rising&&(v<=500||(narrationNearEdge(b)&&inward)))ArenaAudio.longPass();
}

// V12.4 — all match audio through one Web Audio graph. No speech synthesis or duplicate crowd.
const ArenaAudio=(()=>{
 const keys=['voice','crowd','bounce','whistle','fx'], ids={voice:'audioVoice',crowd:'audioCrowd',bounce:'audioBounce',whistle:'audioWhistle',fx:'audioFx'}, recIds={voice:'asAudioVoice',crowd:'asAudioCrowd',bounce:'asAudioBounce',whistle:'asAudioWhistle',fx:'asAudioFx'};
 let ctx=null,channels={},master=null,ready=null,buffers={},session=0,live=false,postMatch=null,bed=null,voice=null,whistle=null,boundaryWork=Promise.resolve(),locked=false,queue=[],lastVoice={},impactAt=-Infinity,fxAt={},impactNodes=new Set(),nodes=new Set(),chain={team:null,uid:null,count:0},danger=null,boostUntil=0,lastUpdate=0,recording=null,waiting=false,voiceEpoch=0,activePriority=0,log=[],lastBomb=-Infinity,lastPlay=-Infinity,prettyNext=false,emotionCounts=[0,0,0,0],nearFoulAt=-Infinity,nearFoulCount=0;
 const value=id=>Number($(id).value)/100, enabled=k=>k==='voice'?!!opt.voice:!!opt.sound;
 const status=t=>{$('audioStatus').textContent=t;};
 // V12.17.5: recover incomplete downloads and browser audio interruptions.
 const failures=new Map(),pendingLoads=new Map(),priority=['whistle','start','crowd','bounce','goal1','goal2','end','half','replay','now','own'];
 let resumePending=null,resumeAt=-Infinity,retryAt=-Infinity;
 const soundOn=()=>!!(opt.sound||opt.voice);
 // The crowd outlives gameplay, but only while the result is on display.
 const crowdActive=()=>live||postMatch!==null;
 function bounded(p,ms,label){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label)),ms);})]).finally(()=>clearTimeout(timer));}
 function updateAudioStatus(){
  const baseKeys=Object.keys(ARENA_AUDIO_ASSETS).filter(k=>!EXTRA_AUDIO_KEYS.includes(k)),base=baseKeys.filter(k=>buffers[k]).length,extra=EXTRA_AUDIO_KEYS.filter(k=>buffers[k]).length,missing=baseKeys.filter(k=>!buffers[k]);
  status(base+' de '+baseKeys.length+' sons base + '+extra+' de '+EXTRA_AUDIO_KEYS.length+' narrações adicionais. '+(ready?'Carregando… ':missing.length?'Pendentes: '+missing.join(', ')+'. ':'')+(ctx&&ctx.state!=='running'?'Áudio suspenso pelo navegador: toque em Reativar áudio.':''));
 }
 function resumeAudio(force=false){
  if(!ctx||ctx.state==='running'||ctx.state==='closed')return Promise.resolve();
  const now=performance.now();if(!force&&resumePending)return resumePending;if(!force&&now-resumeAt<1500)return Promise.resolve();
  resumeAt=now;const context=ctx;
  let attempt;try{attempt=bounded(Promise.resolve(context.resume()),2200,'Áudio aguardando interação');}catch(err){attempt=Promise.reject(err);}
  const job=attempt.catch(()=>{}).finally(()=>{if(resumePending===job)resumePending=null;updateAudioStatus();if(context===ctx&&ctx.state==='running'&&crowdActive()){startBed(session);mix();}});resumePending=job;return job;
 }
 function loadOne(k,force=false){
  if(buffers[k])return Promise.resolve(buffers[k]);
  if(pendingLoads.has(k))return pendingLoads.get(k);
  const prior=failures.get(k),now=performance.now();if(!force&&prior&&now<prior.next)return Promise.resolve(null);
  const context=ctx,path=ARENA_AUDIO_ASSETS[k];if(!context||!path)return Promise.resolve(null);
  const job=(async()=>{let controller;
   try{
    controller=typeof AbortController==='function'?new AbortController():null;
    const bytes=await bounded((async()=>{const response=await fetch(path,{cache:prior?'reload':'default',...(controller?{signal:controller.signal}:{})});if(!response.ok)throw Error('HTTP '+response.status);return response.arrayBuffer();})(),8000,'Tempo limite de download');
    let b=await bounded(context.decodeAudioData(bytes),6000,'Tempo limite de decodificação');if(k==='crowd')b=seamless(b);
    buffers[k]=b;failures.delete(k);if(k==='crowd'&&crowdActive())startBed(session);return b;
   }catch(err){controller?.abort();const count=(prior?.count||0)+1;failures.set(k,{count,next:performance.now()+Math.min(60000,3000*2**Math.min(4,count-1))});console.warn('Arena Audio: '+path,err);return null;}
  })().finally(()=>pendingLoads.delete(k));pendingLoads.set(k,job);return job;
 }
 function loadMissing(force=false){
  if(ready)return ready;
  const all=[...new Set([...priority,...Object.keys(ARENA_AUDIO_ASSETS)])],now=performance.now(),todo=all.filter(k=>!buffers[k]&&(force||!failures.has(k)||now>=failures.get(k).next));if(!todo.length)return Promise.resolve();
  let cursor=0;const worker=async()=>{while(cursor<todo.length){const k=todo[cursor++];await loadOne(k,force);}};
  const job=Promise.all(Array.from({length:Math.min(4,todo.length)},worker)).finally(()=>{if(ready===job)ready=null;updateAudioStatus();if(crowdActive())startBed(session);});ready=job;updateAudioStatus();return job;
 }
 function init(force=false,gesture=false){
  if(!soundOn())return Promise.resolve();
  if(!ctx||ctx.state==='closed'){try{
   if(ctx?.state==='closed'){stopVoice();for(const n of [...nodes])n.stop();stopBed();resumePending=null;}
   const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Web Audio indisponível');
   ctx=audio&&audio.state!=='closed'?audio:new AC();audio=ctx;master=ctx.createGain();master.connect(ctx.destination);channels={};
   for(const k of keys){const n=ctx.createGain();n.connect(master);channels[k]=n;}
   ctx.addEventListener?.('statechange',()=>{updateAudioStatus();if(ctx.state==='running'&&crowdActive()){startBed(session);mix();}});
  }catch(e){status(e.message);return Promise.resolve();}}
  resumeAudio(force||gesture);mix(true);return loadMissing(force);
 }
 function recover(force=false,gesture=false){if(!soundOn()){status('Som e narração desativados nas configurações.');return Promise.resolve();}return init(force,gesture);}
 function ensureSound(k,ms=1400){if(buffers[k])return Promise.resolve();if(!ctx||ctx.state==='closed'||!soundOn())return Promise.resolve();return bounded(loadOne(k),ms,'Áudio ainda carregando').catch(()=>{});}
 function seamless(b){const n=b.length,f=Math.min(Math.round(b.sampleRate*.7),Math.floor(n/4));if(f<2)return b;const out=ctx.createBuffer(b.numberOfChannels,n-f,b.sampleRate);for(let ch=0;ch<b.numberOfChannels;ch++){const a=b.getChannelData(ch),d=out.getChannelData(ch);d.set(a.subarray(f,n-f));for(let i=0;i<f;i++){const t=i/(f-1);d[n-2*f+i]=a[n-f+i]*Math.cos(t*Math.PI/2)+a[i]*Math.sin(t*Math.PI/2);}}return out;}
 function mix(force=false){if(!ctx||!master)return;const t=ctx.currentTime,now=performance.now();master.gain.setTargetAtTime(value('volume'),t,.06);for(const k of keys){let v=enabled(k)?value(ids[k]):0;if(k==='crowd'){let level=live?1:0;if(live&&(!running&&!goalAnim&&!finalCoast)&&!waiting)level=.64;if(live&&finalCoast)level=finalCoast.kind==='final'?.55:.68;if(postMatch!==null)level=postMatch==='win'?($('audioDynamicCrowd').checked?1.65:1):.64;else if(live&&$('audioDynamicCrowd').checked&&now<boostUntil)level=Math.min(1.65,level*1.6);if(voice&&$('audioDuck').checked)level*=1-value('audioDuckAmount');v*=level;}channels[k].gain.setTargetAtTime(v,t,k==='crowd'?.22:.05);if(recording){recording.gains[k].gain.setTargetAtTime(recording.allow[k]?value('volume'):0,t,.04);}}}
 function mark(type,key){const t=performance.now();log.push({type,key,t});if(log.length>300)log.shift();if(recording&&recording.events.length<25000){const channel=key==='crowd'?'crowd':key==='bounce'?'bounce':key==='whistle'?'whistle':'voice';recording.events.push({type,key,channel,t:Math.max(0,t-recording.start),included:recording.allow[channel]});}}
 // V12.14.7: preserve the original speed of every narration, including the long goal call.
 const goalPlaybackRate=key=>1;
 const soundDuration=key=>(buffers[key]?.duration||0)/goalPlaybackRate(key);
 function play(key,k,vol=1,offset=0,duration=null){if(!ctx||ctx.state!=='running'||!enabled(k)||!buffers[key])return null;const b=buffers[key],s=ctx.createBufferSource(),gain=ctx.createGain();s.buffer=b;const rate=goalPlaybackRate(key);s.playbackRate.value=rate;gain.gain.value=vol;s.connect(gain);gain.connect(channels[k]);const at=ctx.currentTime;let resolve;const done=new Promise(r=>resolve=r);const item={s,gain,done,key,stop(){try{s.stop();}catch(e){}finish();}};let ended=false,timer;function finish(){if(ended)return;ended=true;clearTimeout(timer);nodes.delete(item);impactNodes.delete(item);try{s.disconnect();gain.disconnect();}catch(e){}mark('end',key);resolve();}s.onended=finish;nodes.add(item);mark('start',key);try{if(duration!=null)s.start(at,offset,Math.min(duration,b.duration-offset));else s.start(at,offset);timer=setTimeout(()=>{if(!ended)item.stop();},(Math.min(duration??b.duration,b.duration-offset)/rate+1.5)*1000);}catch(e){finish();}return item;}
 function stopVoice(){voiceEpoch++;if(voice){const v=voice;voice=null;v.stop();mix();}}
 async function phrase(list,token=session,epoch=voiceEpoch){for(const k of list){if(token!==session||epoch!==voiceEpoch||!opt.voice)break;if(!buffers[k]&&(waiting||activePriority>=3))await ensureSound(k);if(token!==session||epoch!==voiceEpoch)break;const v=play(k,'voice');if(!v)continue;voice=v;mix();await v.done;if(voice===v)voice=null;mix();}}
 function drain(){if(locked||voice||!live||!queue.length)return;const q=queue.shift(),token=session,epoch=voiceEpoch;locked=true;activePriority=q.priority;phrase(q.list,token,epoch).finally(()=>{if(token!==session||epoch!==voiceEpoch)return;locked=false;activePriority=0;drain();});}
 function narrate(list,priority=1,cooldown=3500){if(!live||!opt.voice)return;const k=list[0],now=performance.now();if(now-(lastVoice[k]??-Infinity)<cooldown)return;if(priority<3&&(locked||voice||queue.length)){if(waiting||priority<=activePriority)return;queue=[];stopVoice();locked=false;}lastVoice[k]=now;if(priority>=3){queue=[];if(!waiting){stopVoice();locked=false;}}queue.push({list,priority});drain();return true;}
 function boundary(kind,onWhistle=()=>{},onDone=()=>{},intro=null){const token=session;waiting=true;queue=[];stopVoice();locked=true;activePriority=5;danger=null;chain={team:null,uid:null,count:0};const task=async()=>{init();await Promise.race([Promise.all([ensureSound('whistle',2200),ensureSound(intro||({start:'start',half:'half',end:'end',foulMarked:'foul'}[kind]||'whistle'),2200),resumeAudio()]),new Promise(r=>setTimeout(r,2400))]);if(token!==session)return;if(intro)await phrase([intro],token);if(token!==session)return;if(kind==='foulMarked'){if(opt.voice&&buffers.foul)await phrase(['foul'],token);}
 else if(kind!=='foulResume'){const w=play('whistle','whistle');whistle=w;if(w)await w.done;if(token!==session)return;if(whistle===w)whistle=null;}
 if(token!==session)return;onWhistle();if(kind==='start')await phrase(['start'],token);else if(kind==='half')await phrase(['half'],token);else if(kind==='end')await phrase(['end'],token);if(token!==session)return;if(kind==='end'){live=false;mix();if(!crowdActive())stopBed(.9);}waiting=false;locked=false;activePriority=0;onDone();drain();};boundaryWork=task().catch(e=>{if(token!==session)return;status('Áudio: '+e.message);waiting=false;locked=false;activePriority=0;onDone();});return boundaryWork;}
 function afterBoundary(fn){const token=session;boundaryWork.then(()=>{if(token===session)fn(performance.now());});}
 function startBed(token){if(token!==session||!crowdActive()||!enabled('crowd')||bed||!buffers.crowd||!ctx||ctx.state!=='running')return;const s=ctx.createBufferSource(),gain=ctx.createGain();s.buffer=buffers.crowd;s.loop=true;gain.gain.setValueAtTime(0,ctx.currentTime);gain.gain.linearRampToValueAtTime(1,ctx.currentTime+.6);s.connect(gain);gain.connect(channels.crowd);try{s.start();bed={s,gain};s.onended=()=>{if(bed?.s===s){bed=null;try{s.disconnect();gain.disconnect();}catch(e){}}};mark('start','crowd');}catch(e){try{s.disconnect();gain.disconnect();}catch(e){}}}
 function stopBed(fade=0){if(!bed)return;const b=bed;bed=null;const t=ctx.currentTime;try{b.gain.gain.cancelScheduledValues(t);b.gain.gain.setTargetAtTime(0,t,Math.max(.015,fade/4));b.s.onended=()=>{b.s.disconnect();b.gain.disconnect();mark('end','crowd');};b.s.stop(t+Math.max(.01,fade));}catch(e){try{b.s.disconnect();b.gain.disconnect();}catch(e){}}}
 function reset(){session++;live=false;postMatch=null;waiting=false;locked=false;activePriority=0;queue=[];danger=null;chain={team:null,uid:null,count:0};lastVoice={};nearFoulAt=-Infinity;nearFoulCount=0;lastBomb=lastPlay=-Infinity;prettyNext=false;emotionCounts=[0,0,0,0];impactAt=-Infinity;fxAt={};boostUntil=0;boundaryWork=Promise.resolve();stopVoice();if(whistle){whistle.stop();whistle=null;}for(const n of [...nodes])n.stop();stopBed();mix();}
 function finishMatch(winner){postMatch=winner===0||winner===1?'win':'draw';live=false;return boundary('end');}
 function stopResultCrowd(){if(postMatch===null)return;postMatch=null;mix();if(!live)stopBed(.25);}
 function start(){postMatch=null;live=true;const token=session;init().then(()=>{startBed(token);mix();});startBed(token);}
 function effect(k,power=350){if(!live||finalCoast)return;const now=performance.now();if(k==='wall'||k==='post')chain={team:null,uid:null,count:0};if(k==='post'){danger={at:now+1450};boostUntil=now+2400;}if(opt.sound&&['kick','wall','bounce','post'].includes(k)&&power>=20&&now-impactAt>=95&&impactNodes.size<3){impactAt=now;const v=$('audioImpactDynamic').checked?clip(Math.sqrt(power/550),.16,1.2):.75;const item=play('bounce','bounce',v,.415,.12);if(item)impactNodes.add(item);}if(!ctx||ctx.state!=='running'||!opt.sound||!['goal','post','net'].includes(k)||now-(fxAt[k]??-Infinity)<110)return;fxAt[k]=now;const t=ctx.currentTime,dur=k==='goal'?.48:k==='post'?.14:.13,n=ctx.createOscillator(),gain=ctx.createGain();n.type=k==='post'?'triangle':'sine';n.frequency.setValueAtTime(k==='post'?780:k==='goal'?180:110,t);n.frequency.exponentialRampToValueAtTime(k==='post'?420:k==='goal'?360:45,t+dur);gain.gain.setValueAtTime(.09*clip(power/350,.25,1.4),t);gain.gain.exponentialRampToValueAtTime(.0001,t+dur);n.connect(gain);gain.connect(channels.fx);n.onended=()=>{n.disconnect();gain.disconnect();};n.start(t);n.stop(t+dur);}
 function save(){if(buffers.save&&live){danger=null;boostUntil=performance.now()+2000;narrate(['save'],2.5,4500);}}
 function strongShotKey(power){return power>=1500?'bomb':power>=1000?'strongBomb':null;}
 function strongShot(power){const key=strongShotKey(power),now=performance.now();if(live&&key){boostUntil=now+2600;if(buffers[key]&&now-lastBomb>=5500&&narrate([key],1,0))lastBomb=now;}}
 function intercept(){if(buffers.intercept)narrate(['intercept'],2,4500);}
 function clearance(){if(buffers.clearance&&live){danger=null;narrate(['clearance'],2.5,4500);}}
 function longPass(){if(buffers.longPass)narrate(['longPass'],1,4500);}
 // Only live match goals qualify. Separate quotas for each normal/extra-time half.
 function emotionPeriod(who){
   if((stage!=='normal'&&stage!=='extra')||(who!==0&&who!==1))return -1;
   const extra=stage==='extra',second=extra?extraHalf:halfDone,index=(extra?2:0)+(second?1:0);
   const start=(extra?90:0)+(second?(extra?15:45):0),length=extra?15:45;
   const parts=$('clock').textContent.split(':').map(Number);
   if(parts.length!==2||!parts.every(Number.isFinite))return -1;
   const minute=parts[0]+parts[1]/60,progress=(minute-start)/length;
   if(progress<0||progress>1.001||emotionCounts[index]>=2)return -1;
   const diff=scores[who]-scores[1-who]; // scores already include this goal.
   // Equalizers and goals breaking a tie after mid-half; any close goal in the final stretch.
   const decisive=(diff===0||diff===1)&&progress>=.5;
   const lateClose=Math.abs(diff)<=1&&minute>=start+length-(extra?5:10);
   return decisive||lateClose?index:-1;
 }
 function goal(own,scoredBall=null,who=null){
   danger=null;chain={team:null,uid:null,count:0};boostUntil=performance.now()+7000;effect('goal');
   if(own){narrate(['now','own'],4,0);return;}
   const index=buffers.goalEmotion&&ctx?.state==='running'?emotionPeriod(who):-1;
   // V12.14.9: the emotional recording already contains the full goal call.
   const seq=index>=0?['goalEmotion']:['goal1','goal2'];
   if(upperGoalAudio(scoredBall)&&buffers.yes)seq.unshift('yes');
   if(narrate(seq,4,0)&&index>=0)emotionCounts[index]++;
 }
 function touch(p,b){if(!live||!b)return;if(chain.team!==p.i)chain={team:p.i,uid:p.uid,count:1};else if(chain.uid!==p.uid){chain.uid=p.uid;chain.count++;if(chain.count===3){const now=performance.now();if(now-lastPlay>=7000){const key=prettyNext&&buffers.pretty?'pretty':'play';if(buffers[key]&&narrate([key],1,0)){lastPlay=now;prettyNext=!prettyNext;}}boostUntil=now+2300;}}}
 function header(p,b,v){if(live&&!p.keeper&&(b.z||0)>Math.max(9,p.rad*.38)&&(b.vz||0)<-8&&v>25)narrate(['header'],2,5500);}
 // Await the actual goal sequence, including Yes and either final call.
 function afterGoalNarration(fn){const token=session;const pending=()=>opt.voice&&ctx?.state==='running'&&(activePriority===4||queue.some(q=>q.priority===4));if(!pending()){fn();return;}const deadline=performance.now()+Math.max(6500,(['yes','goal1','now','own'].reduce((sum,key)=>sum+soundDuration(key),0)+Math.max(soundDuration('goal2'),soundDuration('goalEmotion'))+3)*1000);const go=async()=>{while(token===session&&pending()&&performance.now()<deadline)await new Promise(r=>setTimeout(r,40));if(token===session)fn();};go();}
 function replayIntro(fn){const token=session;afterGoalNarration(()=>{if(token!==session)return;if(!opt.voice||!ctx||ctx.state!=='running'||!buffers.replay){fn();return;}const go=async()=>{queue=[];stopVoice();locked=true;activePriority=3;await phrase(['replay'],token);if(token!==session)return;locked=false;activePriority=0;fn();drain();};go();});}
 function tick(now){if(now-lastUpdate<100)return;lastUpdate=now;if((live||postMatch!==null&&opt.sound)&&soundOn()&&now-retryAt>=3000){retryAt=now;init();}if(crowdActive()&&ctx&&ctx.state==='running'&&!bed&&enabled('crowd'))startBed(session);if(danger&&now>=danger.at){if(stage==='pen'&&pen?.state==='flight')danger.at=now+180;else{danger=null;if(!goalAnim&&!(pen&&['net','replay'].includes(pen.state)))narrate(['danger'],2,4000);}}mix();}
 function record(){if(!ctx)return null;const dest=ctx.createMediaStreamDestination(),gains={},allow={};for(const k of keys){allow[k]=$(recIds[k]).checked;const n=ctx.createGain();n.gain.value=allow[k]?value('volume'):0;channels[k].connect(n);n.connect(dest);gains[k]=n;}recording={dest,gains,allow,start:performance.now(),events:[]};return dest;}
 function detach(dest){if(recording?.dest!==dest)return;for(const k of keys){try{channels[k].disconnect(recording.gains[k]);recording.gains[k].disconnect();}catch(e){}}const events=recording.events;recording=null;return events;}
 function nearFoul(now){if(!live||!opt.voice||!buffers.nearFoul||waiting||locked||voice||queue.length||nearFoulCount>=2||now-nearFoulAt<18000)return false;if(narrate(['nearFoul'],1,18000)){nearFoulAt=now;nearFoulCount++;return true;}return false;}
 function penSave(){danger=null;if(buffers.penSave&&live)narrate(['penSave'],2,3500);else save();}
 function penOut(){danger=null;if(buffers.penOut&&live)narrate(['penOut'],2,3500);}
 function penPost(){danger=null;if(buffers.penPost&&live)narrate(['penPost'],2,3500);}
 return {init,recover,reset,finishMatch,stopResultCrowd,start,effect,strongShot,strongShotKey,intercept,longPass,clearance,goal,touch,header,save,penSave,penOut,penPost,nearFoul,boundary,afterBoundary,afterGoalNarration,replayIntro,tick,mix,record,detach,get waiting(){return waiting},get whistleDuration(){return buffers.whistle?.duration??1.34},get log(){return log.slice()},get count(){return Object.keys(buffers).length},get bed(){return !!bed},get context(){return ctx}};
})();

// A real user gesture can unlock audio even after a tab switch or mobile interruption.
function arenaAudioGesture(){if(opt.sound||opt.voice)ArenaAudio.recover(false,true);}
document.addEventListener('pointerdown',arenaAudioGesture,{capture:true,passive:true});
document.addEventListener('click',arenaAudioGesture,true);
document.addEventListener('keydown',e=>{if(!e.repeat)arenaAudioGesture();},true);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)ArenaAudio.recover();});
window.addEventListener('pageshow',()=>ArenaAudio.recover());
window.addEventListener('online',()=>ArenaAudio.recover(true));
$('audioRetry').onclick=()=>ArenaAudio.recover(true);
const audioResetBase=reset;reset=function(){restartWhistle=null;ArenaAudio.reset();return audioResetBase();};$('reset').onclick=reset;
function syncAudioControls(){for(const id of ['audioVoice','audioCrowd','audioBounce','audioWhistle','audioFx','audioDuckAmount'])$(id+'Out').textContent=$(id).value+'%';ArenaAudio.mix();}
for(const id of ['audioVoice','audioCrowd','audioBounce','audioWhistle','audioFx','audioDuckAmount','audioDuck','audioDynamicCrowd','audioImpactDynamic'])$(id).oninput=syncAudioControls;
const audioSettingsBase=settings;settings=function(){audioSettingsBase();syncAudioControls();};

const Studio=(()=>{
 const $s=id=>$('as'+id),val=id=>$s(id).value,on=id=>$s(id).checked, panel=$s('Panel'), rec=$s('Rec'), video=$s('Preview');
 const canvas=document.createElement('canvas'),out=canvas.getContext('2d',{alpha:false});
 let active=null,pending=null,store=[],db=null,previewURL=null,serial=0,preparing=false,prepareToken=0;
 const selfHandle="arena-studio-"+(globalThis.crypto?.randomUUID?.()||String(Math.random()));
 try{navigator.mediaDevices?.setCaptureHandleConfig?.({handle:selfHandle,exposeOrigin:false,permittedOrigins:["*"]});}catch(e){}
 const target=()=>document.querySelector(neonLayout()?".layout > .arena":".layout");
 function region(){const b=target().getBoundingClientRect(),x=Math.max(0,b.left),y=Math.max(0,b.top),w=Math.max(1,Math.min(innerWidth,b.right)-x),h=Math.max(1,Math.min(innerHeight,b.bottom)-y);return {x,y,w,h};}
 const tabCapable=()=>!!navigator.mediaDevices?.getDisplayMedia;
 const fmt=b=>b>=1048576?(b/1048576).toFixed(1)+' MB':Math.round(b/1024)+' KB';
 const time=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
 const msg=t=>$s('Status').textContent=t;
 const busy=()=>running||!!finalCoast||!!sideChange||!!periodBanner||!!penStartAt||ArenaAudio.waiting;
 const mobile=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 function codecs(){if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream)return [];return ['video/mp4;codecs=avc1.42001f,mp4a.40.2','video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm;codecs=vp9,opus','video/webm'].filter(m=>{try{return MediaRecorder.isTypeSupported(m)}catch(e){return false}});}
 function settingsFor(){const ratio=val('Ratio'),resolution=Number(val('Resolution')),requestedFPS=Number(val('FPS')),adaptive=on('Adaptive')&&mobile(),base=adaptive?Math.min(1080,resolution):resolution,fps=adaptive?Math.min(30,requestedFPS):requestedFPS,aspect=ratio==='original'?(val('View')==='interface'?region().w/region().h:c.width/visibleArenaHeight()):({'9:16':9/16,'16:9':16/9,'1:1':1,'4:5':4/5}[ratio]||1);let w=Math.round((aspect>=1?base*aspect:base)/2)*2,h=Math.round((aspect>=1?base:base/aspect)/2)*2;const factor=Math.min(1,3840/Math.max(w,h),Math.sqrt(8294400/(w*h)));w=Math.max(2,Math.round(w*factor/2)*2);h=Math.max(2,Math.round(h*factor/2)*2);const bitrate=val('Quality')==='custom'?clip(Number(val('Bitrate'))||8,.4,80)*1e6:Math.min(80e6,Math.max(400000,Math.round(w*h*fps*({low:.045,balanced:.075,high:.11,max:.17}[val('Quality')]||.075))));const all=codecs(),prefer=val('Codec'),candidates=[...all.filter(m=>m.startsWith('video/'+prefer)),...all.filter(m=>!m.startsWith('video/'+prefer))];return {ratio,w,h,fps,bitrate,candidates,sound:on('Sound'),view:val('View'),adaptive,mode:val('Mode'),requestedFPS,resolution};}
 function capability(){const cfg=settingsFor();$s('Bitrate').disabled=val('Quality')!=='custom'||!!active;let notes=[];if(cfg.view==='interface')notes.push(tabCapable()?'Captura real: selecione esta aba. O navegador deve permitir recorte da região ou identificar a própria aba.':'Captura da interface indisponível neste navegador. Selecione um modo de compatibilidade (Canvas).');if(!cfg.candidates.length)notes.push('Gravação indisponível: navegador sem Canvas CaptureStream ou MediaRecorder compatível.');else notes.push('Codec preferencial disponível: '+cfg.candidates[0]);if(cfg.adaptive&&(cfg.requestedFPS!==cfg.fps||cfg.resolution>1080))notes.push('Limite adaptativo móvel aplicado.');if(cfg.resolution>=1440||cfg.fps===60)notes.push('Qualidade elevada pode reduzir a fluidez; 720p/30 FPS recomendado.');if(cfg.candidates[0]==='video/mp4')notes.push('MP4 genérico: H.264/AAC não confirmado.');notes.push(`${cfg.w} × ${cfg.h} · até ${cfg.fps} FPS · ${(cfg.bitrate/1e6).toFixed(1)} Mbps · ~${fmt((cfg.bitrate+(cfg.sound?128000:0))*60/8)} por minuto`);$s('Compat').textContent=notes.join(' • ');return cfg;}
 function scoreNow(){return $('mode').value==='penalty'&&pen?pen.results.map(a=>a.filter(Boolean).length):[...scores];}
 async function prepareTab(cfg){
  if(!tabCapable())throw Error('Este navegador não oferece captura da aba. Use Chrome/Edge no computador ou escolha Compatibilidade no Studio.');
  const stream=await navigator.mediaDevices.getDisplayMedia({video:{displaySurface:'browser',frameRate:{ideal:cfg.fps,max:cfg.fps},cursor:'never'},audio:false,preferCurrentTab:true,selfBrowserSurface:'include',surfaceSwitching:'exclude',systemAudio:'exclude',monitorTypeSurfaces:'exclude'});
  const track=stream.getVideoTracks()[0];let v=null;
  try{
   if(!track||track.getSettings().displaySurface!=='browser')throw Error('Selecione a aba do Arena Futebol, não a tela ou uma janela.');
   let cropped=false;
   if(globalThis.CropTarget?.fromElement&&typeof track.cropTo==='function')try{await track.cropTo(await CropTarget.fromElement(target()));cropped=true;}catch(e){}
   const self=track.getCaptureHandle?.()?.handle===selfHandle;
   if(!cropped&&!self)throw Error('Não foi possível confirmar/recortar a própria aba. Selecione a aba do jogo em Chrome/Edge compatível.');
   for(const t of stream.getAudioTracks())t.stop();
   v=document.createElement('video');v.muted=true;v.playsInline=true;v.autoplay=true;v.srcObject=stream;
   v.style.cssText='position:fixed;left:-10000px;top:0;width:1px;height:1px;pointer-events:none';document.body.append(v);
   await Promise.race([v.play(),new Promise((_,reject)=>setTimeout(()=>reject(Error('A captura não começou.')),5000))]);
   if(!v.videoWidth||!v.videoHeight)throw Error('A aba não forneceu uma imagem válida.');
   return {stream,track,v,cropped};
  }catch(e){stream.getTracks().forEach(t=>t.stop());if(v){v.srcObject=null;v.remove();}throw e;}
 }
 function stopSource(src){if(!src)return;src.stream.getTracks().forEach(t=>t.stop());src.v.pause();src.v.srcObject=null;src.v.remove();}
 function composeTab(a){const v=a.source.v,W=a.cfg.w,H=a.cfg.h;if(v.readyState<2||!v.videoWidth)return;let x=0,y=0,w=v.videoWidth,h=v.videoHeight;
  if(!a.source.cropped){const q=region(),sx=w/innerWidth,sy=h/innerHeight;if(Math.abs(sx/sy-1)>.08)throw Error('A proporção da aba mudou; gravação interrompida para evitar enquadramento errado.');x=q.x*sx;y=q.y*sy;w=q.w*sx;h=q.h*sy;}
  const k=Math.min(W/w,H/h),dw=w*k,dh=h*k;out.setTransform(1,0,0,1,0,0);out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';out.fillStyle='#020b12';out.fillRect(0,0,W,H);out.drawImage(v,x,y,w,h,(W-dw)/2,(H-dh)/2,dw,dh);
 }
 // One blit of the already-rendered game canvas or actual captured tab; no replay re-render.
 function compose(a,final=false){if(a.source){composeTab(a);return;}const cfg=a.cfg,W=cfg.w,H=cfg.h,unit=Math.min(W,H),viewH=visibleArenaHeight(),aspect=c.width/viewH,broadcast=cfg.view==='broadcast',pad=broadcast?unit*.025:0,head=broadcast?unit*.12:0,foot=broadcast?unit*.055:0;out.setTransform(1,0,0,1,0,0);out.imageSmoothingEnabled=true;out.fillStyle=neonLayout()?'#04131c':'#081b14';out.fillRect(0,0,W,H);const availH=H-head-foot-pad*2,dw=Math.min(W-pad*2,availH*aspect),dh=dw/aspect,dx=(W-dw)/2,dy=head+pad+(availH-dh)/2;out.drawImage(c,0,(c.height-viewH)/2,c.width,viewH,dx,dy,dw,dh);const font=(size,weight=700)=>out.font=`${weight} ${Math.max(9,Math.round(unit*size))}px system-ui,Arial`;out.textAlign='center';out.textBaseline='middle';if(broadcast){out.fillStyle='#0b2731';out.fillRect(pad,0,W-pad*2,head);const sc=scoreNow(),y=head*.44;for(let i=0;i<2;i++){const x=W*(i?.81:.19),col=neonLayout()?neonColor(i):colors[i];out.fillStyle=col;out.fillRect(i?W*.60:pad,head-3,i?W*.40-pad:W*.40-pad,3);if(imgs[i])paintFittedCrest(out,imgs[i],x,y*.70,unit*.052);font(.025,800);out.fillStyle='#f2ffff';out.fillText(names[i],x,imgs[i]?head*.79:y,W*.31);}font(.054,900);out.fillStyle='#fff';out.fillText(sc.join(' - '),W/2,y);font(.022);out.fillStyle='#b7e3df';out.fillText($('clock').textContent+' · '+$('phase').textContent,W/2,head*.82,W*.39);const seg=displayedReplay;const label=seg?'REPLAY · '+($('replayToolsCamera').textContent||''):( $('neonTitle').value.trim()||'ARENA FUTEBOL');font(.024,800);out.fillStyle='#d6f8ee';out.fillText(label,W/2,H-foot*.5,W-pad*2);}
 if(final){const bh=unit*.24;out.fillStyle='#04151de8';out.fillRect(pad,H/2-bh/2,W-pad*2,bh);out.strokeStyle='#88e6c1';out.lineWidth=2;out.strokeRect(pad,H/2-bh/2,W-pad*2,bh);font(.032,900);out.fillStyle='#fff';out.fillText('FIM DE JOGO',W/2,H/2-bh*.29);font(.075,900);out.fillText(scoreNow().join(' - '),W/2,H/2);font(.024,700);out.fillText(neonWinner===null?'EMPATE':names[neonWinner]+' VENCEU',W/2,H/2+bh*.33,W-pad*2);}
 }
 function release(a){stopSource(a.source);if(window.arenaStudioAudioBus===a.bus)window.arenaStudioAudioBus=null;ArenaAudio.detach(a.bus);try{a.bus?.disconnect()}catch(e){}a.stream?.getTracks().forEach(t=>t.stop());a.chunks.length=0;}
 function begin(source=null,cfg=settingsFor()){if(active||pending||val('Mode')!=='full'){stopSource(source);return;}if(cfg.view==='interface'&&!source){msg('Autorize a captura pelo botão Iniciar partida.');return;}if(!cfg.candidates.length){stopSource(source);msg('Gravação indisponível neste navegador. A partida segue normalmente.');return;}const a={cfg,chunks:[],bytes:0,start:performance.now(),next:0,frames:0,names:[...names],reason:'Partida concluída',score:scoreNow(),finalAt:null,error:null,stream:null,bus:null,source,title:document.title};try{canvas.width=cfg.w;canvas.height=cfg.h;compose(a);a.stream=canvas.captureStream(cfg.fps);if(cfg.sound&&(opt.sound||opt.voice)){initAudio();a.bus=ArenaAudio.record();if(a.bus)for(const t of a.bus.stream.getAudioTracks())a.stream.addTrack(t);}let recorder;for(const mime of cfg.candidates){try{recorder=new MediaRecorder(a.stream,{mimeType:mime,videoBitsPerSecond:cfg.bitrate,audioBitsPerSecond:128000});break;}catch(e){}}if(!recorder)throw Error('Codificador recusou a configuração. Reduza resolução ou FPS.');a.recorder=recorder;recorder.ondataavailable=e=>{if(!e.data.size)return;a.chunks.push(e.data);a.bytes+=e.data.size;if(a.bytes>=300*1048576&&active===a)finish('Limite de 300 MB atingido — gravação parcial');};recorder.onerror=e=>{a.error=e.error||Error('Falha do codificador');if(active===a)finish('Erro de gravação');};recorder.onstop=()=>complete(a);a.stream.getVideoTracks().forEach(t=>t.addEventListener('ended',()=>{if(active===a)finish('Captura encerrada pelo navegador');}));recorder.start(1000);active=a;rec.hidden=!!source;$s('Open').hidden=true;if(source){document.title='● REC · '+a.title;source.track.addEventListener('ended',()=>{if(active===a)finish('Compartilhamento encerrado');});}msg((source?'Gravando a interface real · ':'Gravando Canvas · ')+cfg.w+' × '+cfg.h+' · '+recorder.mimeType+(cfg.sound&&!a.stream.getAudioTracks().length?' · áudio indisponível/desativado no jogo.':''));}catch(e){release(a);canvas.width=canvas.height=1;msg('Não foi possível iniciar a gravação: '+e.message+' A partida segue normalmente.');$s('Open').hidden=false;if(source)alert('Arena Studio: falha ao iniciar a gravação. '+e.message);}}
 function tick(now){const a=active;if(!a)return;try{if(!busy()&&['end','penEnd'].includes(stage)){if(a.finalAt===null)a.finalAt=now;}if(!a.next||now>=a.next-1){compose(a,a.finalAt!==null);const step=1000/a.cfg.fps;a.next=a.next? a.next+Math.max(1,Math.floor((now-a.next)/step)+1)*step:now+step;a.frames++;}if(now-(a.indicator||0)>400){a.indicator=now;$s('RecText').textContent='● REC · '+time((now-a.start)/1000)+' · '+fmt(a.bytes);}if(a.finalAt!==null&&now-a.finalAt>=1500)finish('Partida concluída');}catch(e){a.error=e;finish('Falha na captura');}}
 function finish(reason='Gravação encerrada'){if(preparing){prepareToken++;preparing=false;$s('Open').hidden=false;}const a=active;if(!a)return;document.title=a.title;active=null;pending=a;a.reason=reason;a.score=scoreNow();a.duration=Math.max(0,(performance.now()-a.start)/1000);a.audioEvents=ArenaAudio.detach(a.bus)||[];if(window.arenaStudioAudioBus===a.bus)window.arenaStudioAudioBus=null;rec.hidden=true;$s('Open').hidden=false;msg('Finalizando arquivo… '+reason);try{if(a.recorder.state!=='inactive')a.recorder.stop();else complete(a);if(a.source){a.source.stream.getTracks().forEach(t=>t.stop());}}catch(e){a.error=e;complete(a);}a.timeout=setTimeout(()=>{if(pending===a){a.error=Error('O navegador não finalizou o vídeo.');complete(a);}},12000);}
 async function complete(a){if(a.done)return;a.done=true;clearTimeout(a.timeout);if(active===a){active=null;document.title=a.title;rec.hidden=true;$s('Open').hidden=false;a.score=scoreNow();a.duration=(performance.now()-a.start)/1000;}const mime=a.recorder.mimeType||a.chunks[0]?.type||'video/webm',blob=new Blob(a.chunks,{type:mime});let thumb=null;try{const t=document.createElement('canvas'),k=Math.min(1,320/canvas.width,220/canvas.height);t.width=Math.max(1,Math.round(canvas.width*k));t.height=Math.max(1,Math.round(canvas.height*k));t.getContext('2d').drawImage(canvas,0,0,t.width,t.height);thumb=t.toDataURL('image/jpeg',.75);}catch(e){}release(a);canvas.width=canvas.height=1;if(pending===a)pending=null;if(a.error||blob.size<128){msg('Gravação não salva: '+(a.error?.message||'arquivo vazio ou muito curto.'));return;}const item={id:Date.now().toString(36)+'-'+(++serial),title:a.names.join(' x ')+' — '+a.reason,names:a.names,score:a.score,w:a.cfg.w,h:a.cfg.h,fps:a.cfg.fps,mime,ext:mime.includes('mp4')?'mp4':'webm',size:blob.size,duration:a.duration,date:Date.now(),blob,thumb,frames:a.frames,reason:a.reason,audioEvents:a.audioEvents||[]};store.unshift(item);let saved=false;try{if(db){await dbOp('readwrite',o=>o.put(item));saved=true;}}catch(e){}gallery();msg('Vídeo disponível · '+item.ext.toUpperCase()+' · '+item.w+' × '+item.h+' · '+fmt(item.size)+' · '+time(item.duration)+(saved?' · salvo na galeria.':' · nesta sessão; baixe antes de fechar.')+(a.frames/Math.max(1,a.duration)<a.cfg.fps*.8?' Cadência dos quadros abaixo do alvo; teste qualidade menor.':''));}
 function dbOp(mode,fn){return new Promise((resolve,reject)=>{if(!db)return resolve(null);const tx=db.transaction('videos',mode),r=fn(tx.objectStore('videos'));tx.oncomplete=()=>resolve(r?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Armazenamento interrompido'));});}
 function unloadVideo(){video.pause();video.removeAttribute('src');video.load();if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null;}$s('PreviewBox').hidden=true;}
 function showVideo(item){unloadVideo();previewURL=URL.createObjectURL(item.blob);video.src=previewURL;$s('PreviewBox').hidden=false;$s('ProgressText').textContent=item.title+' · '+item.mime;}
 function filename(item){return item.title.replace(/[\\/:*?"<>|]/g,'-')+'.'+item.ext;}
 function download(item){const url=URL.createObjectURL(item.blob),a=document.createElement('a');a.href=url;a.download=filename(item);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
 async function share(item){try{const f=new File([item.blob],filename(item),{type:item.mime});if(navigator.share&&navigator.canShare?.({files:[f]})){await navigator.share({files:[f],title:item.title});return;}}catch(e){if(e.name==='AbortError')return;}download(item);msg('Compartilhamento direto indisponível. Arquivo preparado para download.');}
 function gallery(){const host=$s('Gallery');host.replaceChildren();$s('Space').textContent=store.length+' vídeo(s) · '+fmt(store.reduce((n,v)=>n+v.size,0));for(const item of store){const card=document.createElement('article');card.className='as-video';if(item.thumb){const im=document.createElement('img');im.src=item.thumb;im.alt='Miniatura';card.append(im);}const title=document.createElement('strong'),info=document.createElement('small');title.textContent=item.title;info.textContent=`${item.score.join(' – ')} · ${item.w}×${item.h} · até ${item.fps} FPS · ${item.mime} · ${time(item.duration)} · ${fmt(item.size)} · ${new Date(item.date).toLocaleString('pt-BR')}`;card.append(title,info);const row=document.createElement('div');row.className='as-actions';const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;row.append(b);};button('Reproduzir',()=>showVideo(item));button('Baixar',()=>download(item));button('Compartilhar',()=>share(item));button('Renomear',async()=>{const t=prompt('Nome do vídeo',item.title);if(t?.trim()){item.title=t.trim();try{await dbOp('readwrite',o=>o.put(item));}catch(e){msg('Nome alterado apenas nesta sessão.');}gallery();}});button('Excluir',async()=>{if(!confirm('Excluir este vídeo?'))return;try{await dbOp('readwrite',o=>o.delete(item.id));store=store.filter(v=>v.id!==item.id);unloadVideo();gallery();}catch(e){msg(e.message);}});card.append(row);host.append(card);}}
 function open(){finish('Acesso ao Arena Studio');panel.hidden=false;capability();gallery();}
 function close(){panel.hidden=true;unloadVideo();}
 $('studioSettingsAccess').onclick=open;$s('Open').onclick=open;$s('Close').onclick=close;$s('Stop').onclick=()=>finish('Gravação interrompida pelo usuário');
 $s('Preset').onchange=()=>{const p=val('Preset'),r={reels:'9:16',stories:'9:16',feed:'4:5',square:'1:1',youtube:'16:9',original:'original'}[p];if(r){$s('Ratio').value=r;$s('Resolution').value=p==='original'?'720':'1080';$s('FPS').value='30';$s('Codec').value='mp4';}capability();};
 for(const id of ['Mode','Ratio','Resolution','FPS','Quality','Bitrate','Codec','Adaptive','View','Sound','AudioVoice','AudioCrowd','AudioBounce','AudioWhistle','AudioFx'])$s(id).onchange=capability;
 $s('Clear').onclick=async()=>{if(!confirm('Excluir todos os vídeos da galeria?'))return;try{await dbOp('readwrite',o=>o.clear());store=[];unloadVideo();gallery();}catch(e){msg(e.message);}};
 // Stop synchronously before a reset or opening settings, so new match frames are never captured.
 const oldStart=$('start').onclick;$('start').onclick=async function(e){if(preparing)return;if(active)finish('Partida reiniciada');if(pending&&val('Mode')==='full'){$('notice').textContent='Salvando o vídeo anterior. Toque em Iniciar novamente após concluir.';msg('Finalizando a gravação anterior. Inicie quando estiver salva.');return;}if(!panel.hidden)close();
 if(val('Mode')!=='full'||val('View')!=='interface'){oldStart.call(this,e);begin();return;}
 const token=++prepareToken;preparing=true;$s('Open').hidden=true;let source=null;try{window.scrollTo(0,0);if(!settingsFor().candidates.length)throw Error('MediaRecorder/Canvas CaptureStream indisponível.');source=await prepareTab(settingsFor());if(token!==prepareToken){stopSource(source);return;}preparing=false;oldStart.call(this,e);begin(source,settingsFor());}catch(err){stopSource(source);if(token!==prepareToken)return;preparing=false;$s('Open').hidden=false;msg('Captura não iniciada: '+err.message);alert('Arena Studio: '+err.message+'\nA partida não foi iniciada. Tente novamente ou altere a origem da gravação no Studio.');}};
 // Stop before any control interaction can change the recorded interface.
 function stopForControl(e){if(!active?.source)return;const el=e.target.closest?.('button, input, select, textarea, summary, a, [role="button"]');if(el)finish(el.id==='reset'?'Partida reiniciada':el.id==='neonSettingsBtn'||el.id==='n2Settings'||el.closest('#settingsPanel')?'Acesso às configurações':el.id==='asOpen'?'Acesso ao Arena Studio':'Interação com controle');}
 document.addEventListener('pointerdown',stopForControl,true);document.addEventListener('click',stopForControl,true);
 document.addEventListener('keydown',e=>{if(e.key==='Tab'&&active?.source)finish('Interação com controle');else if(e.key==='Enter'||e.key===' ')stopForControl(e);},true);
 const oldReset=$('reset').onclick;$('reset').onclick=function(e){finish('Partida reiniciada');return oldReset.call(this,e);};
 for(const id of ['neonSettingsBtn','n2Settings'])$(id).addEventListener('click',()=>finish('Acesso às configurações'),true);
 $('settingsPanel').querySelector('summary').addEventListener('click',()=>finish('Acesso às configurações'),true);
 $('settingsPanel').addEventListener('toggle',()=>{if($('settingsPanel').open&&!$('settingsPanel').hidden&&active&&active.finalAt===null&&!['end','penEnd'].includes(stage))finish('Acesso às configurações');});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish('Página em segundo plano');});
 window.addEventListener('pagehide',()=>finish('Página fechada'));
 const oldN2=$('n2Field').onclick;$('n2Field').onclick=function(e){oldN2.call(this,e);if(!$('n2Drawer').hidden){const b=document.createElement('button');b.type='button';b.textContent='Arena Studio';b.onclick=()=>{$('n2Drawer').hidden=true;open();};$('n2DrawerBody').append(b);}};
 try{const req=indexedDB.open('ArenaStudio12',1);req.onupgradeneeded=()=>req.result.createObjectStore('videos',{keyPath:'id'});req.onsuccess=async()=>{db=req.result;try{const old=await dbOp('readonly',o=>o.getAll());const ids=new Set(store.map(v=>v.id));store.push(...(old||[]).filter(v=>!ids.has(v.id)));store.sort((a,b)=>b.date-a.date);gallery();}catch(e){}};req.onerror=()=>{};}catch(e){}
 capability();gallery();return {tick,begin,finish,open,capability,settingsFor,get active(){return active},get pending(){return pending},get store(){return store}};
})();
const asOldGetState=getState;getState=function(){const data=asOldGetState();data.arenaStudio={};data.arenaStudioVersion=124;for(const el of $('asPanel').querySelectorAll('input,select'))if(el.id)data.arenaStudio[el.id]=el.type==='checkbox'?el.checked:el.value;return data;};const asOldRestore=restoreState;restoreState=async function(data){await asOldRestore(data);syncAudioControls();if(data.arenaStudio&&typeof data.arenaStudio==='object')for(const [id,v] of Object.entries(data.arenaStudio)){const el=$(id);if(!el||!$('asPanel').contains(el)||!['INPUT','SELECT'].includes(el.tagName))continue;if(el.type==='checkbox')el.checked=!!v;else if(el.tagName!=='SELECT'||Array.from(el.options).some(o=>o.value===String(v)))el.value=String(v);}if(!data.arenaStudioVersion&&data.arenaStudio?.asView==='broadcast')$('asView').value='interface';Studio.capability();};

requestAnimationFrame(loop);
