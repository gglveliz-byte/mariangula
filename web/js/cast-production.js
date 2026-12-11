/* Textured game cast, locally adapted and animated in Blender. */
(function (T) {
  'use strict';
  const role = {
    rosa: {file:'dona-rosa',height:1.58},
    boy: {file:'plaza-tomas',height:1.28},
    girl: {file:'plaza-luz',height:1.26},
  };
  let shadowTexture = null;
  function contactShadow() {
    if (!shadowTexture) {
      const c=document.createElement('canvas');c.width=c.height=64;
      const g=c.getContext('2d'), fade=g.createRadialGradient(32,32,3,32,32,31);
      fade.addColorStop(0,'rgba(20,14,9,0.82)');
      fade.addColorStop(.52,'rgba(20,14,9,0.41)');
      fade.addColorStop(1,'rgba(20,14,9,0)');
      g.fillStyle=fade;g.fillRect(0,0,64,64);
      shadowTexture=new T.CanvasTexture(c);
    }
    const shadow=new T.Mesh(new T.PlaneGeometry(.67,.50),
      new T.MeshBasicMaterial({map:shadowTexture,transparent:true,opacity:.65,depthWrite:false,
        polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
    shadow.rotation.x=-Math.PI/2;
    shadow.position.y=.035;
    return shadow;
  }
  function loadOne(id) {
    const spec=role[id];
    if(!spec)return Promise.reject(new Error('No deployed model: '+id));
    return new Promise((resolve,reject)=>new T.GLTFLoader().load(
      'assets/models/cast/'+spec.file+'.glb?v=2',resolve,undefined,reject
    )).then((gltf)=>{
      const root=new T.Group(), mesh=gltf.scene;
      const wrapper=new T.Group();root.name=id;root.userData.source='tripo';root.add(wrapper);wrapper.add(mesh);
      mesh.rotation.y=0; // Front orientation is normalized during the Blender export.
      root.updateMatrixWorld(true);
      const b=new T.Box3().setFromObject(root);
      if(b.isEmpty())throw new Error('No visible cast mesh: '+id);
      const h=b.max.y-b.min.y;
      if(h<=0)throw new Error('Invalid cast bounds: '+id);
      wrapper.scale.setScalar(spec.height/h);
      wrapper.position.y=-b.min.y*(spec.height/h);
      root.add(contactShadow());
      const mix=new T.AnimationMixer(mesh);
      const action=(n)=>{const clip=gltf.animations.find(c=>c.name===n);return clip?mix.clipAction(clip):null;};
      const idle=action('Idle'), gesture=action('Gesture');
      if(idle)idle.play();
      let active=idle,last=0;
      root.userData.acting=function(t,speaking,mode,bearing){
        const dt=Math.max(0,Math.min(.067,t-last));last=t;
        const next=gesture&&(speaking||mode==='offer'||(mode==='play'&&((t+(id==='girl'?1.6:0))%5.2)<2.4))?gesture:idle;
        if(next&&next!==active){if(active)active.fadeOut(.18);next.reset().fadeIn(.18).play();active=next;}
        mix.update(dt);
        mesh.rotation.y=Math.max(-.36,Math.min(.36,bearing||0))*.22;
      };
      return root;
    });
  }
  window.ProductionCast={load:loadOne};
})(THREE);
