import { WORLD_SIZE, SECTORS, PLANETS, FACTIONS, ENEMY_TEMPLATES } from './worldData.js';
import { getEffectiveShipStats, getFlagship, getFactionStance } from './state.js';
import { setEngineThrust, playSfx } from './audio.js';

const TAU = Math.PI * 2;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const angleDelta = (a, b) => ((b - a + Math.PI * 3) % TAU) - Math.PI;
const rand = (seed) => { let x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const factionColor = (id) => FACTIONS?.[id]?.color || ({guild:'#58d8ff',corsairs:'#ff715e',concord:'#f4d36a',freeholders:'#a8e68b'}[id] || '#d6e8ff');

/** Canvas based flight, scanner, escort and fleet combat simulation. */
export class SpaceEngine {
  constructor(canvas, state, cb = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.state = state;
    this.cb = cb;
    this.running = false;
    this.paused = false;
    this.lastTime = 0;
    this.dpr = 1;
    this.w = 1; this.h = 1;
    this.camera = { x: state.shipPos?.x ?? 2000, y: state.shipPos?.y ?? 2220 };
    this.ship = { x: state.shipPos?.x ?? 2000, y: state.shipPos?.y ?? 2220, angle: state.shipPos?.angle ?? -Math.PI / 2, vx: 0, vy: 0, speed: 0 };
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, active: false, down: false };
    this.joystick = { x: 0, y: 0, active: false };
    this.particles = [];
    this.lasers = [];
    this.asteroids = Array.from({length:42}, (_,i)=>({x:rand(i+9)*WORLD_SIZE,y:rand(i+93)*WORLD_SIZE,r:8+rand(i+233)*26,rot:rand(i+57)*TAU,drift:(rand(i+83)-.5)*.11}));
    this.stars = Array.from({length:420}, (_,i)=>({x:rand(i+501)*WORLD_SIZE,y:rand(i+891)*WORLD_SIZE,z:.18+rand(i+321)*.82,r:.5+rand(i+741)*1.45,tw:rand(i+17)*TAU}));
    this.ships = [];
    this.escortByUid = new Map();
    this.enemies = [];
    this.battle = null;
    this.target = null;
    this.focusFire = false;
    this.fireHeld = false;
    this.fireTimer = 0;
    this.promptPlanet = null; this.promptGate = null; this.promptSkirmish = null;
    this.warp = 0;
    this.tick = 0;
    this.lastHud = 0;
    this.lastPrompt = 0;
    this.sector = () => SECTORS?.[this.state.sectorId] || Object.values(SECTORS || {})[0] || {};
    this.seedAmbient();
    this.resize();
    this.bind();
  }
  bind() {
    this._resize = () => this.resize();
    this._keydown = e => { const k=e.key.toLowerCase(); if([' ','arrowup','arrowdown','arrowleft','arrowright','tab'].includes(k)) e.preventDefault(); this.keys.add(k); if(k===' '){this.fireHeld=true;this.fire();} if(k==='f') this.toggleFocusFire(); if(k==='e') this.interact(); };
    this._keyup = e => {this.keys.delete(e.key.toLowerCase()); if(e.key===' ')this.fireHeld=false;};
    this._move = e => {const r=this.canvas.getBoundingClientRect();this.pointer.x=e.clientX-r.left;this.pointer.y=e.clientY-r.top;this.pointer.active=true;};
    this._down = e => {this._move(e);this.pointer.down=true;this.canvas.setPointerCapture?.(e.pointerId);};
    this._up = () => {this.pointer.down=false;};
    window.addEventListener('resize',this._resize); window.addEventListener('keydown',this._keydown); window.addEventListener('keyup',this._keyup);
    this.canvas.addEventListener('pointermove',this._move); this.canvas.addEventListener('pointerdown',this._down); this.canvas.addEventListener('pointerup',this._up); this.canvas.addEventListener('pointercancel',this._up);
  }
  destroy(){this.stop();window.removeEventListener('resize',this._resize);window.removeEventListener('keydown',this._keydown);window.removeEventListener('keyup',this._keyup);this.canvas.removeEventListener('pointermove',this._move);this.canvas.removeEventListener('pointerdown',this._down);this.canvas.removeEventListener('pointerup',this._up);this.canvas.removeEventListener('pointercancel',this._up);setEngineThrust(0,true);}
  resize(){const r=this.canvas.getBoundingClientRect();this.dpr=Math.min(window.devicePixelRatio||1,2);this.w=Math.max(1,r.width);this.h=Math.max(1,r.height);this.canvas.width=Math.round(this.w*this.dpr);this.canvas.height=Math.round(this.h*this.dpr);this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);}
  start(){if(this.running)return;this.running=true;this.lastTime=performance.now();this.raf=requestAnimationFrame(t=>this.frame(t));}
  stop(){this.running=false;if(this.raf)cancelAnimationFrame(this.raf);}
  setPaused(v){this.paused=!!v;setEngineThrust(0,this.paused);}
  setJoystick(x,y,active=true){this.joystick={x:clamp(x,-1,1),y:clamp(y,-1,1),active};}
  setFire(v){this.fireHeld=!!v;if(v)this.fire();}
  frame(now){if(!this.running)return;const dt=Math.min(.05,Math.max(0,(now-this.lastTime)/1000));this.lastTime=now;this.update(dt);this.render();this.raf=requestAnimationFrame(t=>this.frame(t));}
  seedAmbient(){const plans=Object.values(PLANETS||{}).filter(p=>p.sectorId===this.state.sectorId);this.ambient=[];for(let i=0;i<8;i++){const a=i*2.4+rand(i+14),p=plans[i%Math.max(1,plans.length)];this.ambient.push({x:(p?.x||2200)+Math.cos(a)*(500+rand(i+4)*900),y:(p?.y||2200)+Math.sin(a)*(500+rand(i+7)*900),angle:a+Math.PI/2,v:.3+rand(i+88)*.5,faction:i%3===0?'corsairs':(i%2?'guild':'freeholders'),phase:rand(i+1)*TAU});}this.ambientSkirmish=this.state.sectorId==='vespera'?Array.from({length:6},(_,i)=>({x:2680+(i%3-1)*110,y:1950+(i<3?-90:90),angle:i<3?Math.PI/2:-Math.PI/2,faction:i<3?'guild':'corsairs',phase:i*.9,fire:.5+rand(i+335)})):[];}
  update(dt){if(this.paused)return;this.tick+=dt;this.fireTimer-=dt;this.warp=Math.max(0,this.warp-dt*.72);
    let turn=(this.keys.has('a')||this.keys.has('arrowleft')? -1:0)+(this.keys.has('d')||this.keys.has('arrowright')?1:0);
    let thrust=(this.keys.has('w')||this.keys.has('arrowup')?1:0)-(this.keys.has('s')||this.keys.has('arrowdown')?1:0);
    if(this.joystick.active){turn=this.joystick.x;thrust=Math.max(thrust,-this.joystick.y);}
    if(this.pointer.down){const wx=this.camera.x+(this.pointer.x-this.w/2),wy=this.camera.y+(this.pointer.y-this.h/2);const aim=Math.atan2(wy-this.ship.y,wx-this.ship.x);turn=clamp(angleDelta(this.ship.angle,aim)*2.1,-1,1);}
    const stats=this.playerStats();this.ship.angle+=turn*2.55*dt;
    const accel=thrust>0?stats.speed*1.35:stats.speed*.8;
    this.ship.vx+=Math.cos(this.ship.angle)*thrust*accel*dt;this.ship.vy+=Math.sin(this.ship.angle)*thrust*accel*dt;
    const drag=Math.pow(.986,dt*60);this.ship.vx*=drag;this.ship.vy*=drag;const vmax=stats.speed*1.45;const mag=Math.hypot(this.ship.vx,this.ship.vy);if(mag>vmax){this.ship.vx*=vmax/mag;this.ship.vy*=vmax/mag;}
    this.ship.x=clamp(this.ship.x+this.ship.vx*dt,24,WORLD_SIZE-24);this.ship.y=clamp(this.ship.y+this.ship.vy*dt,24,WORLD_SIZE-24);this.ship.speed=Math.hypot(this.ship.vx,this.ship.vy);
    this.state.shipPos={x:this.ship.x,y:this.ship.y,angle:this.ship.angle};this.camera.x+=(this.ship.x-this.camera.x)*Math.min(1,dt*4.8);this.camera.y+=(this.ship.y-this.camera.y)*Math.min(1,dt*4.8);
    setEngineThrust(thrust>0?clamp(thrust,0,1):0,false);
    this.updateEscorts(dt);this.updateAmbient(dt);if(this.battle)this.updateBattle(dt);
    if(this.fireHeld && this.battle && this.fireTimer<=0)this.fire();
    for(let i=this.lasers.length-1;i>=0;i--){const l=this.lasers[i];l.life-=dt;l.x+=l.vx*dt;l.y+=l.vy*dt;if(l.life<=0)this.lasers.splice(i,1);}
    for(let i=this.particles.length-1;i>=0;i--){const p=this.particles[i];p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.985;p.vy*=.985;if(p.life<=0)this.particles.splice(i,1);}
    if(this.tick-this.lastPrompt>.18){this.lastPrompt=this.tick;this.updatePrompts();} if(this.tick-this.lastHud>.12){this.lastHud=this.tick;this.emitHud();}
  }
  playerStats(){const fs=getFlagship?.(this.state)||this.state.fleet?.[0];return fs?getEffectiveShipStats(this.state,fs):{speed:150,guns:12,maxHull:100,maxShield:80};}
  updateEscorts(dt){const fleet=this.state.fleet||[];this.ships=[];const keep=new Set();for(let i=0;i<fleet.length;i++){const f=fleet[i];if(f.uid===this.state.flagshipUid)continue;keep.add(f.uid);const form=this.state.formation||'wedge';let side=(i%2?1:-1),back=70+Math.floor((i-1)/2)*42,offx=form==='line'?side*105:side*65,offy=form==='shell'?side*95:back;const ca=Math.cos(this.ship.angle),sa=Math.sin(this.ship.angle);const tx=this.ship.x-ca*offy-sa*offx,ty=this.ship.y-sa*offy+ca*offx;let e=this.escortByUid.get(f.uid);if(!e){e={uid:f.uid,x:tx,y:ty,a:this.ship.angle,hull:f.hull,shield:f.shield};this.escortByUid.set(f.uid,e);}e.x+=(tx-e.x)*Math.min(1,dt*2.1);e.y+=(ty-e.y)*Math.min(1,dt*2.1);e.a+=angleDelta(e.a,this.ship.angle)*Math.min(1,dt*2);e.hull=f.hull;e.shield=f.shield;this.ships.push(e);}for(const uid of this.escortByUid.keys())if(!keep.has(uid))this.escortByUid.delete(uid);}
  updateAmbient(dt){for(const s of this.ambient){s.phase+=dt*.32;s.x+=Math.cos(s.angle)*s.v*dt;s.y+=Math.sin(s.angle)*s.v*dt;if(s.x<80||s.x>WORLD_SIZE-80)s.angle=Math.PI-s.angle;if(s.y<80||s.y>WORLD_SIZE-80)s.angle=-s.angle;}for(const s of this.ambientSkirmish||[]){s.phase+=dt*.8;s.fire-=dt;if(s.fire<=0){s.fire=1.1+rand(Math.floor(this.tick*3)+s.phase*100)*1.3;const targetX=2680+(s.faction==='guild'?0:0),targetY=1950+(s.faction==='guild'?90:-90);const a=Math.atan2(targetY-s.y,targetX-s.x);this.lasers.push({x:s.x,y:s.y,vx:Math.cos(a)*330,vy:Math.sin(a)*330,life:.45,color:s.faction==='guild'?'#65dfff':'#ff7165',enemy:false});}}}
  updatePrompts(){let planet=null,best=Infinity;for(const p of Object.values(PLANETS||{})){if(p.sectorId!==this.state.sectorId)continue;const d=Math.sqrt(dist2(this.ship,p));if(d<(p.radius||70)+115&&d<best){best=d;planet=p;}}this.promptPlanet=planet||null;this.cb.onLandPrompt?.(this.promptPlanet);
    let gate=null;for(const g of this.sector().gates||[]){if(Math.hypot(this.ship.x-g.x,this.ship.y-g.y)<130){gate=g;break;}}this.promptGate=gate;this.cb.onGatePrompt?.(gate);
    let sk=null;if(!this.battle){const d=Math.hypot(this.ship.x-2680,this.ship.y-1950);if(this.state.sectorId==='vespera'&&d<520)sk={id:'vespera-skirmish',x:2680,y:1950,factions:['guild','corsairs'],distance:Math.round(d),label:'Guild · Corsair skirmish'};for(const a of this.ambient){if(a.faction==='corsairs'&&Math.hypot(this.ship.x-a.x,this.ship.y-a.y)<230){sk={id:`patrol-${Math.round(a.x)}-${Math.round(a.y)}`,x:a.x,y:a.y,factions:['guild','corsairs'],label:'Corsair patrol'};break;}}}this.promptSkirmish=sk;this.cb.onSkirmishPrompt?.(sk);
  }
  interact(){if(this.promptPlanet)this.cb.onLandPrompt?.(this.promptPlanet);else if(this.promptGate)this.cb.onGatePrompt?.(this.promptGate);else if(this.promptSkirmish)this.joinSkirmish('guild');}
  emitHud(){const f=getFlagship?.(this.state)||this.state.fleet?.[0],stats=this.playerStats();const hull=f?.hull??stats.maxHull,shield=f?.shield??stats.maxShield;const near=this.nearestTarget();this.target=near;this.cb.onHudTick?.({x:this.ship.x,y:this.ship.y,angle:this.ship.angle,speed:Math.round(this.ship.speed),hull, maxHull:stats.maxHull,shield,maxShield:stats.maxShield,sectorId:this.state.sectorId,target:near?{name:near.name,hull:near.hull,maxHull:near.maxHull,shield:near.shield,maxShield:near.maxShield,distance:Math.round(Math.hypot(near.x-this.ship.x,near.y-this.ship.y))}:null,inBattle:!!this.battle,focusFire:this.focusFire,scanner:this.scannerBlips()});}
  scannerBlips(){const r=520,arr=[];for(const p of Object.values(PLANETS||{})){if(p.sectorId===this.state.sectorId&&Math.hypot(p.x-this.ship.x,p.y-this.ship.y)<r)arr.push({kind:'planet',x:(p.x-this.ship.x)/r,y:(p.y-this.ship.y)/r,color:p.color});}for(const s of [...this.ambient,...this.ships,...this.enemies])if(Math.hypot(s.x-this.ship.x,s.y-this.ship.y)<r)arr.push({kind:s.faction==='corsairs'?'hostile':'ship',x:(s.x-this.ship.x)/r,y:(s.y-this.ship.y)/r,color:factionColor(s.faction)});return arr;}
  nearestTarget(){if(!this.battle)return null;return this.enemies.filter(e=>e.hull>0).sort((a,b)=>dist2(a,this.ship)-dist2(b,this.ship))[0]||null;}
  joinSkirmish(side='guild'){return this.startBattle({side,opponent:side==='guild'?'corsairs':'guild',join:true});}
  startBattle(spec={}){if(this.battle)return false;const side=spec.side||'guild',opponent=spec.opponent||(side==='guild'?'corsairs':'guild');const templates=Object.values(ENEMY_TEMPLATES||{}).filter(t=>t.factionId===opponent);const template=templates[0]||{name:opponent==='corsairs'?'Corsair Raider':'Rival Scout',factionId:opponent,hull:86,shield:58,guns:13,speed:88,bounty:45,glory:12,shape:'dart'};const n=spec.join?3:2;this.enemies=Array.from({length:n},(_,i)=>({uid:`enemy-${i}`,name:i===0?template.name:`${opponent[0].toUpperCase()+opponent.slice(1)} Wing ${i}`,faction:opponent,x:this.ship.x+280+rand(i+18)*150,y:this.ship.y-110+i*110,angle:Math.PI,hull:template.hull,maxHull:template.hull,shield:template.shield,maxShield:template.shield,guns:template.guns,speed:template.speed,bounty:template.bounty,glory:template.glory,shape:template.shape,fire:1+rand(i+9),lastHit:-20}));this.battle={side,opponent,joined:!!spec.join,started:this.tick,retreating:false,damageToPlayer:0,defeated:0};this.cb.onBattleStart?.({side,opponent,joined:!!spec.join,enemies:this.enemies});playSfx('alert');return true;}
  toggleFocusFire(){this.focusFire=!this.focusFire;playSfx('focus');this.cb.onFocusFire?.(this.focusFire);return this.focusFire;}
  fire(){if(!this.battle||this.paused||this.fireTimer>0)return false;const target=this.nearestTarget();if(!target)return false;this.fireTimer=.22;const dx=target.x-this.ship.x,dy=target.y-this.ship.y,a=Math.atan2(dy,dx),speed=700;this.lasers.push({x:this.ship.x+Math.cos(a)*22,y:this.ship.y+Math.sin(a)*22,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed,life:.45,color:'#79efff',enemy:false});const guns=this.playerStats().guns||12;const damage=Math.max(5,guns*(.75+Math.random()*.4));this.hitEnemy(target,damage);playSfx('laser');return true;}
  hitEnemy(e,damage){e.lastHit=this.tick;if(e.shield>0){const d=Math.min(e.shield,damage);e.shield-=d;damage-=d;this.burst(e.x,e.y,'#62dcff',8);playSfx('shieldHit');}if(damage>0){e.hull=Math.max(0,e.hull-damage);this.burst(e.x,e.y,'#ffb476',5);playSfx('hullHit');}this.cb.onEnemyDamage?.({enemy:e,hull:e.hull,shield:e.shield,damage});if(e.hull<=0){this.burst(e.x,e.y,'#ff955b',25);playSfx('explosion');this.battle.defeated++;if(this.enemies.every(x=>x.hull<=0))this.finishBattle('victory');}}
  updateBattle(dt){for(const e of this.enemies){if(e.hull<=0)continue;if(this.tick-e.lastHit>4)e.shield=Math.min(e.maxShield,e.shield+dt*e.maxShield*.075);const a=Math.atan2(this.ship.y-e.y,this.ship.x-e.x);e.angle=a;e.x+=Math.cos(a)*e.speed*.34*dt;e.y+=Math.sin(a)*e.speed*.34*dt;e.fire-=dt;if(e.fire<=0&&Math.hypot(this.ship.x-e.x,this.ship.y-e.y)<620){e.fire=1.15+Math.random()*.55;this.lasers.push({x:e.x,y:e.y,vx:Math.cos(a)*460,vy:Math.sin(a)*460,life:.8,color:'#ff6e64',enemy:true});this.damagePlayer(e.guns*(.55+Math.random()*.3));}}
    const f=getFlagship?.(this.state)||this.state.fleet?.[0];if(f&&f.shield!==undefined&&this.tick-(this.battle.lastPlayerHit??-99)>4){const st=this.playerStats();f.shield=Math.min(st.maxShield,f.shield+dt*(st.shieldRegen||7));}}
  damagePlayer(d){const f=getFlagship?.(this.state)||this.state.fleet?.[0];if(!f)return;this.battle.lastPlayerHit=this.tick;let left=d;if((f.shield||0)>0){const n=Math.min(f.shield,left);f.shield-=n;left-=n;this.burst(this.ship.x,this.ship.y,'#5de4ff',6);playSfx('shieldHit');}if(left>0){f.hull=Math.max(0,f.hull-left);playSfx('hullHit');}this.battle.damageToPlayer+=d;this.cb.onPlayerDamage?.({hull:f.hull,shield:f.shield,damage:d});if(f.hull<=0)this.finishBattle('disabled');}
  retreat(){if(!this.battle)return false;this.battle.retreating=true;this.warp=1;playSfx('warp');this.finishBattle('retreat');return true;}
  finishBattle(outcome){if(!this.battle)return;const b=this.battle,alive=this.enemies.filter(e=>e.hull>0);const reward=outcome==='victory'?this.enemies.reduce((s,e)=>s+(e.bounty||0),0):0;const glory=outcome==='victory'?this.enemies.reduce((s,e)=>s+(e.glory||0),0):0;const result={outcome,side:b.side,opponent:b.opponent,credits:reward,glory,enemiesDestroyed:b.defeated,escaped:outcome==='retreat',remaining:alive.length,playerHull:(getFlagship?.(this.state)||this.state.fleet?.[0])?.hull??0};this.battle=null;this.cb.onBattleEnd?.(result);if(outcome==='victory')playSfx('victory');else if(outcome==='disabled')playSfx('defeat');}
  burst(x,y,color,n){const cap=window.innerWidth<700?90:180;for(let i=0;i<n&&this.particles.length<cap;i++){const a=Math.random()*TAU,v=25+Math.random()*180;this.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.25+Math.random()*.65,max:.9,color,r:1+Math.random()*2.5});}}
  worldToScreen(x,y,layer=1){return {x:this.w/2+(x-this.camera.x)*layer,y:this.h/2+(y-this.camera.y)*layer};}
  render(){const c=this.ctx;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.fillStyle='#050b18';c.fillRect(0,0,this.w,this.h);const g=c.createRadialGradient(this.w*.46,this.h*.42,0,this.w*.48,this.h*.48,Math.max(this.w,this.h)*.8);g.addColorStop(0,'#11213b');g.addColorStop(.58,'#091226');g.addColorStop(1,'#040813');c.fillStyle=g;c.fillRect(0,0,this.w,this.h);this.drawNebula();this.drawStars();this.drawGate();this.drawAsteroids();this.drawPlanets();this.drawAmbient();this.drawShips();this.drawEnemies();this.drawLasers();this.drawParticles();this.drawVector();this.drawScanner();this.drawPlayer();if(this.warp>0)this.drawWarp();}
  drawNebula(){const c=this.ctx,colors=this.sector().nebulaColors||['#25408a','#7542a0'];for(let i=0;i<4;i++){const s=this.worldToScreen((i*1080+700)%WORLD_SIZE,(i*740+560)%WORLD_SIZE,.22);const r=Math.max(this.w,this.h)*.46;const gr=c.createRadialGradient(s.x,s.y,0,s.x,s.y,r);gr.addColorStop(0,colors[i%colors.length]+'25');gr.addColorStop(1,'transparent');c.fillStyle=gr;c.fillRect(s.x-r,s.y-r,r*2,r*2);}}
  drawStars(){const c=this.ctx;for(const s of this.stars){const p=this.worldToScreen(s.x,s.y,s.z);if(p.x<0||p.x>this.w||p.y<0||p.y>this.h)continue;const alpha=.3+.45*(.5+.5*Math.sin(this.tick*1.2+s.tw));c.globalAlpha=alpha;c.fillStyle=s.z>.72?'#d9f6ff':'#8faad3';c.beginPath();c.arc(p.x,p.y,s.r*s.z,0,TAU);c.fill();}c.globalAlpha=1;}
  drawGate(){for(const g of this.sector().gates||[]){const p=this.worldToScreen(g.x,g.y);if(p.x<-200||p.x>this.w+200||p.y<-200||p.y>this.h+200)continue;const c=this.ctx;c.save();c.translate(p.x,p.y);c.rotate(this.tick*.16);c.strokeStyle='#5de8ff';c.shadowColor='#44dfff';c.shadowBlur=22;c.lineWidth=2;c.beginPath();c.ellipse(0,0,48,88,0,0,TAU);c.stroke();c.setLineDash([6,9]);c.beginPath();c.ellipse(0,0,62,102,0,0,TAU);c.stroke();c.restore();c.fillStyle='#b8f5ff';c.font='11px system-ui';c.fillText(g.label||'JUMP GATE',p.x+54,p.y);}}
  drawAsteroids(){const c=this.ctx;for(const a of this.asteroids){const p=this.worldToScreen(a.x,a.y);if(p.x<-50||p.x>this.w+50||p.y<-50||p.y>this.h+50)continue;c.save();c.translate(p.x,p.y);c.rotate(a.rot+this.tick*a.drift);c.fillStyle='#66758a';c.strokeStyle='#a7b3c2';c.lineWidth=1;c.beginPath();for(let i=0;i<8;i++){const ang=i*TAU/8,rr=a.r*(.75+rand(i+Math.floor(a.x))*0.5);if(i)c.lineTo(Math.cos(ang)*rr,Math.sin(ang)*rr);else c.moveTo(Math.cos(ang)*rr,Math.sin(ang)*rr);}c.closePath();c.fill();c.stroke();c.restore();}}
  drawPlanets(){for(const p of Object.values(PLANETS||{})){if(p.sectorId!==this.state.sectorId)continue;const s=this.worldToScreen(p.x,p.y);const r=p.radius||70;if(s.x<-r*2||s.x>this.w+r*2||s.y<-r*2||s.y>this.h+r*2)continue;const c=this.ctx;c.save();c.translate(s.x,s.y);c.shadowBlur=22;c.shadowColor=p.rimColor||p.color;c.fillStyle=p.color||'#4b80ae';c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.shadowBlur=0;const gr=c.createRadialGradient(-r*.36,-r*.4,r*.12,0,0,r);gr.addColorStop(0,'#ffffffaa');gr.addColorStop(.32,p.color||'#5886b3');gr.addColorStop(1,'#071323');c.fillStyle=gr;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle=p.rimColor||'#91ddff';c.globalAlpha=.72;c.lineWidth=2;c.stroke();c.globalAlpha=1;if(p.hasRing){c.save();c.rotate(-.23);c.strokeStyle=p.rimColor||'#c4e6ff';c.globalAlpha=.76;c.lineWidth=Math.max(5,r*.14);c.beginPath();c.ellipse(0,0,r*1.55,r*.42,0,0,TAU);c.stroke();c.restore();}c.fillStyle='#d9eaff';c.font='12px system-ui';c.textAlign='center';c.fillText(p.name,0,r+21);c.restore();}}
  drawAmbient(){for(const s of this.ambient){const p=this.worldToScreen(s.x,s.y);if(p.x<-30||p.x>this.w+30||p.y<-30||p.y>this.h+30)continue;this.shipGlyph(p.x,p.y,s.angle,factionColor(s.faction),.52);}for(const s of this.ambientSkirmish||[]){const p=this.worldToScreen(s.x,s.y);if(p.x<-30||p.x>this.w+30||p.y<-30||p.y>this.h+30)continue;this.shipGlyph(p.x+Math.sin(s.phase)*12,p.y+Math.cos(s.phase)*10,s.angle+Math.sin(s.phase)*.22,factionColor(s.faction),.72);}}
  drawShips(){for(const s of this.ships){const p=this.worldToScreen(s.x,s.y);this.shipGlyph(p.x,p.y,s.a,'#64d9ff',.78);}}
  drawEnemies(){for(const e of this.enemies){if(e.hull<=0)continue;const p=this.worldToScreen(e.x,e.y);this.shipGlyph(p.x,p.y,e.angle,factionColor(e.faction),1);if(this.battle){const w=38;c.fillStyle='#190e1c';c.fillRect(p.x-w/2,p.y-27,w,4);c.fillStyle='#ff6c62';c.fillRect(p.x-w/2,p.y-27,w*e.hull/e.maxHull,4);c.fillStyle='#56dfff';c.fillRect(p.x-w/2,p.y-22,w*e.shield/e.maxShield,3);}}}
  shipGlyph(x,y,a,color,scale=1){const c=this.ctx;c.save();c.translate(x,y);c.rotate(a);c.scale(scale,scale);c.fillStyle=color;c.shadowColor=color;c.shadowBlur=12;c.beginPath();c.moveTo(20,0);c.lineTo(-12,-10);c.lineTo(-7,0);c.lineTo(-12,10);c.closePath();c.fill();c.shadowBlur=0;c.fillStyle='#d9f8ff';c.beginPath();c.arc(1,0,2.4,0,TAU);c.fill();c.restore();}
  drawPlayer(){const c=this.ctx,x=this.w/2,y=this.h/2,a=this.ship.angle;c.save();c.translate(x,y);c.rotate(a);if(this.keys.has('w')||this.joystick.active&&this.joystick.y<-.2){c.fillStyle='#61dfff';c.shadowColor='#30bfff';c.shadowBlur=16;c.beginPath();c.moveTo(-12,-4);c.lineTo(-26,0);c.lineTo(-12,4);c.fill();}c.fillStyle='#e3faff';c.strokeStyle='#7deaff';c.lineWidth=1.5;c.shadowColor='#5be1ff';c.shadowBlur=15;c.beginPath();c.moveTo(24,0);c.lineTo(-13,-12);c.lineTo(-7,0);c.lineTo(-13,12);c.closePath();c.fill();c.stroke();c.restore();if(this.target){c.strokeStyle='#ffb86b';c.lineWidth=1;c.beginPath();c.arc(x,y,34,0,TAU);c.stroke();}}
  drawLasers(){const c=this.ctx;for(const l of this.lasers){const p=this.worldToScreen(l.x,l.y);c.strokeStyle=l.color;c.shadowColor=l.color;c.shadowBlur=12;c.lineWidth=l.enemy?2:2.5;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-l.vx*.028,p.y-l.vy*.028);c.stroke();}c.shadowBlur=0;}
  drawParticles(){const c=this.ctx;for(const p of this.particles){const q=this.worldToScreen(p.x,p.y);c.globalAlpha=clamp(p.life/p.max,0,1);c.fillStyle=p.color;c.beginPath();c.arc(q.x,q.y,p.r,0,TAU);c.fill();}c.globalAlpha=1;}
  drawVector(){if(this.ship.speed<8)return;const c=this.ctx,x=this.w/2,y=this.h/2,scale=.28;c.strokeStyle='#77d8ff88';c.setLineDash([5,6]);c.beginPath();c.moveTo(x,y);c.lineTo(x+this.ship.vx*scale,y+this.ship.vy*scale);c.stroke();c.setLineDash([]);}
  drawScanner(){const c=this.ctx,r=Math.min(62,this.w*.15),x=this.w-86,y=this.h-85;c.save();c.globalAlpha=.75;c.fillStyle='#071626bb';c.strokeStyle='#67d9ff88';c.lineWidth=1;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.stroke();c.beginPath();c.moveTo(x-r,y);c.lineTo(x+r,y);c.moveTo(x,y-r);c.lineTo(x,y+r);c.stroke();for(const b of this.scannerBlips()){c.fillStyle=b.color;c.beginPath();c.arc(x+b.x*r,y+b.y*r,2.5,0,TAU);c.fill();}c.fillStyle='#8cc6e0';c.font='9px system-ui';c.textAlign='center';c.fillText('SCANNER',x,y+r+13);c.restore();}
  drawWarp(){const c=this.ctx;const alpha=this.warp*.65;c.save();c.globalAlpha=alpha;c.fillStyle='#bcefff';c.fillRect(0,0,this.w,this.h);c.globalAlpha=alpha*.4;c.strokeStyle='#fff';for(let i=0;i<30;i++){const x=rand(i+this.tick*10)*this.w,y=rand(i+this.tick*20)*this.h;c.beginPath();c.moveTo(x,y);c.lineTo(x+(x-this.w/2)*this.warp,y+(y-this.h/2)*this.warp);c.stroke();}c.restore();}
}
