/**
 * Fast spatial-hash collision grid for large 1,200x1,200 m open worlds.
 * Resolves circle-vs-circle collisions against thousands of static landmarks,
 * buildings, boulders, and props in O(1) time per frame (zero BVH build lag!).
 */
export class SpatialColliderGrid {
  /**
   * @param {number} [cellSize=24]
   * @param {number} [halfExtent=600]
   */
  constructor(cellSize = 24, halfExtent = 600) {
    this.cellSize = cellSize;
    this.halfExtent = halfExtent;
    this.buckets = new Map();
    this.count = 0;
  }

  _key(cx, cz) {
    return `${cx},${cz}`;
  }

  /**
   * Register a static circular collider.
   * @param {number} x
   * @param {number} z
   * @param {number} radius
   */
  addCircle(x, z, radius) {
    if (!Number.isFinite(x) || !Number.isFinite(z) || !(radius > 0)) return;
    const minX = Math.floor((x - radius) / this.cellSize);
    const maxX = Math.floor((x + radius) / this.cellSize);
    const minZ = Math.floor((z - radius) / this.cellSize);
    const maxZ = Math.floor((z + radius) / this.cellSize);
    const entry = { x, z, radius };

    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        const key = this._key(cx, cz);
        let list = this.buckets.get(key);
        if (!list) {
          list = [];
          this.buckets.set(key, list);
        }
        list.push(entry);
      }
    }
    this.count += 1;
  }

  /**
   * Push player cleanly out of any overlapping colliders and clamp to world bounds.
   * @param {number} x
   * @param {number} z
   * @param {number} playerRadius
   * @returns {{ x: number, z: number }}
   */
  resolve(x, z, playerRadius = 0.55) {
    let nx = x;
    let nz = z;

    const minX = Math.floor((nx - playerRadius - 2) / this.cellSize);
    const maxX = Math.floor((nx + playerRadius + 2) / this.cellSize);
    const minZ = Math.floor((nz - playerRadius - 2) / this.cellSize);
    const maxZ = Math.floor((nz + playerRadius + 2) / this.cellSize);

    const seen = new Set();
    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        const list = this.buckets.get(this._key(cx, cz));
        if (!list) continue;
        for (const col of list) {
          if (seen.has(col)) continue;
          seen.add(col);
          const dx = nx - col.x;
          const dz = nz - col.z;
          const minDist = playerRadius + col.radius;
          const distSq = dx * dx + dz * dz;
          if (distSq < minDist * minDist) {
            const dist = Math.sqrt(distSq);
            if (dist < 1e-4) {
              nx += minDist;
            } else {
              const push = minDist - dist;
              nx += (dx / dist) * push;
              nz += (dz / dist) * push;
            }
          }
        }
      }
    }

    const limit = Math.max(10, this.halfExtent - playerRadius - 12);
    if (nx < -limit) nx = -limit;
    if (nx > limit) nx = limit;
    if (nz < -limit) nz = -limit;
    if (nz > limit) nz = limit;

    return { x: nx, z: nz };
  }

  /**
   * Check whether a position sits comfortably away from obstacles (used for prop scattering).
   * @param {number} x
   * @param {number} z
   * @param {number} clearance
   * @returns {boolean}
   */
  isClear(x, z, clearance = 1.5) {
    const minX = Math.floor((x - clearance) / this.cellSize);
    const maxX = Math.floor((x + clearance) / this.cellSize);
    const minZ = Math.floor((z - clearance) / this.cellSize);
    const maxZ = Math.floor((z + clearance) / this.cellSize);

    for (let cx = minX; cx <= maxX; cx += 1) {
      for (let cz = minZ; cz <= maxZ; cz += 1) {
        const list = this.buckets.get(this._key(cx, cz));
        if (!list) continue;
        for (const col of list) {
          const minDist = clearance + col.radius;
          const dx = x - col.x;
          const dz = z - col.z;
          if (dx * dx + dz * dz < minDist * minDist) return false;
        }
      }
    }
    return true;
  }

  clear() {
    this.buckets.clear();
    this.count = 0;
  }
}
