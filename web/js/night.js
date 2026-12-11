(function () {
  'use strict';
  const T=window.THREE, R=window.MariangulaNightRules, $=id=>document.getElementById(id);
  const chapters={
    2:{label:'Acto II · San Diego', title:'Las llaves en la niebla', text:'La reja cede. A lo lejos, unas llaves. Don Manuel todavía tiene tierra fresca sobre la tumba.', button:'Cruzar la reja'},
    3:{label:'Acto III · El caldo prohibido',title:'No hagas ruido',text:'La puerta de la cocina sigue entreabierta. Arriba, una tabla cruje bajo los pies de Doña Carmen.',button:'Entrar a la cocina'},
    4:{label:'Acto IV · La santa sepultura',title:'Alguien está subiendo',text:'Primero, un golpe en el portón. Luego los escalones. Apaga la luz, escóndete y aguanta el aire cuando el visitante se acerque.',button:'Apagar el ruido'}
  };
  const ending={label:'Fin · La Pesadilla',title:'La cama vacía',text:'Al amanecer, Doña Carmen abrió la puerta. La cama estaba vacía. Sobre las sábanas había tierra de San Diego.',button:'Volver al Acto I'};
  const payoff={label:'Acto IV · La santa sepultura',title:'La noche no ha terminado',text:'La linterna se apaga. Los pasos se detienen frente a la cama. Algo toma el borde de la cobija.',button:'Ver el final'};
  let renderer,camera,scene,world,avatarSource,avatar,mixer,clips=[],activeClip=null, guard,lamp,lampTarget,moon,visitor,
      state,shot,spots=[],ambience,fx,lastBeat=-1, keys=new Set(), stepAt=0, msgTimer,raf,last=0,audioCtx,muted=false;
  let manifest={}, cine=null, guardGLB=null, guardMixer=null, guardWalk=null;
  // The same scene graph, costumes and locations are used in gameplay and in these cuts.
  const cut={
    act2:{act:2,shots:[
      {d:1.7,from:[-1.7,1.22,11.3],to:[-1.1,1.06,9.65],look:[-1.3,.85,9.1],sound:[220,.32]},
      {d:2.4,from:[3.55,1.16,5.3],to:[2.3,1.3,4.1],look:[.5,1.35,2.2],sound:[73,.65]},
      {d:2.1,from:[.68,1.77,11.45],to:[.39,1.63,10.16],look:[0,1.36,7],line:'Mariángula · Don Manuel… lo enterraron esta tarde.'}]},
    act3:{act:3,shots:[
      {d:1.45,from:[4.6,1.55,-3.85],to:[4.2,1.39,-4.25],look:[3.7,1.33,-5.4],sound:[112,.29]},
      {d:2.1,from:[-4.85,1.33,-1.45],to:[-4.55,1.31,-2.35],look:[-3.2,1.63,-5.1],line:'Doña Carmen · ¿Mariángula? ¿Ya volviste?',sound:[144,.28]},
      {d:2.2,from:[.85,1.65,9.25],to:[.75,1.55,8.4],look:[0,1.45,6.7],line:'Mariángula · Sí, mamá… no bajes.'}]},
    act4:{act:4,shots:[
      {d:1.5,from:[.55,1.2,-3.1],to:[.29,1.13,-3.55],look:[0,.97,-4.8],sound:[51,.52]},
      {d:2.1,from:[-1.35,.62,2.1],to:[-1.45,.72,3.0],look:[.5,.8,6.6],sound:[63,.41]},
      {d:2,from:[1.4,1.56,6.1],to:[.85,1.54,5.6],look:[0,1.29,4.05],line:'Mariángula · Esa no es mi mamá.'}]},
    encuentro:{act:4,shots:[
      {d:1.7,from:[-3.0,.24,-3.9],to:[-2.43,.25,-3.67],look:[.3,.7,3.1],sound:[52,.64]},
      {d:3.15,from:[-.85,1.22,-3.2],to:[-1.85,1.35,-3.7],look:[-3.45,.84,-5.1],line:'Don Manuel · Mariángula… devuélveme lo que sacaste de mi santa sepultura.'}]},
    fin:{act:4,shots:[
      {d:2.4,from:[-.6,1.6,-2.5],to:[-1.75,1.48,-3.55],look:[-3.35,.94,-5.0],line:'Al amanecer, Doña Carmen encontró la cama vacía.'},
      {d:2.05,from:[-2.3,1.5,-4.2],to:[-2.83,1.34,-4.72],look:[-3.30,.92,-5.15],line:'Solo quedaba tierra de San Diego.'}]}
  };
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile=matchMedia('(pointer: coarse), (any-pointer: coarse)').matches;
  function save(act){try{localStorage.setItem('mariangula.night.checkpoint',String(act));}catch{}}
  function checkpoint(){try{const n=Number(localStorage.getItem('mariangula.night.checkpoint'));return n>=2&&n<=4?n:2;}catch{return 2;}}
  function playTone(hz,seconds,{volume=.13, type='sine',pan=0, end=hz*.72}={}){
    if(!audioCtx||muted||audioCtx.state!=='running')return;
    const t=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();
    const p=audioCtx.createStereoPanner?audioCtx.createStereoPanner():null;
    o.type=type;o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(Math.max(18,end),t+seconds);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(volume,t+Math.min(seconds*.2,.06));g.gain.exponentialRampToValueAtTime(.001,t+seconds);
    o.connect(g);if(p){p.pan.value=Math.min(1,Math.max(-1,pan));g.connect(p);p.connect(audioCtx.destination);}else g.connect(audioCtx.destination);
    o.start(t);o.stop(t+seconds+.02);
  }
  function unlock(){try{audioCtx??=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{});}catch{}}
  function stopAmbient(){if(ambience){try{ambience.stop();}catch{} ambience=null;}}
  function roomSound(act){
    stopAmbient();if(!audioCtx||muted)return;
    const b=audioCtx.createBuffer(1,audioCtx.sampleRate*3,audioCtx.sampleRate), d=b.getChannelData(0);
    for(let i=0,v=0;i<d.length;i++){v=(v*.96)+(Math.random()-.5)*.12;d[i]=v;}
    const source=audioCtx.createBufferSource(), f=audioCtx.createBiquadFilter(), g=audioCtx.createGain();
    source.buffer=b;source.loop=true;f.type='lowpass';f.frequency.value=act===2?360:120;g.gain.value=act===2?.25:.13;
    source.connect(f);f.connect(g);g.connect(audioCtx.destination);source.start();ambience=source;
  }
  function announce(value){
    clearTimeout(msgTimer);$('feedback').textContent=value;
    msgTimer=setTimeout(()=>{$('feedback').textContent='';},2300);
  }
  function dialog(data,action,back=true) {
    keys.clear();stopAmbient();$('overlay').hidden=false;$('hud').hidden=true;$('touch').hidden=true;$('danger').hidden=true;$('feedback').textContent='';
    $('sceneMark').textContent=data.label;$('sceneTitle').textContent=data.title;$('sceneText').textContent=data.text;$('continue').textContent=data.button;$('back').hidden=!back;
    $('continue').onclick=()=>{unlock();action();};$('continue').focus({preventScroll:true});
  }
  function validMedia(path){return typeof path==='string'&&/^assets\/cinematics\/final\/[A-Za-z0-9_-]+\.mp4$/.test(path);}
  function cinematic(id,data,next){
    dialog(data,()=>{
      const file=manifest[id];
      if(!validMedia(file)){playCut(id,next);return;}
      const box=document.createElement('div'), v=document.createElement('video'), skip=document.createElement('button'), play=document.createElement('button');
      box.className='film';box.setAttribute('role','dialog');box.setAttribute('aria-label',data.title);
      v.playsInline=true;v.preload='auto';v.src=file;v.muted=muted;skip.textContent='Saltar escena';play.textContent='Reproducir';play.className='play';play.hidden=true;
      box.append(v,skip,play);document.body.append(box);
      let finished=false;
      const finish=(bad)=>{if(finished)return;finished=true;clearTimeout(timer);v.pause();box.remove();next();if(bad)announce('No se pudo cargar el video. La historia continúa.');};
      const timer=setTimeout(()=>{if(v.readyState<2)finish(true);},9000);
      v.addEventListener('ended',()=>finish(false));v.addEventListener('error',()=>finish(true));skip.onclick=()=>finish(false);
      const resume=()=>{v.play().then(()=>{play.hidden=true;}).catch(()=>{play.hidden=false;play.focus();});};
      play.onclick=resume;box.addEventListener('keydown',e=>{if(e.key==='Escape')finish(false);});skip.focus();resume();
    });
  }
  const mkMat=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.84,...extra});
  const paint=(base,kind)=>{
    const c=document.createElement('canvas');c.width=c.height=128;const a=c.getContext('2d');a.fillStyle=base;a.fillRect(0,0,128,128);
    let u=7927;const random=()=>{u=(u*16807)%2147483647;return u/2147483647;};
    for(let i=0;i<1400;i++){a.fillStyle=random()>.5?'#ffffff13':'#00000020';let x=random()*128,y=random()*128;a.fillRect(x,y,random()*5+1,kind==='wood'?1:random()*4+1);}
    if(kind==='wood'||kind==='stone'){
      let gap=kind==='wood'?16:32;
      for(let i=0;i<128;i+=gap){a.fillStyle='#1617158c';a.fillRect(0,i,128,1.6);if(kind==='stone'){for(let n=i%64?14:0;n<128;n+=32)a.fillRect(n,i,1.5,gap);}}
    }
    const m=new T.CanvasTexture(c);m.wrapS=m.wrapT=T.RepeatWrapping;m.repeat.set(5,5);m.encoding=T.sRGBEncoding;return m;
  };
  function box(w,h,d,x,y,z,mat){const o=new T.Mesh(new T.BoxGeometry(w,h,d),mat);o.position.set(x,y,z);world.add(o);return o;}
  function floor(color,kind,w,d){const o=new T.Mesh(new T.PlaneGeometry(w,d),mkMat(0xffffff,{map:paint(color,kind)}));o.rotation.x=-Math.PI/2;world.add(o);}
  function marker(point,color){
    const o=new T.Mesh(new T.RingGeometry(.27,.36,28),new T.MeshBasicMaterial({color,side:T.DoubleSide,transparent:true,opacity:.74}));
    o.position.set(point.x,.035,point.z);o.rotation.x=-Math.PI/2;world.add(o);spots.push(o);return o;
  }
  function post(x,z,stone) {box(.28,.88,.32,x,.48,z,stone);box(.56,.18,.30,x,.62,z,stone);box(.72,.25,.46,x,.13,z,stone);}
  function tree(x,z,h,wood,leaves){
    const tr=new T.Mesh(new T.CylinderGeometry(.13,.25,h*.72,6),wood);tr.position.set(x,h*.36,z);world.add(tr);
    for(let i=0;i<3;i++){const o=new T.Mesh(new T.ConeGeometry(h*(.26-.055*i),h*.48,8),leaves);o.position.set(x,h*(.54+.17*i),z);world.add(o);}
  }
  function candle(x,y,z){
    const mat=mkMat(0xecdaaf);box(.13,.29,.13,x,y+.14,z,mat);
    const flame=new T.Mesh(new T.SphereGeometry(.065,6,5),new T.MeshBasicMaterial({color:0xffc372}));flame.scale.y=1.6;flame.position.set(x,y+.34,z);world.add(flame);
    const l=new T.PointLight(0xe99044,1.16,6,2);l.position.set(x,y+.65,z);world.add(l);return l;
  }
  function sign(label,x,y,z,wood){
    const c=document.createElement('canvas');c.width=512;c.height=120;
    const c2=c.getContext('2d');c2.fillStyle='#241b17';c2.fillRect(0,0,512,120);
    c2.strokeStyle='#b88c54';c2.lineWidth=5;c2.strokeRect(9,9,494,102);
    c2.fillStyle='#efd4a3';c2.textAlign='center';c2.textBaseline='middle';c2.font='bold 43px Georgia';c2.fillText(label,256,63);
    const tx=new T.CanvasTexture(c);tx.encoding=T.sRGBEncoding;
    box(2.4,.55,.13,x,y,z,wood);
    const plate=new T.Mesh(new T.PlaneGeometry(2.38,.54),new T.MeshBasicMaterial({map:tx,color:0xd1baa1}));
    plate.position.set(x,y,z+.068);world.add(plate);
  }
  function playCut(id,next){
    const def=cut[id];if(!def||!renderer){next();return;}
    state=R.init(def.act);state.phase='scene';setLevel(def.act);
    $('overlay').hidden=true;$('hud').hidden=true;$('touch').hidden=true;$('night-cinema').hidden=false;
    roomSound(def.act);cine={id,def,next,index:0,t:0,entered:false};
    $('cine-next').onclick=finishCut;$('cine-next').focus({preventScroll:true});
  }
  function finishCut(){
    if(!cine)return;const done=cine.next;cine=null;
    stopAmbient();$('night-cinema').hidden=true;$('cine-line').textContent='';done();
  }
  function tickCut(dt){
    const c=cine;if(!c)return false;const a=c.def.shots[c.index];
    if(!c.entered){c.entered=true;$('cine-line').textContent=a.line||'';
      if(a.sound)playTone(...a.sound,{volume:.19,type:'triangle'});
      if(c.id==='fin'){moon.intensity=1.08;if(avatar)avatar.visible=false;}
      if(c.id==='encuentro'&&visitor){visitor.visible=true;visitor.position.set(.55,0,2.6);}
      if(c.id==='encuentro'&&avatar)avatar.visible=false;
    }
    if(guard&&lamp){
      const g=R.guardAt(3+c.index+c.t);guard.position.set(g.x,0,g.z);guard.rotation.y=Math.atan2(g.dx,g.dz);
      lamp.position.set(g.x,1.16,g.z);lampTarget.position.set(g.x+g.dx*3,.05,g.z+g.dz*3);
      fx.position.set(g.x+g.dx*3.2,.041,g.z+g.dz*3.2);
      if(guardMixer)guardMixer.update(dt);
    }
    if(mixer)mixer.update(dt);
    c.t+=dt;const p=reduce?0:Math.min(1,c.t/a.d),e=p*p*(3-2*p);
    camera.position.fromArray(a.from).lerp(new T.Vector3(...a.to),e);camera.lookAt(...a.look);
    renderer.render(scene,camera);
    if(c.t>=a.d){if(c.index+1===c.def.shots.length)finishCut();else{c.index++;c.t=0;c.entered=false;}}
    return true;
  }
  function setLevel(act) {
    if(world){scene.remove(world);world.traverse(o=>{if(o.userData.hero)return;if(o.isMesh&&!underHero(o)){o.geometry.dispose();if(o.material.map)o.material.map.dispose();o.material.dispose();}});}
    world=new T.Group();scene.add(world);if(guardMixer)guardMixer.stopAllAction();guardMixer=null;guardWalk=null;spots=[];guard=null;visitor=null;lamp=null;lampTarget=null;fx=null;lastBeat=-1;
    const m=R.maps[act], stone=mkMat(0x626669,{map:paint('#b1a89e','stone')}), wood=mkMat(0x705346,{map:paint('#a37d5c','wood')});
    const adobe=mkMat(0x88745a,{map:paint('#c1a680','plain')});const ash=mkMat(0x252c2e), gold=mkMat(0x745744), cloth=mkMat(0x653f36);
    scene.background.set(act===2?0x101c24:0x070c10);scene.fog=new T.FogExp2(act===2?0x14232a:0x090e12,act===2?.060:.038);
    moon.intensity=act===2?.83:.72;
    if(act===2){
      floor('#544f44','plain',23,26);box(2.1,.03,20,0,.017,0,mkMat(0x696456,{map:paint('#b9b09c','stone')}));
      [-8.8,8.8].forEach(x=>box(.5,2.5,22,x,1.25,0,stone));
      box(17.8,2.65,.5,0,1.25,-10.55,stone);
      for(let x of [-7.8,-5.25,-2.8,2.8,5.25,7.8])box(2.03,2,.4,x,1,10.65,stone);
      for(let x of [-1.4,1.4]){box(.55,3,.6,x,1.5,10.55,stone);box(.85,.32,.81,x,3,10.55,stone);}
      m.walls.forEach(b=>box(b.w,1.15,b.h,b.x,.575,b.z,stone));
      for(const x of [-6.7,-3.6,3.8,6.45])for(const z of [-7.2,-5.5,-3.4,.2,5.1])post(x,z,stone);
      box(1.34,.19,2.15,m.grave.x,.12,m.grave.z,mkMat(0x3b2c20,{map:paint('#8f6b48','plain')}));
      post(m.grave.x,m.grave.z-.65,stone);
      for(let i=0;i<10;i++)tree(i%2?-8.15:8.15,-9+i*2.05,2.7+(i%3)*.65,wood,mkMat(0x1c2826));
      marker(m.grave,0xefbb75);marker(m.exit,0x9ed1bc).visible=false;
      sign('SAN DIEGO',0,2.95,10.49,wood);
      for(let i=0;i<12;i++){
        const x=(i%2?1:-1)*(1.35+(i%3)*.22),z=8.8-i*1.52;
        const shrub=new T.Mesh(new T.ConeGeometry(.25+(i%3)*.1,.37+(i%4)*.12,5),mkMat(0x27342e));
        shrub.position.set(x,.16,z);world.add(shrub);
      }
      const c1=candle(-1.62,1.2,9.15);c1.intensity=.82;
      const c2=candle(1.62,1.2,9.15);c2.intensity=.95;
      if(guardGLB){
        guard=new T.Group();
        // A freshly loaded rig is used in each level instance; the original hero is not touched.
        const drawn=guardGLB.scene;drawn.userData.hero=true;drawn.scale.setScalar(1.70);guard.add(drawn);world.add(guard);
        guardMixer=new T.AnimationMixer(drawn);
        guardWalk=guardGLB.animations.find(anim=>/patrolwalk/i.test(anim.name))||guardGLB.animations[0];
        if(guardWalk)guardMixer.clipAction(guardWalk).play();
      }else{
        guard=new T.Group();world.add(guard);
        const body=new T.Mesh(new T.CylinderGeometry(.23,.30,1.26,9),mkMat(0x182027));body.position.y=.67;guard.add(body);
        const head=new T.Mesh(new T.SphereGeometry(.195,10,8),mkMat(0x392b23));head.position.y=1.48;guard.add(head);
        const hat=new T.Mesh(new T.CylinderGeometry(.25,.29,.10,12),ash);hat.position.y=1.61;guard.add(hat);
      }
      lamp=new T.SpotLight(0xffca7e,3,10,.28,.45,1.1);lampTarget=new T.Object3D();lamp.target=lampTarget;world.add(lamp,lampTarget);
      const circle=new T.Mesh(new T.CircleGeometry(.65,26),new T.MeshBasicMaterial({color:0xf3be78,transparent:true,opacity:.17,depthWrite:false}));circle.rotation.x=-Math.PI/2;world.add(circle);fx=circle;
      candle(5.9,0,-7.85);
    }else{
      floor(act===3?'#654b36':'#504237','wood',14.5,18.75);
      for(const x of [-6.4,6.4])box(.4,2.75,18,x,1.375,0,adobe);
      box(13,3,.45,0,1.5,-8.5,adobe);
      for(let x of [-5,-2.5,2.5,5])box(.23,3.12,.29,x,1.55,-8.17,wood);
      box(13,.27,.35,0,2.88,-8.22,wood);
      for(let i=0;i<5;i++)box(.15,.4,1.75,-6.1,2.45,-6+i*3.1,wood);
      m.walls.forEach(b=>box(b.w,act===4&&b.x>2?1.7:.7,b.h,b.x,act===4&&b.x>2?.85:.35,b.z,wood));
      if(act===3){
        box(2.6,.88,1.4,m.pot.x,.44,m.pot.z,stone);
        const pot=new T.Mesh(new T.CylinderGeometry(.7,.57,.57,16),mkMat(0x221e19,{metalness:.42}));pot.position.set(m.pot.x,1.15,m.pot.z);world.add(pot);
        const rim=new T.Mesh(new T.TorusGeometry(.68,.057,7,18),gold);rim.rotation.x=Math.PI/2;rim.position.set(m.pot.x,1.44,m.pot.z);world.add(rim);
        for(let i=0;i<5;i++)box(.22,.11,.85,2.75+i*.35,.13,-6.2,wood);
        marker(m.pot,0xefbb75);
        const stainMat=new T.MeshBasicMaterial({color:0x674031,side:T.DoubleSide});
        m.stain.forEach(b=>{const o=new T.Mesh(new T.CircleGeometry(.15,9),stainMat.clone());o.rotation.x=-Math.PI/2;o.position.set(b.x,.025,b.z);world.add(o);spots.push(o);});
        candle(-3.5,.8,-5.1); candle(4.55,.91,-5.7);
      } else {
        box(2,.28,2.2,-3.35,.88,-5.15,cloth);box(1.82,.22,.53,-3.35,1.06,-5.86,mkMat(0xb9ab8c));
        box(2.13,1.1,.19,-3.35,.57,-6.3,wood);box(1.28,2.25,1.2,4.65,1.12,-5.45,wood);
        box(.1,.92,.04,4.58,1,-4.83,gold);candle(0,.7,-4.8);
        const pane=new T.MeshBasicMaterial({color:0x364c64});
        box(1.6,2.02,.04,2.2,1.75,-8.253,pane);
        for(let k of [-.76,0,.76])box(.08,2.04,.06,2.2+k,1.75,-8.21,wood);
        for(let k of [-.86,0,.86])box(1.61,.08,.06,2.2,1.75+k,-8.20,wood);
        const blue=new T.PointLight(0x6a9ade,.65,6,2);blue.position.set(2.2,2.3,-7.8);world.add(blue);
        visitor=new T.Group();visitor.position.set(.7,0,7.6);visitor.visible=false;world.add(visitor);
        const cloak=new T.Mesh(new T.CylinderGeometry(.21,.39,1.42,11),mkMat(0x111419,{roughness:.98}));
        const skull=new T.Mesh(new T.SphereGeometry(.19,9,7),mkMat(0x181619));
        cloak.position.y=.78;skull.position.y=1.61;visitor.add(cloak,skull);
        lamp=new T.PointLight(0xffce85,1.35,9,1.7);world.add(lamp);
        marker(m.hiding[0],0xbaaa7e);marker(m.hiding[1],0xbaaa7e);
      }
    }
    setAvatar();
  }
  function underHero(o){while(o){if(o.userData.hero)return true;o=o.parent;}return false;}
  function setAvatar(){
    if(!world||!avatarSource||!state)return;
    if(mixer)mixer.stopAllAction();
    if(avatar?.parent)avatar.parent.remove(avatar);
    avatar=avatarSource;avatar.userData.hero=true;avatar.visible=true;world.add(avatar);
    const bb=new T.Box3().setFromObject(avatar),height=bb.max.y-bb.min.y;
    if(!avatar.userData.scaled&&height>0){avatar.scale.multiplyScalar(1.66/height);avatar.userData.scaled=true;}
    avatar.position.set(state.pos.x,0,state.pos.z);avatar.rotation.y=Math.PI;
    mixer=new T.AnimationMixer(avatar);activeClip=null;anim('idle');
  }
  function anim(name){if(!mixer)return;const clip=clips.find(c=>c.name.toLowerCase().includes(name));if(!clip||clip===activeClip)return;
    if(activeClip)mixer.clipAction(activeClip).fadeOut(.17);mixer.clipAction(clip).reset().fadeIn(.17).play();activeClip=clip;}
  function resize(){if(!renderer)return;renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
  function load(){
    scene=new T.Scene();scene.background=new T.Color(0x0c1012);camera=new T.PerspectiveCamera(47,innerWidth/innerHeight,.1,60);
    renderer=new T.WebGLRenderer({antialias:!mobile,powerPreference:mobile?'low-power':'high-performance'});renderer.outputEncoding=T.sRGBEncoding;
    renderer.setPixelRatio(Math.min(devicePixelRatio,mobile?1.15:1.6));$('stage').append(renderer.domElement);
    scene.add(new T.HemisphereLight(0x839cae,0x604c40,.52));moon=new T.DirectionalLight(0xa6c6d9,1.0);moon.position.set(-9,15,-11);scene.add(moon);resize();
    const loader=new T.GLTFLoader();
    return Promise.all([new Promise((ok,bad)=>loader.load('assets/models/mariangula_player_opt.glb',g=>{avatarSource=g.scene;clips=g.animations;ok();},undefined,bad)),
      new Promise(ok=>loader.load('assets/models/sepulturero-patrulla.glb',g=>{guardGLB=g;ok();},undefined,()=>ok()))]);
  }
  function hud(){
    const s=state;
    $('chapter').textContent=chapters[s.act].label;
    $('objective').textContent=s.act===2?(s.hasBundle?'Regresa por la reja':'Llega a la tumba de Don Manuel'):
      s.act===3?(!s.poured?'Lleva el bulto a la paila':'Limpia los rastros · '+s.clean.size+' de 3'):
      s.hidden?'No hagas ruido':'Escóndete y apaga la luz';
    $('hint').textContent=s.act===2?('MISIÓN '+(s.hasBundle?'2/2':'1/2')+' · Evita la linterna. ')+(mobile?'Toca Acción al llegar.':'E para interactuar.'):
      s.act===3?(mobile?'Acércate y toca Acción.':'Acércate y pulsa E.'):
      !s.hidden?(mobile?'Acción para esconderte · Luz para apagar.':'E para esconderte · F para apagar la luz.'):
      (mobile?'Cuando salga la señal, mantén «Aguantar aire».':'Cuando salga la señal, mantén Espacio.');
    $('light').hidden=s.act!==4;$('light').textContent=s.light?'Apagar luz':'Encender luz';
    $('action').textContent=s.act===4&&s.hidden?'Aguantar aire':'Acción';
  }
  function start(act) {
    state=R.init(act);save(act);setLevel(act);keys.clear();shot=0;stepAt=0;
    $('overlay').hidden=true;$('hud').hidden=false;$('touch').hidden=false;$('feedback').textContent='';
    roomSound(act);hud();
  }
  function nextAct(act){
    if ((act===2 || act===4) && validMedia(manifest.fin)) {
      dialog(chapters[act],()=>start(act));
      return;
    }
    cinematic('act'+act,chapters[act],()=>start(act));
  }
  function end(){
    const leave=()=>{save(2);location.href='index.html';};
    if(validMedia(manifest.fin)){
      cinematic('fin',{...ending,title:'El último silencio',text:'La lámpara se apagó.',button:'Ver el desenlace'},()=>dialog(ending,leave));
      return;
    }
    cinematic('encuentro',payoff,()=>cinematic('fin',ending,leave));
  }
  function react(result){
    if(!result)return;
    if(result==='done'){
      if(state.act===2)nextAct(3);else if(state.act===3)nextAct(4);else end();
      return;
    }
    if(result==='heard'){
      playTone(55,.72,{volume:.24,type:'triangle'});
      dialog({label:chapters[4].label,title:'Te oyó',text:'Apaga la luz y escóndete antes de que llegue. Cuando oigas los pasos cerca, aguanta la respiración.',button:'Reintentar'},()=>start(4));return;
    }
    if(result==='caught'){playTone(150,.55,{volume:.27,type:'triangle'});announce('Te vio. Volviste a la reja; usa los muros para taparte.');}
    if(result==='bundle'){spots[0].visible=false;spots[1].visible=true;playTone(71,.62);announce('Tienes el bulto. Vuelve a la reja.');}
    if(result==='pot'){spots[0].visible=false;playTone(120,.28);announce('Limpia los tres rastros antes de salir.');}
    if(result==='clean'){playTone(124,.22);announce('Rastro limpiado.');}
    if(result==='hide'){playTone(62,.35);announce(state.light?'Apaga la luz.':'No te muevas. Escucha.');}
    hud();
  }
  function interaction(){if(!state||state.phase!=='mission')return;const r=R.trigger(state);if(r)react(r);else announce('Acércate al objetivo marcado.');}
  function light(){if(state?.act===4&&state.phase==='mission'){state.light=!state.light;hud();}}
  function wire(){
    window.addEventListener('resize',resize);
    window.addEventListener('blur',()=>keys.clear());
    document.addEventListener('visibilitychange',()=>{keys.clear();last=0;});
    const lookup={arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d',' ':'hold'};
    window.addEventListener('keydown',e=>{
      if($('overlay').hidden===false||!state||state.phase!=='mission'||(e.key===' '&&!R.acceptsSpace(state,e.target?.tagName==='BUTTON')))return;
      const k=lookup[e.key.toLowerCase()]||e.key.toLowerCase();
      if(['w','a','s','d','e','f','hold'].includes(k))e.preventDefault();
      if(k==='e'&&!e.repeat)interaction();if(k==='f'&&!e.repeat)light();keys.add(k);
    });
    window.addEventListener('keyup',e=>keys.delete(lookup[e.key.toLowerCase()]||e.key.toLowerCase()));
    document.querySelectorAll('[data-key]').forEach(b=>{const k=b.dataset.key;
      b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);});
      for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>keys.delete(k));
    });
    $('light').onclick=light; $('action').addEventListener('pointerdown',e=>{e.preventDefault();$('action').setPointerCapture(e.pointerId);if(state?.hidden)keys.add('hold');else interaction();});
    for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('action').addEventListener(ev,()=>keys.delete('hold'));
    $('action').addEventListener('click',e=>{if(e.detail===0&&!state?.hidden)interaction();});
    $('mute').onclick=()=>{muted=!muted;$('mute').setAttribute('aria-pressed',String(muted));$('mute').textContent=muted?'Sin audio':'Audio';if(muted)stopAmbient();else if(state)roomSound(state.act);};
  }
  function animate(t) {
    raf=requestAnimationFrame(animate);
    const dt=last?Math.min(.045,(t-last)/1000):0;last=t;
    if(cine&&tickCut(dt))return;
    if(!state||!renderer||$('overlay').hidden===false)return;
    const s=state, going=state.phase==='mission';
    const x=Number(keys.has('d'))-Number(keys.has('a')), z=Number(keys.has('s'))-Number(keys.has('w'));
    const moving=going&&!s.hidden&&(x||z);
    if(moving){
      const scale=(s.act===2?3.15:2.75)*dt/Math.hypot(x,z);
      R.move(s,x*scale,z*scale);
      if(avatar)avatar.rotation.y=Math.atan2(x,z);
      if(s.t-stepAt>.31){playTone(62,.11,{volume:.085,type:'triangle'});stepAt=s.t;}
    }
    if(going)react(R.update(s,dt,keys.has('hold')));
    if(avatar){avatar.position.set(s.pos.x,0,s.pos.z);avatar.visible=!s.hidden;anim(moving?'walk':'idle');if(mixer)mixer.update(dt);}
    if(guard&&lamp){const g=R.guardAt(s.t);if(guardMixer)guardMixer.update(dt);
      guard.position.x=g.x;guard.position.z=g.z;guard.rotation.y=Math.atan2(g.dx,g.dz);
      lamp.position.set(g.x,1.16,g.z);lampTarget.position.set(g.x+g.dx*4,.05,g.z+g.dz*4);
      fx.position.set(g.x+g.dx*3.2,.041,g.z+g.dz*3.2);
      if(Math.floor(s.t*1.05)!==lastBeat){lastBeat=Math.floor(s.t*1.05);playTone(930,.14,{volume:.10,pan:(g.x-s.pos.x)/7,type:'triangle'});}
      $('danger').hidden=s.suspicion<.24;
    }
    if(s.act===3)for(let i=0;i<3;i++)if(spots[i+1])spots[i+1].visible=s.poured&&!s.clean.has(i);
    if(s.act===4&&lamp){
      lamp.visible=s.light;lamp.position.set(s.pos.x,1.85,s.pos.z);
      if(visitor){visitor.visible=s.t>=9;visitor.position.z=Math.max(-2.3,7.6-(s.t-9)*1.65);
        if(!reduce)visitor.position.y=Math.max(0,Math.sin(s.t*7))*.075;}
      const beats=[1.5,4.1,6.8,8.85,9.9,11.1,12.45,13.8];let i=beats.length-1;while(i>=0&&s.t<beats[i])i--;
      if(i>lastBeat){lastBeat=i;playTone(i>2?56:74,.31,{volume:.13+i*.021,type:'triangle',pan:-.22});if(i===3)announce(s.hidden?(mobile?'Ahora: mantén «Aguantar aire».':'Ahora: mantén Espacio.'):'Ya está aquí. Escóndete.');}
      $('danger').hidden=reduce||s.t<9||s.t>=15;
    }
    if(!reduce)for(let i=0;i<spots.length;i++)if(spots[i].geometry.type==='RingGeometry')spots[i].material.opacity=.60+.22*Math.sin(s.t*1.85+i);
    shot=Math.min(1,shot+dt*2.5);
    const tall=innerHeight>innerWidth, k=tall?1.33:1;
    const target=new T.Vector3(s.pos.x*.87,0,s.pos.z-.85);
    const desired=new T.Vector3(target.x+(s.act===2?1.1:.35),7.1*k,target.z+6.5*k);
    if(shot<.08||reduce)camera.position.copy(desired);else camera.position.lerp(desired,1-Math.exp(-dt*4.8));
    camera.lookAt(target);renderer.render(scene,camera);
  }
  async function run(){
    const el=$('continue');el.disabled=true;el.textContent='Cargando…';
    try{
      await Promise.all([load(),fetch('assets/cinematics/night-scenes.json',{cache:'no-store'}).then(r=>r.ok?r.json():{}).then(data=>{manifest=data||{};}).catch(()=>{})]);
      wire();raf=requestAnimationFrame(animate);el.disabled=false;
      const cameFromActOne=new URLSearchParams(location.search).get('desde')==='acto1';
      nextAct(cameFromActOne?2:checkpoint());
    }catch(e){$('sceneText').textContent='No se pudo cargar el personaje o iniciar WebGL. Recarga la página o prueba otro navegador.';el.disabled=false;el.textContent='Reintentar';el.onclick=()=>location.reload();}
  }
  run();
})();
