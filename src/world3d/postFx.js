import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

const BIOME_GRADES = {
  darjeeling: {
    tint: [0.97, 1.02, 1.05],
    contrast: 1.08,
    saturation: 1.14,
    lift: [0.0, 0.012, 0.02],
  },
  goa: {
    tint: [1.06, 1.02, 0.94],
    contrast: 1.09,
    saturation: 1.2,
    lift: [0.018, 0.01, 0.0],
  },
  himachal: {
    tint: [0.96, 1.0, 1.07],
    contrast: 1.1,
    saturation: 1.12,
    lift: [0.005, 0.012, 0.026],
  },
  kerala: {
    tint: [0.96, 1.05, 0.98],
    contrast: 1.07,
    saturation: 1.18,
    lift: [0.006, 0.018, 0.008],
  },
  arunachal: {
    tint: [1.0, 1.03, 1.02],
    contrast: 1.09,
    saturation: 1.15,
    lift: [0.008, 0.014, 0.012],
  },
  kashmir: {
    tint: [0.95, 1.0, 1.08],
    contrast: 1.12,
    saturation: 1.1,
    lift: [0.01, 0.016, 0.03],
  },
};

/**
 * Unified single-pass Cinema Color Grading + Speed/Camera-Turn Motion Blur shader.
 * Combines radial/directional motion blur, lift/gamma/gain color grading, S-curve contrast,
 * vibrance/saturation boost, and a gentle filmic vignette in ONE mobile-friendly pass.
 */
const CinemaGradeAndBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uBlurStrength: { value: 0.0 },
    uBlurDir: { value: new THREE.Vector2(0.0, 0.0) },
    uTint: { value: new THREE.Vector3(1.0, 1.0, 1.0) },
    uLift: { value: new THREE.Vector3(0.0, 0.0, 0.0) },
    uContrast: { value: 1.08 },
    uSaturation: { value: 1.14 },
    uVignette: { value: 0.28 },
  },
  vertexShader: `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
  fragmentShader: `
uniform sampler2D tDiffuse;
uniform float uBlurStrength;
uniform vec2 uBlurDir;
uniform vec3 uTint;
uniform vec3 uLift;
uniform float uContrast;
uniform float uSaturation;
uniform float uVignette;
varying vec2 vUv;

void main() {
  vec4 baseCol = texture2D(tDiffuse, vUv);
  vec3 col = baseCol.rgb;

  // Dynamic motion blur (radial speed streak + camera turn directional streak)
  if (uBlurStrength > 0.001) {
    vec2 radial = (vUv - 0.5) * uBlurStrength;
    vec2 dir = radial + uBlurDir;
    vec3 acc = col * 0.28;
    acc += texture2D(tDiffuse, vUv - dir * 0.25).rgb * 0.22;
    acc += texture2D(tDiffuse, vUv - dir * 0.55).rgb * 0.16;
    acc += texture2D(tDiffuse, vUv + dir * 0.25).rgb * 0.2;
    acc += texture2D(tDiffuse, vUv + dir * 0.55).rgb * 0.14;
    col = acc;
  }

  // Lift + tint balance (stay in open linear HDR range so ACES in OutputPass rolls off highlights)
  col = max(vec3(0.0), col * uTint + uLift * (1.0 / (1.0 + col)));

  // Soft contrast pivot around linear mid-grey (~0.18) without clipping sky/sun HDR peaks
  col = max(vec3(0.0), pow(col + 1e-4, vec3(uContrast)));

  // Saturation / vibrance boost
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = max(vec3(0.0), mix(vec3(luma), col, uSaturation));

  // Subtle filmic edge vignette
  float dist = distance(vUv, vec2(0.5));
  float vig = 1.0 - smoothstep(0.45, 0.92, dist) * uVignette;
  col *= vig;

  gl_FragColor = vec4(col, baseCol.a);
}`,
};

/**
 * Create the EffectComposer post-processing pipeline with color grading,
 * speed/turn motion blur, and ACES sRGB OutputPass.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Scene} scene
 * @param {THREE.PerspectiveCamera} camera
 * @param {string} biome
 * @param {boolean} lowQuality
 */
export function createPostFxPipeline(renderer, scene, camera, biome, lowQuality) {
  if (lowQuality) {
    return {
      resize() {},
      render() {
        renderer.render(scene, camera);
      },
      dispose() {},
    };
  }

  const grade = BIOME_GRADES[biome] ?? BIOME_GRADES.darjeeling;
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  // Subtle sunlight & street-lamp bloom (kept low so frame stays crisp!)
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(512, 288), 0.18, 0.38, 0.94);
  composer.addPass(bloomPass);

  const gradePass = new ShaderPass(CinemaGradeAndBlurShader);
  gradePass.uniforms.uTint.value.set(...grade.tint);
  gradePass.uniforms.uLift.value.set(...grade.lift);
  gradePass.uniforms.uContrast.value = grade.contrast;
  gradePass.uniforms.uSaturation.value = grade.saturation;
  composer.addPass(gradePass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  let smoothBlur = 0;
  let smoothTurnX = 0;
  let smoothTurnY = 0;

  return {
    resize(width, height, dpr) {
      composer.setPixelRatio(dpr);
      composer.setSize(width, height);
    },
    render(dt, speedNorm = 0, turnVelX = 0, turnVelY = 0) {
      const targetBlur = Math.min(0.022, Math.max(0, speedNorm - 0.35) * 0.028);
      const targetTurnX = Math.max(-0.02, Math.min(0.02, turnVelX * 0.0022));
      const targetTurnY = Math.max(-0.015, Math.min(0.015, turnVelY * 0.0018));
      const alpha = 1 - Math.exp(-dt * 12);
      smoothBlur += (targetBlur - smoothBlur) * alpha;
      smoothTurnX += (targetTurnX - smoothTurnX) * alpha;
      smoothTurnY += (targetTurnY - smoothTurnY) * alpha;

      gradePass.uniforms.uBlurStrength.value = smoothBlur;
      gradePass.uniforms.uBlurDir.value.set(smoothTurnX, smoothTurnY);
      composer.render();
    },
    dispose() {
      composer.dispose();
    },
  };
}
