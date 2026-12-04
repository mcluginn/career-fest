import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { STATIONS, LINEAR_STEPS, NPCS, MYTH_BUSTERS, POSTERS } from './data.js';

function makeRoomSignTexture(title, subtitle = '', bg = '#0b1c36', fg = '#f8fafc', border = '#e5ad28') {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 170;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 768, 170);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, 748, 150);

  ctx.textAlign = 'center';
  if (subtitle) {
    ctx.fillStyle = '#e5ad28';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(subtitle.toUpperCase(), 384, 52);
  }

  let fontSize = 36;
  ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  while (ctx.measureText(title).width > 690 && fontSize > 18) {
    fontSize -= 2;
    ctx.font = `900 ${fontSize}px system-ui, sans-serif`;
  }
  ctx.fillStyle = fg;
  ctx.fillText(title, 384, subtitle ? 114 : 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNameTagTexture(name, role, accent = '#38bdf8', portraitSrc = null) {
  const canvas = document.createElement('canvas');
  canvas.width = 576;
  canvas.height = 126;
  const ctx = canvas.getContext('2d');

  // Pill body shifted right so left gold portrait medallion overlaps cleanly
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.beginPath();
  ctx.roundRect(66, 14, 498, 98, 22);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.stroke();

  const textCenterX = 338;
  let nSize = 27;
  ctx.font = `900 ${nSize}px system-ui, sans-serif`;
  while (ctx.measureText(name).width > 390 && nSize > 17) {
    nSize -= 2;
    ctx.font = `900 ${nSize}px system-ui, sans-serif`;
  }
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText(name, textCenterX, 55);

  ctx.fillStyle = '#f5c542';
  let rSize = 16;
  ctx.font = `bold ${rSize}px system-ui, sans-serif`;
  while (ctx.measureText(role.toUpperCase()).width > 395 && rSize > 11) {
    rSize -= 1;
    ctx.font = `bold ${rSize}px system-ui, sans-serif`;
  }
  ctx.fillText(role.toUpperCase(), textCenterX, 87);

  const drawMedallionBadge = (img) => {
    const cx = 64;
    const cy = 63;
    const r = 49;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#1e293b';
    ctx.fill();
    ctx.clip();

    if (img) {
      // Auto-find tight non-transparent bounding box so both centered & right-aligned PNGs crop onto the face!
      const sw = 128;
      const sh = Math.max(128, Math.round((img.height / Math.max(1, img.width)) * sw));
      const tmp = document.createElement('canvas');
      tmp.width = sw;
      tmp.height = sh;
      const tctx = tmp.getContext('2d');
      tctx.drawImage(img, 0, 0, sw, sh);
      const data = tctx.getImageData(0, 0, sw, sh).data;
      let minX = sw, minY = sh, maxX = 0, maxY = 0;
      for (let y = 0; y < sh; y++) {
        for (let x = 0; x < sw; x++) {
          if (data[(y * sw + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX > minX && maxY > minY) {
        const sxScale = img.width / sw;
        const syScale = img.height / sh;
        const subW = (maxX - minX) * sxScale;
        const subH = (maxY - minY) * syScale;
        const cropSize = Math.min(subW * 0.95, subH * 0.56);
        const faceCenterX = ((minX + maxX) * 0.5) * sxScale;
        const cropX = Math.max(0, Math.min(img.width - cropSize, faceCenterX - cropSize * 0.5));
        const cropY = Math.max(0, minY * syScale - cropSize * 0.04);
        ctx.drawImage(img, cropX, cropY, cropSize, cropSize, cx - r, cy - r, r * 2, r * 2);
      } else {
        ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
      }
    } else {
      const initials = (name || 'ME').replace(/^Engr\.\s+/i, '').slice(0, 2).toUpperCase();
      ctx.fillStyle = '#e5ad28';
      ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials, cx, cy + 2);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = '#f5c542';
    ctx.lineWidth = 5;
    ctx.stroke();
  };

  drawMedallionBadge(null);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (portraitSrc) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      drawMedallionBadge(img);
      tex.needsUpdate = true;
    };
    img.src = portraitSrc;
  }

  return tex;
}

function makeMythBoardTexture(mythObj) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 300;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b1c36';
  ctx.fillRect(0, 0, 512, 300);
  ctx.strokeStyle = '#e5ad28';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 284);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(28, 24, 178, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('COMMON MYTH', 117, 48);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'left';
  const words = mythObj.myth.split(' ');
  let line = '';
  let cy = 104;
  for (const w of words) {
    const test = line + w + ' ';
    if (ctx.measureText(test).width > 456 && line) {
      ctx.fillText(line.trim(), 28, cy);
      line = w + ' ';
      cy += 36;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line.trim(), 28, cy);

  ctx.fillStyle = '#e5ad28';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('TAP TO READ ->', 28, 266);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeOakTerracottaTileTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8b6f50';
  ctx.fillRect(0, 0, 512, 512);
  const step = 128;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      ctx.fillStyle = ((x + y) / step) % 2 === 0 ? '#a98b66' : '#9c7e5a';
      ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
    }
  }
  ctx.strokeStyle = '#5c4833';
  ctx.lineWidth = 5;
  for (let i = 0; i <= 512; i += step) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 8);
  return tex;
}

function makeConcreteWallTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // Medium architectural concrete + dark wainscoting (zero blinding white glare)
  ctx.fillStyle = '#667385';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.06)';
  for (let i = 0; i < 800; i++) {
    ctx.fillRect((i * 73) % 512, (i * 137) % 512, 3, 3);
  }
  ctx.strokeStyle = 'rgba(30, 41, 59, 0.25)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 512); ctx.stroke();
  }
  // Dark charcoal steel wainscoting + baseboard + blue/gold workshop stripe
  ctx.fillStyle = '#263245';
  ctx.fillRect(0, 325, 512, 187);
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 480, 512, 32);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 310, 512, 10);
  ctx.fillStyle = '#f5c542';
  ctx.fillRect(0, 320, 512, 5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  return tex;
}

function makeHazardStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#111827';
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 24, 0);
    ctx.lineTo(i + 280, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createExtrudedGear(radius, teeth, thickness, color) {
  const shape = new THREE.Shape();
  const outerR = radius + 0.032;
  const innerR = radius - 0.018;
  const step = (Math.PI * 2) / (teeth * 2);
  for (let i = 0; i < teeth * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a0 = i * step;
    const a1 = a0 + step * 0.8;
    const x0 = Math.cos(a0) * r;
    const y0 = Math.sin(a0) * r;
    const x1 = Math.cos(a1) * r;
    const y1 = Math.sin(a1) * r;
    if (i === 0) shape.moveTo(x0, y0);
    else shape.lineTo(x0, y0);
    shape.lineTo(x1, y1);
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, radius * 0.28, 0, Math.PI * 2, true);
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 1
  });
  geo.center();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color, metalness: 0.82, roughness: 0.24 })
  );
}

export class LabWorld {
  static computeFov(aspect) {
    if (aspect < 1) {
      return Math.min(80, Math.max(66, Math.round(60 + (1 - aspect) * 40)));
    }
    return 60;
  }

  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b2434);
    this.scene.fog = new THREE.Fog(0x1b2434, 24, 52);

    const initAspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(
      LabWorld.computeFov(initAspect),
      initAspect,
      0.1,
      80
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.94;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    this.texLoader = new THREE.TextureLoader();
    this.gltfLoader = new GLTFLoader();
    this.hdrLoader = new HDRLoader();
    this.raycaster = new THREE.Raycaster();

    this.interactables = [];
    this.stationMarkers = new Map();
    this.animUpdaters = [];
    this.wallColliders = [];
    this.propColliders = [];
    this.modelCache = new Map();
    this.modelAnimations = new Map();

    this.centerpieceMode = 'engine';
    this.centerpieceRpm = 1800;
    this.robotDemoMode = 'wave';
    this.robotAutoDemo = true;
    this.robotJoints = {
      pan: 0,
      lift: -1.12,
      elbow: 1.32,
      wrist1: -1.05,
      wrist2: -1.57,
      wrist3: 0
    };
    this.thrusterPower = 0.65;
    this.windSpeed = 12;

    this.activeStepId = LINEAR_STEPS[0].id;
    this.activeStepLight = new THREE.PointLight(0xfacc15, 2.8, 7.5);
    this.activeStepLight.position.set(0.4, 3.2, -5.4);
    this.scene.add(this.activeStepLight);

    this.floorArrows = [];
    this._buildLights();
    this._buildArchitecture();
    this._buildCenterBenchDemos();
    this._addWorkshopGlowAndSparks();
    this._buildSignageAndGallery();
    this._buildFloorArrowsPool();
  }

  static makeGlowSprite(colorHex = '#38bdf8', scale = 0.8, opacity = 0.75) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.28, colorHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: 0xffffff,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale, scale, 1);
    return sp;
  }

  static polishCadMaterials(root, minMetalness = 0.55, maxRoughness = 0.38) {
    root.traverse((obj) => {
      if (obj.isMesh && obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.isMeshStandardMaterial) {
            if (m.metalness < minMetalness && (!m.emissive || m.emissive.getHex() === 0)) {
              m.metalness = Math.max(m.metalness, minMetalness);
            }
            if (m.roughness > maxRoughness) {
              m.roughness = Math.min(m.roughness, maxRoughness);
            }
            m.needsUpdate = true;
          }
        });
      }
    });
  }

  static normalizeModelToBox(model, targetMaxDim = 0.85, alignBottom = true) {
    const pivot = new THREE.Group();
    pivot.add(model);
    pivot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z, 0.0001);
    const s = targetMaxDim / maxDim;
    model.scale.multiplyScalar(s);
    pivot.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(model);
    const center = scaledBox.getCenter(new THREE.Vector3());
    model.position.x -= center.x;
    model.position.z -= center.z;
    model.position.y -= alignBottom ? scaledBox.min.y : center.y;
    return pivot;
  }

  static bindUr5eJoints(root) {
    const joints = {
      pan: root.getObjectByName('ur5e_shoulder_pan'),
      lift: root.getObjectByName('ur5e_shoulder_lift'),
      elbow: root.getObjectByName('ur5e_elbow'),
      wrist1: root.getObjectByName('ur5e_wrist_1'),
      wrist2: root.getObjectByName('ur5e_wrist_2'),
      wrist3: root.getObjectByName('ur5e_wrist_3')
    };
    const baseQuats = {};
    Object.entries(joints).forEach(([k, obj]) => {
      if (obj) baseQuats[k] = obj.quaternion.clone();
    });
    const axisY = new THREE.Vector3(0, 1, 0);
    const axisNegZ = new THREE.Vector3(0, 0, -1);
    const tmpQ = new THREE.Quaternion();

    return (angles) => {
      if (joints.pan) joints.pan.quaternion.copy(baseQuats.pan).multiply(tmpQ.setFromAxisAngle(axisY, angles.pan || 0));
      if (joints.lift) joints.lift.quaternion.copy(baseQuats.lift).multiply(tmpQ.setFromAxisAngle(axisNegZ, angles.lift || 0));
      if (joints.elbow) joints.elbow.quaternion.copy(baseQuats.elbow).multiply(tmpQ.setFromAxisAngle(axisNegZ, angles.elbow || 0));
      if (joints.wrist1) joints.wrist1.quaternion.copy(baseQuats.wrist1).multiply(tmpQ.setFromAxisAngle(axisNegZ, angles.wrist1 || 0));
      if (joints.wrist2) joints.wrist2.quaternion.copy(baseQuats.wrist2).multiply(tmpQ.setFromAxisAngle(axisY, angles.wrist2 || 0));
      if (joints.wrist3) joints.wrist3.quaternion.copy(baseQuats.wrist3).multiply(tmpQ.setFromAxisAngle(axisNegZ, angles.wrist3 || 0));
    };
  }

  static setupGlassEngine(engRaw) {
    if (!engRaw) return null;
    const rootNode = engRaw.children.find((c) => c.children && c.children.length >= 10) || engRaw.children[0] || engRaw;
    engRaw.updateMatrixWorld(true);
    const rootInv = new THREE.Matrix4().copy(rootNode.matrixWorld).invert();
    const tmpM = new THREE.Matrix4();
    const tmpV = new THREE.Vector3();

    const getRootLocalBox = (obj) => {
      const box = new THREE.Box3();
      obj.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        const gb = m.geometry.boundingBox;
        tmpM.multiplyMatrices(rootInv, m.matrixWorld);
        for (let ix = 0; ix < 2; ix++) {
          for (let iy = 0; iy < 2; iy++) {
            for (let iz = 0; iz < 2; iz++) {
              tmpV.set(ix ? gb.max.x : gb.min.x, iy ? gb.max.y : gb.min.y, iz ? gb.max.z : gb.min.z).applyMatrix4(tmpM);
              box.expandByPoint(tmpV);
            }
          }
        }
      });
      return box;
    };

    const recolorSubtree = (obj, matcher) => {
      obj.traverse((m) => {
        if (!m.isMesh || !m.material) return;
        const applyMat = (mat) => {
          const clone = mat.clone();
          matcher(clone, m);
          clone.needsUpdate = true;
          return clone;
        };
        m.material = Array.isArray(m.material) ? m.material.map(applyMat) : applyMat(m.material);
      });
    };

    let crankNode = null;
    let camNode = null;
    let pistonL = null;
    let pistonR = null;
    let conrodL = null;
    let conrodR = null;
    let housingNode = null;
    const lifters = [];

    for (const ch of [...rootNode.children]) {
      const box = getRootLocalBox(ch);
      if (box.isEmpty()) continue;
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());

      if (!ch.isMesh && ch.children.length === 2 && Math.abs(center.x) < 25 && Math.abs(center.y) < 25) {
        crankNode = ch;
      } else if (!ch.isMesh && ch.children.length === 2 && Math.abs(center.x) < 25 && center.y < -60) {
        camNode = ch;
      } else if (!ch.isMesh && ch.children.length === 2 && center.x < -100) {
        pistonL = ch;
      } else if (!ch.isMesh && ch.children.length === 2 && center.x > 100) {
        pistonR = ch;
      } else if (size.x > 160 && size.z < 35 && center.x < 0 && center.y < 50) {
        conrodL = ch;
      } else if (size.x > 160 && size.z < 35 && center.x > 0 && center.y < 50) {
        conrodR = ch;
      } else if (center.y < -80 && center.y > -115 && size.x > 60 && size.x < 105 && size.y < 25) {
        lifters.push({ obj: ch, baseX: ch.position.x, side: center.x < 0 ? -1 : 1 });
      } else if (ch.children.length >= 6) {
        housingNode = ch;
      }
    }

    // Reparent moving assemblies onto exact kinematic pivots in rootNode space
    let crankPivot = null;
    if (crankNode) {
      crankPivot = new THREE.Group();
      crankPivot.position.set(0, 0, 0);
      crankPivot.userData.engineMoving = true;
      rootNode.add(crankPivot);
      crankPivot.attach(crankNode);
      recolorSubtree(crankNode, (mat) => {
        if (mat.color.r > 0.6 && mat.color.g > 0.3) {
          mat.color.setHex(0xfacc15); // machined gold crank gear
        } else {
          mat.color.setHex(0x38bdf8); // polished cyan-steel crankshaft
        }
        mat.metalness = 0.85;
        mat.roughness = 0.22;
      });
    }

    let camPivot = null;
    if (camNode) {
      camPivot = new THREE.Group();
      camPivot.position.set(0, -100, 0);
      camPivot.userData.engineMoving = true;
      rootNode.add(camPivot);
      camPivot.attach(camNode);
      recolorSubtree(camNode, (mat) => {
        if (mat.color.r > 0.6) {
          mat.color.setHex(0xfacc15);
        } else {
          mat.color.setHex(0x2dd4bf);
        }
        mat.metalness = 0.84;
        mat.roughness = 0.24;
      });
    }

    const pistonLBaseX = pistonL ? pistonL.position.x : 0;
    const pistonRBaseX = pistonR ? pistonR.position.x : 0;
    [pistonL, pistonR].forEach((p) => {
      if (!p) return;
      p.userData.engineMoving = true;
      recolorSubtree(p, (mat) => {
        if (mat.color.r < 0.2 && mat.color.g < 0.2 && mat.color.b < 0.2) {
          mat.color.setHex(0x1e293b); // dark piston compression rings
          mat.metalness = 0.7;
          mat.roughness = 0.35;
        } else if (mat.color.r > 0.6 && mat.color.g < 0.7) {
          mat.color.setHex(0xf59e0b); // bronze-gold wrist pin
          mat.metalness = 0.85;
          mat.roughness = 0.22;
        } else {
          mat.color.setHex(0xf1f5f9); // bright forged aluminum piston crown & skirt
          mat.metalness = 0.88;
          mat.roughness = 0.2;
        }
      });
    });

    const cx0L = -25.226;
    const cy0L = -23.496;
    const xW0L = -164.686;
    const cx0R = 25.226;
    const cy0R = 23.496;
    const xW0R = 164.686;
    const crankR = Math.hypot(cx0L, cy0L);
    const conrodL_len = Math.hypot(xW0L - cx0L, -cy0L);
    const theta0L = Math.atan2(cy0L, cx0L);
    const theta0R = Math.atan2(cy0R, cx0R);
    const phi0L = Math.atan2(-cy0L, xW0L - cx0L);
    const phi0R = Math.atan2(-cy0R, xW0R - cx0R);

    let conrodLPivot = null;
    if (conrodL) {
      conrodLPivot = new THREE.Group();
      conrodLPivot.position.set(cx0L, cy0L, -20);
      conrodLPivot.userData.engineMoving = true;
      rootNode.add(conrodLPivot);
      conrodLPivot.attach(conrodL);
      recolorSubtree(conrodL, (mat) => {
        mat.color.setHex(0xfbbf24);
        mat.metalness = 0.86;
        mat.roughness = 0.22;
      });
    }

    let conrodRPivot = null;
    if (conrodR) {
      conrodRPivot = new THREE.Group();
      conrodRPivot.position.set(cx0R, cy0R, 22);
      conrodRPivot.userData.engineMoving = true;
      rootNode.add(conrodRPivot);
      conrodRPivot.attach(conrodR);
      recolorSubtree(conrodR, (mat) => {
        mat.color.setHex(0xfbbf24);
        mat.metalness = 0.86;
        mat.roughness = 0.22;
      });
    }

    lifters.forEach((lf) => {
      lf.obj.userData.engineMoving = true;
      recolorSubtree(lf.obj, (mat) => {
        mat.color.setHex(0xfb923c);
        mat.metalness = 0.85;
        mat.roughness = 0.25;
      });
    });

    // Convert outer crankcase, cylinder barrels & heads into crystal-clear laboratory glass
    const glassEntries = [];
    const wireMatCore = new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.42 });
    const wireMatHead = new THREE.LineBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.26 });

    if (housingNode) {
      housingNode.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        const box = getRootLocalBox(m);
        const size = box.getSize(new THREE.Vector3());
        const isCoreCase = size.x > 130 && size.y > 130 && size.z > 130;
        const isHeadCover = size.x >= 60 && size.y >= 165 && size.z >= 165;
        if (!isCoreCase && !isHeadCover) return;

        const origMat = m.material;
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: isCoreCase ? 0xe0f2fe : 0xbae6fd,
          transparent: true,
          opacity: isCoreCase ? 0.16 : 0.24,
          roughness: 0.08,
          metalness: 0.06,
          reflectivity: 0.92,
          depthWrite: false,
          side: THREE.FrontSide
        });

        const edges = new THREE.EdgesGeometry(m.geometry, 38);
        const lines = new THREE.LineSegments(edges, isCoreCase ? wireMatCore : wireMatHead);
        lines.renderOrder = 3;
        lines.raycast = () => {};
        m.add(lines);

        m.userData.solidMat = origMat;
        m.userData.glassMat = glassMat;
        m.material = glassMat;
        m.castShadow = false;
        m.receiveShadow = false;
        m.renderOrder = 2;
        glassEntries.push({ mesh: m, lines });
      });
    }

    // Subtle combustion flashes inside left & right cylinders at Top Dead Center
    const sparkL = LabWorld.makeGlowSprite('#fb923c', 74, 0.0);
    sparkL.position.set(-224, 0, -20);
    sparkL.renderOrder = 1;
    sparkL.raycast = () => {};
    rootNode.add(sparkL);

    const sparkR = LabWorld.makeGlowSprite('#fb923c', 74, 0.0);
    sparkR.position.set(224, 0, 22);
    sparkR.renderOrder = 1;
    sparkR.raycast = () => {};
    rootNode.add(sparkR);

    let theta = 0;

    return {
      update(dt = 0.016, rpm = 1800) {
        const rpmRatio = Math.max(0, Math.min(1, (rpm - 500) / 5500));
        const omega = 2.6 + rpmRatio * 16.5;
        theta += omega * Math.min(dt, 0.05);

        if (crankPivot) crankPivot.rotation.z = theta;
        if (camPivot) camPivot.rotation.z = -0.5 * theta;

        const angL = theta0L + theta;
        const cxL = crankR * Math.cos(angL);
        const cyL = crankR * Math.sin(angL);
        const wxL = cxL - Math.sqrt(Math.max(1, conrodL_len * conrodL_len - cyL * cyL));
        if (pistonL) pistonL.position.x = pistonLBaseX + (wxL - xW0L);
        if (conrodLPivot) {
          conrodLPivot.position.set(cxL, cyL, -20);
          conrodLPivot.rotation.z = Math.atan2(-cyL, wxL - cxL) - phi0L;
        }

        const angR = theta0R + theta;
        const cxR = crankR * Math.cos(angR);
        const cyR = crankR * Math.sin(angR);
        const wxR = cxR + Math.sqrt(Math.max(1, conrodL_len * conrodL_len - cyR * cyR));
        if (pistonR) pistonR.position.x = pistonRBaseX + (wxR - xW0R);
        if (conrodRPivot) {
          conrodRPivot.position.set(cxR, cyR, 22);
          conrodRPivot.rotation.z = Math.atan2(-cyR, wxR - cxR) - phi0R;
        }

        for (let i = 0; i < lifters.length; i++) {
          const lf = lifters[i];
          const lobe = Math.max(0, Math.sin(-0.5 * theta + (lf.side < 0 ? 0 : Math.PI) + i * 0.8));
          lf.obj.position.x = lf.baseX + lf.side * lobe * 5.2;
        }

        const tdcL = Math.pow(Math.max(0, (-wxL - 178) / 21), 2);
        const tdcR = Math.pow(Math.max(0, (wxR - 178) / 21), 2);
        const strokePhase = 0.5 + 0.5 * Math.cos(0.5 * theta);
        sparkL.material.opacity = tdcL * (0.25 + 0.65 * strokePhase);
        sparkR.material.opacity = tdcR * (0.25 + 0.65 * (1.0 - strokePhase));
      },
      setGlassMode(enabled) {
        glassEntries.forEach(({ mesh, lines }) => {
          mesh.material = enabled ? mesh.userData.glassMat : mesh.userData.solidMat;
          mesh.renderOrder = enabled ? 2 : 0;
          lines.visible = enabled;
        });
      }
    };
  }

  async loadAssets(onProgress) {
    const manifest = [
      { key: 'boiler_industrial.glb', url: './assets/blender/boiler_industrial.glb' },
      { key: 'cnc_machine.glb', url: './assets/blender/cnc_machine.glb' },
      { key: 'wood_lathe.glb', url: './assets/blender/wood_lathe.glb' },
      { key: 'milling_bending_machine.glb', url: './assets/blender/milling_bending_machine.glb' },
      { key: 'machine_shop_unit.glb', url: './assets/blender/machine_shop_unit.glb' },
      { key: 'refrig_trainer.glb', url: './assets/blender/refrig_trainer.glb' },
      { key: 'tool_cabinet_blue.glb', url: './assets/blender/tool_cabinet_blue.glb' },
      { key: 'lab_table_gray.glb', url: './assets/blender/lab_table_gray.glb' },
      { key: 'char_sena.glb', url: './assets/blender/people/char_sena.glb' },
      { key: 'char_amparo.glb', url: './assets/blender/people/char_amparo.glb' },
      { key: 'char_ephraim.glb', url: './assets/blender/people/char_ephraim.glb' },
      { key: 'char_dmd.glb', url: './assets/blender/people/char_dmd.glb' },
      { key: 'char_ryu.glb', url: './assets/blender/people/char_ryu.glb' },
      { key: 'char_vanna.glb', url: './assets/blender/people/char_vanna.glb' },
      { key: 'char_gabbielle.glb', url: './assets/blender/people/char_gabbielle.glb' },
      { key: 'char_prince.glb', url: './assets/blender/people/char_prince.glb' },
      { key: 'char_lance.glb', url: './assets/blender/people/char_lance.glb' },
      { key: 'char_ej.glb', url: './assets/blender/people/char_ej.glb' },
      { key: 'char_james.glb', url: './assets/blender/people/char_james.glb' },
      { key: 'char_john.glb', url: './assets/blender/people/char_john.glb' },
      { key: 'char_delacruz.glb', url: './assets/blender/people/char_delacruz.glb' },
      { key: 'char_deguia.glb', url: './assets/blender/people/char_deguia.glb' },
      { key: 'char_hermano.glb', url: './assets/blender/people/char_hermano.glb' },
      { key: 'char_herbosa.glb', url: './assets/blender/people/char_herbosa.glb' },
      { key: '2CylinderEngine.glb', url: './assets/github/2CylinderEngine.glb' },
      { key: 'ur5e_robot_arm.glb', url: './assets/github/ur5e_robot_arm.glb' },
      { key: 'PrimaryIonDrive.glb', url: './assets/github/PrimaryIonDrive.glb' },
      { key: 'GearboxAssy.glb', url: './assets/github/GearboxAssy.glb' },
      { key: 'ReciprocatingSaw.glb', url: './assets/github/ReciprocatingSaw.glb' }
    ];

    const total = manifest.length + 1;
    let done = 0;

    const loadOne = (item) =>
      new Promise((resolve) => {
        this.gltfLoader.load(
          item.url,
          (gltf) => {
            gltf.scene.traverse((child) => {
              if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;
              }
            });
            this.modelCache.set(item.key, gltf.scene);
            this.modelAnimations.set(item.key, gltf.animations || []);
            done++;
            onProgress?.(Math.round((done / total) * 100), item.key);
            resolve();
          },
          undefined,
          () => {
            done++;
            onProgress?.(Math.round((done / total) * 100), item.key);
            resolve();
          }
        );
      });

    const loadHdr = () =>
      new Promise((resolve) => {
        this.hdrLoader.load(
          './assets/github/royal_esplanade_1k.hdr',
          (hdrTex) => {
            const pmrem = new THREE.PMREMGenerator(this.renderer);
            pmrem.compileEquirectangularShader();
            const envRT = pmrem.fromEquirectangular(hdrTex);
            if (this.envTex) this.envTex.dispose();
            this.envTex = envRT.texture;
            this.scene.environment = this.envTex;
            this.scene.environmentIntensity = 0.56;
            hdrTex.dispose();
            pmrem.dispose();
            done++;
            onProgress?.(Math.round((done / total) * 100), 'HDRI Studio Lighting');
            resolve();
          },
          undefined,
          () => {
            done++;
            onProgress?.(Math.round((done / total) * 100), 'Studio Lighting');
            resolve();
          }
        );
      });

    await Promise.all([...manifest.map(loadOne), loadHdr()]);
    this._populateFloorplanMachinery();
    this._populateCenterBenchShowcase();
    this._populateShopCadProps();
    this._populateRealHumans();
  }

  getCachedModel(name) {
    const base = this.modelCache.get(name);
    if (!base) return null;
    if (name.startsWith('char_') || name.startsWith('human_')) {
      return SkeletonUtils.clone(base);
    }
    return base.clone(true);
  }

  getCachedAnimations(name) {
    return this.modelAnimations.get(name) || [];
  }

  _placeModel(name, x, y, z, ry = 0, scale = 1.0) {
    const m = this.getCachedModel(name);
    if (!m) return null;
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.scale.setScalar(scale);
    this.scene.add(m);
    return m;
  }

  _loadTex(path) {
    const tex = this.texLoader.load(path);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildLights() {
    // Balanced cool skylight + warm terracotta bounce (no whiteout!)
    const hemi = new THREE.HemisphereLight(0xa8c9eb, 0x3b2d22, 0.5);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffe9cc, 1.38);
    key.position.set(8, 15, 9);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 48;
    key.shadow.camera.left = -20;
    key.shadow.camera.right = 20;
    key.shadow.camera.top = 14;
    key.shadow.camera.bottom = -14;
    key.shadow.bias = -0.0005;
    this.scene.add(key);

    // Warm workshop focal pools
    const boilerGlow = new THREE.PointLight(0xff7a18, 2.6, 8);
    boilerGlow.position.set(-4.8, 1.6, -4.4);
    this.scene.add(boilerGlow);

    const meLabWarm = new THREE.PointLight(0xfff1d6, 1.4, 14);
    meLabWarm.position.set(-1.0, 3.8, -1.5);
    this.scene.add(meLabWarm);

    const shopWarm = new THREE.PointLight(0xdbeafe, 1.5, 14);
    shopWarm.position.set(11.0, 3.8, -1.0);
    this.scene.add(shopWarm);
  }

  _addWallBox(x, y, z, w, h, d, mat, addCollider = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    this.scene.add(m);
    if (addCollider) {
      this.wallColliders.push({
        minX: x - w / 2 - 0.35,
        maxX: x + w / 2 + 0.35,
        minZ: z - d / 2 - 0.35,
        maxZ: z + d / 2 + 0.35
      });
    }
    return m;
  }

  _addHazardPad(x, z, w, d, hazardMat) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), hazardMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.008, z);
    pad.receiveShadow = true;
    this.scene.add(pad);
  }

  _getGlassMaterials() {
    if (!this._winFrameMat) {
      this._winFrameMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.72 });
    }
    if (!this._winGlassMat) {
      this._winGlassMat = new THREE.MeshPhysicalMaterial({
        color: 0xbfe0ff,
        transparent: true,
        opacity: 0.22,
        roughness: 0.06,
        metalness: 0.12
      });
    }
    return { frameMat: this._winFrameMat, glassMat: this._winGlassMat };
  }

  _addWindowWallZ(x1, x2, z, h, wallMat, winY1 = 1.05, winY2 = 2.75, panes = 3) {
    const len = x2 - x1;
    const cx = (x1 + x2) / 2;
    const winH = winY2 - winY1;
    const midY = (winY1 + winY2) / 2;
    const { frameMat, glassMat } = this._getGlassMaterials();

    this._addWallBox(cx, winY1 / 2, z, len, winY1, 0.24, wallMat, true);
    this._addWallBox(cx, winY2 + (h - winY2) / 2, z, len, h - winY2, 0.24, wallMat, false);

    this._addWallBox(cx, winY1 + 0.04, z, len, 0.08, 0.28, frameMat, false);
    this._addWallBox(cx, winY2 - 0.04, z, len, 0.08, 0.28, frameMat, false);
    this._addWallBox(x1 + 0.04, midY, z, 0.08, winH, 0.28, frameMat, false);
    this._addWallBox(x2 - 0.04, midY, z, 0.08, winH, 0.28, frameMat, false);

    for (let i = 1; i < panes; i++) {
      const mx = x1 + (len * i) / panes;
      this._addWallBox(mx, midY, z, 0.06, Math.max(0.2, winH - 0.08), 0.22, frameMat, false);
    }

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.2, len - 0.12), Math.max(0.2, winH - 0.12), 0.04),
      glassMat
    );
    glass.position.set(cx, midY, z);
    this.scene.add(glass);
  }

  _addWindowWallX(x, z1, z2, h, wallMat, winY1 = 1.05, winY2 = 2.75, panes = 2) {
    const len = z2 - z1;
    const cz = (z1 + z2) / 2;
    const winH = winY2 - winY1;
    const midY = (winY1 + winY2) / 2;
    const { frameMat, glassMat } = this._getGlassMaterials();

    this._addWallBox(x, winY1 / 2, cz, 0.24, winY1, len, wallMat, true);
    this._addWallBox(x, winY2 + (h - winY2) / 2, cz, 0.24, h - winY2, len, wallMat, false);

    this._addWallBox(x, winY1 + 0.04, cz, 0.28, 0.08, len, frameMat, false);
    this._addWallBox(x, winY2 - 0.04, cz, 0.28, 0.08, len, frameMat, false);
    this._addWallBox(x, midY, z1 + 0.04, 0.28, winH, 0.08, frameMat, false);
    this._addWallBox(x, midY, z2 - 0.04, 0.28, winH, 0.08, frameMat, false);

    for (let i = 1; i < panes; i++) {
      const mz = z1 + (len * i) / panes;
      this._addWallBox(x, midY, mz, 0.22, Math.max(0.2, winH - 0.08), 0.06, frameMat, false);
    }

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, Math.max(0.2, winH - 0.12), Math.max(0.2, len - 0.12)),
      glassMat
    );
    glass.position.set(x, midY, cz);
    this.scene.add(glass);
  }

  _buildDoorwayWallZ(z, segments, h, wallMat) {
    const doorFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.55 });
    const openDoorMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45 });

    segments.forEach((seg) => {
      const len = seg.x2 - seg.x1;
      const cx = (seg.x1 + seg.x2) / 2;
      if (seg.window) {
        this._addWindowWallZ(seg.x1, seg.x2, z, h, wallMat, 1.05, 2.75, seg.panes || 2);
      } else if (!seg.door) {
        this._addWallBox(cx, h / 2, z, len, h, 0.24, wallMat, true);
      } else {
        this._addWallBox(cx, 2.55 + (h - 2.55) / 2, z, len, h - 2.55, 0.24, wallMat, false);
        this._addWallBox(seg.x1 + 0.05, 1.27, z, 0.1, 2.54, 0.28, doorFrameMat, false);
        this._addWallBox(seg.x2 - 0.05, 1.27, z, 0.1, 2.54, 0.28, doorFrameMat, false);
        const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.46, len * 0.62), openDoorMat);
        leaf.position.set(seg.x1 + 0.08, 1.23, z + len * 0.34);
        leaf.rotation.y = 0.22;
        leaf.castShadow = true;
        this.scene.add(leaf);
      }
    });
  }

  _buildArchitecture() {
    const H = 4.6;
    const floorTex = makeOakTerracottaTileTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 15),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.48, metalness: 0.08 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const hazardTex = makeHazardStripeTexture();
    const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 });
    this._addHazardPad(-4.8, -5.6, 3.0, 2.9, hazardMat);
    this._addHazardPad(5.7, -5.8, 2.8, 2.4, hazardMat);
    this._addHazardPad(12.2, -5.8, 8.2, 2.7, hazardMat);
    this._addHazardPad(11.4, -1.1, 7.8, 2.5, hazardMat);
    this._addHazardPad(11.4, 2.3, 7.8, 2.4, hazardMat);

    // Dark industrial steel ceiling + exposed trusses + HVAC ducts + hanging warm LED fixtures
    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 15),
      new THREE.MeshStandardMaterial({ color: 0x1d2636, roughness: 0.85, metalness: 0.25 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = H;
    this.scene.add(ceiling);

    const trussMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.75, roughness: 0.35 });
    const ductMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.28 });

    const mainDuct = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 32, 16), ductMat);
    mainDuct.rotation.z = Math.PI / 2;
    mainDuct.position.set(0, H - 0.36, -3.5);
    this.scene.add(mainDuct);

    for (let x = -12; x <= 14; x += 6.5) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 14.8), trussMat);
      truss.position.set(x, H - 0.12, 0);
      this.scene.add(truss);

      for (let z = -4.2; z <= 5.5; z += 5.0) {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.55), trussMat);
        housing.position.set(x, H - 0.28, z);
        this.scene.add(housing);
        const bulb = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 0.04, 0.42),
          new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe4b5, emissiveIntensity: 1.15 })
        );
        bulb.position.set(x, H - 0.34, z);
        this.scene.add(bulb);
      }
    }

    // Medium concrete walls with dark charcoal wainscoting
    const wallTex = makeConcreteWallTexture();
    const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.78, metalness: 0.06 });
    const concreteWallMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.82 });

    this._addWallBox(0, H / 2, -7.5, 34.4, H, 0.3, wallMat);
    this._addWallBox(0, H / 2, 7.5, 34.4, H, 0.3, wallMat);
    this._addWallBox(-17.0, H / 2, 0, 0.3, H, 15.2, wallMat);
    this._addWallBox(17.0, H / 2, 0, 0.3, H, 15.2, wallMat);

    // Stairwell partition (with framed observation window into Tools Storage)
    this._addWallBox(-14.2, H / 2, -5.65, 0.24, H, 3.7, concreteWallMat);
    this._addWindowWallX(-14.2, -3.8, 0.6, H, concreteWallMat, 1.35, 2.9, 2);
    this._addWallBox(-14.2, H / 2, 2.46, 0.24, H, 3.72, concreteWallMat);
    const stairMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.72 });
    for (let i = 0; i < 11; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.55), stairMat);
      step.position.set(-15.6, 0.12 + i * 0.22, 1.4 - i * 0.52);
      step.receiveShadow = true;
      this.scene.add(step);
    }
    this.wallColliders.push({ minX: -17.0, maxX: -14.2, minZ: -7.5, maxZ: 2.2 });

    // Partition between Tools Storage & ME Lab (upper framed window clears west-wall rigs)
    this._addWallBox(-9.2, H / 2, -5.85, 0.24, H, 3.3, wallMat);
    this._addWindowWallX(-9.2, -4.2, 1.2, H, wallMat, 1.5, 2.95, 2);
    this._addWallBox(-9.2, H / 2, 2.76, 0.24, H, 3.12, wallMat);

    // Partition between ME Lab & Machine Shop with framed glass observation window
    this._addWallBox(4.2, H / 2, -5.6, 0.24, H, 3.8, wallMat);
    this._addWindowWallX(4.2, -3.7, 0.4, H, wallMat, 1.05, 2.75, 2);
    this._addWallBox(4.2, H / 2, 2.36, 0.24, H, 3.92, wallMat);

    // South corridor wall with framed panoramic windows + open doorways across all 3 rooms
    this._buildDoorwayWallZ(
      4.2,
      [
        { x1: -14.2, x2: -12.6, window: true, panes: 1 },
        { x1: -12.6, x2: -10.6, door: true },
        { x1: -10.6, x2: -9.32, window: true, panes: 1 },
        { x1: -9.32, x2: -9.08 },
        { x1: -9.08, x2: -7.6, window: true, panes: 1 },
        { x1: -7.6, x2: -5.6, door: true },
        { x1: -5.6, x2: 1.6, window: true, panes: 3 },
        { x1: 1.6, x2: 3.6, door: true },
        { x1: 3.6, x2: 4.7 },
        { x1: 4.7, x2: 6.7, door: true },
        { x1: 6.7, x2: 14.6, window: true, panes: 3 },
        { x1: 14.6, x2: 16.6, door: true },
        { x1: 16.6, x2: 17.0 }
      ],
      H,
      wallMat
    );

    const bluePadMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.42, metalness: 0.25 });
    const grayPadMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.62 });

    const padMilling = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.14, 2.3), bluePadMat);
    padMilling.position.set(12.2, 0.07, -5.8);
    padMilling.receiveShadow = true;
    this.scene.add(padMilling);

    const padShop = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.14, 2.1), grayPadMat);
    padShop.position.set(11.4, 0.07, -1.1);
    padShop.receiveShadow = true;
    this.scene.add(padShop);

    const padLathe = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.14, 2.0), grayPadMat);
    padLathe.position.set(11.4, 0.07, 2.3);
    padLathe.receiveShadow = true;
    this.scene.add(padLathe);
  }

  _populateFloorplanMachinery() {
    // ROOM 1: LAB EQUIPMENT TOOLS STORAGE
    [-13.0, -11.5, -10.0].forEach((x) => this._placeModel('tool_cabinet_blue.glb', x, 0, -6.5, 0, 1.0));
    this._placeModel('tool_cabinet_blue.glb', -12.5, 0, 1.3, 0, 1.0);
    this._placeModel('tool_cabinet_blue.glb', -10.8, 0, 1.3, 0, 1.0);
    this.propColliders.push(
      { minX: -14.0, maxX: -9.3, minZ: -7.4, maxZ: -5.6 },
      { minX: -13.3, maxX: -10.0, minZ: 0.7, maxZ: 1.9 }
    );
    this._addStationBeacon(STATIONS[5], -11.7, 2.05, 1.3);
    this._registerInteractable({
      type: 'station',
      id: 'tools_caliper',
      label: 'Use Vernier Caliper',
      icon: '',
      pos: { x: -11.7, z: 1.3 },
      radius: 3.4,
      hitW: 3.2,
      hitH: 2.0,
      hitD: 1.8
    });

    // ROOM 2: MECHANICAL ENGINEERING LAB
    [-6.2, -4.4, -2.6, -0.8, 1.0, 2.8].forEach((z, idx) => {
      const model = idx % 2 === 0 ? 'refrig_trainer.glb' : 'tool_cabinet_blue.glb';
      this._placeModel(model, -8.2, 0, z, Math.PI / 2, 1.0);
    });
    this.propColliders.push({ minX: -9.1, maxX: -7.3, minZ: -7.2, maxZ: 3.6 });

    this._placeModel('boiler_industrial.glb', -4.8, 0, -5.6, 0, 1.05);
    this.propColliders.push({ minX: -6.1, maxX: -3.5, minZ: -7.0, maxZ: -4.2 });
    this._addStationBeacon(STATIONS[1], -4.8, 3.6, -5.6);
    this._registerInteractable({
      type: 'station',
      id: 'thermo',
      label: 'Operate Steam Boiler',
      icon: '',
      pos: { x: -4.8, z: -5.6 },
      radius: 3.6,
      hitW: 2.6,
      hitH: 3.5,
      hitD: 2.6
    });

    [-1.2, 0.4, 2.0].forEach((x) => this._placeModel('lab_table_gray.glb', x, 0, -5.4, 0, 1.0));
    this.propColliders.push({ minX: -1.9, maxX: 2.7, minZ: -6.8, maxZ: -4.0 });

    [-5.2, -3.2, -1.2, 0.8].forEach((x) => {
      this._placeModel('lab_table_gray.glb', x, 0, 0.6, 0, 1.0);
      this.propColliders.push({ minX: x - 0.65, maxX: x + 0.65, minZ: -0.75, maxZ: 1.95 });
    });

    // ROOM 3: MACHINE SHOP
    this._placeModel('cnc_machine.glb', 5.7, 0, -5.8, 0, 1.05);
    this.propColliders.push({ minX: 4.5, maxX: 6.9, minZ: -7.0, maxZ: -4.8 });
    this._addStationBeacon(STATIONS[4], 5.7, 2.85, -5.8);
    this._registerInteractable({
      type: 'station',
      id: 'cnc',
      label: 'Run CNC Center',
      icon: '',
      pos: { x: 5.7, z: -5.8 },
      radius: 3.4,
      hitW: 2.4,
      hitH: 2.6,
      hitD: 2.0
    });

    [9.1, 11.1, 13.1, 15.1].forEach((x) => this._placeModel('milling_bending_machine.glb', x, 0.14, -5.8, 0, 1.0));
    this.propColliders.push({ minX: 8.2, maxX: 16.2, minZ: -7.1, maxZ: -4.5 });
    this._addStationBeacon(STATIONS[6], 12.1, 2.75, -5.8);
    this._registerInteractable({
      type: 'station',
      id: 'bender',
      label: 'Operate Sheet Bender',
      icon: '',
      pos: { x: 12.1, z: -5.8 },
      radius: 3.8,
      hitW: 6.8,
      hitH: 2.6,
      hitD: 2.2
    });

    [8.9, 11.4, 13.9].forEach((x) => this._placeModel('machine_shop_unit.glb', x, 0.14, -1.1, 0, 1.0));
    this.propColliders.push({ minX: 7.6, maxX: 15.2, minZ: -2.3, maxZ: 0.1 });
    this._addStationBeacon(STATIONS[3], 11.4, 2.35, -1.1);
    this._registerInteractable({
      type: 'station',
      id: 'gears',
      label: 'Assemble Gear Train',
      icon: '',
      pos: { x: 11.4, z: -1.1 },
      radius: 3.6,
      hitW: 6.5,
      hitH: 2.4,
      hitD: 2.1
    });

    [8.9, 11.4, 13.9].forEach((x) => this._placeModel('wood_lathe.glb', x, 0.14, 2.3, 0, 1.0));
    this.propColliders.push({ minX: 7.6, maxX: 15.2, minZ: 1.2, maxZ: 3.4 });
    this._addStationBeacon(STATIONS[2], 11.4, 2.2, 2.3);
    this._registerInteractable({
      type: 'station',
      id: 'lathe',
      label: 'Use Wood Lathe',
      icon: '',
      pos: { x: 11.4, z: 2.3 },
      radius: 3.6,
      hitW: 6.5,
      hitH: 2.2,
      hitD: 2.0
    });

    this.setActiveMissionStep(this.activeStepId);
  }

  _buildCenterBenchDemos() {
    const rack = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.48, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6 })
    );
    rack.position.set(11.4, 1.15, -0.45);
    this.scene.add(rack);
    const gA = createExtrudedGear(0.12, 10, 0.04, 0xef4444);
    gA.position.set(11.15, 1.18, -0.39);
    const gB = createExtrudedGear(0.12, 10, 0.04, 0xf5c542);
    gB.position.set(11.4, 1.18, -0.39);
    const gC = createExtrudedGear(0.12, 10, 0.04, 0x22c55e);
    gC.position.set(11.65, 1.18, -0.39);
    this.scene.add(gA, gB, gC);

    this._addStationBeacon(STATIONS[0], 0.4, 2.55, -5.4);
    this._registerInteractable({
      type: 'station',
      id: 'centerpiece',
      label: 'Inspect Engine & Robot',
      icon: '',
      pos: { x: 0.4, z: -5.4 },
      radius: 3.6,
      hitW: 4.5,
      hitH: 2.5,
      hitD: 2.2
    });

    this.animUpdaters.push((t) => {
      gA.rotation.z = t * 1.8;
      gB.rotation.z = -t * 1.8;
      gC.rotation.z = t * 1.8;
    });
  }

  _populateCenterBenchShowcase() {
    const tableY = 0.88;
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.28 });
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
      metalness: 0.4,
      roughness: 0.25
    });

    // Bench 1 (-1.2, -5.4): Khronos CAD 2-Cylinder Engine on motorized turntable
    const engTurn = new THREE.Group();
    engTurn.position.set(-1.2, tableY, -5.4);
    const engDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.07, 28), plinthMat);
    engDisc.position.y = 0.035;
    engDisc.castShadow = true;
    engTurn.add(engDisc);
    const engRing = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.014, 10, 32), ringMat);
    engRing.rotation.x = Math.PI / 2;
    engRing.position.y = 0.072;
    engTurn.add(engRing);

    const engRaw = this.getCachedModel('2CylinderEngine.glb');
    let engPivot = null;
    let engAnim = null;
    if (engRaw) {
      LabWorld.polishCadMaterials(engRaw, 0.58, 0.34);
      engPivot = LabWorld.normalizeModelToBox(engRaw, 0.86, true);
      engPivot.position.y = 0.075;
      engTurn.add(engPivot);
      engAnim = LabWorld.setupGlassEngine(engRaw);
    }
    this.scene.add(engTurn);

    // Bench 2 (0.4, -5.4): Articulated 6-Axis UR5e Industrial Robot Arm
    const robotGroup = new THREE.Group();
    robotGroup.position.set(0.4, tableY, -5.4);
    const rPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.08, 28), plinthMat);
    rPlinth.position.y = 0.04;
    rPlinth.castShadow = true;
    robotGroup.add(rPlinth);

    const ur5eRaw = this.getCachedModel('ur5e_robot_arm.glb');
    let applyUr5e = null;
    if (ur5eRaw) {
      ur5eRaw.scale.setScalar(0.92);
      ur5eRaw.position.set(0, 0.115, 0);
      robotGroup.add(ur5eRaw);
      applyUr5e = LabWorld.bindUr5eJoints(ur5eRaw);
      applyUr5e(this.robotJoints);
    }
    this.scene.add(robotGroup);

    // Bench 3 (2.0, -5.4): Three.js Glowing Aerospace Thruster (PrimaryIonDrive.glb)
    const driveGroup = new THREE.Group();
    driveGroup.position.set(2.0, tableY, -5.4);
    const dCradle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.09, 0.52), plinthMat);
    dCradle.position.y = 0.045;
    dCradle.castShadow = true;
    driveGroup.add(dCradle);

    const driveRaw = this.getCachedModel('PrimaryIonDrive.glb');
    let driveMixer = null;
    if (driveRaw) {
      const driveNorm = LabWorld.normalizeModelToBox(driveRaw, 0.86, true);
      driveNorm.position.y = 0.1;
      driveGroup.add(driveNorm);
      const clips = this.getCachedAnimations('PrimaryIonDrive.glb');
      if (clips.length > 0) {
        driveMixer = new THREE.AnimationMixer(driveRaw);
        clips.forEach((clip) => driveMixer.clipAction(clip).play());
      }
    }

    const thrusterGlow = LabWorld.makeGlowSprite('#38bdf8', 0.92, 0.72);
    thrusterGlow.position.set(0, 0.44, 0.15);
    driveGroup.add(thrusterGlow);

    const thrusterLight = new THREE.PointLight(0x38bdf8, 1.8, 4.5);
    thrusterLight.position.set(0, 0.55, 0.35);
    driveGroup.add(thrusterLight);
    this.scene.add(driveGroup);

    this.animUpdaters.push((t, dt) => {
      const rpmRatio = (this.centerpieceRpm - 500) / 5500;
      engTurn.rotation.y += (0.18 + rpmRatio * 0.14) * dt;
      if (engPivot) {
        const vib = 0.0015 + rpmRatio * 0.005;
        engPivot.position.y = 0.075 + Math.sin(t * (18 + rpmRatio * 36)) * vib;
      }
      if (engAnim) {
        engAnim.update(dt, this.centerpieceRpm);
      }

      if (applyUr5e) {
        if (this.robotAutoDemo) {
          const sp = this.robotDemoMode === 'turbo' ? 2.1 : 1.0;
          applyUr5e({
            pan: Math.sin(t * 0.8 * sp) * 0.9,
            lift: -1.12 + Math.sin(t * 1.15 * sp) * 0.24,
            elbow: 1.32 + Math.cos(t * 1.35 * sp) * 0.32,
            wrist1: -1.05 + Math.sin(t * 1.6 * sp) * 0.28,
            wrist2: -1.57 + Math.cos(t * 1.1 * sp) * 0.25,
            wrist3: t * 1.4 * sp
          });
        } else {
          applyUr5e(this.robotJoints);
        }
      }

      if (driveMixer) {
        driveMixer.update(dt * (0.45 + this.thrusterPower * 1.65));
      }
      const pulse = 0.65 + 0.35 * Math.sin(t * 6.0);
      thrusterGlow.material.opacity = 0.42 + this.thrusterPower * 0.45 * pulse;
      const gs = 0.72 + this.thrusterPower * 0.52 * pulse;
      thrusterGlow.scale.set(gs, gs, 1);
      thrusterLight.intensity = 1.0 + this.thrusterPower * 2.0 * pulse;
    });
  }

  _populateShopCadProps() {
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.32 });
    const topMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.22 });

    // Machine Shop CAD Showcase Pedestal (7.4, -1.1): Khronos GearboxAssy.glb
    const gbRaw = this.getCachedModel('GearboxAssy.glb');
    if (gbRaw) {
      const ped = new THREE.Group();
      ped.position.set(7.4, 0, -1.1);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.82, 0.84), pedMat);
      col.position.y = 0.41;
      col.castShadow = true;
      col.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.06, 0.92), topMat);
      cap.position.y = 0.85;
      ped.add(col, cap);

      LabWorld.polishCadMaterials(gbRaw, 0.65, 0.3);
      const gbNorm = LabWorld.normalizeModelToBox(gbRaw, 0.72, true);
      gbNorm.position.y = 0.88;
      ped.add(gbNorm);
      this.scene.add(ped);
      this.propColliders.push({ minX: 6.85, maxX: 7.95, minZ: -1.65, maxZ: -0.55 });
      this.animUpdaters.push((t, dt) => {
        gbNorm.rotation.y += 0.32 * dt;
      });
    }

    // Tools Storage CAD Showcase Pedestal (-13.1, -2.5): Khronos ReciprocatingSaw.glb
    const sawRaw = this.getCachedModel('ReciprocatingSaw.glb');
    if (sawRaw) {
      const ped = new THREE.Group();
      ped.position.set(-13.1, 0, -2.5);
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.82, 0.78), pedMat);
      col.position.y = 0.41;
      col.castShadow = true;
      col.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.86), topMat);
      cap.position.y = 0.85;
      ped.add(col, cap);

      LabWorld.polishCadMaterials(sawRaw, 0.48, 0.35);
      const sawNorm = LabWorld.normalizeModelToBox(sawRaw, 0.68, true);
      sawNorm.position.y = 0.88;
      ped.add(sawNorm);
      this.scene.add(ped);
      this.propColliders.push({ minX: -13.65, maxX: -12.55, minZ: -3.05, maxZ: -1.95 });
      this.animUpdaters.push((t, dt) => {
        sawNorm.rotation.y -= 0.28 * dt;
      });
    }
  }

  _addWorkshopGlowAndSparks() {
    // Boiler firebox warm ember glow + rising sparks
    const boilerGlow = LabWorld.makeGlowSprite('#fb923c', 1.15, 0.58);
    boilerGlow.position.set(-4.8, 0.82, -4.65);
    this.scene.add(boilerGlow);

    const embers = [];
    for (let i = 0; i < 8; i++) {
      const em = LabWorld.makeGlowSprite('#fbbf24', 0.11, 0.85);
      em.position.set(-4.8 + (Math.random() - 0.5) * 0.5, 0.6 + Math.random() * 0.9, -4.75);
      this.scene.add(em);
      embers.push({ sp: em, phase: Math.random() * Math.PI * 2, speed: 0.45 + Math.random() * 0.4 });
    }

    // CNC machining subtle cyan glow + cutting sparks inside the CNC bay (5.7, -5.8)
    const cncGlow = LabWorld.makeGlowSprite('#38bdf8', 0.85, 0.46);
    cncGlow.position.set(5.7, 1.15, -5.35);
    this.scene.add(cncGlow);

    const cncSparks = [];
    for (let i = 0; i < 12; i++) {
      const sp = LabWorld.makeGlowSprite('#fde047', 0.09, 0.9);
      sp.position.set(5.7, 1.08, -5.38);
      this.scene.add(sp);
      cncSparks.push({
        sp,
        vx: (Math.random() - 0.5) * 0.8,
        vy: 0.4 + Math.random() * 0.85,
        vz: 0.25 + Math.random() * 0.6,
        t: Math.random()
      });
    }

    this.animUpdaters.push((t, dt) => {
      const bPulse = 0.78 + 0.22 * Math.sin(t * 5.2);
      boilerGlow.material.opacity = 0.45 * bPulse;
      embers.forEach((e) => {
        e.sp.position.y += e.speed * dt;
        e.sp.position.x = -4.8 + Math.sin(t * 2.5 + e.phase) * 0.22;
        if (e.sp.position.y > 1.75) e.sp.position.y = 0.55;
      });

      cncGlow.material.opacity = 0.32 + 0.16 * Math.sin(t * 9.0);
      cncSparks.forEach((p) => {
        p.t += dt * 2.4;
        if (p.t >= 1) {
          p.t = 0;
          p.vx = (Math.random() - 0.5) * 0.95;
          p.vy = 0.35 + Math.random() * 0.9;
          p.vz = 0.2 + Math.random() * 0.55;
        }
        const u = p.t;
        p.sp.position.set(5.7 + p.vx * u * 0.45, 1.08 + p.vy * u * 0.42 - 0.55 * u * u, -5.36 + p.vz * u * 0.42);
        p.sp.material.opacity = (1 - u) * 0.92;
      });
    });
  }

  _addStationBeacon(station, x, y, z) {
    const beacon = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.2, 0),
      new THREE.MeshStandardMaterial({
        color: station.color,
        emissive: station.color,
        emissiveIntensity: 0.4,
        roughness: 0.2
      })
    );
    beacon.position.set(x, y, z);
    this.scene.add(beacon);

    this.stationMarkers.set(station.id, { beacon, baseColor: station.color, completed: false, pos: { x, z } });
    this.animUpdaters.push((t) => {
      beacon.rotation.y = t * 1.8;
      beacon.position.y = y + Math.sin(t * 2.5) * 0.09;
    });
  }

  setActiveMissionStep(stepId) {
    this.activeStepId = stepId;
    const st = STATIONS.find((s) => s.id === stepId);
    if (st) {
      this.activeStepLight.position.set(st.pos.x, 3.2, st.pos.z);
    }
    this.stationMarkers.forEach((m, id) => {
      if (m.completed) {
        m.beacon.material.color.set('#22c55e');
        m.beacon.material.emissive.set('#22c55e');
        m.beacon.material.emissiveIntensity = 0.7;
        m.beacon.scale.setScalar(0.9);
      } else if (id === stepId) {
        m.beacon.material.color.set('#facc15');
        m.beacon.material.emissive.set('#facc15');
        m.beacon.material.emissiveIntensity = 1.4;
        m.beacon.scale.setScalar(1.35);
      } else {
        m.beacon.material.color.set('#64748b');
        m.beacon.material.emissive.set('#334155');
        m.beacon.material.emissiveIntensity = 0.25;
        m.beacon.scale.setScalar(0.75);
      }
    });
  }

  _buildFloorArrowsPool() {
    const arrowShape = new THREE.Shape();
    arrowShape.moveTo(0, 0.28);
    arrowShape.lineTo(0.26, -0.05);
    arrowShape.lineTo(0.14, -0.05);
    arrowShape.lineTo(0, 0.12);
    arrowShape.lineTo(-0.14, -0.05);
    arrowShape.lineTo(-0.26, -0.05);
    arrowShape.closePath();

    const geo = new THREE.ShapeGeometry(arrowShape);
    geo.rotateX(-Math.PI / 2);

    for (let i = 0; i < 24; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        transparent: true,
        opacity: 0.8,
        side: THREE.DoubleSide
      });
      const m = new THREE.Mesh(geo, mat);
      m.visible = false;
      this.scene.add(m);
      this.floorArrows.push(m);
    }
  }

  _updateFloorArrows(t, playerPos) {
    const step = STATIONS.find((s) => s.id === this.activeStepId);
    if (!step) {
      this.floorArrows.forEach((a) => { a.visible = false; });
      return;
    }

    const target = { x: step.jumpPos.x, z: step.jumpPos.z };
    const pts = [{ x: playerPos.x, z: playerPos.z }];

    // Route smoothly through hallway doorways when crossing between ME Lab (x < 4.2) and Machine Shop (x > 4.2)
    const playerInShop = playerPos.x > 4.2;
    const targetInShop = target.x > 4.2;
    if (playerInShop !== targetInShop) {
      if (!playerInShop) {
        pts.push({ x: 2.6, z: 3.8 });
        pts.push({ x: 2.6, z: 5.1 });
        pts.push({ x: 5.7, z: 5.1 });
        pts.push({ x: 5.7, z: 3.6 });
      } else {
        pts.push({ x: 5.7, z: 3.6 });
        pts.push({ x: 5.7, z: 5.1 });
        pts.push({ x: 2.6, z: 5.1 });
        pts.push({ x: 2.6, z: 3.8 });
      }
    }
    pts.push(target);

    // Sample points spaced ~1.1m along polyline
    const arrowPlacements = [];
    for (let s = 0; s < pts.length - 1; s++) {
      const a = pts[s];
      const b = pts[s + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const len = Math.hypot(dx, dz);
      const count = Math.max(1, Math.floor(len / 1.1));
      const yaw = Math.atan2(-dx, -dz);
      for (let k = 0; k < count; k++) {
        const u = (k + 0.6) / count;
        const px = a.x + dx * u;
        const pz = a.z + dz * u;
        if (Math.hypot(px - playerPos.x, pz - playerPos.z) > 1.0) {
          arrowPlacements.push({ x: px, z: pz, yaw });
        }
      }
    }

    this.floorArrows.forEach((arrow, idx) => {
      if (idx < arrowPlacements.length) {
        const p = arrowPlacements[idx];
        arrow.visible = true;
        arrow.position.set(p.x, 0.035, p.z);
        arrow.rotation.y = p.yaw;
        const wave = 0.35 + 0.65 * Math.max(0, Math.sin(t * 5.2 - idx * 0.75));
        arrow.material.opacity = wave;
      } else {
        arrow.visible = false;
      }
    });
  }

  _buildSignageAndGallery() {
    const signs = [
      { title: 'LAB EQUIPMENT TOOLS STORAGE', sub: 'Room 1 • Metrology & Hand Tools', x: -11.7, y: 3.35, z: -7.25, w: 3.6, h: 0.88 },
      { title: 'MECHANICAL ENGINEERING LAB', sub: 'Room 2 • Thermo, Fluids & Robotics', x: -2.2, y: 3.45, z: -7.25, w: 5.0, h: 1.08 },
      { title: 'CNC CENTER', sub: '3-Axis G-Code', x: 5.7, y: 2.95, z: -7.25, w: 1.8, h: 0.62 },
      { title: 'MILLING & BENDING MACHINES', sub: 'Hydraulic Forming Bay', x: 12.1, y: 3.15, z: -7.25, w: 4.8, h: 0.86 },
      { title: 'MACHINE SHOP', sub: '3D Gear Trains & Shapers', x: 11.4, y: 2.65, z: -1.1, w: 2.8, h: 0.62, dbl: true },
      { title: 'WOOD LATHE MACHINES', sub: 'Precision Turning Row', x: 11.4, y: 2.42, z: 2.3, w: 2.9, h: 0.62, dbl: true }
    ];

    signs.forEach((s) => {
      const tex = makeRoomSignTexture(s.title, s.sub);
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(s.w, s.h),
        new THREE.MeshBasicMaterial({ map: tex, side: s.dbl ? THREE.DoubleSide : THREE.FrontSide })
      );
      mesh.position.set(s.x, s.y, s.z);
      this.scene.add(mesh);
    });

    const wallDetails = [
      { src: './assets/lab/physics_whiteboard.jpg', x: -1.8, y: 2.1, z: -7.28, ry: 0, w: 2.4, h: 1.35 },
      { src: './assets/lab/digital_caliper_lcd.jpg', x: -11.7, y: 2.1, z: -7.28, ry: 0, w: 1.8, h: 1.15 },
      { src: './assets/lab/lab_safety_signs.png', x: 4.38, y: 2.25, z: 2.2, ry: Math.PI / 2, w: 1.9, h: 1.1, transparent: true },
      { src: './assets/lab/lab_fire_safety_station.jpg', x: 16.75, y: 1.9, z: 0.5, ry: -Math.PI / 2, w: 1.4, h: 1.7 },
      { src: './assets/lab/lab_electrical_panel.jpg', x: 16.75, y: 1.9, z: -2.0, ry: -Math.PI / 2, w: 1.2, h: 1.6 }
    ];
    wallDetails.forEach((wd) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(wd.w, wd.h),
        new THREE.MeshBasicMaterial({ map: this._loadTex(wd.src), transparent: Boolean(wd.transparent) })
      );
      m.position.set(wd.x, wd.y, wd.z);
      m.rotation.y = wd.ry;
      this.scene.add(m);
    });

    MYTH_BUSTERS.slice(0, 2).forEach((myth, idx) => {
      const z = idx === 0 ? -5.6 : 2.3;
      const b = new THREE.Mesh(
        new THREE.PlaneGeometry(1.75, 1.05),
        new THREE.MeshBasicMaterial({ map: makeMythBoardTexture(myth) })
      );
      b.position.set(4.02, 2.0, z);
      b.rotation.y = -Math.PI / 2;
      this.scene.add(b);
      this._registerInteractable({
        type: 'myth',
        id: myth.id,
        label: 'View ME FAQ',
        icon: '',
        pos: { x: 3.5, z },
        radius: 2.4,
        hitW: 0.6,
        hitH: 1.6,
        hitD: 1.8
      });
    });

    POSTERS.slice(0, 3).forEach((poster, i) => {
      const x = 3.5 + i * 3.5;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(2.25, 1.65, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xe5ad28, metalness: 0.6, roughness: 0.3 })
      );
      frame.position.set(x, 2.1, 7.3);
      this.scene.add(frame);

      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(2.08, 1.48),
        new THREE.MeshBasicMaterial({ map: this._loadTex(poster.src) })
      );
      art.position.set(x, 2.1, 7.24);
      art.rotation.y = Math.PI;
      this.scene.add(art);
      this._registerInteractable({
        type: 'poster',
        id: poster.id,
        label: `View ${poster.title}`,
        icon: '',
        pos: { x, z: 6.7 },
        radius: 2.4,
        hitW: 2.2,
        hitH: 1.7,
        hitD: 0.6
      });
    });
  }

  _populateRealHumans() {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.78, roughness: 0.25 });
    const shadeLensMat = new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.9, roughness: 0.08 });
    const glassLensMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.38, roughness: 0.05 });
    const lanyardStrapMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
    const lanyardBadgeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const lanyardGoldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.3 });
    const clipBoardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.35, roughness: 0.4 });
    const blueprintMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.5 });

    NPCS.forEach((npc, npcIdx) => {
      const g = new THREE.Group();
      g.position.set(npc.pos.x, 0, npc.pos.z);

      // Soft grounded shadow circle under feet
      const shadowDisc = new THREE.Mesh(
        new THREE.CircleGeometry(0.36, 24),
        new THREE.MeshBasicMaterial({ color: 0x090d16, transparent: true, opacity: 0.45 })
      );
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.012;
      g.add(shadowDisc);

      const h = npc.height || 1.72;
      const bodyGroup = new THREE.Group();
      bodyGroup.rotation.y = npc.ry || 0;
      g.add(bodyGroup);

      const human = this.getCachedModel(npc.model);
      let mixer = null;
      if (human) {
        human.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = true;
            ch.receiveShadow = true;
            const mats = Array.isArray(ch.material) ? ch.material : [ch.material];
            mats.forEach((m) => {
              if (!m) return;
              if ((m.name && m.name.startsWith('HairClean')) || m.alphaMap || m.transparent) {
                m.alphaTest = 0.42;
                m.transparent = false;
                m.depthWrite = true;
                m.side = THREE.DoubleSide;
                m.needsUpdate = true;
              }
            });
          }
        });
        bodyGroup.add(human);

        const clips = this.getCachedAnimations(npc.model);
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(human);
          clips.forEach((clip) => {
            const action = mixer.clipAction(clip);
            action.play();
            action.time = ((npcIdx * 0.37) % Math.max(0.4, clip.duration || 1.3));
            action.timeScale = 0.85 + (npcIdx % 5) * 0.05;
          });
        }
      }

      const acc = npc.accessories || [];

      // 3D Safety Hard Hat
      if (npc.hardhat) {
        const hatGroup = new THREE.Group();
        hatGroup.position.set(0, h - 0.085, 0.005);
        const hatMat = new THREE.MeshStandardMaterial({ color: npc.hardhat, roughness: 0.28, metalness: 0.1 });
        const dome = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.018, 16), hatMat);
        hatGroup.add(dome, brim);
        bodyGroup.add(hatGroup);
      }

      // 3D Eyeglasses or Dark Sunglasses
      if (acc.includes('glasses') || acc.includes('shades')) {
        const isShades = acc.includes('shades');
        const gGroup = new THREE.Group();
        gGroup.position.set(0, h * 0.922, 0.146);
        const lMat = isShades ? shadeLensMat : glassLensMat;
        const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.008), isShades ? shadeLensMat : frameMat);
        rimL.position.x = -0.028;
        const rimR = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.008), isShades ? shadeLensMat : frameMat);
        rimR.position.x = 0.028;
        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.006, 0.006), frameMat);
        const lensL = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.018), lMat);
        lensL.position.set(-0.028, 0, 0.005);
        const lensR = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.018), lMat);
        lensR.position.set(0.028, 0, 0.005);
        gGroup.add(rimL, rimR, bridge, lensL, lensR);
        bodyGroup.add(gGroup);
      }

      // UPHSD Gold & Navy ID Lanyard worn cleanly across chest
      if (acc.includes('lanyard')) {
        const lanG = new THREE.Group();
        lanG.position.set(0, h * 0.755, 0.13);
        const badge = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.092, 0.008), lanyardBadgeMat);
        const hdr = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.022, 0.01), lanyardGoldMat);
        hdr.position.y = 0.035;
        const strapL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.006), lanyardStrapMat);
        strapL.position.set(-0.028, 0.11, -0.015);
        strapL.rotation.z = 0.25;
        const strapR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.006), lanyardStrapMat);
        strapR.position.set(0.028, 0.11, -0.015);
        strapR.rotation.z = -0.25;
        lanG.add(badge, hdr, strapL, strapR);
        bodyGroup.add(lanG);
      }

      // 3D Engineering Blueprint Clipboard on wearer's left forearm
      if (acc.includes('clipboard')) {
        const cbG = new THREE.Group();
        cbG.position.set(0.19, h * 0.65, 0.28);
        cbG.rotation.set(-0.65, -0.18, -0.1);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.014), clipBoardMat);
        const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), blueprintMat);
        sheet.position.z = 0.009;
        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.025, 0.02), lanyardGoldMat);
        clip.position.set(0, 0.13, 0.008);
        cbG.add(board, sheet, clip);
        bodyGroup.add(cbG);
      }

      // Floating nameplate with real circular face medallion from orientation photo
      const tag = new THREE.Mesh(
        new THREE.PlaneGeometry(1.06, 0.23),
        new THREE.MeshBasicMaterial({
          map: makeNameTagTexture(npc.name, npc.role, npc.accent, npc.image),
          transparent: true,
          side: THREE.DoubleSide
        })
      );
      tag.position.y = h + 0.24;
      g.add(tag);

      this.scene.add(g);

      this.animUpdaters.push((t, dt) => {
        tag.lookAt(this.camera.position.x, tag.getWorldPosition(new THREE.Vector3()).y, this.camera.position.z);
        if (mixer) {
          mixer.update(Math.min(dt || 0.016, 0.05));
        }
      });

      this._registerInteractable({
        type: 'npc',
        id: npc.id,
        label: `Talk to ${npc.name}`,
        icon: '',
        pos: npc.pos,
        radius: 2.1,
        hitW: 0.9,
        hitH: 1.9,
        hitD: 0.9
      });
    });
  }

  _registerInteractable(cfg) {
    const hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(cfg.hitW || 2.0, cfg.hitH || 2.2, cfg.hitD || 2.0),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitMesh.position.set(cfg.pos.x, (cfg.hitH || 2.2) / 2, cfg.pos.z);
    hitMesh.userData.interactable = cfg;
    this.scene.add(hitMesh);
    this.interactables.push(cfg);
  }

  setCenterpieceConfig({ mode, rpm, robotDemoMode, robotAutoDemo, robotJoints, thrusterPower, windSpeed }) {
    if (mode) this.centerpieceMode = mode;
    if (rpm !== undefined) this.centerpieceRpm = rpm;
    if (robotDemoMode !== undefined) this.robotDemoMode = robotDemoMode;
    if (robotAutoDemo !== undefined) this.robotAutoDemo = robotAutoDemo;
    if (robotJoints) Object.assign(this.robotJoints, robotJoints);
    if (thrusterPower !== undefined) this.thrusterPower = thrusterPower;
    if (windSpeed !== undefined) this.windSpeed = windSpeed;
  }

  markStationCompleted(stationId) {
    const marker = this.stationMarkers.get(stationId);
    if (!marker) return;
    marker.completed = true;
    marker.beacon.material.color.set('#22c55e');
    marker.beacon.material.emissive.set('#22c55e');
  }

  resetStationMarkers() {
    this.stationMarkers.forEach((m) => {
      m.completed = false;
      m.beacon.material.color.set(m.baseColor);
      m.beacon.material.emissive.set(m.baseColor);
    });
    this.setActiveMissionStep(LINEAR_STEPS[0].id);
  }

  clampPosition(x, z) {
    let cx = Math.max(-16.4, Math.min(16.4, x));
    let cz = Math.max(-6.9, Math.min(6.9, z));

    const allBoxes = [...this.wallColliders, ...this.propColliders];
    for (const box of allBoxes) {
      if (cx > box.minX && cx < box.maxX && cz > box.minZ && cz < box.maxZ) {
        const dL = Math.abs(cx - box.minX);
        const dR = Math.abs(box.maxX - cx);
        const dT = Math.abs(cz - box.minZ);
        const dB = Math.abs(box.maxZ - cz);
        const m = Math.min(dL, dR, dT, dB);
        if (m === dL) cx = box.minX;
        else if (m === dR) cx = box.maxX;
        else if (m === dT) cz = box.minZ;
        else cz = box.maxZ;
      }
    }
    return { x: cx, z: cz };
  }

  findNearestInteractable(playerPos) {
    let best = null;
    let bestScore = Infinity;
    for (const item of this.interactables) {
      const d = Math.hypot(playerPos.x - item.pos.x, playerPos.z - item.pos.z);
      if (d <= item.radius) {
        let score = item.type === 'station' ? d - 0.9 : d;
        if (item.id === this.activeStepId) score -= 0.7;
        if (score < bestScore) {
          bestScore = score;
          best = item;
        }
      }
    }
    return best;
  }

  pickAtScreenPoint(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.scene.children, false);
    for (const h of hits) {
      if (h.object?.userData?.interactable && h.distance <= 16) {
        return h.object.userData.interactable;
      }
    }
    return null;
  }

  resize() {
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.aspect = aspect;
    this.camera.fov = LabWorld.computeFov(aspect);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render(t, dt, controls, orbitMode = false) {
    for (const fn of this.animUpdaters) {
      fn(t, dt);
    }

    if (orbitMode) {
      const angle = t * 0.18;
      this.camera.position.set(-1.5 + Math.sin(angle) * 5.2, 2.35, -1.2 + Math.cos(angle) * 4.4);
      this.camera.lookAt(-1.2, 1.15, -3.5);
    } else if (controls) {
      this._updateFloorArrows(t, controls.pos);
      this.camera.position.set(controls.pos.x, controls.pos.y, controls.pos.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.set(controls.pitch, controls.yaw, 0);
    }

    this.renderer.render(this.scene, this.camera);
  }
}
