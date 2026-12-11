/* Textured Tripo cast, with locally baked motion. */
(function (T) {
  'use strict';
  const role = {
    rosa: {file:'dona-rosa',height:1.58},
    boy: {file:'plaza-tomas',height:1.28},
    girl: {file:'plaza-luz',height:1.26},
  };
  function loadOne(id) {
    const spec=role[id];
    if(!spec)return Promise.reject(new Error('No deployed model: '+id));
    return new Promise((resolve,reject)=>new T.GLTFLoader().load(
      'assets/models/cast/'+spec.file+'.glb?v=1',resolve,undefined,reject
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
