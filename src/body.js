// Pelican in pel-local space. All plumage is rigid relative to the saddle.
PV.body = { build: function(ctx){
  const pel=ctx.pel, parts=new THREE.Group();
  const opt={r:.79,m:.01}, ivory=0xfff3d9, shade=0xdfd3bb;
  const a=new THREE.Color(), b=new THREE.Color();
  function mix(c,d,t){
    return a.setHex(c).lerp(b.setHex(d),Math.max(0,Math.min(1,t))).getHex();
  }
  function ease(t){
    t=Math.min(1,Math.max(0,t));
    return t*t*(3-2*t);
  }
  function down(x,y,z,nx,ny,nz){
    const base=mix(shade,ivory,ease(.42+.39*y+.24*ny));
    return mix(base,0xffebcc,.44*ease(nz)*ease((1.3-y)*1.6));
  }
  // Deform in sphere coordinates before computing the final normals and tint.
  function sculpt(ws,hs,shape,tint){
    const geo=new THREE.SphereGeometry(1,ws,hs), p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const v=shape(p.getX(i),p.getY(i),p.getZ(i));
      p.setXYZ(i,v[0],v[1],v[2]);
    }
    return hullGeo(parts,geo,tint,opt);
  }
  // One unbroken curve from the flattened seat through the keel to the collar.
  sculpt(96,64,(x,y,z)=>{
    const high=ease((y-.32)/.68);
    const breadth=.822*(1-.115*y+.065*z);
    const height=.517+.914*y+.083*ease((-y-.66)/.34);
    const forward=-.092+.192*y+.305*high;
    const depth=1.124*(1-.135*y-.062*z-.128*high);
    return [x*breadth,height,forward+z*depth];
  },down);

  // Broad upper wing and narrow lower edge; the leading edge flows into the arm.
  function wing(x,y,z,nx,ny,nz){
    const cream=mix(shade,ivory,ease(.42+.34*y+.41*ny));
    return mix(cream,0xc9c3b8,ease(-ny-.12));
  }
  // The wing lobe is swung slightly inward at the top and rearward around the
  // shoulder pivot so it hugs the flank instead of standing off the back.
  const mTh=.06, mPh=.06, mPx=.72, mPy=.78, mPz=-.10;
  const mCt=Math.cos(mTh), mSt=Math.sin(mTh), mCp=Math.cos(mPh), mSp=Math.sin(mPh);
  function mantle(s){
    sculpt(60,40,(x,y,z)=>{
      let X=.732+.065*z-.145*z*z+.313*x*(1+.15*z), Y=.691+.472*y*(1+.09*z)+.213*z, Z=-.048+.795*z-.065*y;
      const dx=X-mPx, dz=Z-mPz;
      X=mPx+dx*mCt+dz*mSt; Z=mPz-dx*mSt+dz*mCt;
      const ex=X-mPx, ey=Y-mPy;
      X=mPx+ex*mCp-ey*mSp; Y=mPy+ex*mSp+ey*mCp;
      return [s*X,Y,Z];
    },wing);
  }
  // The blade axis is -Z. A shallow bow follows the taper of the rib cage.
  // Each row stores root Y/Z, tip X/Y/Z, width, thickness and outer lift.
  const flights=[
    [.98,.05,.444,.386,-1.358,.151,.079,.114],
    [.91,.11,.492,.286,-1.348,.154,.081,.125],
    [.84,.17,.547,.197,-1.302,.159,.083,.139],
    [.77,.23,.599,.129,-1.222,.162,.085,.151],
    [.70,.29,.647,.084,-1.119,.161,.088,.159],
    [.63,.35,.697,.068, -.994,.157,.089,.167],
    [.56,.41,.745,.079, -.846,.149,.086,.169]
  ];
  const coverts=[
    [.989,.21,.655,.455,-1.119,.187,.096,.161],
    [.935,.33,.730,.318,-1.019,.202,.101,.178],
    [.861,.43,.803,.217, -.866,.208,.105,.189],
    [.795,.49,.858,.165, -.684,.201,.103,.199],
    [.726,.55,.897,.157, -.469,.185,.094,.195],
    [.676,.59,.915,.197, -.241,.165,.085,.174]
  ];
  function blade(s,row,i,primary){
    const [y0,z0,xe,ye,ze,w,h,lift]=row;
    const slope=(y0-ye)/(z0-ze), root=primary ? .707 : .761;
    function skin(x,y,z){
      const t=.5+.5*y, bow=4*t*(1-t);
      const width=z*w*(1-.35*y)/Math.hypot(1,slope);
      const outer=root+(xe-root)*t+lift*bow;
      return [s*outer+x*h*(1-.22*y),
        y0+(ye-y0)*t+.065*bow+width,
        z0+(ze-z0)*t-.68*slope*width];
    }
    const tipColor=i%2 ? 0xe9e2d6 : 0xeee7da;
    sculpt(24,26,skin,(x,y,z,nx,ny,nz)=>{
      const t=(z0-z)/(z0-ze);
      const light=mix(0xc9c3b8,tipColor,ease(.72+.36*ny+.14*Math.abs(nx)));
      const top=mix(0xfff5df,light,ease((t-.43)*1.7));
      if(!primary) return top;
      const ink=mix(0x20232c,0x2e3440,.41+.38*ny+.07*i);
      return mix(top,ink,ease((t-.636-.009*i)*16));
    });
  }
  // Seven narrow overlapping rectrices: root X, rearward reach, lateral sweep,
  // droop in radians, vane half-width, base stagger, underside shadow strength.
  // The central feather sits furthest back and on top; outer feathers step
  // down, tuck forward and shorten, so from behind the tail closes into a fan.
  const fan=[
    [-.220,.35,-.30,.23,.074,.046,.58],
    [-.148,.43,-.195,.34,.084,.029,.34],
    [-.073,.53,-.092,.42,.092,.013,.16],
    [ .004,.64, .016,.445,.098,0,0],
    [ .077,.52, .102,.42,.092,.013,.16],
    [ .148,.43, .205,.34,.084,.029,.34],
    [ .219,.35, .305,.23,.074,.046,.58]
  ];
  for(const [root,length,sweep,angle,width,stagger,under] of fan){
    const drop=length*Math.tan(angle), base=.292-stagger, z0=-1.18+stagger*.72;
    sculpt(24,24,(x,y,z)=>{
      const t=.5+.5*y;
      const wp=width*(.68+.46*ease(t/.32))*(1-.38*ease((t-.52)/.48));
      const tk=.062*(1-.46*ease((t-.38)/.62));
      return [root+sweep*t+x*wp,
        base-drop*t*(.58+.42*t)+z*tk,
        z0-length*t];
    },(x,y,z,nx,ny,nz)=>{
      const t=(-z-1.18)/length;
      const top=mix(mix(0xfff4dc,shade,ease(.40*t-.30*ny)),0xc9c3b8,ease((t-.55)/.41));
      return mix(top,0xb6b0a5,under*ease(-ny-.04)*(.35+.65*t));
    });
  }
  // A deep shoulder narrows into a flattened leading edge. Drape each
  // overlapping covert over the same curve, from the ridge down the outside.
  function reach(s,grip){
    function section(z){
      const bend=ease((z-.115)/1.24), tuck=ease((z-.85)/(grip.z-.85));
      const cx=.733+.109*ease(z/.85)+(Math.abs(grip.x)-.842)*tuck;
      const cy=.754-.327*bend+(grip.y-.427)*tuck;
      const r=.078+.052*(1-ease((z-1.46)/.41))+.202*(1-ease((z-.32)/1.14));
      return [cx,cy,r];
    }
    sculpt(32,48,(u,v,w)=>{
      const z=.04+(grip.z-.04)*(.5+.5*v);
      const [cx,cy,r]=section(z);
      // Divide out the sphere's latitude except at the two buried ends.
      const k=r/Math.sqrt(1-v*v+.55*ease((.41-z)/.37)+.09*ease((z-1.90)/.07));
      return [s*cx+u*k,cy-w*k*(1.13-.16*ease(z/1.68)),z];
    },wing);
    // Lay the lower coverts back across the elbow, with staggered free ends.
    // Each tuple gives the ridge and tip (Z,Y), then vane width and depth.
    for(const [zr,yr,zt,yt,width,depth] of [
      [.57,.953,.022,.245,.185,.105],
      [.83,.852,.285,.202,.183,.102],
      [1.09,.724,.554,.163,.176,.098],
      [1.32,.613,.822,.145,.168,.093],
      [1.49,.503,1.093,.158,.147,.086],
      [1.59,.393,1.324,.205,.117,.069]
    ]){
      const span=Math.hypot(zr-zt,yr-yt);
      sculpt(24,24,(u,v,w)=>{
        const t=.5+.5*v, bow=4*t*(1-t), edge=-w*width*(1-.31*v)/span;
        const z=zr+(zt-zr)*t+(yr-yt)*edge;
        const [cx,,r]=section(z);
        const ridge=.56+.41*bow+.10*t;
        return [s*(cx+r*ridge)+u*depth,yr+(yt-yr)*t+(zt-zr)*edge+.033*bow,z];
      },wing);
    }
  }
  // Scapular coverts: three broad overlapping feathers per side rooted on the
  // upper back beside the spine that sweep out across the shoulder into the
  // wing's leading edge, bridging torso and wing with one continuous plumage.
  function scap(s,ax,ay,az,bx,by,bz,w,h){
    const ux=bx-ax, uy=by-ay, uz=bz-az, L=Math.hypot(ux,uy,uz);
    const u=[ux/L,uy/L,uz/L];
    let n=[.20,.05,-.98];
    const d=n[0]*u[0]+n[1]*u[1]+n[2]*u[2];
    n=[n[0]-d*u[0],n[1]-d*u[1],n[2]-d*u[2]];
    const nl=Math.hypot(n[0],n[1],n[2]); n=[n[0]/nl,n[1]/nl,n[2]/nl];
    const v=[u[1]*n[2]-u[2]*n[1],u[2]*n[0]-u[0]*n[2],u[0]*n[1]-u[1]*n[0]];
    sculpt(30,22,(x,y,z)=>{
      const t=.5+.5*y, bow=4*t*(1-t);
      const wp=w*(.62+.46*ease(t/.34))*(1-.62*ease((t-.50)/.50));
      const hp=h*(.72+.38*ease(t/.30))*(1-.46*ease((t-.44)/.56));
      const k=z*hp+.025*bow;
      return [s*(ax+u[0]*L*t+v[0]*x*wp+n[0]*k), ay+u[1]*L*t+v[1]*x*wp+n[1]*k, az+u[2]*L*t+v[2]*x*wp+n[2]*k];
    },(x,y,z,nx,ny,nz)=>{
      const t=.5+.5*y;
      return mix(down(x,y,z,nx,ny,nz),0xe9dfc9,.14*ease((t-.58)/.42));
    });
  }
  const scapRows=[
    [.18,1.075,-.36,.92,1.00,-.33,.185,.110],
    [.21,.915,-.58,.89,.795,-.46,.185,.124],
    [.25,.78,-.78,.84,.65,-.56,.175,.112]
  ];
  for(const grip of RIG.PEL_GRIPS){
    const {x,y,z}=grip, s=Math.sign(x);
    mantle(s);
    for(const r of scapRows) scap(s,r[0],r[1],r[2],r[3],r[4],r[5],r[6],r[7]);
    flights.forEach((row,i)=>blade(s,row,i,true));
    coverts.forEach((row,i)=>blade(s,row,i,false));
    reach(s,grip);
    // Low palm on the anchor. Start each blade on the wrist, then curl
    // around the slightly swept leather grip, leaving its end cap exposed.
    hullEll(parts,x,y,z,.129,.093,.112,wing,{...opt,ws:36,hs:24});
    for(let j=-1;j<=1;j++){
      sculpt(20,32,(u,v,w)=>{
        const t=.5+.5*v, wrist=1-ease(t/.43);
        const angle=-1.18+(3.85-.29*Math.abs(j))*t;
        const dx=s*(j*.079*(1-.48*wrist)+.015*wrist)+u*.069*(1-.23*v);
        const r=.105+.008*(1-Math.abs(j))-.036*w;
        return [x+dx,y+.029*wrist+r*Math.cos(angle),
          z-.28*s*dx-.16*wrist+r*Math.sin(angle)];
      },wing);
    }
  }
  // Batch in pel space. Weld duplicate poles and UV seams within each
  // individual primitive so they receive the same smooth normal at grazing angles.
  const pos=[], colors=[], indices=[];
  for(const mesh of parts.children){
    const geo=mesh.geometry, p=geo.attributes.position, c=geo.attributes.color;
    const weld=new Map(), map=[];
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      const key=Math.round(x*1e6)+','+Math.round(y*1e6)+','+Math.round(z*1e6);
      if(!weld.has(key)){
        weld.set(key,pos.length/3);
        pos.push(x,y,z);
        colors.push(c.getX(i),c.getY(i),c.getZ(i));
      }
      map.push(weld.get(key));
    }
    for(const idx of geo.index.array) indices.push(map[idx]);
    geo.dispose();
  }
  const merged=new THREE.BufferGeometry();
  merged.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  merged.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  merged.setIndex(indices);
  merged.computeVertexNormals();
  const plumage=new THREE.Mesh(merged,hullMat(opt));
  plumage.castShadow=plumage.receiveShadow=true;
  pel.add(plumage);
  return {pose:function(t){}};
} };
