import * as THREE from 'three';

export function createFloorTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Warm friendly cream-sandstone studio base
  ctx.fillStyle = '#f6f1e7';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle warm architectural tile grid
  ctx.strokeStyle = '#e5dccb';
  ctx.lineWidth = 3;
  const step = 128;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }

  // Friendly warm corner accent studs
  ctx.fillStyle = '#e8dfd0';
  for (let x = 16; x < 512; x += step) {
    for (let y = 16; y < 512; y += step) {
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(11, 9.5);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createWoodFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f0c995';
  ctx.fillRect(0, 0, 256, 256);

  const planks = ['#ecc28c', '#f5d2a4', '#e5b87e', '#f2cc99'];
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = planks[(y / 32) % planks.length];
    ctx.fillRect(0, y, 256, 30);
    ctx.fillStyle = '#d39e62';
    ctx.fillRect(0, y + 30, 256, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createMeetingFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dcfce7';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#86efac';
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.strokeStyle = '#bbf7d0';
  ctx.lineWidth = 3;
  for (let i = 64; i < 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 12);
    ctx.lineTo(i, 244);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCrisisFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffedd5';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#fdba74';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.strokeStyle = '#fed7aa';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 184, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createArenaTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ede9fe';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#a78bfa';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, 240, 240);

  ctx.beginPath();
  ctx.arc(128, 128, 62, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);

  // Expressive Roblox-style eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.ellipse(42, 52, 7, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(86, 52, 7, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eye shine
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(40, 48, 2.5, 0, Math.PI * 2);
  ctx.arc(84, 48, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Confident smile
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 72, 18, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoomSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 16, 160);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(title, 36, 70);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 21px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(subtitle, 36, 114);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.45)');
  grad.addColorStop(0.65, 'rgba(15, 23, 42, 0.16)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createMicBadgeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, 128, 128);

  // Circular emerald badge
  ctx.fillStyle = '#16a34a';
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.stroke();

  // Microphone capsule
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(49, 26, 30, 48, 15);
  ctx.fill();

  // Microphone cradle
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(64, 56, 26, 0.12 * Math.PI, 0.88 * Math.PI);
  ctx.stroke();

  // Stem and base
  ctx.beginPath();
  ctx.moveTo(64, 79);
  ctx.lineTo(64, 96);
  ctx.moveTo(45, 98);
  ctx.lineTo(83, 98);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNameplateTexture(
  name: string,
  role: string,
  isSelf: boolean,
  voiceActive: boolean
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 96;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isSelf ? 'rgba(37, 99, 235, 0.94)' : 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.roundRect(8, 8, 368, 80, 14);
  ctx.fill();

  ctx.strokeStyle = voiceActive ? '#22c55e' : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = voiceActive ? 4 : 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(voiceActive ? `${name} · Voz` : name, 192, 44);

  ctx.fillStyle = isSelf ? '#dbeafe' : '#cbd5e1';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(role, 192, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
