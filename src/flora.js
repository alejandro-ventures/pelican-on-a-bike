// Join one angular sector at a time. Only the merged meshes enter the scene.
function floraMerge(list, matrix) {
  const merged = new THREE.BufferGeometry();
  const keys = ['position','normal','color'];
  let size = 0;
  for (const mesh of list) {
    const g = mesh.geometry;
    size += 3 * (g.index || g.attributes.position).count;
  }
  for (const key of keys)
    merged.setAttribute(key, new THREE.BufferAttribute(new Float32Array(size),3));
  let offset = 0;
  for (const mesh of list) {
    mesh.updateMatrix();
    const g = mesh.geometry.clone().applyMatrix4(mesh.matrix).applyMatrix4(matrix);
    const flat = g.index ? g.toNonIndexed() : g;
    for (const key of keys)
      merged.attributes[key].array.set(flat.attributes[key].array, offset);
    offset += flat.attributes.position.array.length;
  }
  return merged;
}

// IcosahedronGeometry splits vertices at every face. Share them before
// hullGeo computes normals, including at the unused texture seam.
function floraSeed(detail) {
  const p = new THREE.IcosahedronGeometry(1,detail).attributes.position;
  const map = new Map(), points = [], indices = [];
  for (let i=0; i<p.count; i++) {
    const xyz = [p.getX(i),p.getY(i),p.getZ(i)];
    const key = xyz.map(v=>Math.round(v*1e5)).join(',');
    if (!map.has(key)) {
      map.set(key,points.length/3);
      points.push(...xyz);
    }
    indices.push(map.get(key));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
  g.setIndex(indices);
  return g;
}

function floraTint(low,mid,high,y0,span,light=1,relief=.16) {
  const a=new THREE.Color(low), b=new THREE.Color(mid), c=new THREE.Color(high);
  const temp=new THREE.Color();
  return (x,y,z,nx,ny)=>{
    const t=Math.max(0, Math.min(2,1+(y-y0)/span+ny*relief));
    if (t<1) temp.copy(a).lerp(b,t);
    else temp.copy(b).lerp(c,t-1);
    return temp.multiplyScalar(light).getHex();
  };
}

// Low slope-following ground-cover patch: moss pad + crossed low-poly grass fans.
function floraCover(parent,cx,cz,idx,a,gy,pal,mat){
  const R=k=>vhash3(idx+101,k,977), tau=Math.PI*2, y0=gy(cx,cz);
  if(y0==null) return;
  const pos=[], col=[], c=new THREE.Color();
  const tri=(p,q,r,cp,cq,cr)=>{ pos.push(p[0],p[1],p[2],q[0],q[1],q[2],r[0],r[1],r[2]);
    col.push(cp.r,cp.g,cp.b,cq.r,cq.g,cq.b,cr.r,cr.g,cr.b); };
  const pr=.10+.07*R(1), spread=.25+.2*R(6), fans=3+Math.floor(R(5)*2);
  const slope=Math.max(Math.abs((gy(cx+.3,cz)??y0)-(gy(cx-.3,cz)??y0)),Math.abs((gy(cx,cz+.3)??y0)-(gy(cx,cz-.3)??y0)))/.6;
  let drawn=0;
  for(let f=0;f<fans;f++){
    const fa=R(10+f)*tau, fr=spread*(.12+.58*R(20+f));
    const fx=cx+Math.cos(fa)*fr, fz=cz+Math.sin(fa)*fr, fy=gy(fx,fz); if(fy==null) continue;
    drawn++;
    const dry=R(30+f)<.18, main=dry?(R(31+f)<.5?pal.dry0:pal.dry1):(R(32+f)<.5?pal.mid0:pal.mid1);
    const bright=.9+.14*R(33+f), nb=3+Math.floor(R(40+f)*3);
    for(let b=0;b<nb;b++){
      const s=f*8+b, ang=R(50+s)*tau, lang=ang+(R(60+s)-.5)*.8;
      const h=.13+.25*R(70+s), w0=.026+.018*R(80+s), lean=.05+.13*R(90+s);
      const bx=fx+(R(100+s)-.5)*.11, bz=fz+(R(110+s)-.5)*.11, by=gy(bx,bz); if(by==null) continue;
      const lx=Math.cos(lang)*lean, lz=Math.sin(lang)*lean;
      for(let pl=0;pl<2;pl++){
        const wa=ang+pl*Math.PI+(R(120+s)-.5)*.5, ux=Math.cos(wa), uz=Math.sin(wa);
        const mx=bx+lx*.42, my=by+.58*h, mz=bz+lz*.42, w1=w0*.62;
        const c0=c.copy(pal.base).multiplyScalar(bright*.82).clone();
        const c1=c.copy(main).multiplyScalar(bright*.94).clone();
        const c2=c.copy(main).lerp(pal.tip,.55).multiplyScalar(bright).clone();
        const b0=[bx-ux*w0,by,bz-uz*w0], b1=[bx+ux*w0,by,bz+uz*w0];
        const m0=[mx-ux*w1,my,mz-uz*w1], m1=[mx+ux*w1,my,mz+uz*w1], tp=[bx+lx,by+h,bz+lz];
        tri(b0,b1,m1,c0,c0,c1); tri(b0,m1,m0,c0,c1,c1); tri(m0,m1,tp,c1,c1,c2);
      }
    }
  }
  if(slope<=.22 && drawn>=2){
    const cy=y0+.012, ring=[];
    for(let k=0;k<6;k++){ const b=k*tau/6+.4*R(2), px=cx+Math.cos(b)*pr, pz=cz+Math.sin(b)*pr;
      ring.push([px,(gy(px,pz)??y0)+.008,pz]); }
    for(let k=0;k<6;k++){ const r0=ring[k], r1=ring[(k+1)%6], cc=c.copy(pal.pad0).lerp(pal.pad1,R(4+k)).clone();
      tri([cx,cy,cz],r1,r0,cc,cc,cc); }
  }
  {
    const sa=R(131)*tau, sr=spread*(.55+.4*R(133)), sx=cx+Math.cos(sa)*sr, sz=cz+Math.sin(sa)*sr, sy=gy(sx,sz);
    if(sy!=null){
      const nbl=2+Math.floor(R(132)*2);
      for(let k=0;k<nbl;k++){
        const ang=sa+k*2.1+R(135+k)*1.4, lang=ang+(R(137+k)-.5)*.5;
        const h=.10+.08*R(140+k), w0=.022+.01*R(145+k), lean=.03+.05*R(150+k);
        const bx=sx+Math.cos(ang)*.05, bz=sz+Math.sin(ang)*.05, by=gy(bx,bz); if(by==null) continue;
        const lx=Math.cos(lang)*lean, lz=Math.sin(lang)*lean, main=k&1?pal.mid1:pal.mid0, bright=.93+.1*R(155+k);
        for(let pl=0;pl<2;pl++){
          const wa=ang+pl*Math.PI+(R(160+k)-.5)*.4, ux=Math.cos(wa), uz=Math.sin(wa);
          const mx=bx+lx*.42, my=by+.58*h, mz=bz+lz*.42, w1=w0*.62;
          const c0=c.copy(main).multiplyScalar(bright*.96).clone();
          const c1=c.copy(main).multiplyScalar(bright).clone();
          const c2=c.copy(main).lerp(pal.tip,.62).multiplyScalar(bright).clone();
          const b0=[bx-ux*w0,by,bz-uz*w0], b1=[bx+ux*w0,by,bz+uz*w0];
          const m0=[mx-ux*w1,my,mz-uz*w1], m1=[mx+ux*w1,my,mz+uz*w1], tp=[bx+lx,by+h,bz+lz];
          tri(b0,b1,m1,c0,c0,c1); tri(b0,m1,m0,c0,c1,c1); tri(m0,m1,tp,c1,c1,c2);
        }
      }
    }
  }
  if(R(200)<.19){
    const bn=3+Math.floor(R(201)*3), ba=R(202)*tau, br=spread*(.35+.35*R(203));
    for(let k=0;k<bn;k++){
      const b=ba+k*2.4+R(204+k), h=.17+.14*R(210+k), bx=cx+Math.cos(b)*br*(.5+.5*R(220+k)), bz=cz+Math.sin(b)*br*(.5+.5*R(230+k));
      const by=gy(bx,bz); if(by==null) continue;
      const lx=bx+Math.cos(b)*.035, lz=bz+Math.sin(b)*.035, top=[lx,by+h,lz];
      const stem=c.copy(pal.stem).multiplyScalar(.9).clone(), bloom=c.copy(pal.blooms[Math.floor(R(240+k)*pal.blooms.length)]).multiplyScalar(.86+.1*R(250+k)).clone();
      const sxv=-Math.sin(b)*.011, szv=Math.cos(b)*.011;
      tri([bx-sxv,by,bz-szv],[bx+sxv,by,bz+szv],[lx+sxv,by+h*.55,lz+szv],stem,stem,stem);
      tri([bx-sxv,by,bz-szv],[lx+sxv,by+h*.55,lz+szv],[lx-sxv,by+h*.55,lz-szv],stem,stem,stem);
      const gold=c.copy(pal.gold).clone();
      for(let p=0;p<5;p++){
        const p0=b+p*tau/5, p1=p0+tau/5, rr=.055+.025*R(260+k);
        tri(top,[lx+Math.cos(p1)*rr,by+h+.012,lz+Math.sin(p1)*rr],[lx+Math.cos(p0)*rr,by+h+.012,lz+Math.sin(p0)*rr],gold,bloom,bloom);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.computeVertexNormals();
  parent.add(new THREE.Mesh(g,mat));
}

PV.flora = { build: function({scene}) {
  const tau=Math.PI*2, cos=Math.cos, sin=Math.sin;
  const seeds=[floraSeed(0),floraSeed(1)];
  const batches=Array.from({length:16},()=>new THREE.Group());
  const sector=(a,tiny=false)=>batches[Math.floor(a*8/tau)+(tiny?8:0)];
  const matte={r:.86,m:0};
  const cols=[0xE86B9A,0xFFD75E,0xFFF1D6,0xE86B42,0xB79BE8];
  const housePts=HOUSE_SPEC.map(h=>[cos(h[0])*h[1],sin(h[0])*h[1]]);
  function blocked(x,z,r) {
    if (roadDist(x,z)<5.7 || r<8.2 || Math.hypot(x-LH_POS.x,z-LH_POS.z)<6) return true;
    return housePts.some(([hx,hz])=>Math.hypot(x-hx,z-hz)<4.4);
  }
  function lobe(group,pos,scale,tint,detail=0,yaw=0,pitch=0) {
    hullGeo(group,seeds[detail].clone(),tint,{...matte,pos,scale,rot:[pitch,-yaw,0]});
  }
  const bark=(y,h)=>floraTint(0x4E3524,0x6B4A32,0x4E3524,y+h*.4,h*.55);
  let tc=0;
  const hash=(i,j)=>vhash3(tc+1,i,j);
  function broadleaf(g,x,z,y,s) {
    const h=2.4+rnd()*.8, n=9+Math.floor(rnd()*4), olive=rnd()>.5;
    // Reuse the original four draws per coarse lobe as shape controls.
    const shape=Array.from({length:n},()=>[rnd()*tau,rnd(),rnd(),rnd()]);
    const a=shape[0][0], dx=.19*s*cos(a), dz=.19*s*sin(a);
    const cy=y+h+.7*s, wood=bark(y,h);
    hullTube(g,[[x,y-.4,z],[x-dx*.5,y+h*.35,z-dz*.5],
      [x+dx,y+h*.7,z+dz],[x+dx,cy,z+dz]],t=>s*(.25-.18*t),wood,
      {...matte,segs:6,radSeg:8});
    const low=olive?0x244C37:0x2F6146, high=olive?0x8EA846:0x7FA855;
    const tint=i=>floraTint(low,0x5C8F4A,high,cy,1.22*s,.94+.12*hash(i,77),.28);
    const cn=[12,9,7,8], rch=[.55,.40,.29,.13], yof=[-.27,-.05,-.21,.50], wf=[.47,.38,.30,.36];
    for (let j=0;j<4;j++) {
      const top=j===3, u=shape[j+1];
      if (j===2 && hash(0,86)<.30) continue;
      const theta=top?a:a+(j-1)*tau/3+u[1]*.46;
      const reach=(top?.13:rch[j]+u[2]*.10)*Math.min(s,1.1);
      const cx=x+dx+reach*cos(theta), cz=z+dz+reach*sin(theta);
      const yy=cy+(top?.50+.12*u[3]:yof[j]+.16*(u[3]-.5))*Math.min(s,1.1);
      if (!top) hullTube(g,[[x+dx*.85,y+h*.66,z+dz*.85],
        [cx-.15*cos(theta),yy-.68*s,cz-.15*sin(theta)],[cx,yy,cz]],
        t=>s*(.117-.08*t),wood,{...matte,segs:3,radSeg:6});
      // Unequal crown masses: one dominant bough, two smaller offset lobes, a modest crown.
      const w=wf[j]*(.94+.12*shape[j+5][1])*Math.min(s,1.08), cr=w*.82;
      lobe(g,[cx,yy,cz],[cr,cr*.88,cr*(.92+.12*u[2])],tint(60+j),0,theta);
      for (let k=0;k<cn[j];k++) {
        const i=j*14+k, angle=theta+2.4*(k-(cn[j]-1)*.5);
        const v=(k+.5)/(cn[j]*.5)-1, rr=w*Math.sqrt(1-v*v)*(.9+.14*hash(i,1));
        const rad=(.27+.06*hash(i,2))*(.82+.3*w);
        lobe(g,[cx+rr*cos(angle),yy+w*v*.94,cz+rr*sin(angle)],
          [rad,rad*.94,rad],tint(i),0,angle);
      }
      // Attach small tufts to the outermost leaves of selected branches.
      if (!top && (j+Math.floor(hash(0,80)*4))%4 < 1+Math.floor(hash(0,81)*3)) {
        const b=theta+.42*(hash(j,82)-.5), rad=.15+.07*hash(j,84);
        const d=w+.23, lift=.05+.22*(hash(j,83)-.5);
        lobe(g,[cx+d*cos(b),yy+lift,cz+d*sin(b)],
          [rad,Math.max(.15,rad*.92),rad],tint(70+j),0,Math.PI/2-b);
      }
    }
  }
  function pine(g,x,z,y,s) {
    // The tree index seeds an independent stream, preserving all later placements.
    let cursor=0;
    const rand=()=>hash(cursor++,113);
    const tiers=4+Math.floor(3*rand()), phase=tau*rand(), width=.91+.23*rand();
    const breadth=Math.min(1.17,s*width), ts=[]; let cy=y+2.2*s, topY=cy;
    for(let j=0;j<tiers;j++){
      const f=j/(tiers-1), H=(1.7-.55*f)*(.93+.14*hash(j,10))*s, R=breadth*(1.04-.72*f)*(.9+.18*hash(j,11));
      if(j>0) cy+=.62*H;
      ts.push({j,H,R,cy,rot:phase+j*2.399963+.4*(rand()-.5)}); topY=cy+H/2;
    }
    const hW=topY-y+.12*s;
    hullTube(g,[[x,y-.4,z],[x,y+2*s,z],[x,y+hW,z]],t=>s*(.24-.2*t)*(t>.5?1.62-1.24*t:1),
      bark(y,hW),{...matte,segs:4,radSeg:9});
    for(const t of ts){
      const {j,H,R,cy,rot}=t, segs=7+Math.floor(hash(j,12)*3);
      const geo=new THREE.ConeGeometry(R,H,segs,2,false), p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        let px=p.getX(i), py=p.getY(i), pz=p.getZ(i);
        const rr=Math.hypot(px,pz), rad=rr/(R||1);
        const h1=vhash3(Math.round(px*131)+j*19,Math.round(py*131)+3,Math.round(pz*131)+701);
        const h2=vhash3(Math.round(px*131)+j*23,Math.round(py*131)+7,Math.round(pz*131)+709);
        const rj=1+(h1-.5)*(.22+.2*rad); px*=rj; pz*=rj;
        py+=(h2-.5)*H*.13*rad-(j===0?rad*rad*H*.05:0);
        p.setXYZ(i,px,py,pz);
      }
      const tint=floraTint(0x183A30,0x2E6147,hash(j,6)<.55?0x4F8649:0x6E9B54,cy-H*.18,H*.9,.9+.1*hash(j,9),.34);
      hullGeo(g,geo,tint,{...matte,rot:[0,rot,0],pos:[x,cy,z]});
      if(j<2){
        const tn=3+Math.floor(hash(j,20)*3);
        for(let k=0;k<tn;k++){
          const b=rot+k*(tau/tn)+(rand()-.5)*.5, rr=R*(.62+.22*hash(j*7+k,21));
          const tw=(.20+.08*hash(j*7+k,22))*Math.max(.8,s*.9), ty=cy-H*(.18+.16*hash(j*7+k,23));
          lobe(g,[x+rr*sin(b),ty,z+rr*cos(b)],[tw*1.15,tw*.55,tw*.9],tint,0,-b,.1+.15*hash(j*7+k,24));
        }
      }
    }
  }
  function palm(g,x,z,y,s) {
    const cx=x+.7*s, cz=z+.5*s, cy=y+3.1*s+.3;
    const wood=bark(y,cy-y);
    hullTube(g,[[x,y-.4,z],[x+.09*s,y+1.1*s,z+.08*s],
      [cx-.16*s,y+2.35*s,cz-.13*s],[cx,cy,cz]],t=>s*(.21-.086*t),
      wood,{...matte,segs:6,radSeg:9});
    const green=floraTint(0x4F8C42,0x64984A,0x7FA855,cy-.21*s,.81*s);
    lobe(g,[cx,cy,cz],[.34,.29,.34],green,1);
    for (let k=0;k<8;k++) {
      // Seven legacy fronds consume RNG; the last uses the tree hash.
      const a=k*tau/8+(k<7?rnd():hash(k,3))*.36;
      const len=(1.7+(k<7?rnd():hash(k,4))*.7)*s;
      const drop=(.45+(k<7?rnd():hash(k,5))*.75+.16*(hash(k,7)-.5))*s;
      const rise=(1.75+.76*hash(k,6)+.24*(hash(k,8)-.5))*s;
      const arc=t=>rise*t*(1-t)-drop*t*t;
      const slope=t=>(rise*(1-2*t)-2*drop*t)/len;
      let L=0; for (let q=0;q<6;q++) L+=Math.sqrt(1+slope((q+.5)/6)**2);
      L*=len/6;
      const n=Math.max(4,Math.min(6,Math.ceil(L/.6)));
      for (let j=0;j<n;j++) {
        const ta=j/n, tb=(j+1)/n, t=(j+.5)/n, dy=arc(tb)-arc(ta);
        const pitch=-Math.atan2(dy,len/n), hs=hash(k*8+j,20), hw=hash(k*8+j,21);
        const tilt=(j%2?1:-1)*(.12+.14*hs), half=Math.max(.185,Math.min(.32,L/n*.63));
        const side=Math.sin(tilt)*half*.85, tip=j===n-1;
        lobe(g,[cx+sin(a)*len*t+cos(a)*side,cy+(arc(ta)+arc(tb))*.5+.012,
          cz+cos(a)*len*t-sin(a)*side],
          [(.15+.075*hw)*s*(tip?.76:1),.058*s*(tip?.76:1),half*(tip?1.08:1)],green,0,-(a+tilt),pitch);
      }
    }
    for (let k=0;k<3;k++) {
      const b=k*tau/3;
      lobe(g,[cx+.21*sin(b),cy-.23-.065*k,cz+.21*cos(b)],
        [.145,.18,.145],0x80502A,0,-b);
    }
  }
  for (let i=0;i<700 && tc<114;i++) {
    const a=rnd()*tau,r=8.6+Math.sqrt(rnd())*35.2,x=cos(a)*r,z=sin(a)*r;
    if ((r>30.5 && a>.34 && a<1.9) || blocked(x,z,r)) continue;
    const y=groundY(x,z);
    if (y==null) continue;
    const s=.88+rnd()*.44, t=r>36.5?.35:rnd();
    (t<.3?pine:t<.42?palm:broadleaf)(sector(a),x,z,y,s);
    tc++;
  }
  const bushClump=(x,z,y,a,i,scale)=>{
    const g=sector(a), r0=Math.hypot(x,z)||1, ux=-x/r0, uz=-z/r0;
    const n=3+Math.floor(rnd()*3);
    for(let c=0;c<n;c++){
      const w=(.22+.24*rnd())*scale, off=c?.18+.4*rnd():0, ang=rnd()*tau, cx=x+cos(ang)*off, cz=z+sin(ang)*off;
      const gy=groundY(cx,cz)??y, uh=groundY(cx+ux*w*.7,cz+uz*w*.7)??gy, cy=Math.min(gy,uh)+w*(.24+.12*rnd());
      const tint=floraTint(0x244C37,0x4C834B,0x6E9B54,cy+w*.3,w*1.3,.88+.2*rnd());
      lobe(g,[cx,cy,cz],[w*(.9+.65*rnd()),w*(.42+.22*rnd()),w*(.62+.5*rnd())],tint,1,ang+(rnd()-.5)*1.2,(rnd()-.5)*.7);
    }
    const tn=3+Math.floor(rnd()*3);
    for(let k=0;k<tn;k++){
      const b=rnd()*tau, d=(.30+.44*rnd())*scale, cx=x+cos(b)*d, cz=z+sin(b)*d, gy=groundY(cx,cz); if(gy==null) continue;
      const w=(.09+.07*rnd())*scale, cy=gy+w*.25, out=1+.5*rnd();
      lobe(g,[cx+cos(b)*w*.4,cy,cz+sin(b)*w*.4],[w*.9,w*.42,w*1.6*out],floraTint(0x47753E,0x6E9B54,0x91AE62,cy+w,w*1.6,.95+.12*rnd()),0,b,(rnd()-.5)*.5);
    }
  };
  for (let i=0;i<110;i++) {
    const a=rnd()*tau,r=7+Math.sqrt(rnd())*36,x=cos(a)*r,z=sin(a)*r;
    if (blocked(x,z,r)) continue;
    const y=groundY(x,z); if (y==null) continue;
    bushClump(x,z,y,a,i,.9+rnd()*.25);
  }
  // Low pockets of scrub along the inner slope, independent of the scene RNG.
  for (let i=0;i<16;i++) {
    const a=tau*(i+.6*hash(i,90))/16, r=roadR(a)-7.2-2*hash(i,91), x=r*cos(a), z=r*sin(a), y=groundY(x,z);
    if (y==null || blocked(x,z,r)) continue;
    bushClump(x,z,y,a,200+i,.82+.22*hash(i,93));
  }
  for (let i=0;i<240;i++) {
    const a=rnd()*tau,r=5.5+Math.sqrt(rnd())*37.5,x=cos(a)*r,z=sin(a)*r;
    if (roadDist(x,z)<4.5 || r>43.6 || groundY(x,z)==null) continue;
    const cx=x+(rnd()-.5)*.6, cz=z+(rnd()-.5)*.6;
    const y=groundY(cx,cz), g=sector(a,true);
    const green=floraTint(0x47753E,0x6E9B54,0x91AE62,y+.26,.31);
    if (i%3===0) {
      const color=cols[Math.floor(rnd()*cols.length)];
      const n=5+Math.floor(vhash3(i,22,9)*3), cy=y+.61;
      hullCap(g,cx,y-.1,cz,cx,cy,cz,.023,.016,green,
        {...matte,segs:6,capS:1,mid:0,cs:false});
      const tint=floraTint(0xCA803D,color,color,cy-.018,.093);
      for (let j=0;j<n;j++) {
        const b=a+j*tau/n;
        lobe(g,[cx+.123*sin(b),cy+.023+.028*sin(b+a),cz+.123*cos(b)],
          [.074,.039,.133],tint,1,-b,-.18-.22*sin(b+a));
      }
      hullEll(g,cx,cy+.035,cz,.088,.068,.088,0xFFC349,
        {...matte,ws:8,hs:4,cs:false});
    } else {
      const n=3+Math.floor(vhash3(i,15,19)*3);
      for (let j=0;j<n;j++) {
        const rand=k=>j<2?rnd():vhash3(i,j,k);
        const bx=cx+(rand(0)-.5)*.31, h=.35+rand(1)*.35;
        const bz=cz+(rand(2)-.5)*.31, angle=a+j*2.4;
        const bend=.13+.19*rand(3);
        const blade=seeds[0].clone(), p=blade.attributes.position;
        for (let k=0;k<p.count;k++) {
          const t=.5+p.getY(k)*.58;
          p.setXYZ(k,p.getX(k)*.075*(1-.79*t),t*(h+.1)-.1,
            p.getZ(k)*.029*(1-.74*t)+bend*t*t);
        }
        hullGeo(g,blade,green,{...matte,pos:[bx,groundY(bx,bz)??y,bz],
          rot:[0,angle,0],cs:false});
      }
    }
  }
  const material=hullMat(matte), identity=new THREE.Matrix4();
  const cpal={pad0:new THREE.Color(0x4A7A46),pad1:new THREE.Color(0x5C8E4E),base:new THREE.Color(0x2F6146),
    mid0:new THREE.Color(0x4C834B),mid1:new THREE.Color(0x6E9B54),tip:new THREE.Color(0x91AE62),
    dry0:new THREE.Color(0x8FA052),dry1:new THREE.Color(0xA8A45C),leaf0:new THREE.Color(0x4C834B),leaf1:new THREE.Color(0x6E9B54),
    stem:new THREE.Color(0x47753E),gold:new THREE.Color(0xD8A94E),
    blooms:[0xE6D6A8,0xDCB766,0xD6A2A4,0xBFA4D0,0xEADCB8].map(h=>new THREE.Color(h))};
  const coverPads=HOUSE_SPEC.map(h=>{ const ct=cos(h[0]), st=sin(h[0]); return [ct*h[1],st*h[1],ct,st,h[2]]; });
  const lampPts=[];
  for(let i=0;i<24;i++){ const th=i/24*tau; if(th>.5&&th<1.6) continue; const r=roadR(th)+3.9; lampPts.push([cos(th)*r,sin(th)*r]); }
  for(const th of [0.85,1.3,1.75,2.2]){ const r=roadR(th)-3.6; lampPts.push([cos(th)*r,sin(th)*r]); }
  const coverOK=(x,z)=>{ if(roadDist(x,z)<3.35||Math.hypot(x,z)<5.6||Math.hypot(x-LH_POS.x,z-LH_POS.z)<5.4||groundY(x,z)==null) return false;
    for(const p of coverPads){ const dx=x-p[0], dz=z-p[1], u=Math.abs(dx*p[3]-dz*p[2]), v=dx*p[2]+dz*p[3], sc=p[4];
      if(u<2.135*sc+.18 && v>-1.935*sc-.18 && v<1.935*sc+.18) return false;
      if(u<.64*sc+.14 && v>1.935*sc-.12 && v<3.27*sc+.07) return false; }
    for(const p of lampPts) if(Math.hypot(x-p[0],z-p[1])<0.6) return false; return true; };
  let ci=0;
  const scatterCover=(slots,prob,dMin,dSpan,clump)=>{ for(let i=0;i<slots;i++){
    const th=tau*(i+vhash3(i,401,77))/slots, rr=roadR(th);
    for(let side=-1;side<=1;side+=2){
      if(vhash3(i,side+3,402)>prob) continue;
      const d=dMin+dSpan*Math.pow(vhash3(i,side+5,403),1.25);
      const cx=Math.cos(th)*(rr+side*d), cz=Math.sin(th)*(rr+side*d);
      if(!coverOK(cx,cz)) continue;
      const n=1+Math.floor(vhash3(i,side+7,404)*clump);
      for(let j=0;j<n;j++){
        const ja=vhash3(i*7+j,side+9,405)*tau, jr=j?.32+.62*vhash3(i*7+j,side+11,406):0;
        const px=cx+Math.cos(ja)*jr, pz=cz+Math.sin(ja)*jr;
        if(!coverOK(px,pz)) continue;
        let sa=Math.atan2(pz,px); if(sa<0) sa+=tau;
        floraCover(sector(sa,true),px,pz,++ci,sa,groundY,cpal,material);
      }
    }
  }};
  scatterCover(420,.9,3.6,3.4,2.6);
  scatterCover(240,.82,4.9,2.6,2.2);
  scatterCover(180,.72,5.24,2.9,2.4);
  scatterCover(120,.42,8.0,4.8,1.7);
  scatterCover(80,.34,12.4,6.5,1.3);
  // Inner village-bank fill: dense low clumps spread along the contour on the steep flank below the houses (d 3.65-5.0).
  for(let i=0;i<760;i++){
    const th=tau*(i+vhash3(i,511,77))/760; if(th<0.45||th>2.5) continue;
    if(vhash3(i,513,402)>.95) continue;
    const rr=roadR(th), ct=Math.cos(th), st=Math.sin(th), d=3.36+1.9*Math.pow(vhash3(i,515,403),1.15);
    const cx=ct*(rr-d), cz=st*(rr-d); if(!coverOK(cx,cz)) continue;
    const n=2+Math.floor(vhash3(i,517,404)*3);
    for(let j=0;j<n;j++){
      const ta=(vhash3(i*9+j,519,405)-.5)*2.2, dr=(vhash3(i*9+j,521,406)-.5)*.62;
      const px=cx-st*ta+ct*dr, pz=cz+ct*ta+st*dr; if(!coverOK(px,pz)) continue;
      let sa=Math.atan2(pz,px); if(sa<0) sa+=tau;
      floraCover(sector(sa,true),px,pz,++ci,sa,groundY,cpal,material);
      const gy2=groundY(px,pz);
      if(gy2!=null && vhash3(i*9+j,523,407)<.7){
        const w=.15+.13*vhash3(i*9+j,525,408), cy=gy2+w*.42;
        lobe(sector(sa,true),[px,cy,pz],[w*(1.15+.3*vhash3(i*9+j,527,409)),w*(.62+.12*vhash3(i*9+j,529,410)),w],
          floraTint(0x2F6146,0x4C834B,0x6E9B54,cy+w*.3,w*1.2,.9+.16*vhash3(i*9+j,531,411)),0,sa+.5*vhash3(i*9+j,533,412));
      }
    }
  }
  batches.forEach((group,index)=>{
    if (!group.children.length) return;
    const mesh=new THREE.Mesh(floraMerge(group.children,identity),material);
    mesh.name=(index<8?'Canopy ':'Meadow ')+(index%8);
    mesh.castShadow=index<8;
    mesh.receiveShadow=true;
    scene.add(mesh);
    group.clear();
  });
}};
