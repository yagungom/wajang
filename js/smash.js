// 와장창! — 진짜 물리(Matter.js, vendor/matter)로 블록이 무너지고 굴러다님. 첫 화면과 마지막 장면에서 씀
/* global Matter */
import { sfx } from './audio.js';
import { drawBlock } from './blocks.js';
const { Engine, Bodies, Body, Composite, Events } = window.Matter;
const STEP = 1000 / 60;

export class Smash {
  // x0~x1: 벽 사이, floor: 바닥 높이 (화면 픽셀)
  constructor({ x0, x1, floor, H, quiet = false }) {
    this.H = H; this.floor = floor; this.x0 = x0; this.x1 = x1;
    this.e = Engine.create({ enableSleeping: false });
    this.e.gravity.scale = H * 2.2e-6;
    this.items = []; this.acc = 0; this.quiet = quiet; this.dust = []; this._snd = 0; this.time = 0;
    const T = 400, wall = (x, y, w, h) => Bodies.rectangle(x, y, w, h, { isStatic: true, friction: 0.7 });
    Composite.add(this.e.world, [wall((x0 + x1) / 2, floor + T / 2, x1 - x0 + T * 4, T), wall(x0 - T / 2, floor - H * 3, T, H * 9), wall(x1 + T / 2, floor - H * 3, T, H * 9)]);
    Events.on(this.e, 'collisionStart', (ev) => {
      for (const p of ev.pairs) {
        const v = Math.hypot(p.bodyA.velocity.x - p.bodyB.velocity.x, p.bodyA.velocity.y - p.bodyB.velocity.y) / H * 720;
        if (v < 3) continue;
        for (const b of [p.bodyA, p.bodyB]) if (b.item) b.item.dizzy = this.time + 0.9;
        if (v > 7 && this.dust.length < 40) { const c = p.collision.supports?.[0]; if (c) this.dust.push({ x: c.x, y: c.y, t: 0, s: Math.min(1.6, v / 12) }); }
        if (!this.quiet && this.time - this._snd > 0.035) { this._snd = this.time; sfx.clack(Math.min(1, v / 18)); }
      }
    });
  }

  // 블록 하나 넣기 (가운데 x,y · 크기 w,h 픽셀)
  add(b, x, y, w, h, angle = 0, vel = null) {
    const o = { friction: 0.55, frictionStatic: 0.9, restitution: 0.18, density: 0.001, angle };
    let body;
    if (b.kind === 'roof') { body = Bodies.fromVertices(x, y + h / 6, [[{ x: 0, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }]], o); body.off = -h / 6; }
    else { body = Bodies.rectangle(x, y, w, h, { ...o, chamfer: { radius: h * 0.12 } }); body.off = 0; }
    if (vel) { Body.setVelocity(body, { x: vel.x, y: vel.y }); Body.setAngularVelocity(body, vel.a || 0); }
    const it = { b, w, h, body, dizzy: 0 }; body.item = it;
    Composite.add(this.e.world, body); this.items.push(it);
    return it;
  }

  // (x,y) 에서 팡! 가까운 블록을 밀쳐 냄. 맞은 블록 수를 돌려줌
  hit(x, y, R, power = 1, dx = 0, dy = 0) {
    let n = 0; const k = this.H / 720;
    for (const it of this.items) {
      const p = it.body.position, ax = p.x - x, ay = p.y - y, d = Math.hypot(ax, ay);
      if (d > R) continue;
      n++;
      const f = (1 - d / R * 0.7) * power * k, u = Math.max(d, 1);
      Body.setVelocity(it.body, {
        x: it.body.velocity.x * 0.4 + (ax / u * 13 + dx * 11) * f,
        y: it.body.velocity.y * 0.4 + (ay / u * 9 + dy * 9 - 9) * f,
      });
      Body.setAngularVelocity(it.body, (Math.random() - 0.5) * 0.5 * power);
      it.dizzy = this.time + 1.2;
    }
    return n;
  }

  top() { let y = this.floor; for (const it of this.items) y = Math.min(y, it.body.bounds.min.y); return y; }

  update(dt) {
    this.time += dt; this.acc = Math.min(this.acc + dt * 1000, STEP * 4);
    while (this.acc >= STEP) { Engine.update(this.e, STEP); this.acc -= STEP; }
    for (const d of this.dust) d.t += dt; this.dust = this.dust.filter((d) => d.t < 0.45);
  }

  draw(g, dpr, t) {
    for (const it of this.items) {
      const p = it.body.position;
      g.save(); g.translate(p.x, p.y); g.rotate(it.body.angle); g.translate(0, it.body.off);
      drawBlock(g, it.b, it.w, it.h, { dpr, t, mood: it.dizzy > this.time ? 'dizzy' : 'smile' });
      g.restore();
    }
    for (const d of this.dust) {
      const k = d.t / 0.45, r = this.H * 0.018 * d.s * (0.6 + k);
      g.globalAlpha = (1 - k) * 0.85; g.fillStyle = '#fff';
      for (const [a, b] of [[-1, 0], [1, 0], [0, -0.7]]) { g.beginPath(); g.arc(d.x + a * r * (1 + k), d.y + b * r, r, 0, 7); g.fill(); }
      g.globalAlpha = 1;
    }
  }
}
