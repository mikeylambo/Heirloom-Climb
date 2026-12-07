import * as THREE from "three";

/**
 * Dark reflective rippling water shader for the Flooded Catacombs biome.
 * Avoids washed-out sky reflection; instead reflects deep teal torchlight pools over submerged flagstones.
 */
export class WaterPlane {
  readonly mesh: THREE.Mesh;
  readonly material: THREE.ShaderMaterial;

  constructor(width = 18, depth = 11) {
    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color("#061722") },
        uShallowColor: { value: new THREE.Color("#0d2f3d") },
        uGlowColor: { value: new THREE.Color("#4df5eb") },
        uOpacity: { value: 0.78 },
        uLightPositions: {
          value: [
            new THREE.Vector2(-4.4, -1.6),
            new THREE.Vector2(4.4, -1.6),
            new THREE.Vector2(-3.2, 1.8),
            new THREE.Vector2(3.2, 1.8)
          ]
        }
      },
      vertexShader: /* glsl */ `
        varying vec2 vWorldXZ;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldXZ = wp.xz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uTime;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uGlowColor;
        uniform float uOpacity;
        uniform vec2 uLightPositions[4];
        varying vec2 vWorldXZ;
        varying vec2 vUv;

        float wave(vec2 p, float t) {
          float w1 = sin(p.x * 2.7 + t * 1.45) * cos(p.y * 2.2 - t * 1.1);
          float w2 = sin((p.x - p.y) * 4.4 - t * 1.8) * 0.5;
          return (w1 + w2) * 0.5;
        }

        void main() {
          // Subtle pixel-stepped ripple sampling for HD-2D cohesion
          vec2 snapped = floor(vWorldXZ * 16.0) / 16.0;
          float r = wave(snapped, uTime);
          float r2 = wave(snapped * 1.6 + vec2(1.7, -0.9), uTime * 0.85);

          vec3 col = mix(uDeepColor, uShallowColor, 0.45 + r * 0.35);

          // Reflected cyan candlelight pools shimmering on ripples
          float spec = 0.0;
          for (int i = 0; i < 4; i++) {
            vec2 d = vWorldXZ - uLightPositions[i];
            float dist = length(d * vec2(0.85, 1.25));
            float pool = exp(-dist * 0.82);
            float shimmer = smoothstep(0.18, 0.72, r * 0.6 + r2 * 0.4 + pool * 0.65);
            spec += pool * (0.28 + shimmer * 0.72);
          }

          col += uGlowColor * spec * 0.78;
          // Crisp highlight crests
          float crest = smoothstep(0.58, 0.75, r + r2 * 0.45);
          col += uGlowColor * crest * 0.14;

          gl_FragColor = vec4(col, uOpacity);
        }
      `
    });

    const geo = new THREE.PlaneGeometry(width, depth);
    geo.rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.position.y = 0.04;
    this.mesh.visible = false;
  }

  update(time: number): void {
    this.material.uniforms.uTime!.value = time;
  }

  setVisible(visible: boolean): void {
    this.mesh.visible = visible;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
