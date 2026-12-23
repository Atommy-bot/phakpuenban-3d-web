import * as THREE from 'three';
import { DICE_TEXTURES } from './config.js';
import { profileManager } from './profile.js';
import { soundFX } from './audio.js';

const FACE_DEFS = [
  { normal: new THREE.Vector3(1, 0, 0), value: 2, texIdx: 1 },
  { normal: new THREE.Vector3(-1, 0, 0), value: 5, texIdx: 4 },
  { normal: new THREE.Vector3(0, 1, 0), value: 1, texIdx: 0 },
  { normal: new THREE.Vector3(0, -1, 0), value: 6, texIdx: 5 },
  { normal: new THREE.Vector3(0, 0, 1), value: 3, texIdx: 2 },
  { normal: new THREE.Vector3(0, 0, -1), value: 4, texIdx: 3 },
];

const TARGET_EULER_BY_VALUE = {
  1: new THREE.Euler(0, 0, 0),
  6: new THREE.Euler(Math.PI, 0, 0),
  2: new THREE.Euler(0, 0, Math.PI / 2),
  5: new THREE.Euler(0, 0, -Math.PI / 2),
  3: new THREE.Euler(-Math.PI / 2, 0, 0),
  4: new THREE.Euler(Math.PI / 2, 0, 0),
};

const RAINBOW_TINTS = ['#fda4af', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#d8b4fe'];

export class Dice3D {
  constructor(gameScene) {
    this.gameScene = gameScene;
    this.scene = gameScene.scene;
    this.size = 1.5;
    this.isRolling = false;
    this.isLocked = false;

    const loader = new THREE.TextureLoader();
    this.faceTextures = FACE_DEFS.map((f) => {
      const tex = loader.load(DICE_TEXTURES[f.texIdx]);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    });

    this.materials = this.faceTextures.map(
      (tex) =>
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.32,
          metalness: 0.05,
        })
    );

    const geo = new THREE.BoxGeometry(this.size, this.size, this.size);
    this.mesh = new THREE.Mesh(geo, this.materials);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    this.scene.add(this.mesh);

    this.applySkin(profileManager.getDiceSkinDef());

    this.velocity = new THREE.Vector3();
    this.angVel = new THREE.Vector3();
    this.floorY = 0.44 + this.size / 2;
    this.phase = 'idle';
    this.bounceCount = 0;
    this.totalBounceTime = 0;
    this.rollTimer = 0;
    this.settleTimer = 0;
    this.showTimer = 0;
    this.targetQuat = new THREE.Quaternion();
    this.rolledValue = 1;
    this.resolveRoll = null;
  }

  applySkin(skinDef) {
    if (!skinDef) return;
    this.materials.forEach((mat, idx) => {
      if (skinDef.rainbow) {
        mat.color.set(RAINBOW_TINTS[idx % RAINBOW_TINTS.length]);
        mat.emissive.set('#000000');
        mat.emissiveIntensity = 0;
      } else {
        mat.color.set(skinDef.tint || '#ffffff');
        mat.emissive.set(skinDef.emissive || '#000000');
        mat.emissiveIntensity = skinDef.emissiveIntensity || 0;
      }
      mat.metalness = skinDef.metalness ?? 0.05;
      mat.roughness = skinDef.roughness ?? 0.32;
      mat.needsUpdate = true;
    });
  }

  roll(originPos, forcedValue = null) {
    if (this.phase === 'showing') {
      this.phase = 'idle';
      this.isRolling = false;
    }
    if (this.isRolling || this.isLocked) return Promise.resolve(null);

    return new Promise((resolve) => {
      this.isRolling = true;
      this.resolveRoll = resolve;
      this.phase = 'bouncing';
      this.bounceCount = 0;
      this.totalBounceTime = 0;
      this.rollTimer = 0;
      this.settleTimer = 0;

      this.rolledValue =
        forcedValue != null && forcedValue >= 1 && forcedValue <= 6
          ? forcedValue
          : Math.floor(Math.random() * 6) + 1;

      const toCenter = new THREE.Vector2(-originPos.x, -originPos.z);
      const baseAngle =
        toCenter.length() > 3
          ? Math.atan2(toCenter.y, toCenter.x) + (Math.random() - 0.5) * 1.4
          : Math.random() * Math.PI * 2;
      const horizSpeed = 5.2 + Math.random() * 3.4;

      this.mesh.visible = true;
      this.mesh.position.set(
        originPos.x - Math.cos(baseAngle) * 1.4,
        originPos.y + 3.2,
        originPos.z - Math.sin(baseAngle) * 1.4
      );
      this.mesh.rotation.set(
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2,
        Math.random() * Math.PI * 2
      );

      this.velocity.set(
        Math.cos(baseAngle) * horizSpeed,
        10.2 + Math.random() * 2.8,
        Math.sin(baseAngle) * horizSpeed
      );

      this.angVel.set(
        (Math.random() > 0.5 ? 1 : -1) * (13 + Math.random() * 8),
        (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 7),
        (Math.random() > 0.5 ? 1 : -1) * (13 + Math.random() * 8)
      );

      soundFX.playDiceThrow();
    });
  }

  update(dt) {
    if (this.phase === 'idle') return;

    const clampedDt = Math.min(dt, 0.045);
    const bound = Math.max(16, (this.gameScene.boardHalfExtent || 24) - 1.5);

    if (this.phase === 'bouncing') {
      this.totalBounceTime += clampedDt;
      this.velocity.y -= 32 * clampedDt;
      this.mesh.position.addScaledVector(this.velocity, clampedDt);

      if (this.mesh.position.x > bound || this.mesh.position.x < -bound) {
        this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x, -bound, bound);
        this.velocity.x *= -0.7;
        soundFX.playDiceBounce(0.7, this.bounceCount);
      }
      if (this.mesh.position.z > bound || this.mesh.position.z < -bound) {
        this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z, -bound, bound);
        this.velocity.z *= -0.7;
        soundFX.playDiceBounce(0.7, this.bounceCount);
      }

      this.mesh.rotation.x += this.angVel.x * clampedDt;
      this.mesh.rotation.y += this.angVel.y * clampedDt;
      this.mesh.rotation.z += this.angVel.z * clampedDt;

      if (this.totalBounceTime > 2.2) {
        this.mesh.position.y = this.floorY;
        this.velocity.set(0, 0, 0);
        this.phase = 'rolling';
        this.rollTimer = 0.2;
      } else if (this.mesh.position.y <= this.floorY) {
        this.mesh.position.y = this.floorY;
        const impact = Math.abs(this.velocity.y);
        this.bounceCount++;

        if (impact > 1.45 && this.bounceCount < 6) {
          soundFX.playDiceBounce(Math.min(1.4, impact / 8.5), this.bounceCount);
          const restitution = Math.max(0.42, 0.62 - this.bounceCount * 0.04);
          this.velocity.y = impact * restitution;
          this.velocity.x = this.velocity.x * 0.78 + (Math.random() - 0.5) * 1.9;
          this.velocity.z = this.velocity.z * 0.78 + (Math.random() - 0.5) * 1.9;
          this.angVel.x = this.angVel.x * 0.72 + (Math.random() - 0.5) * 5.5;
          this.angVel.y = this.angVel.y * 0.74 + (Math.random() - 0.5) * 4.5;
          this.angVel.z = this.angVel.z * 0.72 + (Math.random() - 0.5) * 5.5;
        } else {
          soundFX.playDiceBounce(0.35, this.bounceCount);
          this.velocity.y = 0;
          this.phase = 'rolling';
          this.rollTimer = 0;
        }
      }
    } else if (this.phase === 'rolling') {
      this.rollTimer += clampedDt;
      const friction = Math.exp(-5.5 * clampedDt);
      this.velocity.x *= friction;
      this.velocity.z *= friction;
      this.mesh.position.x = THREE.MathUtils.clamp(this.mesh.position.x + this.velocity.x * clampedDt, -bound, bound);
      this.mesh.position.z = THREE.MathUtils.clamp(this.mesh.position.z + this.velocity.z * clampedDt, -bound, bound);

      const speed = Math.hypot(this.velocity.x, this.velocity.z);
      this.mesh.position.y = this.floorY + Math.abs(Math.sin(this.rollTimer * 24)) * Math.min(0.18, speed * 0.04);
      this.angVel.multiplyScalar(Math.exp(-4.8 * clampedDt));
      this.mesh.rotation.x += this.angVel.x * clampedDt;
      this.mesh.rotation.y += this.angVel.y * clampedDt;
      this.mesh.rotation.z += this.angVel.z * clampedDt;

      if (this.rollTimer >= 0.28 || speed < 0.35) {
        this.mesh.position.y = this.floorY;
        const baseEuler = TARGET_EULER_BY_VALUE[this.rolledValue];
        const randomYawQuat = new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 1, 0),
          Math.random() * Math.PI * 2
        );
        const faceQuat = new THREE.Quaternion().setFromEuler(baseEuler);
        this.targetQuat.copy(randomYawQuat).multiply(faceQuat);
        this.phase = 'settling';
        this.settleTimer = 0;
      }
    } else if (this.phase === 'settling') {
      this.settleTimer += clampedDt;
      const t = Math.min(1, this.settleTimer / 0.24);
      this.mesh.quaternion.slerp(this.targetQuat, 1 - Math.exp(-18 * clampedDt));
      if (t >= 1) {
        this.mesh.quaternion.copy(this.targetQuat);
        this.phase = 'showing';
        this.showTimer = 0;
        this.isRolling = false;
        soundFX.playDiceResult();
        if (this.resolveRoll) {
          const cb = this.resolveRoll;
          this.resolveRoll = null;
          cb(this.rolledValue);
        }
      }
    } else if (this.phase === 'showing') {
      this.showTimer += clampedDt;
      if (this.showTimer >= 0.85) {
        this.mesh.visible = false;
        this.phase = 'idle';
        this.isRolling = false;
      }
    }
  }

  hideImmediately() {
    this.mesh.visible = false;
    this.phase = 'idle';
    this.isRolling = false;
    this.isLocked = false;
    this.resolveRoll = null;
  }
}
