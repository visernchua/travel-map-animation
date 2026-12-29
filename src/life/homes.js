/* The little house that marks a home on the globe. */
import { G, THREE, TOP, V, pinHeight } from '../globe.js';
let parts = null;
function build(C) {
  const mat = (color, more = {}) => Object.assign(new THREE.MeshLambertMaterial({ color, ...more }), { keep: true }), wall = mat(C.wall, { emissive: C.wall, emissiveIntensity: .3 }), roof = mat(C.roof), dark = mat(C.dark), lit = mat(C.lit, { emissive: C.lit, emissiveIntensity: .45 });
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z), tri = (w, h, d, y) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, y, -d / 2); };
  const slab = side => new THREE.BoxGeometry(.9, .13, 1.16).translate(side * .33, 0, 0).applyMatrix4(new THREE.Matrix4().makeRotationZ(-side * .72)).translate(side * .06, 1.13, 0);
  return [[box(1, .74, .92, 0, .37, 0), wall], [tri(1, .46, .92, .74), wall], [slab(1), roof], [slab(-1), roof], [box(.17, .42, .2, .3, 1.2, -.18), wall], [box(.25, .43, .04, -.2, .215, .465), dark], [box(.27, .27, .04, .23, .45, .465), lit], [box(.04, .27, .3, .505, .42, 0), lit]];
}
// Several homes in one place stand like a small village: across, down (in house widths).
const YARD = [[0, 0], [1.3, .08], [.66, -.98], [-.66, -.98], [-1.3, .08], [1.96, -.9], [-1.96, -.9], [0, -1.98], [1.3, -1.9], [-1.3, -1.9]];
/** One house standing at a city; slot 1, 2, ... stand beside the first one there. set(d, on, hop): call after aim(). head(): the point above its roof. */
export function makeHome(p, slot, group, C) {
  parts ??= build(C); const g = new THREE.Group(); for (const [geo, m] of parts) { const x = new THREE.Mesh(geo, m); x.castShadow = true; g.add(x); } group.add(g);
  const at = new V(), up = new V(), side = new V(), front = new V(), M = new THREE.Matrix4(), turn = new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), -.5), yard = YARD[slot % YARD.length]; let size = .02;
  return { g, set(d, on, hop = 0) {
    size = pinHeight(d) * .98; g.visible = on > .01; const cam = G.cam, right = new V(1, 0, 0).applyQuaternion(cam.quaternion), top = new V(0, 1, 0).applyQuaternion(cam.quaternion);
    at.copy(p).multiplyScalar(TOP - .0006).addScaledVector(right, yard[0] * size).addScaledVector(top, yard[1] * size); front.copy(cam.position).sub(at).normalize(); up.copy(p).multiplyScalar(.45).addScaledVector(top, .95).addScaledVector(front, .3).normalize();
    front.addScaledVector(up, -front.dot(up)).normalize(); side.copy(up).cross(front); g.position.copy(at).addScaledVector(up, hop * size * .5); g.quaternion.setFromRotationMatrix(M.makeBasis(side, up, front)).multiply(turn); g.scale.set(size, size * Math.max(.01, on), size);
  }, head: () => g.position.clone().addScaledVector(up, size * 1.55), foot: () => at.clone(), size: () => size };
}
