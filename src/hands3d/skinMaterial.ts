import * as THREE from 'three';

/**
 * Physically based skin with procedural detail driven by two baked masks:
 * A: R relief, G crease shadow, B palm mask, A veins; B: R nail, G lunula, B free edge, A fingertip flush.
 * Ported unchanged from the web demo.
 */
export function skinMaterial(texA: THREE.Texture, texB: THREE.Texture): THREE.MeshPhysicalMaterial {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xe8b996, roughness: 0.5, metalness: 0, sheen: 0.7, sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0xff9f80), clearcoat: 0.08, clearcoatRoughness: 0.5, specularIntensity: 0.55, transparent: true,
  });
  m.defines = { USE_UV: '' };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uA = { value: texA };
    sh.uniforms.uB = { value: texB };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float _skin;varying float vSkin;varying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSkin=_skin;vObj=position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying float vSkin;varying vec3 vObj;uniform sampler2D uA,uB;
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
vec3 perturbN(vec3 sp,vec3 n,vec2 dh,float fd){vec3 sx=dFdx(sp),sy=dFdy(sp);vec3 r1=cross(sy,n),r2=cross(n,sx);
 float det=dot(sx,r1)*fd;vec3 g=sign(det)*(dh.x*r1+dh.y*r2);return normalize(abs(det)*n-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
 vec4 tA=texture2D(uA,vUv),tB=texture2D(uB,vUv);
 float hh=(tA.r-.65)*.0011,crease=tA.g,palmM=tA.b,nailM=tB.r,lunula=tB.g,freeE=tB.b,tipR=tB.a;
 float fold=clamp(vSkin,0.,1.),knuck=clamp(-vSkin,0.,1.);
 float blot=vn(vObj*70.);
 vec3 base=diffuseColor.rgb;
 float lum0=dot(base,vec3(.3,.59,.11));
 float dark=1.-smoothstep(.2,.6,lum0);
 float pw=clamp(.8-lum0*3.,0.,.7);
 vec3 palmC=mix(base*vec3(1.05,.95,.94),vec3(.5,.24,.16),pw);
 base=mix(base,palmC,palmM*.9);
 base*=mix(vec3(1.),vec3(1.03,.95,.93),blot*.6);
 base*=mix(vec3(1.),vec3(1.03,.84,.82),tipR*.75);
 base*=mix(vec3(1.),vec3(.74,.55,.52),fold*.6);
 base=mix(base,base*vec3(1.06,.86,.84),knuck*.8);
 base*=1.-.3*crease*vec3(.9,1.15,1.25);
 base=mix(base,base*vec3(.86,.9,1.02),tA.a*(.22+.3*(1.-dark)));
 float lum=dot(base,vec3(.3,.59,.11));
 vec3 nailC=mix(base,vec3(.92,.72,.68)*(.55+.5*lum),.38);
 nailC=mix(nailC,vec3(.93,.86,.82)*(.7+.35*lum),lunula*(.45-.2*dark));
 nailC=mix(nailC,vec3(.96,.93,.88)*(.75+.3*lum),freeE*(.8-.3*dark));
 diffuseColor.rgb=mix(base,nailC,nailM);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
 roughnessFactor=mix(roughnessFactor*(.92+.16*blot)+.08*crease,.3,nailM*(1.-freeE*.6));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
 normal=perturbN(-vViewPosition,normal,vec2(dFdx(hh),dFdy(hh)),faceDirection);`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS > 0
 {vec3 L=directionalLights[0].direction;float ndl=dot(normal,L);
  float wrap=max(0.,(ndl+.5)/1.5)-max(0.,ndl);
  reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.95,.32,.2)*wrap*directionalLights[0].color*.3;
  reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.38,.24)*pow(1.-saturate(abs(dot(normal,normalize(-vViewPosition)))),2.5)*.22;}
#endif`);
  };
  return m;
}
