import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { STATIONS, LINEAR_STEPS, POWER_PLANTS, RAC_TRAINER, PRIZE_GOAL, MYTH_BUSTERS, POSTERS, NPCS, OFFICERS, CAREER_TRACKS } from './data.js';
import { LabWorld } from './world.js';
import { sound } from './audio.js';

function spotlightHtml(stationId) {
  const st = STATIONS.find((s) => s.id === stationId);
  if (!st) return '';
  return `
    <div class="spotlight-box">
      <h3>${st.spotlightTitle}</h3>
      <p>${st.spotlightText}</p>
    </div>
  `;
}

function createModalRenderer(canvas, width, height, bgHex = 0x0f172a) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(bgHex);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  let disposed = false;
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  scene.environmentIntensity = 0.65;
  pmrem.dispose();

  new HDRLoader().load(
    './assets/github/royal_esplanade_1k.hdr',
    (hdrTex) => {
      if (disposed) {
        hdrTex.dispose();
        return;
      }
      const p2 = new THREE.PMREMGenerator(renderer);
      p2.compileEquirectangularShader();
      const rt2 = p2.fromEquirectangular(hdrTex);
      if (envTex) envTex.dispose();
      envTex = rt2.texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.72;
      hdrTex.dispose();
      p2.dispose();
    },
    undefined,
    () => {}
  );

  scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 0.85));
  const dir = new THREE.DirectionalLight(0xfff1d6, 1.45);
  dir.position.set(3, 6, 4);
  scene.add(dir);

  return {
    scene,
    renderer,
    dispose: () => {
      disposed = true;
      if (envTex) envTex.dispose();
      renderer.dispose();
    }
  };
}

function createExtrudedGear3D(radius, teeth, thickness, color) {
  const shape = new THREE.Shape();
  const outerR = radius + 0.085;
  const innerR = radius - 0.04;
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
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2
  });
  geo.center();
  return new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color, metalness: 0.78, roughness: 0.25 })
  );
}

export class ModalManager {
  constructor({ backdrop, titleEl, badgeEl, bodyEl, closeBtn, world, onStationComplete, onPauseWorld, onGetStats, onAdvanceLinear, onResetBooth, onUnlockFreeExplore }) {
    this.backdrop = backdrop;
    this.titleEl = titleEl;
    this.badgeEl = badgeEl;
    this.bodyEl = bodyEl;
    this.world = world;
    this.onStationComplete = onStationComplete;
    this.onPauseWorld = onPauseWorld;
    this.onGetStats = onGetStats;
    this.onAdvanceLinear = onAdvanceLinear;
    this.onResetBooth = onResetBooth;
    this.onUnlockFreeExplore = onUnlockFreeExplore;
    this.activeCleanup = null;
    this.flippedMyths = new Set();

    closeBtn.addEventListener('click', () => this.close());
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
  }

  isOpen() {
    return !this.backdrop.classList.contains('hidden');
  }

  openShell({ badge, title, html, pauseWorld = false, dockedBottom = false }) {
    this.cleanupActive();
    this.badgeEl.textContent = badge;
    this.titleEl.textContent = title;
    this.bodyEl.innerHTML = html;
    this.backdrop.classList.toggle('docked-bottom', Boolean(dockedBottom));
    this.backdrop.classList.remove('hidden');
    this.onPauseWorld(pauseWorld);
    sound.playClick();
  }

  cleanupActive() {
    if (this.activeCleanup) {
      try {
        this.activeCleanup();
      } catch {}
      this.activeCleanup = null;
    }
    sound.stopLatheBuzz();
  }

  close() {
    this.cleanupActive();
    this.backdrop.classList.add('hidden');
    this.backdrop.classList.remove('docked-bottom');
    this.bodyEl.innerHTML = '';
    this.onPauseWorld(false);
    sound.playClick();
  }

  _injectNextLinearButton(containerEl, completedId) {
    if (!containerEl) return;
    const idx = LINEAR_STEPS.findIndex((s) => s.id === completedId);
    const nextStep = idx >= 0 && idx + 1 < LINEAR_STEPS.length ? LINEAR_STEPS[idx + 1] : null;
    const isFinal = completedId === LINEAR_STEPS[LINEAR_STEPS.length - 1].id || this.onGetStats().completedLinearCount >= PRIZE_GOAL;

    const btnText = isFinal
      ? 'Claim Booth Treat ->'
      : nextStep
      ? `Next: ${nextStep.title} ->`
      : 'Continue ->';

    containerEl.innerHTML = `
      ${spotlightHtml(completedId)}
      <button id="linear-next-btn" class="btn-action green" style="width:100%; margin-top:8px; font-size:0.95rem; padding:12px;">
        ${btnText}
      </button>
    `;
    containerEl.querySelector('#linear-next-btn').addEventListener('click', () => {
      this.close();
      this.onAdvanceLinear(completedId);
    });
  }

  // STEP 1: 3D CAD INSPECTION STUDIO (Engine Exploded View, UR5e 6-Axis Robot, Ion Thruster)
  openCenterpiece() {
    const st = LINEAR_STEPS[0];
    let done = false;
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      dockedBottom: false,
      html: `
        <div class="info-strip" id="cp-mission">${st.hook}</div>
        <div class="chip-grid">
          <button id="cp-tab-engine" class="chip-btn active">CAD Engine</button>
          <button id="cp-tab-robot" class="chip-btn">UR5e 6-Axis Robot</button>
          <button id="cp-tab-thruster" class="chip-btn">Ion Thruster</button>
        </div>
        <div class="mini-canvas-wrap" id="cp-3d-wrap" style="height:245px;">
          <canvas id="cp-3d-canvas"></canvas>
        </div>
        <div style="font-size:0.72rem; color:#9fb0c7; text-align:center; font-weight:600;">
          Drag to orbit 360 deg · Pinch to zoom
        </div>
        <div id="cp-controls-deck"></div>
        <div id="cp-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#cp-3d-wrap');
    const canvas = this.bodyEl.querySelector('#cp-3d-canvas');
    const deck = this.bodyEl.querySelector('#cp-controls-deck');
    const tabEng = this.bodyEl.querySelector('#cp-tab-engine');
    const tabRob = this.bodyEl.querySelector('#cp-tab-robot');
    const tabThr = this.bodyEl.querySelector('#cp-tab-thruster');

    const width = Math.max(300, wrap.clientWidth);
    const height = 245;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0b1220);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 40);
    camera.position.set(1.45, 1.05, 1.85);

    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.dampingFactor = 0.08;
    orbit.enablePan = false;
    orbit.minDistance = 1.05;
    orbit.maxDistance = 4.2;
    orbit.target.set(0, 0.45, 0);

    const rimLight = new THREE.PointLight(0x38bdf8, 2.2, 6);
    rimLight.position.set(-1.6, 1.8, -1.2);
    scene.add(rimLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const markComplete = (track = 'automotive') => {
      if (done) return;
      done = true;
      this.onStationComplete('centerpiece', { favoriteTrack: track });
      this.bodyEl.querySelector('#cp-mission').innerHTML = '<strong>Step 1 Complete.</strong> Inspect the remaining models or advance to Step 2.';
      this._injectNextLinearButton(this.bodyEl.querySelector('#cp-spotlight'), 'centerpiece');
      const completeBtn = this.bodyEl.querySelector('#cp-complete-btn');
      if (completeBtn) completeBtn.classList.add('hidden');
      sound.playSuccess();
    };

    let tabTick = null;
    let tabCleanup = null;
    let explodePct = 0;

    const clearStage = () => {
      if (tabCleanup) {
        tabCleanup();
        tabCleanup = null;
      }
      tabTick = null;
      while (stageGroup.children.length) {
        stageGroup.remove(stageGroup.children[0]);
      }
    };

    const setActiveTabBtn = (btn) => {
      [tabEng, tabRob, tabThr].forEach((b) => b.classList.toggle('active', b === btn));
    };

    const mountEngine = () => {
      clearStage();
      setActiveTabBtn(tabEng);
      camera.position.set(1.45, 1.02, 1.85);
      orbit.target.set(0, 0.45, 0);
      orbit.update();

      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.75, 0.82, 0.08, 36),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.25 })
      );
      plinth.position.y = -0.04;
      stageGroup.add(plinth);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.76, 0.014, 10, 40),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.8 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.002;
      stageGroup.add(ring);

      const engRaw = this.world.getCachedModel('2CylinderEngine.glb');
      let pivot = new THREE.Group();
      let engAnim = null;
      let glassEnabled = true;
      const explodeEntries = [];
      if (engRaw) {
        LabWorld.polishCadMaterials(engRaw, 0.62, 0.3);
        pivot = LabWorld.normalizeModelToBox(engRaw, 1.32, true);
        stageGroup.add(pivot);
        engAnim = LabWorld.setupGlassEngine(engRaw);

        const isEngineMovingPart = (obj) => {
          let cur = obj;
          while (cur) {
            if (cur.userData?.engineMoving) return true;
            cur = cur.parent;
          }
          return false;
        };

        pivot.updateMatrixWorld(true);
        const rootCenterW = new THREE.Box3().setFromObject(pivot).getCenter(new THREE.Vector3());
        let meshIdx = 0;
        engRaw.traverse((obj) => {
          if (obj.isMesh && obj.parent && !isEngineMovingPart(obj)) {
            const boxW = new THREE.Box3().setFromObject(obj);
            const cW = boxW.getCenter(new THREE.Vector3());
            const dirW = cW.clone().sub(rootCenterW);
            if (dirW.lengthSq() < 0.0005) {
              const ang = meshIdx * 1.1;
              dirW.set(Math.cos(ang), 0.35, Math.sin(ang));
            } else {
              dirW.y += 0.08;
            }
            dirW.normalize().multiplyScalar(0.38);
            const origWorld = obj.parent.localToWorld(obj.position.clone());
            const targetLocal = obj.parent.worldToLocal(origWorld.add(dirW));
            const deltaLocal = targetLocal.sub(obj.position);
            explodeEntries.push({
              mesh: obj,
              origPos: obj.position.clone(),
              deltaLocal
            });
            meshIdx++;
          }
        });
      }

      deck.innerHTML = `
        <div class="chip-grid" style="margin-bottom:6px;">
          <button id="cp-glass-btn" class="chip-btn active">Glass Case: ON</button>
          <button id="cp-solid-btn" class="chip-btn">Solid Block</button>
        </div>
        <div class="slider-group">
          <label><span>Engine Speed (Piston &amp; Crank)</span><span id="cp-rpm-val">${this.world.centerpieceRpm} RPM · ${Math.round(this.world.centerpieceRpm * 0.032)} HP</span></label>
          <input id="cp-rpm-slider" type="range" min="500" max="6000" step="100" value="${this.world.centerpieceRpm}" />
        </div>
        <div class="slider-group">
          <label><span>CAD Exploded Casing</span><span id="cp-exp-val">${explodePct}%</span></label>
          <input id="cp-exp-slider" type="range" min="0" max="100" step="2" value="${explodePct}" />
        </div>
        <button id="cp-complete-btn" class="btn-action green ${done ? 'hidden' : ''}" style="width:100%; margin-top:8px;">Complete Step 1</button>
      `;

      const glassBtn = deck.querySelector('#cp-glass-btn');
      const solidBtn = deck.querySelector('#cp-solid-btn');
      const rpmSlider = deck.querySelector('#cp-rpm-slider');
      const rpmVal = deck.querySelector('#cp-rpm-val');
      const expSlider = deck.querySelector('#cp-exp-slider');
      const expVal = deck.querySelector('#cp-exp-val');

      glassBtn.addEventListener('click', () => {
        glassEnabled = true;
        glassBtn.classList.add('active');
        solidBtn.classList.remove('active');
        engAnim?.setGlassMode(true);
      });
      solidBtn.addEventListener('click', () => {
        glassEnabled = false;
        solidBtn.classList.add('active');
        glassBtn.classList.remove('active');
        engAnim?.setGlassMode(false);
      });

      const applyExplode = (pct) => {
        const u = pct / 100;
        explodeEntries.forEach((e) => {
          e.mesh.position.copy(e.origPos).addScaledVector(e.deltaLocal, u);
        });
      };
      applyExplode(explodePct);

      rpmSlider.addEventListener('input', () => {
        const v = Number(rpmSlider.value);
        rpmVal.textContent = `${v} RPM • ${Math.round(v * 0.032)} HP`;
        this.world.setCenterpieceConfig({ rpm: v });
        if (v >= 3500) markComplete('automotive');
      });

      expSlider.addEventListener('input', () => {
        explodePct = Number(expSlider.value);
        expVal.textContent = `${explodePct}%`;
        applyExplode(explodePct);
        if (explodePct >= 35) markComplete('automotive');
      });

      deck.querySelector('#cp-complete-btn').addEventListener('click', () => markComplete('automotive'));

      tabTick = (t, dt) => {
        const ratio = (this.world.centerpieceRpm - 500) / 5500;
        stageGroup.rotation.y += (0.08 + ratio * 0.14) * dt;
        pivot.position.y = Math.sin(t * (20 + ratio * 38)) * (0.0015 + ratio * 0.005);
        engAnim?.update(dt, this.world.centerpieceRpm);
      };
    };

    const mountRobot = () => {
      clearStage();
      setActiveTabBtn(tabRob);
      camera.position.set(1.55, 1.15, 1.95);
      orbit.target.set(0, 0.52, 0);
      orbit.update();

      const grid = new THREE.GridHelper(2.6, 12, 0x38bdf8, 0x1e293b);
      stageGroup.add(grid);

      const ur5e = this.world.getCachedModel('ur5e_robot_arm.glb');
      let applyUr5e = null;
      if (ur5e) {
        ur5e.scale.setScalar(1.22);
        ur5e.position.y = 0.044;
        stageGroup.add(ur5e);
        applyUr5e = LabWorld.bindUr5eJoints(ur5e);
        applyUr5e(this.world.robotJoints);
      }

      const deg = (rad) => Math.round((rad * 180) / Math.PI);
      const rad = (d) => (d * Math.PI) / 180;
      const j = this.world.robotJoints;

      deck.innerHTML = `
        <div class="controls-row" style="margin-bottom:6px;">
          <button id="rob-auto-btn" class="chip-btn ${this.world.robotAutoDemo ? 'active' : ''}">Auto Kinematics</button>
          <button id="rob-home-btn" class="chip-btn">Ready Pose</button>
        </div>
        <div class="slider-group">
          <label><span>1. Base Pan</span><span id="j-pan-lbl">${deg(j.pan)}°</span></label>
          <input id="j-pan" type="range" min="-180" max="180" value="${deg(j.pan)}" />
          <label><span>2. Shoulder Lift</span><span id="j-lift-lbl">${deg(j.lift)}°</span></label>
          <input id="j-lift" type="range" min="-150" max="0" value="${deg(j.lift)}" />
          <label><span>3. Elbow Bend</span><span id="j-elbow-lbl">${deg(j.elbow)}°</span></label>
          <input id="j-elbow" type="range" min="0" max="150" value="${deg(j.elbow)}" />
          <label><span>4. Wrist Pitch</span><span id="j-w1-lbl">${deg(j.wrist1)}°</span></label>
          <input id="j-w1" type="range" min="-150" max="30" value="${deg(j.wrist1)}" />
        </div>
        <button id="cp-complete-btn" class="btn-action green ${done ? 'hidden' : ''}" style="width:100%; margin-top:8px;">Complete Step 1</button>
      `;

      const autoBtn = deck.querySelector('#rob-auto-btn');
      const panIn = deck.querySelector('#j-pan');
      const liftIn = deck.querySelector('#j-lift');
      const elbowIn = deck.querySelector('#j-elbow');
      const w1In = deck.querySelector('#j-w1');

      const syncManualJoints = () => {
        this.world.setCenterpieceConfig({
          robotAutoDemo: false,
          robotJoints: {
            pan: rad(Number(panIn.value)),
            lift: rad(Number(liftIn.value)),
            elbow: rad(Number(elbowIn.value)),
            wrist1: rad(Number(w1In.value))
          }
        });
        autoBtn.classList.remove('active');
        deck.querySelector('#j-pan-lbl').textContent = `${panIn.value}°`;
        deck.querySelector('#j-lift-lbl').textContent = `${liftIn.value}°`;
        deck.querySelector('#j-elbow-lbl').textContent = `${elbowIn.value}°`;
        deck.querySelector('#j-w1-lbl').textContent = `${w1In.value}°`;
        if (applyUr5e) applyUr5e(this.world.robotJoints);
        markComplete('robotics');
      };

      [panIn, liftIn, elbowIn, w1In].forEach((inp) => inp.addEventListener('input', syncManualJoints));

      autoBtn.addEventListener('click', () => {
        const nextAuto = !this.world.robotAutoDemo;
        this.world.setCenterpieceConfig({ robotAutoDemo: nextAuto, robotDemoMode: nextAuto ? 'turbo' : 'wave' });
        autoBtn.classList.toggle('active', nextAuto);
        sound.playGearSnap();
        markComplete('robotics');
      });

      deck.querySelector('#rob-home-btn').addEventListener('click', () => {
        panIn.value = 0;
        liftIn.value = -64;
        elbowIn.value = 76;
        w1In.value = -60;
        syncManualJoints();
        sound.playClick();
      });

      deck.querySelector('#cp-complete-btn').addEventListener('click', () => markComplete('robotics'));

      tabTick = (t) => {
        if (applyUr5e && this.world.robotAutoDemo) {
          applyUr5e({
            pan: Math.sin(t * 1.1) * 0.9,
            lift: -1.12 + Math.sin(t * 1.45) * 0.25,
            elbow: 1.32 + Math.cos(t * 1.7) * 0.32,
            wrist1: -1.05 + Math.sin(t * 1.9) * 0.28,
            wrist2: -1.57 + Math.cos(t * 1.3) * 0.25,
            wrist3: t * 1.8
          });
        }
      };
    };

    const mountThruster = () => {
      clearStage();
      setActiveTabBtn(tabThr);
      camera.position.set(1.5, 0.85, 1.85);
      orbit.target.set(0, 0.42, 0);
      orbit.update();

      const cradle = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.08, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.78, roughness: 0.28 })
      );
      cradle.position.y = -0.04;
      stageGroup.add(cradle);

      const drive = this.world.getCachedModel('PrimaryIonDrive.glb');
      let mixer = null;
      if (drive) {
        const driveNorm = LabWorld.normalizeModelToBox(drive, 1.32, true);
        stageGroup.add(driveNorm);
        const clips = this.world.getCachedAnimations('PrimaryIonDrive.glb');
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(drive);
          clips.forEach((c) => mixer.clipAction(c).play());
        }
      }

      const halo = LabWorld.makeGlowSprite('#38bdf8', 1.5, 0.82);
      halo.position.set(0, 0.56, 0.2);
      stageGroup.add(halo);

      const jetLight = new THREE.PointLight(0x38bdf8, 2.5, 5.5);
      jetLight.position.set(0, 0.56, 0.45);
      stageGroup.add(jetLight);

      const plasma = [];
      for (let i = 0; i < 16; i++) {
        const p = LabWorld.makeGlowSprite('#7dd3fc', 0.16, 0.9);
        stageGroup.add(p);
        plasma.push({
          sp: p,
          phase: i / 16,
          rx: (Math.random() - 0.5) * 0.26,
          ry: (Math.random() - 0.5) * 0.26
        });
      }

      const initPct = Math.round(this.world.thrusterPower * 100);
      deck.innerHTML = `
        <div class="slider-group">
          <label><span>Ion Thruster Power</span><span id="cp-thr-val">${initPct}% · ${Math.round(initPct * 0.85)} kN</span></label>
          <input id="cp-thr-slider" type="range" min="10" max="100" step="5" value="${initPct}" />
        </div>
        <button id="cp-complete-btn" class="btn-action green ${done ? 'hidden' : ''}" style="width:100%; margin-top:8px;">Complete Step 1</button>
      `;

      const thrSlider = deck.querySelector('#cp-thr-slider');
      const thrVal = deck.querySelector('#cp-thr-val');
      thrSlider.addEventListener('input', () => {
        const pct = Number(thrSlider.value);
        thrVal.textContent = `${pct}% • ${Math.round(pct * 0.85)} kN`;
        this.world.setCenterpieceConfig({ thrusterPower: pct / 100 });
        if (pct >= 65) markComplete('aerospace');
      });

      deck.querySelector('#cp-complete-btn').addEventListener('click', () => markComplete('aerospace'));

      tabTick = (t, dt) => {
        const pwr = this.world.thrusterPower;
        if (mixer) mixer.update(dt * (0.45 + pwr * 1.8));
        const pulse = 0.72 + 0.28 * Math.sin(t * 7.5);
        const gs = 1.0 + pwr * 0.85 * pulse;
        halo.scale.set(gs, gs, 1);
        halo.material.opacity = 0.4 + pwr * 0.52 * pulse;
        jetLight.intensity = 1.2 + pwr * 2.8 * pulse;
        plasma.forEach((pt) => {
          pt.phase = (pt.phase + dt * (0.65 + pwr * 1.45)) % 1;
          pt.sp.position.set(pt.rx * (1 + pt.phase), 0.56 + pt.ry * (1 + pt.phase), 0.15 + pt.phase * 1.15);
          pt.sp.material.opacity = (1 - pt.phase) * (0.35 + pwr * 0.65);
        });
      };
    };

    tabEng.addEventListener('click', () => { mountEngine(); sound.playClick(); });
    tabRob.addEventListener('click', () => { mountRobot(); sound.playClick(); });
    tabThr.addEventListener('click', () => { mountThruster(); sound.playClick(); });

    mountEngine();

    let last = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now * 0.001;
      if (tabTick) tabTick(t, dt);
      orbit.update();
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      clearStage();
      orbit.dispose();
      dispose();
    };
  }

  // STEP 2: 3D INDUSTRIAL BOILER & COOLING
  openThermo() {
    const st = LINEAR_STEPS[1];
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="chip-grid">
          <button id="th-tab-boiler" class="chip-btn active">Industrial Boiler</button>
          <button id="th-tab-refrig" class="chip-btn">Cooling Loop</button>
        </div>
        <div id="th-stage-view"></div>
        <div id="th-spotlight"></div>
      `
    });

    const stageView = this.bodyEl.querySelector('#th-stage-view');
    const tabBoiler = this.bodyEl.querySelector('#th-tab-boiler');
    const tabRefrig = this.bodyEl.querySelector('#th-tab-refrig');
    let subCleanup = null;

    const mountBoiler3D = () => {
      if (subCleanup) subCleanup();
      stageView.innerHTML = `
        <div class="info-strip">${st.hook}</div>
        <div class="mini-canvas-wrap" id="b3d-wrap" style="height:220px;">
          <canvas id="boiler-3d-canvas"></canvas>
        </div>
        <div id="b3d-readout" class="info-strip" style="font-family:monospace; font-weight:800; color:#fde68a;">PRESSURE: 4.50 bar</div>
        <div class="slider-group">
          <label><span>Furnace Heat</span><span id="b-heat-lbl">55%</span></label>
          <input id="b-heat" type="range" min="10" max="100" value="55" />
        </div>
        <div class="slider-group">
          <label><span>Steam Valve</span><span id="b-valve-lbl">40%</span></label>
          <input id="b-valve" type="range" min="10" max="100" value="40" />
        </div>
      `;

      const wrap = stageView.querySelector('#b3d-wrap');
      const canvas = stageView.querySelector('#boiler-3d-canvas');
      const readout = stageView.querySelector('#b3d-readout');
      const heatInput = stageView.querySelector('#b-heat');
      const valveInput = stageView.querySelector('#b-valve');
      const heatLbl = stageView.querySelector('#b-heat-lbl');
      const valveLbl = stageView.querySelector('#b-valve-lbl');

      const width = Math.max(300, wrap.clientWidth);
      const height = 220;
      const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0f172a);
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
      camera.position.set(0.35, 1.55, 4.4);
      camera.lookAt(0.15, 1.0, 0);

      const boilerMesh = this.world.getCachedModel('boiler_industrial.glb');
      if (boilerMesh) {
        boilerMesh.position.set(-0.95, 0, 0);
        boilerMesh.scale.setScalar(0.66);
        scene.add(boilerMesh);
      }

      const pipe = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 1.65, 14),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 })
      );
      pipe.rotation.z = Math.PI / 2;
      pipe.position.set(0.15, 1.25, 0);
      scene.add(pipe);

      const turbineGroup = new THREE.Group();
      turbineGroup.position.set(1.15, 1.25, 0);
      for (let i = 0; i < 6; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.11, 0.62, 0.035),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.8, roughness: 0.22 })
        );
        blade.rotation.z = (i * Math.PI) / 3;
        turbineGroup.add(blade);
      }
      scene.add(turbineGroup);

      const puffs = [];
      const puffGeo = new THREE.SphereGeometry(0.08, 10, 10);
      const puffMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.6 });
      for (let i = 0; i < 8; i++) {
        const p = new THREE.Mesh(puffGeo, puffMat);
        p.position.set(-0.8 + (Math.random() - 0.5) * 0.18, 2.0 + Math.random() * 0.7, 0);
        scene.add(p);
        puffs.push(p);
      }

      const fireGlow = LabWorld.makeGlowSprite('#fb923c', 1.15, 0.7);
      fireGlow.position.set(-0.92, 0.62, 0.45);
      scene.add(fireGlow);
      const embers = [];
      for (let i = 0; i < 8; i++) {
        const em = LabWorld.makeGlowSprite('#fde047', 0.14, 0.85);
        em.position.set(-0.92 + (Math.random() - 0.5) * 0.35, 0.45 + Math.random() * 0.7, 0.46);
        scene.add(em);
        embers.push({ sp: em, phase: Math.random() * Math.PI * 2 });
      }

      let pressure = 4.5;
      let holdTime = 0;
      let completed = false;
      let lastT = performance.now();
      let rafId = 0;

      const tick = (now) => {
        const dt = Math.min(0.05, (now - lastT) / 1000);
        lastT = now;

        const heat = Number(heatInput.value);
        const valve = Number(valveInput.value);
        heatLbl.textContent = `${heat}%`;
        valveLbl.textContent = `${valve}%`;

        const targetP = 2.0 + heat * 0.095 - valve * 0.045;
        pressure += (targetP - pressure) * 2.4 * dt;
        const inZone = pressure >= 5.5 && pressure <= 8.0;

        turbineGroup.rotation.z -= (valve * 0.08 + pressure * 0.35) * dt;
        const fRatio = heat / 100;
        const fScale = 0.8 + fRatio * 0.75 * (0.85 + 0.15 * Math.sin(now * 0.01));
        fireGlow.scale.set(fScale, fScale, 1);
        fireGlow.material.opacity = 0.35 + fRatio * 0.55;
        embers.forEach((em) => {
          em.sp.position.y += (0.3 + fRatio * 0.6) * dt;
          em.sp.position.x = -0.92 + Math.sin(now * 0.004 + em.phase) * 0.16;
          if (em.sp.position.y > 1.25) em.sp.position.y = 0.4;
          em.sp.material.opacity = 0.3 + fRatio * 0.65;
        });

        puffs.forEach((p) => {
          p.position.y += (0.45 + pressure * 0.12) * dt;
          if (p.position.y > 2.75) {
            p.position.y = 2.05;
            p.position.x = -0.8 + (Math.random() - 0.5) * 0.18;
          }
        });

        if (inZone && !completed) {
          holdTime += dt;
          if (holdTime >= 1.8) {
            completed = true;
            this.onStationComplete('thermo', { favoriteTrack: 'energy' });
            this._injectNextLinearButton(this.bodyEl.querySelector('#th-spotlight'), 'thermo');
            sound.playSuccess();
          }
        } else if (!inZone && !completed) {
          holdTime = Math.max(0, holdTime - dt * 0.6);
        }

        const hint = pressure < 5.5 ? 'Increase Heat' : pressure > 8.0 ? 'Open Steam Valve' : `HOLD ${Math.min(100, Math.round((holdTime / 1.8) * 100))}%`;
        readout.textContent = completed
          ? `${pressure.toFixed(2)} bar · Turbine Stabilized`
          : `${pressure.toFixed(2)} bar · ${hint}`;
        readout.style.color = completed ? '#4ade80' : inZone ? '#86efac' : '#fde68a';

        renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      subCleanup = () => {
        cancelAnimationFrame(rafId);
        puffGeo.dispose();
        puffMat.dispose();
        dispose();
      };
    };

    const mountRefrig3D = () => {
      if (subCleanup) subCleanup();
      const stages = [
        { name: '1. COMPRESSOR', desc: 'Compresses low-pressure vapor into hot gas (82°C).', color: '#ef4444' },
        { name: '2. CONDENSER', desc: 'Copper coils reject heat outside, condensing vapor into liquid (40°C).', color: '#f59e0b' },
        { name: '3. EXPANSION VALVE', desc: 'Drops pressure suddenly so refrigerant flashes cold (-8°C).', color: '#38bdf8' },
        { name: '4. EVAPORATOR', desc: 'Absorbs indoor heat to deliver cooled air.', color: '#22c55e' }
      ];
      let idx = 0;

      stageView.innerHTML = `
        <div class="mini-canvas-wrap" id="r3d-wrap" style="height:220px;">
          <canvas id="refrig-3d-canvas"></canvas>
        </div>
        <div id="refrig-info" class="info-strip"></div>
        <button id="refrig-next-btn" class="btn-action cyan">Advance Cycle Stage</button>
      `;

      const wrap = stageView.querySelector('#r3d-wrap');
      const canvas = stageView.querySelector('#refrig-3d-canvas');
      const infoEl = stageView.querySelector('#refrig-info');
      const nextBtn = stageView.querySelector('#refrig-next-btn');

      const width = Math.max(300, wrap.clientWidth);
      const height = 220;
      const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0f172a);
      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
      camera.position.set(0, 1.4, 3.2);
      camera.lookAt(0, 0.9, 0);

      const rig = this.world.getCachedModel('refrig_trainer.glb');
      if (rig) scene.add(rig);

      const flowBeads = [];
      const beadGeo = new THREE.SphereGeometry(0.055, 12, 12);
      for (let i = 0; i < 8; i++) {
        const b = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
        scene.add(b);
        flowBeads.push({ mesh: b, t: i / 8 });
      }

      const updateInfo = () => {
        const s = stages[idx];
        infoEl.innerHTML = `<strong style="color:${s.color}">${s.name}</strong><br>${s.desc}`;
      };
      updateInfo();

      nextBtn.addEventListener('click', () => {
        idx = (idx + 1) % stages.length;
        updateInfo();
        sound.playGearSnap();
        if (idx === 3) {
          this.onStationComplete('thermo', { favoriteTrack: 'energy' });
          this._injectNextLinearButton(this.bodyEl.querySelector('#th-spotlight'), 'thermo');
          sound.playSuccess();
        }
      });

      let last = performance.now();
      let rafId = 0;
      const tick = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        flowBeads.forEach((fb) => {
          fb.t = (fb.t + dt * 0.3) % 1;
          const p = fb.t * 4;
          let x = -0.5, y = 1.0, col = 0xef4444;
          if (p < 1) { x = -0.5 + p * 1.0; y = 1.42; col = 0xef4444; }
          else if (p < 2) { x = 0.5; y = 1.42 - (p - 1) * 0.45; col = 0xf59e0b; }
          else if (p < 3) { x = 0.5 - (p - 2) * 1.0; y = 0.97; col = 0x38bdf8; }
          else { x = -0.5; y = 0.97 + (p - 3) * 0.45; col = 0x22c55e; }
          fb.mesh.position.set(x, y, 0.25);
          fb.mesh.material.color.setHex(col);
        });
        renderer.render(scene, camera);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);

      subCleanup = () => {
        cancelAnimationFrame(rafId);
        beadGeo.dispose();
        dispose();
      };
    };

    tabBoiler.addEventListener('click', () => {
      tabBoiler.classList.add('active');
      tabRefrig.classList.remove('active');
      mountBoiler3D();
      sound.playClick();
    });
    tabRefrig.addEventListener('click', () => {
      tabRefrig.classList.add('active');
      tabBoiler.classList.remove('active');
      mountRefrig3D();
      sound.playClick();
    });

    mountBoiler3D();
    this.activeCleanup = () => {
      if (subCleanup) subCleanup();
    };
  }

  // STEP 3: 3D WOOD LATHE CARVING
  openLathe() {
    const st = LINEAR_STEPS[2];
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="info-strip">${st.hook}</div>
        <div class="mini-canvas-wrap" id="lathe-wrap" style="height:230px;">
          <canvas id="lathe-3d-canvas"></canvas>
        </div>
        <div class="slider-group">
          <label><span>Pawn Profile Accuracy (Goal: 60%)</span><span id="lathe-acc-label">0%</span></label>
          <div class="meter-bar"><div id="lathe-acc-fill" class="meter-fill"></div></div>
        </div>
        <div class="controls-row">
          <button id="lathe-mat-btn" class="chip-btn active">Mahogany Wood</button>
          <button id="lathe-reset-btn" class="btn-action secondary">Reset</button>
          <button id="lathe-finish-btn" class="btn-action green">Finish &amp; Measure</button>
        </div>
        <div id="lathe-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#lathe-wrap');
    const canvas = this.bodyEl.querySelector('#lathe-3d-canvas');
    const accLabel = this.bodyEl.querySelector('#lathe-acc-label');
    const accFill = this.bodyEl.querySelector('#lathe-acc-fill');
    const matBtn = this.bodyEl.querySelector('#lathe-mat-btn');

    const width = Math.max(300, wrap.clientWidth);
    const height = 230;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0f172a);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
    camera.position.set(0, 0.45, 3.45);
    camera.lookAt(0, 0, 0);

    const chuck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.68, 0.35, 24),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 })
    );
    chuck.rotation.z = -Math.PI / 2;
    chuck.position.x = -1.35;
    scene.add(chuck);

    const SEGMENTS = 28;
    const MAX_R = 0.64;
    const MIN_R = 0.14;
    const LENGTH = 2.3;

    const targetRadii = Array.from({ length: SEGMENTS }, (_, i) => {
      const u = i / (SEGMENTS - 1);
      if (u < 0.14) return 0.54;
      if (u < 0.24) return 0.42;
      if (u < 0.56) return 0.34 - (u - 0.24) * 0.45;
      if (u < 0.66) return 0.36;
      if (u < 0.88) return 0.18 + Math.sin(((u - 0.66) / 0.22) * Math.PI) * 0.22;
      return 0.15;
    });

    let radii = new Array(SEGMENTS).fill(MAX_R);
    let isMetal = false;

    const buildLatheGeo = (arr, scaleFactor = 1.0) => {
      const pts = [new THREE.Vector2(0, -LENGTH / 2)];
      for (let i = 0; i < arr.length; i++) {
        pts.push(new THREE.Vector2(arr[i] * scaleFactor, -LENGTH / 2 + (i / (arr.length - 1)) * LENGTH));
      }
      pts.push(new THREE.Vector2(0, LENGTH / 2));
      return new THREE.LatheGeometry(pts, 32);
    };

    const workMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.48, metalness: 0.12 });
    const workMesh = new THREE.Mesh(buildLatheGeo(radii), workMat);
    workMesh.rotation.z = -Math.PI / 2;
    scene.add(workMesh);

    const targetWire = new THREE.Mesh(
      buildLatheGeo(targetRadii, 1.03),
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        wireframe: true,
        transparent: true,
        opacity: 0.55,
        depthTest: false
      })
    );
    targetWire.rotation.z = -Math.PI / 2;
    targetWire.renderOrder = 3;
    scene.add(targetWire);

    const toolTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.45, metalness: 0.8 })
    );
    toolTip.position.set(0, -0.85, 0.18);
    scene.add(toolTip);

    const sparks = [];
    const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });

    const spawnShaving = (x, y) => {
      if (sparks.length > 24) return;
      const s = new THREE.Mesh(sparkGeo, sparkMat);
      s.position.set(x, y, 0.2);
      s.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 2.2, -Math.random() * 1.6, Math.random() * 1.4);
      s.userData.life = 0.45;
      scene.add(s);
      sparks.push(s);
    };

    let autoCompleted = false;
    const computeAccuracy = () => {
      let err = 0;
      for (let i = 0; i < SEGMENTS; i++) err += Math.abs(radii[i] - targetRadii[i]);
      const pct = Math.max(0, Math.min(100, Math.round((1 - err / SEGMENTS / 0.36) * 100)));
      accLabel.textContent = `${pct}%`;
      accFill.style.width = `${pct}%`;
      if (pct >= 60 && !autoCompleted) {
        autoCompleted = true;
        this.onStationComplete('lathe', { latheAccuracy: pct, favoriteTrack: 'aerospace' });
        this._injectNextLinearButton(this.bodyEl.querySelector('#lathe-spotlight'), 'lathe');
        sound.playSuccess();
      }
      return pct;
    };
    computeAccuracy();

    let carving = false;
    const carveAt = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      const idx = Math.max(0, Math.min(SEGMENTS - 1, Math.round(nx * (SEGMENTS - 1))));
      const targetR = Math.max(MIN_R, Math.min(MAX_R, (1 - Math.abs(ny - 0.5) * 2) * 0.72));

      for (let offset = -2; offset <= 2; offset++) {
        const k = idx + offset;
        if (k >= 0 && k < SEGMENTS && targetR < radii[k]) {
          radii[k] = Math.max(targetRadii[k] * 0.9, radii[k] - 0.055);
        }
      }

      const tx = -LENGTH / 2 + (idx / (SEGMENTS - 1)) * LENGTH;
      const ty = -radii[idx] - 0.14;
      toolTip.position.set(tx, ty, 0.18);
      spawnShaving(tx, ty + 0.1);

      workMesh.geometry.dispose();
      workMesh.geometry = buildLatheGeo(radii);
      computeAccuracy();
    };

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      carving = true;
      try { canvas.setPointerCapture(e.pointerId); } catch {}
      sound.setLatheBuzz(true);
      carveAt(e.clientX, e.clientY);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!carving) return;
      e.preventDefault();
      carveAt(e.clientX, e.clientY);
    });
    const stopCarve = () => {
      carving = false;
      sound.setLatheBuzz(false);
    };
    canvas.addEventListener('pointerup', stopCarve);
    canvas.addEventListener('pointercancel', stopCarve);

    matBtn.addEventListener('click', () => {
      isMetal = !isMetal;
      workMat.color.set(isMetal ? 0xcbd5e1 : 0xb45309);
      workMat.metalness = isMetal ? 0.88 : 0.12;
      workMat.roughness = isMetal ? 0.2 : 0.48;
      matBtn.textContent = isMetal ? 'Aluminum Alloy' : 'Mahogany Wood';
      sound.playClick();
    });

    this.bodyEl.querySelector('#lathe-reset-btn').addEventListener('click', () => {
      radii = new Array(SEGMENTS).fill(MAX_R);
      workMesh.geometry.dispose();
      workMesh.geometry = buildLatheGeo(radii);
      autoCompleted = false;
      computeAccuracy();
      sound.playClick();
    });

    this.bodyEl.querySelector('#lathe-finish-btn').addEventListener('click', () => {
      let pct = computeAccuracy();
      if (pct < 60) {
        radii = targetRadii.map((r, i) => (radii[i] + r * 2) / 3);
        workMesh.geometry.dispose();
        workMesh.geometry = buildLatheGeo(radii);
        pct = computeAccuracy();
      }
      if (!autoCompleted) {
        autoCompleted = true;
        this.onStationComplete('lathe', { latheAccuracy: Math.max(pct, 60), favoriteTrack: 'aerospace' });
        this._injectNextLinearButton(this.bodyEl.querySelector('#lathe-spotlight'), 'lathe');
        sound.playSuccess();
      }
    });

    let last = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      workMesh.rotation.x += 8 * dt;
      chuck.rotation.x += 8 * dt;

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.userData.life -= dt;
        s.position.addScaledVector(s.userData.vel, dt);
        s.userData.vel.y -= 5 * dt;
        if (s.userData.life <= 0) {
          scene.remove(s);
          sparks.splice(i, 1);
        }
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      sound.setLatheBuzz(false);
      workMesh.geometry.dispose();
      targetWire.geometry.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      dispose();
    };
  }

  // FINAL STEP 4: 3D SNAP-ASSIST GEAR TRAIN
  openGears() {
    const st = LINEAR_STEPS[3];
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="info-strip">${st.hook}</div>
        <div class="gear-hud-badges">
          <div class="gear-dir-badge" style="border-color:#ef4444; color:#fca5a5;">Driver: CW</div>
          <div id="gear-out-badge" class="gear-dir-badge" style="border-color:#22c55e; color:#fde68a;">Output: Waiting</div>
        </div>
        <div class="mini-canvas-wrap" id="gears-3d-wrap" style="height:245px;">
          <canvas id="gears-3d-canvas"></canvas>
        </div>
        <div id="gears-status" class="info-strip" style="color:#fde68a; font-weight:700;">Drag 2 gold gears onto the 2 cyan mounting rings.</div>
        <div class="controls-row">
          <button id="gears-reset-btn" class="btn-action secondary">Reset</button>
          <button id="gears-check-btn" class="btn-action green">Verify Gear Train</button>
        </div>
        <div id="gears-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#gears-3d-wrap');
    const canvas = this.bodyEl.querySelector('#gears-3d-canvas');
    const statusEl = this.bodyEl.querySelector('#gears-status');
    const outBadge = this.bodyEl.querySelector('#gear-out-badge');

    const width = Math.max(300, wrap.clientWidth);
    const height = 245;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x111c33);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 30);
    camera.position.set(0, 3.8, 3.3);
    camera.lookAt(0, 0, 0);

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.16, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.38 })
    );
    deck.position.y = -0.08;
    scene.add(deck);

    const snapSockets = [{ x: -0.56, z: 0 }, { x: 0.56, z: 0 }];
    snapSockets.forEach((s) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.54, 28),
        new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(s.x, 0.012, s.z);
      scene.add(ring);
    });

    const makeGearData = () => [
      { id: 1, x: -1.68, z: 0, r: 0.52, teeth: 12, color: 0xef4444, fixed: true, driver: true, speed: 1.7 },
      { id: 2, x: 1.68, z: 0, r: 0.52, teeth: 12, color: 0x22c55e, fixed: true, driven: true, speed: 0 },
      { id: 3, x: -1.15, z: -1.32, r: 0.48, teeth: 11, color: 0xf5c542, fixed: false, speed: 0 },
      { id: 4, x: 1.15, z: 1.32, r: 0.48, teeth: 11, color: 0xf5c542, fixed: false, speed: 0 },
      { id: 5, x: 1.15, z: -1.32, r: 0.44, teeth: 10, color: 0xf5c542, fixed: false, speed: 0 },
      { id: 6, x: -1.15, z: 1.32, r: 0.40, teeth: 9, color: 0x38bdf8, fixed: false, speed: 0 }
    ];

    let gearData = makeGearData();
    const gearMeshes = new Map();
    gearData.forEach((g) => {
      const m = createExtrudedGear3D(g.r, g.teeth, 0.18, g.color);
      m.rotation.x = -Math.PI / 2;
      m.position.set(g.x, 0.11, g.z);
      m.userData.gearId = g.id;
      scene.add(m);
      gearMeshes.set(g.id, m);
    });

    const raycaster = new THREE.Raycaster();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.11);
    const hitPt = new THREE.Vector3();
    let dragging = null;
    let dragOff = { x: 0, z: 0 };

    const getNdc = (e) => {
      const rect = canvas.getBoundingClientRect();
      return new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
    };

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      raycaster.setFromCamera(getNdc(e), camera);
      const hits = raycaster.intersectObjects([...gearMeshes.values()], false);
      if (hits.length) {
        const g = gearData.find((x) => x.id === hits[0].object.userData.gearId);
        if (g && !g.fixed) {
          dragging = g;
          raycaster.ray.intersectPlane(dragPlane, hitPt);
          dragOff.x = g.x - hitPt.x;
          dragOff.z = g.z - hitPt.z;
          try { canvas.setPointerCapture(e.pointerId); } catch {}
          sound.playClick();
        }
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      e.preventDefault();
      raycaster.setFromCamera(getNdc(e), camera);
      if (raycaster.ray.intersectPlane(dragPlane, hitPt)) {
        dragging.x = Math.max(-2.7, Math.min(2.7, hitPt.x + dragOff.x));
        dragging.z = Math.max(-1.55, Math.min(1.55, hitPt.z + dragOff.z));
        gearMeshes.get(dragging.id).position.set(dragging.x, 0.15, dragging.z);
      }
    });

    const endDrag = () => {
      if (!dragging) return;
      for (const s of snapSockets) {
        if (Math.hypot(dragging.x - s.x, dragging.z - s.z) < 0.65) {
          dragging.x = s.x;
          dragging.z = s.z;
          break;
        }
      }
      gearMeshes.get(dragging.id).position.set(dragging.x, 0.11, dragging.z);
      sound.playGearSnap();
      dragging = null;
    };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    const calcMesh = () => {
      gearData.forEach((g) => { if (!g.driver) g.speed = 0; });
      const q = [gearData[0]];
      const vis = new Set([gearData[0].id]);
      while (q.length) {
        const cur = q.shift();
        for (const other of gearData) {
          if (vis.has(other.id)) continue;
          const dist = Math.hypot(cur.x - other.x, cur.z - other.z);
          if (dist >= cur.r + other.r - 0.15 && dist <= cur.r + other.r + 0.34) {
            other.speed = -cur.speed * (cur.teeth / other.teeth);
            vis.add(other.id);
            q.push(other);
          }
        }
      }
    };

    let solvedOnce = false;
    let last = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      calcMesh();

      gearData.forEach((g) => { gearMeshes.get(g.id).rotation.z += g.speed * dt; });

      const green = gearData[1];
      if (green.speed < -0.05) {
        outBadge.textContent = 'Output: CCW (Synced)';
        outBadge.style.color = '#4ade80';
        statusEl.textContent = 'Mesh verified. Output gear runs counter-clockwise.';
        statusEl.style.color = '#4ade80';
        if (!solvedOnce) {
          solvedOnce = true;
          this.onStationComplete('gears', { favoriteTrack: 'automotive' });
          this._injectNextLinearButton(this.bodyEl.querySelector('#gears-spotlight'), 'gears');
          sound.playSuccess();
        }
      } else if (green.speed > 0.05) {
        outBadge.textContent = 'Output: CW (Wrong Direction)';
        outBadge.style.color = '#fca5a5';
        statusEl.textContent = 'Turning clockwise. Place 2 idler gears (not 1 or 3) between Red and Green.';
        statusEl.style.color = '#fca5a5';
      } else {
        outBadge.textContent = 'Output: Not Meshed';
        outBadge.style.color = '#fde68a';
      }

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.bodyEl.querySelector('#gears-reset-btn').addEventListener('click', () => {
      gearData = makeGearData();
      gearData.forEach((g) => gearMeshes.get(g.id).position.set(g.x, 0.11, g.z));
      solvedOnce = false;
      statusEl.textContent = 'Drag 2 gold gears onto the 2 cyan mounting rings.';
      statusEl.style.color = '#fde68a';
      sound.playClick();
    });

    this.bodyEl.querySelector('#gears-check-btn').addEventListener('click', () => {
      const green = gearData[1];
      if (green.speed < -0.05) {
        if (!solvedOnce) {
          solvedOnce = true;
          this.onStationComplete('gears', { favoriteTrack: 'automotive' });
          this._injectNextLinearButton(this.bodyEl.querySelector('#gears-spotlight'), 'gears');
          sound.playSuccess();
        }
      } else {
        statusEl.textContent = 'Place 2 gold gears onto the 2 cyan rings so the Green gear spins CCW.';
        statusEl.style.color = '#fca5a5';
      }
    });

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      gearMeshes.forEach((m) => m.geometry.dispose());
      deck.geometry.dispose();
      dispose();
    };
  }

  // BONUS STATIONS (CNC, CALIPER, BENDER)
  openCnc() {
    const st = STATIONS.find((s) => s.id === 'cnc');
    const presetChips = [
      { code: 'M03', label: '1. M03 Spindle ON' },
      { code: 'G01 X42 Z12', label: '2. G01 Cut Base' },
      { code: 'G01 X20 Z35', label: '3. G01 Taper Shaft' },
      { code: 'M05', label: '4. M05 Stop' }
    ];

    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="info-strip">${st.hook}</div>
        <div class="mini-canvas-wrap" id="cnc-wrap" style="height:210px;"><canvas id="cnc-3d-canvas"></canvas></div>
        <div class="chip-grid" id="cnc-chips">
          ${presetChips.map((c) => `<button class="chip-btn" data-code="${c.code}">${c.label}</button>`).join('')}
        </div>
        <textarea id="cnc-code-box" rows="5" placeholder="Tap G-Code blocks above..." style="width:100%; background:#060e1d; color:#4ade80; border:1px solid var(--border); border-radius:10px; padding:8px; font-family:monospace; font-size:0.84rem;"></textarea>
        <div id="cnc-status" class="info-strip" style="color:#fde68a;">Add G-Code blocks above or tap Auto-Fill.</div>
        <div class="controls-row">
          <button id="cnc-autofill-btn" class="btn-action secondary">Auto-Fill</button>
          <button id="cnc-clear-btn" class="btn-action secondary">Clear</button>
          <button id="cnc-run-btn" class="btn-action cyan">Run CNC</button>
        </div>
        <div id="cnc-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#cnc-wrap');
    const canvas = this.bodyEl.querySelector('#cnc-3d-canvas');
    const codeBox = this.bodyEl.querySelector('#cnc-code-box');
    const statusBox = this.bodyEl.querySelector('#cnc-status');

    const width = Math.max(300, wrap.clientWidth);
    const height = 210;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0b162c);
    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 30);
    camera.position.set(0, 0.55, 3.4);
    camera.lookAt(0, 0, 0);

    const SEGS = 24;
    let radii = new Array(SEGS).fill(0.58);
    const makeGeo = (arr) => {
      const pts = [new THREE.Vector2(0, -1.1)];
      arr.forEach((r, i) => pts.push(new THREE.Vector2(r, -1.1 + (i / (SEGS - 1)) * 2.2)));
      pts.push(new THREE.Vector2(0, 1.1));
      return new THREE.LatheGeometry(pts, 28);
    };

    const part = new THREE.Mesh(makeGeo(radii), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.9, roughness: 0.2 }));
    part.rotation.z = -Math.PI / 2;
    scene.add(part);

    const cutter = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.42, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.55, metalness: 0.6 })
    );
    cutter.position.set(-1.1, -0.82, 0.12);
    scene.add(cutter);

    const cutGlow = LabWorld.makeGlowSprite('#fde047', 0.6, 0);
    scene.add(cutGlow);
    const cncSparks = [];
    for (let i = 0; i < 8; i++) {
      const sp = LabWorld.makeGlowSprite('#fbbf24', 0.13, 0);
      scene.add(sp);
      cncSparks.push({ sp, vx: (Math.random() - 0.5) * 1.1, vy: 0.4 + Math.random() * 0.8, t: i / 8 });
    }

    let spinning = false;
    let timerIds = [];

    this.bodyEl.querySelectorAll('#cnc-chips .chip-btn').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cur = codeBox.value.trim();
        codeBox.value = cur ? `${cur}\n${chip.dataset.code}` : chip.dataset.code;
        chip.classList.add('active');
        sound.playClick();
      });
    });

    this.bodyEl.querySelector('#cnc-autofill-btn').addEventListener('click', () => {
      codeBox.value = 'M03\nG01 X42 Z12\nG01 X20 Z35\nM05';
      sound.playClick();
    });

    this.bodyEl.querySelector('#cnc-clear-btn').addEventListener('click', () => {
      codeBox.value = '';
      radii = new Array(SEGS).fill(0.58);
      part.geometry.dispose();
      part.geometry = makeGeo(radii);
      statusBox.textContent = 'Cleared!';
      sound.playClick();
    });

    this.bodyEl.querySelector('#cnc-run-btn').addEventListener('click', () => {
      timerIds.forEach(clearTimeout);
      timerIds = [];
      radii = new Array(SEGS).fill(0.58);
      part.geometry.dispose();
      part.geometry = makeGeo(radii);

      const lines = codeBox.value.toUpperCase().split('\n').map((l) => l.trim()).filter(Boolean);
      if (!lines.length) {
        statusBox.textContent = 'Select G-Code blocks or tap Auto-Fill first.';
        return;
      }

      spinning = true;
      sound.setLatheBuzz(true);
      let prevZ = 0;

      lines.forEach((line, idx) => {
        const tid = setTimeout(() => {
          statusBox.textContent = `Executing: ${line}`;
          if (line.startsWith('M03')) spinning = true;
          else if (line.startsWith('M05')) { spinning = false; sound.setLatheBuzz(false); }
          else if (line.startsWith('G01')) {
            const xm = line.match(/X(\d+)/);
            const zm = line.match(/Z(\d+)/);
            const targetR = xm ? Math.max(0.18, Math.min(0.58, Number(xm[1]) / 85)) : 0.35;
            const targetZ = zm ? Math.max(0, Math.min(SEGS - 1, Math.round((Number(zm[1]) / 50) * (SEGS - 1)))) : SEGS - 1;
            const s = Math.min(prevZ, targetZ);
            const e = Math.max(prevZ, targetZ);
            for (let k = s; k <= e; k++) radii[k] = Math.min(radii[k], targetR);
            prevZ = targetZ;
            cutter.position.x = -1.1 + (targetZ / (SEGS - 1)) * 2.2;
            cutter.position.y = -targetR - 0.2;
            part.geometry.dispose();
            part.geometry = makeGeo(radii);
            sound.playGearSnap();
          }

          if (idx === lines.length - 1) {
            spinning = false;
            sound.setLatheBuzz(false);
            statusBox.textContent = 'CNC Machining Complete.';
            this.onStationComplete('cnc', { favoriteTrack: 'robotics' });
            this.bodyEl.querySelector('#cnc-spotlight').innerHTML = spotlightHtml('cnc');
            sound.playSuccess();
          }
        }, idx * 480);
        timerIds.push(tid);
      });
    });

    let rafId = 0;
    let lastCnc = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastCnc) / 1000);
      lastCnc = now;
      part.rotation.x += spinning ? 0.24 : 0.015;
      if (spinning) {
        cutGlow.position.set(cutter.position.x, cutter.position.y + 0.22, cutter.position.z + 0.08);
        cutGlow.material.opacity = 0.72 + 0.25 * Math.sin(now * 0.03);
        cncSparks.forEach((p) => {
          p.t = (p.t + dt * 2.8) % 1;
          p.sp.position.set(
            cutter.position.x + p.vx * p.t * 0.55,
            cutter.position.y + 0.2 + p.vy * p.t * 0.5 - 0.65 * p.t * p.t,
            cutter.position.z + 0.12
          );
          p.sp.material.opacity = (1 - p.t) * 0.92;
        });
      } else {
        cutGlow.material.opacity = 0;
        cncSparks.forEach((p) => { p.sp.material.opacity = 0; });
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      timerIds.forEach(clearTimeout);
      sound.setLatheBuzz(false);
      part.geometry.dispose();
      dispose();
    };
  }

  openCaliper() {
    const st = STATIONS.find((s) => s.id === 'tools_caliper');
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="info-strip">${st.hook} (<strong>Target: 24.0 mm</strong>)</div>
        <div class="mini-canvas-wrap" id="cal-wrap" style="height:225px;"><canvas id="cal-3d-canvas"></canvas></div>
        <div id="cal-readout" class="info-strip" style="font-family:monospace; font-size:1.05rem; font-weight:800; text-align:center; color:#fde68a;">CALIPER LCD: 38.0 mm</div>
        <div class="slider-group">
          <label><span>Slide Caliper Jaw</span><span id="cal-mm-lbl">38.0 mm</span></label>
          <input id="cal-slider" type="range" min="15" max="42" step="0.5" value="38" />
        </div>
        <div id="cal-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#cal-wrap');
    const canvas = this.bodyEl.querySelector('#cal-3d-canvas');
    const readout = this.bodyEl.querySelector('#cal-readout');
    const slider = this.bodyEl.querySelector('#cal-slider');
    const mmLbl = this.bodyEl.querySelector('#cal-mm-lbl');

    const width = Math.max(300, wrap.clientWidth);
    const height = 225;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0f172a);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
    camera.position.set(0.3, 0.7, 3.6);
    camera.lookAt(0, 0, 0);

    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.18 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, metalness: 0.88, roughness: 0.22 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.4, roughness: 0.35 });

    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.85, 28), brassMat);
    pin.rotation.x = Math.PI / 2;
    pin.position.set(-0.52, -0.45, 0);
    scene.add(pin);

    const beam = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.24, 0.08), steelMat);
    beam.position.set(0.55, 0.35, 0);
    scene.add(beam);

    const fixedJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.1), steelMat);
    fixedJaw.position.set(-1.03, -0.15, 0);
    scene.add(fixedJaw);

    const sliderGroup = new THREE.Group();
    const slideHead = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.14), housingMat);
    slideHead.position.set(0.28, 0.35, 0);
    const moveJaw = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.1), steelMat);
    moveJaw.position.set(0, -0.15, 0);
    sliderGroup.add(slideHead, moveJaw);
    scene.add(sliderGroup);

    let done = false;
    const updateJaw = () => {
      const mm = Number(slider.value);
      mmLbl.textContent = `${mm.toFixed(1)} mm`;
      sliderGroup.position.x = -0.95 + (mm / 24.0) * 0.86 + 0.08;
      if (mm >= 23.0 && mm <= 25.0) {
        readout.textContent = `CALIPER LCD: ${mm.toFixed(1)} mm · Piston Pin Verified`;
        readout.style.color = '#4ade80';
        if (!done) {
          done = true;
          this.onStationComplete('tools_caliper', { favoriteTrack: 'aerospace' });
          this.bodyEl.querySelector('#cal-spotlight').innerHTML = spotlightHtml('tools_caliper');
          sound.playSuccess();
        }
      } else {
        readout.textContent = `CALIPER LCD: ${mm.toFixed(1)} mm (${mm > 25 ? 'Close Jaw' : 'Open Jaw'})`;
        readout.style.color = '#fde68a';
      }
    };
    updateJaw();
    slider.addEventListener('input', updateJaw);

    let rafId = 0;
    const tick = () => {
      pin.rotation.z += 0.012;
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      dispose();
    };
  }

  openBender() {
    const st = STATIONS.find((s) => s.id === 'bender');
    this.openShell({
      badge: st.badge,
      title: st.title,
      pauseWorld: true,
      html: `
        <div class="info-strip">${st.hook} (Target: <strong>85° – 95°</strong>)</div>
        <div class="mini-canvas-wrap" id="bnd-wrap" style="height:225px;"><canvas id="bnd-3d-canvas"></canvas></div>
        <div id="bnd-readout" class="info-strip" style="font-family:monospace; font-weight:800; text-align:center; color:#fde68a;">BEND ANGLE: 0°</div>
        <div class="slider-group">
          <label><span>Hydraulic Press Stroke</span><span id="bnd-lbl">0%</span></label>
          <input id="bnd-slider" type="range" min="0" max="115" step="1" value="0" />
        </div>
        <div id="bnd-spotlight"></div>
      `
    });

    const wrap = this.bodyEl.querySelector('#bnd-wrap');
    const canvas = this.bodyEl.querySelector('#bnd-3d-canvas');
    const readout = this.bodyEl.querySelector('#bnd-readout');
    const slider = this.bodyEl.querySelector('#bnd-slider');
    const lbl = this.bodyEl.querySelector('#bnd-lbl');

    const width = Math.max(300, wrap.clientWidth);
    const height = 225;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0f172a);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 30);
    camera.position.set(0, 1.35, 3.8);
    camera.lookAt(0, 0.55, 0);

    const blueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.4, roughness: 0.3 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.92, roughness: 0.2 });
    const dieMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.75, roughness: 0.35 });

    const dieLeft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.4, 1.2), dieMat);
    dieLeft.position.set(-0.72, 0.2, 0);
    const dieRight = dieLeft.clone();
    dieRight.position.set(0.72, 0.2, 0);
    scene.add(dieLeft, dieRight);

    const punch = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.85, 4), blueMat);
    punch.rotation.y = Math.PI / 4;
    punch.rotation.x = Math.PI;
    punch.position.set(0, 1.25, 0);
    scene.add(punch);

    const wingL = new THREE.Group();
    wingL.position.set(0, 0.44, 0);
    const plateL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 1.15), steelMat);
    plateL.position.x = -0.575;
    wingL.add(plateL);

    const wingR = new THREE.Group();
    wingR.position.set(0, 0.44, 0);
    const plateR = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.05, 1.15), steelMat);
    plateR.position.x = 0.575;
    wingR.add(plateR);
    scene.add(wingL, wingR);

    let hold = 0;
    let done = false;
    let lastT = performance.now();
    let rafId = 0;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;

      const pct = Number(slider.value);
      lbl.textContent = `${pct}%`;
      const bendDeg = Math.round(pct * 0.9);
      const halfRad = THREE.MathUtils.degToRad(bendDeg * 0.5);

      wingL.rotation.z = -halfRad;
      wingR.rotation.z = halfRad;
      const dropY = 0.44 - (pct / 115) * 0.28;
      wingL.position.y = dropY;
      wingR.position.y = dropY;
      punch.position.y = 1.22 - (pct / 115) * 0.54;

      const inZone = bendDeg >= 85 && bendDeg <= 95;
      if (inZone && !done) {
        hold += dt;
        if (hold >= 0.9) {
          done = true;
          this.onStationComplete('bender', { favoriteTrack: 'aerospace' });
          this.bodyEl.querySelector('#bnd-spotlight').innerHTML = spotlightHtml('bender');
          sound.playSuccess();
        }
      } else if (!inZone && !done) {
        hold = Math.max(0, hold - dt);
      }

      readout.textContent = done
        ? `${bendDeg}° Bracket Formed`
        : inZone
        ? `${bendDeg}° · Holding (${Math.min(100, Math.round((hold / 0.9) * 100))}%)`
        : `BEND ANGLE: ${bendDeg}° · Target: 85° - 95°`;
      readout.style.color = done ? '#4ade80' : inZone ? '#86efac' : '#fde68a';

      renderer.render(scene, camera);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      dispose();
    };
  }

  openPowerPlant(plantId) {
    const plant = POWER_PLANTS.find((p) => p.id === plantId);
    if (!plant) return;

    const specs = {
      hydro: {
        s1: { key: 'head', label: 'Reservoir Head (%)', min: 10, max: 100, fmt: (v) => `${v}%` },
        s2: { key: 'gate', label: 'Penstock Gate Flow (%)', min: 0, max: 100, fmt: (v) => `${v}%` },
        opt: { head: 78, gate: 80 }
      },
      geothermal: {
        s1: { key: 'pressure', label: 'Flash Steam Pressure (%)', min: 0, max: 100, fmt: (v) => `${v}%` },
        s2: { key: 'fan', label: 'Cooling Tower Fan (%)', min: 10, max: 100, fmt: (v) => `${v}%` },
        opt: { pressure: 80, fan: 75 }
      },
      wind_solar: {
        s1: { key: 'wind', label: 'Wind Speed', min: 0, max: 100, fmt: (v) => `${(v * 0.24).toFixed(1)} m/s` },
        s2: { key: 'solar', label: 'Solar Irradiance', min: 0, max: 100, fmt: (v) => `${Math.round(v * 10)} W/m2` },
        opt: { wind: 68, solar: 85 }
      },
      nuclear: {
        s1: { key: 'rods', label: 'Control Rod Withdrawal (%)', min: 0, max: 100, fmt: (v) => `${v}%` },
        s2: { key: 'coolant', label: 'Primary Coolant Flow (%)', min: 15, max: 100, fmt: (v) => `${v}%` },
        opt: { rods: 70, coolant: 82, scram: false }
      }
    };
    const spec = specs[plantId];
    const st = this.world.plantState?.[plantId] || { ...spec.opt };
    const v1Init = Number(st[spec.s1.key] ?? 70);
    const v2Init = Number(st[spec.s2.key] ?? 75);
    const parts = plant.parts || [];
    const scenarios = plant.scenarios || [];

    this.openShell({
      badge: plant.badge,
      title: plant.title,
      pauseWorld: true,
      html: `
        <div class="info-strip" id="pp-note">${plant.hook}</div>
        <div class="mini-canvas-wrap" id="pp-wrap" style="height:252px;">
          <canvas id="pp-3d-canvas"></canvas>
          <div class="hotspot-layer" id="pp-hotspots"></div>
        </div>
        <div class="part-tour-bar">
          <div class="part-tour-btns">
            <button class="chip-btn" id="pp-part-prev" type="button">Prev</button>
            <span class="part-tour-badge" id="pp-part-idx">Full Overview (${parts.length} Parts)</span>
            <button class="chip-btn" id="pp-part-next" type="button">Next Part</button>
          </div>
          <button class="chip-btn active" id="pp-part-all" type="button">Full View</button>
        </div>
        <div class="part-card" id="pp-part-card">
          <div class="part-card-stage" id="pp-part-stage">SYSTEM OVERVIEW · TAP PIN 1-${parts.length}</div>
          <div class="part-card-title" id="pp-part-title">${plant.title}</div>
          <div class="part-card-desc" id="pp-part-desc">Tap any numbered pin on the 3D diorama or press Next Part to zoom in and inspect each subsystem.</div>
        </div>
        <div class="gear-hud-badges">
          <div class="gear-dir-badge" id="pp-mw">OUTPUT: -- MW</div>
          <div class="gear-dir-badge" id="pp-eff">--</div>
          <div class="gear-dir-badge" id="pp-status">--</div>
        </div>
        ${scenarios.length ? `<div class="scenario-row" id="pp-scenarios">${scenarios.map((sc, i) => `<button class="chip-btn" data-sc-idx="${i}" type="button">${sc.label}</button>`).join('')}</div>` : ''}
        <div class="slider-group">
          <label><span>${spec.s1.label}</span><span id="pp-lbl-1">${spec.s1.fmt(v1Init)}</span></label>
          <input id="pp-slider-1" type="range" min="${spec.s1.min}" max="${spec.s1.max}" step="1" value="${v1Init}" />
        </div>
        <div class="slider-group">
          <label><span>${spec.s2.label}</span><span id="pp-lbl-2">${spec.s2.fmt(v2Init)}</span></label>
          <input id="pp-slider-2" type="range" min="${spec.s2.min}" max="${spec.s2.max}" step="1" value="${v2Init}" />
        </div>
        <div class="controls-row">
          ${plantId === 'nuclear' ? '<button class="btn-action" id="pp-scram" type="button" style="background:#dc2626; color:#ffffff;">SCRAM Shutdown</button>' : ''}
          <button class="btn-action secondary" id="pp-reset" type="button">Reset Optimal</button>
        </div>
        <div id="pp-spotlight">${spotlightHtml(plantId)}</div>
      `
    });

    const wrap = this.bodyEl.querySelector('#pp-wrap');
    const canvas = this.bodyEl.querySelector('#pp-3d-canvas');
    const hotspotLayer = this.bodyEl.querySelector('#pp-hotspots');
    const noteEl = this.bodyEl.querySelector('#pp-note');
    const partIdxEl = this.bodyEl.querySelector('#pp-part-idx');
    const partStageEl = this.bodyEl.querySelector('#pp-part-stage');
    const partTitleEl = this.bodyEl.querySelector('#pp-part-title');
    const partDescEl = this.bodyEl.querySelector('#pp-part-desc');
    const btnPrev = this.bodyEl.querySelector('#pp-part-prev');
    const btnNext = this.bodyEl.querySelector('#pp-part-next');
    const btnAll = this.bodyEl.querySelector('#pp-part-all');
    const mwEl = this.bodyEl.querySelector('#pp-mw');
    const effEl = this.bodyEl.querySelector('#pp-eff');
    const statusEl = this.bodyEl.querySelector('#pp-status');
    const s1 = this.bodyEl.querySelector('#pp-slider-1');
    const s2 = this.bodyEl.querySelector('#pp-slider-2');
    const lbl1 = this.bodyEl.querySelector('#pp-lbl-1');
    const lbl2 = this.bodyEl.querySelector('#pp-lbl-2');
    const btnScram = this.bodyEl.querySelector('#pp-scram');
    const btnReset = this.bodyEl.querySelector('#pp-reset');

    const width = Math.max(300, wrap.clientWidth);
    const height = 252;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0b1628);
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.75);
    fillLight.position.set(-2.2, 3.0, -2.0);
    scene.add(fillLight);

    const overviewCam = new THREE.Vector3(1.55, 1.32, 1.78);
    const overviewTarget = new THREE.Vector3(0, 0.16, 0);
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.08, 25);
    camera.position.copy(overviewCam);
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.enablePan = false;
    orbit.minDistance = 0.65;
    orbit.maxDistance = 3.5;
    orbit.target.copy(overviewTarget);
    orbit.update();

    const stageWrap = new THREE.Group();
    scene.add(stageWrap);
    const model = this.world.getCachedModel(plant.modelFile);
    if (model) {
      const box = new THREE.Box3().setFromObject(model);
      model.position.set(0, -box.min.y, 0);
      stageWrap.add(model);
    }

    (plant.tableSigns || []).forEach((ts) => {
      const tag = LabWorld.makeMiniCraftSign(ts.text);
      tag.position.set(ts.pos[0], ts.pos[1], ts.pos[2]);
      stageWrap.add(tag);
    });

    const runtime = LabWorld.createAnimatedDioramaRuntime(
      plantId,
      stageWrap,
      () => this.world.computePowerPlantOutput(plantId),
      { enablePointLight: true }
    );

    let interacted = false;
    const markEngaged = () => {
      if (interacted) return;
      interacted = true;
      this.onStationComplete(plantId, { favoriteTrack: 'energy' });
    };

    let activePartIdx = -1;
    let camGlide = null;
    orbit.addEventListener('start', () => {
      camGlide = null;
    });

    const pins = parts.map((part, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pin';
      btn.title = part.name;
      btn.textContent = String(part.num);
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.playClick();
        selectPart(idx);
      });
      hotspotLayer.appendChild(btn);
      return { btn, worldPos: new THREE.Vector3(...part.pos) };
    });

    const selectPart = (idx) => {
      activePartIdx = idx;
      markEngaged();
      pins.forEach((p, i) => p.btn.classList.toggle('active', i === idx));
      btnAll.classList.toggle('active', idx === -1);

      if (idx === -1) {
        runtime.highlightPart(null);
        partIdxEl.textContent = `Full Overview (${parts.length} Parts)`;
        partStageEl.textContent = `SYSTEM OVERVIEW · TAP PIN 1-${parts.length}`;
        partTitleEl.textContent = plant.title;
        partDescEl.textContent = 'Tap any numbered pin on the 3D diorama or press Next Part to zoom in and inspect each subsystem.';
        camGlide = { toCam: overviewCam.clone(), toTarget: overviewTarget.clone() };
        return;
      }

      const part = parts[idx];
      runtime.highlightPart(part.pos);
      partIdxEl.textContent = `Part ${part.num} of ${parts.length}`;
      partStageEl.textContent = `${part.shortTag.toUpperCase()} · ${part.stage}`;
      partTitleEl.textContent = part.name;
      partDescEl.textContent = part.desc;
      camGlide = {
        toCam: new THREE.Vector3(...part.camPos),
        toTarget: new THREE.Vector3(...part.pos)
      };
    };

    btnPrev.addEventListener('click', () => {
      if (!parts.length) return;
      sound.playClick();
      const nextIdx = activePartIdx <= 0 ? parts.length - 1 : activePartIdx - 1;
      selectPart(nextIdx);
    });

    btnNext.addEventListener('click', () => {
      if (!parts.length) return;
      sound.playClick();
      const nextIdx = activePartIdx >= parts.length - 1 ? 0 : activePartIdx + 1;
      selectPart(nextIdx);
    });

    btnAll.addEventListener('click', () => {
      sound.playClick();
      selectPart(-1);
    });

    const syncHud = () => {
      const out = this.world.computePowerPlantOutput(plantId);
      mwEl.textContent = `OUTPUT: ${out.mw} / ${out.maxMw} MW`;
      effEl.textContent = plantId === 'nuclear'
        ? `CORE TEMP: ${out.tempC} C`
        : plantId === 'geothermal'
        ? `EFFICIENCY: ${out.efficiency}% (${out.tempC} C)`
        : `EFFICIENCY: ${out.efficiency}%`;
      statusEl.textContent = out.statusText;
      statusEl.style.color = out.statusTone;
    };

    const applyPatchAndSyncSliders = (patch) => {
      this.world.setPowerPlantConfig(plantId, patch);
      const cur = this.world.plantState?.[plantId] || spec.opt;
      const v1 = Number(cur[spec.s1.key] ?? 70);
      const v2 = Number(cur[spec.s2.key] ?? 75);
      s1.value = String(v1);
      s2.value = String(v2);
      lbl1.textContent = spec.s1.fmt(v1);
      lbl2.textContent = spec.s2.fmt(v2);
      markEngaged();
      syncHud();
    };

    this.bodyEl.querySelectorAll('#pp-scenarios [data-sc-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sc = scenarios[Number(btn.dataset.scIdx)];
        if (!sc) return;
        sound.playClick();
        this.bodyEl.querySelectorAll('#pp-scenarios .chip-btn').forEach((b) => b.classList.toggle('active', b === btn));
        applyPatchAndSyncSliders(sc.patch);
        noteEl.textContent = sc.note;
      });
    });

    s1.addEventListener('input', () => {
      const v = Number(s1.value);
      lbl1.textContent = spec.s1.fmt(v);
      const patch = { [spec.s1.key]: v };
      if (plantId === 'nuclear') patch.scram = false;
      this.world.setPowerPlantConfig(plantId, patch);
      markEngaged();
      syncHud();
    });

    s2.addEventListener('input', () => {
      const v = Number(s2.value);
      lbl2.textContent = spec.s2.fmt(v);
      this.world.setPowerPlantConfig(plantId, { [spec.s2.key]: v });
      markEngaged();
      syncHud();
    });

    if (btnScram) {
      btnScram.addEventListener('click', () => {
        sound.playClick();
        this.world.setPowerPlantConfig(plantId, { scram: true });
        noteEl.textContent = 'SCRAM activated: control rods inserted cleanly to keep core safe.';
        markEngaged();
        syncHud();
      });
    }

    btnReset.addEventListener('click', () => {
      sound.playClick();
      applyPatchAndSyncSliders({ ...spec.opt });
      noteEl.textContent = plant.hook;
      this.bodyEl.querySelectorAll('#pp-scenarios .chip-btn').forEach((b) => b.classList.remove('active'));
    });

    syncHud();

    const projVec = new THREE.Vector3();
    let lastT = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000));
      lastT = now;
      if (camGlide) {
        const alpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(camGlide.toCam, alpha);
        orbit.target.lerp(camGlide.toTarget, alpha);
        if (camera.position.distanceTo(camGlide.toCam) < 0.012 && orbit.target.distanceTo(camGlide.toTarget) < 0.012) {
          camGlide = null;
        }
      }
      runtime.update(now / 1000, dt);
      orbit.update();
      renderer.render(scene, camera);

      pins.forEach((p) => {
        projVec.copy(p.worldPos).project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        p.btn.style.display = visible ? 'inline-flex' : 'none';
        if (visible) {
          const xPct = Math.max(6, Math.min(94, (projVec.x * 0.5 + 0.5) * 100));
          const yPct = Math.max(10, Math.min(90, (-projVec.y * 0.5 + 0.5) * 100));
          p.btn.style.left = `${xPct.toFixed(2)}%`;
          p.btn.style.top = `${yPct.toFixed(2)}%`;
        }
      });

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      orbit.dispose();
      dispose();
    };
  }

  openRacTrainer() {
    const rac = RAC_TRAINER;
    const parts = rac.parts || [];
    const st = this.world.racState || { comp: 68, txv: 62, fan: 72, roomTemp: 23.4, challengeActive: false, challengeSolved: false };

    this.openShell({
      badge: rac.badge,
      title: rac.title,
      pauseWorld: true,
      html: `
        <div class="info-strip" id="rac-note">${rac.hook}</div>
        <div class="mini-canvas-wrap" id="rac-wrap" style="height:252px;">
          <canvas id="rac-3d-canvas"></canvas>
          <div class="hotspot-layer" id="rac-hotspots"></div>
        </div>
        <div class="part-tour-bar">
          <div class="part-tour-btns">
            <button class="chip-btn" id="rac-part-prev" type="button">Prev</button>
            <span class="part-tour-badge" id="rac-part-idx">Full Cycle (${parts.length} Stages)</span>
            <button class="chip-btn" id="rac-part-next" type="button">Next Stage</button>
          </div>
          <button class="chip-btn active" id="rac-part-all" type="button">Full View</button>
        </div>
        <div class="part-card">
          <div class="part-card-stage" id="rac-part-stage">VAPOR-COMPRESSION LOOP · TAP PIN 1-4</div>
          <div class="part-card-title" id="rac-part-title">4-Stage Refrigeration Trainer</div>
          <div class="part-card-desc" id="rac-part-desc">Trace the moving refrigerant loop: Red (Hot Gas) -> Amber (Warm Liquid) -> Cyan (Cold Mist) -> Blue (Cool Vapor).</div>
        </div>
        <div class="gear-hud-badges">
          <div class="gear-dir-badge" id="rac-temp">ROOM: -- C</div>
          <div class="gear-dir-badge" id="rac-cop">COP: --</div>
          <div class="gear-dir-badge" id="rac-psi">PSI: -- / --</div>
          <div class="gear-dir-badge" id="rac-status">--</div>
        </div>
        <div class="slider-group">
          <label><span>Compressor Speed (%)</span><span id="rac-lbl-comp">${st.comp}%</span></label>
          <input id="rac-slider-comp" type="range" min="0" max="100" step="1" value="${st.comp}" />
        </div>
        <div class="slider-group">
          <label><span>Expansion Valve Opening (%)</span><span id="rac-lbl-txv">${st.txv}%</span></label>
          <input id="rac-slider-txv" type="range" min="15" max="100" step="1" value="${st.txv}" />
        </div>
        <div class="slider-group">
          <label><span>Condenser Fan Airflow (%)</span><span id="rac-lbl-fan">${st.fan}%</span></label>
          <input id="rac-slider-fan" type="range" min="15" max="100" step="1" value="${st.fan}" />
        </div>
        <div class="controls-row">
          <button class="btn-action" id="rac-challenge" type="button">Cool Lab to 22 C Challenge</button>
          <button class="btn-action secondary" id="rac-reset" type="button">Reset Optimal</button>
        </div>
        <div id="rac-spotlight">${spotlightHtml('rac_trainer')}</div>
      `
    });

    const wrap = this.bodyEl.querySelector('#rac-wrap');
    const canvas = this.bodyEl.querySelector('#rac-3d-canvas');
    const hotspotLayer = this.bodyEl.querySelector('#rac-hotspots');
    const noteEl = this.bodyEl.querySelector('#rac-note');
    const partIdxEl = this.bodyEl.querySelector('#rac-part-idx');
    const partStageEl = this.bodyEl.querySelector('#rac-part-stage');
    const partTitleEl = this.bodyEl.querySelector('#rac-part-title');
    const partDescEl = this.bodyEl.querySelector('#rac-part-desc');
    const btnPrev = this.bodyEl.querySelector('#rac-part-prev');
    const btnNext = this.bodyEl.querySelector('#rac-part-next');
    const btnAll = this.bodyEl.querySelector('#rac-part-all');
    const tempEl = this.bodyEl.querySelector('#rac-temp');
    const copEl = this.bodyEl.querySelector('#rac-cop');
    const psiEl = this.bodyEl.querySelector('#rac-psi');
    const statusEl = this.bodyEl.querySelector('#rac-status');
    const sComp = this.bodyEl.querySelector('#rac-slider-comp');
    const sTxv = this.bodyEl.querySelector('#rac-slider-txv');
    const sFan = this.bodyEl.querySelector('#rac-slider-fan');
    const lblComp = this.bodyEl.querySelector('#rac-lbl-comp');
    const lblTxv = this.bodyEl.querySelector('#rac-lbl-txv');
    const lblFan = this.bodyEl.querySelector('#rac-lbl-fan');
    const btnChallenge = this.bodyEl.querySelector('#rac-challenge');
    const btnReset = this.bodyEl.querySelector('#rac-reset');

    const width = Math.max(300, wrap.clientWidth);
    const height = 252;
    const { scene, renderer, dispose } = createModalRenderer(canvas, width, height, 0x0b1628);
    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    fillLight.position.set(-1.8, 2.6, 2.2);
    scene.add(fillLight);

    const overviewCam = new THREE.Vector3(0.05, 1.48, 2.05);
    const overviewTarget = new THREE.Vector3(0.0, 0.98, -0.05);
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.08, 25);
    camera.position.copy(overviewCam);
    const orbit = new OrbitControls(camera, canvas);
    orbit.enableDamping = true;
    orbit.enablePan = false;
    orbit.minDistance = 0.7;
    orbit.maxDistance = 3.6;
    orbit.target.copy(overviewTarget);
    orbit.update();

    const stageWrap = new THREE.Group();
    scene.add(stageWrap);
    const racModel = this.world.getCachedModel('refrig_trainer.glb');
    if (racModel) stageWrap.add(racModel);

    const runtime = LabWorld.createAnimatedRacRuntime(
      stageWrap,
      (dtStep) => this.world.computeRacMetrics(dtStep),
      { stepPhysics: true }
    );

    let activePartIdx = -1;
    let camGlide = null;
    orbit.addEventListener('start', () => {
      camGlide = null;
    });

    const pins = parts.map((part, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hotspot-pin';
      btn.title = part.name;
      btn.textContent = String(part.num);
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        sound.playClick();
        selectPart(idx);
      });
      hotspotLayer.appendChild(btn);
      return { btn, worldPos: new THREE.Vector3(...part.pos) };
    });

    const selectPart = (idx) => {
      activePartIdx = idx;
      pins.forEach((p, i) => p.btn.classList.toggle('active', i === idx));
      btnAll.classList.toggle('active', idx === -1);
      if (idx === -1) {
        runtime.highlightPart(null);
        partIdxEl.textContent = `Full Cycle (${parts.length} Stages)`;
        partStageEl.textContent = 'VAPOR-COMPRESSION LOOP · TAP PIN 1-4';
        partTitleEl.textContent = '4-Stage Refrigeration Trainer';
        partDescEl.textContent = 'Trace the moving refrigerant loop: Red (Hot Gas) -> Amber (Warm Liquid) -> Cyan (Cold Mist) -> Blue (Cool Vapor).';
        camGlide = { toCam: overviewCam.clone(), toTarget: overviewTarget.clone() };
        return;
      }
      const part = parts[idx];
      runtime.highlightPart(part.pos);
      partIdxEl.textContent = `Stage ${part.num} of ${parts.length}`;
      partStageEl.textContent = `${part.shortTag.toUpperCase()} · ${part.stage}`;
      partTitleEl.textContent = part.name;
      partDescEl.textContent = part.desc;
      camGlide = {
        toCam: new THREE.Vector3(...part.camPos),
        toTarget: new THREE.Vector3(...part.pos)
      };
    };

    btnPrev.addEventListener('click', () => {
      sound.playClick();
      selectPart(activePartIdx <= 0 ? parts.length - 1 : activePartIdx - 1);
    });
    btnNext.addEventListener('click', () => {
      sound.playClick();
      selectPart(activePartIdx >= parts.length - 1 ? 0 : activePartIdx + 1);
    });
    btnAll.addEventListener('click', () => {
      sound.playClick();
      selectPart(-1);
    });

    let holdOpt = 0;
    const syncSliders = () => {
      const cur = this.world.racState;
      sComp.value = String(cur.comp);
      sTxv.value = String(cur.txv);
      sFan.value = String(cur.fan);
      lblComp.textContent = `${cur.comp}%`;
      lblTxv.textContent = `${cur.txv}%`;
      lblFan.textContent = `${cur.fan}%`;
    };

    const syncHud = () => {
      const m = this.world.computeRacMetrics(0);
      tempEl.textContent = `ROOM: ${m.roomTemp.toFixed(1)} C`;
      copEl.textContent = `COP: ${m.cop.toFixed(2)}`;
      psiEl.textContent = `PSI: ${m.lowPsi} / ${m.highPsi}`;
      statusEl.textContent = m.statusText;
      statusEl.style.color = m.statusTone;
      return m;
    };

    sComp.addEventListener('input', () => {
      const v = Number(sComp.value);
      lblComp.textContent = `${v}%`;
      this.world.setRacConfig({ comp: v });
      syncHud();
    });
    sTxv.addEventListener('input', () => {
      const v = Number(sTxv.value);
      lblTxv.textContent = `${v}%`;
      this.world.setRacConfig({ txv: v });
      syncHud();
    });
    sFan.addEventListener('input', () => {
      const v = Number(sFan.value);
      lblFan.textContent = `${v}%`;
      this.world.setRacConfig({ fan: v });
      syncHud();
    });

    btnChallenge.addEventListener('click', () => {
      sound.playClick();
      holdOpt = 0;
      const startActive = !this.world.racState.challengeActive;
      if (startActive) {
        this.world.setRacConfig({ comp: 32, txv: 22, fan: 28, roomTemp: 31.2, challengeActive: true, challengeSolved: false });
        syncSliders();
        btnChallenge.textContent = 'Challenge Active (Target: 22 C)';
        btnChallenge.classList.add('cyan');
        noteEl.textContent = 'Lab warmed to 31.2 C. Raise compressor speed, open TXV ~65%, and boost fan airflow to reach ~22 C with COP >= 3.0.';
      } else {
        this.world.setRacConfig({ challengeActive: false });
        btnChallenge.textContent = 'Cool Lab to 22 C Challenge';
        btnChallenge.classList.remove('cyan');
        noteEl.textContent = rac.hook;
      }
      syncHud();
    });

    btnReset.addEventListener('click', () => {
      sound.playClick();
      this.world.setRacConfig({ comp: 68, txv: 64, fan: 76, roomTemp: 22.2 });
      syncSliders();
      syncHud();
      noteEl.textContent = rac.hook;
    });

    syncHud();

    const projVec = new THREE.Vector3();
    let lastT = performance.now();
    let rafId = 0;
    const tick = (now) => {
      const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000));
      lastT = now;
      if (camGlide) {
        const alpha = 1 - Math.exp(-6.5 * dt);
        camera.position.lerp(camGlide.toCam, alpha);
        orbit.target.lerp(camGlide.toTarget, alpha);
        if (camera.position.distanceTo(camGlide.toCam) < 0.012 && orbit.target.distanceTo(camGlide.toTarget) < 0.012) {
          camGlide = null;
        }
      }
      runtime.update(now / 1000, dt);
      const m = syncHud();
      if (this.world.racState.challengeActive && !this.world.racState.challengeSolved) {
        if (m.isOptimal) {
          holdOpt += dt;
          if (holdOpt >= 1.2) {
            this.world.racState.challengeSolved = true;
            this.world.racState.challengeActive = false;
            btnChallenge.textContent = 'Challenge Cleared (22 C Nominal)';
            btnChallenge.classList.remove('cyan');
            btnChallenge.classList.add('green');
            noteEl.textContent = `Target reached (${m.roomTemp.toFixed(1)} C, COP ${m.cop.toFixed(2)}). Optimal vapor-compression balance achieved.`;
            this.onStationComplete('rac_trainer', { favoriteTrack: 'thermo' });
            sound.playSuccess();
          }
        } else {
          holdOpt = Math.max(0, holdOpt - dt * 0.5);
        }
      }

      orbit.update();
      renderer.render(scene, camera);

      pins.forEach((p) => {
        projVec.copy(p.worldPos).project(camera);
        const visible = projVec.z >= -1 && projVec.z <= 1;
        p.btn.style.display = visible ? 'inline-flex' : 'none';
        if (visible) {
          const xPct = Math.max(6, Math.min(94, (projVec.x * 0.5 + 0.5) * 100));
          const yPct = Math.max(10, Math.min(90, (-projVec.y * 0.5 + 0.5) * 100));
          p.btn.style.left = `${xPct.toFixed(2)}%`;
          p.btn.style.top = `${yPct.toFixed(2)}%`;
        }
      });

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    this.activeCleanup = () => {
      cancelAnimationFrame(rafId);
      orbit.dispose();
      dispose();
    };
  }

  // BOOTH TREAT PASS
  openPrizeWin() {
    const stats = this.onGetStats();
    this.openShell({
      badge: 'UPHSD MECHANICAL ENGINEERING · FINISHER',
      title: 'Challenge Complete',
      html: `
        <div class="prize-pass-box">
          <img src="./assets/me_society_logo.png" alt="UPHSD ME Society" style="width:74px; height:74px; border-radius:50%; border:2px solid #e5ad28; margin-bottom:6px; object-fit:cover;" />
          <h3 style="color:#fde68a; font-size:1.25rem; margin:6px 0;">All 4 Workshop Steps Completed</h3>
          <p style="color:#e2e8f0; font-size:0.92rem; line-height:1.45; font-weight:600;">
            Show this screen to the UPHSD ME booth officers to claim your treat.
          </p>
          <div class="prize-code-pill">${stats.prizeCode}</div>
          <div style="font-size:0.84rem; color:#bbf7d0; font-weight:700;">
            Verified Finisher · Time: ${stats.formattedTime}
          </div>
        </div>
        <div class="controls-row" style="justify-content:center;">
          <button id="prize-reset-btn" class="btn-action green">Next Student (Reset)</button>
          <button id="prize-id-btn" class="btn-action">Save ME ID Card</button>
          <button id="prize-explore-btn" class="btn-action secondary">Free Explore</button>
        </div>
      `
    });
    sound.playCompleteFanfare();
    this.bodyEl.querySelector('#prize-reset-btn').addEventListener('click', () => this.onResetBooth());
    this.bodyEl.querySelector('#prize-id-btn').addEventListener('click', () => this.openIdCard());
    this.bodyEl.querySelector('#prize-explore-btn').addEventListener('click', () => {
      this.onUnlockFreeExplore();
      this.close();
    });
  }

  openMythBusters(focusId = null) {
    if (focusId) this.flippedMyths.add(focusId);
    this.openShell({
      badge: 'SHS & PARENT FAQ',
      title: 'Mechanical Engineering FAQ',
      html: `
        <div class="info-strip">Select any card to compare common misconceptions with BSME facts.</div>
        <div class="myth-grid">
          ${MYTH_BUSTERS.map((m) => {
            const flipped = this.flippedMyths.has(m.id);
            return `
              <button class="myth-card ${flipped ? 'flipped' : ''}" data-myth="${m.id}" type="button">
                <span class="myth-tag">${flipped ? 'FACT' : 'MYTH'}</span>
                <h4>${flipped ? m.realityTitle : m.myth}</h4>
                <p>${flipped ? m.realityText : 'Tap to read facts about Mechanical Engineering'}</p>
              </button>
            `;
          }).join('')}
        </div>
      `
    });

    this.bodyEl.querySelectorAll('.myth-card').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.myth;
        if (this.flippedMyths.has(id)) this.flippedMyths.delete(id);
        else this.flippedMyths.add(id);
        sound.playGearSnap();
        this.openMythBusters();
      });
    });
  }

  openPoster(posterId) {
    const poster = POSTERS.find((p) => p.id === posterId) || POSTERS[0];
    this.openShell({
      badge: 'UPHSD ME GALLERY',
      title: poster.title,
      html: `
        <img src="${poster.src}" alt="${poster.title}" style="width:100%; max-height:58dvh; object-fit:contain; border-radius:12px; border:1px solid var(--border); background:#040915;" />
        <div class="info-strip">${poster.caption}</div>
      `
    });
  }

  openNpc(npcId) {
    const npc = NPCS.find((n) => n.id === npcId) || NPCS[0];
    this.openShell({
      badge: npc.kind === 'faculty' ? 'UPHSD ME FACULTY' : 'UPHSD ME OFFICER',
      title: npc.name,
      html: `
        <div class="npc-dialog-layout">
          <div class="npc-portrait-frame"><img src="${npc.image}" alt="${npc.name}" /></div>
          <div class="npc-speech-col">
            <div class="npc-role">${npc.role}</div>
            <p class="npc-quote">“${npc.quote}”</p>
            <div class="controls-row">
              ${npc.action ? `<button id="npc-action-btn" class="btn-action">${npc.action.label}</button>` : ''}
              <button id="npc-officers-btn" class="btn-action secondary">All 10 ME Officers</button>
            </div>
          </div>
        </div>
      `
    });

    const actBtn = this.bodyEl.querySelector('#npc-action-btn');
    if (actBtn && npc.action) {
      actBtn.addEventListener('click', () => {
        if (npc.action.type === 'barricade') this.openBarricade();
        else if (npc.action.type === 'officers') this.openOfficers();
      });
    }
    this.bodyEl.querySelector('#npc-officers-btn').addEventListener('click', () => this.openOfficers());
  }

  openOfficers() {
    this.openShell({
      badge: 'UPHSD MECHANICAL ENGINEERING SOCIETY',
      title: 'Meet Your UPHSD ME Officers',
      html: `
        <div class="info-strip">Friendly seniors &amp; mentors waiting to welcome you into BS Mechanical Engineering!</div>
        <div class="officers-grid">
          ${OFFICERS.map((o) => `
            <div class="officer-card">
              <img src="${o.img}" alt="${o.name}" loading="lazy" />
              <div class="o-name">${o.name}</div>
              <div class="o-role">${o.role}</div>
              <div class="o-quote">“${o.quote}”</div>
            </div>
          `).join('')}
        </div>
      `
    });
  }

  openBarricade() {
    this.openShell({
      badge: 'BONUS STRATEGY GAME',
      title: 'Barricade vs VP DMD',
      pauseWorld: true,
      html: `
        <div class="info-strip" id="bar-status">Your Turn (Blue): Reach the TOP row.</div>
        <div class="mini-canvas-wrap" style="display:flex; justify-content:center; background:#091124;">
          <canvas id="bar-canvas" width="360" height="360"></canvas>
        </div>
        <div class="chip-grid" id="bar-mode-chips">
          <button class="chip-btn active" data-bmode="move">Move Pawn</button>
          <button class="chip-btn" data-bmode="h">Place H-Wall</button>
          <button class="chip-btn" data-bmode="v">Place V-Wall</button>
          <button id="bar-reset" class="chip-btn">Reset</button>
        </div>
        <div id="bar-walls-info" style="font-size:0.78rem; color:#cbd5e1; text-align:center;"></div>
      `
    });

    const canvas = this.bodyEl.querySelector('#bar-canvas');
    const ctx = canvas.getContext('2d');
    const statusEl = this.bodyEl.querySelector('#bar-status');
    const wallsInfo = this.bodyEl.querySelector('#bar-walls-info');

    const GRID = 9;
    const PAD = 18;
    const CELL = (canvas.width - PAD * 2) / GRID;
    let mode = 'move';
    let turn = 'p1';
    let winner = null;
    let p1 = { x: 4, y: 8 };
    let p2 = { x: 4, y: 0 };
    let p1Walls = 8;
    let p2Walls = 8;
    let hWalls = [];
    let vWalls = [];

    const updateWallsText = () => {
      wallsInfo.textContent = `Blue Walls Left: ${p1Walls}  •  Red (DMD) Walls Left: ${p2Walls}`;
    };
    updateWallsText();

    const blocked = (x1, y1, x2, y2, hw = hWalls, vw = vWalls) => {
      if (x2 < 0 || x2 >= GRID || y2 < 0 || y2 >= GRID) return true;
      if (x1 === x2) {
        const wy = Math.max(y1, y2);
        return hw.some((w) => w.y === wy && (w.x === x1 || w.x === x1 - 1));
      }
      if (y1 === y2) {
        const wx = Math.max(x1, x2);
        return vw.some((w) => w.x === wx && (w.y === y1 || w.y === y1 - 1));
      }
      return true;
    };

    const validMoves = (cur, opp) => {
      const out = [];
      for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!blocked(cur.x, cur.y, nx, ny)) {
          if (nx === opp.x && ny === opp.y) {
            const jx = nx + dx;
            const jy = ny + dy;
            if (!blocked(nx, ny, jx, jy)) out.push({ x: jx, y: jy });
          } else out.push({ x: nx, y: ny });
        }
      }
      return out;
    };

    const bfsDist = (start, targetRow, hw, vw) => {
      const q = [{ x: start.x, y: start.y, d: 0 }];
      const vis = new Set([`${start.x},${start.y}`]);
      while (q.length) {
        const cur = q.shift();
        if (cur.y === targetRow) return cur.d;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const key = `${nx},${ny}`;
          if (!vis.has(key) && !blocked(cur.x, cur.y, nx, ny, hw, vw)) {
            vis.add(key);
            q.push({ x: nx, y: ny, d: cur.d + 1 });
          }
        }
      }
      return 999;
    };

    const canPlaceWall = (type, x, y) => {
      if (x < 0 || x > GRID - 2 || y < 1 || y > GRID - 1) return false;
      if (type === 'h') {
        if (hWalls.some((w) => w.y === y && Math.abs(w.x - x) <= 1)) return false;
        if (vWalls.some((w) => w.x === x + 1 && w.y === y - 1)) return false;
      } else {
        const vx = Math.max(1, Math.min(GRID - 1, x));
        const vy = Math.max(0, Math.min(GRID - 2, y));
        if (vWalls.some((w) => w.x === vx && Math.abs(w.y - vy) <= 1)) return false;
        if (hWalls.some((w) => w.y === vy + 1 && w.x === vx - 1)) return false;
      }
      const nh = type === 'h' ? [...hWalls, { x, y }] : hWalls;
      const nv = type === 'v' ? [...vWalls, { x: Math.max(1, x), y: Math.min(GRID - 2, y) }] : vWalls;
      return bfsDist(p1, 0, nh, nv) < 900 && bfsDist(p2, GRID - 1, nh, nv) < 900;
    };

    const draw = () => {
      ctx.fillStyle = '#0b142c';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let r = 0; r < GRID; r++) {
        for (let c = 0; c < GRID; c++) {
          ctx.fillStyle = r === 0 ? 'rgba(56, 189, 248, 0.16)' : r === GRID - 1 ? 'rgba(239, 68, 68, 0.16)' : '#162344';
          ctx.fillRect(PAD + c * CELL + 2, PAD + r * CELL + 2, CELL - 4, CELL - 4);
        }
      }
      if (turn === 'p1' && !winner && mode === 'move') {
        validMoves(p1, p2).forEach((m) => {
          ctx.fillStyle = 'rgba(0, 229, 255, 0.35)';
          ctx.fillRect(PAD + m.x * CELL + 5, PAD + m.y * CELL + 5, CELL - 10, CELL - 10);
        });
      }
      ctx.fillStyle = '#f5c542';
      hWalls.forEach((w) => ctx.fillRect(PAD + w.x * CELL + 2, PAD + w.y * CELL - 3, CELL * 2 - 4, 6));
      vWalls.forEach((w) => ctx.fillRect(PAD + w.x * CELL - 3, PAD + w.y * CELL + 2, 6, CELL * 2 - 4));
      const drawPawn = (p, color) => {
        ctx.beginPath();
        ctx.arc(PAD + p.x * CELL + CELL / 2, PAD + p.y * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke();
      };
      drawPawn(p2, '#ef4444');
      drawPawn(p1, '#38bdf8');
    };

    const runDmdTurn = () => {
      if (winner) return;
      setTimeout(() => {
        const moves = validMoves(p2, p1);
        let bestM = moves[0], bestD = 999;
        moves.forEach((m) => {
          const d = bfsDist(m, GRID - 1, hWalls, vWalls);
          if (d < bestD) { bestD = d; bestM = m; }
        });
        if (!bestM) return;
        p2 = bestM;
        if (p2.y === GRID - 1) {
          winner = 'red';
          statusEl.textContent = 'VP DMD wins ("Sometimes you win, sometimes you learn").';
        } else {
          turn = 'p1';
          statusEl.textContent = 'Your Turn (Blue): Reach the TOP row.';
        }
        updateWallsText();
        draw();
      }, 280);
    };

    canvas.addEventListener('pointerdown', (e) => {
      if (winner || turn !== 'p1') return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const col = Math.floor((((e.clientX - rect.left) / rect.width) * canvas.width - PAD) / CELL);
      const row = Math.floor((((e.clientY - rect.top) / rect.height) * canvas.height - PAD) / CELL);
      if (col < 0 || col >= GRID || row < 0 || row >= GRID) return;

      if (mode === 'move') {
        if (!validMoves(p1, p2).some((m) => m.x === col && m.y === row)) return;
        p1 = { x: col, y: row };
        sound.playClick();
        if (p1.y === 0) {
          winner = 'blue';
          statusEl.textContent = 'You beat VP DMD.';
          sound.playSuccess();
          draw();
          return;
        }
        turn = 'p2';
        draw();
        runDmdTurn();
      } else if (p1Walls > 0) {
        const wx = mode === 'h' ? Math.min(GRID - 2, col) : Math.max(1, col);
        const wy = mode === 'h' ? Math.max(1, row) : Math.min(GRID - 2, row);
        if (canPlaceWall(mode, wx, wy)) {
          if (mode === 'h') hWalls.push({ x: wx, y: wy });
          else vWalls.push({ x: wx, y: wy });
          p1Walls--;
          sound.playGearSnap();
          turn = 'p2';
          updateWallsText();
          draw();
          runDmdTurn();
        }
      }
    });

    this.bodyEl.querySelectorAll('#bar-mode-chips [data-bmode]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.bmode;
        this.bodyEl.querySelectorAll('#bar-mode-chips [data-bmode]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        draw();
      });
    });

    this.bodyEl.querySelector('#bar-reset').addEventListener('click', () => {
      p1 = { x: 4, y: 8 }; p2 = { x: 4, y: 0 }; p1Walls = 8; p2Walls = 8; hWalls = []; vWalls = []; turn = 'p1'; winner = null;
      statusEl.textContent = 'Your Turn (Blue): Reach the TOP row.';
      updateWallsText();
      draw();
    });

    draw();
  }

  openIdCard() {
    const stats = this.onGetStats();
    let selectedTrack = stats.favoriteTrack || 'robotics';

    this.openShell({
      badge: 'UPHSD ME CAREER BADGE',
      title: 'Future Mechanical Engineer — UPHSD ID',
      html: `
        <div class="id-input-row">
          <input id="id-name-input" type="text" maxlength="22" placeholder="Enter your Name / Nickname" value="${stats.visitorName || ''}" />
        </div>
        <div class="chip-grid" id="id-track-chips">
          ${Object.values(CAREER_TRACKS).map((t) => `
            <button class="chip-btn ${t.id === selectedTrack ? 'active' : ''}" data-track="${t.id}">
              ${t.title}
            </button>
          `).join('')}
        </div>
        <div class="id-preview-wrap"><canvas id="id-card-canvas" width="900" height="1200"></canvas></div>
        <div class="controls-row" style="justify-content:center;">
          <button id="id-download-btn" class="btn-action">Download PNG</button>
          <button id="id-share-btn" class="btn-action cyan">Share</button>
        </div>
      `
    });

    const nameInput = this.bodyEl.querySelector('#id-name-input');
    const canvas = this.bodyEl.querySelector('#id-card-canvas');
    const ctx = canvas.getContext('2d');

    let logoReady = false;
    const logoImg = new Image();
    logoImg.onload = () => {
      logoReady = true;
      renderCard();
    };
    logoImg.src = './assets/me_society_logo.png';

    const renderCard = () => {
      const track = CAREER_TRACKS[selectedTrack] || CAREER_TRACKS.robotics;
      const visitorName = (nameInput.value || 'FUTURE ENGINEER').trim().toUpperCase();
      stats.setVisitorName?.(nameInput.value);

      const grad = ctx.createLinearGradient(0, 0, 900, 1200);
      grad.addColorStop(0, '#071225');
      grad.addColorStop(0.55, '#0b1c36');
      grad.addColorStop(1, '#06101f');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 900, 1200);

      ctx.strokeStyle = 'rgba(229, 173, 40, 0.08)';
      ctx.lineWidth = 2;
      for (let x = 0; x < 900; x += 45) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 1200); ctx.stroke(); }
      for (let y = 0; y < 1200; y += 45) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(900, y); ctx.stroke(); }

      ctx.strokeStyle = '#e5ad28';
      ctx.lineWidth = 10;
      ctx.strokeRect(28, 28, 844, 1144);
      ctx.strokeStyle = track.color;
      ctx.lineWidth = 3;
      ctx.strokeRect(46, 46, 808, 1108);

      ctx.fillStyle = '#e5ad28';
      ctx.fillRect(46, 46, 808, 130);
      ctx.fillStyle = '#081426';
      ctx.font = '900 34px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('FUTURE MECHANICAL ENGINEER', 450, 102);
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('UNIVERSITY OF PERPETUAL HELP SYSTEM DALTA', 450, 144);

      const logoRadius = 96;
      ctx.save();
      ctx.beginPath();
      ctx.arc(450, 310, logoRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#f2f2f2';
      ctx.fill();
      ctx.clip();
      if (logoReady) {
        ctx.drawImage(logoImg, 450 - logoRadius, 310 - logoRadius, logoRadius * 2, logoRadius * 2);
      }
      ctx.restore();
      ctx.beginPath();
      ctx.arc(450, 310, logoRadius, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#e5ad28';
      ctx.stroke();

      ctx.fillStyle = '#9fb0c7';
      ctx.font = 'bold 21px system-ui, sans-serif';
      ctx.fillText('3D WORKSHOP FINISHER BADGE', 450, 462);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.fillText(visitorName, 450, 526);

      ctx.fillStyle = 'rgba(9, 22, 43, 0.92)';
      ctx.strokeStyle = track.color;
      ctx.lineWidth = 4;
      ctx.fillRect(86, 566, 728, 220);
      ctx.strokeRect(86, 566, 728, 220);

      ctx.fillStyle = track.color;
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText('MATCHED ME CAREER TRACK', 450, 608);
      ctx.fillStyle = '#fde68a';
      ctx.font = '900 38px system-ui, sans-serif';
      ctx.fillText(track.title.toUpperCase(), 450, 658);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '23px system-ui, sans-serif';
      ctx.fillText(track.tagline, 450, 708);
      ctx.fillStyle = '#9fb0c7';
      ctx.font = 'bold 19px system-ui, sans-serif';
      ctx.fillText(track.roles, 450, 756);

      const boxes = [
        { label: 'STEPS CLEARED', val: `${stats.completedLinearCount}/4` },
        { label: 'LATHE ACCURACY', val: `${stats.latheAccuracy || 85}%` },
        { label: 'TIME', val: stats.formattedTime }
      ];
      boxes.forEach((b, i) => {
        const bx = 86 + i * 248;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(203,213,225,0.28)';
        ctx.lineWidth = 2;
        ctx.fillRect(bx, 822, 232, 132);
        ctx.strokeRect(bx, 822, 232, 132);
        ctx.fillStyle = '#9fb0c7';
        ctx.font = 'bold 18px system-ui, sans-serif';
        ctx.fillText(b.label, bx + 116, 862);
        ctx.fillStyle = '#e5ad28';
        ctx.font = '900 42px system-ui, sans-serif';
        ctx.fillText(b.val, bx + 116, 922);
      });

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 21px system-ui, sans-serif';
      ctx.fillText('University of Perpetual Help System DALTA · BS Mechanical Engineering', 450, 1025);
      ctx.fillStyle = '#e5ad28';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`BOOTH CODE: ${stats.completedLinearCount >= PRIZE_GOAL ? stats.prizeCode : 'COMPLETE 4 STEPS AT BOOTH'}`, 450, 1075);
      ctx.fillStyle = '#9fb0c7';
      ctx.font = '18px monospace';
      ctx.fillText(`CORE TOPICS: ${track.subjects.toUpperCase()}`, 450, 1118);
    };

    renderCard();
    nameInput.addEventListener('input', renderCard);

    this.bodyEl.querySelectorAll('#id-track-chips .chip-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedTrack = btn.dataset.track;
        this.bodyEl.querySelectorAll('#id-track-chips .chip-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        sound.playClick();
        renderCard();
      });
    });

    this.bodyEl.querySelector('#id-download-btn').addEventListener('click', () => {
      const link = document.createElement('a');
      link.download = 'UPHSD-Future-Mechanical-Engineer-ID.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      sound.playSuccess();
    });

    this.bodyEl.querySelector('#id-share-btn').addEventListener('click', async () => {
      try {
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        const file = new File([blob], 'UPHSD-ME-ID.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ title: 'My Future Mechanical Engineer ID — UPHSD', files: [file] });
          return;
        }
      } catch {}
      const link = document.createElement('a');
      link.download = 'UPHSD-Future-Mechanical-Engineer-ID.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    });
  }
}
