import * as THREE from 'three';
import { TrackSpec } from './types';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createRoadTexture(track: TrackSpec, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 1024);

  // Base asphalt gradient with subtle center wear
  ctx.fillStyle = track.roadTint;
  ctx.fillRect(0, 0, 512, 1024);

  // Subtle asphalt grain streaks
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 1024;
    const bright = Math.random() > 0.5 ? 255 : 0;
    const alpha = Math.random() * 0.045;
    ctx.fillStyle = `rgba(${bright},${bright},${bright},${alpha})`;
    ctx.fillRect(x, y, 2, 6);
  }

  // Slight tire tracks in each of the 4 lanes
  const lanePx = 512 / 4;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let lane = 0; lane < 4; lane++) {
    const cx = lane * lanePx + lanePx * 0.5;
    ctx.fillRect(cx - 28, 0, 14, 1024);
    ctx.fillRect(cx + 14, 0, 14, 1024);
  }

  // Solid outer shoulders with vibrant accent strips
  ctx.fillStyle = track.curbA;
  ctx.fillRect(0, 0, 18, 1024);
  ctx.fillStyle = track.curbB;
  ctx.fillRect(494, 0, 18, 1024);

  // Rumble blocks along shoulders
  for (let y = 0; y < 1024; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? track.curbA : track.curbB;
    ctx.fillRect(0, y, 20, 64);
    ctx.fillRect(492, y, 20, 64);
  }

  // Crisp inner white edge lines
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(28, 0, 5, 1024);
  ctx.fillRect(479, 0, 5, 1024);

  // Dashed lane dividers (3 inner dividers for 4 lanes)
  ctx.fillStyle = track.laneColor;
  for (let lane = 1; lane < 4; lane++) {
    const x = lane * lanePx - 3;
    if (lane === 2) {
      // Slightly stronger double center divider
      for (let y = 0; y < 1024; y += 128) {
        ctx.fillRect(x - 5, y + 18, 4, 70);
        ctx.fillRect(x + 5, y + 18, 4, 70);
      }
    } else {
      for (let y = 0; y < 1024; y += 128) {
        ctx.fillRect(x, y + 20, 6, 66);
      }
    }
  }

  // Neon City road reflections & chevron accents
  if (track.id === 'neon-city') {
    const grad = ctx.createLinearGradient(0, 0, 512, 0);
    grad.addColorStop(0, 'rgba(0, 229, 255, 0.28)');
    grad.addColorStop(0.15, 'rgba(0, 229, 255, 0)');
    grad.addColorStop(0.85, 'rgba(255, 61, 154, 0)');
    grad.addColorStop(1, 'rgba(255, 61, 154, 0.28)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 1024);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 7);
  tex.anisotropy = Math.min(8, maxAnisotropy);
  return tex;
}

export function createSkyGradientTexture(topColor: string, horizonColor: string, sunTint?: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.56, horizonColor);
  grad.addColorStop(0.76, sunTint ?? horizonColor);
  grad.addColorStop(1, topColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCityWindowTexture(palette: string[], maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#0E122B';
  ctx.fillRect(0, 0, 256, 512);

  const cols = 8;
  const rows = 20;
  const cw = 256 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (Math.random() < 0.62) {
        const col = palette[Math.floor(Math.random() * palette.length)];
        ctx.fillStyle = col;
        ctx.globalAlpha = 0.45 + Math.random() * 0.55;
        ctx.fillRect(c * cw + 5, r * rh + 6, cw - 10, rh - 12);
      } else {
        ctx.fillStyle = '#19214A';
        ctx.globalAlpha = 0.7;
        ctx.fillRect(c * cw + 5, r * rh + 6, cw - 10, rh - 12);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(6, 10, 26, 0.72)');
  grad.addColorStop(0.55, 'rgba(6, 10, 26, 0.34)');
  grad.addColorStop(1, 'rgba(6, 10, 26, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createUnderglowTexture(colorHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const c = new THREE.Color(colorHex);
  const r = Math.round(c.r * 255);
  const g = Math.round(c.g * 255);
  const b = Math.round(c.b * 255);
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122);
  grad.addColorStop(0, `rgba(${r},${g},${b},0.65)`);
  grad.addColorStop(0.48, `rgba(${r},${g},${b},0.28)`);
  grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNeonGridTexture(colorA: string, colorB: string, maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#0D1029';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = colorA;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.52;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
  }
  ctx.strokeStyle = colorB;
  for (let j = 0; j <= 512; j += 64) {
    ctx.beginPath();
    ctx.moveTo(0, j);
    ctx.lineTo(512, j);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 18);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createOceanTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0093C9');
  grad.addColorStop(0.5, '#00C4E8');
  grad.addColorStop(1, '#007AB8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Stylized wave crests
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 36; i++) {
    const x = Math.random() * 440;
    const y = Math.random() * 512;
    const w = 36 + Math.random() * 48;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w * 0.5, y - 6, x + w, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 12);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createBannerTexture(label: string, colorA: string, colorB: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 128);
  const grad = ctx.createLinearGradient(0, 0, 512, 0);
  grad.addColorStop(0, colorA);
  grad.addColorStop(1, colorB);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = 'rgba(16,21,46,0.72)';
  ctx.fillRect(10, 12, 492, 104);

  ctx.font = '800 54px Oxanium, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(label, 256, 68);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
