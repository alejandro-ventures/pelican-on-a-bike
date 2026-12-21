// ===== village.js — plaster cottages and roadside lanterns =====
const vill = { sprites:[], winMat:null, lampMat:null, beaconMat:null, beamMat:null, beamOut:null, beam:null, sails:null, lhLamp:null };
function villShade(hex,k){ return new THREE.Color(hex).multiplyScalar(k).getHex(); }
function villPane(p,w,h,d,x,y,z){ const m=new THREE.Mesh(boxGeo, vill.winMat); m.scale.set(w,h,d); m.position.set(x,y,z); m.castShadow=false; m.receiveShadow=false; p.add(m); return m; }
function villLampBox(p,w,h,d,x,y,z){ const m=new THREE.Mesh(boxGeo, vill.lampMat); m.scale.set(w,h,d); m.position.set(x,y,z); m.castShadow=false; m.receiveShadow=false; p.add(m); return m; }
function villGlow(p,x,y,z,size,color,base){ const s=glow(p,x,y,z,size,color,base); vill.sprites.push({s:s,b:base}); return s; }
function villRamp(lo,hi,y0,y1){
  const a=new THREE.Color(lo), b=new THREE.Color(hi), c=new THREE.Color();
  return (x,y)=>c.copy(a).lerp(b,Math.max(0,Math.min(1,(y-y0)/(y1-y0)))).getHex();
}
// Only for hulls whose transforms have already been baked by voxlib.
function villJoin(parent,parts,opts){
  const geo=new THREE.BufferGeometry(), idx=[];
  let count=0;
  for(const m of parts.children){
    const g=m.geometry, n=g.attributes.position.count;
    if(g.index) for(const i of g.index.array) idx.push(count+i);
    else for(let i=0;i<n;i++) idx.push(count+i);
    count+=n;
  }
  for(const key of ['position','normal','color']){
    const buf=new Float32Array(count*3);
    let off=0;
    for(const m of parts.children){
      const arr=m.geometry.attributes[key].array;
      buf.set(arr,off); off+=arr.length;
    }
    geo.setAttribute(key,new THREE.BufferAttribute(buf,3));
  }
  geo.setIndex(idx);
  const mesh=new THREE.Mesh(geo,hullMat(opts));
  mesh.castShadow=opts.cs!==false; mesh.receiveShadow=true; parent.add(mesh);
}
function villBox(p,w,h,d,c,x,y,z){
  hullGeo(p,new THREE.BoxGeometry(w,h,d),c,{pos:[x,y,z]});
}
// Rounded lip cross-section sampled on each slope. The staggered ends leave
// hairline gaps through which the solid roof underneath remains visible.
function villTiles(p,side,a,len,tint,id){
  const xyz=[],rgb=[],indices=[], c=new THREE.Color();
  const rows=24, pitch=len/rows, dx=4.94/17;
  for(let j=0;j<rows;j++){
    const phase=(j%2)*.5;
    for(let i=0;i<17+phase;i++){
      const x0=Math.max(-2.47,(i-phase)*dx-2.47)+.004;
      const x1=Math.min(2.47,(i+1-phase)*dx-2.47)-.004;
      const base=xyz.length/3, tone=.92+.16*vhash3(i,j,id*2+side);
      for(const [t,h] of [[0,.001],[.70,.011],[.91,.014],[1,-.002]]){
        const s=(j+t)*pitch, y=4.45-s*Math.sin(a)+h*Math.cos(a);
        const z=side*(s*Math.cos(a)+h*Math.sin(a));
        c.setHex(tint(0,y)).multiplyScalar(tone);
        xyz.push(x0,y,z,x1,y,z); rgb.push(c.r,c.g,c.b,c.r,c.g,c.b);
      }
      for(let k=base;k<base+6;k+=2){
        if(side>0) indices.push(k,k+2,k+1,k+1,k+2,k+3);
        else indices.push(k,k+1,k+2,k+1,k+3,k+2);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setIndex(indices); geo.computeVertexNormals();
  p.add(new THREE.Mesh(geo,hullMat({r:.85})));
}
function villRoof(shell,detail,id,roofHex,plaster){
  const a=Math.atan2(1.78,2.38), len=Math.hypot(1.78,2.38);
  const red=villRamp(0x9A3A22,0xE06A3A,2.62,4.45);
  const rh=new THREE.Color(roofHex).lerp(new THREE.Color(0xD4582F),.55);
  const tint=(x,y)=>new THREE.Color(red(x,y)).lerp(rh,.22).getHex();
  const gable=new THREE.Shape();
  gable.moveTo(-1.85,2.96); gable.lineTo(0,4.36); gable.lineTo(1.85,2.96); gable.closePath();
  hullGeo(shell,new THREE.ExtrudeGeometry(gable,{depth:4.1,bevelEnabled:false}),plaster,
    {rot:[0,Math.PI/2,0],pos:[-2.05,0,0]});
  for(const side of [-1,1]){
    const slab=new THREE.BoxGeometry(4.94,.08,len,3,3,3), v=slab.attributes.position;
    // Move inner rings close to each edge, then round the outside corners.
    for(let i=0;i<v.count;i++){
      const q=[v.getX(i),v.getY(i),v.getZ(i)], ext=[2.47,.04,len/2];
      const edge=q.map((n,k)=>Math.abs(n)>.8*ext[k]?1:0);
      const radius=.027/Math.sqrt(Math.max(1,edge[0]+edge[1]+edge[2]));
      const b=q.map((n,k)=>Math.sign(n)*(ext[k]-.027+edge[k]*radius));
      v.setXYZ(i,...b);
    }
    hullGeo(shell,slab,tint,{rot:[side*a,0,0],pos:[0,3.56-.04*Math.cos(a),side*(1.19-.04*Math.sin(a))]});
    villTiles(detail,side,a,len,id%2?tint:red,id);
    villBox(shell,4.85,.105,.105,0x8A3520,0,2.61,side*2.30);
  }
  hullCap(shell,-2.46,4.45,0,2.46,4.45,0,.105,.105,tint,{segs:12,capS:2,mid:1});
  villBox(shell,.49,1.47,.5,villRamp(0xa07054,0xe6c19a,4,5.2),1.25,4.48,-.45);
  villBox(shell,.62,.13,.63,0x865138,1.25,5.23,-.45);
  hullLathe(shell,1.25,5.28,-.45,[[.165,0],[.14,.15],[.175,.16],[.175,.22],[.112,.22],[.112,.01]],0xa3472c,{segs:12});
}
function villFlowers(p,wx,id){
  const palette=[0xF0629A,0xFFD24A,0xB08CEC,0xF0683C,0xFFF6E0];
  for(let i=0;i<4;i++){
    const x=wx+(i-1.5)*.212, y=1.24+.06*vhash3(i,id,7);
    hullEll(p,x,1.17,2.075,.142,.083,.1,i%2?0x577e34:0x426131,{ws:6,hs:4});
    for(let j=0;j<5;j++){
      const a=j*Math.PI*.4+i;
      hullGeo(p,new THREE.SphereGeometry(1,6,4),palette[(i+id)%5],
        {scale:[.059,.034,.027],rot:[0,0,a],pos:[x+.055*Math.cos(a),y+.055*Math.sin(a),2.14]});
    }
    hullEll(p,x,y,2.167,.039,.039,.026,0xf5a91e,{ws:6,hs:4});
  }
}
function villWindow(g,trim,s,front,sc,shutter){
  const w=front?.8:.74, h=front?.86:.8, depth=front?1.88:2.05+.02/sc;
  function frame(u,v,d,bx,by,bz,col){
    if(front) villBox(trim,bx,by,bz,col,s*1.22+u,1.78+v,depth+d);
    else villBox(trim,bz,by,bx,col,s*(depth+d),1.78+v,.72+u);
  }
  if(front){
    villPane(g,w,h,.07,s*1.22,1.78,depth);
    villGlow(g,s*1.22,1.78,2.16,2*sc,0xffc46b,.5);
  }else{
    villPane(g,.07,h,w,s*depth,1.78,.72);
    villGlow(g,s*2.32,1.78,.72,2*sc,0xffc46b,.5);
  }
  for(const d of [-1,1]){
    frame(0,d*(h/2+.037),.028,w+.22,.09,.18,0x523728);
    frame(d*(w/2+.024),0,.024,.066,h,.144,0x442f24);
    const u=d*(w/2+.203);
    frame(u,0,.014,.253,h+.03,.093,shutter);
    for(const k of [-1,1]) frame(u,k*.273,.067,.25,.048,.025,villShade(shutter,.73));
  }
  frame(0,0,.056,.046,h,.05,0xffedc6);
  frame(0,.032,.058,w,.043,.052,0xffedc6);
}
// Quiet elongated ashlar cladding for one exposed face (axis 'z' = front/back, 'x' = side).
// Rows share y so horizontal joints meet at corners; lengths stagger by row and hash.
function villAshlar(p,axis,s,ext,off,y0,nr,ch,id){
  const g=ext/2, gap=.013;
  for(let r0=0;r0<nr;r0++){
    const yc=y0-(r0+.5)*ch, hh=ch-.012, first=.30+.24*(r0%2)+.10*vhash3(id,r0,s+3);
    let u=-g, k=0;
    while(u<g-.02){
      const rest=g-u;
      let len=k===0?first:.56+.24*vhash3(id*3+k,r0*5+1,s+11);
      if(rest-len<.24) len=rest;
      const hs=vhash3(id+k*7,r0*3+2,s+17);
      const c=villShade(hs>.52?0x9A8A72:0x8E7F68,.96+.07*vhash3(id+k,r0,s+23));
      const mid=u+len/2, w=Math.max(.05,len-gap);
      if(axis==='z') villBox(p,w,hh,.085,c,mid,yc,s*off);
      else villBox(p,.085,hh,w,c,s*off,yc,mid);
      u+=len; k++;
    }
  }
}
function villHouse(scene,th,r,sc,wallHex,roofHex,idx){
  const x=Math.cos(th)*r, z=Math.sin(th)*r, gy=groundY(x,z)??2.2;
  const group=new THREE.Group(); group.position.set(x,gy,z); group.rotation.y=Math.PI/2-th; scene.add(group);
  const g=new THREE.Group(); g.position.y=.36; g.scale.setScalar(sc); group.add(g);
  const shell=new THREE.Group(), trim=new THREE.Group(), grain=new Vox(.05);
  const plaster=villRamp(0xfff0d0,0xf2d9ae,0,3.1), shutter=idx%2?0x1B7F7E:0x7A4A2C;
  // Local zero is the sill; keep burial depths in world metres across house scales.
  const grade=-g.position.y/sc, bottom=grade-4.2/sc, scw=1/sc, ch=.26*scw;
  // Continuous warm-stone plinth: dark recessed joint core, quiet staggered ashlar courses,
  // narrow shadow reveal and a thin lighter cap slab overhanging all four sides.
  villBox(shell,4.19,-.155*scw-bottom,3.79,villRamp(0x6B5F50,0x877968,bottom,-.155*scw),0,(bottom-.155*scw)/2,0);
  villBox(shell,4.13,.065*scw,3.73,0x4C4237,0,-.1225*scw,0);
  villBox(shell,4.43,.09*scw,4.03,villRamp(0xA5957D,0xB8A88E,-.09*scw,0),0,-.045*scw,0);
  for(const s of [-1,1]){
    villAshlar(shell,'z',s,4.19,1.8925,grade-.155*scw,8,ch,idx);
    villAshlar(shell,'x',s,3.79,2.0925,grade-.155*scw,8,ch,idx+31);
  }
  function turf(u,v){
    const point=new THREE.Vector3(u,0,v).multiplyScalar(sc).applyQuaternion(group.quaternion);
    return grade+((groundY(x+point.x,z+point.z)??gy)-gy)/sc;
  }
  villBox(shell,4.1,2.96,3.7,plaster,0,1.48,0);
  villRoof(shell,trim,idx,roofHex,plaster);
  for(const s of [-1,1]){
    for(const k of [-1,1]) villBox(shell,.128,2.94,.128,0x76523a,s*2.015,1.47,k*1.815);
    villWindow(g,trim,s,true,sc,shutter);
    villWindow(g,trim,s,false,sc,shutter);
    villBox(trim,1,.205,.297,0x884929,s*1.22,1.032,2.005);
    villBox(trim,1.055,.052,.346,0xb36839,s*1.22,1.114,2.005);
    villFlowers(trim,s*1.22,idx);
    for(let i=0;i<6;i++){
      const u=s*(.85+.15*i), v=.35+.05*Math.floor(vhash3(i,idx,s)*9);
      grain.box(u,u,v,v,1.85,1.85,villShade(wallHex,1.07));
    }
    villBox(shell,.084,1.86,.17,0x452d21,s*.432,.93,1.91);
  }
  villBox(shell,.81,1.82,.118,0x73462d,0,.91,1.893);
  villBox(shell,1.06,.112,.214,0x452d21,0,1.868,1.927);
  // Overlapping treads with light nosings above recessed, darker risers.
  function step(w,d,low,high,color){
    const b=.022, x=w/2-b, z=d/2-b, slab=new THREE.Shape();
    slab.moveTo(-x,-z); slab.lineTo(x,-z); slab.lineTo(x,z); slab.lineTo(-x,z); slab.closePath();
    hullGeo(shell,new THREE.ExtrudeGeometry(slab,{depth:high-low-2*b,bevelThickness:b,bevelSize:b,bevelSegments:1}),
      color,{rot:[-Math.PI/2,0,0],pos:[0,low+b,1.89+d/2]});
  }
  const rise=.15/sc, run=.30/sc, lip=.055/sc, rot=group.rotation.y, sw=1.10*sc, rr=.15/sc, tt=.28/sc;
  let ns=3, tf=gy;
  for(let k=0;k<3;k++){
    const zo=1.89*sc+ns*.28;
    tf=groundY(x+Math.sin(rot)*zo,z+Math.cos(rot)*zo)??gy;
    ns=Math.max(2,Math.min(12,Math.ceil((gy-tf)/.15)));
  }
  const drop=gy-tf, tfy=grade+(tf-gy)/sc;
  const stoneLo=0x94836C, stoneHi=0xB09E82, und=-3*rise;
  for(let i=0;i<3;i++){
    const top=-i*rise-(i===2?.025:0), depth=.08+(i+1)*run;
    step(1.14,depth,top-lip,top,[0xB2A288,0xA3937A,0x8F7F68][i]);
    villBox(shell,1.10,rise-lip,depth-.04,0x9E8E74,0,top-(rise+lip)/2,1.89+(depth-.04)/2);
  }
  const z0=1.89+3*run, cw=.16*sc;
  if(drop>.45 && ns<6){
    // One coherent short flight starting where the three common steps end; stone cheeks step down with it.
    for(let i=0;i<ns;i++){
      const top=-(i+3)*rr, za=z0+i*tt, zq=za+tt;
      const low=Math.min(turf(-sw/2,za),turf(sw/2,za),turf(-sw/2,zq),turf(sw/2,zq))-.35/sc, bot=Math.min(top-.14/sc,low);
      villBox(shell,sw,top-bot,tt+.015,villRamp(stoneLo,stoneHi,bot,top),0,(top+bot)/2,za+tt/2);
      villBox(shell,sw*.96,.03,.04,0xB6A68C,0,top-.015,zq-.01);
      for(const s of [-1,1]) villBox(shell,cw,top+.10-bot,tt+.02,0x8E7F68,s*(sw/2+cw/2),bot+(top+.10-bot)/2,za+tt/2);
    }
    const zq=z0+ns*tt, st=-(ns+3)*rr;
    const ltop=Math.min(st,Math.max(turf(-sw/2,zq),turf(sw/2,zq),turf(0,zq+tt+.12))+.05), lbot=Math.min(turf(-sw/2,zq+tt+.12),turf(sw/2,zq+tt+.12))-.45/sc;
    villBox(shell,sw+.02,ltop-lbot,tt+.12,villRamp(stoneLo,stoneHi,lbot,ltop),0,(ltop+lbot)/2,zq+(tt+.12)/2);
    for(const s of [-1,1]) villBox(shell,cw,ltop+.10-lbot,tt+.14,0x8E7F68,s*(sw/2+cw/2),lbot+(ltop+.10-lbot)/2,zq+(tt+.12)/2);
  } else if(drop>.45){
    // Steep bank: modest stoop (cap + reveal + ashlar), then an L-shaped stair hugging the house plinth.
    const tw=1.6, td=.48, zl=z0, zf=zl+td, capH=.075*scw, y0=und-.11*scw;
    let low=und-.2*scw;
    for(const u of [-tw/2,tw/2]) for(const v of [zl,zf]) low=Math.min(low,turf(u,v)-.25*scw);
    villBox(shell,tw-.085,y0-low,td-.085,villRamp(0x6B5F50,0x877968,low,y0),0,(y0+low)/2,zl+td/2);
    villBox(shell,tw-.06,.065*scw,td-.06,0x4C4237,0,und-.0775*scw,zl+td/2);
    villBox(shell,tw+.14,capH,td+.14,villRamp(0xA5957D,0xB8A88E,-.045*scw,.03*scw),0,und-.0075*scw,zl+td/2);
    const nr=Math.max(0,Math.min(12,Math.floor((y0-low-.05)/ch)));
    villAshlar(shell,'z',1,tw,zf-.0425,y0,nr,ch,idx+53);
    for(const s of [-1,1]) villAshlar(shell,'x',s,td,tw/2-.0425,y0,nr,ch,idx+71+s);
    // Flight 1 hugs the front wall; flight 2 turns at the corner only if flight 1 actually reached it.
    const rt=.27*scw, ww=1.0*sc, xt=2.13*sc+.30, xc=2.135+ww/2+.02, zc=zl+td*.5-.24*sc;
    const n1=Math.max(1,Math.round((xt-tw/2)/rt)), w1=(xt-tw/2)/n1;
    function lplan(sd){
      const out=[]; let top=und, mx=0, short=false;
      const mnOf=(x0,x1,z0,z1)=>{ let m=1e9; for(const u of [x0,x1]) for(const v of [z0,z1]) m=Math.min(m,turf(sd*u,v)); return m; };
      for(let i=0; i<n1 && out.length<28; i++){
        const a=tw/2+i*w1, b=a+w1, nt=top-rr, mn=mnOf(a,b,zc-ww/2,zc+ww/2);
        if(nt<=mn+.10*scw || mn<nt-.85){ short=true; break; }
        top=nt; mx+=top-Math.min(top-.12*scw,mn-.18*scw); out.push([a,b,zc-ww/2,zc+ww/2,top,mn,1]);
      }
      if(!short && out.length===n1) for(let a=zc+ww/2; a<zc+ww/2+28*rt && out.length<28; a+=rt){
        const b=a+rt, nt=top-rr, mn=mnOf(xc-ww/2,xc+ww/2,a,b);
        if(nt<=mn+.10*scw || mn<nt-.85) break;
        top=nt; mx+=top-Math.min(top-.12*scw,mn-.18*scw); out.push([xc-ww/2,xc+ww/2,a,b,top,mn,2]);
      }
      return {out:out,mx:mx};
    }
    const pL=lplan(-1), pR=lplan(1), p=(!pR.out.length&&pL.out.length)?pL:(!pL.out.length&&pR.out.length)?pR:(pR.mx<pL.mx||(pR.mx===pL.mx&&pR.out.length<=pL.out.length))?pR:pL, sd=p===pR?1:-1;
    for(const [x0,x1,za,zb,top,mn,k] of p.out){
      const bot=Math.min(top-.12*scw,mn-.18*scw), cxm=sd*(x0+x1)/2, czm=(za+zb)/2;
      if(k===1){
        villBox(shell,x1-x0+.015,top-bot,zb-za,villRamp(stoneLo,stoneHi,bot,top),cxm,(top+bot)/2,czm);
        villBox(shell,.04,.03,zb-za,0xB6A68C,sd*(x1-.012),top-.015,czm);
        const cz=zb+.075, cb=Math.max(top+.08-.85*scw,Math.min(turf(sd*x0,cz),turf(sd*x1,cz))-.18*scw);
        villBox(shell,x1-x0+.015,top+.08-cb,.14,0x8E7F68,cxm,(top+.08+cb)/2,cz);
      } else {
        villBox(shell,x1-x0,top-bot,zb-za+.015,villRamp(stoneLo,stoneHi,bot,top),cxm,(top+bot)/2,czm);
        villBox(shell,x1-x0,.03,.04,0xB6A68C,cxm,top-.015,zb-.012);
        const cx=sd*(x1+.075), cb=Math.max(top+.08-.85*scw,Math.min(turf(cx,za),turf(cx,zb))-.18*scw);
        villBox(shell,.14,top+.08-cb,zb-za+.015,0x8E7F68,cx,(top+.08+cb)/2,czm);
      }
    }
    // Thin foot slab at the last valid tread: top = last tread top, <= .25 thick, bottom set into local turf.
    const le=p.out[p.out.length-1], s2=.22*sc, isF2=le&&le[6]===2;
    const ex0=le?(isF2?le[0]:le[1]):tw/2, ex1=le?(isF2?le[1]:le[1]+s2):tw/2+s2, ez0=le?(isF2?le[3]:le[2]):zc-ww/2, ez1=le?(isF2?le[3]+s2:le[3]):zc+ww/2;
    const ltop=le?le[4]:und; let mnS=1e9; for(const u of [ex0,ex1]) for(const v of [ez0,ez1]) mnS=Math.min(mnS,turf(sd*u,v));
    const sbot=Math.max(ltop-.25*scw,Math.min(ltop-.12*scw,mnS-.12*scw));
    villBox(shell,ex1-ex0,ltop-sbot,ez1-ez0,villRamp(stoneLo,stoneHi,sbot,ltop),sd*(ex0+ex1)/2,(ltop+sbot)/2,(ez0+ez1)/2);
  } else {
    const lw=1.3*sc, ld=.55*sc, sR=.075/sc, sT=.22/sc, sw2=1.06*sc, zl=1.89+3*run-.04, zlf=zl+ld;
    const low=Math.min(tfy,turf(-lw/2,zlf),turf(lw/2,zlf),turf(-sw2/2,zlf+2*sT),turf(sw2/2,zlf+2*sT),turf(0,zlf+2*sT))-.6/sc;
    villBox(shell,1.10,und-low,.45/sc,villRamp(stoneLo,stoneHi,low,und),0,(und+low)/2,zl-.225/sc);
    villBox(shell,lw,und-low,ld,villRamp(stoneLo,stoneHi,low,und),0,(und+low)/2,zl+ld/2);
    for(let k=1;k<=2;k++){
      const top=und-k*sR;
      villBox(shell,sw2,top-low,sT+.02,villRamp(stoneLo,stoneHi,low,top),0,(top+low)/2,zlf+(k-.5)*sT);
    }
  }
  hullEll(g,.267,.91,1.986,.052,.052,.055,VP.gold,{ws:10,hs:6,r:.32,m:.64,cs:false});
  villJoin(g,shell,{r:.85}); villJoin(g,trim,{r:.85,cs:false});
  g.add(grain.mesh({r:.82,m:.02,shade:.35,ao:.40,smooth:true,vary:1,varyAmt:.04,varyCell:4,cs:false}));
  return group;
}
function villPost(g,x,y,z){
  const foot=villRamp(0x14171c,0x1e2229,y-1.6,y-.05);
  y-=.10;
  const metal=new THREE.Group(), iron=villRamp(0x1e2229,0x2e3440,y,y+3.52);
  hullLathe(metal,x,y,z,[
    [.16,-1.50],[.26,.05],[.24,.115],[.24,.155],[.18,.19],[.14,.202],[.132,.286],[.113,.341],
    [.09,.355],[.088,.41],[.071,.445],[.053,2.842],[.075,2.89],[.075,2.944],
    [.059,2.969],[.059,3.302],[.077,3.32],[.07,3.36],[.022,3.414],[0,3.42]
  ],(u,v)=>v<=y+.05?foot(u,v):iron(u,v),{segs:16});
  hullCap(metal,x,y+3.291,z,x,y+3.291,z+.44,.05,.035,iron,{segs:10,capS:2,mid:0});
  hullCap(metal,x,y+3.04,z,x,y+3.285,z+.241,.024,.029,iron,{segs:7,capS:1,mid:0});
  const lz=z+.44;
  villLampBox(g,.305,.411,.305,x,y+3.03,lz);
  for(const i of [-1,1]) for(const j of [-1,1]){
    hullCap(metal,x+i*.148,y+2.82,lz+j*.148,x+i*.16,y+3.25,lz+j*.16,
      .018,.017,iron,{segs:7,capS:1,mid:0});
  }
  // Four-sided flared foot and hip roof on the same diagonal as the cage.
  hullLathe(metal,x,y,lz,[[0,2.724],[.074,2.756],[.25,2.797],[.25,2.832],[0,2.832]],
    iron,{segs:4,rot:[0,Math.PI/4,0]});
  hullGeo(metal,new THREE.CylinderGeometry(.072,.326,.14,4),iron,
    {rot:[0,Math.PI/4,0],pos:[x,y+3.317,lz]});
  villBox(metal,.472,.037,.472,iron,x,y+3.242,lz);
  hullLathe(metal,x,y,lz,[[.046,3.375],[.045,3.413],[.062,3.437],[.06,3.46],
    [.03,3.5],[0,3.552]],iron,{segs:12});
  villJoin(g,metal,{r:.48,m:.42});
  villGlow(g,x,y+3.03,z+.44,3.0,0xffc46b,.7);
}
// V2 may access the shared fields via either vill or PV.village.
PV.village = Object.assign(vill,{
  build: function(ctx){
    const scene=ctx.scene;
    vill.sprites.length=0;
    vill.winMat=new THREE.MeshStandardMaterial({color:0xFFE3A0,emissive:0xFFB347,emissiveIntensity:0.15,roughness:0.6});
    vill.lampMat=new THREE.MeshStandardMaterial({color:0xFFD48A,emissive:0xFFC070,emissiveIntensity:0.25,roughness:0.5});
    vill.beaconMat=new THREE.MeshStandardMaterial({color:0xFFE2A8,emissive:0xFFB347,emissiveIntensity:0.3,roughness:0.4});
    vill.beamMat=villBeamMat(0xffd9a0); vill.beamOut=villBeamMat(0xffe4b8);
    for(let i=0;i<HOUSE_SPEC.length;i++){ const h=HOUSE_SPEC[i]; villHouse(scene,h[0],h[1],h[2],h[3],h[4],i); }
    villMill(scene); villLh(scene);
    const pg=new THREE.Group(); scene.add(pg);
    for(let i=0;i<24;i++){ const th=i/24*Math.PI*2; if(th>0.5&&th<1.6) continue;
      const r=roadR(th)+3.9, x=Math.cos(th)*r, z=Math.sin(th)*r; villPost(pg,x,Math.max(groundY(x,z)??2.15,2.15),z); }
    for(const th of [0.85,1.3,1.75,2.2]){ const r=roadR(th)-3.6, x=Math.cos(th)*r, z=Math.sin(th)*r;
      villPost(pg,x,Math.max(groundY(x,z)??2.15,2.15),z); }
    return {
      pose: function(t,u){ if(vill.beam) vill.beam.rotation.y=u*Math.PI*2*3; if(vill.sails) vill.sails.rotation.z=-u*Math.PI*2*7; },
      update: function(t,F){ const lf=F.lampF, k=0.1+0.9*lf, bo=0.035+0.105*lf;
        vill.winMat.emissiveIntensity=0.15+2.9*lf; vill.lampMat.emissiveIntensity=0.25+2.2*lf; vill.beaconMat.emissiveIntensity=0.3+1.7*lf;
        vill.beamMat.uniforms.uOp.value=bo; vill.beamOut.uniforms.uOp.value=bo*0.32;
        if(vill.lhLamp) vill.lhLamp.intensity=48*lf;
        for(const o of vill.sprites) o.s.material.opacity=o.b*k; }
    };
  }
});
