export class LabControls {
  constructor({ canvasContainer, joystickZone, joystickThumb, onTapScene, onInteractKey }) {
    this.canvasContainer = canvasContainer;
    this.joystickZone = joystickZone;
    this.joystickThumb = joystickThumb;
    this.onTapScene = onTapScene;
    this.onInteractKey = onInteractKey;

    this.pos = { x: 0, y: 1.7, z: 6.4 };
    this.yaw = 0;
    this.pitch = -0.04;

    this.joyVec = { x: 0, y: 0 };
    this.joyPointerId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.joyMaxRadius = 36;

    this.lookPointerId = null;
    this.lookLast = { x: 0, y: 0 };
    this.lookStart = { x: 0, y: 0, t: 0 };
    this.lookMoved = false;

    this.keys = new Set();
    this.enabled = false;
    this.glide = null;

    this._bindEvents();
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (!this.enabled) {
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      this.joyPointerId = null;
      this.lookPointerId = null;
      this.keys.clear();
      if (this.joystickThumb) {
        this.joystickThumb.style.transform = 'translate(0px, 0px)';
      }
    }
  }

  reset(pos, yaw = 0, pitch = -0.05) {
    this.pos.x = pos.x;
    this.pos.y = pos.y ?? 1.7;
    this.pos.z = pos.z;
    this.yaw = yaw;
    this.pitch = pitch;
    this.glide = null;
  }

  glideTo(targetPos, targetYaw, targetPitch = -0.08, duration = 0.65) {
    this.glide = {
      startPos: { ...this.pos },
      startYaw: this.yaw,
      startPitch: this.pitch,
      targetPos: { x: targetPos.x, y: targetPos.y ?? 1.7, z: targetPos.z },
      targetYaw,
      targetPitch,
      elapsed: 0,
      duration
    };
  }

  _bindEvents() {
    // Virtual Joystick (independent pointerId)
    this.joystickZone.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      try {
        this.joystickZone.setPointerCapture(e.pointerId);
      } catch {}
      const rect = this.joystickZone.getBoundingClientRect();
      this.joyCenter.x = rect.left + rect.width / 2;
      this.joyCenter.y = rect.top + rect.height / 2;
      this._updateJoystick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      this._updateJoystick(e.clientX, e.clientY);
    });

    const endJoy = (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      this.joystickThumb.style.transform = 'translate(0px, 0px)';
    };
    this.joystickZone.addEventListener('pointerup', endJoy);
    this.joystickZone.addEventListener('pointercancel', endJoy);

    // Drag-to-look + Tap-to-Interact on 3D Canvas
    this.canvasContainer.addEventListener('pointerdown', (e) => {
      if (!this.enabled) return;
      if (e.pointerId === this.joyPointerId) return;
      this.lookPointerId = e.pointerId;
      this.lookLast.x = e.clientX;
      this.lookLast.y = e.clientY;
      this.lookStart.x = e.clientX;
      this.lookStart.y = e.clientY;
      this.lookStart.t = performance.now();
      this.lookMoved = false;
      try {
        this.canvasContainer.setPointerCapture(e.pointerId);
      } catch {}
    });

    this.canvasContainer.addEventListener('pointermove', (e) => {
      if (!this.enabled || e.pointerId !== this.lookPointerId) return;
      const dx = e.clientX - this.lookLast.x;
      const dy = e.clientY - this.lookLast.y;
      this.lookLast.x = e.clientX;
      this.lookLast.y = e.clientY;

      const totalDist = Math.hypot(e.clientX - this.lookStart.x, e.clientY - this.lookStart.y);
      if (totalDist > 9) {
        this.lookMoved = true;
        this.glide = null;
      }

      const sensitivity = e.pointerType === 'touch' ? 0.0044 : 0.0032;
      this.yaw -= dx * sensitivity;
      this.pitch = Math.max(-0.55, Math.min(0.55, this.pitch - dy * sensitivity));
    });

    const endLook = (e) => {
      if (e.pointerId !== this.lookPointerId) return;
      const dt = performance.now() - this.lookStart.t;
      const wasTap = !this.lookMoved && dt < 340;
      this.lookPointerId = null;
      if (wasTap && this.enabled && this.onTapScene) {
        this.onTapScene(e.clientX, e.clientY);
      }
    };
    this.canvasContainer.addEventListener('pointerup', endLook);
    this.canvasContainer.addEventListener('pointercancel', endLook);

    // Desktop keyboard
    window.addEventListener('keydown', (e) => {
      if (!this.enabled) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        this.keys.add(key);
        this.glide = null;
      } else if (key === 'e' || key === ' ') {
        e.preventDefault();
        this.onInteractKey?.();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  _updateJoystick(clientX, clientY) {
    let dx = clientX - this.joyCenter.x;
    let dy = clientY - this.joyCenter.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.joyMaxRadius) {
      dx = (dx / dist) * this.joyMaxRadius;
      dy = (dy / dist) * this.joyMaxRadius;
    }
    this.joystickThumb.style.transform = `translate(${dx}px, ${dy}px)`;
    this.joyVec.x = dx / this.joyMaxRadius;
    this.joyVec.y = dy / this.joyMaxRadius;
    if (Math.abs(this.joyVec.x) > 0.08 || Math.abs(this.joyVec.y) > 0.08) {
      this.glide = null;
    }
  }

  _lerpAngle(a, b, t) {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  }

  update(dt, clampPosition) {
    if (!this.enabled) return;

    if (this.glide) {
      this.glide.elapsed += dt;
      const rawT = Math.min(1, this.glide.elapsed / this.glide.duration);
      const t = 1 - Math.pow(1 - rawT, 3);
      this.pos.x = this.glide.startPos.x + (this.glide.targetPos.x - this.glide.startPos.x) * t;
      this.pos.y = this.glide.startPos.y + (this.glide.targetPos.y - this.glide.startPos.y) * t;
      this.pos.z = this.glide.startPos.z + (this.glide.targetPos.z - this.glide.startPos.z) * t;
      this.yaw = this._lerpAngle(this.glide.startYaw, this.glide.targetYaw, t);
      this.pitch = this.glide.startPitch + (this.glide.targetPitch - this.glide.startPitch) * t;
      if (rawT >= 1) this.glide = null;
      return;
    }

    let forwardInput = -this.joyVec.y;
    let strafeInput = this.joyVec.x;

    if (this.keys.has('w') || this.keys.has('arrowup')) forwardInput += 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) forwardInput -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) strafeInput += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) strafeInput -= 1;

    const len = Math.hypot(forwardInput, strafeInput);
    if (len > 0.05) {
      const clampedLen = Math.min(1, len);
      const fNorm = forwardInput / len;
      const sNorm = strafeInput / len;
      const speed = 5.4 * clampedLen * dt;

      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);

      // Three.js camera looks down -Z when yaw = 0
      const moveX = (-sinY * fNorm + cosY * sNorm) * speed;
      const moveZ = (-cosY * fNorm - sinY * sNorm) * speed;

      const nextX = this.pos.x + moveX;
      const nextZ = this.pos.z + moveZ;
      const clamped = clampPosition ? clampPosition(nextX, nextZ) : { x: nextX, z: nextZ };
      this.pos.x = clamped.x;
      this.pos.z = clamped.z;
    }
  }
}
