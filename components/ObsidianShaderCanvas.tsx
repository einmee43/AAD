'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const MIST_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const MIST_FRAG = /* glsl */ `
  precision mediump float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uResolution;
  uniform vec2 uMouse;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02 + vec2(0.17, 0.29);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 uv = vUv;
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

    float t = uTime * 0.085;
    vec2 mOffset = (uMouse - 0.5) * 0.28;

    // Two-layer viscous domain warp for silk liquid-obsidian flow
    vec2 q = vec2(
      fbm(p * 1.45 + vec2(t, -t * 0.6) + mOffset),
      fbm(p * 1.45 + vec2(5.2 - t * 0.5, 1.3 + t * 0.7))
    );
    float f = fbm(p * 1.7 + q * 1.35 + vec2(1.7, 9.2) + mOffset * 0.6);

    // Base deep obsidian
    vec3 col = vec3(0.018, 0.018, 0.026);

    // Soft top chrome veil echoing the K emblem spotlight
    float topMask = smoothstep(0.32, 1.08, uv.y) * smoothstep(1.2, 0.0, abs((uv.x - 0.5) * aspect));
    col += vec3(0.075, 0.078, 0.09) * topMask * (0.45 + 0.55 * f);

    // Signature bottom drifting champagne-amber to slate-teal mist
    float horizon = smoothstep(0.68, -0.04, uv.y);
    float leftRight = smoothstep(-0.95, 0.95, p.x + q.x * 0.35 - 0.15);
    vec3 amber = vec3(0.84, 0.67, 0.43);
    vec3 teal = vec3(0.19, 0.36, 0.42);
    vec3 mistColor = mix(amber, teal, leftRight);
    float mistDensity = horizon * smoothstep(0.28, 0.92, f);
    col += mistColor * mistDensity * 0.165;

    // Whisper-soft silver specular ripple near pointer
    vec2 mPos = vec2((uMouse.x - 0.5) * aspect, uMouse.y - 0.5);
    float dist = length(p - mPos);
    float pointerHalo = exp(-dist * dist * 4.2);
    col += mix(vec3(0.88, 0.9, 0.95), amber, 0.2) * pointerHalo * (0.042 + 0.028 * f);

    // Subtle film dither removes 8-bit banding on dark gradients
    float dither = (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) / 255.0;
    col += dither;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute float aSpeed;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  varying float vTwinkle;
  varying float vWarm;

  void main() {
    vec3 pos = position;
    // Gentle rising drift with wrap
    pos.y = mod(pos.y + uTime * aSpeed + 1.15, 2.3) - 1.15;
    pos.x += sin(uTime * 0.22 + aPhase) * 0.035;
    // Subtle inverse mouse parallax
    pos.x -= (uMouse.x - 0.5) * 0.09 * (0.4 + aScale * 0.6);
    pos.y -= (uMouse.y - 0.5) * 0.06 * (0.4 + aScale * 0.6);

    vTwinkle = 0.22 + 0.78 * pow(0.5 + 0.5 * sin(uTime * (0.85 + aSpeed * 4.0) + aPhase), 2.2);
    vWarm = fract(aPhase * 3.17);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;
    gl_PointSize = (2.6 + aScale * 4.4) * uPixelRatio;
  }
`;

const STAR_FRAG = /* glsl */ `
  precision mediump float;
  varying float vTwinkle;
  varying float vWarm;

  void main() {
    float d = length(gl_PointCoord - vec2(0.5));
    if (d > 0.5) discard;
    float halo = pow(smoothstep(0.5, 0.0, d), 2.1);
    vec3 silver = vec3(0.95, 0.96, 1.0);
    vec3 champagne = vec3(0.96, 0.86, 0.68);
    vec3 col = mix(silver, champagne, step(0.76, vWarm));
    gl_FragColor = vec4(col, halo * vTwinkle * 0.72);
  }
`;

export default function ObsidianShaderCanvas() {
  const hostRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || typeof window === 'undefined') return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (prefersReduced) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: false,
        depth: false,
        stencil: false,
        powerPreference: 'low-power',
      });
    } catch {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.opacity = '0';
    renderer.domElement.style.transition = 'opacity 0.9s ease';

    host.innerHTML = '';
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -2, 2);

    // 1. Liquid Obsidian Mist Plane
    const mistUniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    };
    const mistGeo = new THREE.PlaneGeometry(2, 2);
    const mistMat = new THREE.ShaderMaterial({
      uniforms: mistUniforms,
      vertexShader: MIST_VERT,
      fragmentShader: MIST_FRAG,
      depthWrite: false,
      depthTest: false,
    });
    const mistMesh = new THREE.Mesh(mistGeo, mistMat);
    mistMesh.renderOrder = 0;
    scene.add(mistMesh);

    // 2. Twinkling 3D Stardust Motes
    const starCount = 88;
    const positions = new Float32Array(starCount * 3);
    const scales = new Float32Array(starCount);
    const phases = new Float32Array(starCount);
    const speeds = new Float32Array(starCount);

    for (let i = 0; i < starCount; i++) {
      // Deterministic-feeling spread without clustering
      positions[i * 3] = (Math.random() - 0.5) * 2.15;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 2.25;
      positions[i * 3 + 2] = 0.2 + Math.random() * 0.4;
      scales[i] = Math.random();
      phases[i] = Math.random() * Math.PI * 2;
      speeds[i] = 0.009 + Math.random() * 0.022;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    starGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

    const starUniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: dpr },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
    };
    const starMat = new THREE.ShaderMaterial({
      uniforms: starUniforms,
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    stars.renderOrder = 1;
    scene.add(stars);

    const targetMouse = new THREE.Vector2(0.5, 0.5);
    const currentMouse = new THREE.Vector2(0.5, 0.5);

    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth > 0 && window.innerHeight > 0) {
        targetMouse.x = e.clientX / window.innerWidth;
        targetMouse.y = 1 - e.clientY / window.innerHeight;
      }
    };

    const onResize = () => {
      if (!renderer || disposed) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 1.25);
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(w, h);
      mistUniforms.uResolution.value.set(w, h);
      starUniforms.uPixelRatio.value = nextDpr;
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (renderer) {
        renderer.domElement.style.opacity = '0';
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    // First frame fade-in
    const start = performance.now();
    let last = 0;
    const render = (now: number) => {
      if (disposed || !renderer) return;
      rafId = requestAnimationFrame(render);
      if (document.hidden) return;
      if (now - last < 30) return; // Cap ~33fps so MuMu stays cool
      last = now;

      const elapsed = (now - start) * 0.001;
      currentMouse.lerp(targetMouse, 0.055);
      mistUniforms.uTime.value = elapsed;
      mistUniforms.uMouse.value.copy(currentMouse);
      starUniforms.uTime.value = elapsed;
      starUniforms.uMouse.value.copy(currentMouse);

      renderer.render(scene, camera);
    };

    renderer.render(scene, camera);
    requestAnimationFrame(() => {
      if (!disposed && renderer) {
        renderer.domElement.style.opacity = '1';
      }
    });
    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      if (renderer) {
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      }
      mistGeo.dispose();
      mistMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      }
    };
  }, []);

  return <div ref={hostRef} className="absolute inset-0 pointer-events-none" />;
}
