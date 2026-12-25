"use strict";
const $=id=>document.getElementById(id),canvas=$("game"),ctx=canvas.getContext("2d");
const bg=new Image(),bgMobile=new Image(),sprite=new Image();bg.src="assets/orchard.webp";bgMobile.src="assets/orchard-mobile.webp";sprite.src="assets/character.webp";
let W=1000,H=610,score=0,lives=3,best=0,state="ready",sound=true,player=.5,target=.5,velocity=0,fruits=[],missed=[],particles=[],elapsed=0,nextFruit=.7,lastTime=0,flash=0,feedbackT=0,activePointer=null;
try{best=Math.max(0,Number(localStorage.getItem("mandarin-catch-best"))||0);sound=localStorage.getItem("mandarin-catch-sound")!=="0"}catch{}
const inputs=new Set(),clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const narrow=window.matchMedia("(max-width: 600px)");
const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function resize(){W=narrow.matches?660:1000;H=narrow.matches?780:610;canvas.width=W;canvas.height=H}
resize();narrow.addEventListener?.("change",resize);
const snow=Array.from({length:35},()=>({x:Math.random(),y:Math.random(),r:1+Math.random()*1.7,s:.015+Math.random()*.025,a:.3+Math.random()*.5}));
let audioCtx;
function tone(type){if(!sound)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;audioCtx??=new AC();audioCtx.resume().catch(()=>{});const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;o.type="sine";o.frequency.setValueAtTime(type==="miss"?230:620,t);o.frequency.exponentialRampToValueAtTime(type==="miss"?125:920,t+.13);g.gain.setValueAtTime(.055,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.19)}catch{}}
function updateSound(){$("sound").setAttribute("aria-pressed",String(sound));$("sound").setAttribute("aria-label",sound?"Выключить звуковые эффекты":"Включить звуковые эффекты");$("sound-icon").textContent=sound?"♪":"×"}
function newBest(){if(score>best){best=score;try{localStorage.setItem("mandarin-catch-best",String(best))}catch{}}}
function hud(){$("score").textContent=String(score);$("best").textContent=String(best);$("lives").innerHTML=Array.from({length:3},(_,i)=>'<span class="'+(i>=lives?"heart-lost":"")+'">♥</span>').join(" ");$("lives").setAttribute("aria-label",lives+" жизни");$("speed").textContent="Уровень "+(1+Math.floor(score/8));$("pause").disabled=state!=="playing"&&state!=="paused";$("pause-label").textContent=state==="paused"?"Продолжить":"Пауза";$("pause-icon").textContent=state==="paused"?"▶":"Ⅱ";$("pause").setAttribute("aria-label",state==="paused"?"Продолжить":"Пауза")}
function show(title,copy,button){$("overlay-title").textContent=title;$("overlay-copy").textContent=copy;$("start").textContent=button;$("overlay").hidden=false}
function clearInput(){inputs.clear();activePointer=null;$("move-left").classList.remove("active");$("move-right").classList.remove("active");target=player}
function start(){score=0;lives=3;state="playing";player=target=.5;velocity=0;fruits=[];missed=[];particles=[];nextFruit=.65;elapsed=0;flash=feedbackT=0;clearInput();$("feedback").textContent="";$("overlay").hidden=true;hud();tone("catch");window.kabanMusic?.start()}
function pause(){if(state==="playing"){state="paused";clearInput();window.kabanMusic?.pause();show("Пауза","Зверёк немного отдыхает.","Продолжить");hud()}else if(state==="paused"){state="playing";$("overlay").hidden=true;hud();window.kabanMusic?.start()}}
function end(){state="over";clearInput();fruits=[];newBest();window.kabanMusic?.pause();hud();show(score===0?"Давай ещё!":"Урожай собран!","Мандаринов: "+score+". Рекорд: "+best+".","Играть ещё")}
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
function spawn(){let x=.11+Math.random()*.78;let duration=Math.max(1.6,3.55-score*.036);fruits.push({x,age:0,duration,phase:Math.random()*6.28,rot:Math.random()*4-2});nextFruit=Math.max(.56,1.48-score*.015)*(.9+Math.random()*.2)}
function burst(x,y,ok){for(let i=0;i<8;i++)particles.push({x,y,vx:(Math.random()-.5)*.24,vy:-.09-Math.random()*.12,t:0,ok})}
function step(dt){if(state!=="playing")return;elapsed+=dt;flash=Math.max(0,flash-dt);if(feedbackT>0){feedbackT-=dt;if(feedbackT<=0)$("feedback").textContent=""}
let dir=(rightKeys.some(k=>inputs.has(k))||inputs.has("button1")?1:0)-(leftKeys.some(k=>inputs.has(k))||inputs.has("button-1")?1:0);
if(dir){player=clamp(player+dir*dt*.93,.10,.90);target=player;velocity=dir}
else{const dx=target-player;const movement=clamp(dx,-dt*1.35,dt*1.35);player=clamp(player+movement,.1,.9);velocity=dt>0?movement/dt:0;if(Math.abs(dx)<.002)player=target}
nextFruit-=dt;if(nextFruit<=0)spawn();const keep=[];
for(const f of fruits){f.age+=dt;if(f.age<f.duration){keep.push(f);continue}
if(Math.abs(f.x-player)<=catchRadius()){score++;newBest();tone("catch");burst(f.x,basketY,true);$("feedback").textContent="Отлично! +1"}
else{lives--;flash=.3;tone("miss");missed.push({x:f.x,y:basketY,vy:.40,rot:f.phase+f.rot,t:0});$("feedback").textContent="Мандарин упал"}
feedbackT=.75;hud();if(lives===0){end();break}
}
if(state==="playing")fruits=keep;missed=missed.filter(m=>{m.t+=dt;m.y+=m.vy*dt;m.vy+=dt*1.1;if(m.y>=.96){burst(m.x,.96,false);return false}return true});particles=particles.filter(p=>{p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=.27*dt;return p.t<.65});
}
function cover(img){const sw=img.naturalWidth,sh=img.naturalHeight,scale=Math.max(W/sw,H/sh),dw=sw*scale,dh=sh*scale;ctx.drawImage(img,(W-dw)/2,(H-dh)/2,dw,dh)}
function oval(x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
function fruit(x,y,r,rot=0,moving=false){ctx.save();ctx.translate(x,y);ctx.rotate(rot);if(moving){oval(0,0,r+3,r*.94+3,"#fff4cabc");ctx.shadowColor="#7d371b80";ctx.shadowBlur=5}const g=ctx.createRadialGradient(-r*.36,-r*.42,r*.04,0,0,r*1.15);g.addColorStop(0,"#ffdf89");g.addColorStop(.24,"#ffb542");g.addColorStop(.7,"#f18019");g.addColorStop(1,"#a94b0b");oval(0,0,r,r*.94,g);ctx.shadowBlur=0;ctx.strokeStyle="#b95d12";ctx.lineWidth=1.1;ctx.beginPath();ctx.ellipse(0,0,r,r*.94,0,0,Math.PI*2);ctx.stroke();oval(-r*.33,-r*.38,r*.20,r*.11,"#ffdf9a88");for(let i=0;i<8;i++){const a=i*2.39,d=r*(.26+(i%3)*.20);oval(Math.cos(a)*d,Math.sin(a)*d,1.1,1.1,"#c9691560")}ctx.fillStyle="#315b39";ctx.beginPath();ctx.ellipse(r*.26,-r*.93,r*.42,r*.15,-.48,0,Math.PI*2);ctx.fill();ctx.strokeStyle="#65421f";ctx.beginPath();ctx.moveTo(0,-r*.84);ctx.lineTo(0,-r*1.1);ctx.stroke();ctx.restore()}
function fallbackCharacter(x,y,h){ctx.save();ctx.translate(x,y);ctx.scale(h/240,h/240);oval(0,-113,61,90,"#173e64");oval(0,-170,63,53,"#bd7139");oval(-48,-202,15,19,"#a66232");oval(43,-202,15,19,"#a66232");oval(-18,-171,5,6,"#211a15");oval(18,-171,5,6,"#211a15");oval(0,-156,10,7,"#38261f");oval(0,-215,60,24,"#1f5a9c");oval(0,-206,62,12,"#f2f5ee");oval(-24,-12,28,12,"#245f9f");oval(24,-12,28,12,"#245f9f");ctx.fillStyle="#9f632f";ctx.fillRect(-39,-104,78,43);ctx.strokeStyle="#593b1d";ctx.lineWidth=4;ctx.strokeRect(-39,-104,78,43);ctx.restore()}
function draw(t){ctx.clearRect(0,0,W,H);const backdrop=narrow.matches&&bgMobile.complete&&bgMobile.naturalWidth?bgMobile:bg;if(backdrop.complete&&backdrop.naturalWidth)cover(backdrop);else{const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,"#73abd2");g.addColorStop(1,"#eff8ff");ctx.fillStyle=g;ctx.fillRect(0,0,W,H)}
if(!reduced){for(const s of snow){oval(s.x*W,((s.y+t*.001*s.s)%1)*H,s.r,s.r,"rgba(255,255,255,"+s.a+")")}}
const x=player*W,h=H*(narrow.matches?.57:.55),bottom=H*.981,bob=!reduced&&state==="playing"?Math.sin(t*.012)*Math.min(3,Math.abs(velocity)*4):0;
oval(x,bottom-5,H*.115,H*.017,"#203b5770");
if(sprite.complete&&sprite.naturalWidth){const sw=sprite.naturalWidth,sh=sprite.naturalHeight,w=h*sw/sh;ctx.drawImage(sprite,x-w/2,bottom-h+bob,w,h)}else fallbackCharacter(x,bottom,h);
// The open basket and incoming mandarins are foreground layers.
// Show the collected fruit tucked inside the basket, clipped at its front rim.
if(score>0){
 const cy=basketY*H,basketWidth=h*.25,r=h*.049,count=Math.min(3,score),spacing=h*.057;
 ctx.save();ctx.beginPath();ctx.rect(x-basketWidth/2,cy-r*2.5,basketWidth, r*2.5+h*.012);ctx.clip();
 for(let i=0;i<count;i++)fruit(x+(i-(count-1)/2)*spacing,cy-r*.32,r,(i-1)*.32);
 ctx.restore();
}
for(const f of fruits){const p=Math.min(1,f.age/f.duration),y=(-.09+(basketY+.09)*p)*H;fruit(f.x*W,y,Math.max(15,H*.034),f.phase+p*f.rot,true)}
for(const m of missed){ctx.globalAlpha=Math.max(.4,1-m.t*.6);fruit(m.x*W,m.y*H,Math.max(15,H*.034),m.rot+m.t*3,true);ctx.globalAlpha=1}
for(const p of particles){ctx.globalAlpha=Math.max(0,1-p.t/.65);oval(p.x*W,p.y*H,3.3,3.3,p.ok?"#ffbb40":"#fff");ctx.globalAlpha=1}
if(flash>0){ctx.fillStyle="rgba(255,111,66,"+flash*.25+")";ctx.fillRect(0,0,W,H)}
}
function frame(t){let dt=lastTime?Math.min(.045,(t-lastTime)/1000):0;lastTime=t;step(dt);draw(t);requestAnimationFrame(frame)}
updateSound();hud();requestAnimationFrame(frame);
