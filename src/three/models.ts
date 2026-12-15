import * as THREE from 'three';
import {
  toPhysicalMm,
  type BadgeCardMaterial,
  type DimensionUnit,
  type HardwareFinish,
  type MaterialFinish,
  type MockupProductType,
  type ProductDimensions,
} from '../types/mockup';

export interface ExplodablePart {
  object: THREE.Object3D;
  basePos: THREE.Vector3;
  explodeOffset: THREE.Vector3;
}

export interface ProductAssembly {
  root: THREE.Group;
  explodables: ExplodablePart[];
  materials: {
    lanyardStrap?: THREE.MeshLambertMaterial;
    badgeCardFront?: THREE.MeshLambertMaterial;
    badgeCardBack?: THREE.MeshLambertMaterial;
    bannerSheet?: THREE.MeshLambertMaterial;
    backdropWall?: THREE.MeshLambertMaterial;
    backdropWing?: THREE.MeshLambertMaterial;
    ledScreen?: THREE.MeshStandardMaterial;
    gateBannerSheet?: THREE.MeshLambertMaterial;
    hardwareMetals: THREE.MeshPhysicalMaterial[];
    accentEmissive: THREE.MeshStandardMaterial[];
  };
}

function createRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  s.moveTo(-hw + cr, -hh);
  s.lineTo(hw - cr, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  s.lineTo(hw, hh - cr);
  s.quadraticCurveTo(hw, hh, hw - cr, hh);
  s.lineTo(-hw + cr, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  s.lineTo(-hw, -hh + cr);
  s.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  return s;
}

function createRibbonGeometry(
  points: THREE.Vector3[],
  segments: number,
  width: number,
  thickness: number,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.35);
  const frames = curve.computeFrenetFrames(segments, false);
  const sampled = curve.getPoints(segments);

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const halfW = width / 2;
  const halfT = thickness / 2;
  const tangent = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const p = sampled[i];
    tangent.copy(frames.tangents[i]).normalize();

    const tNorm = i / segments;
    const archFactor = Math.sin(tNorm * Math.PI);
    const radialOut = new THREE.Vector3(p.x, (p.y - 1.55) * 0.5, p.z).normalize();
    const frontDir = new THREE.Vector3(0, 0, 1);
    const faceDir = frontDir.clone().lerp(radialOut, archFactor * 0.72).normalize();

    const widthDir = new THREE.Vector3().crossVectors(tangent, faceDir).normalize();
    if (widthDir.lengthSq() < 0.001) widthDir.set(1, 0, 0);
    const thickDir = new THREE.Vector3().crossVectors(widthDir, tangent).normalize();

    const c0 = p.clone().addScaledVector(widthDir, -halfW).addScaledVector(thickDir, halfT);
    const c1 = p.clone().addScaledVector(widthDir, halfW).addScaledVector(thickDir, halfT);
    const c2 = p.clone().addScaledVector(widthDir, halfW).addScaledVector(thickDir, -halfT);
    const c3 = p.clone().addScaledVector(widthDir, -halfW).addScaledVector(thickDir, -halfT);

    positions.push(
      c0.x, c0.y, c0.z,
      c1.x, c1.y, c1.z,
      c2.x, c2.y, c2.z,
      c3.x, c3.y, c3.z,
    );

    const u = tNorm;
    uvs.push(u, 0, u, 1, u, 1, u, 0);
  }

  for (let i = 0; i < segments; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    indices.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeHardwareMaterial(finish: HardwareFinish): THREE.MeshPhysicalMaterial {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xd8dee9,
    metalness: 0.85,
    roughness: 0.3,
    anisotropy: 0.45,
  });
  applyHardwareFinish(mat, finish);
  return mat;
}

export function applyHardwareFinish(mat: THREE.MeshPhysicalMaterial, finish: HardwareFinish) {
  if (finish === 'brushed_silver') {
    mat.color.setHex(0xd4dce6);
    mat.metalness = 0.85;
    mat.roughness = 0.28;
  } else if (finish === 'champagne_gold') {
    mat.color.setHex(0xd6b06b);
    mat.metalness = 0.88;
    mat.roughness = 0.28;
  } else {
    mat.color.setHex(0x232730);
    mat.metalness = 0.72;
    mat.roughness = 0.44;
  }
  mat.needsUpdate = true;
}

/**
 * Printed graphic surfaces use diffuse-only MeshLambertMaterial with zero specular
 * and zero environment map leakage so CMYK/RGB designs never clip or glare ("cháy sáng").
 */
function makeMattePrintMaterial(side: THREE.Side = THREE.FrontSide): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({
    color: 0xffffff,
    reflectivity: 0.0,
    envMapIntensity: 0.0,
    side,
  });
}

export function applyMaterialFinish(mat: THREE.MeshLambertMaterial, finish: MaterialFinish) {
  mat.reflectivity = 0.0;
  mat.envMapIntensity = 0.0;
  switch (finish) {
    case 'satin_ribbon':
      mat.bumpScale = 0.004;
      mat.color.setHex(0xffffff);
      break;
    case 'poly_woven':
      mat.bumpScale = 0.018;
      mat.color.setHex(0xf8fafc);
      break;
    case 'nylon_matte':
      mat.bumpScale = 0.01;
      mat.color.setHex(0xf4f6f8);
      break;
    case 'seg_silk':
      mat.bumpScale = 0.004;
      mat.color.setHex(0xffffff);
      break;
    case 'canvas_matte':
      mat.bumpScale = 0.022;
      mat.color.setHex(0xfcfbf8);
      break;
    case 'mesh_wind':
      mat.bumpScale = 0.026;
      mat.color.setHex(0xf5f7fa);
      break;
    default:
      mat.bumpScale = 0.008;
      mat.color.setHex(0xffffff);
      break;
  }
  mat.needsUpdate = true;
}

export function applyBadgeCardMaterial(
  mat: THREE.MeshLambertMaterial,
  cardMaterial: BadgeCardMaterial,
) {
  mat.reflectivity = 0.0;
  mat.envMapIntensity = 0.0;
  switch (cardMaterial) {
    case 'metal_matte':
      mat.bumpScale = 0.012;
      mat.color.setHex(0xf1f5f9);
      break;
    case 'paper_laminated':
      mat.bumpScale = 0.006;
      mat.color.setHex(0xfdfcf9);
      break;
    case 'pvc_semi':
      mat.bumpScale = 0.002;
      mat.color.setHex(0xffffff);
      break;
    case 'pvc_matte':
    default:
      mat.bumpScale = 0.008;
      mat.color.setHex(0xfafafa);
      break;
  }
  mat.needsUpdate = true;
}

/**
 * Reusable Bục phát biểu (Speaker Lectern with Microphone)
 */
function buildPodium(metalMat: THREE.MeshPhysicalMaterial): THREE.Group {
  const podium = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x2a1d17,
    roughness: 0.78,
    metalness: 0.05,
    envMapIntensity: 0.15,
  });
  const frontPanelMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.85,
    metalness: 0.02,
    envMapIntensity: 0.1,
  });

  // Base plinth
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.52), metalMat);
  base.position.y = 0.03;
  base.castShadow = true;
  base.receiveShadow = true;
  podium.add(base);

  // Main angled body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 1.04, 0.38), woodMat);
  body.position.y = 0.58;
  body.castShadow = true;
  body.receiveShadow = true;
  podium.add(body);

  // Decorative front accent inlay
  const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.74, 0.02), frontPanelMat);
  inlay.position.set(0, 0.6, 0.195);
  podium.add(inlay);

  // Slanted reading desk top
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.045, 0.48), woodMat);
  top.position.set(0, 1.12, 0.02);
  top.rotation.x = 0.16;
  top.castShadow = true;
  podium.add(top);

  // Chrome gooseneck microphone
  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.14, 1.14, -0.06),
    new THREE.Vector3(-0.12, 1.28, -0.04),
    new THREE.Vector3(-0.04, 1.35, 0.06),
  ]);
  const micStem = new THREE.Mesh(new THREE.TubeGeometry(micCurve, 16, 0.006, 8, false), metalMat);
  podium.add(micStem);

  const micFoam = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.95 }),
  );
  micFoam.position.set(-0.04, 1.35, 0.06);
  podium.add(micFoam);

  return podium;
}

/**
 * Reusable Ghế đại biểu (White Sculpted VIP Delegate Chair on Chrome Pedestal, as in reference photo)
 */
function buildDelegateChair(metalMat: THREE.MeshPhysicalMaterial): THREE.Group {
  const chair = new THREE.Group();
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f6,
    roughness: 0.65,
    metalness: 0.02,
    envMapIntensity: 0.15,
  });

  // Circular chrome pedestal base
  const pedBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.025, 24), metalMat);
  pedBase.position.y = 0.0125;
  pedBase.castShadow = true;
  pedBase.receiveShadow = true;
  chair.add(pedBase);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 0.42, 16), metalMat);
  stem.position.y = 0.22;
  stem.castShadow = true;
  chair.add(stem);

  // Cushioned seat shell
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.21, 0.09, 24), seatMat);
  seat.position.y = 0.45;
  seat.castShadow = true;
  chair.add(seat);

  // Curved wrap-around backrest
  const backGeo = new THREE.CylinderGeometry(0.26, 0.24, 0.36, 24, 1, true, Math.PI * 0.65, Math.PI * 0.7);
  const backMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f6,
    roughness: 0.65,
    side: THREE.DoubleSide,
    envMapIntensity: 0.15,
  });
  const backrest = new THREE.Mesh(backGeo, backMat);
  backrest.position.y = 0.64;
  backrest.castShadow = true;
  chair.add(backrest);

  return chair;
}

/**
 * Reusable PA Speaker Stack (Line Array + Subwoofers flanking stage)
 */
function buildSpeakerStack(): THREE.Group {
  const stack = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({
    color: 0x16181e,
    roughness: 0.85,
    metalness: 0.1,
    envMapIntensity: 0.1,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.9,
    metalness: 0.2,
  });

  // Bottom dual subwoofers
  for (let i = 0; i < 2; i++) {
    const sub = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.46, 0.48), cabMat);
    sub.position.y = 0.23 + i * 0.47;
    sub.castShadow = true;
    stack.add(sub);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.02), grilleMat);
    grille.position.set(0, 0.23 + i * 0.47, 0.24);
    stack.add(grille);
  }

  // Top array cabinets
  for (let i = 0; i < 3; i++) {
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.25, 0.36), cabMat);
    topBox.position.set(0, 1.12 + i * 0.27, 0.02);
    topBox.rotation.x = i * 0.05;
    topBox.castShadow = true;
    stack.add(topBox);
  }

  return stack;
}

/**
 * 1. LANYARD & VIP BADGE ASSEMBLY (Dynamic card size + strap width)
 */
export function buildLanyardAssembly(
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  badgeCardMaterial: BadgeCardMaterial,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  const metalMat = makeHardwareMaterial(hardwareFinish);
  hardwareMetals.push(metalMat);

  const darkMetalMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b1f27,
    metalness: 0.65,
    roughness: 0.45,
  });
  hardwareMetals.push(darkMetalMat);

  // Studio Display T-Stand (Grounded flush at y = 0)
  const standGroup = new THREE.Group();
  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.42, 0),
    new THREE.Vector2(0.42, 0.025),
    new THREE.Vector2(0.38, 0.045),
    new THREE.Vector2(0.08, 0.055),
    new THREE.Vector2(0.04, 0.07),
    new THREE.Vector2(0, 0.07),
  ];
  const baseMesh = new THREE.Mesh(
    new THREE.LatheGeometry(baseProfile, 48),
    new THREE.MeshStandardMaterial({ color: 0x181b22, metalness: 0.45, roughness: 0.55 }),
  );
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  standGroup.add(baseMesh);

  const rodMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 2.02, 24), metalMat);
  rodMesh.position.set(0, 1.04, -0.09);
  rodMesh.castShadow = true;
  standGroup.add(rodMesh);

  const collarMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.055, 24), darkMetalMat);
  collarMesh.position.set(0, 2.03, -0.09);
  standGroup.add(collarMesh);

  const hangerArm = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 20), metalMat);
  hangerArm.rotation.x = Math.PI / 2;
  hangerArm.position.set(0, 2.03, -0.03);
  standGroup.add(hangerArm);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 24), metalMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 2.03, 0.02);
  crossbar.castShadow = true;
  standGroup.add(crossbar);

  [-0.245, 0.245].forEach((xPos) => {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.019, 16, 16), darkMetalMat);
    cap.position.set(xPos, 2.03, 0.02);
    standGroup.add(cap);
  });
  root.add(standGroup);

  // Hanging Lanyard & Badge Group
  const lanyardGroup = new THREE.Group();
  lanyardGroup.position.set(0, 2.03, 0.02);

  const strapWidthUnits = THREE.MathUtils.clamp((dims.strapWidth ?? 20) * 0.0034, 0.04, 0.11);
  const strapDropScale = THREE.MathUtils.clamp((dims.strapLength ?? 900) / 900, 0.85, 1.15);

  const ribbonPoints = [
    new THREE.Vector3(-0.016, -1.04 * strapDropScale, 0.02),
    new THREE.Vector3(-0.095, -0.62 * strapDropScale, 0.028),
    new THREE.Vector3(-0.175, -0.18 * strapDropScale, 0.022),
    new THREE.Vector3(-0.155, 0.022, 0.0),
    new THREE.Vector3(0.0, 0.028, -0.012),
    new THREE.Vector3(0.155, 0.022, 0.0),
    new THREE.Vector3(0.175, -0.18 * strapDropScale, 0.022),
    new THREE.Vector3(0.095, -0.62 * strapDropScale, 0.028),
    new THREE.Vector3(0.016, -1.04 * strapDropScale, 0.02),
  ];

  const strapGeo = createRibbonGeometry(ribbonPoints, 120, strapWidthUnits, 0.0045);
  const strapMat = makeMattePrintMaterial(THREE.DoubleSide);
  applyMaterialFinish(strapMat, materialFinish);

  const strapMesh = new THREE.Mesh(strapGeo, strapMat);
  strapMesh.castShadow = true;
  strapMesh.receiveShadow = true;
  lanyardGroup.add(strapMesh);

  const claspMesh = new THREE.Mesh(
    new THREE.BoxGeometry(strapWidthUnits * 1.25, 0.065, 0.028),
    darkMetalMat,
  );
  claspMesh.position.set(0, 0.028, -0.012);
  claspMesh.castShadow = true;
  lanyardGroup.add(claspMesh);

  const crimpY = -1.065 * strapDropScale;
  const crimpShape = new THREE.Shape();
  crimpShape.moveTo(-0.046, 0.035);
  crimpShape.lineTo(0.046, 0.035);
  crimpShape.lineTo(0.03, -0.035);
  crimpShape.lineTo(-0.03, -0.035);
  crimpShape.closePath();

  const crimpGeo = new THREE.ExtrudeGeometry(crimpShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3,
  });
  crimpGeo.center();
  const crimpMesh = new THREE.Mesh(crimpGeo, metalMat);
  crimpMesh.position.set(0, crimpY, 0.022);
  crimpMesh.castShadow = true;
  lanyardGroup.add(crimpMesh);

  const swivelBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.038, 20), metalMat);
  swivelBarrel.position.set(0, crimpY - 0.05, 0.022);
  swivelBarrel.castShadow = true;
  lanyardGroup.add(swivelBarrel);

  const hookRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0065, 14, 28), metalMat);
  hookRing.position.set(0, crimpY - 0.093, 0.022);
  hookRing.castShadow = true;
  lanyardGroup.add(hookRing);

  // Dynamic Badge Card dimensions (mm) scaled comfortably for studio inspection
  const cardRatio = dims.width / Math.max(1, dims.height);
  const baseCardHeight = THREE.MathUtils.clamp(dims.height * 0.0048, 0.3, 0.64);
  const cardW = baseCardHeight * cardRatio;
  const cardH = baseCardHeight;
  const badgeCenterY = crimpY - 0.13 - cardH / 2;
  const badgeZ = 0.022;

  // Rigid Holder Frame (Behind card, no glossy front lens to avoid glare!)
  const frameOuter = createRoundedRectShape(cardW + 0.036, cardH + 0.04, 0.022);
  const frameInner = createRoundedRectShape(cardW - 0.006, cardH - 0.006, 0.012);
  frameOuter.holes.push(frameInner);

  const frameGeo = new THREE.ExtrudeGeometry(frameOuter, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 2,
  });
  frameGeo.center();
  const frameMesh = new THREE.Mesh(frameGeo, darkMetalMat);
  frameMesh.position.set(0, badgeCenterY, badgeZ - 0.008);
  frameMesh.castShadow = true;
  lanyardGroup.add(frameMesh);
  explodables.push({
    object: frameMesh,
    basePos: frameMesh.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, -0.18),
  });

  const tabMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.034, 0.012), metalMat);
  tabMesh.position.set(0, badgeCenterY + cardH / 2 + 0.024, badgeZ - 0.004);
  lanyardGroup.add(tabMesh);
  explodables.push({
    object: tabMesh,
    basePos: tabMesh.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0.06, -0.18),
  });

  // Printed Matte VIP Card Insert (Zero specular glare, independent material)
  const cardGeo = new THREE.BoxGeometry(cardW, cardH, 0.008);
  const cardFrontMat = makeMattePrintMaterial();
  applyBadgeCardMaterial(cardFrontMat, badgeCardMaterial);
  const cardBackMat = new THREE.MeshLambertMaterial({
    color: 0x161922,
    reflectivity: 0,
    envMapIntensity: 0,
  });
  const cardSideMat = new THREE.MeshLambertMaterial({
    color: 0xe2e8f0,
    reflectivity: 0,
    envMapIntensity: 0,
  });
  const cardMesh = new THREE.Mesh(cardGeo, [
    cardSideMat,
    cardSideMat,
    cardSideMat,
    cardSideMat,
    cardFrontMat,
    cardBackMat,
  ]);
  cardMesh.position.set(0, badgeCenterY, badgeZ);
  cardMesh.castShadow = true;
  lanyardGroup.add(cardMesh);
  explodables.push({
    object: cardMesh,
    basePos: cardMesh.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.12),
  });

  root.add(lanyardGroup);

  return {
    root,
    explodables,
    materials: {
      lanyardStrap: strapMat,
      badgeCardFront: cardFrontMat,
      badgeCardBack: cardBackMat,
      hardwareMetals,
      accentEmissive,
    },
  };
}

/**
 * 2. ROLL-UP STANDEE BANNER (Dynamic Width × Height cm)
 */
export function buildBannerAssembly(
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  const metalMat = makeHardwareMaterial(hardwareFinish);
  hardwareMetals.push(metalMat);

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    metalness: 0.45,
    roughness: 0.55,
  });

  const bannerW = THREE.MathUtils.clamp(dims.width / 1000, 0.45, 2.2);
  const bannerH = THREE.MathUtils.clamp(dims.height / 1000, 1.0, 3.0);
  const cassetteW = bannerW + 0.06;

  // Cassette Base
  const baseGroup = new THREE.Group();
  const cassetteShape = new THREE.Shape();
  cassetteShape.moveTo(-0.11, 0.012);
  cassetteShape.lineTo(0.11, 0.012);
  cassetteShape.quadraticCurveTo(0.125, 0.055, 0.055, 0.095);
  cassetteShape.lineTo(-0.04, 0.095);
  cassetteShape.quadraticCurveTo(-0.125, 0.06, -0.11, 0.012);

  const cassetteGeo = new THREE.ExtrudeGeometry(cassetteShape, {
    depth: cassetteW,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 4,
  });
  cassetteGeo.rotateY(Math.PI / 2);
  cassetteGeo.translate(-cassetteW / 2, 0, 0);

  const cassetteMesh = new THREE.Mesh(cassetteGeo, metalMat);
  cassetteMesh.castShadow = true;
  cassetteMesh.receiveShadow = true;
  baseGroup.add(cassetteMesh);

  const footSpan = cassetteW * 0.34;
  [-footSpan, footSpan].forEach((xPos) => {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.016, 0.44), metalMat);
    foot.position.set(xPos, 0.008, 0.02);
    foot.castShadow = true;
    baseGroup.add(foot);
  });

  [-cassetteW / 2 - 0.008, cassetteW / 2 + 0.008].forEach((xCap) => {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.088, 0.21), darkTrimMat);
    cap.position.set(xCap, 0.054, 0.0);
    baseGroup.add(cap);
  });
  root.add(baseGroup);

  // Rear Telescoping Pole
  const poleGroup = new THREE.Group();
  const lowerH = bannerH * 0.56;
  const upperH = bannerH * 0.48;
  const lowerPole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, lowerH, 20), metalMat);
  lowerPole.position.set(0, 0.09 + lowerH / 2, -0.055);
  lowerPole.castShadow = true;
  poleGroup.add(lowerPole);

  const upperPole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, upperH, 20), metalMat);
  upperPole.position.set(0, 0.09 + lowerH + upperH / 2 - 0.04, -0.055);
  upperPole.castShadow = true;
  poleGroup.add(upperPole);

  const topHook = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.03, 0.08), darkTrimMat);
  topHook.position.set(0, 0.09 + bannerH + 0.01, -0.02);
  poleGroup.add(topHook);

  root.add(poleGroup);
  explodables.push({
    object: poleGroup,
    basePos: poleGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, -0.25),
  });

  // Top Snap Rail
  const topRailGroup = new THREE.Group();
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(bannerW + 0.03, 0.032, 0.028), metalMat);
  railBar.position.set(0, 0.09 + bannerH, 0.015);
  railBar.castShadow = true;
  topRailGroup.add(railBar);
  root.add(topRailGroup);
  explodables.push({
    object: topRailGroup,
    basePos: topRailGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0.16, 0.14),
  });

  // Matte Printed Banner Sheet (flat/minimal gentle drape, zero glare)
  const bannerGeo = new THREE.PlaneGeometry(bannerW, bannerH, 8, 24);
  const pos = bannerGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const normY = (y + bannerH / 2) / bannerH;
    pos.setZ(i, -normY * 0.025);
  }
  bannerGeo.computeVertexNormals();

  const bannerMat = makeMattePrintMaterial(THREE.FrontSide);
  applyMaterialFinish(bannerMat, materialFinish);

  const bannerFront = new THREE.Mesh(bannerGeo, bannerMat);
  bannerFront.position.set(0, 0.09 + bannerH / 2, 0.024);
  bannerFront.castShadow = true;

  const bannerBack = new THREE.Mesh(
    bannerGeo,
    new THREE.MeshStandardMaterial({
      color: 0x333844,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0,
      side: THREE.BackSide,
    }),
  );
  bannerBack.position.copy(bannerFront.position);

  const sheetGroup = new THREE.Group();
  sheetGroup.add(bannerFront);
  sheetGroup.add(bannerBack);
  root.add(sheetGroup);
  explodables.push({
    object: sheetGroup,
    basePos: sheetGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.25),
  });

  return {
    root,
    explodables,
    materials: {
      bannerSheet: bannerMat,
      hardwareMetals,
      accentEmissive,
    },
  };
}

/**
 * 3. EVENT STAGE BACKDROP (1920x1080 ratio, Red Carpet Stage, Lectern, VIP Delegate Chairs & Speakers)
 * Inspired directly by the user's event hall reference diagram.
 */
export function buildBackdropAssembly(
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  accentHex: string,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  const metalMat = makeHardwareMaterial(hardwareFinish);
  hardwareMetals.push(metalMat);

  const wallW = THREE.MathUtils.clamp(dims.width / 1000, 2.5, 9.0);
  const wallH = THREE.MathUtils.clamp(dims.height / 1000, 1.5, 5.5);

  const stageMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b, // Red carpet stage as in reference photo
    roughness: 0.92,
    metalness: 0.0,
    envMapIntensity: 0.05,
  });

  const stageTrimMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.72,
    metalness: 0.25,
  });

  const ledMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.0,
    roughness: 0.4,
  });
  accentEmissive.push(ledMat);

  // --- Red Carpeted Stage Riser ---
  const stageW = Math.max(wallW + 1.5, 5.8);
  const stageD = 1.95;
  const stageH = 0.22;
  const stageMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, stageD), stageMat);
  stageMesh.position.set(0, stageH / 2, 0.35);
  stageMesh.receiveShadow = true;
  stageMesh.castShadow = true;
  root.add(stageMesh);

  // Stage front step & center catwalk strip
  const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.11, 0.32), stageTrimMat);
  stepMesh.position.set(0, 0.055, 0.35 + stageD / 2 + 0.16);
  root.add(stepMesh);

  const catwalkMat = new THREE.MeshStandardMaterial({
    color: 0x151821,
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.05,
  });
  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.03, 2.8), catwalkMat);
  catwalk.position.set(0, 0.015, 0.35 + stageD / 2 + 1.55);
  catwalk.receiveShadow = true;
  root.add(catwalk);

  // --- Main Flat 1920x1080 Backdrop Wall (Zero curvature distortion, zero specular glare) ---
  const wallGroup = new THREE.Group();
  const wallMat = makeMattePrintMaterial(THREE.DoubleSide);
  applyMaterialFinish(wallMat, materialFinish);

  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(wallW, wallH), wallMat);
  wallMesh.position.set(0, stageH + wallH / 2 + 0.04, -0.35);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallGroup.add(wallMesh);

  // Clean dark bezel frame around backdrop
  const frameTop = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.08, 0.05, 0.06), stageTrimMat);
  frameTop.position.set(0, stageH + wallH + 0.065, -0.36);
  wallGroup.add(frameTop);

  const frameBot = new THREE.Mesh(new THREE.BoxGeometry(wallW + 0.08, 0.05, 0.06), stageTrimMat);
  frameBot.position.set(0, stageH + 0.015, -0.36);
  wallGroup.add(frameBot);

  root.add(wallGroup);
  explodables.push({
    object: wallGroup,
    basePos: wallGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.38),
  });

  // --- Rear Aluminum Truss Frame ---
  const trussGroup = new THREE.Group();
  const trussSpan = Math.max(2.6, wallW * 0.72);
  [-trussSpan / 2, trussSpan / 2].forEach((xPos) => {
    [
      [-0.08, -0.08],
      [0.08, -0.08],
      [-0.08, 0.08],
      [0.08, 0.08],
    ].forEach(([ox, oz]) => {
      const chord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.016, 0.016, wallH + 0.14, 10),
        metalMat,
      );
      chord.position.set(xPos + ox, stageH + (wallH + 0.14) / 2, -0.58 + oz);
      trussGroup.add(chord);
    });
  });

  [0.08, -0.08].forEach((oz) => {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, trussSpan + 0.25, 10),
      metalMat,
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, stageH + wallH + 0.1, -0.58 + oz);
    trussGroup.add(beam);
  });

  root.add(trussGroup);
  explodables.push({
    object: trussGroup,
    basePos: trussGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, -0.45),
  });

  // --- Flanking Speaker Stacks & Standees (like uploaded reference) ---
  const wingMat = makeMattePrintMaterial(THREE.FrontSide);
  [-1, 1].forEach((side) => {
    const spk = buildSpeakerStack();
    spk.position.set(side * (wallW / 2 + 0.42), stageH, -0.18);
    spk.rotation.y = -side * 0.12;
    root.add(spk);

    // Flanking Wing Standee Board
    const wingGroup = new THREE.Group();
    wingGroup.position.set(side * (stageW / 2 - 0.35), stageH + 1.0, 0.22);
    wingGroup.rotation.y = -side * 0.14;

    const wingBoard = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.95, 0.04), stageTrimMat);
    wingBoard.castShadow = true;
    wingGroup.add(wingBoard);

    const wingGraphic = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.88), wingMat);
    wingGraphic.position.z = 0.022;
    wingGroup.add(wingGraphic);
    root.add(wingGroup);
  });

  // --- Bục phát biểu (Speaker Lectern on stage) ---
  const podium = buildPodium(metalMat);
  podium.position.set(-wallW * 0.36, stageH, 0.85);
  podium.rotation.y = 0.16;
  root.add(podium);
  explodables.push({
    object: podium,
    basePos: podium.position.clone(),
    explodeOffset: new THREE.Vector3(-0.35, 0, 0.35),
  });

  // --- Ghế đại biểu (6 White Swivel VIP Delegate Chairs flanking center runway) ---
  const chairsGroup = new THREE.Group();
  const chairZ = 0.35 + stageD / 2 + 0.65;
  [-2.05, -1.45, -0.9, 0.9, 1.45, 2.05].forEach((xPos) => {
    const chair = buildDelegateChair(metalMat);
    chair.position.set(xPos, 0, chairZ);
    chair.rotation.y = Math.PI; // Facing the stage
    chairsGroup.add(chair);
  });
  root.add(chairsGroup);
  explodables.push({
    object: chairsGroup,
    basePos: chairsGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.45),
  });

  return {
    root,
    explodables,
    materials: {
      backdropWall: wallMat,
      backdropWing: wingMat,
      hardwareMetals,
      accentEmissive,
    },
  };
}

/**
 * 4. MÀN HÌNH LED SÂN KHẤU (Default 1920x760 Ultrawide Ratio)
 */
export function buildLedScreenAssembly(
  hardwareFinish: HardwareFinish,
  accentHex: string,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  const metalMat = makeHardwareMaterial(hardwareFinish);
  hardwareMetals.push(metalMat);

  const ledW = THREE.MathUtils.clamp(dims.width / 1000, 3.0, 10.0);
  const ledH = THREE.MathUtils.clamp(dims.height / 1000, 1.2, 5.0);

  const darkCabinetMat = new THREE.MeshStandardMaterial({
    color: 0x11141b,
    roughness: 0.72,
    metalness: 0.35,
  });

  const stageMat = new THREE.MeshStandardMaterial({
    color: 0x181b24,
    roughness: 0.85,
    metalness: 0.1,
    envMapIntensity: 0.08,
  });

  const ledAccentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: new THREE.Color(accentHex),
    emissiveIntensity: 1.0,
  });
  accentEmissive.push(ledAccentMat);

  // Stage Riser
  const stageH = 0.32;
  const stageW = Math.max(ledW + 1.2, 6.4);
  const stageMesh = new THREE.Mesh(new THREE.BoxGeometry(stageW, stageH, 2.0), stageMat);
  stageMesh.position.set(0, stageH / 2, 0.25);
  stageMesh.receiveShadow = true;
  stageMesh.castShadow = true;
  root.add(stageMesh);

  const stageLedTrim = new THREE.Mesh(new THREE.BoxGeometry(stageW - 0.1, 0.02, 0.02), ledAccentMat);
  stageLedTrim.position.set(0, stageH - 0.04, 1.255);
  root.add(stageLedTrim);

  // LED Cabinet Housing & Screen
  const screenGroup = new THREE.Group();
  const screenCenterY = stageH + 0.38 + ledH / 2;

  const cabinet = new THREE.Mesh(
    new THREE.BoxGeometry(ledW + 0.12, ledH + 0.12, 0.14),
    darkCabinetMat,
  );
  cabinet.position.set(0, screenCenterY, -0.25);
  cabinet.castShadow = true;
  screenGroup.add(cabinet);

  // Active self-illuminated LED display surface (immune to room light washout)
  const ledScreenMat = new THREE.MeshStandardMaterial({
    color: 0x050608,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.96,
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.0,
  });
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(ledW, ledH), ledScreenMat);
  screenMesh.position.set(0, screenCenterY, -0.175);
  screenGroup.add(screenMesh);

  root.add(screenGroup);
  explodables.push({
    object: screenGroup,
    basePos: screenGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.35),
  });

  // Heavy Rigging Truss behind LED wall
  const trussGroup = new THREE.Group();
  const cols = 3;
  for (let i = 0; i < cols; i++) {
    const xPos = -ledW * 0.4 + (i * ledW * 0.8) / (cols - 1);
    const tower = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, stageH + 0.5 + ledH, 0.18),
      metalMat,
    );
    tower.position.set(xPos, (stageH + 0.5 + ledH) / 2, -0.52);
    trussGroup.add(tower);
  }
  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(ledW + 0.4, 0.18, 0.18), metalMat);
  topBeam.position.set(0, stageH + 0.52 + ledH, -0.52);
  trussGroup.add(topBeam);
  root.add(trussGroup);
  explodables.push({
    object: trussGroup,
    basePos: trussGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, -0.45),
  });

  // Flanking PA Speakers + Lectern
  [-1, 1].forEach((side) => {
    const spk = buildSpeakerStack();
    spk.position.set(side * (ledW / 2 + 0.38), stageH, -0.08);
    root.add(spk);
  });

  const podium = buildPodium(metalMat);
  podium.position.set(-ledW * 0.35, stageH, 0.72);
  podium.rotation.y = 0.15;
  root.add(podium);

  return {
    root,
    explodables,
    materials: {
      ledScreen: ledScreenMat,
      hardwareMetals,
      accentEmissive,
    },
  };
}

/**
 * 5. BĂNG RÔN TREO CỔNG (Default 1m x 5.5m overhead horizontal gate banner)
 */
export function buildGateBannerAssembly(
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  const metalMat = makeHardwareMaterial(hardwareFinish);
  hardwareMetals.push(metalMat);

  const bannerW = THREE.MathUtils.clamp(dims.width / 1000, 2.0, 10.0);
  const bannerH = THREE.MathUtils.clamp(dims.height / 1000, 0.5, 2.5);
  const pillarSpan = bannerW + 0.55;
  const archClearanceY = 2.65 + bannerH;

  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.75,
    metalness: 0.3,
  });

  // Two Truss Gate Pillars grounded at y = 0
  const gateFrameGroup = new THREE.Group();
  [-pillarSpan / 2, pillarSpan / 2].forEach((xPos) => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.035, 0.55), baseMat);
    plate.position.set(xPos, 0.0175, 0);
    plate.castShadow = true;
    plate.receiveShadow = true;
    gateFrameGroup.add(plate);

    [
      [-0.1, -0.1],
      [0.1, -0.1],
      [-0.1, 0.1],
      [0.1, 0.1],
    ].forEach(([ox, oz]) => {
      const chord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.018, 0.018, archClearanceY, 10),
        metalMat,
      );
      chord.position.set(xPos + ox, archClearanceY / 2, oz);
      chord.castShadow = true;
      gateFrameGroup.add(chord);
    });
  });

  // Top Horizontal Truss Beam
  [
    [-0.1, -0.1],
    [0.1, -0.1],
    [-0.1, 0.1],
    [0.1, 0.1],
  ].forEach(([oy, oz]) => {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, pillarSpan + 0.28, 10),
      metalMat,
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, archClearanceY + oy, oz);
    beam.castShadow = true;
    gateFrameGroup.add(beam);
  });

  root.add(gateFrameGroup);
  explodables.push({
    object: gateFrameGroup,
    basePos: gateFrameGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, -0.35),
  });

  // Suspended Horizontal Gate Banner Sheet (Matte Hiflex, zero specular glare)
  const bannerGroup = new THREE.Group();
  const bannerCenterY = archClearanceY - 0.24 - bannerH / 2;

  const sheetMat = makeMattePrintMaterial(THREE.DoubleSide);
  applyMaterialFinish(sheetMat, materialFinish);

  const sheetMesh = new THREE.Mesh(new THREE.PlaneGeometry(bannerW, bannerH), sheetMat);
  sheetMesh.position.set(0, bannerCenterY, 0.04);
  sheetMesh.castShadow = true;
  bannerGroup.add(sheetMesh);

  // Metal Eyelets (Khoen bạt) & Tension Straps along top and bottom
  const eyeletCount = Math.max(4, Math.round(bannerW * 1.6));
  const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.9 });
  for (let i = 0; i < eyeletCount; i++) {
    const xPos = -bannerW / 2 + 0.12 + (i * (bannerW - 0.24)) / (eyeletCount - 1);
    const grommetTop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 8, 14), metalMat);
    grommetTop.position.set(xPos, bannerCenterY + bannerH / 2 - 0.03, 0.042);
    bannerGroup.add(grommetTop);

    const tie = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.24, 6), ropeMat);
    tie.position.set(xPos, bannerCenterY + bannerH / 2 + 0.09, 0.02);
    bannerGroup.add(tie);
  }

  root.add(bannerGroup);
  explodables.push({
    object: bannerGroup,
    basePos: bannerGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.45),
  });

  return {
    root,
    explodables,
    materials: {
      gateBannerSheet: sheetMat,
      hardwareMetals,
      accentEmissive,
    },
  };
}

/**
 * 6. HỘI TRƯỜNG SỰ KIỆN TỔNG THỂ (Full Event Hall Layout matching the reference image!)
 */
export function buildBoothAssembly(
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  accentHex: string,
  dims: ProductDimensions,
): ProductAssembly {
  const root = new THREE.Group();
  const explodables: ExplodablePart[] = [];
  const hardwareMetals: THREE.MeshPhysicalMaterial[] = [];
  const accentEmissive: THREE.MeshStandardMaterial[] = [];

  // 1. Main Stage, 1920x1080 Backdrop, Flanking Standees, Speakers, Lectern & 6 VIP Delegate Chairs
  const stageHall = buildBackdropAssembly(hardwareFinish, materialFinish, accentHex, dims);
  stageHall.root.position.set(0, 0, -1.2);
  root.add(stageHall.root);
  hardwareMetals.push(...stageHall.materials.hardwareMetals);
  accentEmissive.push(...stageHall.materials.accentEmissive);
  explodables.push(...stageHall.explodables);

  // 2. Delegate Long Tables (Bàn đại biểu / bàn học hai bên sàn Catwalk như ảnh mẫu)
  const tableTopMat = new THREE.MeshStandardMaterial({
    color: 0xd6b78d,
    roughness: 0.85,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  const chairDarkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    roughness: 0.8,
  });

  const tablesGroup = new THREE.Group();
  [-1.55, 1.55].forEach((xPos) => {
    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.04, 2.5), tableTopMat);
    tableTop.position.set(xPos, 0.72, 2.15);
    tableTop.castShadow = true;
    tableTop.receiveShadow = true;
    tablesGroup.add(tableTop);

    // Table legs
    [-1.1, 1.1].forEach((zOff) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.7, 0.04), chairDarkMat);
      leg.position.set(xPos, 0.35, 2.15 + zOff);
      tablesGroup.add(leg);
    });

    // Side row chairs along each table
    for (let i = 0; i < 4; i++) {
      const cz = 1.25 + i * 0.6;
      const sideDir = xPos < 0 ? -1 : 1;
      const cMesh = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.44, 0.36), chairDarkMat);
      cMesh.position.set(xPos + sideDir * 0.56, 0.22, cz);
      tablesGroup.add(cMesh);
    }
  });
  root.add(tablesGroup);
  explodables.push({
    object: tablesGroup,
    basePos: tablesGroup.position.clone(),
    explodeOffset: new THREE.Vector3(0, 0, 0.55),
  });

  return {
    root,
    explodables,
    materials: {
      backdropWall: stageHall.materials.backdropWall,
      backdropWing: stageHall.materials.backdropWing,
      hardwareMetals,
      accentEmissive,
    },
  };
}

export function buildProductAssembly(
  product: MockupProductType,
  hardwareFinish: HardwareFinish,
  materialFinish: MaterialFinish,
  badgeCardMaterial: BadgeCardMaterial,
  accentHex: string,
  dims: ProductDimensions,
  dimensionUnit: DimensionUnit,
): ProductAssembly {
  const mm = toPhysicalMm(product, dims, dimensionUnit);
  const mmDims: ProductDimensions = {
    width: mm.widthMm,
    height: mm.heightMm,
    strapWidth: mm.strapWidthMm,
    strapLength: mm.strapLengthMm,
  };

  switch (product) {
    case 'lanyard':
      return buildLanyardAssembly(hardwareFinish, materialFinish, badgeCardMaterial, mmDims);
    case 'banner':
      return buildBannerAssembly(hardwareFinish, materialFinish, mmDims);
    case 'backdrop':
      return buildBackdropAssembly(hardwareFinish, materialFinish, accentHex, mmDims);
    case 'led_screen':
      return buildLedScreenAssembly(hardwareFinish, accentHex, mmDims);
    case 'gate_banner':
      return buildGateBannerAssembly(hardwareFinish, materialFinish, mmDims);
    case 'booth':
      return buildBoothAssembly(hardwareFinish, materialFinish, accentHex, mmDims);
  }
}
