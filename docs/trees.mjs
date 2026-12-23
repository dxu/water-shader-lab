import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as THREE from 'three';

const TAU = Math.PI * 2;
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

function random(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function builder() {
  return {positions: [], uvs: [], colors: [], indices: [], ranges: []};
}

function vertex(mesh, point, u, v, color) {
  mesh.positions.push(point.x, point.y, point.z);
  mesh.uvs.push(u, v);
  mesh.colors.push(color.r, color.g, color.b);
}

// Branches are built in ascending order. Remember their contiguous index
// spans so both cameras can omit whole sections without rebuilding a mesh.
function endBranch(mesh) {
  const previous = mesh.ranges.at(-1);
  const start = previous?.end ?? 0;
  const first = previous?.nextVertex ?? 0;
  const nextVertex = mesh.positions.length / 3;
  if (nextVertex === first) return;
  const bounds = new THREE.Box3();
  const point = new THREE.Vector3();
  for (let i = first; i < nextVertex; i++) {
    bounds.expandByPoint(point.fromArray(mesh.positions, i * 3));
  }
  mesh.ranges.push({start, end: mesh.indices.length, nextVertex, bounds});
}

function geometry(mesh) {
  const result = new THREE.BufferGeometry();
  result.setAttribute('position', new THREE.Float32BufferAttribute(mesh.positions, 3));
  result.setAttribute('uv', new THREE.Float32BufferAttribute(mesh.uvs, 2));
  result.setAttribute('color', new THREE.Float32BufferAttribute(mesh.colors, 3));
  result.setIndex(mesh.indices);
  result.computeVertexNormals();
  result.computeBoundingSphere();
  result.userData.branches = mesh.ranges;
  return result;
}

// A fluted tapered branch with continuous bark UVs and curved growth.
function tube(mesh, points, radii, sides, rand, root = false) {
  const first = mesh.positions.length / 3;
  let along = rand() * 6.7;
  const lobes = Array.from({length: sides}, () => rand() * 2 - 1);
  const phase = rand() * TAU;
  const color = new THREE.Color();
  const initialDirection = points[1].clone().sub(points[0]).normalize();
  const reference = Math.abs(initialDirection.y) > .85 ? vector(1, 0, 0) : vector(0, 1, 0);
  for (let i = 0; i < points.length; i++) {
    if (i) along += points[i].distanceTo(points[i - 1]) * 1.28;
    const tangent = points[Math.min(i + 1, points.length - 1)].clone()
      .sub(points[Math.max(i - 1, 0)]).normalize();
    const normal = new THREE.Vector3().crossVectors(tangent, reference).normalize();
    const binormal = new THREE.Vector3().crossVectors(tangent, normal).normalize();
    const radius = radii[i];
    const moss = root ? Math.max(0, 1 - points[i].y * .8) : 0;
    for (let j = 0; j <= sides; j++) {
      const angle = j * TAU / sides;
      const flare = radius * (1 + lobes[j % sides] * (.10 + .16 * moss) + .055 * Math.sin(5 * angle + phase + i * .35));
      const p = points[i].clone().addScaledVector(normal, Math.cos(angle) * flare).addScaledVector(binormal, Math.sin(angle) * flare);
      const tint = .75 + .13 * lobes[j % sides] + .1 * rand();
      color.setRGB(tint * (1 - moss * .20), tint * (1 - moss * .03), tint * (1 - moss * .24));
      vertex(mesh, p, j / sides * Math.max(.4, radii[0] * TAU * 1.28), along, color);
      if (i && j) {
        const a = first + (i - 1) * (sides + 1) + j - 1;
        const b = a + sides + 1;
        mesh.indices.push(a, a + 1, b, a + 1, b + 1, b);
      }
    }
  }
}

// Every leaf is a slightly folded surface with its own spatial orientation.
// The scanned atlas supplies venation, blemishes and exact outlines.
const leafRects = [
  [12, 15, 153, 423], [166, 16, 348, 405], [366, 24, 500, 386],
  [525, 43, 669, 370], [707, 9, 840, 427], [218, 580, 368, 1018],
];
function leaf(mesh, pos, direction, length, rand, detail) {
  const rect = leafRects[Math.floor(rand() * leafRects.length)];
  const halfWidth = length * (.193 + .067 * rand());
  const d = direction.clone().normalize();
  const across = vector(0, 1, 0).cross(d).normalize();
  across.applyAxisAngle(d, (rand() - .5) * 2.3);
  const up = d.clone().cross(across);
  const bend = .07 + rand() * .13;
  const shade = .62 + rand() * .36;
  const c = new THREE.Color().setRGB(shade * (.94 + rand() * .11), shade, shade * (.86 + rand() * .14));
  const first = mesh.positions.length / 3;
  const rows = detail ? 3 : 1;
  const columns = detail ? 3 : 2;
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const center = pos.clone().addScaledVector(d, length * t)
      .addScaledVector(up, length * (Math.sin(Math.PI*t)*bend - .13*t*t));
    const v = 1 - (rect[3] + (rect[1] - rect[3]) * t) / 1024;
    for (let k = 0; k < columns; k++) {
      const side = k/(columns-1)*2-1;
      const p = center.clone().addScaledVector(across, halfWidth * side)
        .addScaledVector(up, -.065 * Math.abs(side) * length);
      vertex(mesh, p, (rect[0] + (rect[2]-rect[0]) * k /(columns-1)) / 1024, v, c);
      if (j && k) {
        const a = first + (j-1)*columns+k-1, b = a+columns;
        mesh.indices.push(a,a+1,b,a+1,b+1,b);
      }
    }
  }
}

async function fir(loader,name){
  const path='assets/woodland/'+name;
  const [gltf,map,normalMap]=await Promise.all([new GLTFLoader().loadAsync(path+'.gltf'),
    loader.loadAsync(path+'-albedo.jpg'),loader.loadAsync(path+'-normal.jpg')]);
  map.colorSpace=THREE.SRGBColorSpace;
  map.flipY=normalMap.flipY=false;
  for(const tex of [map,normalMap]){
    tex.anisotropy=8;
    tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  }
  const geometry=gltf.scene.children[0].geometry;
  const material=new THREE.MeshStandardMaterial({map,normalMap,roughness:.9,
    color:0xbcc7b5,normalScale:new THREE.Vector2(1.1,1.1)});
  return {geometry,material};
}

// Fit the branches to a measured centerline through the source trunk.
function fitTrunk(g,height,curve) {
  const p=g.attributes.position;
  const rows=40,axis=Array.from({length:rows+1},()=>vector(0,0,0));
  const maxY=g.boundingBox.max.y;
  for(let i=0;i<p.count;i++){
    const row=axis[Math.max(0,Math.round(rows*p.getY(i)/maxY))];
    row.x+=p.getX(i);row.z+=p.getZ(i);row.y++;
  }
  axis.forEach((v,j)=>v.y>0?v.divideScalar(v.y):v.copy(axis[j-1]));
  for(let i=0;i<p.count;i++){
    const t=Math.max(0,p.getY(i)/maxY);
    const row=t*rows;
    const center=axis[Math.floor(row)].clone().lerp(axis[Math.ceil(row)],row%1);
    const q=curve(t);
    const stretch=1.35+.33*(1.-t);
    const root=1.-THREE.MathUtils.smoothstep(p.getY(i),0,.25);
    p.setXYZ(i,q.x+(p.getX(i)-center.x)*stretch,t*height-root*.95,q.z+(p.getZ(i)-center.z)*stretch);
  }
  g.computeVertexNormals();
  g.computeBoundingBox();g.computeBoundingSphere();
  // Reuse branch visibility for vertical sections of the high-detail scans.
  // Sort after computing normals. Include every vertex of crossing triangles
  // in each section's bounds so clipping never shortens a visible trunk.
  const sections=Array.from({length:24},()=>({indices:[],bounds:new THREE.Box3()}));
  const point=vector(0,0,0);
  const index=g.index.array;
  const low=g.boundingBox.min.y,scale=sections.length/(g.boundingBox.max.y-low);
  for(let i=0;i<index.length;i+=3){
    const section=sections[Math.min(sections.length-1,Math.floor((p.getY(index[i])-low)*scale))];
    for(let j=i;j<i+3;j++){
      section.indices.push(index[j]);
      section.bounds.expandByPoint(point.fromBufferAttribute(p,index[j]));
    }
  }
  const ranges=g.userData.branches=[];
  let start=0;
  for(const {indices,bounds} of sections){
    if(!indices.length)continue;
    index.set(indices,start);
    ranges.push({start,end:start+indices.length,bounds});
    start+=indices.length;
  }
}

function treeModel(seed, detail, shrub, scan) {
  const rand = random(seed);
  const bark = builder(), foliage = builder();
  const height = shrub ? 4.0 + rand() * 1.7 : 9.4 + rand() * 2.0;
  const radius = shrub ? .10 + rand()*.09 : .29 + rand() * .19;
  const lean = vector((rand()-.5)*1.0, 0, (rand()-.5)*.8);
  const trunkAt = t => vector(lean.x*t*t + Math.sin(t*4.2)*.15, t*height, lean.z*t*t + Math.sin(t*6.1)*.11);
  if(scan){
    fitTrunk(scan.geometry,height,trunkAt);
  }else{
    const trunk=Array.from({length:19},(_,i)=>trunkAt(i/18));
    const radii=trunk.map((_,i)=>radius*(Math.pow(1-i/19,1.16)+(i<3?.65*Math.exp(-i*1.1):0)));
    trunk.unshift(trunk[0].clone().setY(-1.35));
    radii.unshift(radii[0]*1.21);
    tube(bark,trunk,radii,12,rand,true);
    endBranch(bark);
  }
  const limbs = shrub ? 12 : detail ? 24 : 17;
  for (let i = 0; i < limbs; i++) {
    const t = (shrub ? .12 : .17) + i / limbs * .73 + rand() * .04;
    const a = i * 2.399 + rand()*1.1;
    const outward = vector(Math.cos(a), 0, Math.sin(a));
    const side = vector(-Math.sin(a), 0, Math.cos(a));
    const base = trunkAt(t);
    const length = (1.25 + 3.2 * Math.sin(Math.PI * (t - .075))) * (.8 + rand() * .55) * (shrub ? .68 : 1);
    const rise = .12 + rand() * 1.15 - (1-t) * .53;
    const bend = .25 + rand() * .42;
    const sag = .45 + (1-t) * .75;
    const limbAt = s => base.clone().addScaledVector(outward, length*s).addScaledVector(side, Math.sin(s*2.5)*bend).add(vector(0, (rise+sag)*s - sag*s*s, 0));
    const branchRadius = radius * (.47 - t*.28) * (.85 + rand()*.35);
    tube(bark, Array.from({length: 7}, (_, k) => limbAt(k/6)),
      [1,.86,.67,.48,.31,.16,.035].map(v => v*branchRadius), detail ? 10 : 7, rand);

    const forks = detail ? 8 : 6;
    for (let j = 0; j < forks; j++) {
      const f = .28 + j/forks * .69;
      const start = limbAt(f);
      const forkDirection = outward.clone().multiplyScalar(.28 + rand()*.65).addScaledVector(side, (j%2 ? -1 : 1)*(.73 + rand()*.55)).normalize();
      const reach = (.82 + 1.1*rand()) * (1.18 - .44*f);
      const end = start.clone().addScaledVector(forkDirection, reach).add(vector(0,-.32+rand()*.66,0));
      const between = start.clone().lerp(end,.48).add(vector(0,-.08,0));
      tube(bark, [start, between, end], [branchRadius*.35, branchRadius*.16, .005], detail ? 7 : 5, rand);
      const sprays = detail ? 7 : 5;
      for (let k = 0; k < sprays; k++) {
        const attach = start.clone().lerp(end,.27+k/sprays*.73);
        const az = a + (k*2.4 + rand()*.7);
        const sprayDirection = vector(Math.cos(az), -.42 + rand()*.65, Math.sin(az));
        const sprayLength = .34 + rand()*.51;
        const tip = attach.clone().addScaledVector(sprayDirection, sprayLength);
        if (detail) tube(bark, [attach, tip], [.008,.002], 5, rand);
        const leaves = detail ? 8 : 6;
        for (let n = 0; n < leaves; n++) {
          const frac = .20 + n/leaves*.82;
          const p = attach.clone().lerp(tip, frac);
          const theta = az + (n%2 ? 1 : -1) * (1.0 + rand()*.7);
          const d = vector(Math.cos(theta), -.32 + rand()*.70, Math.sin(theta));
          leaf(foliage, p, d, (.16 + rand()*.095)*(1.08-frac*.19)*(detail ? .9 : 1.24), rand, detail);
        }
      }
    }
    endBranch(bark);
    endBranch(foliage);
  }
  return { bark: geometry(bark), foliage: geometry(foliage) };
}

export async function addTrees(scene, ground) {
  const loader = new THREE.TextureLoader();
  const [barkMap,normalMap,leafMap,...scans]=await Promise.all([
    ...['bark_diff.jpg','bark_nor_gl.jpg','leaf.jpg'].map(file=>loader.loadAsync('assets/woodland/'+file)),
    fir(loader,'fir-a'),fir(loader,'fir-b')
  ]);
  barkMap.colorSpace = leafMap.colorSpace = THREE.SRGBColorSpace;
  for (const texture of [barkMap, normalMap, leafMap]) texture.anisotropy = 8;
  barkMap.wrapS = barkMap.wrapT = normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  const alpha = leafSilhouette(leafMap);

  const barkMat = new THREE.MeshStandardMaterial({map: barkMap, normalMap, normalScale: new THREE.Vector2(1.45,1.45), vertexColors:true, roughness:.91});
  const leafMat = new THREE.MeshStandardMaterial({map:leafMap, alphaMap:alpha, alphaTest:.45, side:THREE.DoubleSide,
    vertexColors:true, roughness:.78, color:0xe3f0cb, emissiveMap:leafMap, emissive:0x94ae64, emissiveIntensity:.09});
  const rand = random(79812);
  const models = Array.from({length:7}, (_,i) => treeModel(14239+i*734, i < 2, i >= 5, scans[i]));
  const placements = models.map(() => []);
  const put = (model,x,z,scale,stretch=1,angle=rand()*TAU,shadow=false) => {
    placements[model].push({x,z,scale,stretch,angle,shadow});
  };

  // Asymmetric old trees around the clearing. The northwest gap admits the sun.
  put(0, 3.9, -3.6, 1.12, 1.02, .88, true);
  put(1, -4.9, -.5, 1.09, 1.04, 2.1, true);
  put(0, 1.1, 5.25, 1.10, .95, 4.65, true);
  put(1, -2.8, -6.0, .89, 1.16, -.4, false);
  put(1, 5.45, 1.5, .93, 1.14, -.8, true);

  // Irregular depth bands of mature woodland. A clustered distribution creates
  // gaps, overlapping crowns and parallax at both low and elevated camera angles.
  const rings = [{r:7.4,n:16}, {r:11.5,n:24}, {r:17,n:32}, {r:23,n:36}, {r:31,n:42}];
  for (let row=0; row<rings.length; row++) {
    const {r,n} = rings[row];
    for(let i=0;i<n;i++) {
      const a = TAU*(i+.34*row+(rand()-.5)*.75)/n;
      if (row===0 && a>3.75 && a<4.20) continue;
      const distance = r+(rand()-.5)*(row===0?1.9:4.1);
      const x = Math.cos(a)*distance, z = Math.sin(a)*distance;
      const scale = .68+rand()*.54;
      put(2+Math.floor(rand()*3), x,z,scale,.92+rand()*.34);
    }
  }

  // Smaller woodland growth between the larger trees raises green silhouettes
  // towards the shore without obscuring the rock and root work near the water.
  for(let i=0;i<65;i++) {
    const a = i*2.399963 + rand()*.35;
    const d = 5.7 + rand()*21.0;
    if (d < 8.2 && Math.sin(a)<-.75 && Math.cos(a)<-.25) continue;
    put(5+Math.floor(rand()*2), Math.cos(a)*d, Math.sin(a)*d, .55+rand()*.58, .63+rand()*.44);
  }

  const forest = new THREE.Group();
  forest.name = 'Woodland trunks and leaves';
  const dummy = new THREE.Object3D();
  models.forEach((model,index) => {
    // Give each of the five foreground trees its own visible branch range.
    // Their crowns fill very different parts of each camera's view.
    const batches = index < 2
      // Preserve shadow-first placement order for the seeded transforms.
      ? placements[index].toSorted((a,b) => Number(b.shadow)-Number(a.shadow)).map(p => [p])
      : Array.from({length: 16}, (_, sector) => placements[index].filter(p =>
        Math.floor(((Math.atan2(p.z,p.x) + Math.PI) % TAU) / (TAU/8)) +
          (Math.hypot(p.x,p.z)>14 ? 8 : 0) === sector));
    // Retain seeded placement order when combining the non-shadow sectors.
    // Per-view culling now happens per tree rather than per sector.
    for (const batch of index<2?batches:[batches.flat()]) {
      if(!batch.length) continue;
      const shadow = batch[0].shadow;
      const trunks = new THREE.InstancedMesh(model.bark,barkMat,batch.length);
      const crowns = new THREE.InstancedMesh(model.foliage,leafMat,batch.length);
      const scan=scans[index];
      const base=scan?new THREE.InstancedMesh(scan.geometry,scan.material,batch.length):null;
      if(base){base.castShadow=shadow;base.receiveShadow=true;}
      trunks.castShadow = crowns.castShadow = shadow;
      trunks.receiveShadow = crowns.receiveShadow = true;
      batch.forEach((p,i) => {
        dummy.position.set(p.x, ground(p.x,p.z)-.08, p.z);
        dummy.rotation.set((rand()-.5)*.10,p.angle,(rand()-.5)*.10);
        dummy.scale.set(p.scale,p.scale*p.stretch,p.scale);
        dummy.updateMatrix();
        trunks.setMatrixAt(i,dummy.matrix);
        base?.setMatrixAt(i,dummy.matrix);
        crowns.setMatrixAt(i,dummy.matrix);
        const warmth = rand();
        crowns.setColorAt(i,new THREE.Color().setRGB(.69+.27*warmth, .76+.24*rand(), .62+.28*rand()));
        trunks.setColorAt(i,new THREE.Color().setRGB(.9+.1*rand(),.9+.1*rand(),.88+.1*rand()));
      });
      trunks.computeBoundingSphere();
      crowns.computeBoundingSphere();
      forest.add(trunks,crowns);
      if(base){base.computeBoundingSphere();forest.add(base);}
    }
  });
  scene.add(forest);
  return forest;
}

// The photograph has a black background. A dedicated silhouette preserves dark
// leaf tissue and prevents thin, translucent-looking leaf edges.
function leafSilhouette(texture) {
  const source = texture.image;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d', {willReadFrequently:true});
  context.drawImage(source, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
  const mask = context.createImageData(canvas.width, canvas.height);
  const {data} = pixels;
  for(let i = 0; i < data.length; i += 4) {
    const value = Math.max(data[i],data[i+1],data[i+2]);
    const visible = value > 30;
    const alpha = visible ? 255 : 0;
    mask.data[i] = mask.data[i+1] = mask.data[i+2] = alpha;
    mask.data[i+3] = 255;
    if(!visible){
      data[i] = 82;
      data[i+1] = 96;
      data[i+2] = 35;
    }
  }
  context.putImageData(pixels,0,0);
  texture.image = canvas;
  texture.needsUpdate = true;
  const silhouette = document.createElement('canvas');
  silhouette.width = canvas.width;
  silhouette.height = canvas.height;
  silhouette.getContext('2d').putImageData(mask,0,0);
  const alpha = new THREE.CanvasTexture(silhouette);
  alpha.anisotropy = texture.anisotropy;
  return alpha;
}
