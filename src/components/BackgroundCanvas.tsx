import { useEffect, useRef } from 'react';

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  hue: number;
  targetHue: number;
}

// C++ cyan hue range — fixed, since C++ is the only supported language.
const CPP_HUE_RANGE: [number, number] = [185, 195];

// Decorative background, so it never needs to run at full 60fps — this alone
// roughly halves its CPU cost with no visible difference for slow drift.
const TARGET_FPS = 60;        // 60 on Home so the cursor interaction feels smooth (only ~80 dots, still cheap)
const CALM_FPS = 18;          // while a visualizer is open, leave the CPU to the visualizer

const CONNECT_DIST = 130;
const CONNECT_DIST_SQ = CONNECT_DIST * CONNECT_DIST;

// Cursor interaction (Home only): dots near the pointer are pulled towards it and wired to it with
// glowing lines; a click sends a shockwave outwards. All forces are tiny velocity nudges that fade out again,
// so the field always settles back into its slow idle drift.
const MOUSE_RADIUS = 180;
const PULL = 0.018;           // fraction of the distance to the cursor a dot closes per frame at point-blank range
const MAX_SPEED = 2.4;        // hard cap so a scatter can never fling a dot off-screen for good
const SHOCK_RADIUS = 260;

export default function BackgroundCanvas({ calm = false }: { calm?: boolean }) {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const particles  = useRef<Particle[]>([]);
  const animRef    = useRef<number>(0);
  const targetHues = useRef<[number, number]>(CPP_HUE_RANGE);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    const reduceMotion = typeof window.matchMedia === 'function'
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function initParticles() {
      const [h1, h2] = targetHues.current ?? [185, 195];
      // Capped a bit lower than before (110 -> 80) — the O(n^2) connection
      // check below grows with the square of this number, so trimming it
      // is the single biggest lever on how expensive every frame is.
      const count = Math.min(Math.floor(window.innerWidth * window.innerHeight / 9000), calm ? 28 : 80);
      particles.current = Array.from({ length: count }, (_, idx) => {
        const hue = idx % 2 === 0 ? h1 : h2;
        return {
          x: Math.random() * canvas!.width,
          y: Math.random() * canvas!.height,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          r: Math.random() * 2.5 + 1,
          hue,
          targetHue: hue,
        };
      });
    }

    function resize() {
      canvas!.width  = window.innerWidth;
      canvas!.height = window.innerHeight;
      initParticles();
    }

    // Pointer state — updated by window listeners, read once per frame.
    const mouse = { x: -9999, y: -9999, active: false };
    const interactive = !calm && !reduceMotion;

    function onMove(e: PointerEvent) {
      if (e.pointerType === 'touch' && e.type !== 'pointermove') return;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    }
    function onLeave() { mouse.active = false; }
    function onDown(e: PointerEvent) {
      // shockwave: push every dot within SHOCK_RADIUS directly away from the click
      for (const p of particles.current) {
        const dx = p.x - e.clientX, dy = p.y - e.clientY;
        const d = Math.hypot(dx, dy);
        if (d < SHOCK_RADIUS && d > 1) {
          const f = (1 - d / SHOCK_RADIUS) * 3.2;
          p.vx += (dx / d) * f;
          p.vy += (dy / d) * f;
        }
      }
    }

    function drawFrame() {
      ctx.clearRect(0, 0, canvas!.width, canvas!.height);
      const pts = particles.current;
      const [h1, h2] = targetHues.current ?? [185, 195];

      pts.forEach((p, i) => {
        if (interactive && mouse.active) {
          // dots inside the cursor's reach are drawn towards it — the closer, the stronger —
          // so moving the mouse drags a little cluster of the constellation along with it
          const dx = mouse.x - p.x, dy = mouse.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d < MOUSE_RADIUS && d > 24) {
            const pull = (1 - d / MOUSE_RADIUS) * PULL;
            p.x += dx * pull;
            p.y += dy * pull;
          }
        }
        // slowly bleed any extra speed back to idle drift
        const sp = Math.hypot(p.vx, p.vy);
        if (sp > 0.5) {
          const f = sp > MAX_SPEED ? MAX_SPEED / sp : 0.985;
          p.vx *= f;
          p.vy *= f;
        }
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > canvas!.width)  p.vx *= -1;
        if (p.y < 0 || p.y > canvas!.height) p.vy *= -1;
        p.targetHue = i % 2 === 0 ? h1 : h2;
        const diff = ((p.targetHue - p.hue + 180) % 360) - 180;
        p.hue += diff * 0.015;
      });

      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const distSq = dx * dx + dy * dy;
          // Cheap squared-distance filter first — Math.sqrt only runs for
          // the (much smaller) set of pairs that are actually close enough
          // to draw a line between, instead of on every single pair.
          if (distSq < CONNECT_DIST_SQ) {
            const dist = Math.sqrt(distSq);
            ctx.beginPath();
            ctx.strokeStyle = `hsla(${pts[i].hue},100%,60%,${(1 - dist / CONNECT_DIST) * 0.28})`;
            ctx.lineWidth = 1;
            ctx.moveTo(pts[i].x, pts[i].y);
            ctx.lineTo(pts[j].x, pts[j].y);
            ctx.stroke();
          }
        }
        // cursor → dot wires: cyan fading into the site's purple accent
        let glow = 0;
        if (interactive && mouse.active) {
          const mx = pts[i].x - mouse.x, my = pts[i].y - mouse.y;
          const md = Math.hypot(mx, my);
          if (md < MOUSE_RADIUS) {
            glow = 1 - md / MOUSE_RADIUS;
            const g = ctx.createLinearGradient(mouse.x, mouse.y, pts[i].x, pts[i].y);
            g.addColorStop(0, `rgba(191,90,255,${(glow * 0.9).toFixed(3)})`);   // --ap
            g.addColorStop(1, `rgba(0,245,255,${(glow * 0.8).toFixed(3)})`);    // --ac
            ctx.beginPath();
            ctx.strokeStyle = g;
            ctx.lineWidth = 1;
            ctx.moveTo(mouse.x, mouse.y);
            ctx.lineTo(pts[i].x, pts[i].y);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.fillStyle = glow > 0 ? `hsla(${pts[i].hue},100%,${65 + glow * 20}%,${0.78 + glow * 0.22})` : `hsla(${pts[i].hue},100%,65%,.78)`;
        ctx.arc(pts[i].x, pts[i].y, pts[i].r + glow * 1.4, 0, Math.PI * 2);
        ctx.fill();
      }

      // soft halo around the cursor so you can see it "holds" the constellation
      if (interactive && mouse.active) {
        const h = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, MOUSE_RADIUS);
        h.addColorStop(0, 'rgba(0,245,255,0.07)');
        h.addColorStop(1, 'rgba(0,245,255,0)');
        ctx.fillStyle = h;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, MOUSE_RADIUS, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const FRAME_BUDGET_MS = 1000 / (calm ? CALM_FPS : TARGET_FPS);
    let lastFrameTime = 0;
    function animate(now: number) {
      animRef.current = requestAnimationFrame(animate);
      // Frame-rate throttle: skip work entirely if we're being called faster
      // than TARGET_FPS needs. requestAnimationFrame itself can't be told to
      // run slower, so this is the standard way to cap it.
      if (now - lastFrameTime < FRAME_BUDGET_MS) return;
      lastFrameTime = now;
      drawFrame();
    }

    resize();

    if (reduceMotion) {
      // Respect the user's OS-level motion preference: draw one static
      // frame instead of starting an animation loop at all.
      drawFrame();
    } else {
      animRef.current = requestAnimationFrame(animate);
    }

    // Stop burning CPU on a canvas nobody can see — switching tabs, minimizing
    // the window, or the phone screen locking all fire this.
    function handleVisibility() {
      if (document.hidden) {
        cancelAnimationFrame(animRef.current);
      } else if (!reduceMotion) {
        lastFrameTime = 0;
        animRef.current = requestAnimationFrame(animate);
      }
    }

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', handleVisibility);
    if (interactive) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('pointerdown', onDown, { passive: true });
      document.documentElement.addEventListener('mouseleave', onLeave);
    }
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelAnimationFrame(animRef.current);
    };
  }, [calm]);

  return <canvas ref={canvasRef} id="bgCanvas" />;
}
