/* Toy vehicles. Each is about one unit long, nose toward +z and wheels or keel near y = 0. */
import * as THREE from 'three';

export const paints = { white: new THREE.MeshLambertMaterial(), accent: new THREE.MeshLambertMaterial(), dark: new THREE.MeshLambertMaterial({ color: '#20343a' }), glass: new THREE.MeshLambertMaterial({ color: '#35525b' }), foam: new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5, side: THREE.DoubleSide, depthWrite: false }) };
const P = paints, half = Math.PI / 2;
const kit = () => { const g = new THREE.Group(); return [g, (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = m !== P.foam; g.add(o); return o; }]; };
const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
const slab = (pts, t, b = .004) => new THREE.ExtrudeGeometry(shape(pts), { depth: t, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2 });
/** A side profile given as [z, y], as wide as w. */
const profile = (pts, w, b = .01) => slab(pts, w - 2 * b, b).translate(0, 0, -(w - 2 * b) / 2).rotateY(-half);
/** An outline seen from above given as [x, z], from height y0 to y1. */
const plan = (pts, y0, y1, b = .006) => slab(pts, y1 - y0 - 2 * b, b).rotateX(half).translate(0, y1 - b, 0);
const block = (w, h, l) => new THREE.BoxGeometry(w, h, l);
const wheel = (r, t) => new THREE.CylinderGeometry(r, r, t, 18).rotateZ(half);

function plane() {
  const [g, add] = kit(), body = [[0, -.5], [.018, -.49], [.034, -.4], [.054, -.27], [.062, -.14], [.062, .28], [.056, .37], [.042, .44], [.022, .485], [0, .5]].map(p => new THREE.Vector2(...p));
  add(new THREE.LatheGeometry(body, 28).rotateX(half), P.white);
  for (const s of [1, -1]) {
    const flip = s < 0 ? a => a.map(([x, z]) => [-x, z]).reverse() : a => a;
    add(slab(flip([[.03, .15], [.47, -.13], [.48, -.19], [.44, -.2], [.18, -.07], [.03, -.07]]), .014).rotateX(half), P.white, 0, -.018, 0).rotation.z = s * .1;
    add(slab(flip([[.44, -.1], [.478, -.13], [.488, -.2], [.445, -.205]]), .016).rotateX(half), P.accent, 0, -.0165, 0).rotation.z = s * .1;
    add(slab(flip([[.01, -.36], [.18, -.455], [.18, -.495], [.01, -.46]]), .01).rotateX(half), P.white, 0, .022, 0);
    add(new THREE.CapsuleGeometry(.026, .07, 4, 14).rotateX(half), P.accent, s * .17, -.036, .07);
    add(new THREE.CylinderGeometry(.021, .021, .004, 14).rotateX(half), P.dark, s * .17, -.036, .131);
    add(block(.003, .011, .46), P.dark, s * .0615, .014, .06);
  }
  add(slab([[-.33, .03], [-.45, .2], [-.5, .2], [-.475, .02]], .012).rotateY(-half), P.accent, .006, .012, 0);
  add(new THREE.SphereGeometry(.0445, 16, 8, 0, Math.PI * 2, 0, .9).rotateX(.62), P.dark, 0, .012, .408).scale.set(.9, .62, .92);
  return g;
}
function car() {
  const [g, add] = kit();
  add(profile([[-.48, .1], [-.5, .24], [-.46, .33], [-.1, .36], [.3, .33], [.48, .27], [.5, .1]], .42, .02), P.accent);
  add(profile([[-.36, .34], [-.27, .53], [.08, .54], [.27, .33]], .35, .02), P.glass);
  add(profile([[-.27, .5], [-.25, .56], [.07, .57], [.1, .51]], .33, .015), P.white);
  for (const z of [-.29, .3]) for (const s of [1, -1]) { add(wheel(.105, .07), P.dark, s * .19, .105, z); add(wheel(.05, .076), P.white, s * .19, .105, z); }
  for (const s of [1, -1]) { add(block(.09, .05, .02), P.white, s * .13, .24, .505); add(block(.09, .04, .02), P.dark, s * .13, .25, -.505); }
  return g;
}
const TRAIN = { car: .92, gap: 1.02 };
function engine() {
  const [g, add] = kit(), L = TRAIN.car / 2;
  add(profile([[-L, .08], [-L, .42], [-L + .03, .45], [L - .34, .45], [L - .12, .36], [L, .2], [L, .08]], .32, .025), P.accent);
  add(profile([[L - .33, .4], [L - .29, .435], [L - .13, .345], [L - .19, .31]], .335, .006), P.dark);
  add(block(.333, .075, .42), P.glass, 0, .32, -.14); add(block(.336, .03, TRAIN.car - .2), P.white, 0, .2, -.06); add(block(.24, .09, TRAIN.car - .1), P.dark, 0, .05, 0); return g;
}
function coach() {
  const [g, add] = kit(), L = TRAIN.car / 2;
  add(profile([[-L, .08], [-L, .42], [-L + .03, .45], [L - .03, .45], [L, .42], [L, .08]], .32, .025), P.white);
  for (let i = 0; i < 4; i++) add(block(.333, .085, .13), P.glass, 0, .31, -.3 + i * .2);
  add(block(.336, .035, TRAIN.car - .04), P.accent, 0, .19, 0); add(block(.24, .09, TRAIN.car - .1), P.dark, 0, .05, 0); return g;
}
function ship() {
  const [g, add] = kit(), hull = k => [[0, .5], [.055 * k, .4], [.1 * k, .26], [.115 * k, .05], [.112 * k, -.4], [.09 * k, -.48], [-.09 * k, -.48], [-.112 * k, -.4], [-.115 * k, .05], [-.1 * k, .26], [-.055 * k, .4]].reverse();
  add(plan(hull(.92), -.05, .05), P.accent); add(plan(hull(1), .05, .105), P.white);
  add(block(.17, .05, .56), P.white, 0, .13, -.1); add(block(.172, .018, .54), P.glass, 0, .133, -.1);
  add(block(.15, .045, .42), P.white, 0, .175, -.11); add(block(.152, .016, .4), P.glass, 0, .178, -.11);
  add(block(.12, .04, .16), P.white, 0, .215, .02); add(block(.122, .018, .162), P.dark, 0, .22, .022);
  add(new THREE.CylinderGeometry(.03, .036, .1, 16).rotateX(-.14), P.accent, 0, .245, -.17); add(new THREE.CylinderGeometry(.031, .031, .016, 16).rotateX(-.14), P.dark, 0, .295, -.177);
  const wake = shape([[0, .46], [.15, .1], [.34, -1.05], [.22, -1.1], [.1, -.45], [0, -.72], [-.1, -.45], [-.22, -1.1], [-.34, -1.05], [-.15, .1]]);
  add(new THREE.ShapeGeometry(wake).rotateX(half), P.foam, 0, -.004, 0); return g;
}
/** size: how big next to the airplane. gap: how far apart the pieces follow each other. sink: how low the hull sits. */
export function buildVehicles() {
  return { plane: { size: 1, parts: [plane()] }, car: { size: .56, parts: [car()] }, train: { size: .4, gap: TRAIN.gap, parts: [engine(), coach(), coach(), coach()] }, ship: { size: .95, parts: [ship()], sink: .02 } };
}
