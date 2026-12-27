/* ============================================================
   BASE · walking through the building
   The guided route, its stops and the floors a person can stand on
   come from tools/bake_walk.py. Used by the homepage story and walk/.
   ============================================================ */
import { THREE } from "./bim.js";

export const EYE = 1.62;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => t * t * (3 - 2 * t);

/* weighted average of neighbours along a list, reach in list steps */
function soften(list, reach) {
  return list.map((_, i) => {
    let sum = 0, weight = 0;
    for (let k = -reach; k <= reach; k++) {
      const w = Math.exp(-4.5 * (k / reach) ** 2);
      sum += list[clamp(i + k, 0, list.length - 1)] * w; weight += w;
    }
    return sum / weight;
  });
}
const near = (angle, to) => angle + Math.round((to - angle) / (2 * Math.PI)) * 2 * Math.PI;   // same heading, closest turn

export class Walk {
  constructor(building) {
    this.b = building;
    const { route, stops, nav } = building.walk;
    this.stops = stops; this.nav = nav; this.route = route;
    this.metres = (route.length - 1) * .25;
    const n = route.length;
    this.y = soften(route.map((p) => p[1]), 5);
    /* heading along the route, turned toward what each stop looks at */
    let last = 0;
    const yaw = route.map((p, i) => {
      const a = route[Math.min(n - 1, i + 5)], b = route[Math.max(0, i - 1)];
      return last = near(Math.atan2(-(a[0] - b[0]), -(a[2] - b[2])), last);
    });
    const pitch = route.map((_, i) => {
      const a = Math.min(n - 1, i + 8), c = Math.max(0, i - 8);
      return Math.atan2(this.y[a] - this.y[c], (a - c) * .25) * .55;
    });
    for (const s of stops) {
      if (!s.look) continue;
      const m = s.at * (n - 1);
      for (let i = Math.max(0, Math.floor(m - 13)); i <= Math.min(n - 1, m + 13); i++) {
        const w = ease(clamp(1.35 * (1 - Math.abs(i - m) / 13))), p = route[i], dx = s.look[0] - p[0], dz = s.look[2] - p[2];
        yaw[i] += (near(Math.atan2(-dx, -dz), yaw[i]) - yaw[i]) * w;
        pitch[i] += (Math.atan2(s.look[1] - p[1] - EYE, Math.hypot(dx, dz)) - pitch[i]) * w;
      }
    }
    for (let i = 1; i < n; i++) yaw[i] = near(yaw[i], yaw[i - 1]);
    this.yaw = soften(yaw, 9); this.pitch = soften(pitch, 7);
  }

  /* eye position and heading at a share of the route, 0..1 */
  at(t) {
    const x = clamp(t) * (this.route.length - 1), i = Math.min(this.route.length - 2, Math.floor(x)), f = x - i;
    const mix = (list) => list[i] + (list[i + 1] - list[i]) * f, a = this.route[i], b = this.route[i + 1];
    return { x: a[0] + (b[0] - a[0]) * f, y: mix(this.y), z: a[2] + (b[2] - a[2]) * f, yaw: mix(this.yaw), pitch: mix(this.pitch) };
  }

  /* nearest stop, for captions */
  stop(t) { return this.stops.reduce((a, s) => (Math.abs(s.at - t) < Math.abs(a.at - t) ? s : a)); }

  place(camera, p) {
    camera.position.set(p.x, p.y + EYE, p.z);
    camera.quaternion.setFromEuler(new THREE.Euler(p.pitch, p.yaw, 0, "YXZ"));
  }

  /* upright phones need a taller view to keep the room in frame */
  fov(aspect) { return aspect < 1 ? 74 : 60; }

  /* the eye opens up indoors */
  exposure(eye) { return 1.2 / (.055 + this.b.brightness(eye)); }

  /* floor height under a point that can be stepped onto from height y, or null */
  floor(x, z, y) {
    const { size: [w, d, layers], origin, cell, floor } = this.nav;
    const i = Math.floor((x - origin[0]) / cell), k = Math.floor((z - origin[2]) / cell);
    if (i < 0 || k < 0 || i >= w || k >= d) return null;
    let best = null;
    for (let l = 0; l < layers; l++) {
      const v = floor[i + w * (k + d * l)];
      if (!v) continue;
      const h = origin[1] + v * cell;
      if (Math.abs(h - y) < .45 && (best === null || Math.abs(h - y) < Math.abs(best - y))) best = h;
    }
    return best;
  }

  /* one step of a free walk, sliding along walls */
  move(p, dx, dz) {
    const parts = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .08));
    for (let n = 0; n < parts; n++) {
      for (const [ax, az] of [[dx / parts, dz / parts], [dx / parts, 0], [0, dz / parts]]) {
        const h = this.floor(p.x + ax, p.z + az, p.ground);
        if (h === null) continue;
        p.x += ax; p.z += az; p.ground = h;
        break;
      }
    }
  }
}
