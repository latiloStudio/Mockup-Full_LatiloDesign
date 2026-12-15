import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraPreset,
  MockupConfig,
  MockupProductType,
  StudioEnvironment,
} from '../types/mockup';
import {
  applyBadgeCardMaterial,
  applyHardwareFinish,
  applyMaterialFinish,
  buildProductAssembly,
  type ProductAssembly,
} from '../three/models';
import {
  createBackdropTexture,
  createBadgeCardTexture,
  createBannerTexture,
  createGateBannerTexture,
  createLanyardStrapTexture,
  createLedScreenTexture,
  createSubstrateBumpTexture,
  createWingTexture,
} from '../three/textureGenerator';

interface Viewport3DProps {
  config: MockupConfig;
  cameraRequestNonce: number;
  onRegisterExport: (exportFn: () => void) => void;
}

interface CameraViewTarget {
  pos: THREE.Vector3;
  target: THREE.Vector3;
}

const _camPosGoal = new THREE.Vector3();
const _camTargetGoal = new THREE.Vector3();

function getCameraGoal(product: MockupProductType, preset: CameraPreset): CameraViewTarget {
  if (product === 'lanyard') {
    switch (preset) {
      case 'closeup':
        return { pos: new THREE.Vector3(0.24, 0.72, 1.15), target: new THREE.Vector3(0, 0.64, 0.04) };
      case 'side_angle':
        return { pos: new THREE.Vector3(1.65, 1.25, 1.55), target: new THREE.Vector3(0, 1.02, 0) };
      case 'rear_tech':
        return { pos: new THREE.Vector3(-0.65, 1.15, -1.95), target: new THREE.Vector3(0, 1.0, 0) };
      case 'hero':
      default:
        return { pos: new THREE.Vector3(0.55, 1.24, 2.35), target: new THREE.Vector3(0, 1.04, 0) };
    }
  }
  if (product === 'banner') {
    switch (preset) {
      case 'closeup':
        return { pos: new THREE.Vector3(0.28, 1.48, 1.45), target: new THREE.Vector3(0, 1.42, 0.02) };
      case 'side_angle':
        return { pos: new THREE.Vector3(1.95, 1.25, 1.85), target: new THREE.Vector3(0, 1.1, 0) };
      case 'rear_tech':
        return { pos: new THREE.Vector3(-0.95, 1.25, -2.25), target: new THREE.Vector3(0, 1.1, 0) };
      case 'hero':
      default:
        return { pos: new THREE.Vector3(0.75, 1.28, 2.75), target: new THREE.Vector3(0, 1.12, 0) };
    }
  }
  if (product === 'gate_banner') {
    switch (preset) {
      case 'closeup':
        return { pos: new THREE.Vector3(0.45, 2.95, 4.2), target: new THREE.Vector3(0, 2.85, 0) };
      case 'side_angle':
        return { pos: new THREE.Vector3(4.8, 2.4, 5.2), target: new THREE.Vector3(0, 2.1, 0) };
      case 'rear_tech':
        return { pos: new THREE.Vector3(-1.8, 2.4, -6.2), target: new THREE.Vector3(0, 2.1, 0) };
      case 'hero':
      default:
        return { pos: new THREE.Vector3(0.95, 2.35, 7.6), target: new THREE.Vector3(0, 2.15, 0) };
    }
  }
  if (product === 'led_screen') {
    switch (preset) {
      case 'closeup':
        return { pos: new THREE.Vector3(0.4, 1.9, 4.2), target: new THREE.Vector3(0, 1.85, -0.18) };
      case 'side_angle':
        return { pos: new THREE.Vector3(4.8, 2.1, 5.1), target: new THREE.Vector3(0, 1.7, 0) };
      case 'rear_tech':
        return { pos: new THREE.Vector3(-2.4, 2.0, -5.4), target: new THREE.Vector3(0, 1.7, -0.3) };
      case 'hero':
      default:
        return { pos: new THREE.Vector3(0.9, 2.15, 7.2), target: new THREE.Vector3(0, 1.75, 0) };
    }
  }
  if (product === 'backdrop') {
    switch (preset) {
      case 'closeup':
        return { pos: new THREE.Vector3(0.35, 1.65, 3.6), target: new THREE.Vector3(0, 1.6, -0.25) };
      case 'side_angle':
        return { pos: new THREE.Vector3(4.6, 2.25, 4.8), target: new THREE.Vector3(0, 1.35, 0.35) };
      case 'rear_tech':
        return { pos: new THREE.Vector3(-2.4, 1.9, -4.8), target: new THREE.Vector3(0, 1.4, -0.3) };
      case 'hero':
      default:
        return { pos: new THREE.Vector3(0.95, 2.35, 6.8), target: new THREE.Vector3(0, 1.3, 0.45) };
    }
  }
  // booth
  switch (preset) {
    case 'closeup':
      return { pos: new THREE.Vector3(0.55, 1.8, 3.2), target: new THREE.Vector3(0, 1.45, -1.0) };
    case 'side_angle':
      return { pos: new THREE.Vector3(5.6, 3.8, 5.8), target: new THREE.Vector3(0, 1.1, 0.5) };
    case 'rear_tech':
      return { pos: new THREE.Vector3(-2.6, 2.2, -5.8), target: new THREE.Vector3(0, 1.3, -1.2) };
    case 'hero':
    default:
      return { pos: new THREE.Vector3(0.0, 4.6, 8.2), target: new THREE.Vector3(0, 1.15, 0.5) };
  }
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(256, 256, 18, 256, 256, 256);
  grad.addColorStop(0, 'rgba(0,0,0,0.45)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.14)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  return new THREE.CanvasTexture(canvas);
}

function createStudioGridTexture(dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = dark ? '#11141c' : '#e6e8ed';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 20);
  return tex;
}

export function Viewport3D({ config, cameraRequestNonce, onRegisterExport }: Viewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);
  const [webglUnsupported, setWebglUnsupported] = useState(false);

  const configRef = useRef(config);
  configRef.current = config;

  const sceneApiRef = useRef<{
    rebuildProduct: (product: MockupProductType) => void;
    syncTextures: () => void;
    syncMaterials: () => void;
    syncStudioEnv: (env: StudioEnvironment) => void;
    triggerCameraMove: (product: MockupProductType, preset: CameraPreset) => void;
    requestRender: () => void;
    setAutoRotate: (active: boolean) => void;
  } | null>(null);

  const customImageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnsupported(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1219);
    scene.fog = new THREE.FogExp2(0x0f1219, 0.036);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      80,
    );

    const initialGoal = getCameraGoal(configRef.current.product, configRef.current.cameraPreset);
    camera.position.copy(initialGoal.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 0.7;
    controls.maxDistance = 18;
    controls.target.copy(initialGoal.target);
    controls.autoRotate = configRef.current.autoRotate && !isSoftwareGl;
    controls.autoRotateSpeed = 1.15;
    controls.update();

    // Calibrated diffuse lighting for zero-specular Lambert prints:
    // Max (ambient + hemi + key) / PI <= 0.94 so whites NEVER blow out ("cháy sáng")
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.65);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.42);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 0.85);
    keyLight.position.set(4.5, 6.8, 5.2);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -6;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe2e8f0, 0.25);
    rimLight.position.set(-4.0, 4.2, -5.0);
    scene.add(rimLight);

    // Studio Ground Plane & Radial Contact Shadow
    const darkGridTex = createStudioGridTexture(true);
    const lightGridTex = createStudioGridTexture(false);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    darkGridTex.anisotropy = maxAniso;
    lightGridTex.anisotropy = maxAniso;

    const floorMat = new THREE.MeshStandardMaterial({
      map: darkGridTex,
      roughness: 0.98,
      metalness: 0.0,
      envMapIntensity: 0.0,
    });
    const floorMesh = new THREE.Mesh(new THREE.CircleGeometry(24, 64), floorMat);
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.y = 0;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const contactTex = createRadialShadowTexture();
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const contactPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.2), contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = 0.004;
    scene.add(contactPlane);

    let currentAssembly: ProductAssembly | null = null;
    const managedTextures: THREE.Texture[] = [];

    function disposeCurrentAssembly() {
      if (!currentAssembly) return;
      scene.remove(currentAssembly.root);
      currentAssembly.root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m.dispose());
        }
      });
      currentAssembly = null;
    }

    function clearManagedTextures() {
      while (managedTextures.length > 0) {
        managedTextures.pop()?.dispose();
      }
    }

    let currentExplode = configRef.current.explodeAmount;
    let cameraTransitionActive = false;

    function syncTextures() {
      if (!currentAssembly) return;
      clearManagedTextures();
      const cfg = configRef.current;
      const activeArtwork = cfg.customArtworks[cfg.product];
      const customImg = activeArtwork ? customImageCacheRef.current.get(activeArtwork.url) ?? null : null;
      const strapArtwork = cfg.lanyardStrapArtwork;
      const customStrapImg = strapArtwork
        ? customImageCacheRef.current.get(strapArtwork.url) ?? null
        : null;

      const activeFinish = cfg.materialsByProduct[cfg.product];
      const bumpTex = createSubstrateBumpTexture(activeFinish, maxAniso);
      managedTextures.push(bumpTex);

      if (currentAssembly.materials.lanyardStrap) {
        const strapTex = createLanyardStrapTexture(cfg, maxAniso, customStrapImg);
        managedTextures.push(strapTex);
        currentAssembly.materials.lanyardStrap.map = strapTex;
        currentAssembly.materials.lanyardStrap.bumpMap = bumpTex;
        currentAssembly.materials.lanyardStrap.needsUpdate = true;
      }

      if (currentAssembly.materials.badgeCardFront) {
        const cardBumpTex = createSubstrateBumpTexture(cfg.badgeCardMaterial, maxAniso);
        managedTextures.push(cardBumpTex);
        const badgeTex = createBadgeCardTexture(cfg, maxAniso, customImg);
        managedTextures.push(badgeTex);
        currentAssembly.materials.badgeCardFront.map = badgeTex;
        currentAssembly.materials.badgeCardFront.bumpMap = cardBumpTex;
        currentAssembly.materials.badgeCardFront.needsUpdate = true;
      }

      if (currentAssembly.materials.bannerSheet) {
        const bannerTex = createBannerTexture(cfg, maxAniso, customImg);
        managedTextures.push(bannerTex);
        currentAssembly.materials.bannerSheet.map = bannerTex;
        currentAssembly.materials.bannerSheet.bumpMap = bumpTex;
        currentAssembly.materials.bannerSheet.needsUpdate = true;
      }

      if (currentAssembly.materials.backdropWall) {
        const wallTex = createBackdropTexture(cfg, maxAniso, customImg);
        managedTextures.push(wallTex);
        currentAssembly.materials.backdropWall.map = wallTex;
        currentAssembly.materials.backdropWall.bumpMap = bumpTex;
        currentAssembly.materials.backdropWall.needsUpdate = true;
      }

      if (currentAssembly.materials.backdropWing) {
        const wingTex = createWingTexture(cfg, maxAniso);
        managedTextures.push(wingTex);
        currentAssembly.materials.backdropWing.map = wingTex;
        currentAssembly.materials.backdropWing.needsUpdate = true;
      }

      if (currentAssembly.materials.ledScreen) {
        const ledTex = createLedScreenTexture(cfg, maxAniso, customImg);
        managedTextures.push(ledTex);
        currentAssembly.materials.ledScreen.map = ledTex;
        currentAssembly.materials.ledScreen.emissiveMap = ledTex;
        currentAssembly.materials.ledScreen.needsUpdate = true;
      }

      if (currentAssembly.materials.gateBannerSheet) {
        const gateTex = createGateBannerTexture(cfg, maxAniso, customImg);
        managedTextures.push(gateTex);
        currentAssembly.materials.gateBannerSheet.map = gateTex;
        currentAssembly.materials.gateBannerSheet.bumpMap = bumpTex;
        currentAssembly.materials.gateBannerSheet.needsUpdate = true;
      }

      currentAssembly.materials.accentEmissive.forEach((m) => {
        m.color.set(cfg.accentColor);
        m.emissive.set(cfg.accentColor);
      });

      requestRender();
    }

    function syncMaterials() {
      if (!currentAssembly) return;
      const cfg = configRef.current;
      const activeFinish = cfg.materialsByProduct[cfg.product];

      currentAssembly.materials.hardwareMetals.forEach((m) =>
        applyHardwareFinish(m, cfg.hardwareFinish),
      );
      if (currentAssembly.materials.lanyardStrap) {
        applyMaterialFinish(currentAssembly.materials.lanyardStrap, activeFinish);
      }
      if (currentAssembly.materials.badgeCardFront) {
        applyBadgeCardMaterial(currentAssembly.materials.badgeCardFront, cfg.badgeCardMaterial);
      }
      if (currentAssembly.materials.bannerSheet) {
        applyMaterialFinish(currentAssembly.materials.bannerSheet, activeFinish);
      }
      if (currentAssembly.materials.backdropWall) {
        applyMaterialFinish(currentAssembly.materials.backdropWall, activeFinish);
      }
      if (currentAssembly.materials.gateBannerSheet) {
        applyMaterialFinish(currentAssembly.materials.gateBannerSheet, activeFinish);
      }
      // Rebuild bump & LED pitch overlay when material selection changes
      syncTextures();
    }

    function syncStudioEnv(env: StudioEnvironment) {
      if (env === 'bright_expo') {
        scene.background = new THREE.Color(0xe6e9ef);
        scene.fog = new THREE.FogExp2(0xe6e9ef, 0.024);
        floorMat.map = lightGridTex;
        floorMat.needsUpdate = true;
        ambientLight.intensity = 1.75;
        hemiLight.color.setHex(0xffffff);
        hemiLight.groundColor.setHex(0xcbd5e1);
        hemiLight.intensity = 0.45;
        keyLight.intensity = 0.75;
        rimLight.intensity = 0.2;
        contactMat.opacity = 0.26;
      } else if (env === 'night_stage') {
        scene.background = new THREE.Color(0x07080d);
        scene.fog = new THREE.FogExp2(0x07080d, 0.042);
        floorMat.map = darkGridTex;
        floorMat.needsUpdate = true;
        ambientLight.intensity = 1.2;
        hemiLight.color.setHex(0xe2e8f0);
        hemiLight.groundColor.setHex(0x090b10);
        hemiLight.intensity = 0.35;
        keyLight.intensity = 1.1;
        rimLight.intensity = 0.35;
        contactMat.opacity = 0.52;
      } else {
        scene.background = new THREE.Color(0x0f1219);
        scene.fog = new THREE.FogExp2(0x0f1219, 0.036);
        floorMat.map = darkGridTex;
        floorMat.needsUpdate = true;
        ambientLight.intensity = 1.65;
        hemiLight.color.setHex(0xf8fafc);
        hemiLight.groundColor.setHex(0x334155);
        hemiLight.intensity = 0.42;
        keyLight.intensity = 0.85;
        rimLight.intensity = 0.25;
        contactMat.opacity = 0.42;
      }
      requestRender();
    }

    function rebuildProduct(product: MockupProductType) {
      disposeCurrentAssembly();
      const cfg = configRef.current;
      const dims = cfg.dimensions[product];
      const activeFinish = cfg.materialsByProduct[product];
      currentAssembly = buildProductAssembly(
        product,
        cfg.hardwareFinish,
        activeFinish,
        cfg.badgeCardMaterial,
        cfg.accentColor,
        dims,
        cfg.dimensionUnit,
      );
      scene.add(currentAssembly.root);

      if (product === 'lanyard' || product === 'banner') {
        contactPlane.scale.set(0.4, 0.4, 1);
      } else {
        contactPlane.scale.set(1.15, 1.0, 1);
      }

      currentExplode = cfg.explodeAmount;
      currentAssembly.explodables.forEach((part) => {
        part.object.position.copy(part.basePos).addScaledVector(part.explodeOffset, currentExplode);
      });

      syncTextures();
      requestRender();
    }

    function triggerCameraMove(product: MockupProductType, preset: CameraPreset) {
      const goal = getCameraGoal(product, preset);
      _camPosGoal.copy(goal.pos);
      _camTargetGoal.copy(goal.target);
      cameraTransitionActive = true;
      scheduleLoop();
    }

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let loopRunning = false;
    const clock = new THREE.Clock();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function stepSimulation(dt: number): boolean {
      let needsMoreFrames = false;
      const clampedDt = Math.min(dt, 0.05);

      const targetExplode = configRef.current.explodeAmount;
      if (Math.abs(currentExplode - targetExplode) > 0.001) {
        currentExplode = THREE.MathUtils.damp(currentExplode, targetExplode, 9, clampedDt);
        if (Math.abs(currentExplode - targetExplode) <= 0.001) {
          currentExplode = targetExplode;
        } else {
          needsMoreFrames = true;
        }
        if (currentAssembly) {
          currentAssembly.explodables.forEach((part) => {
            part.object.position
              .copy(part.basePos)
              .addScaledVector(part.explodeOffset, currentExplode);
          });
        }
      }

      if (cameraTransitionActive) {
        const lambda = 7.5;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, _camPosGoal.x, lambda, clampedDt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _camPosGoal.y, lambda, clampedDt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _camPosGoal.z, lambda, clampedDt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetGoal.x, lambda, clampedDt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetGoal.y, lambda, clampedDt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetGoal.z, lambda, clampedDt);

        if (
          camera.position.distanceTo(_camPosGoal) < 0.008 &&
          controls.target.distanceTo(_camTargetGoal) < 0.008
        ) {
          camera.position.copy(_camPosGoal);
          controls.target.copy(_camTargetGoal);
          cameraTransitionActive = false;
        } else {
          needsMoreFrames = true;
        }
      }

      if (configRef.current.autoRotate) {
        if (isSoftwareGl) {
          const angle = clampedDt * 0.45;
          const offset = camera.position.clone().sub(controls.target);
          offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, angle);
          camera.position.copy(controls.target).add(offset);
        }
        needsMoreFrames = true;
      }

      controls.update();
      return needsMoreFrames;
    }

    function requestRender() {
      if (loopRunning) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        renderDirty = false;
        const dt = clock.getDelta();
        const more = stepSimulation(dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (more) {
            scheduleLoop();
          } else if (renderDirty) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    function tickLoop() {
      const dt = clock.getDelta();
      const more = stepSimulation(dt);
      renderer.render(scene, camera);
      if (more) {
        if (isSoftwareGl) afterDraw(tickLoop);
        else frameId = requestAnimationFrame(tickLoop);
      } else {
        loopRunning = false;
      }
    }

    function scheduleLoop() {
      if (loopRunning) return;
      loopRunning = true;
      clock.getDelta();
      if (isSoftwareGl) afterDraw(tickLoop);
      else frameId = requestAnimationFrame(tickLoop);
    }

    controls.addEventListener('start', () => {
      cameraTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    syncStudioEnv(configRef.current.studioEnv);
    rebuildProduct(configRef.current.product);
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    requestRender();

    sceneApiRef.current = {
      rebuildProduct,
      syncTextures,
      syncMaterials,
      syncStudioEnv,
      triggerCameraMove,
      requestRender,
      setAutoRotate: (active: boolean) => {
        controls.autoRotate = active && !isSoftwareGl;
        if (active) scheduleLoop();
        else requestRender();
      },
    };

    onRegisterExport(() => {
      renderer.render(scene, camera);
      const dataUrl = renderer.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      link.download = `latilo-design-${configRef.current.product}.png`;
      link.href = dataUrl;
      link.click();
    });

    return () => {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      disposeCurrentAssembly();
      clearManagedTextures();
      darkGridTex.dispose();
      lightGridTex.dispose();
      contactTex.dispose();
      floorMesh.geometry.dispose();
      floorMat.dispose();
      contactPlane.geometry.dispose();
      contactMat.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeDims = config.dimensions[config.product];
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.rebuildProduct(config.product);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    config.product,
    config.dimensionUnit,
    activeDims.width,
    activeDims.height,
    activeDims.strapWidth,
    activeDims.strapLength,
  ]);

  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;
    api.triggerCameraMove(config.product, config.cameraPreset);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.product, config.cameraPreset, cameraRequestNonce]);

  const activeArtwork = config.customArtworks[config.product];
  useEffect(() => {
    const api = sceneApiRef.current;
    if (!api) return;

    const pendingUrls: string[] = [];
    if (activeArtwork && !customImageCacheRef.current.has(activeArtwork.url)) {
      pendingUrls.push(activeArtwork.url);
    }
    if (
      config.product === 'lanyard' &&
      config.lanyardStrapArtwork &&
      !customImageCacheRef.current.has(config.lanyardStrapArtwork.url)
    ) {
      pendingUrls.push(config.lanyardStrapArtwork.url);
    }

    if (pendingUrls.length > 0) {
      pendingUrls.forEach((url) => {
        const img = new Image();
        img.onload = () => {
          customImageCacheRef.current.set(url, img);
          sceneApiRef.current?.syncTextures();
        };
        img.src = url;
      });
      return;
    }

    api.syncTextures();
  }, [
    config.product,
    activeArtwork,
    config.lanyardStrapArtwork,
    config.lanyardStrapFitMode,
    config.themeId,
    config.eventName,
    config.subtitle,
    config.dateVenue,
    config.passRole,
    config.attendeeName,
    config.primaryColor,
    config.accentColor,
    config.surfaceColor,
    config.colorMode,
    config.imageFitMode,
    config.dimensionUnit,
  ]);

  const activeMaterial = config.materialsByProduct[config.product];
  useEffect(() => {
    sceneApiRef.current?.syncMaterials();
  }, [config.hardwareFinish, activeMaterial, config.badgeCardMaterial]);

  useEffect(() => {
    sceneApiRef.current?.syncStudioEnv(config.studioEnv);
  }, [config.studioEnv]);

  useEffect(() => {
    sceneApiRef.current?.requestRender();
  }, [config.explodeAmount]);

  useEffect(() => {
    sceneApiRef.current?.setAutoRotate(config.autoRotate);
  }, [config.autoRotate]);

  return (
    <div className="relative w-full h-full">
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />
      {(contextLost || webglUnsupported) && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0e1015] text-slate-200 p-8 text-center">
          <div className="max-w-md space-y-3 border border-slate-800 rounded-xl p-6 bg-[#14171f]">
            <h2 className="font-display text-lg font-semibold text-white">
              {webglUnsupported ? 'Trình duyệt chưa hỗ trợ WebGL' : 'Đang khôi phục khung cảnh 3D'}
            </h2>
            <p className="text-sm text-slate-400">
              {webglUnsupported
                ? 'Vui lòng bật tăng tốc phần cứng (Hardware Acceleration) hoặc sử dụng trình duyệt hiện đại để xem mockup 3D.'
                : 'Kết nối đồ họa WebGL tạm thời gián đoạn và sẽ tự động khôi phục.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
