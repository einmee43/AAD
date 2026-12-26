'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot } from 'lucide-react';

type Avatar3DPayload = {
  available: boolean;
  reason?: string;
  objText?: string;
  mtlText?: string;
};

const MAX_CACHE_ENTRIES = 5;
const avatar3DCache = new Map<number, Avatar3DPayload>();

function getCachedAvatar3D(userId: number): Avatar3DPayload | undefined {
  const existing = avatar3DCache.get(userId);
  if (!existing) return undefined;
  avatar3DCache.delete(userId);
  avatar3DCache.set(userId, existing);
  return existing;
}

function setCachedAvatar3D(userId: number, payload: Avatar3DPayload): void {
  if (avatar3DCache.has(userId)) {
    avatar3DCache.delete(userId);
  }
  avatar3DCache.set(userId, payload);
  while (avatar3DCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = avatar3DCache.keys().next().value;
    if (oldestKey === undefined) break;
    avatar3DCache.delete(oldestKey);
  }
}

function disposeMaterialAndTextures(mat: THREE.Material | null | undefined): void {
  if (!mat) return;
  const record = mat as unknown as Record<string, unknown>;
  const mapKeys = [
    'map',
    'normalMap',
    'bumpMap',
    'specularMap',
    'alphaMap',
    'emissiveMap',
  ] as const;
  for (const key of mapKeys) {
    const tex = record[key];
    if (tex && typeof (tex as THREE.Texture).dispose === 'function') {
      (tex as THREE.Texture).dispose();
    }
  }
  mat.dispose();
}

interface AvatarStage3DProps {
  robloxUserId?: number | null;
  fallbackAvatarUrl?: string | null;
  alt: string;
  theme?: string;
  shareToken?: string;
  frameless?: boolean;
}

export default function AvatarStage3D({
  robloxUserId,
  fallbackAvatarUrl,
  alt,
  shareToken,
  frameless = false,
}: AvatarStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready3d' | 'fallback'>('loading');
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const pointerRef = useRef({ x: 0, y: 0 });
  const tiltRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    };
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const abortController = new AbortController();
    let cancelled = false;
    let rafId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let resizeObs: ResizeObserver | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let roomEnv: RoomEnvironment | null = null;
    let onContextLost: ((e: Event) => void) | null = null;
    let reducedMotionQuery: MediaQueryList | null = null;
    let onReducedMotionChange: ((e: MediaQueryListEvent) => void) | null = null;
    let avatarMesh: THREE.Group | null = null;
    const scene = new THREE.Scene();

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 310;
    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 100);
    camera.position.set(0.35, frameless ? 2.15 : 2.75, frameless ? 7.6 : 8.2);

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      queueMicrotask(() => {
        if (!cancelled) setStatus('fallback');
      });
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    onContextLost = (e: Event) => {
      e.preventDefault();
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (!cancelled) setStatus('fallback');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'default';

    // Studio RoomEnvironment IBL reflections for chrome rings + 3D avatar
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      roomEnv = new RoomEnvironment();
      envRT = pmrem.fromScene(roomEnv, 0.04);
      scene.environment = envRT.texture;
    } catch {
      // Fallback cleanly to direct lighting if PMREM unavailable
    }

    // Balanced 3-Point Studio Lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x27272a, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.65);
    keyLight.position.set(4.5, 7.5, 6.8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe8dec8, 0.55);
    fillLight.position.set(-5, 4.2, 5.2);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0xf4f4f5, 5.0, 18);
    rimLight.position.set(-3.2, 3.8, -4.5);
    scene.add(rimLight);

    const warmRim = new THREE.PointLight(0xe0be82, 3.2, 14);
    warmRim.position.set(3.4, 1.4, -3.5);
    scene.add(warmRim);

    // Stage Rig: Frameless Chrome Gyroscope Orbital Halo vs Classic Podium
    const gyroGroup = new THREE.Group();
    const ringPivotA = new THREE.Group();
    const ringPivotB = new THREE.Group();
    const ringPivotC = new THREE.Group();
    let orbMotes: THREE.Points | null = null;

    if (frameless) {
      gyroGroup.position.set(0, 1.95, -0.55);

      // Primary brushed-chrome orbital ring
      const ringAGeo = new THREE.TorusGeometry(2.15, 0.022, 18, 128);
      const ringAMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 1.0,
        roughness: 0.14,
        transparent: true,
        opacity: 0.72,
      });
      const ringA = new THREE.Mesh(ringAGeo, ringAMat);
      ringPivotA.rotation.set(Math.PI * 0.38, Math.PI * 0.1, 0);
      ringPivotA.add(ringA);

      // Glowing silver node riding ring A
      const nodeAGeo = new THREE.SphereGeometry(0.055, 16, 16);
      const nodeAMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const nodeA = new THREE.Mesh(nodeAGeo, nodeAMat);
      nodeA.position.set(2.15, 0, 0);
      ringPivotA.add(nodeA);

      // Secondary champagne-gold orbital ring
      const ringBGeo = new THREE.TorusGeometry(1.78, 0.014, 16, 112);
      const ringBMat = new THREE.MeshStandardMaterial({
        color: 0xe8c996,
        metalness: 0.96,
        roughness: 0.2,
        transparent: true,
        opacity: 0.62,
      });
      const ringB = new THREE.Mesh(ringBGeo, ringBMat);
      ringPivotB.rotation.set(-Math.PI * 0.28, -Math.PI * 0.18, Math.PI * 0.15);
      ringPivotB.add(ringB);

      const nodeBGeo = new THREE.SphereGeometry(0.042, 16, 16);
      const nodeBMat = new THREE.MeshBasicMaterial({ color: 0xf4dca8 });
      const nodeB = new THREE.Mesh(nodeBGeo, nodeBMat);
      nodeB.position.set(-1.78, 0, 0);
      ringPivotB.add(nodeB);

      // Whisper-thin outer halo ring
      const ringCGeo = new THREE.TorusGeometry(2.58, 0.008, 12, 128);
      const ringCMat = new THREE.MeshBasicMaterial({
        color: 0xd4d4d8,
        transparent: true,
        opacity: 0.22,
      });
      const ringC = new THREE.Mesh(ringCGeo, ringCMat);
      ringPivotC.rotation.set(Math.PI * 0.46, 0, Math.PI * 0.05);
      ringPivotC.add(ringC);

      gyroGroup.add(ringPivotA, ringPivotB, ringPivotC);

      // Subtle 3D orbital stardust motes surrounding the avatar
      const moteCount = 46;
      const motePos = new Float32Array(moteCount * 3);
      for (let i = 0; i < moteCount; i++) {
        const theta = Math.random() * Math.PI * 2;
        const r = 1.45 + Math.random() * 1.35;
        motePos[i * 3] = Math.cos(theta) * r;
        motePos[i * 3 + 1] = (Math.random() - 0.5) * 3.1;
        motePos[i * 3 + 2] = Math.sin(theta) * r * 0.85;
      }
      const moteGeo = new THREE.BufferGeometry();
      moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
      const moteMat = new THREE.ShaderMaterial({
        vertexShader: `
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(24.0 / -mv.z, 2.0, 7.0);
          }
        `,
        fragmentShader: `
          precision mediump float;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float a = pow(smoothstep(0.5, 0.0, d), 2.0);
            gl_FragColor = vec4(0.96, 0.94, 0.9, a * 0.72);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      orbMotes = new THREE.Points(moteGeo, moteMat);
      gyroGroup.add(orbMotes);

      scene.add(gyroGroup);
    } else {
      // Classic Tech Podium for framed mode
      const podiumGroup = new THREE.Group();
      const bodyGeo = new THREE.CylinderGeometry(2.15, 2.38, 0.42, 64);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: 0x111114,
        metalness: 0.72,
        roughness: 0.35,
      });
      const podiumBody = new THREE.Mesh(bodyGeo, bodyMat);
      podiumBody.position.y = -0.21;
      podiumGroup.add(podiumBody);

      const outerNeonGeo = new THREE.TorusGeometry(2.12, 0.028, 12, 72);
      const outerNeonMat = new THREE.MeshBasicMaterial({ color: 0xf4f4f5 });
      const outerNeon = new THREE.Mesh(outerNeonGeo, outerNeonMat);
      outerNeon.rotation.x = Math.PI / 2;
      outerNeon.position.y = 0.015;
      podiumGroup.add(outerNeon);

      scene.add(podiumGroup);
    }

    reducedMotionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
    let prefersReducedMotion = reducedMotionQuery?.matches ?? false;
    if (reducedMotionQuery) {
      onReducedMotionChange = (e: MediaQueryListEvent) => {
        prefersReducedMotion = e.matches;
        if (controls) controls.autoRotate = !e.matches;
      };
      reducedMotionQuery.addEventListener?.('change', onReducedMotionChange);
    }

    resizeObs = new ResizeObserver((entries) => {
      if (!renderer || !entries[0]) return;
      const { width: w, height: h } = entries[0].contentRect;
      if (w > 0 && h > 0) {
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObs.observe(container);

    // Start ambient gyroscope render immediately (even before/without Roblox 3D key!)
    let lastTime = 0;
    const startTime = performance.now();
    const animate = (now: number) => {
      if (cancelled || !renderer) return;
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      if (now - lastTime < 26) return; // Cap ~36fps
      lastTime = now;

      const t = (now - startTime) * 0.001;
      if (frameless && !prefersReducedMotion) {
        ringPivotA.rotation.z = t * 0.42;
        ringPivotB.rotation.z = -t * 0.34;
        ringPivotC.rotation.y = t * 0.12;
        if (orbMotes) orbMotes.rotation.y = t * 0.16;

        // Subtle pointer tilt on gyroscope rig
        gyroGroup.rotation.y += (pointerRef.current.x * 0.4 - gyroGroup.rotation.y) * 0.06;
        gyroGroup.rotation.x += (-pointerRef.current.y * 0.24 - gyroGroup.rotation.x) * 0.06;
      }

      if (avatarMesh && frameless && !prefersReducedMotion) {
        avatarMesh.position.y += Math.sin(t * 1.4) * 0.0012;
      }

      controls?.update();
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    // Load Roblox 3D mesh in background when userId exists
    async function loadRobloxAvatar() {
      if (!robloxUserId) {
        if (!cancelled) setStatus('fallback');
        return;
      }
      setStatus('loading');

      let payload = getCachedAvatar3D(robloxUserId);
      if (!payload) {
        const qs = new URLSearchParams({ userId: String(robloxUserId) });
        if (shareToken) qs.set('shareToken', shareToken);
        const res = await fetch(`/api/avatar-3d?${qs.toString()}`, {
          signal: abortController.signal,
        });
        if (!res.ok) {
          if (!cancelled) setStatus('fallback');
          return;
        }
        payload = (await res.json()) as Avatar3DPayload;
        if (payload.available) {
          setCachedAvatar3D(robloxUserId, payload);
        }
      }

      if (cancelled || !renderer) return;
      if (!payload.available || !payload.objText || !payload.mtlText) {
        setStatus('fallback');
        return;
      }

      const mtlLoader = new MTLLoader();
      mtlLoader.setCrossOrigin('anonymous');
      const materials = mtlLoader.parse(payload.mtlText, '');
      materials.preload();

      const objLoader = new OBJLoader();
      objLoader.setMaterials(materials);
      const avatar = objLoader.parse(payload.objText);

      avatar.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => {
            if (!m) return;
            const std = m as THREE.MeshPhongMaterial;
            std.side = THREE.DoubleSide;
            if (std.map) {
              std.alphaTest = 0.3;
              std.transparent = false;
            }
            std.needsUpdate = true;
          });
        }
      });

      avatar.rotation.y = Math.PI;
      avatar.updateMatrixWorld(true);

      const box = new THREE.Box3().setFromObject(avatar);
      const size = new THREE.Vector3();
      box.getSize(size);

      const targetHeight = frameless ? 3.65 : 3.95;
      const scale = size.y > 0 ? targetHeight / size.y : 0.65;
      avatar.scale.setScalar(scale);
      avatar.updateMatrixWorld(true);

      const scaledBox = new THREE.Box3().setFromObject(avatar);
      const scaledCenter = new THREE.Vector3();
      scaledBox.getCenter(scaledCenter);

      avatar.position.x -= scaledCenter.x;
      avatar.position.z -= scaledCenter.z;
      avatar.position.y += (frameless ? 0.2 : 0.028) - scaledBox.min.y;

      scene.add(avatar);
      avatarMesh = avatar;
      renderer.domElement.style.cursor = 'grab';

      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, frameless ? 1.95 : 1.85, 0);
      controls.enableZoom = false;
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.dampingFactor = 0.07;
      controls.minPolarAngle = Math.PI / 3.1;
      controls.maxPolarAngle = Math.PI / 2.02;
      controls.autoRotate = !prefersReducedMotion;
      controls.autoRotateSpeed = 0.9;
      controls.update();

      controls.addEventListener('start', () => {
        if (renderer) renderer.domElement.style.cursor = 'grabbing';
      });
      controls.addEventListener('end', () => {
        if (renderer) renderer.domElement.style.cursor = 'grab';
      });

      if (!cancelled) setStatus('ready3d');
    }

    loadRobloxAvatar().catch(() => {
      if (!cancelled) setStatus('fallback');
    });

    return () => {
      cancelled = true;
      abortController.abort();
      if (rafId) cancelAnimationFrame(rafId);
      if (reducedMotionQuery && onReducedMotionChange) {
        reducedMotionQuery.removeEventListener?.('change', onReducedMotionChange);
      }
      if (renderer?.domElement && onContextLost) {
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost, false);
      }
      resizeObs?.disconnect();
      controls?.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mat) => disposeMaterialAndTextures(mat));
        }
      });
      envRT?.dispose();
      roomEnv?.dispose();
      pmrem?.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement && renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [robloxUserId, shareToken, frameless]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageRef.current;
    if (!el || e.pointerType !== 'mouse') return;
    const rect = el.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(rect.width, 1) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(rect.height, 1) - 0.5) * 2;
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;

    if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    tiltRafRef.current = requestAnimationFrame(() => {
      setTilt({ x: nx, y: ny });
    });
  };

  const handlePointerLeave = () => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
    if (tiltRafRef.current !== null) cancelAnimationFrame(tiltRafRef.current);
    setTilt({ x: 0, y: 0 });
  };

  return (
    <div
      ref={stageRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={
        frameless
          ? 'relative flex flex-col items-center justify-end h-72 lg:h-[316px] w-full overflow-visible'
          : 'relative flex flex-col items-center justify-end h-72 my-2 rounded-2xl overflow-hidden border border-white/14 bg-gradient-to-b from-[#16161b] via-[#0c0c10] to-[#050507]'
      }
      style={{ perspective: '900px' }}
    >
      {/* Studio Backdrop */}
      {!frameless ? (
        <>
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundImage:
                'radial-gradient(ellipse 75% 58% at 50% 42%, rgba(255,255,255,0.11), transparent 70%), radial-gradient(ellipse 90% 35% at 50% 92%, rgba(228,228,231,0.10), transparent 70%)',
            }}
          />
          <div
            className="absolute inset-x-0 bottom-0 h-28 pointer-events-none opacity-25"
            style={{ perspective: '260px' }}
          >
            <div
              className="w-full h-full origin-bottom"
              style={{
                transform: 'rotateX(68deg)',
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.26) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.26) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
                WebkitMaskImage:
                  'radial-gradient(ellipse 72% 85% at 50% 72%, #000 18%, transparent 82%)',
                maskImage:
                  'radial-gradient(ellipse 72% 85% at 50% 72%, #000 18%, transparent 82%)',
              }}
            />
          </div>
        </>
      ) : (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 w-48 h-7 rounded-full blur-xl transition-transform duration-300 ease-out"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(232,201,150,0.22) 0%, rgba(255,255,255,0.1) 45%, transparent 75%)',
            transform: `translate3d(calc(-50% + ${(tilt.x * -10).toFixed(1)}px), 0, 0)`,
          }}
        />
      )}

      {/* Three.js Canvas (ALWAYS visible for live 3D Chrome Gyroscope + Stardust + Avatar!) */}
      <div
        ref={containerRef}
        className={`relative z-10 w-full h-full ${
          status === 'ready3d' ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      />

      {/* Interactive 360° Hint Badge */}
      {status === 'ready3d' && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 right-2.5 z-20 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/60 px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-zinc-200 backdrop-blur-md"
        >
          360°
        </span>
      )}

      {/* Fallback / Loading 2D Avatar with Silky 3D Parallax Tilt */}
      {status !== 'ready3d' && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-end pb-5 pointer-events-none">
          {status === 'loading' && (
            <div
              aria-hidden="true"
              className="absolute top-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-300 backdrop-blur-md"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              <span>3D...</span>
            </div>
          )}
          <div
            className="awge-float-b transition-transform duration-200 ease-out will-change-transform"
            style={{
              transform: `rotateY(${(tilt.x * 16).toFixed(2)}deg) rotateX(${(-tilt.y * 10).toFixed(2)}deg) translate3d(${(tilt.x * 10).toFixed(1)}px, ${(tilt.y * 6).toFixed(1)}px, 18px)`,
            }}
          >
            {fallbackAvatarUrl ? (
              <img
                src={fallbackAvatarUrl}
                alt={alt}
                width={220}
                height={220}
                className={`h-52 w-52 sm:h-56 sm:w-56 object-contain drop-shadow-[0_26px_38px_rgba(0,0,0,0.82)] transition-opacity duration-300 ${
                  status === 'loading' ? 'opacity-90' : 'opacity-100'
                }`}
                style={{
                  WebkitMaskImage: 'linear-gradient(to top, transparent 0%, #000 12%)',
                  maskImage: 'linear-gradient(to top, transparent 0%, #000 12%)',
                }}
              />
            ) : (
              <div className="w-28 h-28 mb-8 rounded-full border border-white/20 bg-zinc-900/75 flex items-center justify-center text-zinc-200">
                <Bot className="w-12 h-12" />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
