import { land } from "./land";
import { ground } from "../../../packages/geo";
import { paths } from "../../../packages/geo/paths";

import {nature} from './nature'

import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from "three";
import { Water } from "three/addons/objects/Water.js";
import type { Pack } from "./source";

export async function makeWorld(pack:Pack) {
 const {map,config}=pack
  const scene = new T.Scene();
  let seed = config.seed;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sun = new T.Vector3(1, 0.258, -0.52).normalize();
  scene.fog = new T.FogExp2(0xffe3bd, 0.0022);
  scene.add(new T.HemisphereLight(0xfff7e5, 0x778395, 1.5));
  const key = new T.DirectionalLight(0xffd296, 2.4);
  key.position.copy(sun);
  scene.add(key);
  const sky = new T.Mesh(
    new T.SphereGeometry(2400, 48, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { climate:{value:new T.Vector3(1,0,0)},sun: { value: sun } },
      vertexShader: `varying vec3 v;
 void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v;
 uniform vec3 sun,climate;
 float hash(vec2 p){return fract(sin(dot(mod(p,500.),vec2(43.1,117.7)))*4375.5);}
 float noise(vec2 p){vec2 t=fract(p);t=t*t*(3.-2.*t);vec2 i=floor(p);
 return mix(mix(hash(i),hash(i+vec2(1,0)),t.x),mix(hash(i+vec2(0,1)),hash(i+1.),t.x),t.y);}
 void main(){
 vec3 d=normalize(v-cameraPosition);float h=max(0.,d.y);
 float a=distance(d,sun);
 vec3 c=mix(vec3(1.,.71,.45),vec3(.13,.39,.62),smoothstep(0.,.46,h));
 c=mix(c,vec3(.035,.16,.34),smoothstep(.35,1.,h));
 vec2 uv=d.xz/max(.045,h)*vec2(1.3,3.);
 float f=.55*noise(uv)+.25*noise(uv*2.17)+.13*noise(uv*4.2)+.07*noise(uv*9.);
 c=mix(c,vec3(1.,.86,.74),smoothstep(.54,.8,f)*smoothstep(.06,.24,h)*.55);
 c+=vec3(1.,.56,.20)*(.52*exp(-a*4.)+1.65*exp(-a*28.));
 c+=vec3(4.,3.7,2.5)*(1.-smoothstep(.023,.025,a));
 c=mix(c,mix(vec3(.68,.81,.92),vec3(.055,.27,.65),smoothstep(.01,.8,h))+.42*pow(f,5.)+vec3(5.)*(1.-smoothstep(.016,.021,a)),climate.z);
 c=mix(c,vec3(.32,.39,.44)*(.46+f),climate.y);
 c=mix(mix(vec3(.023,.041,.078),vec3(.002,.006,.019),smoothstep(.0,.55,h)),c,climate.x);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  scene.add(sky);
  const bytes = new Uint8Array(256 * 256 * 4);
  for (let j = 0; j < bytes.length; j += 4) {
    const x = (((j / 4) % 256) * Math.PI) / 128,
      y = (Math.floor(j / 1024) * Math.PI) / 128;
    bytes[j] =
      127 + 6 * Math.sin(x * 5 + 2 * Math.cos(y * 7)) + 8 * (random() - 0.5);
    bytes[j + 1] =
      127 +
      8 * Math.sin(y * 13 + Math.sin(x * 6)) +
      5 * Math.cos(y * 19 + x * 3) +
      10 * (random() - 0.5);
    bytes[j + 2] = 255;
    bytes[j + 3] = 255;
  }
  const normal = new T.DataTexture(bytes, 256, 256);
  normal.wrapS = normal.wrapT = T.RepeatWrapping;
  normal.magFilter = T.LinearFilter;
  normal.minFilter = T.LinearMipmapLinearFilter;
  normal.generateMipmaps = true;
  normal.needsUpdate = true;
  const water = new Water(new T.PlaneGeometry(1200, 1400), {
    textureWidth: 768,
    textureHeight: 512,
    waterNormals: normal,
    sunDirection: sun,
    sunColor: 0xffdaa0,
    waterColor: 0x286366,
    distortionScale: 2.5,
    fog: true,
  });
  water.rotation.x = -Math.PI / 2;
  water.material.uniforms.size.value = 2.5;
  scene.add(water);

  water.position.z = 200;
  const g = ground(map, new Int32Array(pack.terrain));
  const roads = paths(g);
  const {surface,night,lamp}=land(scene, g, roads);
  const loader=new GLTFLoader()
  const launch=new T.Group(),east=new T.Group()
  launch.visible=false;scene.add(east,launch)
  const material={...config}
  async function apply(p:Pack){
    const [a,b]=await Promise.all([loader.parseAsync(p.east,""),loader.parseAsync(p.launch,"")])
    for(const [group,model] of [[east,a.scene],[launch,b.scene]]){
      group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}})
      group.clear();group.add(model)
    }
    Object.assign(material,p.config)
  }
  const details=apply(pack)
  const trees=nature(scene,g,roads,surface)
  key.castShadow=true
  key.target.position.set(-80,0,185)
  key.position.copy(key.target.position).addScaledVector(sun,100)
  scene.add(key.target)
  Object.assign(key.shadow.camera,{left:-32,right:32,top:32,bottom:-32,near:1,far:180})
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.05;key.shadow.bias=-.0002
  return { scene, water, g, roads,trees,key,night,sun,sky,launch,lamp,material,details,apply };
}
