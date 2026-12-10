/* Articulated Act I supporting cast. The original Mariángula GLB is not modified. */
(function (T) {
  'use strict';
  const sphere = new T.SphereGeometry(1, 20, 14);
  const materials = new Map();
  function mat(color) {
    if (!materials.has(color)) materials.set(color, new T.MeshStandardMaterial({ color, roughness: .85 }));
    return materials.get(color);
  }
  function make(parent, geometry, color, x, y, z) {
    const m = new T.Mesh(geometry, mat(color));
    m.position.set(x,y,z);
    parent.add(m);
    return m;
  }
  function ell(p,c,x,y,z,sx,sy,sz) {
    const m=make(p,sphere,c,x,y,z); m.scale.set(sx,sy,sz); return m;
  }
  function pivot(p,x,y,z) {
    const g=new T.Group(); g.position.set(x,y,z); p.add(g); return g;
  }
  function cloth(p,color,y,top,bottom,height) {
    const m = make(p,new T.CylinderGeometry(top,bottom,height,24,3),color,0,y,0);
    m.scale.z=.76; return m;
  }
  function actor(id) {
    const rose=id==='rosa', girl=id==='girl';
    const root = new T.Group(), pose=pivot(root,0,0,0);
    root.name=id;
    const skin=rose?0xb67557:girl?0xb98462:0xbd896a, hair=0x302421;
    const blouse=rose?0x5e2850:girl?0xb76938:0x2d625d;
    const bottom=rose?0x433253:girl?0x456071:0x444440;
    const head=pivot(pose,0,1.12,0);
    ell(head,skin,0,.160,.021,.142,.169,.121);
    ell(head,hair,0,.235,-.023,.153,.116,.134);
    ell(head,skin,0,.089,.055,.104,.091,.085);
    for (const side of [-1,1]) {
      ell(head,skin,side*.132,.152,.005,.029,.043,.024);
      ell(head,0xf1dfc9,side*.055,.171,.135,.025,.014,.012);
      ell(head,0x402e27,side*.053,.171,.146,.012,.012,.005);
      const brow=ell(head,hair,side*.057,.196,.133,.029,.006,.007);
      brow.rotation.z=side*.13;
      if (girl) {
        for(let i=0;i<5;i++) ell(head,hair,side*(.122+i*.007),.16-i*.053,-.035-i*.007,.034-i*.002,.042,.035-i*.002);
        ell(head,0xc64643,side*.151,-.07,-.065,.027,.019,.029);
      }
      if (rose) ell(head,0xd7a04f,side*.148,.118,.018,.016,.024,.013);
    }
    ell(head,skin,0,.143,.142,.019,.031,.017);
    const mouth = ell(head,0x673832,0,.086,.139,.033,.007,.005);
    if (rose) {
      ell(head,hair,0,.217,-.117,.091,.08,.062);
      const hat=make(head,new T.CylinderGeometry(.204,.220,.021,32),0x92714c,0,.276,0);
      hat.rotation.z=-.1;
      ell(head,0xa9885a,0,.309,-.007,.144,.087,.132);
      cloth(head,0x603a38,.300,.145,.153,.034);
    } else if (!girl) {
      ell(head,hair,-.064,.25,.088,.077,.052,.065).rotation.z=.22;
      ell(head,hair,.04,.256,.08,.076,.046,.074);
    }
    ell(pose,skin,0,1.102,0,.065,.103,.064);
    ell(pose,blouse,0,.910,0,.224,.228,.125);
    const collar = rose ? 0x9c7a87 : girl ? 0xe1bb82 : 0xa5b3a1;
    for (const side of [-1,1]) {
      const lapel=ell(pose,collar,side*.061,1.018,.106,.066,.021,.018);
      lapel.rotation.z=side*.41;
    }
    for (const y of [.972,.912,.852]) ell(pose,0xc29b6e,0,y,.127,.012,.012,.008);

    cloth(pose,blouse,.781,.157,.175,.29);
    if (rose||girl) {
      cloth(pose,bottom,rose?.50:.54,.135,rose?.295:.213,rose?.57:.44);
      cloth(pose,rose?0x927382:0xd79272,.734,.15,.157,.04);
      if(rose){
        ell(pose,0xa99372,0,.654,.124,.13,.195,.022);
        ell(pose,0xbba686,0,.525,.148,.17,.17,.025);
        ell(pose,0x815a48,.071,.544,.171,.047,.041,.013);
      }
    }
    for(const side of [-1,1]) {
      ell(pose,bottom,side*.084,.357,0,.07,.303,.069);
      ell(pose,0x382d28,side*.084,.075,.038,.079,.060,.114);
    }
    const arms=[-1,1].map(side=>{
      const shoulder=pivot(pose,side*.198,1.023,0);
      ell(shoulder,blouse,0,-.101,0,.068,.149,.069);
      const elbow=pivot(shoulder,0,-.219,0);
      ell(elbow,rose?blouse:skin,0,-.081,0,.049,.113,.049);
      const palm=ell(elbow,skin,0,-.188,.014,.050,.062,.032);
      return {shoulder,elbow,palm,side};
    });
    root.userData.acting=function(t, speaking, mode, bearing){
      const breath=Math.sin(t*2.15+id.length);
      head.rotation.y=Math.max(-.62,Math.min(.62,bearing||0))*.72;
      head.rotation.x=.04*breath+(mode==='play'&&!speaking?.20:0);
      head.rotation.z=(speaking?.075:.022)*Math.sin(t*2.9);
      pose.position.y=.007*breath;
      pose.rotation.z=(speaking?.019:.008)*Math.sin(t*2.3);
      pose.rotation.x=mode==='offer'?.11:mode==='play'?.055:0;
      mouth.scale.y=speaking?.008+.013*Math.abs(Math.sin(t*14)):.008;
      for(const a of arms){
        const reach=mode==='offer'&&a.side===1;
        a.shoulder.rotation.x=(reach?-0.98:speaking&&a.side===1?-.45:mode==='play'?-.19:0)+Math.sin(t*3+a.side)*.05;
        a.shoulder.rotation.z=a.side*(reach?.18:.12+(speaking?.16:.055)*Math.sin(t*2.7+a.side));
        a.elbow.rotation.x=reach?-.57:speaking&&a.side===1?-.55+.14*Math.sin(t*4):-.10;
      }
    };
    const s=rose?1.1:girl?.80:.84;root.scale.setScalar(s);
    return root;
  }
  window.PlazaCast={actor};
})(THREE);
