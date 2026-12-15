import * as THREE from 'three';
import {
  toPhysicalMm,
  type BadgeCardMaterial,
  type ColorMode,
  type ImageFitMode,
  type MaterialFinish,
  type MockupConfig,
} from '../types/mockup';

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const num = parseInt(
    clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean,
    16,
  );
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function isLightColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6;
}

function applyCmykPrintProfile(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i] / 255;
    const g = data[i + 1] / 255;
    const b = data[i + 2] / 255;

    const k = 1 - Math.max(r, g, b);
    const invK = 1 - k;
    const c = invK > 1e-5 ? (1 - r - k) / invK : 0;
    const m = invK > 1e-5 ? (1 - g - k) / invK : 0;
    const y = invK > 1e-5 ? (1 - b - k) / invK : 0;

    // Authentic coated-paper CMYK gamut without lifting dark text or crushing highlights
    const cEff = Math.min(1, c * 0.94 + m * 0.03);
    const mEff = Math.min(1, m * 0.94 + c * 0.06 + y * 0.02);
    const yEff = Math.min(1, y * 0.95 + m * 0.03);
    const kEff = Math.min(0.985, k);

    const rOut = (1 - cEff) * (1 - kEff);
    const gOut = (1 - mEff) * (1 - kEff);
    const bOut = (1 - yEff) * (1 - kEff);

    data[i] = Math.round(THREE.MathUtils.clamp(rOut * 248, 0, 255));
    data[i + 1] = Math.round(THREE.MathUtils.clamp(gOut * 246, 0, 255));
    data[i + 2] = Math.round(THREE.MathUtils.clamp(bOut * 244, 0, 255));
  }

  ctx.putImageData(imgData, 0, 0);
}

function finalizeCanvasTexture(
  canvas: HTMLCanvasElement,
  colorMode: ColorMode,
  maxAnisotropy: number,
  wrapRepeat = false,
): THREE.CanvasTexture {
  if (colorMode === 'cmyk') {
    const ctx = canvas.getContext('2d')!;
    applyCmykPrintProfile(ctx, canvas.width, canvas.height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (wrapRepeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function drawUploadedArtwork(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
  fitMode: ImageFitMode,
  bgColor = '#ffffff',
) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  const imgRatio = img.width / img.height;
  const targetRatio = w / h;

  let drawW = w;
  let drawH = h;
  let offsetX = 0;
  let offsetY = 0;

  if (fitMode === 'cover') {
    if (imgRatio > targetRatio) {
      drawW = h * imgRatio;
      offsetX = (w - drawW) / 2;
    } else {
      drawH = w / imgRatio;
      offsetY = (h - drawH) / 2;
    }
  } else {
    if (imgRatio > targetRatio) {
      drawW = w;
      drawH = w / imgRatio;
      offsetY = (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * imgRatio;
      offsetX = (w - drawW) / 2;
    }
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function getTargetCanvasSize(widthCm: number, heightCm: number, maxDim = 2560): { w: number; h: number } {
  const ratio = Math.max(0.15, Math.min(10, widthCm / Math.max(1, heightCm)));
  if (ratio >= 1) {
    const w = maxDim;
    const h = Math.max(256, Math.round(maxDim / ratio));
    return { w, h };
  }
  const h = maxDim;
  const w = Math.max(384, Math.round(maxDim * ratio));
  return { w, h };
}

function drawQrMatrix(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  seedStr: string,
  fgColor: string,
  bgColor: string,
) {
  ctx.fillStyle = bgColor;
  ctx.fillRect(x, y, size, size);
  const cells = 15;
  const cell = size / cells;
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  const drawFinder = (cx: number, cy: number) => {
    ctx.fillStyle = fgColor;
    ctx.fillRect(x + cx * cell, y + cy * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = bgColor;
    ctx.fillRect(x + (cx + 1) * cell, y + (cy + 1) * cell, 3 * cell, 3 * cell);
    ctx.fillStyle = fgColor;
    ctx.fillRect(x + (cx + 2) * cell, y + (cy + 2) * cell, 1 * cell, 1 * cell);
  };

  ctx.fillStyle = fgColor;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const inFinder =
        (r < 6 && c < 6) ||
        (r < 6 && c >= cells - 6) ||
        (r >= cells - 6 && c < 6);
      if (inFinder) continue;
      hash = Math.imul(hash ^ (r * 31 + c * 17), 16777619);
      if ((hash >>> 0) % 10 > 4) {
        ctx.fillRect(x + c * cell, y + r * cell, cell * 0.92, cell * 0.92);
      }
    }
  }
  drawFinder(0, 0);
  drawFinder(cells - 5, 0);
  drawFinder(0, cells - 5);
}

function drawGeometricBackdropMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  config: MockupConfig,
) {
  const { themeId, primaryColor, accentColor } = config;
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, primaryColor);
  grad.addColorStop(1, '#0d1016');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const rad = ctx.createRadialGradient(w * 0.72, h * 0.3, w * 0.04, w * 0.72, h * 0.3, w * 0.65);
  rad.addColorStop(0, rgba(accentColor, 0.28));
  rad.addColorStop(0.55, rgba(accentColor, 0.08));
  rad.addColorStop(1, rgba(accentColor, 0));
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  if (themeId === 'tech_summit') {
    ctx.strokeStyle = rgba(accentColor, 0.16);
    ctx.lineWidth = Math.max(1, w * 0.0012);
    const step = w * 0.06;
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  } else if (themeId === 'gala_atelier') {
    ctx.strokeStyle = rgba(accentColor, 0.42);
    ctx.lineWidth = Math.max(2, w * 0.002);
    ctx.strokeRect(w * 0.04, h * 0.06, w * 0.92, h * 0.88);
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.5, Math.min(w, h) * 0.34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (themeId === 'eco_future') {
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = rgba(accentColor, 0.14 + i * 0.05);
      ctx.lineWidth = Math.max(2, w * 0.003);
      ctx.beginPath();
      ctx.arc(w * 0.85, h * 0.88, Math.min(w, h) * (0.28 + i * 0.12), Math.PI, Math.PI * 1.65);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = rgba(accentColor, 0.16);
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(w * (0.65 + i * 0.07), h * 0.5);
      ctx.rotate(-Math.PI / 6);
      ctx.fillRect(-w * 0.018, -h, w * 0.028, h * 2);
      ctx.restore();
    }
  }
}

export function createSubstrateBumpTexture(
  finish: MaterialFinish | BadgeCardMaterial,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);

  if (finish === 'poly_woven' || finish === 'satin_ribbon') {
    const step = finish === 'poly_woven' ? 4 : 2;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        const shift = ((y / step) % 4) * (step / 2);
        const shade = (x + shift) % (step * 2) === 0 ? 155 : 108;
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, step / 2, step);
      }
    }
  } else if (finish === 'canvas_matte' || finish === 'mesh_wind' || finish === 'metal_matte') {
    const grid = finish === 'mesh_wind' ? 8 : finish === 'metal_matte' ? 2 : 4;
    for (let y = 0; y < 256; y += grid) {
      for (let x = 0; x < 256; x += grid) {
        const shade = ((x + y) / grid) % 2 === 0 ? 142 : 116;
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(x, y, grid - 1, grid - 1);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(20, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function normalizeStrapArtworkSource(img: HTMLImageElement): {
  source: CanvasImageSource;
  width: number;
  height: number;
} {
  // If user uploads a vertical full-strap file (e.g. 20x900 mm), rotate -90 deg to align with horizontal ribbon U-axis
  if (img.height > img.width * 1.6) {
    const offscreen = document.createElement('canvas');
    offscreen.width = img.height;
    offscreen.height = img.width;
    const octx = offscreen.getContext('2d')!;
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.translate(0, offscreen.height);
    octx.rotate(-Math.PI / 2);
    octx.drawImage(img, 0, 0);
    return { source: offscreen, width: offscreen.width, height: offscreen.height };
  }
  return { source: img, width: img.width, height: img.height };
}

export function createLanyardStrapTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const mm = toPhysicalMm('lanyard', config.dimensions.lanyard, config.dimensionUnit);
  const physicalStrapRatio = Math.max(4, mm.strapLengthMm / Math.max(5, mm.strapWidthMm));

  const canvas = document.createElement('canvas');
  canvas.width = 4096;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (customImg) {
    const normalized = normalizeStrapArtworkSource(customImg);
    const effRatio = normalized.width / Math.max(1, normalized.height);
    const fitMode = config.lanyardStrapFitMode;

    ctx.fillStyle = config.primaryColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (fitMode === 'auto_match') {
      // Stretch/fit 1:1 across the full strap length & width
      ctx.drawImage(normalized.source, 0, 0, canvas.width, canvas.height);
    } else if (fitMode === 'cover') {
      // Edge-to-edge fill along strap width, repeating cleanly along strap length based on true physical ratio
      const repeatCount = Math.max(1, Math.min(14, Math.round(physicalStrapRatio / effRatio)));
      const tileW = canvas.width / repeatCount;
      for (let i = 0; i < repeatCount; i++) {
        ctx.drawImage(normalized.source, i * tileW, 0, tileW, canvas.height);
      }
    } else {
      // 'contain': preserve true aspect ratio relative to strap width/length with proper x-offset per tile
      const repeatCount = Math.max(1, Math.min(10, Math.round(physicalStrapRatio / effRatio)));
      const tileW = canvas.width / repeatCount;
      const tilePhysicalRatio = physicalStrapRatio / repeatCount;

      for (let i = 0; i < repeatCount; i++) {
        const tileX = i * tileW;
        ctx.save();
        ctx.beginPath();
        ctx.rect(tileX, 0, tileW, canvas.height);
        ctx.clip();

        let drawW = tileW;
        let drawH = canvas.height;
        let offsetX = 0;
        let offsetY = 0;

        if (effRatio > tilePhysicalRatio) {
          drawW = tileW;
          drawH = canvas.height * (tilePhysicalRatio / effRatio);
          offsetY = (canvas.height - drawH) / 2;
        } else {
          drawH = canvas.height;
          drawW = tileW * (effRatio / tilePhysicalRatio);
          offsetX = (tileW - drawW) / 2;
        }

        ctx.drawImage(normalized.source, tileX + offsetX, offsetY, drawW, drawH);
        ctx.restore();
      }
    }
  } else {
    ctx.fillStyle = config.primaryColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = rgba(config.accentColor, 0.88);
    ctx.fillRect(0, 10, canvas.width, 7);
    ctx.fillRect(0, canvas.height - 17, canvas.width, 7);

    const textColor = isLightColor(config.primaryColor) ? '#0f172a' : '#f8fafc';
    ctx.font = '700 44px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';

    const label = (config.eventName || 'LATILO DESIGN').toUpperCase();
    const metrics = ctx.measureText(label);
    const step = Math.max(420, metrics.width + 160);

    for (let x = 60; x < canvas.width; x += step) {
      ctx.fillStyle = config.accentColor;
      ctx.beginPath();
      ctx.arc(x, canvas.height / 2, 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = textColor;
      ctx.fillText(label, x + 28, canvas.height / 2 + 2);
    }
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy, true);
}

export function createBadgeCardTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const dims = config.dimensions.lanyard;
  const { w, h } = getTargetCanvasSize(dims.width, dims.height, 1400);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (customImg) {
    drawUploadedArtwork(ctx, customImg, w, h, config.imageFitMode, '#ffffff');
  } else {
    drawGeometricBackdropMotif(ctx, w, h, config);
    const scale = Math.min(w, h) / 1000;

    ctx.fillStyle = rgba(config.accentColor, 0.95);
    ctx.fillRect(0, 0, w, Math.round(24 * scale));

    ctx.fillStyle = rgba('#ffffff', 0.72);
    ctx.font = `600 ${Math.round(28 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('OFFICIAL EVENT PASS', 70 * scale, 140 * scale);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(72 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const words = (config.eventName || 'LATILO EVENT').split(' ');
    let lineY = 230 * scale;
    let currentLine = '';
    for (const word of words) {
      const test = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(test).width > w - 140 * scale) {
        ctx.fillText(currentLine, 70 * scale, lineY);
        currentLine = word;
        lineY += 82 * scale;
      } else {
        currentLine = test;
      }
    }
    if (currentLine) ctx.fillText(currentLine, 70 * scale, lineY);

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(70 * scale, lineY + 34 * scale, 150 * scale, 8 * scale);

    ctx.fillStyle = rgba('#e2e8f0', 0.88);
    ctx.font = `400 ${Math.round(32 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(config.subtitle.slice(0, 38), 70 * scale, lineY + 95 * scale);

    const bandY = h * 0.52;
    ctx.fillStyle = config.accentColor;
    ctx.fillRect(70 * scale, bandY, w - 140 * scale, 115 * scale);
    ctx.fillStyle = isLightColor(config.accentColor) ? '#0b0e14' : '#ffffff';
    ctx.font = `700 ${Math.round(52 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((config.passRole || 'VIP DELEGATE').toUpperCase(), 100 * scale, bandY + 75 * scale);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(48 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((config.attendeeName || 'NGUYỄN MINH ANH').toUpperCase(), 70 * scale, bandY + 205 * scale);

    ctx.fillStyle = rgba('#cbd5e1', 0.8);
    ctx.font = `500 ${Math.round(26 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('LATILO DESIGN · EVENT PASS', 70 * scale, h - 85 * scale);

    const qrSize = Math.round(170 * scale);
    drawQrMatrix(
      ctx,
      w - qrSize - 65 * scale,
      h - qrSize - 60 * scale,
      qrSize,
      `${config.eventName}-${config.attendeeName}`,
      '#0f172a',
      '#ffffff',
    );
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}

export function createBannerTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const dims = config.dimensions.banner;
  const { w, h } = getTargetCanvasSize(dims.width, dims.height, 2048);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (customImg) {
    drawUploadedArtwork(ctx, customImg, w, h, config.imageFitMode, '#ffffff');
  } else {
    drawGeometricBackdropMotif(ctx, w, h, config);
    const scale = w / 1024;

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(0, 0, w, Math.round(28 * scale));

    ctx.fillStyle = config.accentColor;
    ctx.font = `600 ${Math.round(30 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('LATILO DESIGN · STANDEE', 80 * scale, 180 * scale);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(96 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const words = (config.eventName || 'NEXORA TECH 2026').split(' ');
    let lineY = 320 * scale;
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > w - 160 * scale) {
        ctx.fillText(line, 80 * scale, lineY);
        line = word;
        lineY += 110 * scale;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 80 * scale, lineY);

    ctx.fillStyle = rgba('#e2e8f0', 0.9);
    ctx.font = `400 ${Math.round(40 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(config.subtitle.slice(0, 42), 80 * scale, lineY + 80 * scale);

    ctx.strokeStyle = rgba(config.accentColor, 0.55);
    ctx.lineWidth = Math.max(2, 4 * scale);
    ctx.strokeRect(80 * scale, h * 0.48, w - 160 * scale, h * 0.24);
    ctx.fillStyle = rgba(config.accentColor, 0.12);
    ctx.fillRect(80 * scale, h * 0.48, w - 160 * scale, h * 0.24);

    ctx.fillStyle = '#ffffff';
    ctx.font = `600 ${Math.round(38 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(config.dateVenue.slice(0, 36), 115 * scale, h * 0.56);

    ctx.fillStyle = rgba('#cbd5e1', 0.88);
    ctx.font = `400 ${Math.round(30 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(
      `Kích thước hiển thị: ${dims.width} × ${dims.height} ${config.dimensionUnit}`,
      115 * scale,
      h * 0.62,
    );

    const qrSize = Math.round(180 * scale);
    drawQrMatrix(
      ctx,
      w - qrSize - 80 * scale,
      h - qrSize - 90 * scale,
      qrSize,
      `BANNER-${config.eventName}`,
      '#0f172a',
      '#ffffff',
    );
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}

export function createBackdropTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const dims =
    config.product === 'booth' ? config.dimensions.booth : config.dimensions.backdrop;
  const { w, h } = getTargetCanvasSize(dims.width, dims.height, 2048);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (customImg) {
    drawUploadedArtwork(ctx, customImg, w, h, config.imageFitMode, '#ffffff');
  } else {
    drawGeometricBackdropMotif(ctx, w, h, config);
    const scale = h / 1080;

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(120 * scale, 150 * scale, 130 * scale, 8 * scale);

    ctx.fillStyle = rgba('#f8fafc', 0.76);
    ctx.font = `600 ${Math.round(28 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `MAIN STAGE · ${dims.width} × ${dims.height} ${config.dimensionUnit} · LATILO DESIGN`,
      120 * scale,
      220 * scale,
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(118 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((config.eventName || 'NEXORA TECH 2026').toUpperCase(), 120 * scale, 390 * scale);

    ctx.fillStyle = rgba('#e2e8f0', 0.92);
    ctx.font = `400 ${Math.round(44 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(config.subtitle, 120 * scale, 480 * scale);

    ctx.fillStyle = config.accentColor;
    ctx.font = `600 ${Math.round(32 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(config.dateVenue, 120 * scale, 575 * scale);

    ctx.fillStyle = rgba('#000000', 0.42);
    ctx.fillRect(0, h - 160 * scale, w, 160 * scale);

    const partners = ['LATILO DESIGN', 'AURA SYSTEMS', 'KINETIC LABS', 'SOLARIS MEDIA'];
    ctx.fillStyle = rgba('#e2e8f0', 0.78);
    ctx.font = `600 ${Math.round(26 * scale)}px "Plus Jakarta Sans", sans-serif`;
    partners.forEach((p, idx) => {
      ctx.fillText(p, 120 * scale + idx * (w * 0.22), h - 70 * scale);
    });
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}

export function createLedScreenTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const dims = config.dimensions.led_screen;
  const { w, h } = getTargetCanvasSize(dims.width, dims.height, 2048);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (customImg) {
    drawUploadedArtwork(ctx, customImg, w, h, config.imageFitMode, '#080a0f');
  } else {
    drawGeometricBackdropMotif(ctx, w, h, config);
    const scale = h / 760;

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(96 * scale, 110 * scale, 120 * scale, 7 * scale);

    ctx.fillStyle = rgba('#f8fafc', 0.78);
    ctx.font = `600 ${Math.round(24 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(
      `LED P2.5 INDOOR · ${dims.width} × ${dims.height} ${config.dimensionUnit} · LATILO DESIGN`,
      96 * scale,
      165 * scale,
    );

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(104 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((config.eventName || 'NEXORA TECH 2026').toUpperCase(), 96 * scale, 315 * scale);

    ctx.fillStyle = rgba('#e2e8f0', 0.92);
    ctx.font = `400 ${Math.round(38 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(config.subtitle, 96 * scale, 395 * scale);

    ctx.fillStyle = config.accentColor;
    ctx.font = `600 ${Math.round(28 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText(config.dateVenue, 96 * scale, 480 * scale);
  }

  // Subtle LED diode pitch lines for P3.91 / P2.5 authenticity (never washes out image)
  const ledFinish = config.materialsByProduct.led_screen;
  if (ledFinish === 'led_p391' || ledFinish === 'led_p25') {
    const pitch = ledFinish === 'led_p391' ? 6 : 4;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
    for (let y = 0; y < h; y += pitch) {
      ctx.fillRect(0, y, w, 1);
    }
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}

export function createGateBannerTexture(
  config: MockupConfig,
  maxAnisotropy: number,
  customImg?: HTMLImageElement | null,
): THREE.CanvasTexture {
  const dims = config.dimensions.gate_banner;
  const { w, h } = getTargetCanvasSize(dims.width, dims.height, 2200);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  if (customImg) {
    drawUploadedArtwork(ctx, customImg, w, h, config.imageFitMode, '#ffffff');
  } else {
    drawGeometricBackdropMotif(ctx, w, h, config);
    const scale = h / 400;

    ctx.fillStyle = config.accentColor;
    ctx.fillRect(0, 0, w, 12 * scale);
    ctx.fillRect(0, h - 12 * scale, w, 12 * scale);

    ctx.textAlign = 'center';
    ctx.fillStyle = config.accentColor;
    ctx.font = `600 ${Math.round(28 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('CHÀO MỪNG QUÝ ĐẠI BIỂU & KHÁCH MỜI', w / 2, 95 * scale);

    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${Math.round(92 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText((config.eventName || 'NEXORA TECH 2026').toUpperCase(), w / 2, 205 * scale);

    ctx.fillStyle = rgba('#e2e8f0', 0.92);
    ctx.font = `500 ${Math.round(34 * scale)}px "DM Sans", sans-serif`;
    ctx.fillText(`${config.subtitle}  ·  ${config.dateVenue}`, w / 2, 285 * scale);

    ctx.fillStyle = rgba('#cbd5e1', 0.72);
    ctx.font = `500 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
    ctx.fillText('LATILO DESIGN · CỔNG CHÀO SỰ KIỆN', w / 2, 345 * scale);
    ctx.textAlign = 'left';
  }

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}

export function createWingTexture(
  config: MockupConfig,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  const w = canvas.width;
  const h = canvas.height;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, config.primaryColor);
  grad.addColorStop(1, '#090b10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = config.accentColor;
  ctx.fillRect(48, 84, 10, h - 168);

  ctx.save();
  ctx.translate(w * 0.56, h * 0.52);
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = rgba('#ffffff', 0.88);
  ctx.font = '700 64px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText((config.eventName || 'LATILO DESIGN').toUpperCase(), 0, 0);
  ctx.restore();

  return finalizeCanvasTexture(canvas, config.colorMode, maxAnisotropy);
}
