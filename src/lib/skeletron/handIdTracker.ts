// src/lib/skeletron/handIdTracker.ts
type Track = { id: number; wrist: { x: number; y: number; z: number } };

export class HandIdTracker {
  private tracks: Track[] = [];
  private nextId = 0;
  private maxDist = 0.3; // metri

  assign(wrists: { x: number; y: number; z: number }[]): number[] {
    const assigned: number[] = [];
    const used = new Set<number>();

    wrists.forEach((w) => {
      let best = -1;
      let bestDist = Infinity;
      this.tracks.forEach((t, i) => {
        if (used.has(i)) return;
        const d = Math.hypot(
          w.x - t.wrist.x,
          w.y - t.wrist.y,
          w.z - t.wrist.z
        );
        if (d < bestDist) {
          bestDist = d;
          best = i;
        }
      });

      if (best >= 0 && bestDist < this.maxDist) {
        used.add(best);
        this.tracks[best].wrist = w;
        assigned.push(this.tracks[best].id);
      } else {
        this.tracks.push({ id: this.nextId, wrist: w });
        assigned.push(this.nextId);
        this.nextId++;
      }
    });

    return assigned;
  }
}
