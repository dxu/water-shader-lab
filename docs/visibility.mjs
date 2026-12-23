import * as T from 'three';

// One instanced draw used to cover every copy of a model around the pond.
// The camera and its reflection each get a compact list of visible copies.
// Preserve the full set for the initial shadow map and skylight bake.
export function landscapeViews(scene,ball){
  // Layer 0 contains the complete scene. The two extra layers let a still
  // camera redraw the ball and wind-animated plants over the solid scenery.
  scene.updateMatrixWorld(true);
  const batches=[];
  scene.traverse(mesh=>{
    if(mesh.isLight){mesh.layers.enable(1);mesh.layers.enable(2)}
    if(!mesh.isMesh||!mesh.visible)return;
    mesh.layers.enable(mesh===ball||mesh.material.alphaMap?2:1);
    const branches=mesh.geometry.userData.branches;
    if(!mesh.isInstancedMesh||mesh.count<2&&!branches)return;
    // Meshes sharing a tree model need independent ranges, but can still
    // share all static vertex and index buffers on the GPU.
    if(branches){
      const model=mesh.geometry;
      const part=new T.BufferGeometry();
      for(const [name,attribute] of Object.entries(model.attributes))part.setAttribute(name,attribute);
      part.setIndex(model.index);
      part.boundingSphere=model.boundingSphere;
      mesh.geometry=part;
    }
    const limbs=branches&&new Float32Array(mesh.count*branches.length*6);
    const bounds=new Float32Array(mesh.count*6);
    const local=new T.Matrix4(),box=new T.Box3();
    const {geometry,instanceMatrix,instanceColor}=mesh;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,local);
      local.premultiply(mesh.matrixWorld);
      // Leaves move by at most 1.43 * .008 m in the breeze shader.
      box.copy(geometry.boundingBox).applyMatrix4(local).expandByScalar(.014);
      box.min.toArray(bounds,i*6);box.max.toArray(bounds,i*6+3);
      if(branches)for(let b=0;b<branches.length;b++){
        const j=(i*branches.length+b)*6;
        box.copy(branches[b].bounds).applyMatrix4(local).expandByScalar(.014);
        box.min.toArray(limbs,j);box.max.toArray(limbs,j+3);
      }
    }
    const full={matrix:instanceMatrix,color:instanceColor,count:mesh.count,start:0,end:Infinity};
    const makeView=()=>({
      matrix:instanceMatrix.clone().setUsage(T.DynamicDrawUsage),
      color:instanceColor?.clone().setUsage(T.DynamicDrawUsage)??null,
      ids:new Int32Array(mesh.count).fill(-1),count:0
    });
    batches.push({mesh,full,bounds,branches,limbs,views:[makeView(),makeView()]});
  });
  const frustum=new T.Frustum(),matrix=new T.Matrix4();
  const previous=[new T.Matrix4(),new T.Matrix4()];
  return function select(camera,view,all=false){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const update=!all&&!matrix.equals(previous[view]);
    if(update){
      previous[view].copy(matrix);
      frustum.setFromProjectionMatrix(matrix);
    }
    for(const batch of batches){
      const {mesh,full,views}=batch;
      const list=all?full:views[view];
      if(update)collect(batch,list,frustum.planes);
      if(batch.branches)mesh.geometry.setDrawRange(list.start,list.end-list.start);
      mesh.visible=list.count>0;
      mesh.count=list.count;
      mesh.instanceMatrix=list.matrix;
      mesh.instanceColor=list.color;
    }
    return all||update;
  };
}

// The positive corner is the last point to cross each clip plane. Retain
// straddling objects and keep the original order of the surviving instances.
function intersects(bounds,j,planes){
  for(let k=0;k<6;k++){
    const {normal:n,constant}=planes[k];
    const x=bounds[n.x<0?j:j+3],y=bounds[n.y<0?j+1:j+4],z=bounds[n.z<0?j+2:j+5];
    if(n.x*x+n.y*y+n.z*z+constant<0)return false;
  }
  return true;
}

function collect({bounds,full,branches,limbs},list,planes){
  let count=0,changed=false;
  let start=Infinity,end=0;
  for(let i=0,j=0;i<full.count;i++,j+=6){
    if(!intersects(bounds,j,planes))continue;
    if(branches){
      // One draw for the union of ranges. Keep the entire intervening span
      // even if some middle branches also miss the frustum.
      const length=branches.length,base=i*length;
      let first=0,last=length-1;
      while(first<length&&!intersects(limbs,(base+first)*6,planes))first++;
      if(first===length)continue;
      while(last>first&&!intersects(limbs,(base+last)*6,planes))last--;
      start=Math.min(start,branches[first].start);
      end=Math.max(end,branches[last].end);
    }
    if(list.ids[count]!==i){
      list.ids[count]=i;
      const dst=list.matrix.array,src=full.matrix.array;
      for(let k=0;k<16;k++)dst[count*16+k]=src[i*16+k];
      if(list.color)for(let k=0;k<3;k++)list.color.array[count*3+k]=full.color.array[i*3+k];
      changed=true;
    }
    count++;
  }
  list.start=count?start:0;list.end=end;
  list.count=count;
  if(changed){
    list.matrix.needsUpdate=true;
    if(list.color)list.color.needsUpdate=true;
  }
}
