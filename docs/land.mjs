import {undergrowth} from './undergrowth.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

function rng(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const pi=Math.PI,turn=2*pi,s=Math.sin,c=Math.cos;
const shoreRadius=a=>3.58+.21*s(3*a+1.3)+.29*s(4*a)+.105*c(7*a)+.09*s(11*a);

export function ground(x,z){
  const r=Math.hypot(x,z),a=Math.atan2(x,-z),d=r-shoreRadius(a);
  const noise=.041*c(x*1.76+z*4.27)+.021*s(x*5.7-z*3.8)+.017*s(x*17.55+z*6.1)*c(x*7.65-z*11.3);
  const shelf=.115*Math.sin(x*1.57+.5)*Math.cos(z*1.86)+.05*s(x*1.26-z*2.9);
  if(d<0)return -.035+Math.tanh(d*.51)*.64+noise+shelf*Math.min(1,-d);
  return -.035+d*.158+.45*Math.tanh(d)+noise+Math.min(1,d*.57)*(.27*s(x*.82-z*.61)+.153*s(z*1.2+x*.38)+.5*s(a*3.3+2.)*s(a*3.3+2.));
}

const loader=new T.TextureLoader();
async function map(name,color=false,repeat=1){
  const t=await loader.loadAsync('assets/'+name);
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=4;
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.setScalar(repeat);
  return t;
}
async function terrain(scene){
  const [sand,nsand,ao,leaf,nleaf,ao2]=await Promise.all(['river_small_rocks','forest_ground_04'].flatMap(a=>['color','normal','ao'].map((t,i)=>map(a+'/'+t+'.jpg',i===0))));
  const m=new T.MeshStandardMaterial({map:sand,normalMap:nsand,normalScale:new T.Vector2(.66,.66),roughness:.87});
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{leaves:{value:leaf},nLeaves:{value:nleaf},ao1:{value:ao},ao2:{value:ao2}});
    shader.vertexShader='varying vec3 land;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nland=position;');
    shader.fragmentShader='varying vec3 land;uniform sampler2D leaves,nLeaves,ao1,ao2;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      float b=smoothstep(-.13,.17,land.y);
      vec2 uv2=land.xz*.28;
      vec3 sandColor=texture2D(map,vMapUv).rgb;
      vec3 dirt=texture2D(leaves,uv2).rgb;
      vec3 groundColor=mix(sandColor*vec3(1.22,1.3,1.32),dirt*vec3(.64,.82,.49),b);
      float occ=mix(texture2D(ao1,vMapUv).r,texture2D(ao2,uv2).r,b);
      diffuseColor.rgb*=groundColor*pow(occ,1.6);`)
      .replace('#include <normal_fragment_maps>',`
        vec3 pert=mix(texture2D(normalMap,vNormalMapUv).xyz,texture2D(nLeaves,uv2).xyz,b)*2.-1.;
        normal=normalize(tbn*vec3(pert.xy*normalScale,pert.z));`);
  };
  const g=new T.PlaneGeometry(2,2,230,230);g.rotateX(-pi/2);const pos=g.attributes.position;
  const expand=t=>5.8*t+44*t**9;
  for(let i=0;i<pos.count;i++){
    const x=expand(pos.getX(i)),z=expand(pos.getZ(i));
    pos.setXYZ(i,x,ground(x,z),z);g.attributes.uv.setXY(i,x*.4,z*.4);
  }
  g.computeVertexNormals();
  const shape=new T.Mesh(g,m);shape.receiveShadow=true;scene.add(shape);
}
async function scan(name,plant=false){
  const [model,alpha]=await Promise.all([
    new GLTFLoader().loadAsync('assets/'+name+'/'+name+'.gltf'),
    plant?map(name+'/alpha.png'):null
  ]);
  if(alpha)alpha.flipY=false;
  const parts=[];
  model.scene.traverse(obj=>{
    if(!obj.isMesh)return;
    const g=obj.geometry.clone(),mat=obj.material;
    g.applyQuaternion(obj.quaternion);g.scale(obj.scale.x,obj.scale.y,obj.scale.z);
    g.computeBoundingBox();const box=g.boundingBox, mid=box.getCenter(new T.Vector3()),dim=box.getSize(new T.Vector3());
    g.translate(-mid.x,-box.min.y,-mid.z);
    mat.transparent=false;mat.depthWrite=true;
    if(plant){
      mat.alphaMap=alpha;mat.alphaTest=.43;mat.side=T.DoubleSide;
      mat.color.setRGB(.85,1.13,.74);
      mat.emissiveMap=mat.map;
      mat.emissive.setRGB(.061,.088,.013);
      mat.alphaTest=.31;
      mat.roughness=1;mat.metalness=0;
      mat.normalScale?.set(.45,.45);
    }else{
      mat.map.anisotropy=4;mat.roughness=.95;
      mat.normalScale?.set(.87,.87);
    }
    parts.push({g,mat,dim,copies:[]});
  });
  return parts;
}

// The baked triangle lists leave gaps in the vertex arrays. Compact only after the
// moss placements have sampled the original scan. No triangles change.
function compactScan(g){
  if(!g.index||g.index.count>=g.attributes.position.count*3)return;
  const attributes=Object.entries(g.attributes);
  if(attributes.some(([,a])=>a.isInterleavedBufferAttribute))return;
  const index=g.index.array;
  const remap=new Int32Array(g.attributes.position.count).fill(-1);
  let count=0;
  for(let i=0;i<index.length;i++){
    const src=index[i];
    if(remap[src]===-1)remap[src]=count++;
    index[i]=remap[src];
  }
  for(const [name,a] of attributes){
    const n=a.itemSize,values=new a.array.constructor(count*n);
    for(let i=0;i<remap.length;i++){
      const dst=remap[i];
      if(dst===-1)continue;
      for(let j=0;j<n;j++)values[dst*n+j]=a.array[i*n+j];
    }
    g.setAttribute(name,new T.BufferAttribute(values,n,a.normalized));
  }
  if(count<65536&&index.BYTES_PER_ELEMENT>2)g.setIndex(new T.Uint16BufferAttribute(index,1));
  g.computeBoundingBox();
  g.computeBoundingSphere();
}

function plantInstances(scene,parts){
  for(const part of parts){
    if(!part.copies.length)continue;
    compactScan(part.g);
    const batch=new T.InstancedMesh(part.g,part.mat,part.copies.length);
    part.copies.forEach(({matrix,tint},i)=>{batch.setMatrixAt(i,matrix);batch.setColorAt(i,tint)});
    batch.castShadow=true;batch.receiveShadow=true;batch.computeBoundingSphere();scene.add(batch);
  }
}

export async function landscape(scene){
  undergrowth(scene,ground,shoreRadius,{patchCount:52,leafCount:38});
  const [a,b,ferns,grass,shrubs,roots,stump,pebble,moss,nmoss,slate,log,tangle,twigs,tuft,clover]=await Promise.all([
    scan('rock_moss_set_01'),scan('rock_moss_set_02'),scan('fern_02',true),
    scan('grass_medium_01',true),scan('shrub_02',true),
    scan('pine_roots'),scan('tree_stump_02'),scan('rock_07'),
    map('mossy_rock/color.jpg',true),map('mossy_rock/normal.jpg'),
    scan('rock_09'),scan('dead_tree_trunk_02'),scan('root_cluster_01'),
    scan('dry_branches_medium_01'),scan('moss_01',true),scan('shrub_sorrel_01',true),terrain(scene)
  ]);
  const rand=rng(7509941),range=(lo,hi)=>lo+rand()*(hi-lo),one=v=>v[Math.floor(rand()*v.length)];
  const tmp=new T.Object3D();
  function place(q,x,z,w,yaw,burial=.08,sy=1,lean=0,groundY=ground(x,z),tone=1){
    const norm=w/Math.max(q.dim.z,q.dim.x,.58*q.dim.y);
    tmp.scale.set(norm,norm*sy,norm*range(.86,1.17));
    tmp.position.set(x,groundY-norm*sy*q.dim.y*burial,z);
    tmp.rotation.set(lean,yaw,lean*.41,'YXZ');tmp.updateMatrix();
    const tint=new T.Color(tone*range(.88,1.09),tone*range(.91,1.04),tone*range(.86,1.02));
    q.copies.push({matrix:tmp.matrix.clone(),tint});
    return norm*sy*q.dim.y;
  }
  const rock=[...a,...b];
  for(const q of rock){
    const mat=q.mat;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{bryophytes:{value:moss},nMoss:{value:nmoss}});
      shader.vertexShader='varying vec3 worldP,worldN;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        worldP=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
        worldN=normalize(mat3(modelMatrix*instanceMatrix)*normal);`);
      shader.fragmentShader='varying vec3 worldP,worldN;uniform sampler2D bryophytes,nMoss;\n'+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        vec3 weights=pow(abs(normalize(worldN)),vec3(4.));
        weights/=max(.001,dot(weights,vec3(1.)));
        vec3 uv=worldP*1.84;
        vec3 lichen=texture2D(bryophytes,uv.xz).rgb*weights.y+
          texture2D(bryophytes,uv.zy).rgb*weights.x+texture2D(bryophytes,uv.xy).rgb*weights.z;
        vec2 fineUV=uv.xy+uv.zy*vec2(.82,-.4);
        vec3 pores=texture2D(nMoss,fineUV*1.35).rgb-.5;
        float wet=1.-smoothstep(.005,.165,worldP.y-.037*pores.g);
        float spot=texture2D(bryophytes,uv.xz*.39+uv.y*.18).g;
        float growth=smoothstep(.02,.73,worldN.y+.92*spot-.26+pores.x*.43)*(1.-.95*wet);
        vec3 rock=diffuseColor.rgb;
        float grey=dot(rock,vec3(.22,.68,.1));
        rock=mix(rock,grey*vec3(1.,.97,.93),.61);
        rock*=vec3(.8,.84,.92)*(.79+.26*clamp(lichen.g*4.,.0,1.)+.83*pores.y);
        vec3 green=lichen*vec3(.47,.93,.35)*(.75+1.07*pores.x);
        diffuseColor.rgb=mix(rock,green,growth*.87);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.38,.48,.51),wet*wet);`)
        .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=normalize(normal+tbn*vec3(pores.xy*(.22+growth*.65),0.));`)
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.245,wet*.92);');
    };
  }
  // Low islands interrupt the waterline. Taller rocks sit farther up the banks.
  const boulders=[];
  function rockAt(x,z,w,sy=1,depth=.29,kind=rock){
    const q=one(kind);
    const h=place(q,x,z,w,turn*rand(),depth,sy,range(-.2,.2),ground(x,z),range(.7,1.2));
    boulders.push({x,z,r:w*.389,h:h*(1-depth)});
  }
  for(const v of [[-3.11,-2.26,2.11,1.04],[-2.1,-3.34,1.25,.81],[-1.71,-3.8,1.84,1.03],
    [.24,-4.12,1.3,.77],[1.74,-3.53,1.64,.9],[2.94,-2.62,1.47,.68],[-3.66,.42,1.85,1.21],
    [3.87,.95,2.16,.77],[2.71,2.4,1.64,.91],[-2.42,3.26,1.42,.83]])rockAt(...v);
  for(let i=0;i<29;i++){
    const a=turn*rand(),r=shoreRadius(a)+range(-.34,1.03);
    rockAt(s(a)*r,-c(a)*r,range(.37,1.06),range(.54,1.22),range(.17,.52),b);
  }
  for(let i=0;i<30;i++){
    const a=turn*rand(),r=shoreRadius(a)+range(1.66,4.35);
    rockAt(s(a)*r,-c(a)*r,range(1.06,3.38),range(.74,1.36),.59);
  }
  for(const [x,z,w,v] of [[-2.41,-1.4,.68,.92],[2.02,-2.07,1.05,.78],[1.42,-2.38,1.18,.74],
    [-2.47,-1.97,1.21,.78],[2.69,.04,.76,1.06],[-2.01,1.95,.67,.91],[1.64,2.51,.86,.91]])rockAt(x,z,w,v,.29,b);

  // Varied stone sizes collect in bars in the shallows, leaving cuts between them.
  for(let i=0;i<33;i++){
    const a=turn*rand(),r=shoreRadius(a)-range(.08,.79);
    for(let j=0;j<14;j++){
      const d=r+range(-.22,.25),theta=a+range(-.17,.17);
      const x=s(theta)*d,z=-c(theta)*d;
      const w=.056+rand()**2*range(.24,.68);
      const stone=rand()<.38?slate[0]:pebble[0];
      place(stone,x,z,w,a+range(-1.5,1.5),range(.16,.48),range(.76,1.46),range(-.38,.38),ground(x,z),range(.34,1.03));
    }
  }
  for(let i=0;i<389;i++){
    const a=turn*rand(),r=3.75*Math.sqrt(rand()),x=r*s(a),z=r*c(a);
    const w=.042+rand()**3*(.165+.108*r/3.75);
    place(i%2?slate[0]:pebble[0],x,z,w,rand()*turn,.26,range(.85,1.52),range(-.28,.28),ground(x,z),range(.52,1.36));
  }
  // Decaying logs anchor the sweeping banks, offset from the open channel.
  for(const [x,z,w,yaw,h,lean] of [
    [.88,-3.72,3.1,.23,.27,-.08],[-3.63,-.56,3.36,1.21,.21,.21],
    [2.04,3.4,3.28,.66,.26,-.39],[3.56,-.88,2.75,1.21,.13,.12]
  ])place(log[0],x,z,w,yaw,.36,.92,lean,h-.051,.73);
  for(const [x,z,w,yaw] of [[-2.65,-2.5,2.08,.95],[3.05,-1.65,2.71,-1.1],
    [-1.37,3.36,2.7,2.34],[1.65,-3.3,1.8,1.8],[-3.65,1.25,1.93,.22]]){
    place(tangle[0],x,z,w*.93,yaw,.43,.97,.14,ground(x,z),.53);
  }
  for(let i=0;i<20;i++){
    const a=turn*rand(),d=shoreRadius(a)+range(.12,.71);
    place(one(twigs),s(a)*d,-c(a)*d,range(.54,1.26),turn*rand(),.2,1.12,range(-.24,.24));
  }
  for(const ang of [-.51,1.24,2.84,4.21,4.93,.28]){
    const r=shoreRadius(ang)+.57;
    place(one(roots),r*s(ang),-r*c(ang),range(1.28,1.7),-ang+1.77,.93,1.41,-.09);
  }
  for(const a of [-.91,.57,2.38,3.69]){
    const r=shoreRadius(a)+1.46;
    place(stump[0],s(a)*r,-c(a)*r,range(1.16,1.84),a,.25,1.65,.016);
  }
  for(let j=0;j<89;j++){
    const ang=rand()*turn,r=shoreRadius(ang)+range(.23,2.9);
    const x=s(ang)*r,z=-c(ang)*r;
    const w=range(.45,1.06);
    if(j%2===1)place(one(shrubs),x,z,w*1.13,rand()*turn,.125,range(.84,1.19),.1,ground(x,z),range(.85,1.29));
    place(one(ferns),x+range(-.21,.21),z+range(-.19,.19),w,rand()*turn,.04,1.23);
  }
  for(let i=0;i<116;i++){
    const ang=turn*rand(),r=shoreRadius(ang)+range(.06,.68),x=r*s(ang),z=-r*c(ang);
    for(let j=0;j<4;j++){
      place(one(grass),x+range(-.26,.26),z+range(-.24,.24),range(.135,.37),rand()*turn,.1,range(.73,1.33));
    }
    if(i%3===1)place(one(ferns),x,z,range(.47,.81),rand()*turn,.06,1.1);
  }
  // Plant ferns in crevices along the shoulders of the larger rocks.
  for(const rock of boulders){
    if(rock.h<.35||Math.hypot(rock.x,rock.z)<3.1)continue;
    const angle=Math.atan2(rock.z,rock.x);
    for(const side of [-1,1]){
      const a=angle+side*range(1.55,2.36);
      const x=rock.x+rock.r*c(a),z=rock.z+rock.r*s(a);
      const y=ground(x,z);
      if(y<-.11)continue;
      const w=range(.62,1.15);
      place(one(ferns),x,z,w,rand()*turn,.11,range(1.1,1.6),-.15,Math.max(y,-.04),range(.97,1.64));
      place(one(grass),x-.12*c(angle),z-.12*s(angle),range(.28,.65),rand()*turn,.1,1.6,0,Math.max(y,-.04),1.48);
    }
  }
  for(let i=0;i<73;i++){
    const a=turn*rand(),r=shoreRadius(a)+range(1.05,4.7);
    place(one(shrubs),s(a)*r,-c(a)*r,range(.87,1.97),rand()*turn,.12,.99,.03,undefined,range(.87,1.32));
  }
  // Young ferns follow the moister rim below the larger plants.
  for(let i=0;i<53;i++){
    const a=turn*rand(),r=shoreRadius(a)+range(.13,.9);
    const x=r*s(a),z=-r*c(a);
    place(one(ferns),x,z,range(.41,1.08),rand()*turn,.07,range(.99,1.41),-.15,ground(x,z),range(1.02,1.56));
    place(one(grass),x-.19*s(a),z+.19*c(a),range(.14,.58),rand()*turn,.12,1.6,-.15,undefined,1.39);
  }
  // Grow tufted moss and tiny sorrel patches on upward-facing ledges.
  const v=new T.Vector3(),n=new T.Vector3();
  for(const q of [...rock,...log,...tangle]){
    const {position,normal}=q.g.attributes;
    for(const instance of q.copies){
      const m=instance.matrix;
      const width=q.dim.x*Math.hypot(m.elements[0],m.elements[1],m.elements[2]);
      const p=new T.Vector3().setFromMatrixPosition(m);
      if(p.length()>5.65)continue;
      const count=Math.min(2600,Math.floor(width*width*522));
      for(let i=0;i<count;i++){
        const j=(rand()*position.count)|0;
        n.fromBufferAttribute(normal,j).transformDirection(m);
        if(n.y<.41)continue;
        v.fromBufferAttribute(position,j).applyMatrix4(m);
        if(v.y<.052||v.y<ground(v.x,v.z))continue;
        const cluster=c(11*v.x+8*v.z)+.74*s(6*v.z-10*v.y+v.x)+.34*s(33*v.x+v.y*27-v.z*11);
        if(cluster<-.26)continue;
        const cover=rand()<.041&&cluster>.75;
        place(one(cover?clover:tuft),v.x,v.z,cover?range(.082,.16):range(.032,.082),rand()*turn,.21,range(.55,.96),.42*n.z,v.y,range(.57,1.13));
      }
    }
  }
  for(let i=0;i<45;i++){
    const a=turn*rand(),r=shoreRadius(a)+range(.05,.65);
    for(let j=0;j<12;j++){
      const x=r*s(a)+range(-.19,.19),z=-r*c(a)+range(-.19,.19);
      place(one(clover),x,z,range(.076,.174),turn*rand(),.085,range(.6,1.27),.09);
    }
  }
  // Layer the exposed ledges and the gap beneath the fallen log.
  for(const [x,z,r] of [[-2.32,-2.5,.63],[-2.89,-2.03,.52],[-1.67,-3.1,.66],[-3.29,-1.58,.73],[.32,-3.28,.53],[1.9,-2.64,.46],[2.84,1.49,.74],[-2.5,2.77,.64]]){
    for(let j=0;j<8;j++){
      const dx=x+range(-.34,.34),dz=z+range(-.31,.31);
      const h=ground(dx,dz);
      if(h<-.2)continue;
      const y=Math.max(-.043,h);
      if(j<3)place(one(b),dx,dz,r*range(.52,1.36),turn*rand(),.26,range(.86,1.33),range(-.31,.31),y,.86);
      else place(one(ferns),dx,dz,r*range(.79,1.68),turn*rand(),.08,range(1.16,1.82),range(-.2,.19),y,range(1.33,2.54));
    }
  }
  plantInstances(scene,[...rock,...ferns,...grass,...shrubs,...roots,...stump,...pebble,...slate,...log,...tangle,...twigs,...tuft,...clover]);
}
