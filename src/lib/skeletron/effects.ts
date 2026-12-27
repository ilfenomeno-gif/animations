// src/lib/skeletron/effects.ts
import type { SkeletronPower, SkeletronPowerId } from "./gestures";

type Particle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
};

type Ring = {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  life: number;
};

const POWER_COLORS: Record<SkeletronPowerId, string> = {
  ray: "0,255,255",
  shield: "0,180,255",
  shockwave: "255,140,0",
  storm: "180,0,255",
  portal: "0,255,120",
  spin: "255,255,0",
  stomp: "255,0,80",
};

const MAX_PARTICLES = 220;

export class EffectRenderer {
  private particles: Particle[] = [];
  private rings: Ring[] = [];

  spawnPower(power: SkeletronPower, W: number, H: number, mirrored = true) {
    const x = (mirrored ? 1 - power.origin.x : power.origin.x) * W;
    const y = power.origin.y * H;
    const color = POWER_COLORS[power.id];

    switch (power.id) {
      case "ray":
        this.spawnParticles(x, y, Math.round(18 * power.intensity), color, 1.4);
        break;
      case "shield":
        this.spawnParticles(x, y, Math.round(25 * power.intensity), color, 0.8);
        this.rings.push({
          x,
          y,
          r: 12,
          maxR: 140 * power.intensity,
          color,
          life: 1,
        });
        break;
      case "shockwave":
        this.rings.push({
          x,
          y,
          r: 8,
          maxR: 240 * power.intensity,
          color,
          life: 1,
        });
        this.spawnParticles(x, y, 30, color, 1.2);
        break;
      case "storm":
        this.spawnParticles(x, y, Math.round(50 * power.intensity), color, 1.8);
        break;
      case "portal":
        this.spawnParticles(x, y, 32, color, 1.2);
        this.rings.push({
          x,
          y,
          r: 10,
          maxR: 110 * power.intensity,
          color,
          life: 1,
        });
        break;
      case "spin":
        this.spawnParticles(x, y, 20, color, 1.0);
        break;
      case "stomp":
        this.rings.push({
          x,
          y,
          r: 6,
          maxR: 190 * power.intensity,
          color,
          life: 1,
        });
        break;
    }
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    color: string,
    speedScale: number
  ) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (1 + Math.random() * 4.5) * speedScale;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        maxLife: 0.4 + Math.random() * 0.8,
        size: 2.5 + Math.random() * 4.5,
        color,
      });
    }
    if (this.particles.length > MAX_PARTICLES) {
      this.particles.splice(0, this.particles.length - MAX_PARTICLES);
    }
  }

  update(dt: number) {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= 0.96;
      p.vy *= 0.96;
      p.life -= safeDt / p.maxLife;
      if (p.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.r += (r.maxR - r.r) * 0.1;
      r.life -= safeDt * 1.6;
      if (r.life <= 0) this.rings.splice(i, 1);
    }
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (const r of this.rings) {
      const alpha = Math.max(0, r.life);
      const outerR = Math.max(2, r.r);
      const innerR = Math.max(0.5, outerR * 0.7);
      const grad = ctx.createRadialGradient(r.x, r.y, innerR, r.x, r.y, outerR);
      grad.addColorStop(0, `rgba(${r.color},0)`);
      grad.addColorStop(0.6, `rgba(${r.color},${alpha * 0.7})`);
      grad.addColorStop(1, `rgba(${r.color},0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3 + 5 * alpha;
      ctx.beginPath();
      ctx.arc(r.x, r.y, outerR, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.particles) {
      const alpha = Math.max(0, p.life);
      ctx.fillStyle = `rgba(${p.color},${alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size * (0.5 + 0.5 * alpha)), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
