// ============================================================
//  charts.js — Lightweight Canvas Chart Engine
//  Pure vanilla JS, no external chart library needed
// ============================================================

const ChartEngine = (() => {
  const COLORS = {
    teal: '#00d4b4',
    amber: '#f5a623',
    coral: '#ff6b6b',
    green: '#4ade80',
    blue: '#60a5fa',
    purple: '#a78bfa',
    grid: '#1e2430',
    text: '#8892a4',
    bg: '#161920',
  };

  const PALETTE = [COLORS.teal, COLORS.amber, COLORS.coral, COLORS.green, COLORS.blue, COLORS.purple, '#f472b6', '#fb923c'];

  function getCtx(id) {
    const canvas = document.getElementById(id);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = canvas.height * dpr;
    canvas.style.width = rect.width + 'px';
    ctx.scale(dpr, dpr);
    return { ctx, w: rect.width, h: canvas.offsetHeight };
  }

  function drawGrid(ctx, x, y, w, h, steps = 5) {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i <= steps; i++) {
      const yp = y + h - (h / steps) * i;
      ctx.beginPath(); ctx.moveTo(x, yp); ctx.lineTo(x + w, yp); ctx.stroke();
    }
  }

  function labelY(ctx, x, y, w, h, max, steps = 5) {
    ctx.fillStyle = COLORS.text;
    ctx.font = '11px DM Mono, monospace';
    ctx.textAlign = 'right';
    for (let i = 0; i <= steps; i++) {
      const val = (max / steps) * i;
      const yp = y + h - (h / steps) * i;
      ctx.fillText(val >= 1000 ? (val/1000).toFixed(0)+'k' : val.toFixed(0), x - 8, yp + 4);
    }
  }

  // ── LINE CHART ───────────────────────────────────────────────
  function lineChart(id, { labels, datasets, yLabel = '' }) {
    const c = getCtx(id); if (!c) return;
    const { ctx, w, h } = c;
    const pad = { top: 16, right: 16, bottom: 36, left: 52 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    const allVals = datasets.flatMap(d => d.data);
    const maxVal = Math.max(...allVals) * 1.1;

    drawGrid(ctx, pad.left, pad.top, cw, ch);
    labelY(ctx, pad.left, pad.top, cw, ch, maxVal);

    // X labels
    ctx.fillStyle = COLORS.text;
    ctx.font = '11px DM Mono, monospace';
    ctx.textAlign = 'center';
    labels.forEach((l, i) => {
      const x = pad.left + (i / (labels.length - 1)) * cw;
      ctx.fillText(l, x, pad.top + ch + 24);
    });

    datasets.forEach((ds, di) => {
      const color = ds.color || PALETTE[di];
      const pts = ds.data.map((v, i) => ({
        x: pad.left + (i / (ds.data.length - 1)) * cw,
        y: pad.top + ch - (v / maxVal) * ch,
      }));

      // Area fill
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pad.top + ch);
      pts.forEach(p => ctx.lineTo(p.x, p.y));
      ctx.lineTo(pts[pts.length - 1].x, pad.top + ch);
      ctx.closePath();
      ctx.fillStyle = color.replace(')', ', 0.08)').replace('rgb', 'rgba').replace('#', 'rgba(').replace(')', '') || color + '14';
      try {
        const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + ch);
        const hex2rgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
        const [r,g,b] = hex2rgb(color.length === 7 ? color : '#00d4b4');
        grad.addColorStop(0, `rgba(${r},${g},${b},0.18)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0.01)`);
        ctx.fillStyle = grad;
      } catch(e) {}
      ctx.fill();

      // Line
      ctx.beginPath();
      pts.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Dots
      pts.forEach(p => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = COLORS.bg;
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });

    // Legend
    if (datasets.length > 1) {
      let lx = pad.left;
      datasets.forEach((ds, i) => {
        const color = ds.color || PALETTE[i];
        ctx.fillStyle = color;
        ctx.fillRect(lx, h - 12, 16, 4);
        ctx.fillStyle = COLORS.text;
        ctx.font = '11px Syne, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(ds.label || '', lx + 20, h - 8);
        lx += (ds.label || '').length * 7 + 36;
      });
    }
  }

  // ── BAR CHART ────────────────────────────────────────────────
  function barChart(id, { labels, datasets, grouped = false }) {
    const c = getCtx(id); if (!c) return;
    const { ctx, w, h } = c;
    const pad = { top: 16, right: 16, bottom: 40, left: 52 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    const allVals = datasets.flatMap(d => d.data);
    const maxVal = Math.max(...allVals) * 1.15;
    drawGrid(ctx, pad.left, pad.top, cw, ch);
    labelY(ctx, pad.left, pad.top, cw, ch, maxVal);

    const groupW = cw / labels.length;
    const barCount = datasets.length;
    const barW = grouped ? (groupW * 0.8) / barCount : groupW * 0.6;
    const gap = grouped ? barW * 0.1 : 0;

    labels.forEach((l, gi) => {
      const gx = pad.left + gi * groupW;

      datasets.forEach((ds, di) => {
        const color = ds.color || PALETTE[di];
        const val = ds.data[gi];
        const bh = (val / maxVal) * ch;
        const bx = grouped
          ? gx + (groupW - barCount * (barW + gap)) / 2 + di * (barW + gap)
          : gx + (groupW - barW) / 2;
        const by = pad.top + ch - bh;

        // Bar fill with gradient
        try {
          const hex2rgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
          const [r,g,b] = hex2rgb(color.length === 7 ? color : '#00d4b4');
          const grad = ctx.createLinearGradient(0, by, 0, by + bh);
          grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
          grad.addColorStop(1, `rgba(${r},${g},${b},0.4)`);
          ctx.fillStyle = grad;
        } catch(e) { ctx.fillStyle = color; }

        const radius = Math.min(4, barW / 2);
        ctx.beginPath();
        ctx.moveTo(bx + radius, by);
        ctx.lineTo(bx + barW - radius, by);
        ctx.quadraticCurveTo(bx + barW, by, bx + barW, by + radius);
        ctx.lineTo(bx + barW, by + bh);
        ctx.lineTo(bx, by + bh);
        ctx.lineTo(bx, by + radius);
        ctx.quadraticCurveTo(bx, by, bx + radius, by);
        ctx.closePath();
        ctx.fill();
      });

      // X label
      ctx.fillStyle = COLORS.text;
      ctx.font = '11px DM Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(l.length > 8 ? l.slice(0,8) : l, gx + groupW / 2, pad.top + ch + 20);
    });
  }

  // ── DONUT CHART ──────────────────────────────────────────────
  function donutChart(id, { labels, data, colors }) {
    const c = getCtx(id); if (!c) return;
    const { ctx, w, h } = c;
    ctx.clearRect(0, 0, w, h);

    const cx = w / 2, cy = h / 2 - 10;
    const outerR = Math.min(w, h) / 2 - 20;
    const innerR = outerR * 0.58;
    const total = data.reduce((a, b) => a + b, 0);

    let startAngle = -Math.PI / 2;
    data.forEach((val, i) => {
      const slice = (val / total) * Math.PI * 2;
      const color = (colors && colors[i]) || PALETTE[i];

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, startAngle + slice);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      startAngle += slice;
    });

    // Inner hole
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#111318';
    ctx.fill();

    // Center text
    ctx.fillStyle = '#e8eaf0';
    ctx.font = `bold 22px DM Serif Display, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(total.toLocaleString(), cx, cy);

    // Legend
    const legY = h - 28;
    const itemW = w / labels.length;
    labels.forEach((l, i) => {
      const lx = i * itemW + 12;
      ctx.fillStyle = (colors && colors[i]) || PALETTE[i];
      ctx.fillRect(lx, legY, 12, 4);
      ctx.fillStyle = COLORS.text;
      ctx.font = '11px Syne, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${l}: ${((data[i]/total)*100).toFixed(0)}%`, lx + 16, legY + 2);
    });
  }

  // ── WATERFALL CHART ──────────────────────────────────────────
  function waterfallChart(id, { labels, values, total }) {
    const c = getCtx(id); if (!c) return;
    const { ctx, w, h } = c;
    const pad = { top: 20, right: 20, bottom: 50, left: 60 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    const maxVal = total * 1.1;
    drawGrid(ctx, pad.left, pad.top, cw, ch);
    labelY(ctx, pad.left, pad.top, cw, ch, maxVal);

    const barW = (cw / (labels.length + 1)) * 0.65;
    let runningY = 0;

    labels.forEach((l, i) => {
      const bx = pad.left + (i / labels.length) * cw + (cw / labels.length - barW) / 2;
      const val = values[i];
      const bh = (val / maxVal) * ch;
      const by = pad.top + ch - (runningY + val) / maxVal * ch;

      const [r,g,b] = [0, 212, 180];
      try {
        const grad = ctx.createLinearGradient(0, by, 0, by + bh);
        grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0.3)`);
        ctx.fillStyle = grad;
      } catch(e) { ctx.fillStyle = COLORS.teal; }

      ctx.beginPath();
      ctx.roundRect(bx, by, barW, bh, 4);
      ctx.fill();

      // Connector line
      if (i < labels.length - 1) {
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = COLORS.grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(bx + barW, by);
        ctx.lineTo(bx + barW + (cw / labels.length), by);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Value label
      ctx.fillStyle = COLORS.teal;
      ctx.font = 'bold 11px DM Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('$' + (val/1000).toFixed(0)+'K', bx + barW / 2, by - 6);

      // X label
      ctx.fillStyle = COLORS.text;
      ctx.font = '10px Syne, sans-serif';
      ctx.fillText(l, bx + barW / 2, pad.top + ch + 22);

      runningY += val;
    });

    // Total bar
    const tx = pad.left + (labels.length / labels.length) * cw + (cw / labels.length - barW) / 2 - cw/labels.length;
    const tbh = (total / maxVal) * ch;
    const tby = pad.top + ch - tbh;

    const [r2,g2,b2] = [255, 107, 107];
    try {
      const grad2 = ctx.createLinearGradient(0, tby, 0, tby + tbh);
      grad2.addColorStop(0, `rgba(${r2},${g2},${b2},0.9)`);
      grad2.addColorStop(1, `rgba(${r2},${g2},${b2},0.3)`);
      ctx.fillStyle = grad2;
    } catch(e) { ctx.fillStyle = COLORS.coral; }

    const lastX = pad.left + ((labels.length) / (labels.length + 0)) * cw * (labels.length/(labels.length));
    // simplified total
    ctx.fillStyle = COLORS.coral;
    ctx.font = 'bold 12px DM Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Total', pad.left + cw - barW/2, pad.top + ch + 22);
    ctx.fillText('$' + (total/1000000).toFixed(1)+'M', pad.left + cw - barW/2, pad.top + 14);
  }

  // ── HORIZONTAL BAR CHART (for manager comparison) ────────────
  function hbarChart(id, { labels, values, color = COLORS.amber }) {
    const c = getCtx(id); if (!c) return;
    const { ctx, w, h } = c;
    const pad = { top: 8, right: 60, bottom: 8, left: 100 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    ctx.clearRect(0, 0, w, h);

    const maxVal = Math.max(...values) * 1.1;
    const barH = (ch / labels.length) * 0.6;
    const gap = (ch / labels.length) * 0.4;

    labels.forEach((l, i) => {
      const by = pad.top + i * (barH + gap) + gap / 2;
      const bw = (values[i] / maxVal) * cw;

      // Track
      ctx.fillStyle = '#1e2430';
      ctx.beginPath(); ctx.roundRect(pad.left, by, cw, barH, 3); ctx.fill();

      // Bar
      try {
        const hex2rgb = h => [parseInt(h.slice(1,3),16), parseInt(h.slice(3,5),16), parseInt(h.slice(5,7),16)];
        const [r,g,b] = hex2rgb(color.length === 7 ? color : '#f5a623');
        const grad = ctx.createLinearGradient(pad.left, 0, pad.left + bw, 0);
        grad.addColorStop(0, `rgba(${r},${g},${b},0.9)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0.5)`);
        ctx.fillStyle = grad;
      } catch(e) { ctx.fillStyle = color; }
      ctx.beginPath(); ctx.roundRect(pad.left, by, bw, barH, 3); ctx.fill();

      // Label
      ctx.fillStyle = COLORS.text;
      ctx.font = '12px Syne, sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(l, pad.left - 8, by + barH / 2);

      // Value
      ctx.fillStyle = color;
      ctx.font = 'bold 12px DM Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(values[i].toFixed(1) + '%', pad.left + bw + 8, by + barH / 2);
    });
  }

  return { lineChart, barChart, donutChart, waterfallChart, hbarChart, PALETTE, COLORS };
})();
