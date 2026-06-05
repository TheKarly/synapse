import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';

/**
 * Интерактивный граф знаний на canvas с собственной физикой
 * (отталкивание узлов + пружины на рёбрах + гравитация к центру).
 *
 * Управление:
 *   — тянуть узел: перетаскивание;
 *   — тянуть пустоту: панорамирование;
 *   — колесо: зум;
 *   — клик по узлу: открыть заметку;
 *   — наведение: подсветка соседей.
 */
export default function GraphView({ includeSimilar, activeId, version, onOpen }) {
  const canvasRef = useRef(null);
  const wrapRef = useRef(null);
  const stateRef = useRef(null); // вся изменяемая модель симуляции
  const [loading, setLoading] = useState(true);
  const [empty, setEmpty] = useState(false);

  // Загрузка графа
  useEffect(() => {
    let alive = true;
    setLoading(true);
    api
      .graph(includeSimilar)
      .then((g) => {
        if (!alive) return;
        setEmpty(g.nodes.length === 0);
        initSimulation(g);
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [includeSimilar, version]);

  // Подсветка активной заметки при смене
  useEffect(() => {
    if (stateRef.current) stateRef.current.activeId = activeId;
  }, [activeId]);

  function initSimulation(graph) {
    const wrap = wrapRef.current;
    const W = wrap?.clientWidth || 800;
    const H = wrap?.clientHeight || 600;

    const nodes = graph.nodes.map((n, i) => {
      const angle = (i / graph.nodes.length) * Math.PI * 2;
      return {
        ...n,
        x: W / 2 + Math.cos(angle) * 160 + (Math.random() - 0.5) * 40,
        y: H / 2 + Math.sin(angle) * 160 + (Math.random() - 0.5) * 40,
        vx: 0,
        vy: 0,
        fixed: false,
      };
    });
    const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
    const edges = graph.edges
      .map((e) => ({ ...e, s: byId[e.source], t: byId[e.target] }))
      .filter((e) => e.s && e.t);

    stateRef.current = {
      nodes,
      edges,
      byId,
      cam: { scale: 1, ox: 0, oy: 0 },
      hoverId: null,
      activeId,
      drag: null,
      pan: null,
      W,
      H,
    };
  }

  // Цикл симуляции + отрисовка
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let raf;

    const dpr = window.devicePixelRatio || 1;

    const resize = () => {
      const wrap = wrapRef.current;
      if (!wrap) return;
      const W = wrap.clientWidth;
      const H = wrap.clientHeight;
      canvas.width = W * dpr;
      canvas.height = H * dpr;
      canvas.style.width = W + 'px';
      canvas.style.height = H + 'px';
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (stateRef.current) {
        stateRef.current.W = W;
        stateRef.current.H = H;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    const radius = (n) => 6 + Math.min(n.degree, 8) * 1.6;

    const step = () => {
      const st = stateRef.current;
      if (!st) {
        raf = requestAnimationFrame(step);
        return;
      }
      const { nodes, edges, cam, W, H } = st;

      // --- Физика ---
      const REPEL = 11000;
      const SPRING = 0.016;
      const LEN = 120;
      const GRAVITY = 0.010;
      const DAMP = 0.88;

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (a.fixed) continue;
        // отталкивание
        for (let j = 0; j < nodes.length; j++) {
          if (i === j) continue;
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          let d2 = dx * dx + dy * dy || 0.01;
          const f = REPEL / d2;
          const d = Math.sqrt(d2);
          a.vx += (dx / d) * f * 0.016;
          a.vy += (dy / d) * f * 0.016;
        }
        // гравитация к центру
        a.vx += (W / 2 - a.x) * GRAVITY * 0.05;
        a.vy += (H / 2 - a.y) * GRAVITY * 0.05;
      }
      // пружины на рёбрах
      for (const e of edges) {
        const dx = e.t.x - e.s.x;
        const dy = e.t.y - e.s.y;
        const d = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const force = (d - LEN) * SPRING;
        const fx = (dx / d) * force;
        const fy = (dy / d) * force;
        if (!e.s.fixed) {
          e.s.vx += fx;
          e.s.vy += fy;
        }
        if (!e.t.fixed) {
          e.t.vx -= fx;
          e.t.vy -= fy;
        }
      }
      // интегрирование
      for (const n of nodes) {
        if (n.fixed) continue;
        n.vx *= DAMP;
        n.vy *= DAMP;
        n.x += n.vx;
        n.y += n.vy;
      }

      // --- Отрисовка ---
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      ctx.translate(cam.ox, cam.oy);
      ctx.scale(cam.scale, cam.scale);

      const hovered = st.hoverId;
      const neighbors = new Set();
      if (hovered != null) {
        for (const e of edges) {
          if (e.source === hovered) neighbors.add(e.target);
          if (e.target === hovered) neighbors.add(e.source);
        }
      }

      // рёбра
      for (const e of edges) {
        const active =
          hovered == null || e.source === hovered || e.target === hovered;
        if (e.kind === 'similar') {
          ctx.strokeStyle = active ? 'rgba(168,85,247,0.55)' : 'rgba(168,85,247,0.12)';
          ctx.setLineDash([4, 4]);
        } else {
          ctx.strokeStyle = active ? 'rgba(79,140,255,0.6)' : 'rgba(79,140,255,0.14)';
          ctx.setLineDash([]);
        }
        ctx.lineWidth = e.kind === 'similar' ? 1 : 1.4;
        ctx.beginPath();
        ctx.moveTo(e.s.x, e.s.y);
        ctx.lineTo(e.t.x, e.t.y);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // узлы
      for (const n of nodes) {
        const r = radius(n);
        const isHover = n.id === hovered;
        const isNeighbor = neighbors.has(n.id);
        const isActive = n.id === st.activeId;
        const dim = hovered != null && !isHover && !isNeighbor;

        // свечение для активного/наведённого
        if (isActive || isHover) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, r + 6, 0, Math.PI * 2);
          ctx.fillStyle = isActive ? 'rgba(0,255,136,0.18)' : 'rgba(79,140,255,0.18)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
        // цвет: от синего (мало связей) к изумрудному (много связей)
        const t = Math.min(n.degree / 6, 1);
        const col = mix([79, 140, 255], [0, 255, 136], t);
        ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${dim ? 0.3 : 1})`;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = isActive ? '#00ff88' : 'rgba(255,255,255,0.25)';
        ctx.stroke();

        // подпись
        const showLabel = !dim && (isHover || isActive || isNeighbor || n.degree >= 3 || cam.scale > 1.3);
        if (showLabel) {
          ctx.font = `${isHover || isActive ? '600 ' : ''}12px Inter, sans-serif`;
          ctx.fillStyle = dim ? 'rgba(148,163,184,0.4)' : 'rgba(226,232,240,0.95)';
          ctx.textAlign = 'center';
          ctx.fillText(truncate(n.title, 22), n.x, n.y + r + 13);
        }
      }

      ctx.restore();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);

    // --- Взаимодействие ---
    const toWorld = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const st = stateRef.current;
      return {
        x: (clientX - rect.left - st.cam.ox) / st.cam.scale,
        y: (clientY - rect.top - st.cam.oy) / st.cam.scale,
      };
    };
    const pick = (wx, wy) => {
      const st = stateRef.current;
      for (let i = st.nodes.length - 1; i >= 0; i--) {
        const n = st.nodes[i];
        const r = radius(n) + 4;
        if ((n.x - wx) ** 2 + (n.y - wy) ** 2 <= r * r) return n;
      }
      return null;
    };

    const onDown = (e) => {
      const st = stateRef.current;
      if (!st) return;
      const w = toWorld(e.clientX, e.clientY);
      const node = pick(w.x, w.y);
      if (node) {
        node.fixed = true;
        st.drag = { node, moved: 0, startX: e.clientX, startY: e.clientY };
      } else {
        st.pan = { x: e.clientX, y: e.clientY, ox: st.cam.ox, oy: st.cam.oy };
      }
    };
    const onMove = (e) => {
      const st = stateRef.current;
      if (!st) return;
      if (st.drag) {
        const w = toWorld(e.clientX, e.clientY);
        st.drag.node.x = w.x;
        st.drag.node.y = w.y;
        st.drag.node.vx = 0;
        st.drag.node.vy = 0;
        st.drag.moved +=
          Math.abs(e.clientX - st.drag.startX) + Math.abs(e.clientY - st.drag.startY);
        st.drag.startX = e.clientX;
        st.drag.startY = e.clientY;
      } else if (st.pan) {
        st.cam.ox = st.pan.ox + (e.clientX - st.pan.x);
        st.cam.oy = st.pan.oy + (e.clientY - st.pan.y);
      } else {
        const w = toWorld(e.clientX, e.clientY);
        const node = pick(w.x, w.y);
        st.hoverId = node ? node.id : null;
        canvas.style.cursor = node ? 'pointer' : 'grab';
      }
    };
    const onUp = (e) => {
      const st = stateRef.current;
      if (!st) return;
      if (st.drag) {
        const { node, moved } = st.drag;
        node.fixed = false;
        if (moved < 6) onOpen(node.id); // это был клик, а не перетаскивание
        st.drag = null;
      }
      st.pan = null;
    };
    const onWheel = (e) => {
      e.preventDefault();
      const st = stateRef.current;
      if (!st) return;
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const newScale = Math.min(3, Math.max(0.3, st.cam.scale * factor));
      // зум к точке курсора
      st.cam.ox = mx - (mx - st.cam.ox) * (newScale / st.cam.scale);
      st.cam.oy = my - (my - st.cam.oy) * (newScale / st.cam.scale);
      st.cam.scale = newScale;
    };

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('mousedown', onDown);
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, [onOpen]);

  return (
    <div ref={wrapRef} className="relative h-full w-full overflow-hidden bg-ink">
      {/* фоновая сетка-свечение */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_400px_at_50%_30%,rgba(79,140,255,0.08),transparent)]" />
      <canvas ref={canvasRef} className="block h-full w-full" />

      {loading && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-400">
          Строю граф знаний…
        </div>
      )}
      {empty && !loading && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500">
          Граф пуст — создайте заметки и свяжите их через [[ссылки]]
        </div>
      )}

      {/* Легенда */}
      <div className="absolute bottom-4 left-4 flex flex-col gap-1.5 rounded-xl border border-line bg-card/80 px-3 py-2 text-xs text-slate-400 backdrop-blur">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 bg-electric-blue" /> вики-ссылка
        </span>
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 border-t border-dashed border-grape-500" /> похожие
        </span>
        <span className="mt-1 text-[10px] text-slate-500">
          тяни узлы · колесо — зум · клик — открыть
        </span>
      </div>
    </div>
  );
}

// Линейная интерполяция между двумя RGB-цветами
function mix(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}
