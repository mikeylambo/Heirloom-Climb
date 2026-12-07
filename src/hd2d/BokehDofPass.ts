import * as THREE from "three";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/**
 * Reusable HD-2D Tilt-Shift Bokeh Depth-of-Field Pass.
 * Keeps the central battle plane razor-sharp while softening the foreground pillars
 * and distant gothic architecture into warm Octopath-style bokeh.
 */
const HD2D_DOF_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uFocusY: { value: 0.44 },
    uFocusBand: { value: 0.22 },
    uBlurRadius: { value: 3.4 },
    uEnabled: { value: 1.0 }
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocusY;
    uniform float uFocusBand;
    uniform float uBlurRadius;
    uniform float uEnabled;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      if (uEnabled < 0.5) {
        gl_FragColor = base;
        return;
      }

      float dist = abs(vUv.y - uFocusY);
      float coc = smoothstep(uFocusBand, uFocusBand + 0.34, dist);
      if (coc <= 0.005) {
        gl_FragColor = base;
        return;
      }

      vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * uBlurRadius * coc;
      vec3 acc = base.rgb * 0.2;
      float wSum = 0.2;

      // 8-tap circular bokeh disc kernel
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.78539816;
        vec2 off = vec2(cos(a), sin(a)) * texel;
        vec3 s1 = texture2D(tDiffuse, clamp(vUv + off, vec2(0.001), vec2(0.999))).rgb;
        vec3 s2 = texture2D(tDiffuse, clamp(vUv + off * 1.85, vec2(0.001), vec2(0.999))).rgb;
        // Weight bright candle highlights slightly more for authentic bokeh glow
        float l1 = 1.0 + max(0.0, dot(s1, vec3(0.299, 0.587, 0.114)) - 0.65) * 1.4;
        float l2 = 0.7 + max(0.0, dot(s2, vec3(0.299, 0.587, 0.114)) - 0.65) * 1.2;
        acc += s1 * l1 + s2 * l2;
        wSum += l1 + l2;
      }

      gl_FragColor = vec4(acc / wSum, base.a);
    }
  `
};

export class BokehDofPass extends ShaderPass {
  constructor() {
    super(HD2D_DOF_SHADER);
  }

  setResolution(width: number, height: number): void {
    (this.uniforms.uResolution!.value as THREE.Vector2).set(Math.max(1, width), Math.max(1, height));
  }

  setParams(params: { enabled?: boolean; focusY?: number; focusBand?: number; blurRadius?: number }): void {
    if (params.enabled !== undefined) this.uniforms.uEnabled!.value = params.enabled ? 1 : 0;
    if (params.focusY !== undefined) this.uniforms.uFocusY!.value = params.focusY;
    if (params.focusBand !== undefined) this.uniforms.uFocusBand!.value = params.focusBand;
    if (params.blurRadius !== undefined) this.uniforms.uBlurRadius!.value = params.blurRadius;
  }
}
