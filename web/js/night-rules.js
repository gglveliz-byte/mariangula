(function (root) {
  'use strict';
  const near=(a,b,r)=>Math.hypot(a.x-b.x,a.z-b.z)<=r;
  const maps={
    2:{start:{x:0,z:9}, bounds:{x:8,z:10}, grave:{x:5,z:-7}, exit:{x:0,z:9},
       walls:[{x:-4,z:2,w:3,h:.65},{x:3,z:2,w:4,h:.65},{x:-1,z:-2,w:4,h:.7},{x:-4.7,z:-5,w:2,h:1.45},{x:4.6,z:-4,w:2.55,h:.75}]},
    3:{start:{x:0,z:7.5}, bounds:{x:6,z:8.5}, pot:{x:3.7,z:-5.4}, stain:[{x:1.8,z:-2},{x:-2,z:1},{x:.7,z:5.2}],
       walls:[{x:0,z:-.7,w:2.7,h:1.35},{x:-3.85,z:-5,w:2.1,h:1.1},{x:4.75,z:-3,w:.88,h:3.3}]},
    4:{start:{x:0,z:4.6}, bounds:{x:5.7,z:7.7}, hiding:[{x:-3.1,z:-3.7},{x:3.75,z:-4.55}],
       walls:[{x:-3.35,z:-5.15,w:2.1,h:2.4},{x:4.65,z:-5.45,w:1.25,h:2.6},{x:0,z:-4.8,w:1.5,h:.85}]}
  };
  function init(act){return {act,pos:{...maps[act].start},phase:'mission',hasBundle:false,
    poured:false,clean:new Set(),light:true,hidden:false,breath:0,t:0,suspicion:0,failures:0};}
  function move(s,dx,dz) {
    if(s.phase!=='mission'||s.hidden)return;
    const m=maps[s.act], block=(x,z)=>m.walls.some(b=>Math.abs(x-b.x)<b.w/2+.22&&Math.abs(z-b.z)<b.h/2+.22);
    const x=Math.max(-m.bounds.x,Math.min(m.bounds.x,s.pos.x+dx));
    if(!block(x,s.pos.z))s.pos.x=x;
    const z=Math.max(-m.bounds.z,Math.min(m.bounds.z,s.pos.z+dz));
    if(!block(s.pos.x,z))s.pos.z=z;
  }
  function guardAt(t) {
    const x=3.3*Math.sin(t*.57), z=1.6+3*Math.sin(t*.31+.5);
    const angle=t*.85;
    return {x,z,dx:Math.sin(angle),dz:Math.cos(angle)};
  }
  function seen(s,g){
    const dx=s.pos.x-g.x, dz=s.pos.z-g.z, len=Math.hypot(dx,dz);
    if(!len||len>4.7||(dx*g.dx+dz*g.dz)/len<.82)return false;
    return !maps[2].walls.some(b=>{for(let i=1;i<14;i++)if(Math.abs(g.x+dx*i/14-b.x)<b.w/2&&Math.abs(g.z+dz*i/14-b.z)<b.h/2)return true;return false;});
  }
  function trigger(s){
    const m=maps[s.act], p=s.pos;
    if(s.phase!=='mission')return '';
    if(s.act===2){if(!s.hasBundle&&near(p,m.grave,1.2)){s.hasBundle=true;return 'bundle';}
      if(s.hasBundle&&near(p,m.exit,1.45)){s.phase='scene';return 'done';}}
    if(s.act===3){if(!s.poured&&near(p,m.pot,1.28)){s.poured=true;return 'pot';}
      if(s.poured){const i=m.stain.findIndex((b,n)=>!s.clean.has(n)&&near(p,b,.9));if(i!==-1){s.clean.add(i);if(s.clean.size===m.stain.length){s.phase='scene';return 'done';}return 'clean';}}}
    if(s.act===4&&!s.hidden&&m.hiding.some(b=>near(p,b,1.3))){s.hidden=true;return 'hide';}
    return '';
  }
  function update(s,dt,holding){
    if(s.phase!=='mission')return '';
    s.t+=dt;
    if(s.act===2){
      s.suspicion=Math.max(0,Math.min(1,s.suspicion+(seen(s,guardAt(s.t))?.9:-.65)*dt));
      if(s.suspicion>=1){s.failures++;s.suspicion=0;s.pos={...maps[2].start};return 'caught';}
    }
    if(s.act===4){
      const threat=s.t>=9&&s.t<15;
      if(s.hidden&&!s.light&&holding)s.breath+=dt;
      else if(threat&&s.breath>.15){s.breath=0;s.phase='retry';return 'heard';}
      else s.breath=0;
      if(s.t>=15){if(s.hidden&&!s.light&&s.breath>=3.8){s.phase='scene';return 'done';}
        s.phase='retry';return 'heard';}
    }
    return '';
  }
  function acceptsSpace(s, fromButton){
    return !!s && s.phase==='mission' && (!fromButton || (s.act===4 && s.hidden));
  }
  const api={maps,near,init,move,guardAt,seen,trigger,update,acceptsSpace};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MariangulaNightRules=api;
})(typeof window==='object'?window:globalThis);
