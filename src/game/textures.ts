import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodColor: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  wallColor: THREE.CanvasTexture;
  wallBump: THREE.CanvasTexture;
  ceilingColor: THREE.CanvasTexture;
  rugColor: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Weathered Oak Floorboards (Albedo + Bump)
  const [wc, wctx] = makeCanvas(512, 512);
  const [wb, wbctx] = makeCanvas(512, 512);

  wctx.fillStyle = '#332419';
  wctx.fillRect(0, 0, 512, 512);
  wbctx.fillStyle = '#808080';
  wbctx.fillRect(0, 0, 512, 512);

  const planks = 8;
  const plankH = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y = p * plankH;
    const toneShift = ((p * 37) % 18) - 9;
    const r = 52 + toneShift;
    const g = 36 + Math.round(toneShift * 0.7);
    const b = 25 + Math.round(toneShift * 0.5);
    wctx.fillStyle = `rgb(${r},${g},${b})`;
    wctx.fillRect(0, y + 2, 512, plankH - 3);

    // Subtle wood grain streaks
    for (let s = 0; s < 26; s++) {
      const sy = y + 4 + ((s * 19) % (plankH - 8));
      wctx.fillStyle = s % 2 === 0 ? 'rgba(20,12,8,0.22)' : 'rgba(92,68,46,0.12)';
      wctx.fillRect(0, sy, 512, 1.5);
      wbctx.fillStyle = s % 2 === 0 ? '#686868' : '#969696';
      wbctx.fillRect(0, sy, 512, 1.5);
    }

    // Plank seams
    wctx.fillStyle = '#140d09';
    wctx.fillRect(0, y, 512, 3);
    wbctx.fillStyle = '#202020';
    wbctx.fillRect(0, y, 512, 3);

    const jointX = ((p * 173 + 90) % 420) + 40;
    wctx.fillRect(jointX, y, 3, plankH);
    wbctx.fillRect(jointX, y, 3, plankH);
  }

  const woodColor = new THREE.CanvasTexture(wc);
  woodColor.colorSpace = THREE.SRGBColorSpace;
  woodColor.wrapS = THREE.RepeatWrapping;
  woodColor.wrapT = THREE.RepeatWrapping;
  woodColor.repeat.set(9, 9);
  woodColor.anisotropy = maxAnisotropy;

  const woodBump = new THREE.CanvasTexture(wb);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.repeat.set(9, 9);
  woodBump.anisotropy = maxAnisotropy;

  // 2. Aged Victorian Peeling Wallpaper (Albedo + Bump)
  const [vc, vctx] = makeCanvas(512, 512);
  const [vb, vbctx] = makeCanvas(512, 512);

  vctx.fillStyle = '#2c2724';
  vctx.fillRect(0, 0, 512, 512);
  vbctx.fillStyle = '#808080';
  vbctx.fillRect(0, 0, 512, 512);

  // Vertical damask stripes
  for (let x = 0; x < 512; x += 64) {
    vctx.fillStyle = 'rgba(18, 16, 15, 0.35)';
    vctx.fillRect(x, 0, 26, 512);
    vbctx.fillStyle = '#929292';
    vbctx.fillRect(x + 8, 0, 10, 512);

    for (let y = 16; y < 512; y += 64) {
      vctx.strokeStyle = 'rgba(72, 62, 52, 0.32)';
      vctx.lineWidth = 2;
      vctx.beginPath();
      vctx.moveTo(x + 13, y);
      vctx.lineTo(x + 24, y + 22);
      vctx.lineTo(x + 13, y + 44);
      vctx.lineTo(x + 2, y + 22);
      vctx.closePath();
      vctx.stroke();
    }
  }

  // Dark damp grime at bottom + wainscoting trim
  const grad = vctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(10,9,10,0.45)');
  grad.addColorStop(0.55, 'rgba(10,9,10,0.05)');
  grad.addColorStop(0.75, 'rgba(28,19,14,0.65)');
  grad.addColorStop(1, 'rgba(15,10,8,0.92)');
  vctx.fillStyle = grad;
  vctx.fillRect(0, 0, 512, 512);

  // Chair rail molding line
  vctx.fillStyle = '#1b130e';
  vctx.fillRect(0, 358, 512, 16);
  vbctx.fillStyle = '#d4d4d4';
  vbctx.fillRect(0, 358, 512, 16);

  const wallColor = new THREE.CanvasTexture(vc);
  wallColor.colorSpace = THREE.SRGBColorSpace;
  wallColor.wrapS = THREE.RepeatWrapping;
  wallColor.wrapT = THREE.ClampToEdgeWrapping;
  wallColor.anisotropy = maxAnisotropy;

  const wallBump = new THREE.CanvasTexture(vb);
  wallBump.wrapS = THREE.RepeatWrapping;
  wallBump.wrapT = THREE.ClampToEdgeWrapping;
  wallBump.anisotropy = maxAnisotropy;

  // 3. Cracked Plaster Ceiling
  const [cc, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#1c191a';
  cctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) {
    cctx.fillStyle = i % 2 === 0 ? 'rgba(10,9,10,0.28)' : 'rgba(54,48,44,0.16)';
    cctx.beginPath();
    cctx.arc((i * 73) % 256, (i * 137) % 256, 12 + (i % 24), 0, Math.PI * 2);
    cctx.fill();
  }
  const ceilingColor = new THREE.CanvasTexture(cc);
  ceilingColor.colorSpace = THREE.SRGBColorSpace;
  ceilingColor.wrapS = THREE.RepeatWrapping;
  ceilingColor.wrapT = THREE.RepeatWrapping;
  ceilingColor.repeat.set(8, 8);

  // 4. Ornate Dusty Hallway Runner Rug
  const [rc, rctx] = makeCanvas(256, 512);
  rctx.fillStyle = '#4a1c1c';
  rctx.fillRect(0, 0, 256, 512);
  rctx.strokeStyle = '#8b6f47';
  rctx.lineWidth = 14;
  rctx.strokeRect(18, 18, 220, 476);
  rctx.strokeStyle = '#2d1212';
  rctx.lineWidth = 6;
  rctx.strokeRect(36, 36, 184, 440);
  const rugColor = new THREE.CanvasTexture(rc);
  rugColor.colorSpace = THREE.SRGBColorSpace;
  rugColor.anisotropy = maxAnisotropy;

  // 5. Soft Radial Contact Shadow Disc
  const [sc, sctx] = makeCanvas(128, 128);
  const sgrad = sctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  sgrad.addColorStop(0, 'rgba(0,0,0,0.68)');
  sgrad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  sgrad.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sgrad;
  sctx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(sc);

  return {
    woodColor,
    woodBump,
    wallColor,
    wallBump,
    ceilingColor,
    rugColor,
    contactShadow,
    dispose: () => {
      woodColor.dispose();
      woodBump.dispose();
      wallColor.dispose();
      wallBump.dispose();
      ceilingColor.dispose();
      rugColor.dispose();
      contactShadow.dispose();
    },
  };
}
