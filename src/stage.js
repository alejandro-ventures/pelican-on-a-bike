// Stage: distant sky, drift, celestial bodies and island lighting.
function stageMulberry32(a){
  return function(){
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function stageDome(scene){
  const uniforms = {
    cHor: { value: new THREE.Color() }, cMid: { value: new THREE.Color() },
    cUp: { value: new THREE.Color() }, cTop: { value: new THREE.Color() },
    nightF: { value: 0 }, daySky: { value: 0 }
  };
  // Use the actual elevation of the view ray, even on the high aerial shots.
  // These are display palette colours; ACES exposure applies to the lit scene.
  const material = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite:false, toneMapped:false, fog:false,
    vertexShader: `
      varying vec3 vRay;
      void main(){
        vec4 world = modelMatrix * vec4(position, 1.);
        vRay = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      varying vec3 vRay;
      uniform vec3 cHor, cMid, cUp, cTop;
      uniform float nightF, daySky;
      void main(){
        float h = max(0., normalize(vRay).y);
        // Golden/dawn/night: run16 3-stop gradient (untouched).
        vec3 warm = mix(cHor, cMid, smoothstep(0., .09, h));
        warm = mix(warm, cTop, smoothstep(.20, .255, h));
        // Day: smooth 4-stop gradient: golden horizon -> golden-peach (h~.13) -> pale cream-cyan (h~.29)
        // -> soft teal-blue (h>=.48), no hard teal bar; warm band kept through h~.18-.29.
        vec3 daySkyCol = mix(cHor, cMid, smoothstep(.06, .13, h));
        daySkyCol = mix(daySkyCol, cUp, smoothstep(.18, .29, h));
        daySkyCol = mix(daySkyCol, cTop, smoothstep(.29, .48, h));
        vec3 sky = mix(warm, daySkyCol, daySky);
        sky += nightF * vec3(0., .004, .003) * (1. - smoothstep(0., .10, h));
        gl_FragColor = vec4(sky, 1.);
        #include <${THREE.ShaderChunk.colorspace_fragment ? 'colorspace_fragment' : 'encodings_fragment'}>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000,32,18), material);
  sky.renderOrder = -10;
  scene.add(sky);
  return uniforms;
}

function stageClouds(scene, srng){
  const low = new THREE.Color(0xd9a7b8), mid = new THREE.Color(0xffd3a8);
  const high = new THREE.Color(0xfff3e0), tint = new THREE.Color();
  const lobe = hullEll(null,0,0,0,1,1,1,(x,y,z)=>{
    if (y < 0) tint.copy(low).lerp(mid, THREE.MathUtils.smoothstep(y,-.88,0));
    else tint.copy(mid).lerp(high, THREE.MathUtils.smoothstep(y,0,.72));
    return tint.getHex();
  }, {ws:16, hs:10, cs:false, rs:false});
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, fog:false, toneMapped:false, transparent:true, opacity:.92
  });
  const count = 36;
  const clouds = new THREE.InstancedMesh(lobe.geometry,material,count*6);
  clouds.castShadow = clouds.receiveShadow = false;
  const pose = new THREE.Object3D();
  let index = 0;
  for (let i=0; i<count; i++){
    // Stagger neighbouring silhouettes vertically, with the long axis tangent to the ring.
    const a = (i+.5+(srng()-.5)*.45)*2*Math.PI/count;
    const range = 410+srng()*85, altitude = 45+32*(i%2)+srng()*16;
    const ca = Math.cos(a), sa = Math.sin(a);
    const span = (14+srng()*15)*(srng()<.5 ? -1 : 1);
    pose.rotation.y = Math.PI/2-a;
    function puff(x,y,z,r){
      const along = x*span, radial = range+z;
      pose.position.set(radial*ca+along*sa,altitude+y,radial*sa-along*ca);
      pose.scale.set(r,r*(.55+.14*srng()),r*.78);
      pose.updateMatrix();
      clouds.setMatrixAt(index++,pose.matrix);
    }
    puff(-1,-2,2,12+3*srng());
    puff(1,-2,1,12+4*srng());
    puff(-.57,2,0,14+5*srng());
    puff(.52,3+4*srng(),0,15+5*srng());
    puff(-.26,7+6*srng(),1,16+7*srng());
    puff(.03,0,-6,17+4*srng());
  }
  scene.add(clouds);
  return clouds;
}

function stageBuild(ctx){
  const {scene,renderer,camera} = ctx;
  const fog = scene.fog = new THREE.FogExp2(0x0c1730,.001);
  const sky = stageDome(scene), srng = stageMulberry32(20261221);
  const starGeo = new THREE.BufferGeometry(), pos = new Float32Array(420*3);
  for (let i=0;i<420;i++){
    const a = srng()*Math.PI*2, e = srng()*1.25+.05;
    pos[i*3] = Math.cos(a)*Math.cos(e)*920;
    pos[i*3+1] = Math.sin(e)*920;
    pos[i*3+2] = Math.sin(a)*Math.cos(e)*920;
  }
  starGeo.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const stars = new THREE.Points(starGeo,new THREE.PointsMaterial({
    color:0xfff4d6, size:2.2, transparent:true, opacity:0, depthWrite:false, sizeAttenuation:true, fog:false
  }));
  scene.add(stars);
  const clouds = stageClouds(scene,srng), cloudMat = clouds.material;
  cloudMat.fog = true;
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map:glowTex, color:0xffd9a0, transparent:true, opacity:.95,
    blending:THREE.AdditiveBlending, depthWrite:false, fog:false
  }));
  sunSprite.scale.setScalar(95);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(22,32),
    new THREE.MeshBasicMaterial({color:0xfff1c4, transparent:true, opacity:0, fog:false}));
  scene.add(sunSprite,sunDisc);

  const hemi = new THREE.HemisphereLight(0xbfd9f2,0x6e7f8a,1);
  const sun = new THREE.DirectionalLight(0xffd9a0,2.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left = -58; sun.shadow.camera.right = 58;
  sun.shadow.camera.top = 58; sun.shadow.camera.bottom = -58;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 260;
  sun.shadow.bias = -.0007; sun.shadow.normalBias = .05;
  sun.shadow.radius = 3.5;
  sun.shadow.camera.updateProjectionMatrix();
  const moon = new THREE.DirectionalLight(0xa8c0d8,0);
  moon.position.set(40,80,-50);
  const fill = new THREE.DirectionalLight(0xffe9d2,0);
  fill.position.set(55,70,83);
  const coolFill = new THREE.DirectionalLight(0xa9c8f0,0);
  coolFill.position.set(.55,.35,.75).normalize();
  const rim = new THREE.DirectionalLight(0xffc080,0);
  rim.position.set(-.55,.30,-.83).normalize();
  rim.castShadow = coolFill.castShadow = false;
  const ambient = new THREE.AmbientLight(0xffe8cc,.22);
  const lampA = new THREE.PointLight(0xffb45e,0,34); lampA.position.set(4,9,8);
  const lampB = new THREE.PointLight(0xffc070,0,30); lampB.position.set(30,15,25);
  const lampC = new THREE.PointLight(0xffb45e,0,26); lampC.position.set(-9,7,-4);
  scene.add(hemi,sun,sun.target,moon,fill,coolFill,rim,ambient,lampA,lampB,lampC);

  function palette(...hex){ return hex.map(c=>new THREE.Color(c)); }
  // Day/dawn skies are deepened golden-peach with a richer teal cap; night entries (index 0) untouched.
  const top = palette(0x09142f,0x5aa6c4,0x86bcdc,0x4a8fb8);
  const up = palette(0x0d1d40,0xd8d6be,0xffc284,0xffbb70);
  const mid = palette(0x0d1d40,0xf7bf78,0xffc284,0xffbb70);
  const hor = palette(0x0e2148,0xffb26a,0xffab5e,0xff9155);
  const [keyDay,keyGold,discDay,discGold] = palette(0xffca64,0xffa64e,0xfff1c4,0xffb06a);
  const [rimDay,rimGold] = palette(0xffb864,0xffb060);
  const haze = palette(0x0c1730,0xffcb8e,0xffbb78,0xffa47c);
  const [hemiNight,hemiDay,groundNight,groundDay] = palette(0x4c5c7c,0xc2d3e1,0x28323a,0x93836a);
  const cloudPalette = palette(0x243967,0xffddb8,0xffd2a8,0xffc898);
  const [fillBase,fillDay,fillDawn,coolBase,coolDay] = palette(0xffe9d2,0xffd49c,0xffcc94,0xa9c8f0,0x9cc2f2);
  function grade(out,colors,day,gold,dawn){
    out.copy(colors[0]).lerp(colors[1],day).lerp(colors[2],gold).lerp(colors[3],dawn);
  }
  const e0 = Math.sin(Math.PI/4)*1.4;
  const initialDir = new THREE.Vector3(-.55,0,-.83).normalize().multiplyScalar(Math.cos(e0));
  initialDir.y = Math.sin(e0);
  const empty = {};
  function stageUpdate(t,F){
    const {dayF=0,goldenF=0,nightF=0,dawnF=0,lampF=0,sunVis=0,sunDir=initialDir} = F || empty;
    grade(fog.color,haze,dayF,goldenF,dawnF);
    // The 900 m sea would approach 93% fog at .0018; retain its colour at the horizon.
    const density = .001 + .0002*dayF + .00015*goldenF;
    fog.density = density + (.0009-density)*dawnF;
    sun.position.copy(sunDir).multiplyScalar(190);
    sunSprite.position.copy(sunDir).multiplyScalar(820);
    sunDisc.position.copy(sunDir).multiplyScalar(830);
    sun.target.position.set(0,0,0);
    // Day: stronger warm golden-ivory key (3.60 vs 3.20, B cut to #64) + dawn lift; golden +6%, night 0.
    sun.intensity = (3.60*dayF + 1.02*goldenF)*(1 + .20*goldenF) + .20*dawnF;
    sun.color.copy(keyDay).lerp(keyGold,goldenF);
    // Low golden side-key from the sun side (1.10 day, .64 golden); night stays .10 and keeps #FFC080 at 0 factors.
    rim.color.setHex(0xffc080).lerp(rimDay,dayF).lerp(rimGold,goldenF);
    rim.intensity = .145 + 1.10*dayF + .64*goldenF - .045*nightF;
    // Night base .58 untouched; day hemisphere cut 1.30 -> .92, warmed (#C2D3E1) and eased at dawn.
    hemi.intensity = .58 + .34*dayF + .12*goldenF - .14*dawnF;
    hemi.color.copy(hemiNight).lerp(hemiDay,dayF).offsetHSL(0,-.07*dayF,0);
    hemi.groundColor.copy(groundNight).lerp(groundDay,dayF);
    // Night moon unchanged (1.0*nightF); fades ~half at sunrise so the dawn key reads warm.
    moon.intensity = 1.0*nightF*(1 - .5*dawnF);
    // Camera-side fill becomes a warm golden-ivory key in day/dawn (.64 day vs .27); night base .11 / #FFE9D2 untouched.
    fill.intensity = .11 + .53*dayF + .18*goldenF + .16*dawnF;
    fill.color.copy(fillBase).lerp(fillDay,Math.max(dayF,goldenF)).lerp(fillDawn,dawnF);
    // Cool half-tone on the turning edge stays ~.24 in day but bluer (#9CC2F2 graded by dayF); night base .10 / #A9C8F0 untouched.
    coolFill.color.copy(coolBase).lerp(coolDay,Math.max(dayF,goldenF*.7));
    coolFill.intensity = .10 + .14*Math.max(dayF,goldenF) + .015*dawnF;
    ambient.intensity = .27 + .01*dayF;
    lampA.intensity = 95*lampF; lampB.intensity = 75*lampF; lampC.intensity = 60*lampF;
    // Day/golden/night exposure terms unchanged (1.16 day / 1.22 night); small dawn-only lift (+.05*dawnF).
    renderer.toneMappingExposure = 1.08 + .08*dayF + .05*goldenF + .14*nightF + .05*dawnF;

    grade(sky.cTop.value,top,dayF,goldenF,dawnF);
    grade(sky.cUp.value,up,dayF,goldenF,dawnF);
    grade(sky.cMid.value,mid,dayF,goldenF,dawnF);
    grade(sky.cHor.value,hor,dayF,goldenF,dawnF);
    // Pure day = 1 (4-stop day gradient); fades to 0 at golden/dawn/night so run16 sky stays exact there.
    sky.daySky.value = dayF*(1 - dawnF)*(1 - goldenF);
    sky.nightF.value = nightF;
    stars.material.opacity = .9*nightF;
    grade(cloudMat.color,cloudPalette,dayF,goldenF,dawnF);
    cloudMat.opacity = .92 - .75*nightF*(1-goldenF)*(1-dawnF);
    clouds.rotation.y = W0*(t % 48);
    sunSprite.material.opacity = .9*sunVis;
    sunDisc.material.opacity = sunVis;
    sunDisc.material.color.copy(discDay).lerp(discGold,goldenF*.8);
    sunSprite.material.color.copy(sunDisc.material.color);
    if (camera) sunDisc.lookAt(camera.position);
  }

  stageUpdate(0,{dayF:1,sunVis:1,sunDir:initialDir});
  return {update:stageUpdate};
}

PV.stage = {build:stageBuild};
