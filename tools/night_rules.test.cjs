const assert=require('node:assert/strict');
const test=require('node:test');
const rules=require('../web/js/night-rules');
test('Acto II: sin bulto no hay salida; tumba, regreso y salida',()=>{
 const s=rules.init(2);assert.equal(rules.trigger(s),'');
 s.pos={...rules.maps[2].grave};assert.equal(rules.trigger(s),'bundle');assert.equal(rules.trigger(s),'');
 s.pos={...rules.maps[2].exit};assert.equal(rules.trigger(s),'done');assert.equal(s.phase,'scene');
});
test('La linterna distingue luz directa y cobertura; un muro bloquea movimiento',()=>{
 const s=rules.init(2);s.pos={x:0,z:4};assert.equal(rules.seen(s,{x:0,z:1,dx:0,dz:1}),true);
 s.pos={x:3,z:3.5};assert.equal(rules.seen(s,{x:3,z:1,dx:0,dz:1}),false);
 s.pos={x:3,z:3};for(let i=0;i<30;i++)rules.move(s,0,-.04);assert(s.pos.z>2.54);
});
test('Acto III: primero la paila; un rastro no se registra dos veces',()=>{
 const s=rules.init(3);const m=rules.maps[3];s.pos={...m.stain[0]};assert.equal(rules.trigger(s),'');
 s.pos={...m.pot};assert.equal(rules.trigger(s),'pot');
 for(let i=0;i<m.stain.length;i++){s.pos={...m.stain[i]};assert.equal(rules.trigger(s),i===2?'done':'clean');assert.equal(rules.trigger(s),'');}
 assert.equal(s.clean.size,3);assert.equal(s.phase,'scene');
});
test('Acto IV: luz encendida o soltar temprano fracasa; con sigilo completa',()=>{
 function run(mode){const s=rules.init(4);s.pos={...rules.maps[4].hiding[0]};assert.equal(rules.trigger(s),'hide');s.light=mode==='light';
  let result='';for(let i=0;i<302&&!result;i++)result=rules.update(s,.05,s.t>=8.75&&(mode!=='release'||s.t<11));
  return result;
 }
 assert.equal(run('light'),'heard');assert.equal(run('release'),'heard');assert.equal(run('hidden'),'done');
});

test('Acto III: el trayecto frente a la paila no queda pinzado por el mueble',()=>{
 const s=rules.init(3);s.pos={x:3.78,z:-5.4};
 assert.equal(rules.trigger(s),'pot');
 for(let i=0;i<100;i++)rules.move(s,0,.033);
 assert(s.pos.z>-2.17);
});
test('Acto IV: Espacio funciona al esconderse incluso con un botón enfocado',()=>{
 const s=rules.init(4);
 assert.equal(rules.acceptsSpace(s,true),false);
 s.pos={...rules.maps[4].hiding[0]};
 assert.equal(rules.trigger(s),'hide');
 assert.equal(rules.acceptsSpace(s,true),true);
 s.phase='scene';
 assert.equal(rules.acceptsSpace(s,true),false);
});
