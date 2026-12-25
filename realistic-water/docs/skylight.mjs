import * as T from 'three';

// Take depth photographs looking in from a hemisphere around the bank.
// A 3D grid records how much open sky reaches each patch of the clearing.
// Freeze this once, so dark crevices stay fixed in both camera views.
export function bakeSkylight(renderer,scene,ball,breeze){
  const cameras=16,side=4,cell=448,dim=side*cell;
  const atlas=new T.WebGLRenderTarget(dim,dim,{depthTexture:new T.DepthTexture(dim,dim,T.UnsignedIntType)});
  const camera=new T.OrthographicCamera(-9,9,9,-9,.1,36.1);
  const center=new T.Vector3(0,1.2,0);
  const matrices=[], saved=[], mats=new Map();
  const background=scene.background;
  const shadow=renderer.shadowMap.enabled;
  scene.background=null;
  renderer.shadowMap.enabled=false;
  renderer.autoClear=false;
  renderer.setRenderTarget(atlas);renderer.clear();
  const materials=new Set();
  scene.updateMatrixWorld(true);
  scene.traverse(o=>{
    if(!o.isMesh || o===ball)return;
    const mat=o.material;
    materials.add(mat);
    saved.push([o,mat,o.visible]);
    if(!o.castShadow&&o.isInstancedMesh){o.visible=false;return}
    if(!mats.has(mat))mats.set(mat,new T.MeshBasicMaterial({
      side:T.DoubleSide,alphaMap:mat.alphaMap,alphaTest:mat.alphaTest,colorWrite:false
    }));
    o.material=mats.get(mat);
  });
  ball.visible=false;
  for(let i=0;i<cameras;i++){
    const v=(i+.6)/cameras, r=Math.sqrt(1-v*v), a=i*2.39996323;
    camera.position.set(r*Math.sin(a),v,r*Math.cos(a)).multiplyScalar(18).add(center);
    camera.lookAt(center);camera.updateMatrixWorld();
    matrices.push(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    atlas.viewport.set((i%side)*cell,Math.floor(i/side)*cell,cell,cell);
    renderer.setRenderTarget(atlas);renderer.render(scene,camera);
  }
  for(const [obj,m,visible] of saved){obj.material=m;obj.visible=visible}
  for(const m of mats.values())m.dispose();
  ball.visible=true;scene.background=background;
  renderer.autoClear=true;renderer.shadowMap.enabled=shadow;
  const grid=new T.WebGLRenderTarget(1920,1920,{format:T.RedFormat,depthBuffer:false});
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{hemisphere:{value:matrices},zMap:{value:atlas.depthTexture}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
    uniform sampler2D zMap;
    uniform mat4 hemisphere[16];
    void main(){
      vec2 layer=floor(gl_FragCoord.xy/240.);
      float z=layer.x+8.*layer.y;
      vec3 p=vec3((fract(gl_FragCoord.x/240.)-.5)*14.,z*.067-.94,(fract(gl_FragCoord.y/240.)-.5)*14.);
      float openness=0.;
      for(int i=0;i<16;i++){
        vec3 samplePoint=(hemisphere[i]*vec4(p,1.)).xyz*.5+.5;
        vec2 tile=vec2(float(i%4),float(i/4));
        float depth=texture2D(zMap,(tile+clamp(samplePoint.xy,.002,.998))*.25).r;
        float cover=(samplePoint.z-depth)*36.;
        openness+=1.-smoothstep(.012,.091,cover);
      }
      gl_FragColor=vec4(openness/16.,0.,0.,1.);
    }`
  }));
  quad.frustumCulled=false;
  const pass=new T.Scene();pass.add(quad);
  renderer.setRenderTarget(grid);renderer.render(pass,camera);renderer.setRenderTarget(null);
  atlas.dispose();quad.material.dispose();quad.geometry.dispose();
  for (const material of materials) integrate(material,grid.texture,breeze);
  return grid;
}

const declarations=`
uniform sampler2D skyAccess;
varying vec3 clearingPoint;
float layerSample(vec2 plane,float y){
  return texture2D(skyAccess,(plane+vec2(mod(y,8.),floor(y/8.)))*.125).r;
}
float exposureAt(vec3 p){
  vec2 plane=p.xz/14.+.5;
  float row=clamp((p.y+.94)/.067,0.,62.99);
  float visible=mix(layerSample(plane,floor(row)),layerSample(plane,1.+floor(row)),fract(row));
  float edge=smoothstep(5.72,6.92,max(abs(p.x),abs(p.z)));
  return mix(visible,.43,max(edge,smoothstep(2.4,3.25,p.y)));
}`;

function integrate(mat,tex,breeze){
  const old=mat.onBeforeCompile;
  const key=mat.customProgramCacheKey();
  const thin=!!mat.alphaMap;
  mat.customProgramCacheKey=()=>key+'-visibility-'+Number(thin);
  mat.onBeforeCompile=function(shader,renderer){
    old.call(this,shader,renderer);
    shader.uniforms.skyAccess={value:tex};
    shader.vertexShader='varying vec3 clearingPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nclearingPoint=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;');
    if(thin) {
      // Keep moves coherent across neighbouring leaves and across both views.
      shader.uniforms.breeze=breeze;
      shader.vertexShader='uniform float breeze;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec3 here=cameraPosition+(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;
        float sway=sin(here.x*1.63 + here.z*.54 + breeze*1.27)+.43*sin(here.z*2.1 - breeze*.82 + here.y*.74);
        sway*=.008*smoothstep(.04,.46,position.y)*(.38+.62*smoothstep(.16,1.6,here.y));
        mvPosition.xyz+=mat3(viewMatrix)*vec3(sway,sway*.14,sway*.26);
        gl_Position=projectionMatrix*mvPosition;`);
    }
    shader.fragmentShader=declarations+'\n'+shader.fragmentShader.replace('#include <aomap_fragment>',`
      #include <aomap_fragment>
      vec3 skyNormal = normalize((vec4(normal,0.)*viewMatrix).xyz);
      float openSky=exposureAt(clearingPoint + vec3(.0,.038,.0) + skyNormal*.048);
      float exposure=.29+.71*smoothstep(.04,.46,openSky);
      float canopy=smoothstep(3.8,8.7,length(clearingPoint.xz));
      reflectedLight.indirectDiffuse*=mix(vec3(.52,.65,.71),vec3(1.,1.04,1.07),exposure)*exposure;
      reflectedLight.indirectSpecular*=.28+.72*exposure;
      reflectedLight.directDiffuse*=mix(1.,.36,canopy);
      reflectedLight.directSpecular*=mix(1.,.52,canopy);
      totalEmissiveRadiance*=exposure;
      ${thin?`float through=pow(max(0.,dot(normalize(clearingPoint-cameraPosition),normalize(vec3(-4.,7.,-5.)))),2.);
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(.94,1.32,.42)*(.056+through*.48)*exposure;`:''}`);
  };
  mat.needsUpdate=true;
}
