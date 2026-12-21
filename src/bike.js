// Bicycle: all geometry except wheel sets is rigid in bike space.
function bikeBatch(parent, parts){
  const batches = new Map();
  for(const part of parts.children){
    const key = [part.material.uuid,part.castShadow,part.receiveShadow].join(':');
    if(!batches.has(key)) batches.set(key,[]);
    batches.get(key).push(part);
  }
  for(const list of batches.values()){
    const first=list[0], geo=new THREE.BufferGeometry(), indices=[];
    let count=0;
    for(const part of list){
      const g=part.geometry;
      if(g.index) for(const i of g.index.array) indices.push(count+i);
      else for(let i=0;i<g.attributes.position.count;i++) indices.push(count+i);
      count+=g.attributes.position.count;
    }
    for(const name of ['position','normal','color']){
      const buffer=new Float32Array(count*3);
      let offset=0;
      for(const part of list){
        const src=part.geometry.attributes[name].array;
        buffer.set(src,offset);
        offset+=src.length;
      }
      geo.setAttribute(name,new THREE.BufferAttribute(buffer,3));
    }
    geo.setIndex(indices);
    const merged=new THREE.Mesh(geo,first.material);
    merged.castShadow=first.castShadow;
    merged.receiveShadow=first.receiveShadow;
    parent.add(merged);
  }
}

PV.bike = {build:function(ctx){
  const bike=ctx.bike, fixed=new THREE.Group(), TAU=2*Math.PI;
  const {A,B,C,S,H,G,GRIPS,wheelR}=RIG;
  const steel={r:.34,m:.48}, enamel={r:.32,m:.21}, leather={r:.59,m:.03};
  const brass={r:.28,m:.52}, wicker={r:.78,m:.01}, bloom={r:.75,m:0,cs:false};
  function ramp(lo,hi){
    const a=new THREE.Color(lo), b=new THREE.Color(hi), c=new THREE.Color();
    return t=>c.copy(a).lerp(b,Math.max(0,Math.min(1,t))).getHex();
  }
  const paint=ramp(0x075654,0x218A80), hide=ramp(0x492619,0x99562c);
  const teal=(x,y,z,nx,ny)=>paint(.27+.14*(y-1.4)+.35*ny);
  const brown=(x,y,z,nx,ny)=>hide(.46+.48*ny);
  const accent=new Vox(1/64);
  function fleck(p,color){
    accent.set(Math.round(p.x*64),Math.round(p.y*64),Math.round(p.z*64),color);
  }
  function wheel(anchor){
    const group=new THREE.Group(), parts=new THREE.Group();
    group.position.copy(anchor);
    bike.add(group);
    function hoop(radius,section,segments,color,material,axial){
      const geo=new THREE.TorusGeometry(radius,section,segments,128);
      geo.scale(1,1,axial).rotateY(Math.PI/2);
      hullGeo(parts,geo,color,material);
    }
    const rubber=ramp(0x1a1c23,0x2d3038);
    hoop(wheelR-.122,.122,14,(x,y,z)=>rubber(.48+.38*Math.abs(x)/.122),{r:.84,m:0},1);
    hoop(1.331,.083,12,0xEADFC8,{r:.69,m:.01},1.37);
    hoop(1.246,.036,12,0xc6c9ca,steel,1.8);
    hoop(1.215,.014,8,0x838d94,steel,2.4);
    hullLathe(parts,0,0,0,[[0,-.25],[.066,-.25],[.079,-.22],[.079,-.128],
      [.137,-.118],[.14,-.09],[.086,-.077],[.086,.077],[.14,.09],[.137,.118],
      [.079,.128],[.079,.22],[.066,.25],[0,.25]],0xb3bac0,{...steel,rot:[0,0,Math.PI/2],segs:32});
    bikeBatch(group,parts);
    const spokes=new THREE.InstancedMesh(new THREE.CylinderGeometry(.012,.012,1,8,1,true),
      new THREE.MeshStandardMaterial({color:0xd3cbba,roughness:.42,metalness:.32}),24);
    const up=V(0,1,0), obj=new THREE.Object3D();
    for(let i=0;i<24;i++){
      const a=TAU*i/24, side=i%2?1:-1, b=a+(i%4<2?1:-1)*.79;
      const start=V(side*.102,.11*Math.cos(b),.11*Math.sin(b));
      const end=V(0,1.225*Math.cos(a),1.225*Math.sin(a));
      const delta=end.clone().sub(start);
      obj.position.lerpVectors(start,end,.5);
      obj.scale.set(1,delta.length(),1);
      obj.quaternion.setFromUnitVectors(up,delta.normalize());
      obj.updateMatrix();
      spokes.setMatrixAt(i,obj.matrix);
    }
    group.add(spokes);
    return group;
  }
  const rearWheel=wheel(A), frontWheel=wheel(B);
  function cap(a,b,r0,r1=r0,color=teal,material=enamel){
    hullCap(fixed,a.x,a.y,a.z,b.x,b.y,b.z,r0,r1,color,{...material,segs:18,capS:4});
  }
  function tube(points,radius,color=teal,material=enamel,segs=24,radSeg=14){
    hullTube(fixed,points,radius,color,{...material,segs,radSeg});
  }
  const crown=V(0,3.10,1.45);
  cap(C,S,.086,.078);
  cap(C,crown,.103,.094);
  cap(S,H,.075,.08);
  cap(crown,V(0,3.46,1.24),.118,.111);
  cap(V(-.208,3.10,1.45),V(.208,3.10,1.45),.081);
  cap(V(-.138,C.y,C.z),V(.138,C.y,C.z),.115,.115,teal,enamel);
  for(const s of [-1,1]){
    const rear=V(s*.202,A.y,A.z), front=V(s*.202,B.y,B.z);
    tube([rear,[s*.205,1.47,-.65],[s*.189,1.45,-.47],[s*.09,C.y,C.z]],t=>.046+.014*t);
    tube([rear,[s*.208,2.77,-1.27],[s*.17,3.07,-1.08],S],t=>.048-.009*t);
    tube([front,[s*.21,1.85,1.84],[s*.21,2.55,1.62],[s*.208,3.10,1.45]],t=>.045+.031*t);
    for(const p of [front,rear]){
      hullEll(fixed,p.x,p.y,p.z,.047,.094,.094,teal,enamel);
      hullEll(fixed,s*.251,p.y,p.z,.026,.055,.055,0xc4c7c8,steel);
    }
  }
  cap(S,V(0,3.57,-.892),.068,.068,0xbfc3c5,steel);
  const saddle=new THREE.SphereGeometry(1,40,24), sp=saddle.attributes.position;
  for(let i=0;i<sp.count;i++){
    const z=sp.getZ(i);
    sp.setXYZ(i,sp.getX(i)*(.333-.14*Math.tanh(2.8*(z-.08))),
      3.588+.108*sp.getY(i)+.052*z*z,-.81+.61*z);
  }
  hullGeo(fixed,saddle,brown,leather);
  tube([[0,3.43,1.26],[0,3.71,1.16],[0,3.87,1.23],G],.065,teal);
  hullEll(fixed,G.x,G.y,G.z,.105,.085,.094,0xbfc5c9,steel);
  for(const grip of GRIPS){
    const s=Math.sign(grip.x);
    tube([G,[s*.31,3.96,1.54],[s*.49,3.94,1.50],grip],.045,teal);
    cap(V(s*.58,3.92,1.46),V(s*.871,3.92,1.377),.084,.086,brown,leather);
    cap(V(s*.54,3.93,1.475),V(s*.558,3.925,1.47),.077,.078,VP.brass,brass);
  }
  cap(V(.385,3.954,1.53),V(.385,4.034,1.53),.037,.04,VP.steel,steel);
  const gold=ramp(0xb17124,0xffda70);
  hullLathe(fixed,.385,4.026,1.53,[[0,-.016],[.139,-.016],[.153,0],[.15,.024],
    [.14,.027],[.134,.068],[.114,.102],[.082,.126],[.036,.14],[0,.142]],
    (x,y,z)=>gold((y-4)*6),{...brass,segs:36});
  hullEll(fixed,.385,4.17,1.53,.037,.029,.037,VP.gold,brass);
  for(const s of [-1,1]){
    tube([[s*.07,3.91,1.43],[s*.194,3.87,1.69],[s*.24,3.83,2.15]],.027,VP.chrome,steel);
    tube([[0,3.34,1.31],[s*.15,3.3,1.78],[s*.22,3.34,2.22]],.023,VP.steel,steel);
  }

  // The floor at 3.28 clears the full rotating tyre envelope (3.10).
  // Recess the weave behind the lamp and shield it from close-range backspill.
  const wickerStart=fixed.children.length;
  const wickerMat=hullMat(wicker).clone();
  wickerMat.onBeforeCompile=shader=>{
    const lights=THREE.ShaderChunk.lights_fragment_begin.replace(
      'pointLight = pointLights[ i ];',
      `$&
       pointLight.color *= smoothstep(1.1, 2.0, distance(pointLight.position, geometryPosition));`);
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',lights);
  };
  const reed=ramp(0x915022,0xDB9743), nStakes=24, steps=120;
  function wall(a,y,offset=0){
    const t=(y-3.34)/.68, u=Math.sin(a), v=Math.cos(a);
    const f=Math.pow(u**4+v**4,-.25);
    const x=(.40+.15*t)*f*u;
    const recess=v>0?.281*Math.exp(-((x/.195)**4)-((y-3.55)/.215)**4):0;
    return V(x+offset*u,y,2.48+(.34+.11*t)*f*v+offset*v-recess);
  }
  // Subdivide the front vertically to follow the light recess.
  const profile=[[.001,3.28],[.94,3.28]];
  for(let j=0;j<=24;j++) profile.push([1,3.31+j*.03]);
  for(let j=24;j>=2;j--) profile.push([.91,3.31+j*.03]);
  profile.push([.001,3.37]);
  const skin=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),steps);
  const pos=skin.attributes.position;
  for(let i=0;i<pos.count;i++){
    const [r,y]=profile[i%profile.length], a=Math.floor(i/profile.length)*TAU/steps;
    const p=wall(a,y);
    pos.setXYZ(i,p.x*r,y,2.48+(p.z-2.48)*r);
  }
  hullGeo(fixed,skin,(x,y,z)=>reed(.18+.32*(y-3.3)),wicker);
  function course(y,r,j,plain){
    const ring=new THREE.TorusGeometry(1,r,8,steps), attr=ring.attributes.position;
    for(let i=0;i<attr.count;i++){
      const a=TAU*(i%(steps+1))/steps, b=TAU*Math.floor(i/(steps+1))/8;
      const weave=plain?0:.011*Math.cos(a*nStakes/2+j*Math.PI);
      const p=wall(a,y,.012+weave+r*Math.cos(b));
      attr.setXYZ(i,p.x,y+r*Math.sin(b),p.z);
    }
    hullGeo(fixed,ring,(x,h,z,nx,ny)=>reed(.28+.38*(h-3.3)+.08*ny+.035*Math.sin(j*4)),
      {...wicker,cs:false});
  }
  course(3.313,.033,0,true);
  course(4.034,.046,0,true);
  for(let j=0;j<14;j++) course(3.366+j*.046,.022,j,false);
  for(let i=0;i<nStakes;i++){
    const a=TAU*i/nStakes, pts=[];
    for(let k=0;k<=12;k++) pts.push(wall(a,3.313+k*.06,.014));
    tube(pts,.017,reed(.42+.15*vhash3(i,8,13)),{...wicker,cs:false},24,8);
  }
  for(let i=wickerStart;i<fixed.children.length;i++) fixed.children[i].material=wickerMat;

  // Outward-facing blooms, with smaller back flowers filling the crown.
  const flowers=[
    [0,4.57,2.46,.177, .12,.83,.54],
    [-.292,4.47,2.34,.165, -.84,.55,-.32],[.299,4.46,2.36,.161, .91,.51,-.23],
    [-.143,4.354,2.744,.154, -.39,.36,.94],[.174,4.343,2.717,.164, .25,.48,.97],
    [-.446,4.235,2.57,.147, -.94,.29,.63],[.441,4.225,2.568,.154, .91,.33,.59],
    [-.424,4.194,2.214,.135, -.83,.4,-.73],[.415,4.209,2.196,.145, .81,.41,-.74],
    [-.035,4.39,2.149,.165, -.17,.7,-.93],[.128,4.156,2.133,.132, .3,.45,-.8],
    [-.016,4.148,2.89,.122, -.18,.2,1],[-.201,4.20,2.169,.114, -.52,.27,-.74],
    [-.339,4.304,2.781,.105, -.64,.59,.79],[.34,4.297,2.79,.11, .59,.57,.76]
  ];
  const petalTone=ramp(0xf4dfb4,0xfff6e0), greens=ramp(0x346837,0x87b451);
  function oval(center,xAxis,yAxis,zAxis,rx,ry,rz,color){
    const geo=new THREE.SphereGeometry(1,14,9);
    geo.scale(rx,ry,rz).applyMatrix4(new THREE.Matrix4().makeBasis(xAxis,yAxis,zAxis));
    geo.translate(center.x,center.y,center.z);
    hullGeo(fixed,geo,color,bloom);
  }
  flowers.forEach(([x,y,z,r,dx,dy,dz],i)=>{
    // Rim tops out at 4.080; allow for the longest tilted petal.
    y=Math.max(y,4.09+1.07*r);
    const h=V(x,y,z), n=V(dx,dy,dz).normalize();
    const u=V(0,1,0).cross(n).normalize(), v=n.clone().cross(u);
    const root=V(.34*x,3.67,2.41+.21*(z-2.48)), joint=V(.76*x,4.02,2.48+.71*(z-2.48));
    tube([root,joint,h.clone().addScaledVector(n,-.045),h],t=>.018-.006*t,0x4e8a4a,bloom,13,8);
    for(let j=0;j<2;j++){
      const a=i*2.4+j*2.9;
      const dir=V(Math.cos(a),.46+.23*j,Math.sin(a)).normalize();
      const side=dir.clone().cross(V(0,1,0)).normalize();
      const at=joint.clone().addScaledVector(dir,.127);
      oval(at,dir,side,dir.clone().cross(side),.149,.057,.021,
        (x,y,z,nx,ny)=>greens(.4+.24*ny+.22*j));
      if(j===0 && i%3===0){
        const bud=at.clone().addScaledVector(dir,.129);
        hullEll(fixed,bud.x,bud.y,bud.z,.042,.058,.042,0xfbe8ad,{...bloom,ws:12,hs:8});
      }
    }
    const count=8+i%3;
    for(let k=0;k<count;k++){
      const angle=i*.72+TAU*k/count, ca=Math.cos(angle), sa=Math.sin(angle);
      const ray=u.clone().multiplyScalar(ca).addScaledVector(v,sa);
      const across=n.clone().cross(ray);
      const long=ray.clone().addScaledVector(n,.12+.13*(k%2)).normalize();
      const center=h.clone().addScaledVector(ray,.61*r).addScaledVector(n,.047*r);
      oval(center,long,across,long.clone().cross(across),
        r*(.385+.062*vhash3(i,k,11)),r*.202,r*.088,
        (px,py,pz)=>petalTone(1.75*Math.hypot(px-x,py-y,pz-z)/r-.24));
    }
    const core=h.clone().addScaledVector(n,.092*r);
    oval(core,u,v,n,.322*r,.322*r,.199*r,0xffc83d);
    for(let k=0;k<3;k++){
      const a=TAU*k/3+i;
      const dot=core.clone().addScaledVector(u,.145*r*Math.cos(a))
        .addScaledVector(v,.145*r*Math.sin(a)).addScaledVector(n,.16*r);
      fleck(dot,0xffd55a);
    }
  });
  bikeBatch(bike,fixed);
  const grain=accent.mesh({r:0.62,m:0.02,shade:0.20,ao:0.30,smooth:true,vary:1,varyAmt:0.02,varyCell:3});
  grain.castShadow=false;
  bike.add(grain);
  const crank=new THREE.Group();
  crank.position.copy(C);
  bike.add(crank);
  return {rearWheel,frontWheel,crank,pose(t,wheelA,crankA){
    rearWheel.rotation.x=wheelA;
    frontWheel.rotation.x=wheelA;
  }};
}};
