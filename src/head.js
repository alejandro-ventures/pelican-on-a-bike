// Smooth ivory head and bib. All positions above the collar use the moving head frame.
PV.head = { build: function(ctx){
  const pel=ctx.pel, head=new THREE.Group(), pi=Math.PI;
  head.position.copy(RIG.HEAD);
  pel.add(head);
  // Keep the animation pivot fixed; seat the face lower over the actual torso.
  const face=new THREE.Group();
  face.position.set(0,-.55,-.045);
  head.add(face);
  const neckRoot=new THREE.Group();
  pel.add(neckRoot);
  const clamp=u=>Math.max(0,Math.min(1,u));
  function ramp(lo,hi){
    const a=new THREE.Color(lo), b=new THREE.Color(hi), tmp=new THREE.Color();
    return u=>tmp.copy(a).lerp(b,clamp(u)).getHex();
  }
  const ivory=ramp(0xDFD3BB,0xFFF3D9), red=ramp(0xA51622,0xED4235);
  const amber=ramp(0xE77819,0xFFBE31), gold=ramp(0xFFBE31,0xFFC24A);
  const orange=ramp(0xD9582F,0xF58A5C);
  const down={r:.82,m:0}, silk={r:.72,m:.01};
  const grain=new Vox(1/64), stitches=new Vox(1/64);
  function finishGrain(parent,g){
    const mesh=g.mesh({r:0.62, m:0.02, shade:0.20, ao:0.30, smooth:true,
      vary:1, varyAmt:0.02, varyCell:3});
    mesh.castShadow=false;
    parent.add(mesh);
  }
  // Sample actual surface vertices. Reject outward rounding beyond the cell centre.
  function fleck(g,mesh,i,color){
    const {position:p,normal:n}=mesh.geometry.attributes;
    const x=p.getX(i)*64,y=p.getY(i)*64,z=p.getZ(i)*64;
    const a=Math.round(x),b=Math.round(y),c=Math.round(z);
    const d=(a-x)*n.getX(i)+(b-y)*n.getY(i)+(c-z)*n.getZ(i);
    if(d>=-.36 && d<=.11) g.set(a,b,c,color);
  }
  // Ring order: counterclockwise in XY, progressing toward +Z (or an equivalent frame).
  function loft(parent,rows,sides,point,col,opts){
    const p=[],idx=[];
    for(let i=0;i<=rows;i++){
      for(let j=0;j<sides;j++){
        p.push(...point(i/rows,j*2*pi/sides,j));
        if(i===rows) continue;
        const a=i*sides+j,b=i*sides+(j+1)%sides;
        idx.push(a,b,a+sides,b,b+sides,a+sides);
      }
    }
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    geo.setIndex(idx);
    return hullGeo(parent,geo,col,opts);
  }

  // One skin through the scarf and into the chest. Each station gives face-local
  // height, half-width, nape Z and throat Z. Independent contours let the throat
  // turn under the bill while the nape sweeps directly up into the occiput.
  const stations=[
    [-1.45,.455,-1.19,-.20],[-1.19,.455,-1.07,-.075],
    [-.94,.414,-.90,-.002],[-.70,.365,-.755,.028],
    [-.54,.338,-.67,.075],[-.42,.35,-.618,.172],
    [-.29,.397,-.58,.345],[-.15,.457,-.55,.48],
    [0,.48,-.53,.53]
  ];
  // Elliptical crown with a gentle forward rake; keep the cheek at eye level.
  for(let i=1;i<=6;i++){
    const a=i*pi/12, r=Math.cos(a), lean=.03*Math.sin(a)**2;
    stations.push([.51*Math.sin(a),.48*r,lean-.53*r,lean+.53*r]);
  }
  const rings=[],steps=5;
  for(let i=0;i<stations.length-1;i++){
    const b=stations[i], c=stations[i+1], a=stations[i-1]||b, d=stations[i+2]||c;
    for(let j=0;j<steps;j++){
      const u=j/steps;
      rings.push(b.map((v,k)=>v+u*(c[k]-v)+.5*u*(1-u)*
        ((1-u)*(2*v-a[k]-c[k])+u*(2*c[k]-v-d[k]))));
    }
  }
  rings.push(stations[stations.length-1]);
  loft(face,rings.length-1,72,(t,a)=>{
    const [y,w,back,front]=rings[Math.round(t*(rings.length-1))];
    return [w*Math.cos(a),y,(front+back-(front-back)*Math.sin(a))*.5];
  },(x,y,z,nx,ny,nz)=>ivory(.63+.13*nz+.16*ny+.65*Math.max(0,y)),down);

  // Four swept vanes, with their broad roots buried in the crown.
  for(const [dx,y0,lift,len,w] of [[0,.29,.135,.51,.152],[.185,.235,.091,.49,.132],
    [-.185,.235,.091,.49,.132],[0,.145,.025,.54,.14]]){
    const blade=loft(face,28,24,(t,a)=>{
      const k=Math.sqrt(1-t*t)*(.998-.65*t)+.002;
      return [dx*(.58+.57*t)+w*k*Math.cos(a),
        y0+lift*t+.052*Math.sin(pi*t)-.113*k*Math.sin(a),-.14-len*t];
    },(x,y,z,nx,ny)=>ivory(.78+.2*ny+.15*y),down);
    for(let i=18;i<27;i+=2) for(let j=13;j<24;j+=3)
      fleck(grain,blade,i*24+j,0xfff7e3);
  }
  // One continuous skin: arched upper mandible, recessed lip, hanging pouch,
  // opposite lip. Cosine spacing concentrates rings at the rounded bill tip.
  const billRoot=.19, billLength=2.29, pouchEnd=.73;
  function mouth(t){
    return -.102-.24*t-.094*t*t;
  }
  function profile(t){
    const k=Math.sqrt(Math.max(0,(1-(1-t)**26)*(1-t**36)));
    const w=k*(.296-.221*t), h=k*(.238-.151*t);
    const q=clamp(t/pouchEnd);
    const bag=(4*q*(1-q))**1.48*(1.15-.3*q);
    const sag=k*(.038-.014*t+.39*bag);
    return [w,h,sag,k*(.012-.008*clamp((t-.67)/.07))];
  }
  const bill=loft(face,80,80,(u,a,j)=>{
    const t=(1-Math.cos(pi*u))*.5,z=billRoot+billLength*t,y=mouth(t);
    const [w,h,sag,lip]=profile(t);
    if(j<=32){
      const b=j*pi/32;
      return [w*Math.cos(b),y+lip+h*Math.sin(b),z];
    }
    if(j>=36 && j<=76){
      const b=(j-36)*pi/40,s=Math.sin(b);
      return [-w*Math.cos(b)*(1+.31*s*s),y-lip-sag*s,z];
    }
    const side=j<36?-1:1, f=(j<36?j-32:j-76)/4;
    return [side*(w-lip*.47*Math.sin(pi*f)),y+side*lip*(2*f-1),z];
  },(x,y,z,nx,ny)=>{
    const t=clamp((z-billRoot)/billLength),dy=y-mouth(t);
    if(dy<0 && t<pouchEnd) return orange(1+2.15*dy+.1*ny);
    const light=dy/(.238-.151*t)+.16*ny;
    return light>.48?gold((light-.48)*1.9):amber(.13+1.81*light);
  },{r:.53,m:.015});
  const colors=bill.geometry.attributes.color, ink=new THREE.Color(0x7A2E1C);
  for(let i=0;i<=80;i++){
    if((1-Math.cos(pi*i/80))*.5>=pouchEnd) break;
    for(const j of [33,34,35,77,78,79]) colors.setXYZ(i*80+j,ink.r,ink.g,ink.b);
  }
  for(const side of [-1,1]){
    // Flatten the eye along the cheek normal so its edge disappears into the down.
    const eye=new THREE.SphereGeometry(1,28,18);
    eye.scale(.061,.07,.026);
    eye.rotateX(-.22);
    eye.rotateY(side*.985);
    eye.translate(side*.374,.091,.303);
    hullGeo(face,eye,0x14161C,{r:.16,m:.04,cs:false});
    hullEll(face,side*.387,.119,.32,.012,.012,.012,0xffffff,
      {r:.23,m:0,e:0xffffff,ei:.8,cs:false,rs:false,ws:16,hs:10});
  }
  finishGrain(face,grain);

  // The torso in body.js peaks at .517+.914; sit the wrap just above it.
  const cloth=(x,y,z,nx,ny,nz)=>red(.49+.44*ny+.12*nz);
  const path=[];
  for(let i=0;i<=32;i++){
    const a=i*2*pi/32+.26;
    path.push([.402*Math.sin(a),1.475-.067*Math.cos(a)+.026*Math.sin(a),
      .49+.421*Math.cos(a)]);
  }
  const wrap=hullTube(neckRoot,path,t=>.109+.01*Math.sin(4*pi*t),cloth,
    {...silk,segs:96,radSeg:24});
  for(let i=3;i<95;i+=4){
    const p=wrap.geometry.attributes.position;
    for(let j=0;j<24;j++){
      const k=i*25+j;
      if(Math.hypot(p.getX(k),p.getZ(k)-.49)>.508)
        fleck(stitches,wrap,k,0xe3483e);
    }
  }
  finishGrain(neckRoot,stitches);
  hullEll(neckRoot,.116,1.394,.947,.143,.145,.137,cloth,{...silk,ws:36,hs:24});
  hullTube(neckRoot,[[.016,1.462,.985],[.072,1.413,1.043],[.138,1.35,1.042],
    [.19,1.309,.986]],t=>.05+.012*Math.sin(pi*t),cloth,{...silk,segs:18,radSeg:16});
  function tail(side,len,w){
    const group=new THREE.Group();
    group.position.set(.116+side*.035,1.344,.973);
    neckRoot.add(group);
    loft(group,32,32,(t,a)=>{
      const k=(.67+.45*Math.sin(pi*t*.81))*Math.sqrt(1-t**14)+.001;
      const u=Math.cos(a), v=Math.sin(a);
      return [side*(.17*t+.036*Math.sin(pi*t))+w*k*u,
        -t*len+.043*k*u*side*t,
        .14*t+.04*Math.sin(2*pi*t)+k*(.041*v+.043*u*u+.038*side*u*t)];
    },(x,y,z,nx,ny,nz)=>red(.71+.6*y+.23*ny+.17*nz),silk);
    return group;
  }
  const e1=tail(1,.355,.103), e2=tail(-1,.459,.091);

  // Hull transforms are baked; combine matching opaque meshes within each rigid frame.
  function batch(parent){
    const batches=new Map();
    for(const m of parent.children){
      if(!m.isMesh || !m.geometry.index) continue;
      const key=m.material.uuid+':'+m.castShadow+':'+m.receiveShadow;
      if(!batches.has(key)) batches.set(key,[]);
      batches.get(key).push(m);
    }
    for(const list of batches.values()){
      if(list.length<2) continue;
      const merged=new THREE.BufferGeometry(), indices=[];
      const size=list.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
      for(const name of ['position','normal','color']){
        const data=new Float32Array(3*size);
        let off=0;
        for(const m of list){
          const a=m.geometry.attributes[name].array;
          data.set(a,off);
          off+=a.length;
        }
        merged.setAttribute(name,new THREE.BufferAttribute(data,3));
      }
      let base=0;
      for(const m of list){
        for(const index of m.geometry.index.array) indices.push(index+base);
        base+=m.geometry.attributes.position.count;
        m.geometry.dispose();
        if(m!==list[0]) parent.remove(m);
      }
      merged.setIndex(indices);
      list[0].geometry=merged;
    }
  }
  batch(face);
  batch(neckRoot);
  return {head,pose:function(t){
    head.rotation.x = 0.055*Math.sin(47*W0*t+1.1);
    head.rotation.y = 0.03*Math.sin(16*W0*t);
    e1.rotation.x = 0.35*Math.sin(41*W0*t); e1.rotation.z = 0.12*Math.sin(28*W0*t);
    e2.rotation.x = 0.5*Math.sin(41*W0*t+0.9); e2.rotation.z = -0.10*Math.sin(28*W0*t+0.5);
  }};
} };
