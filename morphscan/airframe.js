import * as THREE from './vendor/three.module.min.js';

export function createFuselageGeometry() {
  const geometry = new THREE.BufferGeometry().copy(new THREE.SphereGeometry(1, 40, 24));
  const positions = geometry.getAttribute('position');

  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index);
    const y = positions.getY(index);
    const z = positions.getZ(index);
    const nose = (z + 1) / 2;
    positions.setXYZ(index, x * (.355 + .142 * nose), .053 + y * (.112 + .031 * nose), z * (.725 + .055 * z));
  }

  geometry.computeVertexNormals();
  return geometry;
}
