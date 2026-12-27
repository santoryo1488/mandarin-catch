"use strict";
const $=id=>document.getElementById(id),canvas=$("game"),ctx=canvas.getContext("2d");
const bg=new Image(),bgMobile=new Image(),sprite=new Image();bg.src="assets/orchard.webp";bgMobile.src="assets/orchard-mobile.webp";sprite.src="assets/character.webp";
let W=1000,H=610,score=0,lives=3,best=0,state="ready",sound=true,player=.5,target=.5,velocity=0,fruits=[],missed=[],caught=[],particles=[],ripples=[],elapsed=0,nextFruit=.7,lastTime=0,flash=0,feedbackT=0,activePointer=null,catchPulse=0,streak=0,relief=0,lastLanding=null;
try{best=Math.max(0,Number(localStorage.getItem("mandarin-catch-best"))||0);sound=localStorage.getItem("mandarin-catch-sound")!=="0"}catch{}
const inputs=new Set(),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const narrow=window.matchMedia("(max-width: 600px)");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function resize(){W=narrow.matches?660:1000;H=narrow.matches?780:610;canvas.width=W;canvas.height=H}
resize();narrow.addEventListener?.("change",resize);
// Weather is a separate, bounded visual simulation. It never affects hit tests.
const snow=[],settled=[],shed=[];
let weatherTime=0,previousPlayer=.5,previousMotion=0,shakeCooldown=0;
function resetFlake(f,initial=false){
 f.x=Math.random()*1.04-.02;f.y=initial?Math.random():-.025-Math.random()*.10;
 f.r=(f.front?1.25:.85)+Math.random()*(f.front?1.15:.95);
 f.speed=(f.front?.046:.029)+Math.random()*.036;
 f.alpha=(f.front?.64:.42)+Math.random()*.22;
 f.phase=Math.random()*Math.PI*2;
 return f;
}
for(let i=0;i<84;i++)snow.push(resetFlake({front:i>=53},true));
// These short, hand-positioned surfaces match the hat, coat shoulders and wicker rim.
const snowSurfaces=[
 {a:-.072,b:.065,y:.041,slope:-.22,kind:"hat"},
 {a:.070,b:.144,y:.045,slope:.52,kind:"hat"},
 {a:-.185,b:-.105,y:.452,slope:-.40,kind:"coat"},
 {a:.105,b:.183,y:.447,slope:.48,kind:"coat"},
 {a:-.084,b:.084,y:.680,slope:.01,kind:"basket"}
];
function characterLayout(){
 const h=H*(narrow.matches?.57:.55),bottom=H*.981;
 const bob=!reduced&&state==="playing"?Math.sin(elapsed*12)*Math.min(1.2,Math.abs(velocity)*1.5):0;
 const pulse=!reduced&&catchPulse>0?Math.sin((1-catchPulse/.25)*Math.PI):0;
 return{x:player*W,h,bottom,bob,pulse,anchorY:basketY*H,sx:1+.012*pulse,sy:1-.012*pulse};
}
function characterPoint(u,v,l){
 return{x:l.x+u*l.h*l.sx,y:l.anchorY+(l.bottom-l.h-l.anchorY+l.bob+v*l.h)*l.sy};
}
function weatherStep(dt){
 if(reduced||dt<=0)return;
 weatherTime+=dt;shakeCooldown=Math.max(0,shakeCooldown-dt);
 const l=characterLayout(),motion=(player-previousPlayer)/dt;
 const sharp=Math.abs(motion)>.42&&(Math.abs(motion-previousMotion)>.38||Math.sign(motion)!==Math.sign(previousMotion));
 // Sharp motion loosens a few snow specks; steady movement sheds more gradually.
 if(state==="playing"&&settled.length&&shakeCooldown<=0&&(sharp||Math.abs(motion)>.60&&Math.random()<dt*.9)){
  const amount=Math.min(settled.length,sharp?3:1);
  for(let i=0;i<amount;i++){
   const k=Math.floor(Math.random()*settled.length),p=settled.splice(k,1)[0],pos=characterPoint(p.u,p.v,l);
   if(shed.length<28)shed.push({x:pos.x/W,y:pos.y/H,vx:motion*.055+random(-.025,.025),vy:random(.035,.075),r:p.r,age:0,life:random(.65,1.3)});
  }
  shakeCooldown=sharp?.24:.35;
 }
 previousPlayer=player;previousMotion=motion;
 for(const f of snow){
  const oldY=f.y;
  f.x+=Math.sin(weatherTime*.82+f.phase)*.008*dt;f.y+=f.speed*dt;
  let landed=false;
  if(f.front&&state==="playing"&&settled.length<24&&sprite.complete&&sprite.naturalWidth){
   const u=(f.x*W-l.x)/(l.h*l.sx);
   for(const surface of snowSurfaces){
    if(u<surface.a||u>surface.b)continue;
    const v=surface.y+(u-(surface.a+surface.b)/2)*surface.slope;
    const pos=characterPoint(u,v,l),line=pos.y/H;
    if(oldY<=line&&f.y>=line){
     settled.push({u,v,r:f.r*.90,age:0,life:random(17,31),kind:surface.kind});
     resetFlake(f);landed=true;break;
    }
   }
  }
  if(!landed&&(f.y>1.025||f.x<-.04||f.x>1.04))resetFlake(f);
 }
 for(let i=settled.length-1;i>=0;i--)if((settled[i].age+=dt)>settled[i].life)settled.splice(i,1);
 for(let i=shed.length-1;i>=0;i--){
  const p=shed[i];p.age+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*.15;
  if(p.age>=p.life||p.y>1.025)shed.splice(i,1);
 }
}
function drawFlakes(front){
 if(reduced)return;
 const scale=narrow.matches?.85:1;
 for(const f of snow){
  if(f.front!==front||f.y<0||f.y>1.02)continue;
  const edge=clamp(f.y/.045,0,1)*clamp((1.02-f.y)/.10,0,1);
  if(edge<=0)continue;
  const x=f.x*W,y=f.y*H,r=f.r*scale;
  ctx.save();ctx.globalAlpha=f.alpha*edge;
  ctx.fillStyle="#ffffff";ctx.shadowColor="#4a88b580";ctx.shadowBlur=front?2:1;
  oval(x,y,r,r*.90,"#fff");ctx.restore();
 }
}
function drawSettled(l){
 if(reduced)return;
 for(const p of settled){
  const pos=characterPoint(p.u,p.v,l),alpha=Math.min(1,p.age/.25,(p.life-p.age)/4);
  const r=p.r*(.82+.18*alpha)*(narrow.matches?.9:1);
  ctx.save();ctx.globalAlpha=clamp(alpha,0,1)*.86;
  oval(pos.x,pos.y-.3,r*1.35,r*.61,"#e8f4ff");oval(pos.x-r*.28,pos.y-r*.35,r*.68,r*.51,"#fff");ctx.restore();
 }
}
function drawShed(){
 if(reduced)return;
 for(const p of shed){ctx.save();ctx.globalAlpha=.72*Math.max(0,1-p.age/p.life);oval(p.x*W,p.y*H,p.r,p.r*.7,"#fff");ctx.restore()}
}

let audioCtx;
function tone(type){if(!sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx??=new AC();audioCtx.resume().catch(()=>{});const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;o.type="sine";o.frequency.setValueAtTime(type==="miss"?230:620,t);o.frequency.exponentialRampToValueAtTime(type==="miss"?125:920,t+.13);g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.19)}catch{}}
function updateSound(){$("sound").setAttribute("aria-pressed",String(sound));$("sound").setAttribute("aria-label",sound?"Выключить звуковые эффекты":"Включить звуковые эффекты");$("sound-icon").textContent=sound?"♪":"×"}
function newBest(){if(score>best){best=score;try{localStorage.setItem("mandarin-catch-best",String(best))}catch{}}}
function hud(){$("score").textContent=String(score);$("best").textContent=String(best);$("lives").innerHTML=Array.from({length:3},(_,i)=>'<span class="'+(i>=lives?"heart-lost":"")+'">♥</span>').join(" ");$("lives").setAttribute("aria-label",lives+" жизни");updateLevel();$("pause").disabled=state!=="playing"&&state!=="paused";$("pause-label").textContent=state==="paused"?"Продолжить":"Пауза";$("pause-icon").textContent=state==="paused"?"▶":"Ⅱ";$("pause").setAttribute("aria-label",state==="paused"?"Продолжить":"Пауза")}
function show(title,copy,button){$("overlay-title").textContent=title;$("overlay-copy").textContent=copy;$("start").textContent=button;$("overlay").hidden=false}
function clearInput(){inputs.clear();activePointer=null;$("move-left").classList.remove("active");$("move-right").classList.remove("active");target=player}
function start(){score=0;lives=3;state="playing";player=target=.5;velocity=0;fruits=[];missed=[];caught=[];particles=[];ripples=[];catchPulse=0;streak=0;relief=0;lastLanding=null;nextFruit=.65;elapsed=0;settled.length=shed.length=0;previousPlayer=.5;previousMotion=0;shakeCooldown=0;flash=feedbackT=0;clearInput();$("feedback").textContent="";$("overlay").hidden=true;hud();tone("catch");window.kabanMusic?.start()}
function pause(){if(state==="playing"){state="paused";clearInput();window.kabanMusic?.pause();show("Пауза","Зверёк немного отдыхает.","Продолжить");hud()}else if(state==="paused"){state="playing";$("overlay").hidden=true;hud();window.kabanMusic?.start()}}
function end(){state="over";clearInput();fruits=[];caught=[];newBest();window.kabanMusic?.pause();hud();show(score===0?"Давай ещё!":"Урожай собран!","Мандаринов: "+score+". Рекорд: "+best+".","Играть ещё")}
$("start").addEventListener("click",()=>state==="paused"?pause():start());$("pause").addEventListener("click",pause);$("reset").addEventListener("click",start);
$("sound").addEventListener("click",()=>{sound=!sound;try{localStorage.setItem("mandarin-catch-sound",sound?"1":"0")}catch{}updateSound();if(sound)tone("catch")});
function buttonInput(id,dir){const b=$(id),key="button"+dir;b.addEventListener("pointerdown",e=>{e.preventDefault();if(state!=="playing")return;b.setPointerCapture?.(e.pointerId);inputs.add(key);b.classList.add("active")});const release=()=>{inputs.delete(key);b.classList.remove("active");target=player};b.addEventListener("pointerup",release);b.addEventListener("pointercancel",release);b.addEventListener("lostpointercapture",release);b.addEventListener("keydown",e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();inputs.add(key);b.classList.add("active")}});b.addEventListener("keyup",release)}
buttonInput("move-left",-1);buttonInput("move-right",1);
function point(e){let r=canvas.getBoundingClientRect();return clamp((e.clientX-r.left)/r.width,.10,.9)}
canvas.addEventListener("pointerdown",e=>{if(state!=="playing")return;e.preventDefault();activePointer=e.pointerId;canvas.setPointerCapture?.(e.pointerId);target=point(e)});
canvas.addEventListener("pointermove",e=>{if(activePointer===e.pointerId&&state==="playing")target=point(e)});
for(const type of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(type,e=>{if(activePointer===e.pointerId)activePointer=null});
const leftKeys=["arrowleft","a","ф"],rightKeys=["arrowright","d","в"];
window.addEventListener("keydown",e=>{const k=e.key.toLowerCase();if(leftKeys.includes(k)||rightKeys.includes(k)){e.preventDefault();inputs.add(k);return}if(k==="escape"||k==="p"){e.preventDefault();pause()}else if(k===" "&&e.target.tagName!=="BUTTON"){e.preventDefault();state==="playing"||state==="paused"?pause():start()}});
window.addEventListener("keyup",e=>{inputs.delete(e.key.toLowerCase());target=player});
window.addEventListener("blur",()=>{if(state==="playing")pause()});document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="playing")pause()});
// Fruit must be caught at the actual visible opening, not at the character's feet.
const basketY=.776;
function catchRadius(){return narrow.matches?.115:.068}
const lerp=(a,b,t)=>a+(b-a)*t,random=(a,b)=>lerp(a,b,Math.random());
const KEY_SPEED=.93, reactionMargin=.42;
function difficulty(){return clamp(.06+score*.005+elapsed*.0014+Math.min(streak,18)*.0015-relief,0,1)}
function updateLevel(){
 const label="Уровень "+(1+Math.floor(difficulty()*8));
 if($("speed").textContent!==label)$("speed").textContent=label;
}
// Each fruit has a reserved arrival time and X. Constrain consecutive landings
// to a distance the keyboard-controlled basket can cover, with reaction time left.
function spawn(){
 const d=difficulty(),gap=lerp(1.36,.80,d)*random(.94,1.06);
 const flight=lerp(3.36,2.50,d)*random(.97,1.03);
 const landingGap=lerp(1.16,.72,d);
 const at=Math.max(elapsed+flight,lastLanding?lastLanding.at+landingGap:0);
 let lo=.12,hi=.88;
 if(lastLanding&&lastLanding.at>elapsed){
  const travel=KEY_SPEED*.78*Math.max(0,at-lastLanding.at-reactionMargin);
  lo=Math.max(lo,lastLanding.x-travel);hi=Math.min(hi,lastLanding.x+travel);
 }
 const choice=Math.random();
 let desired=random(.12,.88);
 if(lastLanding&&choice<.38) desired=lastLanding.x+random(-.20,.20);
 else if(lastLanding&&choice<.51) desired=lastLanding.x+(lastLanding.x<.5?1:-1)*random(.15,.43);
 let x=clamp(desired,lo,hi);
 // Avoid repeatedly clamping precisely onto the same edge.
 if(desired!==x&&hi-lo>.08)x=clamp(x+(desired<lo?1:-1)*random(.015,.065),lo,hi);
 // Most fruit falls vertically; the rest drifts by a short distance in one
 // direction, easing naturally into the landing. No wall clamp or oscillation.
 const drift=Math.random()<.66?0:random(.025,.075)*(Math.random()<.5?-1:1);
 const fromX=x+drift,fromY=random(-.14,-.07);
 fruits.push({x,fromX,fromY,curve:random(.02,.13),born:elapsed,at,age:0,duration:at-elapsed,phase:Math.random()*Math.PI*2,rot:random(-1.9,1.9)});
 lastLanding={x,at};nextFruit=gap;
 updateLevel();
}
function fruitPosition(f,p){
 p=clamp(p,0,1);
 const ease=1-(1-p)**2;
 return{x:lerp(f.fromX,f.x,ease),y:lerp(f.fromY,basketY,(1-f.curve)*p+f.curve*p*p)};
}
function burst(x,y,ok){
 if(reduced)return;
 ripples.push({x,y,t:0,ok});
 const palette=ok?["#fff1b9","#ffc766","#f88d29","#fff8e1"]:["#e4f5ff","#ffffff","#b8def4"];
 for(let i=0;i<(ok?14:9);i++){
  const a=Math.PI+(i/(ok?14:9))*Math.PI+(Math.random()-.5)*.35,s=.10+Math.random()*.15;
  particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-.035,t:0,life:.38+Math.random()*.42,r:1.4+Math.random()*3.5,rot:Math.random()*6.28,spin:(Math.random()-.5)*9,color:palette[i%palette.length],star:ok&&i%4===0});
 }
}
function step(dt){if(state!=="playing")return;elapsed+=dt;relief=Math.max(0,relief-dt*.0018);flash=Math.max(0,flash-dt);catchPulse=Math.max(0,catchPulse-dt);if(feedbackT>0){feedbackT-=dt;if(feedbackT<=0)$("feedback").textContent=""}
let dir=(rightKeys.some(k=>inputs.has(k))||inputs.has("button1")?1:0)-(leftKeys.some(k=>inputs.has(k))||inputs.has("button-1")?1:0);
if(dir){player=clamp(player+dir*dt*KEY_SPEED,.10,.90);target=player;velocity=dir}
else{const dx=target-player;const movement=clamp(dx,-dt*1.35,dt*1.35);player=clamp(player+movement,.1,.9);velocity=dt>0?movement/dt:0;if(Math.abs(dx)<.002)player=target}
nextFruit-=dt;if(nextFruit<=0)spawn();const keep=[];
for(const f of fruits){f.age=Math.max(0,elapsed-f.born);if(elapsed<f.at){keep.push(f);continue}
const landing=fruitPosition(f,1);
if(Math.abs(landing.x-player)<=catchRadius()){
 score++;streak++;relief=Math.max(0,relief-.005);newBest();tone("catch");catchPulse=.25;
 // One short animation per real catch, then the sprite is removed completely.
 caught.push({dx:landing.x-player,rot:f.phase+f.rot,t:0,number:score});
 burst(landing.x,basketY,true);$("feedback").textContent="Отлично! +1"
}else{
 lives--;streak=0;relief=Math.min(.65,relief+.20);flash=.3;tone("miss");missed.push({x:landing.x,y:basketY,vy:.40,rot:f.phase+f.rot,t:0});$("feedback").textContent="Мандарин упал"
}
feedbackT=.75;hud();if(lives===0){end();break}
}
if(state==="playing")fruits=keep;caught=caught.filter(c=>(c.t+=dt)<.32);missed=missed.filter(m=>{m.t+=dt;m.y+=m.vy*dt;m.vy+=dt*1.1;if(m.y>=.96){burst(m.x,.96,false);return false}return true});particles=particles.filter(p=>{p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.27*dt;return p.t<p.life});ripples=ripples.filter(r=>(r.t+=dt)<.42);
}
function cover(img){const sw=img.naturalWidth,sh=img.naturalHeight,scale=Math.max(W/sw,H/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(img,(W-dw)/2,(H-dh)/2,dw,dh)}
function oval(x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function fruit(x,y,r,rot=0,moving=false){ctx.save();ctx.translate(x,y);ctx.rotate(rot);if(moving){oval(0,0,r+3,r*.94+3,"#fff4cabc");ctx.shadowColor="#7d371b80";ctx.shadowBlur=5}const g=ctx.createRadialGradient(-r*.36,-r*.42,r*.04,0,0,r*1.15);g.addColorStop(0,"#ffdf89");g.addColorStop(.24,"#ffb542");g.addColorStop(.7,"#f18019");g.addColorStop(1,"#a94b0b");oval(0,0,r,r*.94,g);ctx.shadowBlur=0;ctx.strokeStyle="#b95d12";ctx.lineWidth=1.1;ctx.beginPath();ctx.ellipse(0,0,r,r*.94,0,0,Math.PI*2);ctx.stroke();oval(-r*.33,-r*.38,r*.20,r*.11,"#ffdf9a88");for(let i=0;i<8;i++){const a=i*2.39,d=r*(.26+(i%3)*.20);oval(Math.cos(a)*d,Math.sin(a)*d,1.1,1.1,"#c9691560")}ctx.fillStyle="#315b39";ctx.beginPath();ctx.ellipse(r*.26,-r*.93,r*.42,r*.15,-.48,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#65421f";ctx.beginPath();ctx.moveTo(0,-r*.84);ctx.lineTo(0,-r*1.1);ctx.stroke();ctx.restore()}
function fallbackCharacter(x,y,h){ctx.save();ctx.translate(x,y);ctx.scale(h/240,h/240);oval(0,-113,61,90,"#173e64");oval(0,-170,63,53,"#bd7139");oval(-48,-202,15,19,"#a66232");oval(43,-202,15,19,"#a66232");oval(-18,-171,5,6,"#211a15");oval(18,-171,5,6,"#211a15");oval(0,-156,10,7,"#38261f");oval(0,-215,60,24,"#1f5a9c");oval(0,-206,62,12,"#f2f5ee");oval(-24,-12,28,12,"#245f9f");oval(24,-12,28,12,"#245f9f");ctx.fillStyle="#9f632f";ctx.fillRect(-39,-104,78,43);ctx.strokeStyle="#593b1d";ctx.lineWidth=4;ctx.strokeRect(-39,-104,78,43);ctx.restore()}
function draw(t){ctx.clearRect(0,0,W,H);const backdrop=narrow.matches&&bgMobile.complete&&bgMobile.naturalWidth?bgMobile:bg;if(backdrop.complete&&backdrop.naturalWidth)cover(backdrop);else{const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#73abd2");g.addColorStop(1,"#eff8ff");ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
drawFlakes(false);
const l=characterLayout(),{x,h,bottom,bob,pulse,anchorY,sx,sy}=l;
oval(x,bottom-5,H*(.115+.007*pulse),H*.017,"#203b5770");
if(sprite.complete&&sprite.naturalWidth){
 const w=h*sprite.naturalWidth/sprite.naturalHeight;
 ctx.save();ctx.translate(x,anchorY);ctx.scale(sx,sy);ctx.drawImage(sprite,-w/2,bottom-h-anchorY+bob,w,h);ctx.restore();
}else fallbackCharacter(x,bottom,h);
// The basket mouth is part of the sprite. Its curved front rim occludes fruit
// rather than cutting it with a horizontal rectangle across the whole field.
const mouth=characterPoint(0,.633,l),rim=characterPoint(0,.674,l);
// Three in the back row and one in front, centered over the little gap.
const slot=(i,n)=>{
 if(i===3)return{x:mouth.x,y:mouth.y+h*.024,r:h*.038,rot:.12};
 const row=Math.min(n,3);
 return{x:mouth.x+(i-(row-1)/2)*h*.060,y:mouth.y-(row===3&&i===1?h*.024:h*.008),r:h*.042,rot:(i-1)*.28};
};
const count=Math.min(4,score),working=caught.filter(c=>c.number<=4);
const visibleCount=Math.max(0,count-working.length);
function clipBasket(){
 const left=mouth.x-h*.108,right=mouth.x+h*.112;
 ctx.beginPath();ctx.moveTo(left,mouth.y-h*.19);ctx.lineTo(right,mouth.y-h*.19);
 ctx.lineTo(right,mouth.y);ctx.quadraticCurveTo(mouth.x+h*.045,rim.y+h*.026,left,mouth.y+h*.008);
 ctx.closePath();ctx.clip();
}
if(visibleCount>0){
 ctx.save();clipBasket();
 // Keep the pile centered and reorder smoothly when a new permanent fruit arrives.
 const blend=working.length?clamp(working[0].t/.32,0,1):1;
 for(let i=0;i<visibleCount;i++){
  const a=slot(i,visibleCount),b=slot(i,count);
  fruit(lerp(a.x,b.x,blend),lerp(a.y,b.y,blend),b.r,b.rot);
 }
 ctx.restore();
}
for(const c of caught){
 const p=clamp(c.t/.32,0,1),sink=1-(1-p)**2;
 const dest=c.number<=4?slot(Math.min(c.number-1,count-1),count):{x:mouth.x,y:rim.y+h*.009,r:h*.032,rot:0};
 const cx=lerp(x+c.dx*W,dest.x,sink),cy=lerp(basketY*H,dest.y,sink);
 const r=lerp(Math.max(15,H*.034),dest.r,sink);
 ctx.save();
 // Begin at the actual collision coordinate; fade the surplus as it reaches the pile.
 // The lower half is masked by the front wicker rim, not by distant invisible walls.
 ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(W,mouth.y+h*.012);
 ctx.lineTo(mouth.x+h*.112,mouth.y+h*.012);
 ctx.quadraticCurveTo(mouth.x+h*.045,rim.y+h*.026,mouth.x-h*.108,mouth.y+h*.008);
 ctx.lineTo(0,mouth.y+h*.008);ctx.closePath();ctx.clip();
 ctx.globalAlpha=c.number<=4?1:1-p*p;
 fruit(cx,cy,r,lerp(c.rot,dest.rot,sink));ctx.restore();
}
drawSettled(l);drawFlakes(true);drawShed();
// The same path function is used for the animation and the landing hit test.
for(const f of fruits){
 const p=clamp(f.age/f.duration,0,1),pos=fruitPosition(f,p);
 fruit(pos.x*W,pos.y*H,Math.max(15,H*.034),f.phase+p*f.rot+(!reduced?.13*Math.sin(p*7+f.phase)*Math.sin(p*Math.PI):0),true);
}
for(const m of missed){ctx.globalAlpha=Math.max(.4,1-m.t*.6);fruit(m.x*W,m.y*H,Math.max(15,H*.034),m.rot+m.t*3,true);ctx.globalAlpha=1}
// All gameplay feedback is drawn above the scenery and fruit.
for(const r of ripples){
 const age=r.t/.42;
 ctx.save();ctx.globalAlpha=(1-age)**2*.72;ctx.strokeStyle=r.ok?"#ffda8a":"#e0f6ff";ctx.lineWidth=2.4*(1-age)+.6;ctx.beginPath();ctx.ellipse(r.x*W,r.y*H,9+age*W*.045,6+age*H*.027,0,0,2*Math.PI);ctx.stroke();ctx.restore();
}
for(const p of particles){
 const age=p.t/p.life,r=p.r*(1-age*.65);
 ctx.save();ctx.globalAlpha=Math.max(0,1-age)**1.35;ctx.translate(p.x*W,p.y*H);ctx.rotate(p.rot+p.t*p.spin);
 if(p.star){ctx.fillStyle=p.color;ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4,d=i%2?r*.40:r*1.65;const px=Math.cos(a)*d,py=Math.sin(a)*d;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.closePath();ctx.fill()}else oval(0,0,r,r*.8,p.color);
 ctx.restore();
}
if(flash>0){ctx.fillStyle="rgba(255,111,66,"+flash*.25+")";ctx.fillRect(0,0,W,H)}
}
function frame(t){
 const dt=lastTime?Math.min(.12,(t-lastTime)/1000):0;lastTime=t;
 const n=Math.max(1,Math.ceil(dt/.024));for(let i=0;i<n;i++){step(dt/n);weatherStep(dt/n)}
 draw(t);requestAnimationFrame(frame);
}
updateSound();hud();requestAnimationFrame(frame);
