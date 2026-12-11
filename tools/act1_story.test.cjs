const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const T = require('../web/three.min.js');
const read = n => fs.readFileSync(path.join(__dirname,'../web/js',n),'utf8');
function game() {
  let time=0;
  const dom=new Map(), voices=[], local=new Map();
  const el=id=>{
    if(!dom.has(id)) {
      const c = new Set();
      dom.set(id,{textContent:'',style:{},classList:{add:s=>c.add(s),remove:s=>c.delete(s),contains:s=>c.has(s)}});
    }
    return dom.get(id);
  };
  const w={innerWidth:390,innerHeight:820,addEventListener(){},setTimeout(){},performance:{now:()=>time}};
  const ctx={window:w,document:{getElementById:el,addEventListener(){}},navigator:{userAgent:''},THREE:T,
    URLSearchParams,performance:w.performance,console,localStorage:{setItem:(k,v)=>local.set(k,v)}};
  w.location={search:''};
  w.localStorage=ctx.localStorage;
  vm.runInNewContext(read('voice_data.js'),ctx);
  vm.runInNewContext(read('plaza-cast.js'),ctx);
  vm.runInNewContext(read('main.js').replace('\n  boot();','').replace(/\}\)\(\);\s*$/, `
  window.setup=(mocks)=>{
    ({ world, player, renderer, clock, camera, UI, audio }=mocks);
    state.phase='game'; mission.active=true;
    return { beginKidsCutscene, startCandyCutscene, triggerActEnding, readyForPanic, updateMission, state,mission, updateCutscene, finishCutscene, cut:()=>cutscene };
  };})();`),ctx);
  const marks=[];
  const dummy={pos:new T.Vector3(),model:new T.Group(),
    teleport(x,z,yaw){this.pos.set(x,0,z);this.yaw=yaw},
    setEnabled(v){this.enabled=v},getCameraYaw(){return 0}};
  const ui={fadeToBlack:(n,cb)=>cb(),showChapterEnd:o=>marks.push(o.buttonLabel)};
  const proxy=o=>new Proxy(o,{get:(t,k)=>t[k]||(()=>{})});
  const world=proxy({kidsCenter:new T.Vector3(-7.1,0,5.2),candyCenter:new T.Vector3(7.2,0,4.1),mood:0,
    spots:{kids:{x:-7,z:5},candy:{x:7.2,z:4.1,r:3.3},afterPurchase:{x:2.8,z:-2.6,r:1.85},exit:{x:-1,z:-36}},
    actorPoint:(n,y)=>new T.Vector3(n==='Doña Rosa'?7.9:-7,y,n==='Doña Rosa'?2.79:4.8),
    cemeteryGate:u=>marks.push(u), candyParcel:u=>marks.push(['parcel',u])});
  const g=w.setup({world,player:proxy(dummy),renderer:{domElement:{style:{}}},clock:{getDelta(){}},camera:new T.PerspectiveCamera(),UI:proxy(ui),audio:proxy({playVoice:url=>voices.push(url)})});
  return {g,world,w,el,voices,marks,local,player:dummy,advance(s){time+=s*1000;g.updateCutscene(.016)}};
}
test('the plaza plays both children before returning to the trompo mission',()=>{
 const {g,world,el,voices,advance}=game();
 g.beginKidsCutscene(); advance(1.3); assert.equal(world.cineSpeaker,'Niño');
 advance(3.1); assert.equal(world.cineSpeaker,'Niña');
 assert.ok(el('mg-cine-caption').classList.contains('is-on'));
 advance(4); assert.equal(world.cineSpeaker,'Mariangula');
 advance(11); assert.equal(g.mission.stage,'top');
 assert.equal(g.state.busy,false); assert.equal(voices.length,3);
});
test('the sale deducts two sucres and the scare waits for actual movement away from the cart',()=>{
 const {g,world,player,voices,advance,marks}=game();
 g.mission.stage='candy'; g.mission.coins=2;
 player.pos.set(6,0,5.5);
 g.startCandyCutscene(); advance(1.1);
 assert.equal(world.cineSpeaker,'Doña Rosa'); assert.match(voices[0],/rosa_dos_reales/);
 advance(4.9); assert.ok(marks.some(m=>Array.isArray(m)&&m[1]>0&&m[1]<1));
 g.finishCutscene(true);
 assert.equal(g.mission.stage,'walkHome'); assert.equal(g.mission.coins,0);
 assert.equal(player.enabled,true); assert.deepEqual(marks.at(-1),['parcel',-1]);
 g.updateMission();
 assert.equal(g.mission.stage,'walkHome');
 player.pos.set(4.8,0,1.5); g.updateMission();
 assert.equal(g.mission.stage,'walkHome');
 player.pos.set(2.8,0,-2.6); g.updateMission();
 assert.equal(g.mission.stage,'cutscene-panic');
 advance(1.3);
 assert.match(voices.at(-1),/mariangula_gaste/);
 advance(4);
 assert.equal(g.mission.stage,'exit'); assert.equal(world.kidsGone,true);
});
test('standing on a marker near the original purchase position cannot skip the walk',()=>{
 const {g}=game();
 assert.equal(g.readyForPanic({x:3,z:3},{x:3,z:3,r:1.5},{x:2,z:2}),false);
});
test('cemetery gate opens before chapter handoff',()=>{
 const {g,marks,local,w,advance}=game();
 g.triggerActEnding(); assert.equal(marks[0],0);
 advance(10); assert.ok(marks.at(-1)>0 && marks.at(-1)<1);
 advance(5); assert.equal(w.location.href,'noche.html?desde=acto1'); assert.equal(local.get('mariangula.acto1.completed'),'1');
});
test('all supporting actors have articulated visible rigs distinct from Mariángula',()=>{
 const {w}=game();
 const cast=['boy','girl','rosa'].map(w.PlazaCast.actor);
 cast.forEach((a,i)=>{
   const before=new T.Box3().setFromObject(a);
   a.userData.acting(2,true,'offer',.3);
   const after=new T.Box3().setFromObject(a);
   assert.notEqual(before.max.z,after.max.z);
   assert.equal(a.name,['boy','girl','rosa'][i]);
 });
 assert.ok(cast[2].scale.x>cast[1].scale.x);
});
