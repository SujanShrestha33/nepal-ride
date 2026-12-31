// The ignition key, the red engine switch and the starter button: the three small parts the rider turns, tips and presses.
import * as THREE from 'three';
import { lathe, rbox } from './shapes.js';

// Lock barrel with the key in it. Returns the part that turns. flat: the lock faces along z (in a dash) and not upwards.
export function ignition({ add, mat }, parent, [x, y, z], { barrel = true, flat = false, size = 1 } = {}) {
  mat.fob ||= new THREE.MeshStandardMaterial({ color: 0x5a3118, roughness: .7 }); mat.keyhead ||= new THREE.MeshStandardMaterial({ color: 0x131416, roughness: .55 });
  const hold = new THREE.Group(), turn = new THREE.Group(); hold.position.set(x, y, z); hold.scale.setScalar(size); if (flat) hold.rotation.x = Math.PI / 2; parent.add(hold); hold.add(turn);
  if (barrel) { // cast collar, polished ring and a dark face with the two positions cut in
    add(lathe([[.0225, -.022], [.0225, .006], [.021, .009], [.016, .0098], [.0148, .0076], [0, .0076]], 'y', 40), 'black', hold); add(lathe([[.0158, .009], [.0172, .0106], [.0152, .0114], [.0146, .0088]], 'y', 40), 'chrome', hold);
    for (const a of [-1.15, .1]) add(rbox(.0012, .0008, .005, .0003), 'line', hold, [Math.sin(a) * .0118, .0079, Math.cos(a) * .0118], [0, a, 0]);
  }
  add(new THREE.CylinderGeometry(.0092, .0092, .004, 28), 'steel', turn, [0, .0092, 0]); add(rbox(.0025, .02, .0088, .0006), 'steel', turn, [0, .0195, 0]);
  add(rbox(.0068, .024, .0235, .0032), 'keyhead', turn, [0, .038, 0]); for (const e of [-1, 1]) add(rbox(.0008, .0105, .0105, .0004), 'steel', turn, [e * .0035, .037, 0]);
  add(new THREE.TorusGeometry(.0092, .0009, 7, 30), 'steel', turn, [.001, .0535, -.003], [.25, .35, 0]); // ring with a short leather tag lying over the yoke
  add(rbox(.0032, .034, .0145, .0015), 'fob', turn, [.0085, .034, -.0165], [.42, .2, .18]);
  return turn;
}
// Right-hand switches in the frame of the grip: a red rocker on top, the round starter button below it
export function runSwitch({ add }, h) {
  add(rbox(.031, .024, .009, .003), 'black', h, [.092, .0145, -.0265]); const rock = new THREE.Group(); rock.position.set(.092, .0145, -.029); h.add(rock);
  for (const e of [-1, 1]) add(rbox(.0262, .0105, .0085, .0022), 'button', rock, [0, e * .0048, -.0016], [e * .2, 0, 0]); // two halves of one key, tipped away from each other
  add(new THREE.TorusGeometry(.0024, .00045, 6, 20), 'mark', rock, [-.004, -.0052, -.0064], [-.2, 0, 0]); add(rbox(.0008, .0048, .0006, .0002), 'mark', rock, [.0045, -.0052, -.0064], [-.2, 0, 0]);
  add(lathe([[.0088, -.003], [.0088, .003], [.0076, .0042], [.0068, .0034], [0, .0034]], 'y', 26).rotateX(-Math.PI / 2), 'black', h, [.092, -.0105, -.0265]); const push = new THREE.Group(); push.position.set(.092, -.0105, -.0275); h.add(push);
  add(lathe([[.0064, 0], [.0064, .0045], [.0056, .0056], [0, .006]], 'y', 24).rotateX(-Math.PI / 2), 'satin', push); add(new THREE.TorusGeometry(.0026, .00045, 6, 18, 5), 'mark', push, [0, 0, -.0062]);
  return { rock, push };
}
