{
const cv=document.getElementById('c');let ctx=cv.getContext('2d'); // swapped briefly to draw card portraits
const W=800,H=450,GROUND=352,S=1.22;
const overlay=document.getElementById('overlay'),controls=document.getElementById('controls');
const isTouch=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
if(!isTouch)controls.style.display='none';

function resize(){
  const vw=innerWidth,vh=innerHeight,portrait=vh>vw;
  const availH=(isTouch&&portrait)?vh-255:vh;
  const s=Math.min(vw/W,availH/H);
  const dpr=Math.min(devicePixelRatio||1,2);
  cv.style.width=W*s+'px';cv.style.height=H*s+'px';
  cv.style.left=(vw-W*s)/2+'px';
  cv.style.top=(isTouch&&portrait)?Math.max(0,(availH-H*s)/2)+'px':(vh-H*s)/2+'px';
  cv.width=Math.round(W*s*dpr);cv.height=Math.round(H*s*dpr);
  ctx.setTransform(W*s*dpr/W,0,0,H*s*dpr/H,0,0);
}
addEventListener('resize',resize);resize();
/* ---------- settings (saved on this device) ---------- */
const SET={bright:100,vol:80,shake:true,rumble:true,fighter:0,pixel:true};
try{Object.assign(SET,JSON.parse(localStorage.getItem('pf-settings')||'{}'))}catch(e){}
function saveSet(){try{localStorage.setItem('pf-settings',JSON.stringify(SET))}catch(e){}}
function applySet(){cv.style.filter=SET.bright===100?'':'brightness('+SET.bright/100+')'}
applySet();

/* ---------- sound ---------- */
let ac=null,noiseBuf=null;
function initAudio(){
  if(ac)return;
  try{
    ac=new (window.AudioContext||window.webkitAudioContext)();
    noiseBuf=ac.createBuffer(1,ac.sampleRate*0.3,ac.sampleRate);
    const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  }catch(e){ac=null}
}
function tone(type,f1,f2,dur,vol){
  vol*=SET.vol/100;
  const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
  o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  o.connect(g).connect(ac.destination);o.start(t);o.stop(t+dur);
}
function noise(dur,vol,freq){
  vol*=SET.vol/100;
  const t=ac.currentTime,s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
  s.buffer=noiseBuf;f.type='bandpass';f.frequency.value=freq;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
  s.connect(f).connect(g).connect(ac.destination);s.start(t);s.stop(t+dur);
}
function sfx(k){
  if(!ac||SET.vol<=0)return;
  try{
    if(k==='whoosh')noise(0.12,0.25,900);
    if(k==='hit'){tone('square',220,50,0.18,0.25);noise(0.15,0.5,1800)}
    if(k==='bell'){tone('sine',1320,1300,0.6,0.25);tone('sine',880,870,0.6,0.15)}
    if(k==='clash')tone('triangle',600,300,0.12,0.2);
    if(k==='win'){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>{try{tone('square',f,f,0.18,0.12)}catch(e){}},i*120))}
  }catch(e){}
}

/* ---------- input: forward / back only ---------- */
const keys={},BUF0={punch:0,kick:0,def:0,fake:0,blitz:0,head:0,step:0,lbf:0,hbf:0,back:0,dbf:0,fakeP:0,fakeK:0,fin:0};
// buf: the button presses waiting for Blue (or for you online). buf2: player 2's, in a 2-player match on one screen
let buf=BUF0;const buf2=Object.assign({},BUF0);
function tickBuf(b){for(const k in b)if(b[k]>0)b[k]--}
addEventListener('keydown',e=>{
  initAudio();
  keys[e.code]=true;
  if(e.code==='KeyW')buf.punch=8;
  if(e.code==='KeyE')buf.blitz=8;
  if(e.code==='KeyD')buf.kick=8;
  if(e.code==='KeyF')buf.head=8;
  if(e.code==='KeyA')buf.def=8;
  if(e.code==='KeyQ')buf.step=8;
  if(e.code==='KeyG')buf.fin=8;
  if(e.code==='KeyR'){if(keys.ShiftRight)buf.dbf=8;else if(e.shiftKey)buf.hbf=8;else buf.lbf=8}
  if(e.code==='ShiftRight'&&!e.repeat)buf.back=8;
  if(e.code==='Digit1'||e.code==='Numpad1')buf.fake=4;
  if(e.code.startsWith('Arrow')||e.code==='Space')e.preventDefault();
});
addEventListener('keyup',e=>{keys[e.code]=false});
function bindBtn(id,k){
  const el=document.getElementById(id);
  el.addEventListener('pointerdown',e=>{initAudio();buf[k]=8;el.classList.add('on');e.preventDefault()});
  const off=()=>el.classList.remove('on');
  el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off);el.addEventListener('pointerleave',off);
}
bindBtn('blitzBtn','blitz');
// FINISHER button: only shows on the phone while your finisher is ready
{
  const b=document.createElement('div');b.className='btn';b.id='finBtn';
  b.innerHTML='FINISH<small>+5</small>';
  b.style.cssText='right:172px;bottom:166px;width:72px;height:72px;font-size:11px;display:none;border-color:#ffd25a;background:radial-gradient(circle at 35% 30%,#ffe9a0,#d99a00);color:#3a1d00;text-shadow:none';
  controls.appendChild(b);bindBtn('finBtn','fin');
}
// double tap = fake. A single tap waits a moment (DT ms) to see if a second tap follows.
const DT=170,tapWait={punch:null,kick:null};
function tapOrDouble(k){
  if(tapWait[k]){clearTimeout(tapWait[k]);tapWait[k]=null;buf[k]=8;buf.fake=4;return}
  tapWait[k]=setTimeout(()=>{tapWait[k]=null;buf[k]=8},DT);
}
{
  const el=document.getElementById('punchBtn');
  el.addEventListener('pointerdown',e=>{initAudio();tapOrDouble('punch');el.classList.add('on');e.preventDefault()});
  const off=()=>el.classList.remove('on');
  el.addEventListener('pointerup',off);el.addEventListener('pointercancel',off);el.addEventListener('pointerleave',off);
}
function makeStick(id,onMove,onEnd){
  const el=document.getElementById(id),kn=el.querySelector('.knob');let pid=null;
  const mv=e=>{
    const r=el.getBoundingClientRect();let dx=(e.clientX-r.left-r.width/2)/(r.width/2),dy=(e.clientY-r.top-r.height/2)/(r.height/2);
    const m=Math.hypot(dx,dy);if(m>1){dx/=m;dy/=m}
    kn.style.transform=`translate(${dx*40}px,${dy*40}px)`;onMove(dx,dy);
  };
  el.addEventListener('pointerdown',e=>{initAudio();pid=e.pointerId;try{el.setPointerCapture(pid)}catch(_){}mv(e);e.preventDefault()});
  el.addEventListener('pointermove',e=>{if(e.pointerId===pid)mv(e)});
  const end=e=>{if(e.pointerId!==pid)return;pid=null;kn.style.transform='';onEnd()};
  el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end);
}
const stick={x:0};
makeStick('moveStick',(dx)=>{stick.x=Math.abs(dx)<0.25?0:Math.max(-1,Math.min(1,dx*1.4))},()=>{stick.x=0});
// kick stick: push forward = side kick (double flick = kick fake), up = head kick, back = defensive kick
let kickArmed=true;
makeStick('kickStick',(dx,dy)=>{
  const m=Math.hypot(dx,dy);
  if(m<0.3){kickArmed=true;return}
  if(!kickArmed||m<0.55)return;
  kickArmed=false;
  const me=mode==='guest'?CPU:P1,fwd=me?me.facing:1;
  if(dy<-0.5&&Math.abs(dy)>Math.abs(dx))buf.head=8;
  else if(Math.sign(dx)===fwd)tapOrDouble('kick');
  else buf.def=8;
},()=>{kickArmed=true});
document.addEventListener('contextmenu',e=>e.preventDefault());
function pressHeld(){return !!(keys.ShiftLeft||pad.press)} // right Shift is the jump back
function readMove(){
  let x=0;
  if(keys.ArrowLeft)x-=1;
  if(keys.ArrowRight)x+=1;
  x+=stick.x+pad.x;
  return Math.max(-1,Math.min(1,x));
}
/* ---------- game controller (Xbox / PlayStation, standard layout) ----------
   left stick or d-pad: move · right stick: forward side kick, up head kick, back defensive kick
   A/✕ reverse punch · B/○ blitz · X/□ side kick · Y/△ head kick · RB/R1 defensive kick
   hold LB/L1 while punching or side-kicking to fake · Start/Options: start or rematch */
const newPad=()=>({x:0,prev:[],armed:true,on:false,press:false,pT:[],pUsed:[],pPend:new Set(),pf:0});
const pad=newPad(),pad2=newPad(); // pad2: the second controller, Red in a 2-player match
let local2p=false,padCount=0; // 2 players on one screen
// controller buttons can be changed in Settings -> Controller buttons (saved on this device).
// Every move can be one button or a combination pressed together (e.g. RB + B).
const PADNAME={0:'A',1:'B',2:'X',3:'Y',4:'LB',5:'RB',6:'LT',7:'RT',8:'View',9:'Menu',10:'L3',11:'R3',12:'D-pad up',13:'D-pad down',14:'D-pad left',15:'D-pad right',16:'Xbox'};
const padName=i=>PADNAME[i]||'Button '+i;
const comboName=c=>c&&c.length?c.map(padName).join(' + '):'Not set';
const PADDEF={punch:[0],blitz:[1],kick:[2],head:[3],def:[5],fakeP:[4,0],fakeK:[4,2],press:[6],step:[7],lbf:[12],hbf:[13],back:[11],dbf:[10],fin:[4,5]};
const PADACT=[['punch','Reverse punch'],['blitz','Blitz'],['kick','Side kick'],['head','Head kick'],['def','Defensive side kick'],['fakeP','Punch fake'],['fakeK','Kick fake'],['press','Press (hold)'],['step','Step in'],['lbf','Backfist to body'],['hbf','Backfist to head'],['back','Jump back'],['dbf','Defensive backfist'],['fin','Finisher']];
const PADMAP={};
for(const k in PADDEF){const v=SET.pad2&&SET.pad2[k];PADMAP[k]=Array.isArray(v)?v.filter(n=>Number.isInteger(n)&&n>=0&&n<32):PADDEF[k].slice()}
let padWait=null,padRec=[]; // move being recorded, and the buttons pressed so far
const sameCombo=(a,b)=>a.length===b.length&&a.every(x=>b.includes(x));
function savePad(){SET.pad2={};for(const k in PADMAP)SET.pad2[k]=PADMAP[k].slice();saveSet()}
// a menu page counts only while the menu is on screen (after the VS screen it stays in the page, hidden, during the fight)
const onPage=id=>!!document.getElementById(id)&&!overlay.classList.contains('hide');
// the gamepads the browser can see right now, in order (controller 1, controller 2)
function connectedPads(){const out=[];try{const all=navigator.getGamepads?navigator.getGamepads():[];for(const g of all)if(g&&g.connected)out.push(g)}catch(e){}return out}
// one controller's moves: sticks, d-pad, buttons and combinations -> that player's button buffer
function padInput(gp,st,b,me){
  st.pf++;
  const B=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),press=i=>B(i)&&!st.prev[i];
  const NB=gp.buttons.length,ax=gp.axes[0]||0;
  // d-pad left/right move the fighter, unless the player gave them to a move
  const used=i=>Object.values(PADMAP).some(c=>c.includes(i));
  st.x=(Math.abs(ax)>0.25?ax:0)+(B(14)&&!used(14)?-1:0)+(B(15)&&!used(15)?1:0);
  const pc=PADMAP.press;st.press=pc.length>0&&pc.every(B);
  let any=false;const fire=k=>{if(k!=='press'){b[k]=8;any=true}};
  for(let i=0;i<NB;i++)if(press(i)){st.pT[i]=st.pf;st.pUsed[i]=false;st.pPend.add(i)}
  // combinations first (bigger ones win): all their buttons down, pressed close together
  const combos=Object.keys(PADMAP).filter(k=>PADMAP[k].length>1).sort((x,y)=>PADMAP[y].length-PADMAP[x].length);
  for(const k of combos){
    const c=PADMAP[k];
    if(c.every(B)&&c.every(n=>!st.pUsed[n]&&st.pf-(st.pT[n]||-99)<=8)){fire(k);c.forEach(n=>{st.pUsed[n]=true;st.pPend.delete(n)})}
  }
  // single buttons: fire at once, or after a short wait if the button is also part of a combination
  for(const i of[...st.pPend]){
    const inCombo=combos.some(k=>PADMAP[k].includes(i));
    if(!inCombo||st.pf-st.pT[i]>=5||!B(i)){
      st.pPend.delete(i);
      if(!st.pUsed[i]){st.pUsed[i]=true;for(const k in PADMAP)if(PADMAP[k].length===1&&PADMAP[k][0]===i)fire(k)}
    }
  }
  if(any)initAudio();
  // right stick works like the phone's kick stick
  const rx=gp.axes[2]||0,ry=gp.axes[3]||0,m=Math.hypot(rx,ry);
  if(m<0.3)st.armed=true;
  else if(st.armed&&m>0.6){
    st.armed=false;
    const fwd=me?me.facing:1;
    if(ry<-0.5&&Math.abs(ry)>Math.abs(rx))b.head=8;
    else if(Math.sign(rx)===fwd)b.kick=8;
    else b.def=8;
  }
}
// menus: either controller can move through the fighter select and start the match
function padMenu(gp,st){
  const B=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),press=i=>B(i)&&!st.prev[i],ax=gp.axes[0]||0;
  if(onPage('vsPage')&&(press(0)||press(9))){vsGo();return}
  if(onPage('selPage')){
    if(Math.abs(ax)<0.3)st.selArmed=true;
    if(press(14)||(st.selArmed&&ax<-0.6)){st.selArmed=false;selMove(-1)}
    else if(press(15)||(st.selArmed&&ax>0.6)){st.selArmed=false;selMove(1)}
    else if(press(0)||press(9))selPick(sel.cur);
    else if(press(1))selBack();
    return;
  }
  if(press(9)&&!document.getElementById('padmapPage')){
    if(state==='menu'&&!mroom)showSelect(diffKey);
    else if(state==='end'&&mode==='cpu')newGame(diffKey);
    else if(state==='end'&&mode==='host'&&findPeer('guest'))startOnlineMatch();
  }
}
function pollPad(){
  const gps=connectedPads(),gp=gps[0]||null,gp2=gps[1]||null;
  const was=pad.on,wasN=padCount;pad.on=!!gp;pad.id=gp?gp.id:'';pad2.on=!!gp2;padCount=gps.length;
  if(was!==pad.on||wasN!==padCount)padStatus();
  if(!gp2){pad2.x=0;pad2.press=false}
  if(!gp){pad.x=0;pad.press=false;return}
  const B=i=>!!(gp.buttons[i]&&gp.buttons[i].pressed),press=i=>B(i)&&!pad.prev[i];
  const NB=gp.buttons.length,anyDown=()=>{for(let i=0;i<NB;i++)if(B(i))return true;return false};
  const lt=document.getElementById('padLive');
  if(padWait){ // recording: collect every button pressed, save when all are let go
    for(let i=0;i<NB;i++)if(press(i)&&!padRec.includes(i))padRec.push(i);
    if(lt)lt.textContent=padRec.length?'Recording: '+comboName(padRec)+' (let go to save)':'Press one button, or hold several together…';
    if(padRec.length&&!anyDown()){
      for(const k in PADMAP)if(k!==padWait&&sameCombo(PADMAP[k],padRec))PADMAP[k]=[]; // one move per combination
      PADMAP[padWait]=padRec.slice();savePad();padWait=null;padRec=[];
      if(document.getElementById('padmapPage'))showPadMap();
    }
    pad.prev=gp.buttons.map(b=>b.pressed);return;
  }
  // controller 1 is Blue (Red when you joined a match online); controller 2 is Red in a 2-player match
  padInput(gp,pad,buf,mode==='guest'?CPU:P1);
  if(gp2&&local2p)padInput(gp2,pad2,buf2,CPU);
  padMenu(gp,pad);if(gp2)padMenu(gp2,pad2);
  // live button test on the Controller buttons page
  if(lt){const down=[];gp.buttons.forEach((b,i)=>{if(b.pressed)down.push(padName(i))});lt.textContent=down.length?'Pressing: '+down.join(' + '):'Press any button to test it.'}
  pad.prev=gp.buttons.map(b=>b.pressed);
  if(gp2)pad2.prev=gp2.buttons.map(b=>b.pressed);
}
function padStatus(){
  const el=document.getElementById('padMsg');
  if(el){el.classList.toggle('blink',pad.on);el.textContent=padCount>=2?'2 CONTROLLERS · PRESS START':pad.on?'PRESS START':(isTouch?'':'Got a game controller? Plug it in and press any button.')}
  const s=document.getElementById('padStat');
  if(s){s.textContent=pad.on?'Connected: '+pad.id+(padCount>=2?' (and '+(padCount-1)+' more)':''):'No controller found. Plug it in, then press any button on it.';s.style.color=pad.on?'#7be3a0':'#ff9d8a'}
}
function rumble(){
  if(!SET.rumble)return;
  try{const all=navigator.getGamepads?navigator.getGamepads():[];for(const g of all)if(g&&g.vibrationActuator){g.vibrationActuator.playEffect('dual-rumble',{duration:140,strongMagnitude:0.6,weakMagnitude:0.4}).catch(()=>{});break}}catch(e){}
}
addEventListener('gamepadconnected',()=>{pad.on=true;padStatus()});addEventListener('gamepaddisconnected',()=>{setTimeout(padStatus,50)});

/* ---------- moves & poses ----------
   Fighters stand side-on (bladed stance): chest toward the camera, lead shoulder toward the opponent.
   Reverse punch: rear hand fires straight to head height, hips and shoulders rotate square,
   rear heel turns out, lead hand comes back to guard the chin, then the punch snaps back.
   Side kick: knee chambers up, support foot pivots so the heel points at the target,
   hip turns over and the leg drives out sideways with the foot blade, body leans away. */
const MOVES={
  // active = steps 1-2 (2 x stepLen); recovery = steps 3-4 + 6 frames to settle
  punch:{name:'REVERSE PUNCH',startup:6,active:16,recovery:22,stepLen:8,reach:138,pts:1,lunge:3.5,hy:104,feintBoost:0.15},
  head:{name:'SIDE KICK TO HEAD',startup:13,active:7,recovery:20,reach:132,pts:2,lunge:2,hy:120},
  kick:{name:'SIDE KICK TO BODY',startup:10,active:8,recovery:18,reach:138,pts:1,lunge:2.2,hy:76},
  // defensive side kick: lean back and kick with the front leg while moving away,
  // plant that leg behind the rear foot, then switch back to the normal stance
  // feints: look like the start of the real move, can't score
  // blitz: drop low, drive straight forward, backfist in the air, rear punch still in the air, land.
  // active the whole time in the air: backfist reach first, then the longer rear punch
  // bfReach = reach of the backfist part (first frames), reach = the rear punch after it
  blitz:{name:'BLITZ',startup:8,active:12,recovery:24,reach:150,bfReach:142,pts:1,lunge:7,hy:116,feintBoost:0.1},
  // punch fake: a short step forward, front foot then back foot the same distance, lead hand rises.
  // a reverse punch (15%) or blitz (10%) thrown before he's settled back into stance gets a boost (see scaledMove)
  fakeP:{name:'PUNCH FAKE',startup:6,active:2,recovery:10,reach:0,pts:0,lunge:0,step:16,fake:'punch'},
  fakeK:{name:'KICK FAKE',startup:5,active:2,recovery:9,reach:0,pts:0,lunge:0,fake:'kick'},
  // press: lead leg stays up off the mat while he skips forward; kicks fire straight from the raised leg
  // the leg snaps back to the chamber quickly so a reverse punch can't fit cleanly between two press kicks
  pkick:{name:'PRESS SIDE KICK',startup:4,active:8,recovery:4,reach:138,pts:1,lunge:2.4,hy:76,press:1},
  phead:{name:'PRESS HEAD KICK',startup:6,active:7,recovery:5,reach:132,pts:2,lunge:2.4,hy:120,press:1},
  pdown:{name:'',startup:0,active:0,recovery:8,reach:0,pts:0,lunge:0,noHit:1},
  // step in: a quick low jump forward with a backfist in the air (1 pt); a side kick to the body passes under him
  step:{name:'STEP IN BACKFIST',startup:6,active:9,recovery:10,reach:118,pts:1,lunge:4.5,hy:116},
  def:{name:'DEFENSIVE SIDE KICK',startup:8,active:7,recovery:28,reach:146,pts:1,lunge:-1.5,hy:76},
  // deep step with the lead leg (back foot stays put), body dips under head strikes, backfist to the body
  lbf:{name:'BACKFIST TO BODY',startup:7,active:6,recovery:14,reach:132,pts:1,step:24,hy:78},
  // same deep step, very quick backfist to the head
  hbf:{name:'BACKFIST TO HEAD',startup:4,active:5,recovery:12,reach:126,pts:1,step:24,hy:112},
  // big jump back off both legs, waist pulled back in the air, land in stance; a reverse punch misses him in the air
  back:{name:'JUMP BACK',startup:2,active:14,recovery:8,reach:0,pts:0,noHit:1},
  // same jump back with a backfist to the head while still in the air
  dbf:{name:'DEFENSIVE BACKFIST',startup:6,active:9,recovery:9,reach:150,pts:1,hy:112},
  // FINISHER (Konstantinos): jump spinning back kick to the head. Unlocked by a 3-point streak, worth 5.
  // Landed in its first frames on an opponent who is close and coming forward: K.O., he wins the match.
  fin:{name:'JUMP SPINNING BACK KICK',startup:16,active:6,recovery:22,reach:150,pts:5,lunge:2.6,hy:120,fin:1},
  // FINISHER (Miltiadis): spinning back sweep. He spins round low and the BACK leg hooks the opponent's foot.
  // Low, so ducking doesn't help; jumping (step in, jump back, blitz in the air) does. Same K.O. rule.
  // Timed while the opponent is kicking (standing on one leg), it takes the standing leg and beats the kick;
  // it also takes him down mid reverse punch or blitz. At the edge of its range (reach to frontReach) it only
  // hooks his front leg: he still goes down and it scores, but it can't be a K.O.
  sweep:{name:'SPINNING SWEEP',startup:10,active:7,recovery:16,reach:128,frontReach:152,pts:5,lunge:1.5,hy:8,fin:1},
  // FINISHER (Elena): spinning hook kick. She spins round and the back heel whips across at head height.
  // It reaches any head, whatever her flexibility. Landing together with any kick except the defensive side kick,
  // it wins (counter); the defensive side kick leans away from it and beats it.
  hook:{name:'SPINNING HOOK KICK',startup:14,active:6,recovery:20,reach:148,pts:5,lunge:2.2,hy:120,fin:1},
  // FINISHER (Prodromos): jump spinning back kick to the body. Like Konstantinos's, he jumps and spins in the air, but the
  // heel drives into the stomach. Body height, so ducking doesn't help; in the air, a sweep can't catch him.
  // Clean (landed at full extension, the opponent not backing away from it): K.O., he crumbles and curls up on the mat.
  sbk:{name:'JUMP SPINNING BACK KICK TO BODY',startup:15,active:6,recovery:22,reach:146,pts:5,lunge:2.6,hy:78,fin:1}
};
// the reverse punch is always the quicker of the two, the blitz always reaches further (both parts of it)
if(MOVES.blitz.reach<=MOVES.punch.reach)MOVES.blitz.reach=MOVES.punch.reach+12;
if(MOVES.blitz.bfReach<=MOVES.punch.reach)MOVES.blitz.bfReach=MOVES.punch.reach+4;
// which move each finisher is, and how its K.O. ends
const FIN_MOVE={jsbk:'fin',sweep:'sweep',hook:'hook',sbk:'sbk'};
const finMove=f=>{const g=fighterRec(f);return g&&FIN_MOVE[g.finisher]||'fin'};
// finisher key poses. air and kick are drawn turned around (his back to the opponent), so in these two
// the kicking leg (bk/bf) reaches to the LEFT (negative x), toward the opponent
const FIN_POSE={
  // wind up: sinks, rear shoulder turns away, looks back over it
  wind:{hip:[-4,-50],hw:5,sh:[-14,-92],sw:11,hd:[-8,-110],
    fk:[30,-24],ff:[44,0],ffa:0,ffl:12,bk:[-30,-24],bf:[-42,0],bfa:0,bfl:7,
    le:[6,-90],lf:[18,-104],re:[-24,-86],rf:[-12,-104]},
  // in the air mid-spin, knees tucked, hands up
  air:{hip:[0,-80],hw:5,sh:[4,-118],sw:11,hd:[8,-134],
    fk:[18,-60],ff:[8,-38],ffa:0.4,ffl:11,bk:[-14,-58],bf:[-24,-36],bfa:0.4,bfl:9,
    le:[16,-108],lf:[22,-122],re:[-10,-104],rf:[0,-120]},
  // back kick: body leans away, heel drives back to head height, support leg tucked under
  kick:{hip:[6,-82],hw:4,sh:[34,-96],sw:11,hd:[44,-104],
    fk:[22,-56],ff:[10,-36],ffa:0.6,ffl:11,bk:[-38,-100],bf:[-86,-118],bfa:1.8,bfl:10,
    le:[20,-104],lf:[28,-118],re:[10,-96],rf:[20,-112]}
};
// spinning back sweep. wind faces the opponent; spin and hit are drawn turned round (back to him),
// so there the sweeping BACK leg (bk/bf) reaches to the LEFT (negative x), toward the opponent
const SWEEP_POSE={
  // sinks low, rear shoulder turns away, looks back over it
  wind:{hip:[-4,-48],hw:5,sh:[-16,-88],sw:11,hd:[-10,-106],
    fk:[30,-24],ff:[44,0],ffa:0,ffl:12,bk:[-30,-22],bf:[-42,0],bfa:0,bfl:7,
    le:[4,-86],lf:[16,-100],re:[-26,-82],rf:[-14,-100]},
  // turned round, crouched on the lead leg, back leg starting to swing out low
  spin:{hip:[2,-42],hw:5,sh:[16,-80],sw:11,hd:[24,-96],
    fk:[24,-26],ff:[12,0],ffa:0,ffl:12,bk:[-22,-22],bf:[-50,-4],bfa:3.0,bfl:8,
    le:[26,-66],lf:[38,-78],re:[8,-70],rf:[20,-84]},
  // the sweep: body leans away and low, a hand down toward the mat, back heel hooks along the floor
  hit:{hip:[8,-42],hw:4,sh:[34,-72],sw:10,hd:[46,-82],
    fk:[20,-26],ff:[10,0],ffa:0,ffl:12,bk:[-40,-22],bf:[-94,-6],bfa:3.1,bfl:9,
    le:[44,-50],lf:[52,-28],re:[28,-58],rf:[38,-36]}
};
// spinning hook kick. wind faces the opponent; spin and hit are drawn turned round (back to him),
// so there the kicking BACK leg (bk/bf) reaches to the LEFT (negative x), toward the opponent
const HOOK_POSE={
  // turns the lead foot out, rear shoulder winds away, looks back over it
  wind:{hip:[-2,-54],hw:5,sh:[-14,-96],sw:11,hd:[-8,-114],
    fk:[30,-26],ff:[42,0],ffa:0,ffl:12,bk:[-30,-26],bf:[-42,0],bfa:0,bfl:7,
    le:[6,-92],lf:[18,-106],re:[-24,-88],rf:[-12,-106]},
  // turned round on the support leg, kicking leg rising straight out behind
  spin:{hip:[4,-62],hw:5,sh:[22,-98],sw:11,hd:[30,-112],
    fk:[16,-30],ff:[10,0],ffa:0,ffl:12,bk:[-34,-74],bf:[-70,-92],bfa:1.2,bfl:9,
    le:[30,-98],lf:[40,-112],re:[12,-92],rf:[22,-108]},
  // the hook: body leans away, the heel whips across at head height
  hit:{hip:[6,-66],hw:4,sh:[32,-94],sw:10,hd:[42,-104],
    fk:[16,-32],ff:[10,0],ffa:0,ffl:12,bk:[-40,-102],bf:[-86,-124],bfa:2.0,bfl:10,
    le:[36,-100],lf:[46,-114],re:[18,-92],rf:[28,-108]}
};
// jump spinning back kick to the body. wind faces the opponent; spin (in the air) and hit are drawn turned round
// (back to him), so there the kicking BACK leg (bk/bf) reaches to the LEFT (negative x), toward the opponent.
// He is off the mat for spin and hit, so the heel at about -60 here lands at stomach height
const SBK_POSE={
  // sinks to jump, rear shoulder turns away, looks back over it
  wind:{hip:[-4,-50],hw:5,sh:[-14,-92],sw:11,hd:[-8,-110],
    fk:[30,-24],ff:[44,0],ffa:0,ffl:12,bk:[-30,-24],bf:[-42,0],bfa:0,bfl:7,
    le:[6,-90],lf:[18,-104],re:[-24,-86],rf:[-12,-104]},
  // in the air mid-spin, knees tucked, hands up
  spin:{hip:[0,-80],hw:5,sh:[4,-118],sw:11,hd:[8,-134],
    fk:[18,-60],ff:[8,-38],ffa:0.4,ffl:11,bk:[-14,-58],bf:[-24,-36],bfa:0.4,bfl:9,
    le:[16,-108],lf:[22,-122],re:[-10,-104],rf:[0,-120]},
  // the kick: body leans away, the heel drives straight back into the stomach, the other leg tucked under
  hit:{hip:[6,-78],hw:4,sh:[34,-94],sw:11,hd:[44,-102],
    fk:[22,-52],ff:[10,-32],ffa:0.6,ffl:11,bk:[-40,-58],bf:[-90,-48],bfa:1.75,bfl:11,
    le:[20,-102],lf:[28,-116],re:[10,-94],rf:[20,-110]}
};
const POSE={
  // wide, low side-on stance
  stance:{hip:[0,-56],hw:6,sh:[-2,-100],sw:13,hd:[6,-118],
    fk:[34,-28],ff:[46,0],ffa:0,ffl:12,bk:[-32,-28],bf:[-44,0],bfa:0,bfl:7,
    le:[26,-88],lf:[38,-102],re:[-6,-84],rf:[6,-106]},
  // head kick: higher chamber, bigger lean back, foot drives out at head height
  hChamber:{hip:[-4,-66],hw:5,sh:[-18,-100],sw:12,hd:[-14,-118],
    fk:[22,-98],ff:[4,-78],ffa:1.4,ffl:11,bk:[-10,-30],bf:[-14,0],bfa:1.6,bfl:8,
    le:[6,-92],lf:[16,-106],re:[-26,-90],rf:[-12,-112]},
  hKick:{hip:[0,-72],hw:4,sh:[-36,-86],sw:11,hd:[-50,-96],
    fk:[46,-100],ff:[92,-122],ffa:2.0,ffl:16,bk:[-4,-34],bf:[-12,0],bfa:3.14,bfl:11,
    le:[-16,-90],lf:[-6,-104],re:[-50,-74],rf:[-44,-92]},
  chamber:{hip:[-2,-62],hw:5,sh:[-12,-102],sw:12,hd:[-6,-120],
    fk:[22,-82],ff:[4,-64],ffa:1.4,ffl:11,bk:[-10,-30],bf:[-14,0],bfa:1.6,bfl:8,
    le:[12,-90],lf:[22,-104],re:[-20,-90],rf:[-6,-112]},
  kick:{hip:[2,-68],hw:4,sh:[-30,-94],sw:11,hd:[-42,-108],
    fk:[48,-72],ff:[96,-76],ffa:1.57,ffl:16,bk:[-4,-32],bf:[-12,0],bfa:3.14,bfl:11,
    le:[-10,-90],lf:[-2,-106],re:[-44,-80],rf:[-36,-100]},
  dLean:{hip:[-10,-64],hw:5,sh:[-34,-98],sw:12,hd:[-40,-114],
    fk:[10,-82],ff:[-6,-66],ffa:1.4,ffl:11,bk:[-16,-30],bf:[-20,0],bfa:1.6,bfl:8,
    le:[-14,-92],lf:[-2,-108],re:[-44,-86],rf:[-34,-104]},
  dKick:{hip:[-8,-70],hw:4,sh:[-46,-92],sw:11,hd:[-60,-102],
    fk:[48,-74],ff:[104,-74],ffa:1.57,ffl:16,bk:[-14,-34],bf:[-20,0],bfa:3.14,bfl:11,
    le:[-26,-96],lf:[-12,-108],re:[-60,-80],rf:[-52,-98]},
  // one big step: the kicking leg lands far behind the rear foot
  dPlant:{hip:[-14,-54],hw:5,sh:[-12,-98],sw:12,hd:[-4,-116],
    fk:[-44,-28],ff:[-70,0],ffa:0,ffl:9,bk:[14,-28],bf:[22,0],bfa:0,bfl:11,
    le:[10,-92],lf:[20,-106],re:[-12,-88],rf:[0,-110]},
  // blitz: big forward lean, body stays low and glides straight forward (never rises)
  bCrouch:{hip:[0,-48],hw:6,sh:[18,-88],sw:11,hd:[30,-100],
    fk:[36,-22],ff:[46,0],ffa:0,ffl:12,bk:[-30,-20],bf:[-46,0],bfa:0,bfl:8,
    le:[36,-84],lf:[46,-98],re:[12,-78],rf:[24,-96]},
  bBack:{hip:[6,-48],hw:4,sh:[42,-80],sw:8,hd:[56,-90],
    fk:[27,-30],ff:[-15,-10],ffa:0.2,ffl:12,bk:[-24,-28],bf:[-52,-18],bfa:-0.4,bfl:10,
    le:[62,-92],lf:[92,-96],re:[36,-74],rf:[50,-90]},
  bPunch:{hip:[8,-46],hw:3,sh:[46,-74],sw:5,hd:[62,-84],
    fk:[26,-27],ff:[14,-8],ffa:0.2,ffl:12,bk:[-26,-26],bf:[-58,-16],bfa:-0.4,bfl:10,
    le:[66,-92],lf:[60,-114],re:[78,-96],rf:[110,-112]},
  // punch fake: front foot has stepped, back foot still behind (halfway through the step)
  fakeA:{hip:[4,-52],hw:6,sh:[8,-98],sw:12,hd:[16,-116],
    fk:[42,-28],ff:[54,0],ffa:0,ffl:12,bk:[-36,-26],bf:[-52,0],bfa:0,bfl:7,
    le:[40,-96],lf:[58,-110],re:[0,-84],rf:[12,-104]},
  // then the back foot follows the same distance; lead hand up diagonally forward
  fakeP:{hip:[4,-54],hw:6,sh:[8,-98],sw:12,hd:[16,-116],
    fk:[36,-28],ff:[46,0],ffa:0,ffl:12,bk:[-30,-28],bf:[-44,0],bfa:0,bfl:7,
    le:[44,-98],lf:[64,-114],re:[2,-84],rf:[14,-104]},
  // kick fake: lead leg lifts diagonally forward
  fakeK:{hip:[-2,-58],hw:6,sh:[-8,-100],sw:13,hd:[-2,-118],
    fk:[34,-62],ff:[54,-44],ffa:0.6,ffl:12,bk:[-28,-30],bf:[-40,0],bfa:0,bfl:7,
    le:[22,-90],lf:[34,-104],re:[-12,-84],rf:[0,-106]},
  stepAir:{hip:[6,-62],hw:6,sh:[10,-104],sw:12,hd:[18,-120],
    fk:[30,-48],ff:[22,-22],ffa:0.3,ffl:12,bk:[-18,-46],bf:[-34,-24],bfa:-0.3,bfl:9,
    le:[30,-92],lf:[40,-106],re:[0,-86],rf:[12,-108]},
  // backfist snapped out with the lead hand while he's in the air
  stepFist:{hip:[8,-62],hw:5,sh:[18,-100],sw:10,hd:[28,-116],
    fk:[30,-48],ff:[22,-22],ffa:0.3,ffl:12,bk:[-18,-46],bf:[-34,-24],bfa:-0.3,bfl:9,
    le:[52,-106],lf:[86,-112],re:[10,-88],rf:[24,-104]},
  // deep lead-leg step, back foot planted where it was, body dipped low
  lbf:{hip:[10,-40],hw:5,sh:[34,-76],sw:9,hd:[46,-90],
    fk:[50,-26],ff:[72,0],ffa:0,ffl:12,bk:[-34,-20],bf:[-68,0],bfa:0,bfl:7,
    le:[66,-72],lf:[100,-78],re:[32,-78],rf:[44,-94]},
  hbf:{hip:[10,-46],hw:5,sh:[28,-90],sw:10,hd:[40,-106],
    fk:[50,-28],ff:[72,0],ffa:0,ffl:12,bk:[-34,-22],bf:[-68,0],bfa:0,bfl:7,
    le:[62,-104],lf:[96,-112],re:[24,-86],rf:[36,-102]},
  // in the air going backwards: hips pulled back, legs tucked under him
  backAir:{hip:[-20,-64],hw:6,sh:[-3,-107],sw:12,hd:[6,-120],
    fk:[10,-42],ff:[16,-18],ffa:0.2,ffl:12,bk:[-15,-36],bf:[-1,-13],bfa:-0.2,bfl:8,
    le:[4,-84],lf:[-18,-98],re:[-33,-100],rf:[-40,-124]},
  dbfAir:{hip:[-18,-64],hw:5,sh:[0,-104],sw:10,hd:[10,-120],
    fk:[10,-42],ff:[16,-18],ffa:0.2,ffl:12,bk:[-36,-44],bf:[-46,-20],bfa:-0.2,bfl:8,
    le:[34,-88],lf:[65,-85],re:[-8,-90],rf:[4,-110]},
  // flat on his back on the mat (local +x is toward the man who put him there)
  down:{hip:[-8,-10],hw:4,sh:[-50,-14],sw:8,hd:[-72,-14],
    fk:[16,-26],ff:[40,-6],ffa:0.3,ffl:12,bk:[12,-20],bf:[34,-2],bfa:0.2,bfl:7,
    le:[-36,-32],lf:[-22,-24],re:[-62,-8],rf:[-44,-4]},
  // K.O. finale: kneeling over the swept opponent, rear fist cocked...
  mount:{hip:[0,-34],hw:6,sh:[10,-72],sw:11,hd:[18,-86],
    fk:[30,-18],ff:[46,0],ffa:0,ffl:12,bk:[-14,-4],bf:[-40,0],bfa:0,bfl:7,
    le:[30,-58],lf:[42,-48],re:[-14,-90],rf:[-4,-110]},
  // ...and driving it down
  gnp:{hip:[2,-32],hw:6,sh:[18,-64],sw:10,hd:[26,-76],
    fk:[30,-18],ff:[46,0],ffa:0,ffl:12,bk:[-14,-4],bf:[-40,0],bfa:0,bfl:7,
    le:[24,-56],lf:[34,-46],re:[30,-44],rf:[50,-20]},
  // winded by the back kick: curled up in a ball on his side, knees to chest, gloves over the stomach
  curl:{hip:[-2,-14],hw:5,sh:[-26,-28],sw:9,hd:[-38,-22],
    fk:[12,-32],ff:[-6,-22],ffa:0.8,ffl:11,bk:[8,-26],bf:[-10,-14],bfa:0.8,bfl:7,
    le:[-14,-34],lf:[-6,-30],re:[-18,-26],rf:[-8,-22]},
  // K.O. finale (Prodromos): knee up over the curled-up opponent...
  stompUp:{hip:[-2,-60],hw:5,sh:[-6,-104],sw:12,hd:[0,-122],
    fk:[24,-68],ff:[34,-46],ffa:0,ffl:12,bk:[-20,-30],bf:[-30,0],bfa:0,bfl:7,
    le:[18,-92],lf:[30,-106],re:[-14,-88],rf:[-2,-108]},
  // ...and the foot planted on him
  stompDown:{hip:[2,-56],hw:5,sh:[0,-102],sw:12,hd:[6,-120],
    fk:[26,-46],ff:[40,-24],ffa:0,ffl:12,bk:[-20,-28],bf:[-30,0],bfa:0,bfl:7,
    le:[24,-90],lf:[36,-104],re:[-10,-86],rf:[2,-106]},
  // after a win on points: standing at attention, side-on, feet together, arms straight down by the sides, fists closed
  attn:{hip:[0,-62],hw:5,sh:[1,-106],sw:9,hd:[3,-124],
    fk:[3,-31],ff:[5,0],ffa:0,ffl:12,bk:[-3,-31],bf:[-5,0],bfa:0,bfl:9,
    le:[10,-84],lf:[10,-60],re:[-7,-84],rf:[-7,-60]},
  // the bow (rei) to the opponent: bends forward from the hips, back straight, head down, arms hang straight, fists closed
  rei:{hip:[-4,-62],hw:5,sh:[21,-98],sw:9,hd:[32,-110],
    fk:[3,-31],ff:[5,0],ffa:0,ffl:12,bk:[-3,-31],bf:[-5,0],bfa:0,bfl:9,
    le:[29,-74],lf:[29,-53],re:[14,-84],rf:[14,-63]},
  // after a K.O.: the winner turns to face the camera, standing tall, feet apart, arms straight down,
  // fists closed at the sides (local +x is his left side on screen)
  front:{hip:[0,-62],hw:8,sh:[0,-106],sw:15,hd:[0,-124],
    fk:[9,-31],ff:[10,0],ffa:0,ffl:4,bk:[-9,-31],bf:[-10,0],bfa:3.14,bfl:4,
    le:[20,-85],lf:[21,-64],re:[-20,-85],rf:[-21,-64]},
  // ...and bows to the camera: the upper body leans toward us, so it looks shorter and the head drops in front of the chest
  frontBow:{hip:[0,-60],hw:8,sh:[0,-84],sw:15,hd:[0,-84],
    fk:[9,-30],ff:[10,0],ffa:0,ffl:4,bk:[-9,-30],bf:[-10,0],bfa:3.14,bfl:4,
    le:[19,-68],lf:[19,-50],re:[-19,-68],rf:[-19,-50]},
  // knocked out: dropped to one knee, hands down
  ko:{hip:[-10,-30],hw:6,sh:[-4,-68],sw:12,hd:[6,-80],
    fk:[26,-22],ff:[40,0],ffa:0,ffl:12,bk:[-26,-6],bf:[-50,0],bfa:0,bfl:7,
    le:[6,-44],lf:[14,-24],re:[-10,-44],rf:[-4,-24]},
  hurt:{hip:[-6,-58],hw:6,sh:[-18,-100],sw:12,hd:[-20,-117],
    fk:[28,-28],ff:[38,0],ffa:0,ffl:12,bk:[-34,-26],bf:[-48,0],bfa:0,bfl:7,
    le:[6,-86],lf:[14,-98],re:[-24,-86],rf:[-14,-100]}
};
/* reverse punch = low upper body + running legs, blended separately */
const UP={
  // drive-blitz: body leaning forward low, rear hand straight out, lead glove up high like a shield
  punch:{sh:[42,-78],sw:5,hd:[56,-90],le:[66,-100],lf:[58,-122],re:[74,-86],rf:[106,-88]},
  run:{sh:[36,-86],sw:7,hd:[50,-98],le:[52,-100],lf:[54,-116],re:[38,-88],rf:[52,-102]}
};
const LEG={
  // A: lead foot in front, rear leg stretched back.  B: rear foot steps through to the front.
  A:{hip:[8,-48],hw:3,fk:[44,-30],ff:[52,0],ffa:0,ffl:13,bk:[-20,-24],bf:[-48,-2],bfa:-0.3,bfl:11},
  B:{hip:[8,-50],hw:3,fk:[-6,-28],ff:[-34,-8],ffa:-0.4,ffl:12,bk:[34,-30],bf:[46,0],bfa:0,bfl:12}
};
const compose=(up,legs)=>Object.assign({},legs,up);
function mix(a,b,t){
  const o={};
  for(const k in a)o[k]=typeof a[k]==='number'?a[k]+(b[k]-a[k])*t:[a[k][0]+(b[k][0]-a[k][0])*t,a[k][1]+(b[k][1]-a[k][1])*t];
  return o;
}
const ease=t=>t<0?0:t>1?1:t*t*(3-2*t);

function makeFighter(x,team){
  return{x,facing:team==='blue'?1:-1,team,state:'idle',t:0,move:null,mk:'',hasHit:false,flash:0,walk:0,spd:1,ac:0,sta:100,staMax:100};
}
const SPX=3.4;
// tatami: 8 blocks across; at the fighters' line it runs from MAT_L to MAT_R
// 1 m = 89 px at the fighters' line; each tatami block is 1.2 x that, 7 blocks long
const M=89,T=M*1.2,MAT_L=400-3.5*T,MAT_R=400+3.5*T,XMIN=6,XMAX=794;
const START_L=400-T,START_R=400+T; // centres of the two red blocks
const isOut=f=>f.x<MAT_L||f.x>MAT_R;
// out because the opponent shoved him (in the last ~1/4 s), not by his own steps
const wasPushed=f=>(f.pushT!=null&&frame-f.pushT<15)||(mode==='host'&&f===CPU&&!!f.remotePush);
let P1,CPU;

function begin(f,k){f.state='attack';f.mk=k;f.move=scaledMove(f,k);f.t=0;f.hasHit=false;f.ac++;onStart(f);spendSta(f,STA_COST[k]);if(k!=='pdown')sfx('whoosh')}
// Perfect timing: a side kick started before the opponent's head-kicking leg has even lifted (first ~4 frames)
// jams the head kick (it can't score) and the side kick counts as a counter.
function onStart(f){
  f.jammed=false;f.evaded=false;f.counterK=false;f.frontOnly=false;
  if(MOVES[f.mk]&&MOVES[f.mk].fin){const i=f===P1?0:1;finReady[i]=false;streak[i]=0;addPop('FINISHER!',f.x,GROUND-185,'#ffd25a',30)}
  const o=f===P1?CPU:P1;
  if(o&&(f.mk==='kick'||f.mk==='pkick')&&o.state==='attack'&&(o.mk==='head'||o.mk==='phead')&&o.t<=4){o.jammed=true;f.counterK=true}
}
// in the air during a step in, a side kick to the body goes under him
const jumpsOver=(a,d)=>(a.mk==='kick'||a.mk==='pkick'||a.mk==='sbk')&&d.state==='attack'&&d.mk==='step'&&d.t>=2&&d.t<17;
// step in only exists as an answer to the opponent's kick (a kick fake baits it too, and gets countered)
const KICKS=['kick','pkick','head','phead','def','fakeK','sbk'];
const canStep=f=>{const o=f===P1?CPU:P1;return !!o&&o.state==='attack'&&KICKS.includes(o.mk)};
function startAttack(f,k){
  if(f.state!=='idle')return false;
  if(k==='step'&&!canStep(f))return false;
  f.state='attack';f.mk=k;f.move=scaledMove(f,k);f.t=0;f.hasHit=false;f.ac++;onStart(f);spendSta(f,STA_COST[k]);sfx('whoosh');return true;
}
// 1 pressed at the same time as W or D turns that move into a fake.
// "Same time" allows ~4 frames (about 1/15 s) either way, since fingers never land exactly together.
function handleButtons(f){
  // R during the jump back turns it into the defensive backfist, still in the air
  if(f.state==='attack'&&f.mk==='back'&&f.t<12&&(buf.dbf>0||buf.lbf>0||buf.hbf>0)){
    f.mk='dbf';f.move=scaledMove(f,'dbf');f.hasHit=false;f.ac++;spendSta(f,STA_COST.dbf);buf.dbf=buf.lbf=buf.hbf=0;sfx('whoosh');
  }
  // PRESS: hold Shift to lift the lead leg and skip forward; D / F kick from there without the foot touching down
  if(f.pressing&&f.state==='idle'){f.state='press';f.pt=0}
  if(f.state==='press'){
    if(!f.pressing)begin(f,'pdown');
    else if(buf.kick>0){begin(f,'pkick');buf.kick=0;buf.fake=0}
    else if(buf.head>0){begin(f,'phead');buf.head=0}
    else if(buf.hbf>0){begin(f,'hbf');buf.hbf=0}
    return;
  }
  // still settling back into stance after a punch fake: a reverse punch or blitz cuts it short, with the boost
  if(f.state==='attack'&&f.mk==='fakeP'&&f.t>=f.move.startup&&(buf.punch>0||buf.blitz>0)&&buf.fake<=0){
    f.state='idle';f.move=null;f.feint=true;
  }
  if(buf.fake>0&&f.state==='attack'&&f.t<4){
    if(f.mk==='punch'){f.mk='fakeP';f.move=scaledMove(f,'fakeP');f.ac++;buf.fake=0}
    else if(f.mk==='kick'){f.mk='fakeK';f.move=scaledMove(f,'fakeK');f.ac++;buf.fake=0}
  }
  const fk=buf.fake>0;
  if(buf.fin>0&&canFin(f)&&startAttack(f,finMove(f))){buf.fin=0;return}
  if(buf.punch>0&&startAttack(f,fk?'fakeP':'punch')){buf.punch=0;if(fk)buf.fake=0}
  else if(buf.kick>0&&startAttack(f,fk?'fakeK':'kick')){buf.kick=0;if(fk)buf.fake=0}
  else if(buf.def>0&&startAttack(f,'def'))buf.def=0;
  else if(buf.blitz>0&&startAttack(f,'blitz'))buf.blitz=0;
  else if(buf.head>0&&startAttack(f,'head'))buf.head=0;
  else if(buf.step>0&&startAttack(f,'step'))buf.step=0;
  else if(buf.lbf>0&&startAttack(f,'lbf'))buf.lbf=0;
  else if(buf.hbf>0&&startAttack(f,'hbf'))buf.hbf=0;
  else if(buf.dbf>0&&startAttack(f,'dbf'))buf.dbf=0;
  else if(buf.back>0&&startAttack(f,'back'))buf.back=0;
  else if(buf.fakeP>0&&startAttack(f,'fakeP'))buf.fakeP=0;
  else if(buf.fakeK>0&&startAttack(f,'fakeK'))buf.fakeK=0;
}
function advance(f){
  if(f.flash>0)f.flash--;
  if(f.state!=='attack')return;
  f.t++;
  const m=f.move;
  if(f.t>=m.startup+m.active+m.recovery){
    if(!m.fake&&!m.noHit&&!f.hasHit)spendSta(f,(STA_COST[f.mk]||0)*0.5); // a miss tires you more
    const wasPress=m.press;f.state='idle';f.move=null;
    if(wasPress){if(f.pressing)f.state='press';else begin(f,'pdown')} // leg goes back up, or comes down
  }
}
function moveFighter(f,dir){
  // dir is in screen terms for the player (-1 left, +1 right)
  if(f.state==='idle'){
    f.x+=dir*SPX*f.spd*moveSpdMult(f);
    if(dir)f.walk+=0.3;
  }else if(f.state==='press'){
    if(state==='fight'){f.x+=2.4*f.facing;spendSta(f,0.05)}f.pt=(f.pt||0)+1; // skipping forward on the back foot; holding the leg up drains stamina
  }else if(f.state==='attack'&&f.move.press){
    f.x+=f.move.lunge*f.facing;f.pt=(f.pt||0)+1;
  }else if(f.state==='attack'){
    const m=f.move;
    if(f.mk==='punch'){
      // steady speed: every one of the 4 steps covers the same distance
      if(f.t<m.startup)f.x+=2*f.facing;
      else if(f.t<m.startup+4*m.stepLen)f.x+=m.lunge*f.facing;
    }else if(f.mk==='blitz'){
      if(f.t>=6&&f.t<20)f.x+=m.lunge*f.facing;
      else if(f.t>=20&&f.t<36)f.x+=4.5*f.facing; // running on into the opponent
    }else if(f.mk==='fakeP'){
      if(f.t<m.startup)f.x+=m.step/m.startup*f.facing; // both feet step forward, he stays there
    }else if(f.mk==='lbf'||f.mk==='hbf'){
      // lead foot steps deep, back foot stays: the body shifts forward, then comes back as the lead leg returns
      if(f.t<m.startup)f.x+=m.step/m.startup*f.facing;
      else if(f.t>=m.startup+m.active)f.x-=m.step/m.recovery*f.facing;
    }else if(f.mk==='back'||f.mk==='dbf'){
      if(f.t>=1&&f.t<16)f.x-=3*f.facing; // about half a metre back, close enough to counter
    }else if(f.mk==='step'){
      if(f.t<17)f.x+=m.lunge*f.facing;
    }else if(f.mk==='def'){
      // drifts back while kicking, then steps back as the kicking leg lands behind
      const s=m.startup,a=m.active;
      if(f.t<s)f.x-=1.5*f.facing;
      else if(f.t<s+a)f.x-=0.5*f.facing;
      else if(f.t<s+a+12)f.x-=4*f.facing;
    }else if(f.t<m.startup+m.active)f.x+=m.lunge*f.facing;
  }
  f.x=Math.max(XMIN,Math.min(XMAX,f.x));
}
const GAP=52;
function separate(){
  const dx=CPU.x-P1.x;
  if(mode==='host'&&Math.abs(dx)<GAP){P1.pushT=frame;P1.x=CPU.x-GAP*(dx>=0?1:-1);P1.x=Math.max(XMIN,Math.min(XMAX,P1.x));return}
  if(mode==='guest'&&Math.abs(dx)<GAP){CPU.pushT=frame;CPU.x=P1.x+GAP*(dx>=0?1:-1);CPU.x=Math.max(XMIN,Math.min(XMAX,CPU.x));return}
  if(Math.abs(dx)<GAP){
    const push=(GAP-Math.abs(dx))/2,s=dx>=0?1:-1;
    P1.x-=push*s;CPU.x+=push*s;P1.pushT=CPU.pushT=frame;
    if(P1.x<XMIN){CPU.x+=XMIN-P1.x;P1.x=XMIN}
    if(CPU.x>XMAX){P1.x-=CPU.x-XMAX;CPU.x=XMAX}
  }
}
function face(){
  if(P1.state==='idle')P1.facing=CPU.x>=P1.x?1:-1;
  if(CPU.state==='idle')CPU.facing=P1.x>CPU.x?1:-1;
}
function inHit(a,d){
  if(a.state!=='attack'||a.hasHit||a.jammed)return false;
  const m=a.move;if(m.fake||m.noHit||a.t<m.startup||a.t>=m.startup+m.active)return false;
  const dx=(d.x-a.x)*a.facing;
  // head kicks only score if your flexibility reaches the opponent's head height
  if((a.mk==='head'||a.mk==='phead')&&headOutOfReach(a,d)){
    if(dx>0&&dx<=m.reach&&!a.evaded){a.evaded=true;addPop('TOO TALL!',d.x,GROUND-175,'#c9a6ff',28)}
    return false;
  }
  // leaning back for a defensive kick takes the head/body out of range
  const evade=(a.mk!=='sweep'&&d.state==='attack'&&d.mk==='def'&&d.t<d.move.startup+d.move.active)?25:0;
  const reach=a.mk==='blitz'&&a.t<11?(m.bfReach||115):m.reach;
  // dipped low for the body backfist: anything aimed at the head goes over him
  if(m.hy>=100&&d.state==='attack'&&d.mk==='lbf'&&d.t>=3&&d.t<d.move.startup+d.move.active+6){
    if(dx>0&&dx<=reach&&!a.evaded){a.evaded=true;lastEvadeF=frame;addPop('DUCKED!',d.x,GROUND-175,'#c9a6ff',30)}
    return false;
  }
  // jumping back with the waist pulled back: the reverse punch falls short
  if(a.mk==='punch'&&d.state==='attack'&&(d.mk==='back'||d.mk==='dbf')&&d.t>=1&&d.t<16){
    if(dx>0&&dx<=reach&&!a.evaded){a.evaded=true;lastEvadeF=frame;addPop('MISSED!',d.x,GROUND-175,'#c9a6ff',30)}
    return false;
  }
  // in the air (step in, jump back, the jump spinning back kicks): the sweep finds nothing to hook
  if(a.mk==='sweep'&&d.state==='attack'&&((d.mk==='step'&&d.t>=2&&d.t<17)||((d.mk==='back'||d.mk==='dbf')&&d.t>=1)||((d.mk==='fin'||d.mk==='sbk')&&d.t>=4&&d.t<d.move.startup+d.move.active+8))){
    if(dx>0&&dx<=reach&&!a.evaded){a.evaded=true;lastEvadeF=frame;addPop('JUMPED!',d.x,GROUND-175,'#c9a6ff',30)}
    return false;
  }
  if(dx>0&&dx<=reach-evade&&jumpsOver(a,d)){ // jumped over it
    if(!a.evaded){a.evaded=true;lastEvadeF=frame;addPop('STEP IN!',d.x,GROUND-175,'#c9a6ff',30)}
    return false;
  }
  if(a.mk==='sweep'&&dx>reach&&dx<=m.frontReach){a.frontOnly=true;return true} // only his front leg: down, but no K.O.
  return dx>0&&dx<=reach-evade;
}

/* ---------- CPU brain ---------- */
const DIFF={
  easy:{react:24,aggr:0.006,dodge:0.15,acc:0.5,spd:0.75,label:'Easy'},
  normal:{react:14,aggr:0.013,dodge:0.35,acc:0.72,spd:0.9,label:'Normal'},
  hard:{react:8,aggr:0.024,dodge:0.6,acc:0.9,spd:1,label:'Hard'},
  // master: reads each attack after a short human-like delay and answers with its proper counter
  master:{react:5,aggr:0.03,dodge:0.9,acc:0.97,spd:1,label:'Master'}
};
let diff=DIFF.normal,diffKey='normal';
const ai={mx:0,timer:0,want:115};
function aiThink(){
  if(ai.hold>0){ai.hold--;return 0}
  if(diffKey==='master')return masterThink();
  const c=CPU,p=P1,dx=p.x-c.x,adx=Math.abs(dx),toward=Math.sign(dx)||-1;
  if(--ai.timer<=0){
    ai.timer=diff.react+Math.floor(Math.random()*8);
    ai.want=Math.random()<0.5?118:88;
    const pm=p.state==='attack'?(p.move.fake?MOVES[p.move.fake]:p.move):null; // a good fake fools it
    const threat=pm&&p.t<pm.startup+2&&adx<pm.reach+pm.lunge*pm.startup+20;
    const room=c.x>MAT_L+90&&c.x<MAT_R-90;
    if(threat&&pm.name&&(p.mk==='kick'||p.mk==='pkick')&&c.state==='idle'&&Math.random()<diff.dodge*0.4)startAttack(c,'step');
    else if(threat&&p.mk==='punch'&&c.state==='idle'&&Math.random()<diff.dodge*0.35)startAttack(c,'dbf');
    else if(threat&&p.mk==='blitz'&&c.state==='idle'&&adx<240&&Math.random()<diff.dodge*0.5)startAttack(c,'lbf');
    else if(threat&&room&&adx<190&&c.state==='idle'&&Math.random()<diff.dodge*0.5)startAttack(c,'def');
    else if(threat&&Math.random()<diff.dodge)ai.mx=-toward;
    else if(Math.random()>diff.acc)ai.mx=Math.floor(Math.random()*3)-1;
    else ai.mx=adx>ai.want+10?toward:adx<ai.want-14?-toward:(Math.random()<0.3?toward:0);
  }
  if((c.x<MAT_L+60&&ai.mx<0)||(c.x>MAT_R-60&&ai.mx>0))ai.mx=toward; // don't back off the mat
  const ag=diff.aggr*(staLvl(p)===2?1.8:1)*(staLvl(c)===2?0.5:1)*(p.stunT>0?3:1);
  if(c.state==='idle'){
    if(canFin(c)&&adx>=95&&adx<150&&Math.random()<ag*3)startAttack(c,finMove(c));
    else if(adx<200&&adx>90&&Math.random()<ag*2.5)startAttack(c,'punch');
    else if(adx>=110&&adx<175&&Math.random()<ag*2)startAttack(c,'kick');
    else if(adx>=110&&adx<165&&Math.random()<ag)startAttack(c,'head');
    else if(adx>=170&&adx<220&&Math.random()<ag*1.5)startAttack(c,'blitz');
    else if(p.state==='attack'&&p.t>=p.move.startup+p.move.active&&adx<200&&Math.random()<diff.acc*0.22)startAttack(c,adx<130?'kick':'punch');
  }
  return ai.mx;
}

// MASTER: sees each new attack, waits a few frames (so a fast, well-timed attack still gets through),
// then picks the counter the rules give for it. Punishes whiffs, uses feints, saves its finisher for the
// perfect moment, keeps its distance when tired and stays off the edge of the mat.
function masterThink(){
  const c=CPU,p=P1,dx=p.x-c.x,adx=Math.abs(dx),toward=Math.sign(dx)||-1;
  const room=c.x>MAT_L+90&&c.x<MAT_R-90,tired=staLvl(c),fin=canFin(c)?finMove(c):null;
  // its own punch fake has landed: cut it short into the boosted punch or blitz
  if(c.state==='attack'&&c.mk==='fakeP'&&c.t>=c.move.startup){
    if(adx<235){c.state='idle';c.move=null;c.feint=true;startAttack(c,adx>175?'blitz':'punch')}
    return 0;
  }
  // a new attack from the player: decide after the reaction delay
  if(p.state==='attack'&&p.ac!==ai.seenAc){ai.seenAc=p.ac;ai.reactAt=frame+diff.react+Math.floor(Math.random()*6);ai.readFake=Math.random()<0.6;if(Math.random()<0.15)ai.handled=p.ac} // sometimes it just doesn't read it
  if(p.state==='attack'&&p.ac===ai.seenAc&&ai.handled!==p.ac&&frame>=ai.reactAt&&c.state==='idle'){
    ai.handled=p.ac;
    const m=p.move,kind=m.fake&&!ai.readFake?(m.fake==='punch'?'punch':'kick'):p.mk;
    const km=MOVES[kind]||m,threat=adx<(km.reach||0)+(km.lunge||0)*(km.startup||0)+40;
    if(m.fake&&ai.readFake){ai.punish=p.ac;ai.mx=0;return 0} // saw through it: hit him as it ends
    if(threat){
      if(kind==='punch'){startAttack(c,fin==='sweep'&&adx<190?'sweep':room&&Math.random()<0.6?'def':'dbf');return 0}
      if(kind==='blitz'){startAttack(c,fin==='sweep'&&adx<230?'sweep':'lbf');return 0}
      if(kind==='kick'||kind==='pkick'||kind==='fakeK'){startAttack(c,fin==='sweep'&&adx<170?'sweep':fin==='hook'&&adx<190?'hook':'step');return 0}
      if(kind==='head'||kind==='phead'){startAttack(c,fin==='sweep'&&adx<170?'sweep':fin==='hook'&&adx<190?'hook':p.t<=4?'kick':'back');return 0}
      if(kind==='hook'){startAttack(c,room?'def':'back');return 0}
      if(kind==='sbk'){startAttack(c,adx<170?'step':'back');return 0}
      if(kind==='fin'){startAttack(c,'lbf');return 0}
      if(kind==='sweep'){startAttack(c,'back');return 0}
      if(kind==='step'||kind==='lbf'||kind==='hbf'||kind==='dbf'){ai.mx=-toward;return ai.mx}
    }
  }
  if(c.state!=='idle')return 0;
  // punish: his move is over (or a fake it saw through), he's still recovering and close
  const rec=p.state==='attack'&&!p.move.noHit&&(p.t>=p.move.startup+p.move.active||(p.move.fake&&ai.punish===p.ac&&p.t>=p.move.startup));
  if(rec&&adx<235){startAttack(c,adx>175?'blitz':'punch');return 0}
  // finisher at the right moment
  if(fin==='sweep'&&adx<160&&(oneLeg(p)||(coming(p,c)&&adx<135))){startAttack(c,'sweep');return 0}
  if(fin==='fin'&&adx>=95&&adx<145&&coming(p,c)){startAttack(c,'fin');return 0}
  if(fin==='hook'&&adx<175&&(oneLeg(p)||coming(p,c))){startAttack(c,'hook');return 0}
  if(fin==='sbk'&&adx>=100&&adx<165&&coming(p,c)){startAttack(c,'sbk');return 0}
  // distance: hover just outside his range (further when tired), drifting in and out to bait him
  const want=p.stunT>0?125:(tired?175:150)+Math.sin(frame*0.05)*18; // stunned: step right in
  ai.mx=adx>want+12?toward:adx<want-12?-toward:0;
  if((c.x<MAT_L+70&&ai.mx<0)||(c.x>MAT_R-70&&ai.mx>0))ai.mx=0; // never back off the mat
  // attack while he's not attacking and in range
  const ag=diff.aggr*(tired?0.5:1)*(staLvl(p)?1.6:1)*(p.stunT>0?4:1);
  if(p.state!=='attack'&&Math.random()<ag){
    const r=Math.random();
    if(adx<235&&adx>=170)startAttack(c,r<0.3?'fakeP':'blitz');
    else if(adx<170&&adx>=110){
      if(r<0.22)startAttack(c,'fakeP');
      else if(r<0.5)startAttack(c,'punch');
      else if(r<0.75||headOutOfReach(c,p))startAttack(c,'kick');
      else startAttack(c,'head');
    }
  }
  return ai.mx;
}

/* ---------- game state ---------- */
let state='menu',stTimer=0,timer=0,golden=false,score=[0,0],hitstop=0,shake=0,frame=0;
let msg='',sub='',msgCol='#fff',lastLoser=null,pendingEnd=false,subAt=999,lastEvadeF=-99,lastAward=null;
// finishers: points in a row without the opponent scoring [Blue, Red]; 3 unlocks a fighter's finisher (one use)
let streak=[0,0],finReady=[false,false],ko=null,swept=0; // ko: index of the fighter who won by K.O.; swept: a sweep scored without a K.O. (he goes down, no finale)
const hasFin=f=>{const g=f&&fighterRec(f);return !!(g&&g.finisher)};
const canFin=f=>hasFin(f)&&finReady[f===P1?0:1];
// moves that carry the opponent forward into you
const FWD={punch:1,blitz:1,kick:1,head:1,step:1,lbf:1,hbf:1,pkick:1,phead:1,fakeP:1};
// K.O. finale, frame by frame after the knockout (koT counts up while stTimer counts down, so it stays in sync online)
const KO_T=220,koT=()=>state==='end'||state==='bow'?KO_T:KO_T-stTimer;
const koType=()=>{if(ko==null)return null;const w=ko===0?P1:CPU,g=w&&fighterRec(w);return g&&g.finisher==='sweep'?'sweep':g&&g.finisher==='sbk'?'stomp':'jsbk'};
const KO_HIT={jsbk:62,sweep:58,stomp:64}; // the frame the follow-up lands
// the sweep wins an exchange against a kick (standing leg), a reverse punch or a blitz (stepping in)
const sweepBeats=d=>oneLeg(d)||(d.state==='attack'&&(d.mk==='punch'||d.mk==='blitz'));
// the spinning hook kick wins an exchange against every kick except the defensive side kick
const hookBeats=d=>d.state==='attack'&&['kick','head','pkick','phead','fakeK','fin','sweep','sbk'].includes(d.mk);
const oneLeg=d=>d.state==='press'||(d.state==='attack'&&['kick','head','pkick','phead','def','fakeK','sbk'].includes(d.mk)&&d.t>=2&&d.t<d.move.startup+d.move.active+4);
const coming=(d,a)=>(d.state==='attack'&&FWD[d.mk])||(d.state==='press')||((d.vx||0)*Math.sign(a.x-d.x)>0.8);
const parts=[],pops=[];
const ROUND=60*60,WIN_AT=10;
// stunned: head kick taken from too close, or blitzed while standing still. Lasts this many frames of fighting
const STUN_F=150,STUN_CLOSE=100;
function spawnHit(x,y,t,delay){
  shake=10;sfx('hit');rumble();
  for(let n=0;n<22;n++){const an=Math.random()*Math.PI*2,sp=2+Math.random()*5;parts.push({x,y,vx:Math.cos(an)*sp,vy:Math.sin(an)*sp-1,life:30+Math.random()*15,col:Math.random()<0.5?'#ffd25a':'#fff'})}
  pops.push({text:t,x,y:y-14,life:60,col:'#ffd25a',size:40,delay:delay||0});
}
function addPop(t,x,y,c,size){
  pops.push({text:t,x,y,life:size>30?90:40,col:c,size});
  popSeq++;lastPop={t,x,y,c,s:size};
}

/* ---------- online: two players, host runs the fight ----------
   Both join a named room "pf-<code>". The host (blue) simulates everything and
   publishes a snapshot in its presence; the guest (red) publishes only its
   inputs and draws the host's snapshot. */
const NET_OFF='Online matches are coming soon. For now, fight the computer.';
let mode='cpu',roomNS=null,mroom=null,roomCode='',lastSnapObj=null;
let hitSeq=0,popSeq=0,lastHit={x:0,y:0,t:''},lastPop={t:'',x:0,y:0,c:'#ffffff',s:26},gameId=0,netTick=0;
let round=0,seenRound=null,lobbyTick=0,seenGame=null,seenHit=null,seenPop=null,peerGoneAt=0;
// online: which fighter each player picked on the Fighters page [Blue/host, Red/guest]; drives looks, stance and height
let netFi=[null,null];
(async()=>{try{if(window.claude&&window.claude.use)roomNS=await window.claude.use('room')}catch(e){roomNS=null}
  const m=document.getElementById('netMsg');if(m&&!roomNS)m.textContent=NET_OFF;})();
function findPeer(role){
  if(!mroom)return null;
  try{return mroom.peers().find(p=>!p.sameTab&&p.kind!=='agent'&&p.presence&&p.presence.role===role)||null}catch(e){return null}
}
function setNetMsg(t){const m=document.getElementById('netMsg');if(m)m.textContent=t}
function setDirLabels(){
  // Red (online guest) fights facing left, so the kick stick's forward/back swap
  const g=mode==='guest';
  document.getElementById('kl').textContent=g?'◀ SIDE':'◀ DEF';
  document.getElementById('kr').textContent=g?'DEF ▶':'SIDE ▶';
}
function showOnline(){
  state='menu';
  overlay.innerHTML=`<p class="big" style="color:#7fc8ff">PLAY A FRIEND</p>
    <p class="how">You and your friend both open this game. One taps <b>Create match</b> and reads out the code, the other types it and taps <b>Join</b>. The one who creates is Blue.</p>
    <div class="row"><button class="pick again" data-create="1">Create match</button></div>
    <div class="row"><input id="codeIn" maxlength="4" placeholder="CODE" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Match code"><button class="pick normal" data-join="1">Join</button></div>
    <p id="netMsg" class="how"></p>
    <div class="row"><button class="pick grey" data-menu="1">Back</button></div>`;
  overlay.classList.remove('hide');
  if(!roomNS)setNetMsg(NET_OFF);
}
async function joinRoom(code,role){
  if(!roomNS){setNetMsg(NET_OFF);return}
  setNetMsg('Connecting…');
  try{
    if(mroom){try{await mroom.leave()}catch(e){}}
    mroom=await roomNS.join('pf-'+code);
  }catch(e){
    mroom=null;const c=e&&e.code;
    setNetMsg(c==='not_permitted'||c==='not_granted'||c==='revoked'
      ?"This account can't join online matches here. The game's owner needs to share it with you directly (Share → invite), and you need to be signed in to Claude."
      :"Couldn't connect ("+(c||'unknown')+"). Check your connection and try again.");
    return}
  roomCode=code;mode=role;setDirLabels();
  lastSnapObj=null;seenGame=null;peerGoneAt=0;
  mroom.presence({role,snap:null,me:null}).catch(()=>{});
  mroom.onPeers(()=>{if(mode==='host'&&state==='lobby'&&findPeer('guest'))startOnlineMatch()},()=>{});
  state='lobby';
  overlay.innerHTML=role==='host'
    ?`<p class="how">Your match code</p><p class="code">${code.toUpperCase()}</p><p class="how">Tell your friend to tap <b>Play online</b>, type this code and tap <b>Join</b>. The fight starts as soon as they're in.</p><p class="how" id="lobbyMsg">Waiting for your friend…</p><div class="row"><button class="pick grey" data-leave="1">Cancel</button></div>`
    :`<p class="how">Joined match</p><p class="code">${code.toUpperCase()}</p><p class="how" id="lobbyMsg">Connecting to the match…</p><div class="row"><button class="pick grey" data-leave="1">Cancel</button></div>`;
  overlay.classList.remove('hide');
  if(role==='host'&&findPeer('guest'))startOnlineMatch();
}
function lobbyCheck(){
  const el=document.getElementById('lobbyMsg');
  let n=0;try{n=mroom.peers().filter(p=>!p.sameTab).length}catch(e){}
  const ok=mroom.connected?mroom.connected():true;
  if(mode==='host'){
    if(findPeer('guest')){startOnlineMatch();return}
    if(el)el.textContent=!ok?'Connecting…':n?'Someone is here but hasn\'t joined as a player yet…':'Waiting for your friend… (nobody else in this match yet)';
  }else if(el){
    const h=findPeer('host');
    el.textContent=!ok?'Connecting…':h?'Found your friend\'s match. Waiting for it to start…'
      :n?'Connected, waiting for the host…':'Connected, but there\'s no match with this code right now. Check the code and that your friend is still on the code screen.';
  }
}
function createMatch(){
  const A='abcdefghjkmnpqrstuvwxyz23456789';let c='';
  for(let i=0;i<4;i++)c+=A[Math.floor(Math.random()*A.length)];
  joinRoom(c,'host');
}
function joinMatch(){
  const el=document.getElementById('codeIn');const c=(el?el.value:'').trim().toLowerCase();
  if(!/^[a-z0-9]{4}$/.test(c)){setNetMsg('Type the 4-character code your friend sees.');return}
  joinRoom(c,'guest');
}
function leaveOnline(){
  if(mroom){mroom.leave().catch(()=>{});mroom=null}
  mode='cpu';setDirLabels();P1=null;CPU=null;showMenu();
}
function startOnlineMatch(){
  local2p=false;
  gameId++;streak=[0,0];finReady=[false,false];ko=null;peerGoneAt=0;netFi[0]=SET.fighter;
  P1=makeFighter(START_L,'blue');CPU=makeFighter(START_R,'red');
  score=[0,0];timer=ROUND;golden=false;pendingEnd=false;parts.length=0;pops.length=0;
  overlay.classList.add('hide');
  resetPositions(90);
}
function opponentLeft(){
  if(mroom){mroom.leave().catch(()=>{});mroom=null}
  mode='cpu';setDirLabels();state='menu';
  overlay.innerHTML=`<p class="big">MATCH OVER</p><p class="how">Your friend left the match.</p><div class="row"><button class="pick normal" data-menu="1">Back to menu</button></div>`;
  overlay.classList.remove('hide');
}
function makeSnap(){
  const fz=f=>[Math.round(f.x*10)/10,f.facing,f.state==='attack'?1:f.state==='press'?2:0,f.mk||'',f.t,f.flash,Math.round(f.walk*100)/100,mvT(f)];
  return{g:gameId,rd:round,s:state,st:stTimer,tm:timer,gd:golden?1:0,sc:[score[0],score[1]],f:[fz(P1),fz(CPU)],
    ll:lastLoser===P1?0:lastLoser===CPU?1:-1,fi:[SET.fighter,netFi[1]],fr:[finReady[0]?1:0,finReady[1]?1:0],sk:[streak[0],streak[1]],ko,sw:swept,stn:[P1.stunT||0,CPU.stunT||0],sta:[Math.round(P1.sta*10)/10,Math.round(P1.staMax*10)/10],m:msg,sb:sub,mc:msgCol,sa:subAt,la:lastAward?[lastAward.i,lastAward.pts]:null,
    h:[hitSeq,Math.round(lastHit.x),Math.round(lastHit.y),lastHit.t,lastHit.d||0],
    pp:[popSeq,lastPop.t,Math.round(lastPop.x),Math.round(lastPop.y),lastPop.c,lastPop.s]};
}
const num=(v,d)=>{v=+v;return isFinite(v)?v:d};
function applySnap(sn){
  lastSnapObj=sn;
  if(!sn||typeof sn!=='object'||!Array.isArray(sn.f)||!Array.isArray(sn.sc))return;
  if(!P1){P1=makeFighter(START_L,'blue');CPU=makeFighter(START_R,'red')}
  const prev=state;
  if(['ready','fight','break','bow','end'].includes(sn.s))state=sn.s;
  stTimer=num(sn.st,0);timer=num(sn.tm,0);golden=!!sn.gd;score=[num(sn.sc[0],0),num(sn.sc[1],0)];
  const newRound=sn.rd!==seenRound;seenRound=sn.rd;
  [P1,CPU].forEach((f,i)=>{
    const a=sn.f[i];if(!Array.isArray(a))return;
    if(f===CPU&&!newRound&&!(sn.ko===0||sn.ko===1)&&sn.s!=='bow'){f.flash=num(a[5],0);return} // my own fighter: keep my local version (not in a K.O. finale)
    const wasAtk=f.state==='attack',pmk=f.mk,pt=f.t;
    f.x=num(a[0],f.x);f.facing=a[1]<0?-1:1;
    f.mk=MOVES[a[3]]?a[3]:'';f.state=a[2]===2?'press':a[2]&&f.mk?'attack':'idle';f.move=f.state==='attack'?mvFrom(f.mk,a[7]):null;
    f.t=num(a[4],0);f.flash=num(a[5],0);f.walk=num(a[6],0);
    if(f===P1&&f.state==='attack'&&(!wasAtk||pmk!==f.mk||f.t<pt-2))sfx('whoosh');
  });
  lastLoser=sn.ll===0?P1:sn.ll===1?CPU:null;
  if(Array.isArray(sn.fr))finReady=[!!sn.fr[0],!!sn.fr[1]];
  if(Array.isArray(sn.sk))streak=[num(sn.sk[0],0),num(sn.sk[1],0)];
  if(Array.isArray(sn.stn)){P1.stunT=Math.max(0,Math.min(STUN_F,num(sn.stn[0],0)));CPU.stunT=Math.max(0,Math.min(STUN_F,num(sn.stn[1],0)))}
  ko=sn.ko===0||sn.ko===1?sn.ko:null;swept=Math.max(0,Math.min(200,num(sn.sw,0)));
  if(Array.isArray(sn.fi))netFi=[validFi(sn.fi[0]),SET.fighter];
  if(Array.isArray(sn.sta)){P1.sta=clampSta(sn.sta[0]);P1.staMax=clampSta(sn.sta[1])} // Blue's stamina comes from the host
  msg=String(sn.m||'').slice(0,40);sub=String(sn.sb||'').slice(0,60);
  msgCol=/^#[0-9a-f]{6}$/i.test(sn.mc)?sn.mc:'#ffffff';
  subAt=num(sn.sa,999);lastAward=Array.isArray(sn.la)?{i:num(sn.la[0],0)?1:0,pts:num(sn.la[1],0)}:null;
  const h=Array.isArray(sn.h)?sn.h:[0,0,0,''],pp=Array.isArray(sn.pp)?sn.pp:[0,'',0,0,'#ffffff',26];
  if(sn.g!==seenGame){
    CPU.sta=CPU.staMax=100;CPU.feint=false; // new match: my fighter starts fresh
    seenGame=sn.g;seenHit=h[0];seenPop=pp[0];parts.length=0;pops.length=0;
    if(state!=='end')overlay.classList.add('hide');
  }
  if(h[0]!==seenHit){seenHit=h[0];if(sn.ll===1)spendSta(CPU,8); // I got hit: that costs my fighter stamina too
    spawnHit(num(h[1],400),num(h[2],250),String(h[3]).slice(0,4),Math.min(60,num(h[4],0)))}
  if(pp[0]!==seenPop){seenPop=pp[0];pops.push({text:String(pp[1]).slice(0,20),x:num(pp[2],400),y:num(pp[3],200),life:num(pp[5],26)>30?90:40,col:/^#[0-9a-f]{6}$/i.test(pp[4])?pp[4]:'#ffffff',size:Math.min(40,num(pp[5],26))})}
  if(prev!=='fight'&&state==='fight')sfx('bell');
  if(state==='end'&&prev!=='end')endGame();
}
function guestUpdate(){
  updateFx();frame++;
  if(!mroom)return;
  const hp=findPeer('host');
  const sn=hp&&hp.presence.snap;
  if(sn&&sn!==lastSnapObj)applySnap(sn);
  else if(P1&&state!=='end')advance(P1);
  if(!P1||state==='end'||state==='lobby')return;
  // my fighter (Red) runs right here, so the controls respond instantly
  if(state==='fight'){
    CPU.pressing=pressHeld();
    handleButtons(CPU);
    moveFighter(CPU,readMove());
  }else if(state==='break'&&ko==null)moveFighter(CPU,0);
  if(state==='break')regenSta(CPU,2.5);else if(state==='fight'&&CPU.state==='idle')regenSta(CPU,1);
  advance(CPU);if(ko==null&&state!=='bow')separate();
  if(CPU.state==='idle')CPU.facing=P1.x>CPU.x?1:-1;
  if(buf.punch>0)buf.punch--;if(buf.kick>0)buf.kick--;if(buf.def>0)buf.def--;if(buf.fake>0)buf.fake--;if(buf.blitz>0)buf.blitz--;if(buf.head>0)buf.head--;if(buf.step>0)buf.step--;if(buf.lbf>0)buf.lbf--;if(buf.hbf>0)buf.hbf--;if(buf.back>0)buf.back--;if(buf.dbf>0)buf.dbf--;if(buf.fakeP>0)buf.fakeP--;if(buf.fakeK>0)buf.fakeK--;if(buf.fin>0)buf.fin--;
  mroom.presence({me:[Math.round(CPU.x*10)/10,CPU.state==='attack'?1:CPU.state==='press'?2:0,CPU.mk||'',CPU.t,CPU.ac,CPU.facing,round_g(),Math.round(CPU.walk*100)/100,CPU.pushT!=null&&frame-CPU.pushT<15?1:0,SET.fighter,Math.round(CPU.sta*10)/10,Math.round(CPU.staMax*10)/10,mvT(CPU)]}).catch(()=>{});
}
const round_g=()=>seenRound;
// a move's timing after stats, tiredness and the feint boost, so the other screen plays it at the same speed
const mvT=f=>f.state==='attack'&&f.move?[f.move.startup,f.move.recovery,Math.round(f.move.lunge*100)/100]:0;
function mvFrom(k,t){
  const b=MOVES[k];if(!Array.isArray(t))return b;
  const st=Math.max(1,Math.min(60,num(t[0],b.startup))),rc=Math.max(0,Math.min(90,num(t[1],b.recovery))),lu=Math.max(-3,Math.min(12,num(t[2],b.lunge)));
  return st===b.startup&&rc===b.recovery&&lu===b.lunge?b:Object.assign({},b,{startup:st,recovery:rc,lunge:lu});
}
const clampSta=v=>Math.max(0,Math.min(100,num(v,100)));
// Red is simulated on the guest's own screen (no input delay for them); the host
// takes Red's position and attack from the guest and decides the hits.
function hostReadGuest(){
  const g=findPeer('guest'),a=g&&g.presence.me;
  if(!Array.isArray(a)||!CPU)return;
  if(num(a[6],-1)!==round)return; // still from the previous exchange
  const atk=a[1]===1,mk=MOVES[a[2]]?a[2]:'',ac=num(a[4],0);
  if(a[1]===2&&CPU.state!=='attack')CPU.state='press';else if(a[1]===0&&CPU.state==='press')CPU.state='idle';
  if(ac!==CPU.ac){CPU.ac=ac;if(atk&&mk){CPU.state='attack';CPU.mk=mk;CPU.move=mvFrom(mk,a[12]);CPU.t=num(a[3],0);CPU.hasHit=false;onStart(CPU);sfx('whoosh')}}
  if(atk&&mk&&CPU.state==='attack'&&CPU.mk===mk)CPU.t=num(a[3],CPU.t);
  else if(!atk&&CPU.state==='attack'){CPU.state='idle';CPU.move=null}
  if(state==='fight'||(state==='break'&&ko==null))CPU.x=Math.max(XMIN,Math.min(XMAX,num(a[0],CPU.x)));
  CPU.facing=a[5]<0?-1:1;CPU.walk=num(a[7],CPU.walk);CPU.remotePush=a[8]===1;
  netFi=[SET.fighter,validFi(a[9])];
  if(a[10]!=null){CPU.sta=clampSta(a[10]);CPU.staMax=clampSta(a[11])} // Red's stamina comes from the guest
}

function resetPositions(t){
  P1.x=START_L;CPU.x=START_R;round++;swept=0;
  for(const f of[P1,CPU]){f.state='idle';f.move=null;f.t=0;f.flash=0;f.lowR=1}
  face();lastLoser=null;ai.timer=0;ai.hold=diff.react*2; // CPU takes a beat after FIGHT!
  state='ready';stTimer=t;
}
function newGame(k){
  mode='cpu';setDirLabels();streak=[0,0];finReady=[false,false];ko=null;
  diffKey=k;diff=DIFF[k];
  P1=makeFighter(START_L,'blue');CPU=makeFighter(START_R,'red');CPU.spd=local2p?1:diff.spd;tickBuf(buf2);for(const k in buf2)buf2[k]=0;
  score=[0,0];timer=ROUND;golden=false;pendingEnd=false;parts.length=0;pops.length=0;
  overlay.classList.add('hide');
  resetPositions(80);
}
function award(a,d){
  const m=a.move,i=a===P1?0:1;
  score[i]+=m.pts;a.hasHit=true;d.flash=18;lastLoser=d;spendSta(d,8);
  // streaks: the scorer adds his points (a finisher starts it again), the other fighter's streak resets.
  // an unlocked finisher stays until its owner uses it
  streak[1-i]=0;
  if(!m.fin){streak[i]+=m.pts;if(streak[i]>=3&&hasFin(a)&&!finReady[i]){finReady[i]=true;addPop('FINISHER READY',a.x,GROUND-200,'#ffd25a',26)}}
  // K.O.: jump spinning back kick: opponent close and coming forward, landed in its first 2 frames.
  // spinning sweep: his standing leg while he kicks = K.O.; both legs = most likely K.O. (8 in 10);
  // only the front leg = the finisher still counts (5 points, he goes down) but never a K.O.
  // spinning hook kick: K.O. when it catches him mid-kick, or in its first moment as he comes forward (from any range)
  // spinning back kick to the body: K.O. when it lands clean, at full extension (its first 3 frames) and he isn't backing away
  const perfect=m.fin&&(a.mk==='sweep'
    ?!a.frontOnly&&(oneLeg(d)||Math.random()<0.8)
    :a.mk==='hook'?hookBeats(d)||(coming(d,a)&&a.t-m.startup<=1)
    :a.mk==='sbk'?a.t-m.startup<=2&&(d.vx||0)*Math.sign(d.x-a.x)<=0.8
    :Math.abs(d.x-a.x)<=118&&coming(d,a)&&a.t-m.startup<=1);
  hitstop=7;
  const ix=d.x-a.facing*8,iy=GROUND-m.hy*S;
  const legSwept=a.mk==='sweep'&&oneLeg(d),midSwept=a.mk==='sweep'&&!legSwept&&sweepBeats(d);
  const counter=legSwept||midSwept||(a.mk==='hook'&&hookBeats(d))||(a.mk==='def'&&d.state==='attack'&&d.mk==='hook')||(a.mk==='def'&&d.state==='attack'&&d.mk==='punch')||(a.mk==='dbf'&&d.state==='attack'&&d.mk==='punch')||(a.mk==='lbf'&&d.state==='attack'&&d.mk==='blitz')||(a.mk==='step'&&d.state==='attack'&&(d.mk==='kick'||d.mk==='pkick'||d.mk==='fakeK'))||(a.counterK&&(d.mk==='head'||d.mk==='phead'));
  // stun: caught by a head kick from too close, or blitzed while standing still. Any new point clears the old stun
  const wasStill=d.state==='idle'&&Math.abs(d.vx||0)<0.6;
  const stun=!perfect&&!m.fin&&(((a.mk==='head'||a.mk==='phead')&&Math.abs(d.x-a.x)<STUN_CLOSE)||(a.mk==='blitz'&&wasStill));
  a.stunT=0;d.stunT=stun?STUN_F:0;
  msg=(a===P1?'BLUE':'RED')+(perfect?' WINS BY K.O.!':counter?' COUNTERS!':' SCORES!');sub=(a.frontOnly?'SWEPT THE FRONT LEG':legSwept?'SWEPT THE STANDING LEG':midSwept?'SWEPT MID-ATTACK':a.mk==='sweep'?'SWEPT BOTH LEGS':a.mk==='blitz'?(a.t<11?'BLITZ – BACKFIST':'BLITZ – DIRECT TO HEAD'):m.name)+'  +'+m.pts;msgCol=a===P1?'#5cc8ff':'#ff5a4a';
  // a counter (or a dodge just before the hit) shows its headline first; the points come in a beat later
  const dl=counter||frame-lastEvadeF<40?34:0;
  spawnHit(ix,iy,'+'+m.pts,dl);
  hitSeq++;lastHit={x:ix,y:iy,t:'+'+m.pts,d:dl};
  lastAward={i,pts:m.pts};
  if(stun){sub+='  · STUNNED';addPop('STUNNED!',d.x,GROUND-215,'#ff9d4a',28)}
  state='break';stTimer=95+dl;subAt=dl?95:999;
  if(perfect){ko=i;stTimer=KO_T;subAt=999;hitstop=16;shake=18;a.koX0=null}
  else if(a.mk==='sweep')swept=stTimer;
  if(score[i]>=WIN_AT||golden||perfect)pendingEnd=true;
}
// host side: moves both fighters through the K.O. finale (the guest gets the positions in the snapshot)
function koFinale(){
  const L=lastLoser,Wn=L===P1?CPU:P1,dir=Math.sign(L.x-Wn.x)||1,t=koT(),type=koType();
  if(type==='jsbk'){
    if(t<30)L.x+=(30-t)*0.22*dir; // the kick throws him back, then he drops to a knee
    if(t>=24){Wn.state='idle';Wn.move=null;if(Wn.koX0==null)Wn.koX0=Wn.x}
    if(t>=24&&t<50)Wn.x=Wn.koX0+(L.x-dir*125-Wn.koX0)*ease((t-24)/26); // walks into kicking range
    if(t===KO_HIT.jsbk){sfx('hit');shake=16;hitstop=6;rumble()}
  }else if(type==='stomp'){
    if(t<12)L.x+=dir*(12-t)*0.12; // doubled over, he staggers back and folds onto the mat
    if(t>=24){Wn.state='idle';Wn.move=null;if(Wn.koX0==null)Wn.koX0=Wn.x}
    if(t>=24&&t<50){Wn.x=Wn.koX0+(L.x-dir*30-Wn.koX0)*ease((t-24)/26);Wn.walk+=0.3} // walks up to him
    if(t===KO_HIT.stomp){sfx('hit');shake=12;hitstop=5;rumble()}
  }else{
    if(t<10)L.x+=dir*0.6;
    if(t>=24){Wn.state='idle';Wn.move=null;if(Wn.koX0==null)Wn.koX0=Wn.x}
    if(t>=24&&t<44)Wn.x=Wn.koX0+(L.x+dir*34-Wn.koX0)*((t-24)/20); // jumps on him
    if(t===KO_HIT.sweep){sfx('hit');shake=16;hitstop=6;rumble()}
  }
  L.x=Math.max(XMIN,Math.min(XMAX,L.x));Wn.x=Math.max(XMIN,Math.min(XMAX,Wn.x));
  Wn.facing=dir;L.facing=-dir;
}
// the poses of the K.O. finale for the winner and the loser
function koPose(f){
  const t=koT(),type=koType(),w=ko===0?P1:CPU,ST=stanceOf(f);
  if(f!==w){
    if(type==='sweep')return t<12?mix(POSE.hurt,POSE.down,ease(t/12)):POSE.down;
    if(type==='stomp'){ // crumbles to his knees, then curls up in a ball
      if(t<14)return mix(POSE.hurt,POSE.ko,ease(t/14));
      if(t<30)return mix(POSE.ko,POSE.curl,ease((t-14)/16));
      const sq=t>=KO_HIT.stomp&&t<KO_HIT.stomp+8?2:0,p=mix(POSE.curl,POSE.curl,0);p.hip[1]+=sq;p.sh[1]+=sq;p.hd[1]+=sq;return p;
    }
    if(t<KO_HIT.jsbk)return mix(POSE.hurt,POSE.ko,ease(t/24));
    return mix(POSE.ko,POSE.down,ease((t-KO_HIT.jsbk)/14));
  }
  if(t<24)return null; // still finishing the finisher itself
  if(type==='jsbk'){
    if(t<50)return ST;
    if(t<KO_HIT.jsbk-6)return mix(ST,POSE.chamber,ease((t-50)/6));
    if(t<KO_HIT.jsbk)return mix(POSE.chamber,POSE.kick,ease((t-KO_HIT.jsbk+6)/6));
    if(t<KO_HIT.jsbk+18)return POSE.kick;
    return mix(POSE.kick,ST,ease((t-KO_HIT.jsbk-18)/12));
  }
  if(type==='stomp'){
    if(t<50){const p=mix(ST,ST,0),w=Math.sin(f.walk)*5;p.ff[0]+=w;p.fk[0]+=w*0.6;p.bf[0]+=w*0.6;p.bk[0]+=w*0.4;return p}
    if(t<KO_HIT.stomp-4)return mix(ST,POSE.stompUp,ease((t-50)/(KO_HIT.stomp-54)));
    if(t<KO_HIT.stomp)return mix(POSE.stompUp,POSE.stompDown,ease((t-KO_HIT.stomp+4)/4));
    return POSE.stompDown; // keeps his foot on him
  }
  if(t<44)return POSE.stepAir;
  if(t<KO_HIT.sweep-6)return mix(POSE.stepAir,POSE.mount,ease((t-44)/6));
  if(t<KO_HIT.sweep)return mix(POSE.mount,POSE.gnp,ease((t-KO_HIT.sweep+6)/6));
  if(t<KO_HIT.sweep+20)return POSE.gnp;
  return mix(POSE.gnp,POSE.mount,ease((t-KO_HIT.sweep-20)/10));
}
function pushOut(f){
  lastLoser=null;hitstop=4;sfx('bell');
  addPop('PUSH',f.x,GROUND-150,'#ffffff',34);
  msg='PUSH';sub=(f===P1?'BLUE':'RED')+' PUSHED OUT · NO POINT';msgCol='#ffffff';subAt=999;
  state='break';stTimer=70;
}
function stepOut(f){
  if(wasPushed(f))return pushOut(f);
  const i=f===P1?0:1;
  score[i]-=1;lastLoser=null;streak[i]=0;hitstop=4;sfx('bell');
  addPop('-1',f.x,GROUND-150,'#ff6b5a',40);
  msg=(f===P1?'BLUE':'RED')+' STEPS OUT';sub='OUT OF THE MAT  −1';subAt=999;msgCol=f===P1?'#5cc8ff':'#ff5a4a';
  state='break';stTimer=85;
  if(golden)pendingEnd=true;
}
/* ---------- after the match: the bow (rei), fists closed ----------
   won on points: the loser walks over to the winner and bows to him; the winner stands at attention.
   won by K.O.: the loser stays down, and the winner turns to the camera and bows */
const bowLen=()=>ko!=null?125:165;
const bowWinner=()=>ko!=null?ko:score[0]>score[1]?0:1;
function startBow(){
  state='bow';stTimer=bowLen();pendingEnd=false;
  for(const f of[P1,CPU]){f.state='idle';f.move=null;f.stunT=0}
}
function bowStep(){ // host / this screen: moves the fighters
  const w=bowWinner()===0?P1:CPU,L=w===P1?CPU:P1,t=bowLen()-stTimer;
  for(const f of[P1,CPU]){f.state='idle';f.move=null}
  const s=Math.sign(w.x-L.x)||1;
  if(ko==null){ // the loser walks over to the winner
    if(t>=15&&t<78){const tx=Math.max(XMIN+20,Math.min(XMAX-20,w.x-s*150)),d=tx-L.x;if(Math.abs(d)>1.5){L.x+=Math.sign(d)*Math.min(2.6,Math.abs(d));L.walk+=0.3}}
    L.facing=s;w.facing=-s;
  }else if(t>=4&&t<20&&Math.abs(w.x-L.x)<80){ // K.O.: the winner steps off the fallen opponent
    w.x=Math.max(XMIN+20,Math.min(XMAX-20,w.x+s*3));
  }
  if(--stTimer<=0)endGame();
}
function bowPose(f){
  const t=bowLen()-stTimer,w=bowWinner()===0?P1:CPU,isL=f!==w,ST=stanceOf(f);
  if(ko!=null){
    const ty=koType();
    if(isL)return ty==='stomp'?POSE.curl:POSE.down; // knocked out: stays down
    const from=ty==='sweep'?POSE.mount:ty==='stomp'?POSE.stompDown:ST;
    if(t<20)return mix(from,ST,ease(t/20));
    if(t<30)return mix(ST,POSE.front,ease((t-20)/10)); // turns to the camera
    if(t<34)return POSE.front;
    if(t<48)return mix(POSE.front,POSE.frontBow,ease((t-34)/14));
    if(t<74)return POSE.frontBow;
    if(t<88)return mix(POSE.frontBow,POSE.front,ease((t-74)/14));
    return POSE.front;
  }
  if(t<80){const p=mix(ST,ST,0);if(isL&&t>=15){const k=Math.sin(f.walk)*5;p.ff[0]+=k;p.fk[0]+=k*0.6;p.bf[0]+=k*0.6;p.bk[0]+=k*0.4}return p}
  if(t<90)return mix(ST,POSE.attn,ease((t-80)/10)); // both: feet together, fists closed at the sides
  if(!isL)return POSE.attn; // the winner stands and receives the bow
  if(t<106)return mix(POSE.attn,POSE.rei,ease((t-92)/14));
  if(t<132)return POSE.rei;
  if(t<146)return mix(POSE.rei,POSE.attn,ease((t-132)/14));
  return POSE.attn;
}
function endGame(){
  state='end';
  const me=mode==='guest'?1:0,won=ko!=null?ko===me:score[me]>score[1-me];
  if(won)sfx('win');else sfx('bell');
  if(mode!=='cpu'){
    overlay.innerHTML=`<p class="big" style="color:${won?'#5cc8ff':'#ff5a4a'}">${won?'YOU WIN!':'YOU LOSE'}</p>
    <p class="score">Blue ${score[0]} – ${score[1]} Red${ko!=null?' · K.O.':''}</p>
    ${mode==='host'?'<div class="row"><button class="pick again" data-rematch="1">Rematch</button><button class="pick grey" data-leave="1">Leave</button></div>'
      :'<p class="how">Waiting for your friend to start a rematch…</p><div class="row"><button class="pick grey" data-leave="1">Leave</button></div>'}`;
    overlay.classList.remove('hide');return;
  }
  if(local2p){ // 2 players on one screen: name the winner
    const bw=ko!=null?ko===0:score[0]>score[1],nm=i=>FIGHTERS[i]?FIGHTERS[i].name.split(' ')[0]:'';
    if(!won)sfx('win');
    overlay.innerHTML=`<p class="big" style="color:${bw?'#5cc8ff':'#ff5a4a'}">${bw?'PLAYER 1':'PLAYER 2'} WINS!</p>
    <p class="score">${nm(SET.fighter)} ${score[0]} – ${score[1]} ${nm(oppIdx())}${ko!=null?' · K.O.':''}</p>
    <div class="row"><button class="pick again" data-again="${diffKey}">Rematch</button>
    <button class="pick normal" data-two="1">Change fighters</button></div>`;
    overlay.classList.remove('hide');return;
  }
  overlay.innerHTML=`<p class="big" style="color:${won?'#5cc8ff':'#ff5a4a'}">${won?'YOU WIN!':'YOU LOSE'}</p>
    <p class="score">Blue ${score[0]} – ${score[1]} Red · ${ko!=null?'K.O. · ':''}${diff.label}</p>
    <div class="row"><button class="pick again" data-again="${diffKey}">Rematch</button>
    <button class="pick normal" data-cpu="1">Change level</button></div>`;
  overlay.classList.remove('hide');
}
function showMenu(){
  state='menu';
  overlay.innerHTML=`<h1>POINT<br>FIGHTER</h1>
    <p class="tag">KICKBOXING · FIRST TO 10</p>
    <button class="pick cpu wide" data-cpu="1">Fight</button>
    <button class="pick wide" data-two="1" style="background:#c06a00">2 Players (same screen)</button>
    <button class="pick online wide" data-online="1">Play a friend</button>
    <div class="row" style="margin-top:6px"><button class="pick fightersb" data-fighters="1">Fighters</button><button class="pick rulesb" data-rules="1">Rules</button><button class="pick setb" data-settings="1">Settings</button></div>
    <p class="how${pad.on?' blink':''}" id="padMsg" style="margin:10px 0 0">${pad.on?'PRESS START':isTouch?'':'Got a game controller? Plug it in and press any button.'}</p>`;
  overlay.classList.remove('hide');
}
function showLevels(){
  state='menu';
  overlay.innerHTML=`<p class="big" style="color:#ffd25a">CHOOSE LEVEL</p>
    <p class="how">Fight the computer.</p>
    <button class="pick easy wide" data-d="easy">Easy</button>
    <button class="pick normal wide" data-d="normal">Normal</button>
    <button class="pick hard wide" data-d="hard">Hard</button>
    <button class="pick wide" data-d="master" style="background:#6b2bd1">Master</button>
    <p class="how" style="margin:2px 0 0">Master reads your attacks and answers each one with its counter. Fakes, timing and finishers are how you beat it.</p>
    <button class="pick grey" data-menu="1" style="margin-top:8px">Back</button>`;
  overlay.classList.remove('hide');
}
function showSettings(){
  state='menu';
  const tog=k=>`<button class="tog" data-toggle="${k}" aria-pressed="${SET[k]}">${SET[k]?'On':'Off'}</button>`;
  overlay.innerHTML=`<p class="big" style="color:#7fc8ff">SETTINGS</p>
    <label class="set">Brightness <span><input type="range" min="50" max="150" step="5" value="${SET.bright}" data-set="bright"> <output id="o-bright">${SET.bright}%</output></span></label>
    <label class="set">Sound <span><input type="range" min="0" max="100" step="5" value="${SET.vol}" data-set="vol"> <output id="o-vol">${SET.vol}%</output></span></label>
    <div class="set">Screen shake on hits ${tog('shake')}</div>
    <div class="set">Controller vibration ${tog('rumble')}</div>
    <div class="set">Pixel-art fighters ${tog('pixel')}</div>
    <div class="set">Controller buttons <button class="tog" data-padmap="1">Change</button></div>
    <p class="how">Settings are saved on this device.</p>
    <button class="pick grey" data-menu="1">Back</button>`;
  overlay.classList.remove('hide');
}
function showPadMap(){
  state='menu';
  const row=([k,label])=>`<div class="set"><span style="text-align:left">${label}</span><button class="tog${padWait===k?' wait':''}" data-assign="${k}" style="min-width:130px">${padWait===k?'Press…':comboName(PADMAP[k])}</button></div>`;
  overlay.innerHTML=`<p class="big" style="color:#7fc8ff" id="padmapPage">CONTROLLER</p>
    <p class="how" id="padStat"></p>
    <p class="how" id="padLive" style="margin:0;color:#ffd25a">Press any button to test it.</p>
    <p class="how">Tap a move, then press one button, or hold two or more together for a combination (like RB + B), and let go.</p>
    ${PADACT.map(row).join('')}
    <p class="how">Every button can be used, the d-pad and Menu included. The left stick always moves; d-pad left and right also move unless you give them to a move. Right stick flicks: forward side kick, up head kick, back defensive kick.</p>
    <div class="row"><button class="pick grey" data-padreset="1">Reset to default</button><button class="pick setb" data-settings="1">Done</button></div>`;
  overlay.classList.remove('hide');padStatus();
}
// ratings run 1-99, like a sports-game card (99 is the top of the scale)
const STAT_ROWS=[['flex','Kicks flex'],['kickSpd','Kicks speed'],['punchSpd','Punches speed'],['moveSpd','Movement speed'],['cardio','Cardio']];
// look: skin, hair, hairStyle (short/ponytail), facial (none/stubble/beard), top (tshirt/tank/rashguard), topColor, pants, stripe, build (slim/athletic/heavy)
// stance: the fighter's own fighting stance (overrides POSE.stance); both come from the design and stance editors
const FIGHTERS=window.PF_FIGHTERS||[]; // the roster lives in fighters.js
// kick flexibility: your max kick height = flex * 0.0115 * your own height (99 flex reaches 1.14 x your height).
// if the opponent's head (~0.92 of their height) is higher than that, head kicks can't score on them.
// vs the computer: you pick who you are and who you fight on the Fighters page
function oppIdx(){const o=SET.opp;if(Number.isInteger(o)&&FIGHTERS[o]&&o!==SET.fighter)return o;return FIGHTERS.findIndex((_,i)=>i!==SET.fighter)}
function fighterOf(f){
  if(mode!=='cpu'){const i=f===P1?netFi[0]:netFi[1];return i!=null?FIGHTERS[i]:null} // online: each player's own pick
  return FIGHTERS[f===P1?SET.fighter:oppIdx()]
}
function headOutOfReach(a,d){
  const af=fighterOf(a),df=fighterOf(d);
  return !!(af&&df&&(af.flex-(staLvl(a)===2?15:0))*0.0115*af.heightM<df.heightM*0.92*headLow(d)); // exhausted legs lose 15 flex
}
// how far his head has dropped from his own stance (1 = standing tall). Reverse punch, blitz and the body
// backfist drop it a lot, and a dropped head is much easier to reach with a head kick.
// the head comes back up slowly: for about half a second after the dip it still counts as low
function headLow(d){return Math.min(headLowNow(d),d.lowR==null?1:d.lowR)}
function headLowNow(d){
  let r=1;
  try{const p=getPose(d),st=stanceOf(d);r=Math.max(0.4,Math.min(1,p.hd[1]/st.hd[1]))}catch(e){}
  return r<0.95?Math.pow(r,1.5):1;
}
// punches/kicks speed: each point above 70 shaves 0.5% off startup; each point below adds 0.5%.
// movement speed: each point above 70 adds 0.4% to walking speed (70 = baseline).
const PUNCH_MOVES={punch:1,blitz:1,lbf:1,hbf:1,step:1,dbf:1,fakeP:1};
const KICK_MOVES={kick:1,head:1,pkick:1,phead:1,def:1,fakeK:1,fin:1,sweep:1,hook:1,sbk:1};
function moveSpdMult(f){const g=fighterOf(f),st=f.stunT>0?0.45:1;return (g?(1+(g.moveSpd-70)*0.004)*(staLvl(f)===2?0.85:1):1)*st}
function scaledMove(f,k){
  const base=MOVES[k];
  const g=fighterOf(f),isK=KICK_MOVES[k],isP=PUNCH_MOVES[k],lv=staLvl(f);
  let s=base.startup,r=base.recovery,lunge=base.lunge;
  // (online the stats and stamina are each player's own fighter's)
  // thrown out of a punch fake, before he's back in stance: reverse punch 15% faster and further, blitz 10%
  const boost=(k==='punch'||k==='blitz')&&!!f.feint,bp=base.feintBoost||0;
  f.feint=false;
  if(boost){lunge*=1+bp;addPop('FEINT +'+Math.round(bp*100)+'%',f.x,GROUND-170,'#c9a6ff',22)}
  if(g&&(isK||isP))s=Math.max(1,Math.round(s*(1-((isK?g.kickSpd:g.punchSpd)-70)*0.005)));
  // tired: moves start 10% later and recover 15% slower; exhausted: double that
  if(lv&&!base.noHit){s=Math.round(s*(1+0.1*lv));r=Math.round(r*(1+0.15*lv))}
  if(f.stunT>0){s=Math.round(s*1.5)+1;r=Math.round(r*1.3)} // stunned: everything is slow
  if(boost)s=Math.max(1,Math.floor(s*(1-bp))); // whole frames, rounded in his favour
  if(k==='blitz')s=Math.max(s,startFor(f,'punch',boost)+1); // never as quick as his reverse punch
  return s===base.startup&&r===base.recovery&&lunge===base.lunge?base:Object.assign({},base,{startup:s,recovery:r,lunge});
}
// a move's startup for this fighter right now (stats, tiredness, stun, feint boost), without side effects
function startFor(f,k,boost){
  const base=MOVES[k],g=fighterOf(f),isK=KICK_MOVES[k],isP=PUNCH_MOVES[k],lv=staLvl(f);let s=base.startup;
  if(g&&(isK||isP))s=Math.max(1,Math.round(s*(1-((isK?g.kickSpd:g.punchSpd)-70)*0.005)));
  if(lv&&!base.noHit)s=Math.round(s*(1+0.1*lv));
  if(f.stunT>0)s=Math.round(s*1.5)+1;
  if(boost)s=Math.max(1,Math.floor(s*(1-(base.feintBoost||0))));
  return s;
}
/* ---------- stamina (0-100) ----------
   every move costs stamina, a move that misses costs half as much again, and taking a hit costs 8.
   10% of everything you lose is gone for the match: it lowers your ceiling (staMax), so you can
   only refill the other 90%. It refills slowly while you're not attacking, 2.5x faster during the break.
   Cardio (1-99) sets how fast it refills and how cheap moves are. Below 40 you're tired, below 15 exhausted. */
const STA_COST={punch:6,fakeP:3,fakeK:3,blitz:12,kick:9,head:14,pkick:8,phead:10,def:10,step:8,lbf:6,hbf:6,dbf:7,back:10,fin:16,sweep:12,hook:14,sbk:14};
const staOn=()=>true; // vs CPU and online alike
function staLvl(f){return staOn()&&f&&f.sta!=null?(f.sta<15?2:f.sta<40?1:0):0}
function cardioOf(f){const g=fighterRec(f);return g&&g.cardio||80}
function spendSta(f,n){if(!staOn()||!n||f.sta==null)return;const lost=Math.min(f.sta,n*(1+(80-cardioOf(f))*0.01));f.sta-=lost;f.staMax=Math.max(0,(f.staMax==null?100:f.staMax)-lost*0.1)}
function regenSta(f,mult){if(staOn()&&f.sta!=null)f.sta=Math.min(f.staMax==null?100:f.staMax,f.sta+cardioOf(f)/99*0.03*mult)}
function drawPortraits(){ // card portraits use the same renderer as the match
  document.querySelectorAll('canvas.fig[data-i]').forEach(c=>{
    const F=FIGHTERS[+c.dataset.i],d=2,w=+c.dataset.w||84,h=+c.dataset.h||100,fc=c.dataset.f==='-1'?-1:1,k=d*0.44*h/100;if(!F)return;
    c.width=w*d;c.height=h*d;
    const q=ARC()?PXS*k:1,tc=q>1?document.createElement('canvas'):c; // pixel art: same sprite pixel size as in the match
    if(q>1){tc.width=Math.ceil(c.width/q);tc.height=Math.ceil(c.height/q)}
    const keep=ctx;ctx=tc.getContext('2d',q>1?{willReadFrequently:true}:undefined);
    try{ctx.setTransform(k/q,0,0,k/q,(fc>0?0.476:0.524)*w*d/q,(0.95*h*d-GROUND*k)/q);drawFighter({x:0,facing:fc,team:fc>0?'blue':'red',state:'idle',t:0,flash:0,walk:0,g:F,main:F.main,dark:F.dark});
      if(q>1){crisp(ctx,tc.width,tc.height);const cx=c.getContext('2d');cx.imageSmoothingEnabled=false;cx.drawImage(tc,0,0,c.width,c.height)}}
    finally{ctx=keep}
  });
}
/* ---------- character select, then the VS screen ----------
   step 0 picks you, step 1 picks the computer's fighter. Tap a fighter, or move with arrows / d-pad and confirm
   with Enter / A. Back with Esc / B. */
let sel={step:0,cur:0,lvl:'normal'},vsTimer=null;
const selOff=i=>sel.step===1&&i===SET.fighter;
function showSelect(k,two){
  local2p=!!two;
  sel={step:0,cur:validFi(SET.fighter)??0,lvl:DIFF[k]?k:'normal'};renderSelect();
}
function renderSelect(){
  state='menu';
  const you=sel.step===0,F=FIGHTERS[sel.cur];
  const tiles=FIGHTERS.map((f,i)=>{const off=selOff(i);
    return `<button class="seltile${i===sel.cur?' cur':''}${off?' dis':''}" data-sel="${i}"${off?' disabled':''}><canvas class="fig" data-i="${i}" data-w="110" data-h="130" data-f="${you?1:-1}" aria-hidden="true"></canvas><span class="nm">${f.name.split(' ')[0]}</span><span class="sm">${f.height}${f.finisher?' · finisher':''}</span>${off?`<span class="tagy">${local2p?'P1':'YOU'}</span>`:''}</button>`}).join('');
  const stats=F?STAT_ROWS.map(([k,l])=>`<div class="st"><span>${l}</span><div class="bar"><span style="width:${F[k]}%"></span></div><span class="val">${F[k]}</span></div>`).join(''):'';
  const fin=F&&F.finisher?`<p class="ht" style="color:#ffd25a;margin:6px 0 0">Finisher · ${MOVES[FIN_MOVE[F.finisher]].name.toLowerCase()}</p>`:'';
  overlay.innerHTML=`<p class="big" id="selPage" style="color:${you?'#5cc8ff':'#ff5a4a'}">${local2p?(you?'PLAYER 1 · BLUE':'PLAYER 2 · RED'):you?'CHOOSE YOUR FIGHTER':'CHOOSE OPPONENT'}</p>
    <p class="tag" style="margin:2px 0 4px">${local2p?'2 PLAYERS · '+(you?'CONTROLLER 1 OR KEYBOARD':'CONTROLLER 2'):DIFF[sel.lvl].label.toUpperCase()+' · '+(you?'PLAYER 1':'COMPUTER')}</p>
    ${local2p&&padCount<2?`<p class="how" style="margin:0 0 4px;color:#ffd25a">${padCount?'Only 1 controller found. Pair a second one by Bluetooth and press any button on it.':'No controllers found. Pair two by Bluetooth and press any button on each. (Player 1 can also use the keyboard.)'}</p>`:''}
    <div class="selgrid">${tiles}</div>
    ${F?`<div class="fcard"><h3>${F.name}</h3><p class="ht">Height · ${F.height}</p>${stats}${fin}</div>`:''}
    <button class="pick grey" data-selback="1">Back</button>`;
  overlay.classList.remove('hide');drawPortraits();
}
function selMove(dir){
  const n=FIGHTERS.length;let j=sel.cur;
  for(let s=0;s<n;s++){j=(j+dir+n)%n;if(!selOff(j))break}
  if(j!==sel.cur){sel.cur=j;renderSelect();sfx('clash')}
}
function selPick(i){
  if(!FIGHTERS[i]||selOff(i))return;
  initAudio();sfx('whoosh');
  if(sel.step===0){SET.fighter=i;saveSet();sel.step=1;sel.cur=oppIdx();renderSelect()}
  else{SET.opp=i;saveSet();showVS()}
}
function selBack(){if(sel.step===1){sel.step=0;sel.cur=SET.fighter;renderSelect()}else showLevels()}
function showVS(){
  const a=SET.fighter,b=oppIdx(),k=sel.lvl,nm=i=>FIGHTERS[i].name.split(' ')[0];
  overlay.innerHTML=`<div class="vs" id="vsPage">
      <div class="vsl"><canvas class="fig" data-i="${a}" data-w="170" data-h="210" data-f="1" aria-hidden="true"></canvas><p class="vsn" style="color:#5cc8ff">${nm(a)}</p></div>
      <p class="vsx">VS</p>
      <div class="vsr"><canvas class="fig" data-i="${b}" data-w="170" data-h="210" data-f="-1" aria-hidden="true"></canvas><p class="vsn" style="color:#ff5a4a">${nm(b)}</p></div>
    </div>
    <p class="tag">${local2p?'2 PLAYERS':DIFF[k].label.toUpperCase()} · FIRST TO ${WIN_AT}</p>`;
  overlay.classList.remove('hide');drawPortraits();
  setTimeout(()=>sfx('hit'),300);
  clearTimeout(vsTimer);vsTimer=setTimeout(vsGo,2300);
}
function vsGo(){if(!onPage('vsPage'))return;clearTimeout(vsTimer);vsTimer=null;newGame(sel.lvl)}
addEventListener('keydown',e=>{
  if(onPage('vsPage')&&(e.key==='Enter'||e.key===' ')){e.preventDefault();vsGo();return}
  if(!onPage('selPage'))return;
  if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();selMove(-1)}
  else if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();selMove(1)}
  else if(e.key==='Enter'||e.key===' '){if(document.activeElement&&document.activeElement.tagName==='BUTTON')return;e.preventDefault();selPick(sel.cur)}
  else if(e.key==='Escape'||e.key==='Backspace'){e.preventDefault();selBack()}
});
// mouse: hovering a fighter shows his stats
overlay.addEventListener('pointerover',e=>{
  if(e.pointerType!=='mouse')return;const t=e.target.closest&&e.target.closest('.seltile');
  if(t&&!t.disabled&&+t.dataset.sel!==sel.cur){sel.cur=+t.dataset.sel;renderSelect()}
});
function fighterCard(f,i){
  const stats=STAT_ROWS.map(([k,l])=>`<div class="st"><span>${l}</span><div class="bar"><span style="width:${f[k]}%"></span></div><span class="val">${f[k]}</span></div>`).join('');
  const sel=SET.fighter===i,opp=!sel&&oppIdx()===i;
  const btn=(sel?`<button class="tog" style="background:#2a9d5c;min-width:120px" disabled>✓ You</button>`:`<button class="tog" data-pick="${i}" style="min-width:120px">Play as</button>`)
    +(sel?'':opp?` <button class="tog" style="background:#c82a1e;min-width:120px" disabled>✓ Opponent</button>`:` <button class="tog" data-opp="${i}" style="min-width:120px">Fight him</button>`);
  const fin=f.finisher?`<p class="ht" style="color:#ffd25a;margin:6px 0 0">Finisher · ${MOVES[FIN_MOVE[f.finisher]].name.toLowerCase()}</p>`:'';
  return `<div class="fcard" style="${sel?'border-color:#7be3a0;box-shadow:0 0 0 2px rgba(123,227,160,.35)':opp?'border-color:#ff7a6a':''}"><div class="fhead"><canvas class="fig" data-i="${i}" style="width:84px;height:100px" aria-hidden="true"></canvas><div><h3>${f.name}</h3><p class="ht">Height · ${f.height}</p></div></div>${stats}${fin}<div style="text-align:right;margin-top:8px">${btn}</div></div>`;
}
function showFighters(){
  state='menu';
  overlay.innerHTML=`<p class="big" style="color:#7fc8ff">FIGHTERS</p>
    <p class="how" style="margin:0 0 6px">Pick who you are (<b>Play as</b>) and who the computer is (<b>Fight him</b>). Online, your friend picks his own fighter.</p>
    ${FIGHTERS.map((f,i)=>fighterCard(f,i)).join('')}
    <button class="pick grey" data-menu="1" style="margin-top:6px">Back</button>`;
  overlay.classList.remove('hide');
  overlay.scrollTop=0;
  drawPortraits();
}
function showRules(){
  state='menu';
  const keysList=isTouch
    ?`<li><b>Left stick</b> moves.</li><li><b>Right stick</b>: forward side kick, up head kick, back defensive kick.</li><li><b>REVERSE</b> and <b>BLITZ</b> buttons punch. Double tap REVERSE, or flick the right stick forward twice, to fake.</li><li>A gold <b>FINISH</b> button appears once your finisher is unlocked.</li>`
    :`<li><b>← →</b> move</li><li><b>W</b> reverse punch · <b>E</b> blitz</li><li><b>D</b> side kick · <b>F</b> head kick · <b>A</b> defensive side kick</li><li><b>1</b> together with W or D: fake</li><li>Hold <b>left Shift</b>: press (lead leg up, skip forward), then D or F to kick</li><li><b>Q</b> step in with a backfist, only against a kick</li><li><b>R</b> deep step, backfist to the body · <b>Shift+R</b> backfist to the head</li><li><b>Right Shift</b> jump back · <b>right Shift then R</b> defensive backfist</li><li><b>G</b> finisher, once it's unlocked</li>`;
  overlay.innerHTML=`<p class="big" style="color:#ffd25a">RULES</p>
    <ul class="rules">
      <li>A clean hit stops the fight: <b>1 point</b>, a <b>head kick 2 points</b>.</li>
      <li>Both land together: <b>CLASH</b>, no point, back to the start.</li>
      <li>Stepping off the mat: <b>−1</b>. Pushed off by the opponent: <b>PUSH</b>, no point.</li>
      <li>First to <b>${WIN_AT}</b>, or most points after 60 seconds. A tie goes to golden point.</li>
    </ul>
    <h2 class="sec">Counters</h2>
    <ul class="rules">
      <li>Defensive side kick or jump-back backfist beats the reverse punch.</li>
      <li>Backfist to the body ducks under head strikes and beats the blitz.</li>
      <li>Step in jumps over a side kick (or a kick fake) and counters it.</li>
      <li>A side kick thrown before a head-kicking leg lifts jams it.</li>
      <li>The reverse punch is the quickest attack. The blitz comes out a little slower, but it reaches further.</li>
      <li>Punch fake: a short step forward with both feet. Before you're back in stance, a reverse punch comes out ${Math.round(MOVES.punch.feintBoost*100)}% faster and goes ${Math.round(MOVES.punch.feintBoost*100)}% further, a blitz ${Math.round(MOVES.blitz.feintBoost*100)}%.</li>
      <li>Reverse punch, blitz and the body backfist drop your head low. For that moment a head kick reaches you even from a fighter who normally can't kick that high.</li>
    </ul>
    <h2 class="sec">Stunned</h2>
    <ul class="rules">
      <li>Caught by a head kick from too close, or blitzed while standing still: you're <b>stunned</b> (stars over your head) for the start of the next exchange.</li>
      <li>Stunned, you walk at half speed and every move comes out slower, so you need perfect timing to avoid being scored on. It wears off after about 2.5 seconds of fighting, or when anyone scores.</li>
    </ul>
    <h2 class="sec">Finishers</h2>
    <ul class="rules">
      <li>Some fighters have a finisher. Score <b>3 points in a row</b> without the opponent scoring to unlock it (the pips under your stamina bar).</li>
      <li>It's worth <b>5 points</b>, and you get one use. Once unlocked it stays ready until you use it, even if the opponent scores.</li>
      <li><b>K.O.</b> wins the match on the spot. Konstantinos: land it in its first moment on an opponent who's close and coming forward. Elena, Miltiadis and Prodromos: see below.</li>
      <li>Konstantinos: <b>jump spinning back kick</b> to the head. The body backfist still ducks under it. On a K.O. he finishes with a kick to the head of the kneeling opponent.</li>
      <li>Elena: <b>spinning hook kick</b> to the head. It reaches any head, however tall the opponent. Landing together with any kick except the defensive side kick, it wins; the defensive side kick leans away and beats it. K.O.: caught mid-kick, or in its first moment as he comes forward. On a K.O. she finishes with a kick to the head of the kneeling opponent.</li>
      <li>Prodromos: <b>jump spinning back kick</b> to the body. Ducking doesn't help, and in the air a sweep can't catch him; step in jumps over it, and Elena's hook beats it. K.O.: it lands clean, at full extension, on an opponent who isn't backing away. He crumbles and curls up on the mat, and Prodromos walks over and steps on him.</li>
      <li>Miltiadis: <b>spinning sweep</b> with the back leg. The opponent goes down. Ducking doesn't help; jumping (step in, jump back) does. It beats a kick (takes the standing leg), a reverse punch and a blitz. K.O.: his standing leg while he kicks always is; both legs usually is. At the very edge of its range it only catches the front leg: still 5 points and he goes down, but never a K.O. On a K.O. he jumps on the fallen opponent and punches.</li>
    </ul>
    <h2 class="sec">Fighter stats (1-99)</h2>
    <ul class="rules">
      <li><b>Kicks flex</b>: how high you can kick. If the opponent's head is above your reach, head kicks won't score.</li>
      <li><b>Kicks speed</b> and <b>Punches speed</b>: higher ratings make those strikes come out sooner.</li>
      <li><b>Movement speed</b>: higher ratings walk faster on the mat.</li>
      <li><b>Cardio</b>: higher ratings refill stamina faster and make every move cost less (so less is lost for good).</li>
    </ul>
    <h2 class="sec">Stamina</h2>
    <ul class="rules">
      <li>The bar under each score. Every move costs some, a miss costs extra, getting hit costs some too.</li>
      <li>It refills slowly while you're not attacking, and faster during the break after a point.</li>
      <li>10% of everything you lose is gone for the whole match (the dark red end of the bar). Spend 30 and you can only refill 27.</li>
      <li><b>Tired</b> (yellow): moves come out slower and take longer to recover from.</li>
      <li><b>Exhausted</b> (red): even slower, you walk slower and your kicks lose height.</li>
    </ul>
    <h2 class="sec">2 players on one screen</h2>
    <ul class="rules">
      <li>Pair two controllers (by Bluetooth or cable) and press any button on each, then pick <b>2 Players (same screen)</b>.</li>
      <li>Controller 1 (or the keyboard) is Blue, controller 2 is Red. Both use the buttons set in Settings.</li>
    </ul>
    <h2 class="sec">Controls</h2>
    <ul class="rules">${keysList}</ul>
    ${isTouch?'':'<p class="how">Controller: left stick moves. '+PADACT.map(([k,l])=>comboName(PADMAP[k])+' '+l.replace(/ \(.*\)/,'').toLowerCase()).join(', ')+'. Change them in Settings.</p>'}
    <button class="pick grey" data-menu="1">Back</button>`;
  overlay.classList.remove('hide');
  overlay.scrollTop=0;
}
overlay.addEventListener('keydown',e=>{if(e.target.id==='codeIn'&&e.key==='Enter')joinMatch()});
overlay.addEventListener('input',e=>{
  const k=e.target.dataset&&e.target.dataset.set;if(!k)return;
  SET[k]=+e.target.value;const o=document.getElementById('o-'+k);if(o)o.textContent=SET[k]+'%';
  applySet();saveSet();
});
overlay.addEventListener('change',e=>{if(e.target.dataset&&e.target.dataset.set==='vol'){initAudio();sfx('hit')}});
overlay.addEventListener('click',e=>{
  if(e.target.closest('#vsPage')){vsGo();return}
  const b=e.target.closest('button');if(!b)return;
  initAudio();
  const ds=b.dataset;
  if(ds.menu){if(mroom)leaveOnline();else showMenu()}
  else if(ds.cpu)showLevels();
  else if(ds.two)showSelect(diffKey,true);
  else if(ds.settings){padWait=null;showSettings()}
  else if(ds.padmap)showPadMap();
  else if(ds.assign){padWait=padWait===ds.assign?null:ds.assign;padRec=[];showPadMap()}
  else if(ds.padreset){padWait=null;padRec=[];for(const k in PADDEF)PADMAP[k]=PADDEF[k].slice();savePad();showPadMap()}
  else if(ds.rules)showRules();
  else if(ds.fighters)showFighters();
  else if(ds.pick!=null){SET.fighter=+ds.pick;saveSet();showFighters()}
  else if(ds.opp!=null){SET.opp=+ds.opp;saveSet();showFighters()}
  else if(ds.toggle){SET[ds.toggle]=!SET[ds.toggle];b.setAttribute('aria-pressed',SET[ds.toggle]);b.textContent=SET[ds.toggle]?'On':'Off';saveSet()}
  else if(ds.d)showSelect(ds.d);
  else if(ds.again)newGame(ds.again);
  else if(ds.sel!=null)selPick(+ds.sel);
  else if(ds.selback)selBack();
  else if(ds.online)showOnline();
  else if(ds.create)createMatch();
  else if(ds.join)joinMatch();
  else if(ds.leave)leaveOnline();
  else if(ds.rematch){if(findPeer('guest'))startOnlineMatch();else opponentLeft()}
});

function update(){
  if(mode==='guest'){guestUpdate();return}
  if(mode==='host')hostReadGuest();
  updateFx();
  if(state==='menu'||state==='end'||state==='lobby')return;
  if(hitstop>0){hitstop--;return}
  frame++;
  if(state==='bow'){bowStep();return}
  for(const f of[P1,CPU]){if(state==='break')regenSta(f,2.5);else if(f.state==='idle')regenSta(f,1)}
  if(state==='ready'){
    stTimer--;
    if(stTimer<=0){state='fight';sfx('bell')}
  }
  if(state==='fight'){
    if(!golden){
      timer--;
      if(timer<=0){
        timer=0;
        if(score[0]===score[1]){golden=true;addPop('GOLDEN POINT!',W/2,200,'#ffd25a',34)}
        else{startBow();return}
      }
    }
    for(const f of[P1,CPU])if(f.stunT>0)f.stunT--;
    P1.pressing=pressHeld();
    handleButtons(P1);
    moveFighter(P1,readMove());
    if(local2p){ // 2 players on one screen: the second controller plays Red
      CPU.pressing=pad2.press;buf=buf2;try{handleButtons(CPU)}finally{buf=BUF0}
      moveFighter(CPU,Math.max(-1,Math.min(1,pad2.x)));
    }else if(mode!=='host')moveFighter(CPU,aiThink());
  }
  advance(P1);advance(CPU);
  if(state==='fight')for(const f of[P1,CPU])f.lowR=Math.min(headLowNow(f),(f.lowR==null?1:f.lowR)+0.0035);
  for(const f of[P1,CPU]){f.vx=f.x-(f.lx==null?f.x:f.lx);f.lx=f.x}
  if(state==='fight'){
    separate();face();
    const a=inHit(P1,CPU),b=inHit(CPU,P1);
    // the defensive side kick is the counter to the reverse punch: it wins if both land
    // spinning hook kick: once she's turning, a kick (not the defensive side kick) that comes in range gets hooked
    const hk=(h,o,oHits)=>oHits&&h.state==='attack'&&h.mk==='hook'&&!h.hasHit&&h.t>=4&&h.t<h.move.startup+h.move.active&&hookBeats(o)&&Math.abs(o.x-h.x)<=h.move.reach+20;
    if(hk(P1,CPU,b))award(P1,CPU); // hooked him mid-kick
    else if(hk(CPU,P1,a))award(CPU,P1);
    else if(a&&b&&P1.mk==='def'&&CPU.mk==='hook')award(P1,CPU); // the defensive side kick beats the hook
    else if(a&&b&&CPU.mk==='def'&&P1.mk==='hook')award(CPU,P1);
    else if(a&&b&&P1.mk==='sweep'&&sweepBeats(CPU))award(P1,CPU); // swept him mid-attack: his strike doesn't count
    else if(a&&b&&CPU.mk==='sweep'&&sweepBeats(P1))award(CPU,P1);
    else if(a&&b&&P1.mk==='def'&&CPU.mk==='punch')award(P1,CPU);
    else if(a&&b&&CPU.mk==='def'&&P1.mk==='punch')award(CPU,P1);
    else if(a&&b){ // both land together: referee stops it, no point, back to the starting spots
      P1.hasHit=CPU.hasHit=true;sfx('clash');shake=6;hitstop=5;lastLoser=null;
      msg='CLASH';sub='NO POINT';msgCol='#ffffff';subAt=999;
      state='break';stTimer=70;
    }
    else if(a)award(P1,CPU);
    else if(b)award(CPU,P1);
    else if(isOut(P1))stepOut(P1);
    else if(isOut(CPU))stepOut(CPU);
  }else if(state==='break'){
    // the scorer keeps running through, pushing the opponent back
    if(ko!=null&&lastLoser)koFinale();
    else{moveFighter(P1,0);if(mode!=='host')moveFighter(CPU,0);separate()}
    stTimer--;
    if(stTimer<=0){if(pendingEnd)startBow();else resetPositions(45)}
  }
  tickBuf(buf);tickBuf(buf2);
}
function updateFx(){
  for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.x+=p.vx;p.y+=p.vy;p.vy+=0.2;p.vx*=0.95;if(--p.life<=0)parts.splice(i,1)}
  for(let i=pops.length-1;i>=0;i--){const p=pops[i];if(p.delay>0){p.delay--;continue}p.y-=0.6;if(--p.life<=0)pops.splice(i,1)}
  if(shake>0)shake*=0.85;if(shake<0.3)shake=0;
}

/* ---------- drawing ---------- */
/* ---------- arena: static layers drawn once into an offscreen canvas ---------- */
const bgc=document.createElement('canvas');bgc.width=W*2;bgc.height=H*2;
const bx=bgc.getContext('2d');bx.scale(2,2);
const LAMPS=[110,250,400,550,690];
function rng(seed){return()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const crowdSpots=[];
function buildArena(){
  const b=bx,R=rng(11);crowdSpots.length=0;
  b.clearRect(0,0,W,H);
  // dark roof and back wall with a cool glow behind the stands
  let g=b.createLinearGradient(0,0,0,232);g.addColorStop(0,'#030409');g.addColorStop(1,'#0b1026');
  b.fillStyle=g;b.fillRect(0,0,W,232);
  g=b.createRadialGradient(400,150,10,400,150,430);g.addColorStop(0,'rgba(60,80,190,.32)');g.addColorStop(1,'rgba(0,0,0,0)');
  b.fillStyle=g;b.fillRect(0,0,W,232);
  // lighting truss
  b.strokeStyle='#2a3043';b.lineWidth=2;
  b.beginPath();b.moveTo(0,22);b.lineTo(W,22);b.moveTo(0,36);b.lineTo(W,36);b.stroke();
  b.lineWidth=1.2;b.beginPath();for(let x=0;x<W;x+=14){b.moveTo(x,22);b.lineTo(x+7,36);b.lineTo(x+14,22)}b.stroke();
  for(const lx of LAMPS){
    b.fillStyle='#161a26';b.beginPath();b.roundRect(lx-11,36,22,16,4);b.fill();
    b.fillStyle='#fff6dc';b.beginPath();b.ellipse(lx,52,8,3,0,0,7);b.fill();
    const lg=b.createRadialGradient(lx,52,1,lx,52,30);lg.addColorStop(0,'rgba(255,240,200,.7)');lg.addColorStop(1,'rgba(255,240,200,0)');
    b.fillStyle=lg;b.fillRect(lx-30,24,60,56);
  }
  // stands: 9 rows of spectators, smaller and darker further back, lit toward the middle
  const SHIRT=[[200,60,60],[60,90,200],[230,230,235],[40,40,48],[70,150,90],[210,170,60],[120,70,160],[90,100,120]];
  const SKIN=[[233,180,138],[198,140,100],[150,100,70],[110,72,50],[240,200,165]];
  for(let r=0;r<9;r++){
    const sc=0.5+r*0.065,y=70+r*15.5,step=15*sc+3;
    b.fillStyle=`rgb(${14+r*2},${16+r*2},${32+r*3})`;b.fillRect(0,y+9*sc,W,16*sc+4);
    for(let x=-8+(r%2)*step/2;x<W+8;x+=step){
      if(R()<0.07)continue;
      const lit=(0.28+0.72*Math.max(0,1-Math.abs(x-400)/520))*(0.45+r*0.07);
      const sh=SHIRT[(R()*SHIRT.length)|0],sk=SKIN[(R()*SKIN.length)|0],c=a=>`rgb(${a.map(v=>Math.round(v*lit)).join(',')})`;
      const jx=x+(R()-0.5)*3,hy=y+(R()-0.5)*2;
      b.fillStyle=c(sh);b.beginPath();b.roundRect(jx-6*sc,hy+5*sc,12*sc,12*sc,4*sc);b.fill();
      if(R()<0.09){b.strokeStyle=c(sk);b.lineWidth=2.2*sc;b.beginPath();b.moveTo(jx-5*sc,hy+7*sc);b.lineTo(jx-8*sc,hy-6*sc);b.moveTo(jx+5*sc,hy+7*sc);b.lineTo(jx+8*sc,hy-6*sc);b.stroke()}
      b.fillStyle=c(sk);b.beginPath();b.arc(jx,hy+1*sc,4.4*sc,0,7);b.fill();
      if(R()<0.35){b.fillStyle=c([R()<0.5?30:80,22,18]);b.beginPath();b.arc(jx,hy-0.5*sc,4.6*sc,Math.PI,0);b.fill()}
      if(R()<0.025){b.fillStyle=R()<0.5?'#c82a1e':'#1468d8';b.fillRect(jx+4*sc,hy-14*sc,14*sc,9*sc);b.fillStyle='#ccc';b.fillRect(jx+3.5*sc,hy-14*sc,1.2,22*sc)}
      crowdSpots.push([jx,hy]);
    }
  }
  // railing in front of the stands
  b.fillStyle='#0a0c14';b.fillRect(0,206,W,4);
  b.fillStyle='rgba(150,180,255,.08)';b.fillRect(0,192,W,14);
  // LED advertising boards
  b.fillStyle='#07080f';b.fillRect(0,210,W,24);
  g=b.createLinearGradient(0,212,0,232);g.addColorStop(0,'#c0261c');g.addColorStop(1,'#7c140e');
  b.fillStyle=g;b.fillRect(0,212,W,20);
  b.fillStyle='#ffd25a';b.font='14px Bungee, system-ui';b.textAlign='center';b.textBaseline='middle';
  for(let x=133;x<W;x+=267)b.fillText('POINT FIGHTER CUP',x,222.5);
  b.fillStyle='rgba(0,0,0,.28)';for(let y=212;y<232;y+=2)b.fillRect(0,y,W,1);
  for(let x=0;x<W;x+=2)b.fillRect(x,212,1,20);
  // arena floor: dark and polished, with the LED boards reflected
  g=b.createLinearGradient(0,234,0,H);g.addColorStop(0,'#10131e');g.addColorStop(1,'#04050a');
  b.fillStyle=g;b.fillRect(0,234,W,H-234);
  g=b.createLinearGradient(0,234,0,262);g.addColorStop(0,'rgba(200,40,30,.28)');g.addColorStop(1,'rgba(200,40,30,0)');
  b.fillStyle=g;b.fillRect(0,234,W,28);
  // pool of light on the floor around the mat
  g=b.createRadialGradient(400,360,40,400,360,430);g.addColorStop(0,'rgba(255,240,210,.12)');g.addColorStop(1,'rgba(255,240,210,0)');
  b.fillStyle=g;b.fillRect(0,234,W,H-234);
}
buildArena();
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(buildArena);
const flashes=[];
function drawArena(){
  ctx.drawImage(bgc,0,0,W,H);
  // spotlight beams, gently swaying, onto the mat
  ctx.save();ctx.globalCompositeOperation='lighter';
  LAMPS.forEach((lx,i)=>{
    const tx=400+(lx-400)*0.55+Math.sin(frame*0.012+i*1.7)*18;
    const g=ctx.createLinearGradient(0,52,0,360);g.addColorStop(0,'rgba(255,240,210,.16)');g.addColorStop(1,'rgba(255,240,210,0)');
    ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(lx-7,52);ctx.lineTo(lx+7,52);ctx.lineTo(tx+70,360);ctx.lineTo(tx-70,360);ctx.closePath();ctx.fill();
  });
  // camera flashes in the crowd
  if(crowdSpots.length&&Math.random()<0.12)flashes.push({p:crowdSpots[(Math.random()*crowdSpots.length)|0],life:5});
  for(let i=flashes.length-1;i>=0;i--){
    const f=flashes[i],a=f.life/5;
    const g=ctx.createRadialGradient(f.p[0],f.p[1],0,f.p[0],f.p[1],9);g.addColorStop(0,`rgba(255,255,255,${a})`);g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle=g;ctx.fillRect(f.p[0]-9,f.p[1]-9,18,18);
    if(--f.life<=0)flashes.splice(i,1);
  }
  ctx.restore();
  // tatami: 7 blocks of 1 m along the fighting line, 3 deep; red blocks under the starting spots
  const hw=y=>330+(y-300)*((3.5*T-330)/(GROUND-300));
  const ex=(y,i)=>400-hw(y)+i*2*hw(y)/7;
  const ROWS=[300,337,373,410];
  // mat edge thickness
  ctx.fillStyle='#0d2a6e';ctx.beginPath();ctx.moveTo(ex(410,0),410);ctx.lineTo(ex(410,7),410);ctx.lineTo(ex(410,7),419);ctx.lineTo(ex(410,0),419);ctx.fill();
  for(let r=0;r<3;r++)for(let c=0;c<7;c++){
    const y0=ROWS[r],y1=ROWS[r+1],start=r===1&&(c===2||c===4);
    ctx.beginPath();ctx.moveTo(ex(y0,c),y0);ctx.lineTo(ex(y0,c+1),y0);ctx.lineTo(ex(y1,c+1),y1);ctx.lineTo(ex(y1,c),y1);ctx.closePath();
    ctx.fillStyle=start?'#d23026':((r+c)%2?'#2160dc':'#1c55c8');ctx.fill();
    ctx.strokeStyle='rgba(6,18,58,.55)';ctx.lineWidth=1.5;ctx.stroke();
  }
  const sg=ctx.createRadialGradient(400,GROUND,20,400,GROUND,330);sg.addColorStop(0,'rgba(255,250,235,.16)');sg.addColorStop(1,'rgba(255,250,235,0)');
  ctx.fillStyle=sg;ctx.beginPath();ctx.moveTo(ex(300,0),300);ctx.lineTo(ex(300,7),300);ctx.lineTo(ex(410,7),410);ctx.lineTo(ex(410,0),410);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=3;
  for(const x of[START_L,START_R]){ctx.beginPath();ctx.moveTo(x-6,GROUND-14);ctx.lineTo(x+6,GROUND+14);ctx.stroke()}
  // soft vignette
  const v=ctx.createRadialGradient(400,250,240,400,250,560);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,.55)');
  ctx.fillStyle=v;ctx.fillRect(0,0,W,H);
}

function getPose(f){
  if(state==='bow')return bowPose(f);
  const ST=stanceOf(f);
  if(ko!=null&&lastLoser&&(state==='break'||state==='end')){const kp=koPose(f);if(kp)return kp}
  if(swept&&f===lastLoser&&(state==='break'||state==='end')){ // swept for 5 points: falls flat, gets back up before the reset
    const e=state==='end'?999:swept-stTimer,ST2=stanceOf(f);
    if(e<12)return mix(POSE.hurt,POSE.down,ease(e/12));
    if(state==='end'||stTimer>30)return POSE.down;
    return mix(POSE.down,ST2,ease((30-stTimer)/22));
  }
  if(state==='break'&&f===lastLoser&&stTimer>45)return POSE.hurt;
  if(f.state==='attack'){
    const m=f.move,t=f.t,s=m.startup,a=m.active,r=m.recovery;
    if(f.mk==='punch'){
      // drop low and fire the punch, then 4 equal running steps:
      // steps 1-2 can score, the punch stays out through step 3, then settle
      const D=m.stepLen,LEGS=[LEG.A,LEG.B,LEG.A,LEG.B,LEG.A];
      if(t<s)return mix(ST,compose(UP.punch,LEG.A),ease(t/s));
      const k=(t-s)/D;
      if(k<4){
        const i=Math.floor(k),legs=mix(LEGS[i],LEGS[i+1],ease(k-i));
        // the punch stays out through step 3, hands come back to guard during step 4
        const up=k<3?UP.punch:mix(UP.punch,UP.run,ease(k-3));
        return compose(up,legs);
      }
      return mix(compose(UP.run,LEG.A),ST,ease((t-s-4*D)/(r-2*D)));
    }
    if(f.mk==='blitz'){
      // backfist and direct come almost together, both finished while gliding through the air
      if(t<6)return mix(ST,POSE.bCrouch,ease(t/6));
      if(t<9)return mix(POSE.bCrouch,POSE.bBack,ease((t-6)/3));
      if(t<11)return POSE.bBack;
      if(t<13)return mix(POSE.bBack,POSE.bPunch,ease((t-11)/2));
      if(t<20)return POSE.bPunch;
      // land, two running steps on into the opponent, hands back to guard, then settle
      const k=(t-20)/8;
      if(k<1)return mix(POSE.bPunch,compose(UP.run,LEG.B),ease(k));
      if(k<2)return compose(UP.run,mix(LEG.B,LEG.A,ease(k-1)));
      return mix(compose(UP.run,LEG.A),ST,ease((t-36)/(s+a+r-36)));
    }
    if(f.mk==='pkick'||f.mk==='phead'){
      const KK=f.mk==='phead'?POSE.hKick:POSE.kick;
      if(t<s)return mix(POSE.chamber,KK,ease(t/s));
      if(t<s+a)return KK;
      return mix(KK,POSE.chamber,ease((t-s-a)/r));
    }
    if(f.mk==='step'){
      if(t<3)return mix(ST,POSE.stepAir,ease(t/3));
      if(t<6)return mix(POSE.stepAir,POSE.stepFist,ease((t-3)/3));
      if(t<15)return POSE.stepFist;
      if(t<17)return mix(POSE.stepFist,POSE.stepAir,ease((t-15)/2));
      return mix(POSE.stepAir,ST,ease((t-17)/r));
    }
    if(f.mk==='back'||f.mk==='dbf'){
      const A=f.mk==='dbf'?(t<4?POSE.backAir:t<6?mix(POSE.backAir,POSE.dbfAir,ease((t-4)/2)):t<15?POSE.dbfAir:mix(POSE.dbfAir,POSE.backAir,ease((t-15)/2))):POSE.backAir;
      if(t<2)return mix(ST,A,ease(t/2));
      if(t<17)return A;
      return mix(A,ST,ease((t-17)/(s+a+r-17)));
    }
    if(f.mk==='lbf'||f.mk==='hbf'){
      const P=POSE[f.mk];
      if(t<s)return mix(ST,P,ease(t/s));
      if(t<s+a)return P;
      return mix(P,ST,ease((t-s-a)/r));
    }
    if(f.mk==='pdown')return mix(POSE.chamber,ST,ease(t/r));
    if(f.mk==='sweep'){
      const P=sweepPoses(f);
      if(t<3)return mix(ST,P.wind,ease(t/3));
      if(t<s-3)return mix(P.wind,P.spin,ease((t-3)/Math.max(1,s-6)));
      if(t<s)return mix(P.spin,P.hit,ease((t-s+3)/3));
      if(t<s+a)return P.hit;
      return mix(P.hit,ST,ease((t-s-a)/Math.min(r,12)));
    }
    if(f.mk==='sbk'){
      const P=sbkPoses(f);
      if(t<4)return mix(ST,P.wind,ease(t/4));
      if(t<s-4)return mix(P.wind,P.spin,ease((t-4)/Math.max(1,s-8)));
      if(t<s)return mix(P.spin,P.hit,ease((t-s+4)/4));
      if(t<s+a)return P.hit;
      return mix(P.hit,ST,ease((t-s-a)/Math.min(r,14)));
    }
    if(f.mk==='hook'){
      const P=hookPoses(f);
      if(t<4)return mix(ST,P.wind,ease(t/4));
      if(t<s-3)return mix(P.wind,P.spin,ease((t-4)/Math.max(1,s-7)));
      if(t<s)return mix(P.spin,P.hit,ease((t-s+3)/3));
      if(t<s+a)return P.hit;
      return mix(P.hit,ST,ease((t-s-a)/Math.min(r,14)));
    }
    if(f.mk==='fin'){
      const P=finPoses(f);
      if(t<4)return mix(ST,P.wind,ease(t/4));
      if(t<s-4)return mix(P.wind,P.air,ease((t-4)/(s-8)));
      if(t<s)return mix(P.air,P.kick,ease((t-s+4)/4));
      if(t<s+a)return P.kick;
      return mix(P.kick,ST,ease((t-s-a)/Math.min(r,14)));
    }
    if(f.mk==='fakeP'){
      if(t<s/2)return mix(ST,POSE.fakeA,ease(t/(s/2)));
      if(t<s)return mix(POSE.fakeA,POSE.fakeP,ease((t-s/2)/(s/2)));
      if(t<s+a)return POSE.fakeP;
      return mix(POSE.fakeP,ST,ease((t-s-a)/r));
    }
    if(m.fake){
      const P=POSE[f.mk];
      if(t<s)return mix(ST,P,ease(t/s));
      if(t<s+a)return P;
      return mix(P,ST,ease((t-s-a)/r));
    }
    if(f.mk==='def'){
      if(t<s){const u=t/s;return u<0.5?mix(ST,POSE.dLean,ease(u/0.5)):mix(POSE.dLean,POSE.dKick,ease((u-0.5)/0.5))}
      if(t<s+a)return POSE.dKick;
      // one big step back with the kicking leg, then switch into stance
      const rt=t-s-a;
      if(rt<12)return mix(POSE.dKick,POSE.dPlant,ease(rt/12));
      if(rt<16)return POSE.dPlant;
      return mix(POSE.dPlant,ST,ease((rt-16)/(r-16)));
    }
    const CH=f.mk==='head'?POSE.hChamber:POSE.chamber,KK=f.mk==='head'?POSE.hKick:POSE.kick;
    if(t<s){const u=t/s;return u<0.55?mix(ST,CH,ease(u/0.55)):mix(CH,KK,ease((u-0.55)/0.45))}
    if(t<s+a)return KK;
    const u=(t-s-a)/r;return u<0.5?mix(KK,CH,ease(u/0.5)):mix(CH,ST,ease((u-0.5)/0.5));
  }
  if(f.state==='press')return POSE.chamber;
  // bouncy side-on stance, shuffle feet when moving
  // tired fighters breathe harder; exhausted ones let their hands drop
  const lv=staLvl(f),amp=2+lv*1.6,spdB=0.14-lv*0.025;
  const p=mix(ST,ST,0),bob=Math.sin(frame*spdB+(f.team==='red'?1.5:0))*amp,w=Math.sin(f.walk)*5;
  for(const k of['hip','sh','hd','le','lf','re','rf'])p[k][1]+=bob;
  if(lv===2){p.lf[1]+=8;p.rf[1]+=8;p.le[1]+=4;p.re[1]+=4}
  if(f.stunT>0){const sw=Math.sin(frame*0.09)*5;p.hd[0]+=sw*1.5;p.sh[0]+=sw;p.lf[1]+=10;p.rf[1]+=10;p.le[1]+=5;p.re[1]+=5} // dazed: swaying, guard down
  p.fk[1]+=bob*0.5;p.bk[1]+=bob*0.5;
  p.ff[0]+=w;p.fk[0]+=w*0.6;p.bf[0]+=w*0.6;p.bk[0]+=w*0.4;
  return p;
}
/* ---------- fighter art: outlined, shaded body parts (fighting-game look) ----------
   the design and stance editors use this exact code, so what you see there is what the game draws */
const OL='#0d0b12',LIT=[-0.35,-0.94]; // outline colour; light from above, slightly behind
let FL=false,BLD=1; // white flash when hit; limb thickness for the build
const LOOK_DEF={skin:'#d89c74',hair:'#2a1c14',hairStyle:'short',facial:'none',top:'tshirt',topColor:'',pants:'#1b1d26',stripe:'',build:'athletic'};
const BUILDS={slim:[0.9,0.9],athletic:[1,1],heavy:[1.08,1.15]}; // [limbs, torso]
const _sh={};
function shadeC(hex,amt){ // amt > 0 lightens, < 0 darkens
  const k=hex+amt;if(_sh[k])return _sh[k];
  const n=parseInt(hex.slice(1),16),f=v=>Math.max(0,Math.min(255,Math.round(amt<0?v*(1+amt):v+(255-v)*amt)));
  return _sh[k]='#'+((1<<24)+(f(n>>16)<<16)+(f(n>>8&255)<<8)+f(n&255)).toString(16).slice(1);
}
function capsule(a,b,ra,rb){ // tapered limb segment with rounded ends
  const ang=Math.atan2(b[1]-a[1],b[0]-a[0]),c=Math.cos(ang+Math.PI/2),s=Math.sin(ang+Math.PI/2);
  ctx.beginPath();
  ctx.moveTo(a[0]+c*ra,a[1]+s*ra);ctx.lineTo(b[0]+c*rb,b[1]+s*rb);
  ctx.arc(b[0],b[1],rb,ang+Math.PI/2,ang-Math.PI/2,true);
  ctx.lineTo(a[0]-c*ra,a[1]-s*ra);
  ctx.arc(a[0],a[1],ra,ang-Math.PI/2,ang+Math.PI/2,true);
  ctx.closePath();
}
// arcade look (Settings > Pixel-art fighters): flat colour bands with hard edges, like hand-shaded sprites;
// otherwise the old smooth blend
const ARC=()=>SET.pixel!==false;
function shadeStops(g,hi,mid,lo,at){
  if(ARC()){g.addColorStop(0,hi);g.addColorStop(0.26,hi);g.addColorStop(0.26,mid);g.addColorStop(0.66,mid);g.addColorStop(0.66,lo);g.addColorStop(1,lo)}
  else{g.addColorStop(0,hi);g.addColorStop(at,mid);g.addColorStop(1,lo)}
  return g;
}
function roundGrad(a,b,w,base){ // cylinder shading across a segment
  if(FL)return '#ffffff';
  const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
  const g=ctx.createLinearGradient(mx+LIT[0]*w,my+LIT[1]*w,mx-LIT[0]*w,my-LIT[1]*w);
  return shadeStops(g,shadeC(base,0.3),base,shadeC(base,-0.42),0.45);
}
function limb2(a,b,c,r1,r2,r3,base){
  r1*=BLD;r2*=BLD;r3*=BLD;
  ctx.fillStyle=OL;capsule(a,b,r1+1.6,r2+1.6);ctx.fill();capsule(b,c,r2+1.6,r3+1.6);ctx.fill();
  ctx.fillStyle=roundGrad(a,b,r1,base);capsule(a,b,r1,r2);ctx.fill();
  ctx.fillStyle=roundGrad(b,c,r2,base);capsule(b,c,r2,r3);ctx.fill();
}
function legArt(h,k,a,cloth,stripe){
  // loose kickboxing pants: thick thigh, wide shin
  limb2(h,k,a,9,7.2,6.4,cloth);
  if(FL)return;
  const off=(P,Q,r)=>{const dx=Q[0]-P[0],dy=Q[1]-P[1],L=Math.hypot(dx,dy)||1;return[-dy/L*r,dx/L*r]};
  const o1=off(h,k,5.6*BLD),o2=off(k,a,4.6*BLD);
  ctx.strokeStyle=stripe;ctx.lineWidth=2;
  ctx.beginPath();ctx.moveTo(h[0]+o1[0],h[1]+o1[1]);ctx.lineTo(k[0]+(o1[0]+o2[0])/2,k[1]+(o1[1]+o2[1])/2);ctx.lineTo(a[0]+o2[0],a[1]+o2[1]);ctx.stroke();
  // fabric fold behind the knee
  ctx.strokeStyle='rgba(0,0,0,.35)';ctx.lineWidth=1.2;
  ctx.beginPath();ctx.moveTo(k[0]-o1[0]*0.6,k[1]-o1[1]*0.6);ctx.lineTo(k[0]-o2[0]*0.2+(a[0]-k[0])*0.18,k[1]-o2[1]*0.2+(a[1]-k[1])*0.18);ctx.stroke();
}
function bootArt(pt,ang,len,col){ // padded foot protector
  ctx.save();ctx.translate(pt[0],pt[1]);ctx.rotate(ang);
  ctx.fillStyle=OL;ctx.beginPath();ctx.roundRect(-7,-7,len+13.5,13.6,6.5);ctx.fill();
  if(FL)ctx.fillStyle='#ffffff';
  else{const g=ctx.createLinearGradient(0,-5.5,0,5.5);ctx.fillStyle=shadeStops(g,shadeC(col,0.3),col,shadeC(col,-0.4),0.5)}
  ctx.beginPath();ctx.roundRect(-5.4,-5.4,len+10.3,10.4,5);ctx.fill();
  if(!FL){ctx.fillStyle='rgba(255,255,255,.85)';ctx.fillRect(-0.6,-5.4,2.6,10.4)}
  ctx.restore();
}
function torsoArt(p,px,py,shirt,tb,top,skin){
  const ux=p.sh[0]-p.hip[0],uy=p.sh[1]-p.hip[1];
  const sw=(p.sw*1.18+2)*tb,hw=(p.hw+5)*tb;
  const shL=[p.sh[0]+px*sw,p.sh[1]+py*sw],shR=[p.sh[0]-px*sw,p.sh[1]-py*sw];
  const hpL=[p.hip[0]+px*hw,p.hip[1]+py*hw],hpR=[p.hip[0]-px*hw,p.hip[1]-py*hw];
  const cL=[p.hip[0]+ux*0.6+px*(sw+3),p.hip[1]+uy*0.6+py*(sw+3)];
  const cR=[p.hip[0]+ux*0.6-px*(sw+1.5),p.hip[1]+uy*0.6-py*(sw+1.5)];
  const top0=[p.sh[0]+ux*0.14,p.sh[1]+uy*0.14],bot=[p.hip[0]-ux*0.06,p.hip[1]-uy*0.06];
  ctx.beginPath();ctx.moveTo(hpL[0],hpL[1]);ctx.quadraticCurveTo(cL[0],cL[1],shL[0],shL[1]);
  ctx.quadraticCurveTo(top0[0],top0[1],shR[0],shR[1]);ctx.quadraticCurveTo(cR[0],cR[1],hpR[0],hpR[1]);
  ctx.quadraticCurveTo(bot[0],bot[1],hpL[0],hpL[1]);ctx.closePath();
  ctx.lineWidth=3.4;ctx.strokeStyle=OL;ctx.stroke();
  if(FL)ctx.fillStyle='#ffffff';
  else{const g=ctx.createLinearGradient(shL[0],shL[1],shR[0],shR[1]);ctx.fillStyle=shadeStops(g,shadeC(shirt,0.25),shirt,shadeC(shirt,-0.4),0.55)}
  ctx.fill();
  if(FL)return;
  // chest and side folds
  ctx.strokeStyle='rgba(0,0,0,.28)';ctx.lineWidth=1.3;
  ctx.beginPath();ctx.moveTo(p.sh[0]+px*2-ux*0.32,p.sh[1]+py*2-uy*0.32);ctx.quadraticCurveTo(p.sh[0]+px*8-ux*0.3,p.sh[1]+py*8-uy*0.3,shL[0]-ux*0.22,shL[1]-uy*0.22);ctx.stroke();
  ctx.beginPath();ctx.moveTo(hpR[0]+ux*0.25,hpR[1]+uy*0.25);ctx.lineTo(p.hip[0]+ux*0.6-px*(sw*0.5),p.hip[1]+uy*0.6-py*(sw*0.5));ctx.stroke();
  if(top==='tank'){ // scoop neck shows the upper chest
    ctx.fillStyle=skin;ctx.strokeStyle=OL;ctx.lineWidth=1.6;
    ctx.beginPath();ctx.moveTo(p.sh[0]+px*7,p.sh[1]+py*7);ctx.quadraticCurveTo(p.sh[0]-ux*0.34,p.sh[1]-uy*0.34,p.sh[0]-px*7,p.sh[1]-py*7);ctx.closePath();ctx.fill();ctx.stroke();
  }else{
    ctx.strokeStyle=shadeC(shirt,-0.45);ctx.lineWidth=2.2;
    ctx.beginPath();ctx.moveTo(p.sh[0]+px*4,p.sh[1]+py*4);ctx.quadraticCurveTo(p.sh[0]-ux*0.12,p.sh[1]-uy*0.12,p.sh[0]-px*4,p.sh[1]-py*4);ctx.stroke();
  }
}
function beltArt(p,px,py,stripe,pants,tb){ // pants waistband
  const hw=(p.hw+4.4)*tb,hpL=[p.hip[0]+px*hw,p.hip[1]+py*hw],hpR=[p.hip[0]-px*hw,p.hip[1]-py*hw];
  ctx.fillStyle=OL;capsule(hpL,hpR,5.4,5.4);ctx.fill();
  ctx.fillStyle=FL?'#ffffff':shadeC(pants,0.04);capsule(hpL,hpR,3.9,3.9);ctx.fill();
  if(!FL){ctx.strokeStyle=stripe;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(hpL[0],hpL[1]-0.8);ctx.lineTo(hpR[0],hpR[1]-0.8);ctx.stroke()}
}
function ponyArt(x,y,hair,gear){ // ponytail sticking out of the back of the headgear, tied with a band in the gear colour
  const r=[x-8,y-9],m=[x-19,y-7],t=[x-24,y+7];
  ctx.fillStyle=OL;capsule(r,m,5.4,4.6);ctx.fill();capsule(m,t,4.6,2.2);ctx.fill();
  ctx.fillStyle=FL?'#ffffff':hair;capsule(r,m,3.9,3.1);ctx.fill();capsule(m,t,3.1,0.9);ctx.fill();
  if(FL)return;
  ctx.strokeStyle=shadeC(hair,0.35);ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x-11,y-10);ctx.quadraticCurveTo(x-19,y-10,x-22,y+1);ctx.stroke();
  ctx.fillStyle=OL;ctx.beginPath();ctx.ellipse(x-11,y-8.6,2.6,4.6,0.5,0,7);ctx.fill();
  ctx.fillStyle=gear;ctx.beginPath();ctx.ellipse(x-11,y-8.6,1.4,3.4,0.5,0,7);ctx.fill();
}
function headArt(sh,hd,look,gear){
  const skin=look.skin,hair=look.hair,x=hd[0],y=hd[1],D=Math.PI/180;
  // neck
  const nb=[sh[0],sh[1]+2],nt=[x-1.5,y+8];
  ctx.fillStyle=OL;capsule(nb,nt,6.2*BLD,5.6*BLD);ctx.fill();
  ctx.fillStyle=roundGrad(nb,nt,4.6,shadeC(skin,-0.12));capsule(nb,nt,4.7*BLD,4.1*BLD);ctx.fill();
  if(look.hairStyle==='ponytail')ponyArt(x,y,hair,gear);
  // skull and jaw
  ctx.fillStyle=OL;ctx.beginPath();ctx.ellipse(x,y,11.6,13.1,0,0,7);ctx.fill();
  ctx.beginPath();ctx.ellipse(x+4,y+6.4,7.6,6.8,0.25,0,7);ctx.fill();
  if(FL)ctx.fillStyle='#ffffff';
  else{const g=ctx.createRadialGradient(x+3,y-3,2,x,y,14);ctx.fillStyle=shadeStops(g,shadeC(skin,0.18),skin,shadeC(skin,-0.35),0.6)}
  ctx.beginPath();ctx.ellipse(x,y,10,11.5,0,0,7);ctx.fill();
  ctx.beginPath();ctx.ellipse(x+4,y+6.4,6,5.2,0.25,0,7);ctx.fill();
  if(!FL){
    // sideburn, facial hair
    ctx.fillStyle=hair;ctx.beginPath();ctx.roundRect(x+2.2,y-2,2.4,7.5,1.2);ctx.fill();
    if(look.facial==='stubble'){
      ctx.globalAlpha=0.38;ctx.beginPath();ctx.ellipse(x+5,y+7.4,5.6,4.2,0.25,0,7);ctx.fill();ctx.fillRect(x+6.5,y+4.2,4.6,1.6);ctx.globalAlpha=1;
    }else if(look.facial==='beard'){
      ctx.strokeStyle=OL;ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(x+2.4,y+3);ctx.quadraticCurveTo(x+3,y+12.6,x+8.4,y+12.2);ctx.quadraticCurveTo(x+11.4,y+11.4,x+10.8,y+6);ctx.lineTo(x+4,y+4.6);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.roundRect(x+6,y+4.1,5.4,2,1);ctx.fill();
    }
    // nose, brow, eye, mouthguard
    ctx.fillStyle=skin;ctx.strokeStyle=OL;ctx.lineWidth=1.3;
    ctx.beginPath();ctx.moveTo(x+9.4,y-2.5);ctx.lineTo(x+12.6,y+2.6);ctx.lineTo(x+9.6,y+3.6);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.strokeStyle=shadeC(hair,-0.3);ctx.lineWidth=1.9;ctx.beginPath();ctx.moveTo(x+2.8,y-4.6);ctx.lineTo(x+9.6,y-3.4);ctx.stroke();
    ctx.fillStyle='#f4f1ea';ctx.beginPath();ctx.ellipse(x+6.6,y-0.8,2.1,1.5,0,0,7);ctx.fill();
    ctx.fillStyle=OL;ctx.beginPath();ctx.ellipse(x+7.4,y-0.7,1.1,1.3,0,0,7);ctx.fill();
    if(look.facial!=='beard'){ctx.strokeStyle=shadeC(skin,-0.45);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+4,y+2);ctx.quadraticCurveTo(x+6,y+4.5,x+9,y+4.2);ctx.stroke()}
    ctx.fillStyle=gear;ctx.strokeStyle=OL;ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x+6.4,y+6.4,4.6,2.6,1.2);ctx.fill();ctx.stroke();
  }
  if(look.noGear){ // headgear gone: just his hair
    if(!FL){ctx.fillStyle=hair;ctx.beginPath();ctx.arc(x-1,y-1,11.4,Math.PI*1.02,Math.PI*1.98);ctx.quadraticCurveTo(x+4,y-6,x-11,y+1);ctx.fill()}
    return;
  }
  // padded headgear in the gear colour: crown, forehead bar and ear guard, face left open
  ctx.beginPath();ctx.arc(x,y,13.8,150*D,322*D);ctx.arc(x,y,9.2,322*D,150*D,true);ctx.closePath();
  ctx.lineWidth=3;ctx.strokeStyle=OL;ctx.stroke();
  if(FL)ctx.fillStyle='#ffffff';
  else{const g=ctx.createLinearGradient(x,y-14,x,y+6);ctx.fillStyle=shadeStops(g,shadeC(gear,0.32),gear,shadeC(gear,-0.38),0.5)}
  ctx.fill();
  ctx.fillStyle=OL;ctx.beginPath();ctx.arc(x-1.8,y+2.2,7,0,7);ctx.fill();
  ctx.fillStyle=FL?'#ffffff':gear;ctx.beginPath();ctx.arc(x-1.8,y+2.2,5.4,0,7);ctx.fill();
  if(!FL){ctx.strokeStyle=shadeC(gear,-0.45);ctx.lineWidth=1.3;ctx.beginPath();ctx.arc(x-1.8,y+2.2,2.6,0,7);ctx.stroke();
    ctx.strokeStyle=OL;ctx.lineWidth=1.6;ctx.beginPath();ctx.moveTo(x+0.5,y+7.4);ctx.lineTo(x+4.4,y+11.8);ctx.stroke()}
}
function armArt(s,e,f,skin,shirt,glove,top){
  limb2(s,e,f,5,4.1,3.5,skin);
  if(top==='rashguard'){ // long sleeves to the wrist
    const w=[e[0]+(f[0]-e[0])*0.78,e[1]+(f[1]-e[1])*0.78];
    ctx.fillStyle=OL;capsule(s,e,6.7*BLD,5.7*BLD);ctx.fill();capsule(e,w,5.7*BLD,5*BLD);ctx.fill();
    ctx.fillStyle=roundGrad(s,e,5.2,shirt);capsule(s,e,5.2*BLD,4.3*BLD);ctx.fill();
    ctx.fillStyle=roundGrad(e,w,4.3,shirt);capsule(e,w,4.3*BLD,3.7*BLD);ctx.fill();
  }else if(top!=='tank'){ // short sleeve
    const m=[s[0]+(e[0]-s[0])*0.5,s[1]+(e[1]-s[1])*0.5];
    ctx.fillStyle=OL;capsule(s,m,7.2*BLD,6.4*BLD);ctx.fill();
    ctx.fillStyle=roundGrad(s,m,5.6,shirt);capsule(s,m,5.7*BLD,4.9*BLD);ctx.fill();
  }
  // glove in the gear colour
  const ang=Math.atan2(f[1]-e[1],f[0]-e[0]);
  ctx.save();ctx.translate(f[0],f[1]);ctx.rotate(ang);
  ctx.fillStyle=OL;ctx.beginPath();ctx.roundRect(-8.4,-5.8,7,11.6,3);ctx.fill();
  ctx.fillStyle=FL?'#ffffff':'#e8ebf2';ctx.beginPath();ctx.roundRect(-7.1,-4.5,5,9,2);ctx.fill();
  ctx.fillStyle=OL;ctx.beginPath();ctx.ellipse(1.8,0,8.4,7.4,0,0,7);ctx.fill();
  if(FL)ctx.fillStyle='#ffffff';
  else{const g=ctx.createRadialGradient(3,-3,1,1.8,0,8.4);ctx.fillStyle=shadeStops(g,shadeC(glove,0.4),glove,shadeC(glove,-0.4),0.55)}
  ctx.beginPath();ctx.ellipse(1.8,0,6.9,6,0,0,7);ctx.fill();
  if(!FL){
    ctx.strokeStyle=shadeC(glove,-0.5);ctx.lineWidth=1.2;
    ctx.beginPath();ctx.arc(2.2,0,4.5,-1.1,1.1);ctx.stroke(); // knuckle seam
    ctx.fillStyle=shadeC(glove,-0.22);ctx.strokeStyle=OL;ctx.beginPath();ctx.ellipse(-0.8,4.2,3.4,2.1,0.2,0,7);ctx.fill();ctx.stroke(); // thumb
  }
  ctx.restore();
}
// the whole fighter in his own coordinates (feet at 0, facing right); gear (headgear, gloves, foot pads) is passed in
function drawBody(p,look,gear,gearDark){
  const bd=BUILDS[look.build]||BUILDS.athletic;BLD=bd[0];
  const shirt=look.topColor||gear,stripe=look.stripe||gear,pants=look.pants||'#1b1d26';
  const sx=p.sh[0]-p.hip[0],sy=p.sh[1]-p.hip[1],L=Math.hypot(sx,sy)||1,px=-sy/L,py=sx/L;
  const shL=[p.sh[0]+px*p.sw,p.sh[1]+py*p.sw],shR=[p.sh[0]-px*p.sw,p.sh[1]-py*p.sw];
  const hpL=[p.hip[0]+px*p.hw,p.hip[1]+py*p.hw],hpR=[p.hip[0]-px*p.hw,p.hip[1]-py*p.hw];
  ctx.lineCap='round';ctx.lineJoin='round';
  legArt(hpR,p.bk,p.bf,shadeC(pants,-0.3),shadeC(stripe,-0.2));bootArt(p.bf,p.bfa,p.bfl,gearDark); // far leg
  torsoArt(p,px,py,shirt,bd[1],look.top,look.skin);
  beltArt(p,px,py,stripe,pants,bd[1]);
  legArt(hpL,p.fk,p.ff,pants,stripe);bootArt(p.ff,p.ffa,p.ffl,gear);                                // lead (kicking) leg
  headArt(p.sh,p.hd,look,gear);
  armArt(shR,p.re,p.rf,shadeC(look.skin,-0.1),shadeC(shirt,-0.12),gearDark,look.top);                 // rear (reverse punch) arm
  armArt(shL,p.le,p.lf,look.skin,shirt,gear,look.top);                                                 // lead arm
  BLD=1;
}
const validFi=i=>Number.isInteger(i)&&i>=0&&i<FIGHTERS.length?i:null;
// whose looks/stance to use: vs CPU the Fighters-page pick; online, the fighter each player picked
function fighterRec(f){
  return f.g||fighterOf(f);
}
function finPoses(f){ // the fighter's own finisher poses (from the pose editor) over the defaults
  const g=fighterRec(f),o=g&&g.finPose;if(!o)return FIN_POSE;
  return{wind:Object.assign({},FIN_POSE.wind,o.wind),air:Object.assign({},FIN_POSE.air,o.air),kick:Object.assign({},FIN_POSE.kick,o.kick)};
}
function hookPoses(f){ // the fighter's own hook kick poses (from the pose editor) over the defaults
  const g=fighterRec(f),o=g&&g.finisher==='hook'&&g.finPose;if(!o)return HOOK_POSE;
  return{wind:Object.assign({},HOOK_POSE.wind,o.wind),spin:Object.assign({},HOOK_POSE.spin,o.spin),hit:Object.assign({},HOOK_POSE.hit,o.hit)};
}
function sbkPoses(f){ // the fighter's own back kick poses (from the pose editor) over the defaults
  const g=fighterRec(f),o=g&&g.finisher==='sbk'&&g.finPose;if(!o)return SBK_POSE;
  return{wind:Object.assign({},SBK_POSE.wind,o.wind),spin:Object.assign({},SBK_POSE.spin,o.spin),hit:Object.assign({},SBK_POSE.hit,o.hit)};
}
function sweepPoses(f){ // the fighter's own sweep poses (from the pose editor) over the defaults
  const g=fighterRec(f),o=g&&g.finisher==='sweep'&&g.finPose;if(!o)return SWEEP_POSE;
  return{wind:Object.assign({},SWEEP_POSE.wind,o.wind),spin:Object.assign({},SWEEP_POSE.spin,o.spin),hit:Object.assign({},SWEEP_POSE.hit,o.hit)};
}
// the jump spinning back kick and the spinning sweep turn him all the way round: 0 = facing the opponent, PI = back to him
function spinOf(f){
  if(f.state!=='attack'||(f.mk!=='fin'&&f.mk!=='sweep'&&f.mk!=='hook'&&f.mk!=='sbk')||!f.move)return 0;
  const t=f.t,s=f.move.startup,a=f.move.active,t0=f.mk==='sweep'?3:4;
  if(t<t0)return 0;
  if(t<s)return Math.PI*(t-t0)/(s-t0);
  if(t<s+a)return Math.PI;
  return Math.PI*(1+Math.min(1,(t-s-a)/12));
}
function stanceOf(f){const g=fighterRec(f);return g&&g.stance?Object.assign({},POSE.stance,g.stance):POSE.stance}
function drawFighter(f){
  const p=getPose(f);
  FL=f.flash>0&&(f.flash>>1)%2===0;
  const main=f.main||(f.team==='blue'?'#1e74e8':'#dc322b'),dark=f.dark||(f.team==='blue'?'#0e4398':'#931b15');
  const g=fighterRec(f),sc=S*(g?g.heightM/1.81:1); // drawn to the fighter's real height
  const look=Object.assign({},LOOK_DEF,g&&g.look);
  if(ko!=null&&koType()==='jsbk'&&f===lastLoser&&(state==='end'||koT()>=KO_HIT.jsbk))look.noGear=true; // kicked clean off
  // headgear, gloves and foot pads match the fighter's pants when he has his own look
  const gear=g&&g.look&&g.look.pants?g.look.pants:main,gearDark=g&&g.look&&g.look.pants?shadeC(g.look.pants,-0.35):dark;
  // small hop while the blitz glides, so he's clearly off the mat
  const pressing=f.state==='press'||(f.state==='attack'&&f.move&&f.move.press);
  const hop=f.state==='attack'&&f.mk==='blitz'&&f.t>=6&&f.t<20?Math.sin((f.t-6)/14*Math.PI)*7:f.state==='attack'&&f.mk==='step'&&f.t>=2&&f.t<17?Math.sin((f.t-2)/15*Math.PI)*16:f.state==='attack'&&(f.mk==='back'||f.mk==='dbf')&&f.t>=1&&f.t<16?Math.sin((f.t-1)/15*Math.PI)*14:f.state==='attack'&&(f.mk==='fin'||f.mk==='sbk')&&f.move&&f.t>=4&&f.t<f.move.startup+f.move.active+8?Math.sin((f.t-4)/(f.move.startup+f.move.active+4)*Math.PI)*24:pressing?Math.abs(Math.sin((f.pt||0)*0.3))*4:0;
  let hop2=hop;
  if(ko!=null&&state==='break'&&koType()==='sweep'&&f===(ko===0?P1:CPU)){const t=koT();if(t>=24&&t<44)hop2=Math.sin((t-24)/20*Math.PI)*40} // jumping on him
  ctx.save();ctx.translate(f.x,GROUND);
  ctx.fillStyle='rgba(0,0,0,.38)';ctx.beginPath();ctx.ellipse(0,2,46*sc*Math.max(0.3,1-hop2/40),9*Math.max(0.3,1-hop2/40),0,0,7);ctx.fill();
  ctx.translate(0,-hop2*S);
  const cs=Math.cos(spinOf(f)),sx=(cs<0?-1:1)*Math.max(0.12,Math.abs(cs)); // spinning: squash through edge-on, then turned round
  ctx.scale(f.facing*sc*sx,sc);
  drawBody(p,look,gear,gearDark);
  if(f.stunT>0&&state!=='end'&&(f.stunT>40||(frame>>2)%2))drawStars(p.hd);
  ctx.restore();FL=false;
}

// stunned: three stars circling over his head (drawn in the fighter's own coordinates)
function drawStars(hd){
  for(let k=0;k<3;k++){
    const an=frame*0.12+k*2.094,x=hd[0]+Math.cos(an)*17,y=hd[1]-20+Math.sin(an)*4.5;
    ctx.beginPath();
    for(let j=0;j<10;j++){const r=j%2?2.6:6.2,b=-Math.PI/2+j*Math.PI/5;ctx.lineTo(x+Math.cos(b)*r,y+Math.sin(b)*r)}
    ctx.closePath();ctx.fillStyle='#ffd25a';ctx.fill();ctx.strokeStyle=OL;ctx.lineWidth=1.4;ctx.stroke();
  }
}
// Konstantinos's K.O.: the kick sends the opponent's headgear flying (worked out from the K.O. clock, so both screens agree)
function drawFlyingHeadgear(){
  if(ko==null||koType()!=='jsbk'||!lastLoser||(state!=='break'&&state!=='end'&&state!=='bow'))return;
  const t=(state==='end'?KO_T:koT())-KO_HIT.jsbk;if(t<0)return;
  const L=lastLoser,g=fighterRec(L),col=g&&g.look&&g.look.pants?g.look.pants:(L.team==='blue'?'#1e74e8':'#dc322b');
  const dir=-L.facing,x0=L.x-dir*8,y0=GROUND-100,tt=Math.min(t,40);
  const x=x0+dir*5.5*tt,y=Math.min(GROUND-8,y0-8*tt+0.42*tt*tt),rot=t<40?tt*0.35*dir:14*dir;
  ctx.save();ctx.translate(x,y);ctx.rotate(rot);
  ctx.fillStyle=OL;ctx.beginPath();ctx.arc(0,0,16,Math.PI,0);ctx.closePath();ctx.fill();
  ctx.fillStyle=col;ctx.beginPath();ctx.arc(0,0,13,Math.PI,0);ctx.closePath();ctx.fill();
  ctx.fillStyle=shadeC(col,0.3);ctx.beginPath();ctx.arc(-3,-5,5,Math.PI,0);ctx.fill();
  ctx.restore();
}
// pixel-art fighters: drawn at low resolution into a small canvas, edges snapped hard, then blown up
// without smoothing, so they read as chunky sprites (one sprite pixel = 1.5 game units)
const PXS=1.5;let pxc=null,pxx=null;
function crisp(c,w,h){ // no soft half-transparent edges: each pixel is either there or not (shadows stay see-through)
  const d=c.getImageData(0,0,w,h),a=d.data;
  for(let i=3;i<a.length;i+=4){if(a[i]<50)a[i]=0;else if(a[i]>150)a[i]=255}
  c.putImageData(d,0,0);
}
function drawFighters(order){
  if(!ARC()){order.forEach(drawFighter);return}
  if(!pxc){pxc=document.createElement('canvas');pxc.width=W/PXS;pxc.height=H/PXS;pxx=pxc.getContext('2d',{willReadFrequently:true})}
  const keep=ctx;ctx=pxx;
  try{ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,pxc.width,pxc.height);ctx.setTransform(1/PXS,0,0,1/PXS,0,0);order.forEach(drawFighter);crisp(pxx,pxc.width,pxc.height)}
  finally{ctx=keep}
  ctx.imageSmoothingEnabled=false;ctx.drawImage(pxc,0,0,W,H);ctx.imageSmoothingEnabled=true;
}
function drawHUD(){
  ctx.textBaseline='middle';
  // slanted arcade plates (hard drop shadow, no rounded corners)
  const plate=(x,y,w,h,k)=>{ctx.beginPath();ctx.moveTo(x+k,y);ctx.lineTo(x+w,y);ctx.lineTo(x+w-k,y+h);ctx.lineTo(x,y+h);ctx.closePath()};
  const box=(x,col,label,val)=>{
    ctx.fillStyle='#000';plate(x+4,16,150,58,12);ctx.fill();
    ctx.fillStyle=col;plate(x,12,150,58,12);ctx.fill();
    ctx.fillStyle='rgba(0,0,0,.25)';plate(x+3,52,144,18,4);ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.92)';ctx.font='12px Bungee, system-ui';ctx.textAlign='left';ctx.fillText(label,x+16,28);
    ctx.fillStyle='#fff';ctx.font='34px Bungee, system-ui';ctx.textAlign='right';ctx.fillText(val,x+132,46);
  };
  const meName=FIGHTERS[SET.fighter]?FIGHTERS[SET.fighter].name.split(' ')[0]:'YOU';
  const foeName=FIGHTERS[oppIdx()]?FIGHTERS[oppIdx()].name.split(' ')[0]:'CPU';
  const nm=i=>i!=null&&FIGHTERS[i]?FIGHTERS[i].name.split(' ')[0]:'FRIEND';
  const blueLab=mode==='cpu'?meName:nm(netFi[0]);
  const redLab=mode==='cpu'?foeName:nm(netFi[1]);
  const shown=[score[0],score[1]];
  if(state==='break'&&stTimer>subAt&&lastAward)shown[lastAward.i]-=lastAward.pts;
  box(14,'#1468d8',blueLab,shown[0]);box(W-164,'#c82a1e',redLab,shown[1]);
  if(staOn()&&P1){
    const bar=(x,v,mx)=>{ctx.fillStyle='rgba(0,0,0,.55)';ctx.beginPath();ctx.roundRect(x,74,150,8,4);ctx.fill();
      ctx.fillStyle=v<15?'#ff4a3a':v<40?'#ffc83a':'#43d17a';ctx.beginPath();ctx.roundRect(x+1,75,Math.max(0,148*v/100),6,3);ctx.fill();
      // the part lost for good: dark red from the ceiling to the end, with a white tick at the ceiling
      if(mx<100){ctx.fillStyle='rgba(120,20,20,.9)';ctx.fillRect(x+1+148*mx/100,75,148*(100-mx)/100,6);ctx.fillStyle='#fff';ctx.fillRect(x+148*mx/100,73,2,10)}};
    bar(14,P1.sta,P1.staMax);bar(W-164,CPU.sta,CPU.staMax);
  }
  // finisher: 3 streak pips under the bar, gold FINISHER READY when it's unlocked
  [[P1,14,0],[CPU,W-164,1]].forEach(([f,x,i])=>{
    if(!f||!hasFin(f))return;
    if(finReady[i]){ctx.globalAlpha=0.65+0.35*Math.sin(frame*0.2);ctx.fillStyle='#ffd25a';ctx.font='12px Bungee, system-ui';ctx.textAlign=i?'right':'left';ctx.fillText('FINISHER READY',i?x+150:x,94);ctx.globalAlpha=1;return}
    for(let k=0;k<3;k++){ctx.fillStyle=k<Math.min(3,streak[i])?'#ffd25a':'rgba(255,255,255,.22)';ctx.beginPath();ctx.arc((i?x+150-6-k*14:x+6+k*14),93,4.5,0,7);ctx.fill()}
  });
  ctx.fillStyle='#000';plate(W/2-58,16,124,58,12);ctx.fill();ctx.fillStyle='#141a30';plate(W/2-62,12,124,58,12);ctx.fill();
  ctx.strokeStyle='#ffd25a';ctx.lineWidth=2;plate(W/2-62,12,124,58,12);ctx.stroke();
  ctx.textAlign='center';
  if(golden){ctx.fillStyle='#ffd25a';ctx.font='16px Bungee, system-ui';ctx.fillText('GOLDEN',W/2,32);ctx.fillText('POINT',W/2,52)}
  else{const sec=Math.ceil(timer/60);ctx.fillStyle=sec<=10?'#ff6b5a':'#fff';ctx.font='34px Bungee, system-ui';ctx.fillText(sec,W/2,44)}
  ctx.fillStyle='rgba(255,255,255,.6)';ctx.font='700 13px Barlow, system-ui';ctx.fillText('First to '+WIN_AT,W/2,84);
}
function bigText(t,y,size,col){
  ctx.font=size+'px Bungee, system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.lineWidth=8;ctx.strokeStyle='rgba(0,0,0,.75)';ctx.strokeText(t,W/2,y);ctx.fillStyle=col;ctx.fillText(t,W/2,y);
}
function render(){
  ctx.save();
  if(shake&&SET.shake)ctx.translate((Math.random()-0.5)*shake,(Math.random()-0.5)*shake);
  drawArena();
  if(P1){
    // the attacker is drawn on top so the punch/kick reads clearly
    const order=CPU.state==='attack'?[P1,CPU]:[CPU,P1];
    drawFighters(order);
    drawFlyingHeadgear();
    for(const p of parts){ctx.globalAlpha=Math.min(1,p.life/20);ctx.fillStyle=p.col;ctx.fillRect(p.x-2,p.y-2,4,4)}
    ctx.globalAlpha=1;
    for(const p of pops){
      if(p.delay>0)continue;
      ctx.globalAlpha=Math.min(1,p.life/20);ctx.font=p.size+'px Bungee, system-ui';ctx.textAlign='center';
      ctx.lineWidth=6;ctx.strokeStyle='rgba(0,0,0,.7)';ctx.strokeText(p.text,p.x,p.y);ctx.fillStyle=p.col;ctx.fillText(p.text,p.x,p.y);
    }
    ctx.globalAlpha=1;
  }
  ctx.restore();
  const fb=document.getElementById('finBtn');
  if(fb){const me=mode==='guest'?CPU:P1,show=isTouch&&state==='fight'&&!!me&&canFin(me);if((fb.style.display!=='none')!==show)fb.style.display=show?'flex':'none'}
  if(!P1)return;
  drawHUD();
  if(state==='ready')bigText(stTimer>28?'READY...':'FIGHT!',150,stTimer>28?40:56,stTimer>28?'#fff':'#ffd25a');
  if(state==='bow'){const b=bowWinner();bigText((b===0?'BLUE':'RED')+' WINS!',130,40,b===0?'#5cc8ff':'#ff5a4a')}
  if(state==='break'){bigText('STOP!',120,30,'#fff');bigText(msg,158,40,msgCol);if(stTimer<=subAt)bigText(sub,194,20,'#ffd25a')}
}

if(!CanvasRenderingContext2D.prototype.roundRect){CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h){this.rect(x,y,w,h)}}

let last=performance.now(),acc=0;
function loop(now){
  acc+=Math.min(100,now-last);last=now;
  pollPad();
  while(acc>=1000/60){update();acc-=1000/60}
  if(mroom&&state==='lobby'&&(++lobbyTick%30===0))lobbyCheck();
  if(mroom&&(mode==='host'||mode==='guest')&&state!=='lobby'&&state!=='menu'){
    if(mode==='host'&&P1&&(++netTick%2===0))mroom.presence({snap:makeSnap()}).catch(()=>{});
    if(findPeer(mode==='host'?'guest':'host'))peerGoneAt=0;
    else if(!peerGoneAt)peerGoneAt=now;
    else if(now-peerGoneAt>4000)opponentLeft();
  }
  render();requestAnimationFrame(loop);
}
showMenu();requestAnimationFrame(loop);
// installable app: works offline and picks up new versions automatically
if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
