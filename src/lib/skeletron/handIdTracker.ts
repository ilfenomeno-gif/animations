// src/lib/skeletron/handIdTracker.ts
type Track = {
  id: number;
  wrist: { x: number; y: number; z: number };
  lastSeenMs: number;
};

export class HandIdTracker {
  private tracks: Track[] = [];
  private nextId = 0;
  // Distanza massima (0.30 m = 30 cm) entro cui associare un polso allo stesso track tra frame consecutivi
  private maxDist = 0.3;
  // Scadenza track non più visti (1500 ms) per evitare accumulo di ID fantasma
  private staleAfterMs = 1500;

  assign(
    wrists: { x: number; y: number; z: number }[],
    nowMs = performance.now()
  ): number[] {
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
        this.tracks[best].lastSeenMs = nowMs;
        assigned.push(this.tracks[best].id);
      } else {
        this.tracks.push({ id: this.nextId, wrist: w, lastSeenMs: nowMs });
        assigned.push(this.nextId);
        this.nextId++;
      }
    });

    // Pulizia dei track scaduti
    this.tracks = this.tracks.filter(
      (t) => nowMs - t.lastSeenMs <= this.staleAfterMs
    );

    return assigned;
  }
}
