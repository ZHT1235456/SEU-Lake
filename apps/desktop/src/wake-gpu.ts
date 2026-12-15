import * as T from "three";
import {
  resolution,
  spacing,
  folds,
  initialSpread,
  dispersion,
  maxSpread,
} from "../../../packages/geo/wake";
import { trackHz, trackSeconds } from "../../../packages/geo/motion";

// Batch the same ring and prop-wash primitives as the CPU reference. One
// additive pass accumulates all five boats without a per-texel JS loop.
export function wakePass(renderer: T.WebGLRenderer) {
  const target = new T.WebGLRenderTarget(resolution, resolution, {
    depthBuffer: false,
  });
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const geo = new T.InstancedBufferGeometry(),
    quad = new T.PlaneGeometry(2, 2);
  const max = 5 * trackHz * trackSeconds * 7;
  const source = new T.InstancedBufferAttribute(
    new Float32Array(max * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  const gains = new T.InstancedBufferAttribute(
    new Float32Array(max * 4),
    4,
  ).setUsage(T.DynamicDrawUsage);
  geo.setIndex(quad.index);
  geo.setAttribute("position", quad.attributes.position);
  geo.setAttribute("centerRadius", source);
  geo.setAttribute("intensity", gains);
  const material = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    transparent: true,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    vertexShader: `
      attribute vec4 centerRadius;
      attribute vec4 intensity;
      varying vec2 point;
      varying float radius;
      varying vec3 gain;
      varying float bias;
      void main(){
        point=position.xy*centerRadius.w;
        radius=centerRadius.z;
        gain=intensity.xyz/255.;
        bias=intensity.w;
        vec2 uv=(point+centerRadius.xy+vec2(.5))/${resolution}.;
        gl_Position=vec4(2.*uv-1.,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 point;
      varying float radius;
      varying vec3 gain;
      varying float bias;
      float bell(float d){return exp(-d*d);}
      void main(){
        if(gain.x>0.){
          float behind=dot(point,gain.yz)/max(.001,length(point));
          float spread=min(${maxSpread},${initialSpread}+${dispersion}*radius*${spacing});
          float d=(radius-length(point))*${spacing}/(spread*(.84+.16*behind*behind));
          float crest=${folds.map(([offset, w, g]) => `${g.toFixed(3)}*bell((d-${offset.toFixed(3)})/${w})`).join("+")};
          float lobe=max(0.,1.-1.64*(behind-.65)*(behind-.65));
          gl_FragColor=vec4(gain.x*crest*mix(1.,lobe*lobe,bias),0.,0.,0.);
        }else{
          float q=max(0.,1.-dot(point,point)/(radius*radius));
          q*=q;
          gl_FragColor=vec4(0.,gain.y*q*q,gain.z*q,0.);
        }
      }`,
  });
  const mesh = new T.Mesh(geo, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const clear = new T.Color();
  let count = 0;
  function ring(
    x: number,
    z: number,
    r: number,
    amplitude: number,
    aftX: number,
    aftZ: number,
    bias: number,
  ) {
    source.setXYZW(count, x, z, r, r + (0.18 * maxSpread) / spacing);
    gains.setXYZW(count++, amplitude, 255 * aftX, 255 * aftZ, bias);
  }
  function wash(x: number, z: number, r: number, foam: number, slick: number) {
    source.setXYZW(count, x, z, r, r);
    gains.setXYZW(count++, 0, foam, slick, 0);
  }
  function render() {
    if (count > max) throw Error("尾流样本超过容量");
    geo.instanceCount = count;
    source.needsUpdate = gains.needsUpdate = true;
    count = 0;
    const last = renderer.getRenderTarget(),
      alpha = renderer.getClearAlpha();
    renderer.getClearColor(clear);
    try {
      renderer.setRenderTarget(target);
      renderer.setClearColor(0, 0);
      renderer.render(scene, camera);
    } finally {
      renderer.setRenderTarget(last);
      renderer.setClearColor(clear, alpha);
    }
    return target.texture;
  }
  return { ring, wash, render, target };
}
