import * as THREE from 'three';

/** A word as wide as the picture, painted on the wall behind the lens. */
export class Word {
  constructor() {
    const c = (this.canvas = document.createElement('canvas'));
    c.width = 2048;
    c.height = 768;
    this.map = new THREE.CanvasTexture(c);
    this.map.anisotropy = 8;
    this.fill = 1;
    this.mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 768 / 2048),
      new THREE.MeshBasicMaterial({
        alphaMap: this.map,
        color: 0xffffff,
        transparent: true,
        toneMapped: false,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = -5;
    this.mesh.visible = false;
  }
  set(text, colour) {
    const c = this.canvas,
      x = c.getContext('2d'),
      font = px => `400 ${px}px "Bebas Neue"`;
    x.fillStyle = '#000';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#fff';
    this.mesh.material.color.set(colour);
    let px = 1000;
    x.font = font(px);
    const m = x.measureText(text).width;
    px = Math.min(1040, (px * 2030) / m);
    x.font = font(px);
    x.textAlign = 'center';
    x.textBaseline = 'alphabetic';
    x.fillText(text, 1024, 384 + px * 0.35);
    this.fill = Math.min(1, ((px / 1000) * m) / 2048);
    this.map.needsUpdate = true; // how much of the plane the letters cover
  }
  /** cam looks down -z from distance d; x slides the word sideways, 1 is one screen */
  place(cam, d, aspect, tall, x, alpha) {
    this.mesh.visible = alpha > 0.01;
    if (!this.mesh.visible) return;
    const Z = 11,
      vw = 2 * (d + Z) * Math.tan((cam.fov * Math.PI) / 360) * aspect;
    const k = (tall ? 0.96 * Math.min(1, 0.8 / aspect) : Math.min(0.96, 1.75 / aspect)) / this.fill;
    this.mesh.scale.setScalar(vw * k);
    this.mesh.position.set(cam.position.x + x * vw, cam.position.y + (tall ? 0.285 / aspect : 0.02) * vw, cam.position.z - d - Z);
    this.mesh.material.opacity = alpha;
  }
}
