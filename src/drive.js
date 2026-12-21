// Rounded drivetrain and two articulated legs. Bike +Z is forward, X is axle.
PV.drive = { build: function(ctx){
  const {bike,crank}=ctx, Cc=RIG.C, Aa=RIG.A, tau=2*Math.PI;
  const dark=0x2e3440, steel=0x8a8f98;
  const metal={r:.43,m:.46,cs:false,segs:20,capS:5};
  const skin={r:.66,m:.01,ws:32,hs:20};
  const low=new THREE.Color(0xda741a), high=new THREE.Color(0xffb635);
  const tmp=new THREE.Color();
  const gold=t=>tmp.copy(low).lerp(high,Math.min(1,Math.max(0,t))).getHex();
  const web=(x,y,z,nx,ny)=>gold(.4+.37*ny+.33*z);

  // Assemble baked, indexed hulls of one material into a single rigid mesh.
  function join(parent,parts){
    const geo=new THREE.BufferGeometry(), idx=[];
    let count=0;
    for(const part of parts){
      for(const n of part.geometry.index.array) idx.push(n+count);
      count+=part.geometry.attributes.position.count;
    }
    for(const name of ['position','normal','color']){
      const data=new Float32Array(3*count);
      let offset=0;
      for(const part of parts){
        const a=part.geometry.attributes[name].array;
        data.set(a,offset);
        offset+=a.length;
      }
      geo.setAttribute(name,new THREE.BufferAttribute(data,3));
    }
    geo.setIndex(idx);
    for(const part of parts) part.geometry.dispose();
    const mesh=parts[0];
    mesh.geometry=geo;
    parent.add(mesh);
    return mesh;
  }
  const fixed=[], rotor=[], chainX=.147;
  const ring=(r,w,y,z,color,n)=>hullGeo(null,new THREE.TorusGeometry(r,w,14,n),
    color,{...metal,rot:[0,Math.PI/2,0],pos:[chainX,y,z]});
  fixed.push(ring(.139,.037,Aa.y,Aa.z,steel,64));
  fixed.push(ring(.18,.021,Aa.y,Aa.z,dark,64));
  rotor.push(ring(.308,.045,0,0,steel,96));
  fixed.push(ring(.368,.022,Cc.y,Cc.z,dark,96));
  for(let i=0;i<24;i++){
    const a=tau*i/24,c=Math.cos(a),s=Math.sin(a);
    if(i%6===0)
      rotor.push(hullCap(null,chainX,0,0,chainX,.29*c,.29*s,.055,.038,steel,metal));
    rotor.push(hullCap(null,chainX,.34*c,.34*s,chainX,.36*c,.36*s,.024,.016,
      steel,{...metal,segs:10,capS:3,mid:1}));
  }
  rotor.push(hullCap(null,-.195,0,0,.195,0,0,.09,.09,dark,metal));
  for(const side of [-1,1]){
    const cy=Cc.y+side*.368, ay=Aa.y+side*.18;
    fixed.push(hullTube(null,[[chainX,cy,Cc.z],
      [chainX,(cy+ay)/2-(side<0?.035:0),(Cc.z+Aa.z)/2],
      [chainX,ay,Aa.z]],.022,(x,y,z,nx,ny)=>ny>.67?steel:dark,
      {...metal,segs:30,radSeg:14}));
    // Left pedal starts high. Both pins follow their own pads throughout the turn.
    const x=side*.214, y=-side*RIG.crankR;
    rotor.push(hullCap(null,x,0,0,x,y,0,.067,.048,steel,metal));
    rotor.push(hullCap(null,x,y,0,side*.32,y,0,.042,.029,dark,metal));
    rotor.push(hullEll(null,side*.268,0,0,.026,.04,.04,steel,metal));
  }
  join(bike,fixed);
  join(crank,rotor);
  function pedal(){
    const outline=new THREE.Shape();
    outline.moveTo(-.175,-.14);
    outline.lineTo(.175,-.14);
    outline.quadraticCurveTo(.21,-.14,.21,-.105);
    outline.lineTo(.21,.105);
    outline.quadraticCurveTo(.21,.14,.175,.14);
    outline.lineTo(-.175,.14);
    outline.quadraticCurveTo(-.21,.14,-.21,.105);
    outline.lineTo(-.21,-.105);
    outline.quadraticCurveTo(-.21,-.14,-.175,-.14);
    const block=new THREE.ExtrudeGeometry(outline,{depth:.06,bevelThickness:.01,
      bevelSize:.01,bevelSegments:4,curveSegments:6,steps:1});
    block.translate(0,0,-.03);
    const pad=hullGeo(bike,block,(x,y,z,nx,ny)=>ny>.6?0x363943:0x23262e,
      {rot:[-Math.PI/2,0,0],r:.62,m:.15});
    const reflectors=[];
    for(const side of [-1,1]){
      reflectors.push(hullCap(null,side*.217,0,-.083,side*.217,0,.083,.018,.018,
        0xffae30,{r:.38,m:.19,cs:false}));
    }
    join(pad,reflectors);
    return pad;
  }
  const pL=pedal(),pR=pL.clone();
  bike.add(pR);

  function foot(){
    // Heel and ball share a flat contact height. The web fans toward the tips.
    const pieces=[hullEll(null,0,0,.054,.157,.08,.198,web,skin),
      hullEll(null,0,.025,0,.124,.105,.129,web,skin)];
    const fan=new THREE.SphereGeometry(1,48,26), p=fan.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      p.setXYZ(i,x*(.205+.08*z),-.022+.041*y+.012*x*x,
        .256+.197*z-.037*Math.sin(Math.PI*x)**2);
    }
    pieces.push(hullGeo(null,fan,web,skin));
    const g=new Vox(1/64);
    for(const side of [-1,0,1]){
      const length=side===0?.42:.365;
      const geo=new THREE.SphereGeometry(1,32,24), a=geo.attributes.position;
      for(let i=0;i<a.count;i++){
        const t=(a.getZ(i)+1)*.5;
        const x=side*(.041+.162*t)+a.getX(i)*(.082-.016*t);
        const y=-.008+.056*a.getY(i)-.015*t+.025*t**6+.019*Math.max(0,a.getY(i));
        a.setXYZ(i,x,y,.093+length*t);
      }
      const toe=hullGeo(null,geo,web,skin);
      pieces.push(toe);
      // One small grain at intervals along the dorsal ridge, never on the sole.
      for(let k=13;k<28;k+=3){
        const t=(k/64-.093)/length;
        const col=Math.round(64*side*(.041+.162*t));
        const dx=(col/64-side*(.041+.162*t))/(.082-.016*t);
        const y=-.008+.075*Math.sqrt(1-(2*t-1)**2-dx*dx)-.015*t+.025*t**6;
        if(Math.abs(Math.round(64*y)-64*y)<.3)
          g.set(col,Math.round(64*y),k,0xffb943);
      }
    }
    const sole=join(bike,pieces);
    const ticks=g.mesh({r:0.62, m:0.02, shade:0.20, ao:0.30, smooth:true,
      vary:1, varyAmt:0.02, varyCell:3});
    ticks.castShadow=false;
    sole.add(ticks);
    return sole;
  }
  const fL=foot(),fR=fL.clone();
  bike.add(fR);
  // Radius stays in world units while the local [-.5,+.5] Z axis stretches.
  // Tube ends disappear inside the joints so scaling cannot extend the shin below the sole.
  function limb(upper){
    // Keep the ends inside the overlapping joints; round out the exposed shafts.
    const radius=upper?t=>.17-.06*t+.036*Math.sin(Math.PI*t)
                      :t=>.11-.03*t+.032*Math.sin(Math.PI*t);
    const tint=(x,y,z,nx,ny)=>gold(.31+.45*(1-4*z*z)+.15*ny);
    const parts=[hullTube(null,[[0,0,-.5],[0,0,0],[0,0,.5]],radius,tint,
      {...skin,segs:24,radSeg:32})];
    if(upper) parts.push(hullEll(null,0,0,-.39,.212,.207,.235,
      (x,y,z)=>z<-.26?0xfff3d9:0xeadac0,skin));
    return join(bike,parts);
  }
  const uL=limb(true),lL=limb(false),uR=uL.clone(),lR=lL.clone();
  const kL=hullEll(bike,0,0,0,.142,.145,.145,
    (x,y,z,nx,ny)=>gold(.35+.23*ny),skin), kR=kL.clone();
  bike.add(uR,lR,kR);
  const dir=V(0,0,0), mid=V(0,0,0), knee=V(0,0,0), fwd=V(0,0,1);
  const q=new THREE.Quaternion();
  function setBeam(m,a,b){
    dir.copy(b).sub(a);
    const len=dir.length()||.001;
    m.position.copy(a).addScaledVector(dir,.5);
    m.quaternion.copy(q.setFromUnitVectors(fwd,dir.normalize()));
    m.scale.z=len;
  }
  function poseLeg(up,lower,joint,hip,f,side){
    mid.copy(hip).lerp(f,.52);
    knee.copy(mid);
    knee.x+=side*.1;
    knee.y+=.3;
    knee.z+=.42;
    joint.position.copy(knee);
    setBeam(up,hip,knee);
    setBeam(lower,knee,f);
  }
  // Pad top +.04; foot origin +.14; lowest point -.08 => .02 m clearance.
  return {pose:function(t,crankA){
    crank.rotation.x = crankA;
    const cp=RIG.crankR*Math.cos(crankA),sp=RIG.crankR*Math.sin(crankA);
    const vL=pL.position,vR=pR.position;
    vL.set(-RIG.pedalX,Cc.y+cp,Cc.z+sp);
    vR.set(RIG.pedalX,Cc.y-cp,Cc.z-sp);
    fL.position.set(vL.x,vL.y+.14,vL.z+.04);
    fR.position.set(vR.x,vR.y+.14,vR.z+.04);
    poseLeg(uL,lL,kL,RIG.HIPS[0],fL.position,-1);
    poseLeg(uR,lR,kR,RIG.HIPS[1],fR.position,1);
  }};
} };
