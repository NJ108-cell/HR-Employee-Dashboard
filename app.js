// ============================================================
//  app.js — Main Application Controller
// ============================================================

(function () {
  'use strict';

  // ── STATE ─────────────────────────────────────────────────────
  const state = {
    activeModule: 'command',
    filter: 'all',
    simParams: { salary: 5, training: 2, manager: 6, remote: 40, promoYears: 3 },
    costAssumptions: { ...TurnoverAssumptions },
    chartsDrawn: new Set(),
  };

  // ── DOM HELPERS ───────────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => document.querySelectorAll(sel);
  const show = (overlay) => overlay.classList.add('visible');
  const hide = (overlay) => overlay.classList.remove('visible');

  // ── NAVIGATION ────────────────────────────────────────────────
  function initNav() {
    $$('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const mod = item.dataset.module;
        switchModule(mod);
      });
    });

    $$('.drill-btn').forEach(btn => {
      btn.addEventListener('click', () => switchModule(btn.dataset.goto));
    });

    $$('.chip').forEach(chip => {
      chip.addEventListener('click', () => {
        $$('.chip').forEach(c => c.classList.remove('active'));
        chip.classList.add('active');
        state.filter = chip.dataset.filter;
      });
    });

    $('#exportBtn').addEventListener('click', exportReport);
  }

  function switchModule(mod) {
    $$('.nav-item').forEach(i => i.classList.toggle('active', i.dataset.module === mod));
    $$('.module').forEach(m => m.classList.toggle('active', m.id === `module-${mod}`));
    state.activeModule = mod;

    const titles = {
      command: ['Executive Command Center', 'Global Workforce · 15,000 Employees · Live'],
      attrition: ['Attrition Intelligence', '90-Day Risk Scoring · Explainable ML'],
      skills: ['Skill Gap & Capability Map', 'Current vs Projected Demand · 2026–2028'],
      absenteeism: ['Absenteeism Patterns', 'Team Clustering · Seasonal Analysis'],
      dei: ['DEI Intelligence Hub', 'Representation · Equity · Fairness'],
      compensation: ['Compensation Equity Studio', 'Compa-Ratio · Pay Benchmarking'],
      sentiment: ['Sentiment & Culture Analytics', 'eNPS · Happiness · NPS · Themes'],
      simulator: ['What-If Scenario Simulator', 'Executive Workforce Scenario Planning'],
      turnover: ['Turnover Cost Engine', 'Financial Impact · Cost Waterfall'],
    };
    const [title, sub] = titles[mod] || ['Dashboard', ''];
    $('#pageTitle').textContent = title;
    $('#pageSub').textContent = sub;

    if (!state.chartsDrawn.has(mod)) {
      setTimeout(() => {
        renderModule(mod);
        state.chartsDrawn.add(mod);
      }, 50);
    }
  }

  // ── KPI STRIP ─────────────────────────────────────────────────
  function renderKPIStrip() {
    const kpis = [
      { label: 'Total Headcount', value: HRMetrics.headcount.toLocaleString(), delta: '↑ 140 MoM', dir: 'up', color: 'teal' },
      { label: '90-Day Attrition Risk', value: `${(HRMetrics.riskBands.high / HRMetrics.headcount * 100).toFixed(1)}%`, delta: '↑ 1.2pp QoQ', dir: 'down', color: 'coral' },
      { label: 'Avg Engagement', value: `${HRMetrics.avgEngagement}/100`, delta: '↑ 3pts vs Q1', dir: 'up', color: 'green' },
      { label: 'eNPS', value: `+${HRMetrics.eNPS}`, delta: '↑ 9pts QoQ', dir: 'up', color: 'amber' },
      { label: 'Avg Compa-Ratio', value: `${(HRMetrics.avgComparatio * 100).toFixed(0)}%`, delta: '↓ 2pp vs market', dir: 'down', color: 'blue' },
    ];

    $('#kpiStrip').innerHTML = kpis.map(k => `
      <div class="kpi-card ${k.color}">
        <div class="kpi-label">${k.label}</div>
        <div class="kpi-value" style="color:var(--${k.color === 'coral' ? 'coral' : k.color === 'amber' ? 'amber' : k.color === 'green' ? 'green' : k.color === 'blue' ? 'blue' : 'teal'})">${k.value}</div>
        <div class="kpi-delta ${k.dir}">${k.delta}</div>
      </div>
    `).join('');
  }

  // ── DEPARTMENT HEATMAP ────────────────────────────────────────
  function renderDeptHeatmap() {
    const depts = Object.entries(HRMetrics.byDept);
    $('#deptHeatmap').innerHTML = depts.map(([dept, d]) => {
      const risk = d.avgRisk;
      const intensity = Math.round(risk * 255);
      const color = risk > 0.5
        ? `rgba(255, 107, 107, ${0.2 + risk * 0.6})`
        : risk > 0.35
          ? `rgba(245, 166, 35, ${0.2 + risk * 0.6})`
          : `rgba(74, 222, 128, ${0.15 + risk * 0.4})`;
      const textColor = risk > 0.4 ? '#e8eaf0' : '#8892a4';
      return `
        <div class="heatmap-cell" style="background:${color};color:${textColor}" title="${dept}: Risk ${(risk*100).toFixed(0)}%">
          <strong>${(risk * 100).toFixed(0)}%</strong>
          <div class="cell-dept">${dept.slice(0,6)}</div>
        </div>`;
    }).join('');
  }

  // ── SHAP LIST ─────────────────────────────────────────────────
  function renderShapList() {
    const topEmp = HRMetrics.topRiskEmps[0];
    if (!topEmp) return;
    const shap = Analytics.getShapExplanation(topEmp);
    const maxContrib = shap[0].contribution;

    $('#shapList').innerHTML = shap.slice(0, 7).map(s => {
      const pct = (s.contribution / maxContrib * 100).toFixed(0);
      const color = s.contribution > 0.08 ? '#ff6b6b' : s.contribution > 0.04 ? '#f5a623' : '#00d4b4';
      return `
        <div class="shap-item">
          <div class="shap-driver">${s.driver}</div>
          <div class="shap-bar-wrap">
            <div class="shap-bar" style="width:${pct}%;background:${color}"></div>
          </div>
          <div class="shap-val">${(s.contribution * 100).toFixed(0)}%</div>
        </div>`;
    }).join('');
  }

  // ── RISK TABLE ────────────────────────────────────────────────
  function renderRiskTable() {
    const rows = HRMetrics.topRiskEmps;
    $('#riskTableBody').innerHTML = rows.map(e => {
      const riskClass = e.riskScore > 0.65 ? 'risk-high' : e.riskScore > 0.4 ? 'risk-med' : 'risk-low';
      const label = e.riskScore > 0.65 ? 'HIGH' : e.riskScore > 0.4 ? 'MED' : 'LOW';
      return `
        <tr>
          <td style="color:var(--text-primary);font-weight:600">${e.name}</td>
          <td>${e.dept}</td>
          <td style="font-family:var(--font-mono)">${e.tenure.toFixed(1)} yrs</td>
          <td><span class="risk-badge ${riskClass}">${label} ${(e.riskScore * 100).toFixed(0)}%</span></td>
          <td>${e.topDriver}</td>
          <td style="font-family:var(--font-mono);color:var(--coral)">$${(e.estCost/1000).toFixed(0)}K</td>
          <td><button class="drill-btn" style="font-size:11px">Review</button></td>
        </tr>`;
    }).join('');
  }

  // ── SKILL BARS ────────────────────────────────────────────────
  function renderSkillBars() {
    const colors = { Critical: '#ff6b6b', High: '#f5a623', Medium: '#00d4b4' };
    $('#skillBars').innerHTML = SkillsData.critical.map(s => {
      const color = colors[s.priority] || '#00d4b4';
      const gap = s.demand - s.current;
      return `
        <div class="skill-item">
          <div class="skill-name">${s.name}<span>${s.current}% / ${s.demand}%</span></div>
          <div class="skill-track">
            <div class="skill-fill" style="width:${s.current}%;background:${color}"></div>
            <div class="skill-demand" style="width:${s.demand - s.current}%;right:${100-s.demand}%"></div>
          </div>
        </div>`;
    }).join('');
  }

  // ── RESKILL MATRIX ────────────────────────────────────────────
  function renderReskillMatrix() {
    const items = [
      { name: 'ML Ops', urgency: 'Critical', effort: 'High', color: '#ff6b6b22', border: '#ff6b6b44' },
      { name: 'Cloud', urgency: 'Critical', effort: 'Med', color: '#ff6b6b18', border: '#ff6b6b33' },
      { name: 'Security', urgency: 'High', effort: 'High', color: '#f5a62322', border: '#f5a62344' },
      { name: 'DataEng', urgency: 'High', effort: 'Med', color: '#f5a62318', border: '#f5a62333' },
      { name: 'Product', urgency: 'Med', effort: 'Low', color: '#00d4b418', border: '#00d4b433' },
      { name: 'UX Res', urgency: 'Med', effort: 'Low', color: '#00d4b414', border: '#00d4b428' },
      { name: 'Agile', urgency: 'Low', effort: 'Low', color: '#4ade8014', border: '#4ade8028' },
      { name: 'Comms', urgency: 'Low', effort: 'Low', color: '#4ade8010', border: '#4ade8020' },
    ];
    $('#reskillMatrix').innerHTML = items.map(m => `
      <div class="matrix-cell" style="background:${m.color};border:1px solid ${m.border}">
        <div>${m.name}</div>
        <div style="color:#8892a4;font-size:9px;margin-top:3px">${m.urgency}</div>
      </div>`).join('');
  }

  // ── MOBILITY LIST ─────────────────────────────────────────────
  function renderMobilityList() {
    $('#mobilityList').innerHTML = SkillsData.mobilityOpps.map(m => `
      <div class="mobility-item">
        <div class="mob-from">${m.from}</div>
        <span class="mob-arrow">→</span>
        <div class="mob-to">${m.to}</div>
        <div class="mob-count">${m.count} eligible</div>
      </div>`).join('');
  }

  // ── ABS CLUSTER ───────────────────────────────────────────────
  function renderAbsCluster() {
    const colors = { high: '#ff6b6b', medium: '#f5a623', low: '#4ade80' };
    const bgColors = { high: 'rgba(255,107,107,0.12)', medium: 'rgba(245,166,35,0.1)', low: 'rgba(74,222,128,0.08)' };
    $('#absCluster').innerHTML = AbsData.teamClusters.map(c => `
      <div class="cluster-cell" style="background:${bgColors[c.risk]};border:1px solid ${colors[c.risk]}33;color:${colors[c.risk]}">
        <strong>${c.rate}%</strong>
        <div class="cluster-name">${c.team}</div>
      </div>`).join('');
  }

  // ── DEI PYRAMID ───────────────────────────────────────────────
  function renderDEIPyramid() {
    const maxTotal = DEIData.pyramid[0].total;
    $('#deiPyramid').innerHTML = DEIData.pyramid.map(level => {
      const widthPct = Math.round((level.total / maxTotal) * 100);
      const femColor = level.femPct < 25 ? '#ff6b6b' : level.femPct < 35 ? '#f5a623' : '#4ade80';
      return `
        <div class="pyramid-level">
          <div class="pyramid-label">${level.level.split(' ')[0]}</div>
          <div class="pyramid-bar-wrap">
            <div class="pyramid-bar" style="width:${widthPct}%;background:rgba(0,212,180,0.2);border:1px solid rgba(0,212,180,0.3)">
              <span style="font-size:10px;color:#e8eaf0">${level.total.toLocaleString()}</span>
            </div>
          </div>
          <div class="pyramid-pct" style="color:${femColor}">${level.femPct}%F</div>
        </div>`;
    }).join('');
  }

  // ── COMP FLAGS ────────────────────────────────────────────────
  function renderCompFlags() {
    const flags = [
      { name: 'Sarah M. — L5 Engineering', detail: 'Compa-ratio 0.82 · $28K below band midpoint', action: 'Review' },
      { name: '14 Female Engineers · L4', detail: 'Avg compa-ratio 0.88 vs male peers at 0.96', action: 'Audit' },
      { name: 'Support Team · APAC', detail: '18 employees below market 10th percentile', action: 'Flag' },
      { name: 'Data Science · L3–L4', detail: 'Salary compression: $4K spread across 3 levels', action: 'Review' },
    ];
    $('#compFlags').innerHTML = flags.map(f => `
      <div class="flag-item">
        <div class="flag-name">${f.name}</div>
        <div class="flag-detail">${f.detail}</div>
        <div class="flag-action">${f.action} →</div>
      </div>`).join('');
  }

  // ── THEME BUBBLES ─────────────────────────────────────────────
  function renderThemeBubbles() {
    const colors = {
      positive: { bg: 'rgba(74,222,128,0.12)', border: 'rgba(74,222,128,0.4)', text: '#4ade80' },
      negative: { bg: 'rgba(255,107,107,0.12)', border: 'rgba(255,107,107,0.4)', text: '#ff6b6b' },
      neutral: { bg: 'rgba(0,212,180,0.1)', border: 'rgba(0,212,180,0.3)', text: '#00d4b4' },
    };
    $('#themeBubbles').innerHTML = SentimentData.themes.map(t => {
      const c = colors[t.sentiment];
      const size = 80 + t.score * 0.5;
      return `<div class="theme-bubble" style="background:${c.bg};border-color:${c.border};color:${c.text}">
        ${t.label} <span style="opacity:0.7">${t.score}%</span>
      </div>`;
    }).join('');
  }

  // ── ASSUMPTIONS FORM ──────────────────────────────────────────
  function renderAssumptionsForm() {
    const fields = [
      { key: 'replacementMultiplier', label: 'Replacement (× salary)', step: 0.1 },
      { key: 'hiringCost', label: 'Hiring Cost ($)', step: 500 },
      { key: 'onboardingCost', label: 'Onboarding Cost ($)', step: 500 },
      { key: 'rampUpMonths', label: 'Ramp-Up (months)', step: 1 },
    ];
    $('#assumptionsForm').innerHTML = fields.map(f => `
      <div class="assumption-row">
        <div class="assumption-label">${f.label}</div>
        <input class="assumption-input" type="number" step="${f.step}"
          value="${state.costAssumptions[f.key]}"
          data-key="${f.key}" />
      </div>`).join('');

    $$('.assumption-input').forEach(inp => {
      inp.addEventListener('change', () => {
        state.costAssumptions[inp.dataset.key] = +inp.value;
        ChartEngine.waterfallChart('waterfallChart', getTurnoverWaterfallData());
      });
    });
  }

  function getTurnoverWaterfallData() {
    const cost = Analytics.computeTurnoverCost(state.costAssumptions);
    return {
      labels: Object.keys(cost.categories),
      values: Object.values(cost.categories),
      total: cost.total,
    };
  }

  // ── SIMULATOR ─────────────────────────────────────────────────
  function initSimulator() {
    const sliders = [
      { id: 'slSalary', valId: 'vSalary', key: 'salary', fmt: v => `${v}%` },
      { id: 'slTraining', valId: 'vTraining', key: 'training', fmt: v => `$${v}K` },
      { id: 'slManager', valId: 'vManager', key: 'manager', fmt: v => `${v}/10` },
      { id: 'slRemote', valId: 'vRemote', key: 'remote', fmt: v => `${v}%` },
      { id: 'slPromo', valId: 'vPromo', key: 'promoYears', fmt: v => `${v} yrs` },
    ];

    sliders.forEach(s => {
      const el = $(`#${s.id}`);
      const valEl = $(`#${s.valId}`);
      if (!el || !valEl) return;
      el.addEventListener('input', () => {
        state.simParams[s.key] = +el.value;
        valEl.textContent = s.fmt(el.value);
      });
    });

    $('#runSim').addEventListener('click', runSimulation);
  }

  function runSimulation() {
    const result = Analytics.runScenario(state.simParams);
    const deltaSign = result.projectedAttrition < result.baseline ? '↓' : '↑';
    const deltaColor = result.projectedAttrition < result.baseline ? '#4ade80' : '#ff6b6b';

    $('#simAttrition').textContent = `${result.projectedAttrition}%`;
    $('#simAttritionDelta').innerHTML = `<span style="color:${deltaColor}">${deltaSign} ${Math.abs(result.projectedAttrition - result.baseline).toFixed(1)}pp vs baseline</span>`;
    $('#simSavings').textContent = result.savings > 0 ? `$${(result.savings / 1000000).toFixed(1)}M` : '$0';

    $('#insightsList').innerHTML = result.insights.map(ins => `
      <div class="insight-item">
        <span class="ins-icon">${ins.icon}</span>
        <span>${ins.text}</span>
      </div>`).join('');

    ChartEngine.lineChart('simForecastChart', {
      labels: result.years.map(String),
      datasets: [
        {
          label: 'Scenario',
          data: result.forecast,
          color: '#00d4b4',
        },
        {
          label: 'Baseline',
          data: result.years.map((_, i) => Math.round(HRMetrics.headcount * (1 + i * 0.02))),
          color: '#8892a4',
        },
      ],
    });
  }

  // ── ANIMATED COUNTERS ─────────────────────────────────────────
  function animateCounters() {
    $$('.hero-num[data-count]').forEach(el => {
      const target = +el.dataset.count;
      let current = 0;
      const step = target / 40;
      const timer = setInterval(() => {
        current = Math.min(target, current + step);
        el.textContent = Math.round(current).toLocaleString();
        if (current >= target) clearInterval(timer);
      }, 25);
    });
  }

  // ── CHART RENDERING BY MODULE ─────────────────────────────────
  function renderModule(mod) {
    switch (mod) {
      case 'command':
        renderCommandCharts();
        break;
      case 'attrition':
        renderAttritionCharts();
        animateCounters();
        break;
      case 'skills':
        renderSkillsCharts();
        break;
      case 'absenteeism':
        renderAbsCharts();
        break;
      case 'dei':
        renderDEICharts();
        break;
      case 'compensation':
        renderCompCharts();
        break;
      case 'sentiment':
        renderSentimentCharts();
        break;
      case 'turnover':
        renderTurnoverCharts();
        break;
    }
  }

  function renderCommandCharts() {
    const depts = Object.keys(HRMetrics.byDept);
    const riskData = depts.map(d => HRMetrics.byDept[d].avgRisk * 100);
    ChartEngine.barChart('attritionChart', {
      labels: depts.map(d => d.slice(0, 4)),
      datasets: [{ label: 'Risk %', data: riskData, color: '#ff6b6b' }],
    });
    ChartEngine.lineChart('headcountChart', {
      labels: HeadcountTrend.months,
      datasets: [{ label: 'Headcount', data: HeadcountTrend.counts, color: '#00d4b4' }],
    });
    const cost = Analytics.computeTurnoverCost(state.costAssumptions);
    ChartEngine.barChart('costChart', {
      labels: Object.keys(cost.categories),
      datasets: [{ data: Object.values(cost.categories), color: '#f5a623' }],
    });
  }

  function renderAttritionCharts() {
    const depts = Object.keys(HRMetrics.byDept);
    ChartEngine.barChart('riskDeptChart', {
      labels: depts.map(d => d.slice(0, 5)),
      datasets: [
        { label: 'High Risk', data: depts.map(d => HRMetrics.byDept[d].highRisk), color: '#ff6b6b' },
        { label: 'Avg Risk %', data: depts.map(d => +(HRMetrics.byDept[d].avgRisk * 100).toFixed(1)), color: '#f5a623' },
      ],
      grouped: true,
    });
    renderShapList();
    renderRiskTable();
  }

  function renderSkillsCharts() {
    renderSkillBars();
    renderReskillMatrix();
    renderMobilityList();
    ChartEngine.lineChart('skillDemandChart', {
      labels: ['2026', '2026 Q2', '2026 Q3', '2026 Q4', '2027', '2027 Q2', '2027 Q3', '2027 Q4', '2028'],
      datasets: [
        { label: 'ML/AI Demand', data: [42,46,50,55,60,65,70,74,78], color: '#ff6b6b' },
        { label: 'Cloud Demand', data: [55,58,62,65,68,72,76,79,82], color: '#f5a623' },
        { label: 'Data Eng', data: [48,50,53,57,61,65,68,71,74], color: '#00d4b4' },
      ],
    });
  }

  function renderAbsCharts() {
    renderAbsCluster();
    ChartEngine.lineChart('absChart', {
      labels: AbsData.months,
      datasets: [{ label: 'Absence Days', data: AbsData.monthly, color: '#f5a623' }],
    });
    ChartEngine.hbarChart('managerAbsChart', {
      labels: AbsData.managers,
      values: AbsData.managerRates,
      color: '#f5a623',
    });
  }

  function renderDEICharts() {
    renderDEIPyramid();
    const g = HRMetrics.genderDist;
    ChartEngine.donutChart('genderChart', {
      labels: ['Male', 'Female', 'Non-binary'],
      data: [g.Male, g.Female, g['Non-binary']],
      colors: ['#60a5fa', '#f472b6', '#a78bfa'],
    });
    ChartEngine.barChart('payEquityChart', {
      labels: ['Male', 'Female'],
      datasets: [{
        data: [
          +(HRMetrics.payEquityByGender.Male * 100).toFixed(0),
          +(HRMetrics.payEquityByGender.Female * 100).toFixed(0),
        ],
        color: '#60a5fa',
      }],
    });
    ChartEngine.barChart('promoFairnessChart', {
      labels: DEIData.promoFairness.labels,
      datasets: [
        { label: 'Male', data: DEIData.promoFairness.male, color: '#60a5fa' },
        { label: 'Female', data: DEIData.promoFairness.female, color: '#f472b6' },
      ],
      grouped: true,
    });
    ChartEngine.barChart('retentionDemoChart', {
      labels: DEIData.retentionByGroup.labels,
      datasets: [{ data: DEIData.retentionByGroup.retention, color: '#4ade80' }],
    });
  }

  function renderCompCharts() {
    renderCompFlags();
    const compaData = Array.from({ length: 20 }, (_, i) => +(0.7 + i * 0.017).toFixed(2));
    const compaLabels = compaData.map(v => v.toFixed(2));
    ChartEngine.barChart('comparatioChart', {
      labels: compaLabels.filter((_, i) => i % 4 === 0),
      datasets: [{ data: [8, 15, 28, 42, 38, 22] , color: '#00d4b4' }],
    });
    ChartEngine.barChart('benchmarkChart', {
      labels: ['L1','L2','L3','L4','L5','L6','L7'],
      datasets: [
        { label: 'Internal', data: [55, 71, 92, 124, 165, 214, 285], color: '#00d4b4' },
        { label: 'Market P50', data: [58, 74, 97, 131, 174, 222, 295], color: '#8892a4' },
      ],
      grouped: true,
    });
  }

  function renderSentimentCharts() {
    renderThemeBubbles();
    ChartEngine.lineChart('sentimentChart', {
      labels: SentimentData.monthly.map(m => m.month),
      datasets: [
        { label: 'eNPS', data: SentimentData.monthly.map(m => m.eNPS), color: '#00d4b4' },
        { label: 'Happiness', data: SentimentData.monthly.map(m => m.happiness), color: '#f5a623' },
        { label: 'NPS', data: SentimentData.monthly.map(m => m.nps), color: '#4ade80' },
      ],
    });
  }

  function renderTurnoverCharts() {
    renderAssumptionsForm();
    ChartEngine.waterfallChart('waterfallChart', getTurnoverWaterfallData());
  }

  // ── EXPORT ────────────────────────────────────────────────────
  function exportReport() {
    const lines = [
      'HR Intelligence Platform — Executive Report',
      `Generated: ${new Date().toLocaleString()}`,
      '',
      '=== KEY METRICS ===',
      `Headcount: ${HRMetrics.headcount.toLocaleString()}`,
      `Attrition Rate: ${HRMetrics.attritionRate}%`,
      `High-Risk Employees: ${HRMetrics.riskBands.high}`,
      `Avg Engagement: ${HRMetrics.avgEngagement}/100`,
      `eNPS: +${HRMetrics.eNPS}`,
      `Avg Compa-Ratio: ${(HRMetrics.avgComparatio * 100).toFixed(1)}%`,
      `Female Leadership (L5+): ${HRMetrics.leadershipFemPct}%`,
      '',
      '=== DEPARTMENT RISK SUMMARY ===',
      ...Object.entries(HRMetrics.byDept).map(([d, v]) =>
        `${d}: Risk ${(v.avgRisk*100).toFixed(0)}% | High-Risk: ${v.highRisk} | Engagement: ${v.avgEngagement}`
      ),
      '',
      '=== TOP RISK EMPLOYEES (Top 10) ===',
      ...HRMetrics.topRiskEmps.slice(0,10).map(e =>
        `${e.name} | ${e.dept} | Risk: ${(e.riskScore*100).toFixed(0)}% | Driver: ${e.topDriver} | Est. Cost: $${(e.estCost/1000).toFixed(0)}K`
      ),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'hr-executive-report.txt'; a.click();
    URL.revokeObjectURL(url);
  }

  // ── INIT ──────────────────────────────────────────────────────
  function init() {
    initNav();
    renderKPIStrip();
    renderDeptHeatmap();
    renderModule('command');
    state.chartsDrawn.add('command');
    initSimulator();

    // Default simulator result
    setTimeout(() => {
      if ($('#module-simulator').classList.contains('active')) return;
    }, 100);

    // Tooltip
    document.addEventListener('mousemove', (e) => {
      const tt = $('#tooltip');
      if (tt.classList.contains('visible')) {
        tt.style.left = (e.clientX + 12) + 'px';
        tt.style.top = (e.clientY - 28) + 'px';
      }
    });

    // Hide loading overlay
    hide($('#loadingOverlay'));
  }

  // Show brief loading state
  show($('#loadingOverlay'));
  setTimeout(init, 400);

})();
