(()=>{
const c=document.getElementById('qkcField');if(!c)return;const g=c.getContext('2d',{alpha:false});if(!g)return;
const W=c.width,H=c.height,cx=W/2,cy=H/2-7,T=Math.PI*2;g.imageSmoothingEnabled=false;
const motion=document.getElementById('qkcMotion'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
let paused=reduced.matches,frame=0,last=0,req=0,visible=true;
let seed=32;function rnd(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const stars=Array.from({length:750},()=>[rnd()*W,rnd()*H,rnd()]);
const nodes=Array.from({length:6},(_,i)=>{const a=i*T/6-Math.PI/2;return [cx+Math.cos(a)*119,cy+Math.sin(a)*119]});
const nodeColors=['#ff56dd','#44dbff','#ffe99c','#b283ff','#49e4d0','#f78aca'];
function line(x,y,X,Y,col,width=1){g.strokeStyle=col;g.lineWidth=width;g.beginPath();g.moveTo(Math.round(x)+.5,Math.round(y)+.5);g.lineTo(Math.round(X)+.5,Math.round(Y)+.5);g.stroke()}
function ring(x,y,r,col){g.strokeStyle=col;g.lineWidth=1;g.beginPath();for(let j=0;j<=72;j++){const a=j*T/72,xx=Math.round(x+Math.cos(a)*r),yy=Math.round(y+Math.sin(a)*r);if(j)g.lineTo(xx+.5,yy+.5);else g.moveTo(xx+.5,yy+.5)}g.stroke()}
function star(x,y,s){x=Math.round(x);y=Math.round(y);g.fillStyle='#431042';g.fillRect(x-s-2,y-2,s*2+5,5);g.fillRect(x-2,y-s-2,5,s*2+5);g.fillStyle='#ff9d30';g.fillRect(x-s,y-1,s*2+1,3);g.fillRect(x-1,y-s,3,s*2+1);g.fillStyle='#fff3af';g.fillRect(x-1,y-1,3,3);g.fillRect(x,y-s+2,1,s*2-3);g.fillRect(x-s+2,y,s*2-3,1)}
function orbit(a){const x=Math.cos(a)*114,y=Math.sin(a)*31;const tilt=-.22;return [cx+x*Math.cos(tilt)-y*Math.sin(tilt),cy+11+x*Math.sin(tilt)+y*Math.cos(tilt)]}
function orbitHalf(front){let prev=null;for(let i=0;i<=72;i++){const a=(front?0:Math.PI)+i*Math.PI/72,p=orbit(a);if(prev){line(...prev,...p,'#2c0869',7);line(...prev,...p,front?'#e630e4':'#6428a0',4);line(...prev,...p,front?'#ffe4fa':'#4aa9db',1)}prev=p}if(front){star(...orbit(.55),5);star(...orbit(2.47),5)}}
const pal=[['#21064f','#35087d','#5210b0','#8b16d5','#e82dd6','#ff82e4','#fff0cb'],['#071d57','#082a8e','#123cc9','#1469e8','#22c9f1','#79f3ff','#fff8ce']];
/* Figure-eight Klein embedding: periodic v, and (u+2pi,v)=(u,-v).
   The fourth coordinate cos(v) separates the two crossing lobes. */
function project(u,v,t){
 const su=Math.sin(u),cu=Math.cos(u),sv=Math.sin(v),s2=.67*Math.sin(2*v),ch=Math.cos(u/2),sh=Math.sin(u/2);
 const r=1.65+.73*(ch*sv-sh*s2);
 let x=r*cu,y=r*su,z=.73*(sh*sv+ch*s2),w=.58*Math.cos(v);
 const a=.37*Math.sin(t*.59),b=.32+.22*Math.sin(t*.37),ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
 const X=x*ca-w*sa,Q=x*sa+w*ca,Z=z*cb-Q*sb,V=z*sb+Q*cb;
 const k=6/(6-V);x=X*k;y*=k;z=Z*k;
 const yaw=.35+.42*Math.sin(t*.43),pitch=.50+.19*Math.sin(t*.31);
 const A=x*Math.cos(yaw)-z*Math.sin(yaw),D=x*Math.sin(yaw)+z*Math.cos(yaw);
 const B=y*Math.cos(pitch)-D*Math.sin(pitch),C=y*Math.sin(pitch)+D*Math.cos(pitch);
 const f=7/(7-C),rot=-.34+.12*Math.sin(t*.28),xx=A*Math.cos(rot)-B*Math.sin(rot),yy=A*Math.sin(rot)+B*Math.cos(rot);
 return [cx+xx*f*43,cy+yy*f*51,C,V];
}
function surface(t){
 const nu=48,nv=28,grid=Array.from({length:nu+1},(_,i)=>Array.from({length:nv+1},(_,j)=>project(i*T/nu,j*T/nv,t))),cells=[];
 for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1],ux=b[0]-a[0],uy=b[1]-a[1],uz=(b[2]-a[2])*45,vx=d[0]-a[0],vy=d[1]-a[1],vz=(d[2]-a[2])*45,nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,norm=Math.hypot(nx,ny,nz)||1,light=Math.abs((-.55*nx-.43*ny+.71*nz)/norm);cells.push({a,b,c,d,z:(a[2]+b[2]+c[2]+d[2])/4,light,i,j})}
 cells.sort((a,b)=>a.z-b.z);g.lineJoin='round';
 for(const {a,b,c,d,z,light,i,j} of cells){const side=(a[0]+b[0]+c[0]+d[0])/4>cx+8?1:0,depth=Math.max(0,Math.min(1,(z+2.8)/5.6)),idx=Math.min(6,Math.max(0,Math.floor(light*4.9+depth*1.4+((i+j)%2)*.22)));g.beginPath();g.moveTo(Math.round(a[0]),Math.round(a[1]));for(const q of [b,c,d])g.lineTo(Math.round(q[0]),Math.round(q[1]));g.closePath();g.fillStyle=pal[side][idx];g.fill();g.strokeStyle=idx>=4?(side?'#bdf6ff':'#ffbaf4'):(side?'#5c9ddd':'#b15bdf');g.lineWidth=.65;g.stroke();if(idx===5&&(i+j)%3===0){g.fillStyle='#fff3d2';g.fillRect(Math.round((a[0]+c[0])/2),Math.round((a[1]+c[1])/2),1,1)}}
}
function render(t){g.fillStyle='#000';g.fillRect(0,0,W,H);
 for(const [x,y,k] of stars){const z=.5+.5*Math.sin(t*.7+x*.07+y*.025);g.fillStyle=k>.97&&z>.6?'#ffccfa':k>.83?'#5349a4':'#1e103a';g.fillRect(x|0,y|0,k>.992?2:1,1)}
 for(let i=0;i<5;i++){let prev=null;for(let x=0;x<=W;x+=3){const y=H-23-i*4+7*Math.sin(x*.026+i*.5+t*.3)+4*Math.cos(x*.047);if(prev)line(...prev,x,y,i%2?'#3c1e85':'#842276');prev=[x,y]}}
 for(const r of [101,119,137])ring(cx,cy,r,r===137?'#6736a1':'#33205d');
 for(let i=0;i<72;i++){const a=i*T/72;line(cx+Math.cos(a)*132,cy+Math.sin(a)*132,cx+Math.cos(a)*(i%6===0?143:137),cy+Math.sin(a)*(i%6===0?143:137),i%6===0?'#ab88c8':'#3d246c')}
 for(let i=0;i<nodes.length;i++){line(...nodes[i],...nodes[(i+2)%6],'#4c247c');line(cx,cy,...nodes[i],'#2b1b59')}
 orbitHalf(false);surface(t);orbitHalf(true);
 for(let i=0;i<nodes.length;i++){const [x,y]=nodes[i];g.fillStyle='#0b0419';g.beginPath();g.arc(x,y,10,0,T);g.fill();ring(x,y,11,nodeColors[i]);ring(x,y,8,'#4c297c');for(let k=0;k<8;k++){const a=k*T/8+t*.06;line(x+Math.cos(a)*2,y+Math.sin(a)*2,x+Math.cos(a)*6,y+Math.sin(a)*6,nodeColors[i])}g.fillStyle='#fff1ae';g.fillRect(Math.round(x)-1,Math.round(y)-1,3,3)}
 star(cx-82,cy-84,4);star(cx+93,cy+83,3);g.fillStyle='#d9b8fa';g.font='8px monospace';g.fillText('QKC / KLEIN FIELD 032',10,15);g.fillText('KLEIN BOTTLE / 4D PROJECTION',10,H-10);g.fillStyle='#53e7ff';g.fillText('X  Y  Z  W',W-64,15);
}
function tick(ms){if(paused||!visible)return;if(ms-last>42){frame+=.036;last=ms;render(frame)}req=requestAnimationFrame(tick)}
function sync(){motion.textContent=paused?'PLAY':'PAUSE';motion.setAttribute('aria-pressed',String(paused));cancelAnimationFrame(req);if(!paused&&visible)req=requestAnimationFrame(tick)}
motion.addEventListener('click',()=>{paused=!paused;sync()});reduced.addEventListener('change',e=>{if(e.matches){paused=true;sync()}});
if('IntersectionObserver'in window){new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()},{rootMargin:'80px'}).observe(c)}render(0);sync();
document.querySelectorAll('[data-qkc-tab]').forEach(a=>a.addEventListener('click',()=>{const b=document.querySelector('.tabs button[data-go="'+a.dataset.qkcTab+'"]');if(b)b.click()}));
function mirror(src,dst,valid){const a=document.getElementById(src),b=document.getElementById(dst);if(!a||!b)return;const update=()=>{const v=a.textContent.trim();b.textContent=valid(v)?v:v==='—'?'UNAVAILABLE':v;b.dataset.good=String(valid(v))};new MutationObserver(update).observe(a,{childList:true,subtree:true,characterData:true});update()}mirror('infraCount','qkcPools',v=>/^\d+ pools$/.test(v));mirror('infraSlot','qkcSlot',v=>/^\d+$/.test(v));
})();