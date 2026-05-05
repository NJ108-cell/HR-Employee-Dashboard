// ============================================================
//  analytics.js — ML Simulation & Scenario Engine
// ============================================================

const Analytics = (() => {

  // ── ATTRITION RISK MODEL ─────────────────────────────────────
  // Simulates a trained XGBoost/ensemble model output
  function computeAttritionRisk(employee, adjustments = {}) {
    const {
      salaryBoost = 0,      // 0-1, fraction increase
      managerBoost = 0,     // 0-5, added to managerScore
      trainingBoost = 0,    // hours added
      remoteShift = 0,      // -1 to 1
      promoAccel = 0,       // years removed from timeSincePromo
    } = adjustments;

    const e = { ...employee };

    // Apply adjustments
    e.salary = e.salary * (1 + salaryBoost);
    e.comparatio = e.comparatio * (1 + salaryBoost * 0.8);
    e.managerScore = Math.min(10, e.managerScore + managerBoost);
    e.trainingHours = e.trainingHours + trainingBoost;
    e.timeSincePromo = Math.max(0, e.timeSincePromo - promoAccel);

    // SHAP-style feature contributions (approximate logistic model)
    const features = {
      'Low Engagement':        Math.max(0, (60 - e.engagement) / 60) * 0.22,
      'Stagnant Promotion':    Math.min(1, e.timeSincePromo / 4) * 0.18,
      'Low Manager Score':     Math.max(0, (6 - e.managerScore) / 10) * 0.15,
      'Overtime Burden':       Math.max(0, (e.hoursPerWeek - 42) / 20) * 0.13,
      'Salary Below Market':   Math.max(0, (1 - e.comparatio)) * 0.12,
      'High Absence':          Math.min(1, e.absenceDays / 20) * 0.08,
      'Low Training':          Math.max(0, (20 - e.trainingHours) / 40) * 0.07,
      'Short Tenure':          Math.max(0, (2 - e.tenure) / 2) * 0.05,
    };

    let raw = Object.values(features).reduce((a, b) => a + b, 0);

    // Dept multipliers
    const deptMult = { Engineering: 1.18, Sales: 1.10, Support: 1.12, Operations: 0.95, Finance: 0.90 };
    raw *= (deptMult[e.dept] || 1.0);

    const risk = Math.min(0.95, Math.max(0.02, raw));
    return { risk: +risk.toFixed(3), features };
  }

  // ── SCENARIO SIMULATION ENGINE ────────────────────────────────
  function runScenario({ salary, training, manager, remote, promoYears }) {
    const adjustments = {
      salaryBoost: salary / 100,
      trainingBoost: training * 10,
      managerBoost: Math.max(0, manager - 6),
      remoteShift: (remote - 40) / 100,
      promoAccel: Math.max(0, 3 - promoYears),
    };

    const results = HRMetrics.active.map(e => computeAttritionRisk(e, adjustments));
    const avgRisk = results.reduce((s, r) => s + r.risk, 0) / results.length;
    const baseline = 0.182; // 18.2% baseline attrition

    const projectedAttrition = avgRisk * 0.85; // conversion factor

    // Cost calculation
    const avgSalary = 98000;
    const costPerExit = avgSalary * 0.65;
    const baseCostAnnual = HRMetrics.active.length * baseline * costPerExit;
    const scenarioCost = HRMetrics.active.length * projectedAttrition * costPerExit;
    const savings = baseCostAnnual - scenarioCost;

    // 4-year projection (Monte Carlo simplified)
    const years = [2026, 2027, 2028, 2029];
    const baseHeadcount = HRMetrics.headcount;
    const forecast = years.map((yr, i) => {
      const decay = Math.pow(1 - projectedAttrition, i + 1);
      const hires = baseHeadcount * 0.15 * (1 + i * 0.05);
      return Math.round(baseHeadcount * decay + hires * (i + 1) * 0.8);
    });

    // Insight generation
    const insights = [];
    if (salary >= 8) insights.push({ icon: '💰', text: `+${salary}% salary increase projected to reduce pay-driven exits by ~${Math.round(salary * 3.2)}%` });
    if (training >= 4) insights.push({ icon: '📚', text: `Training investment lifts readiness index by ${Math.round(training * 8)}pts and reduces stagnation exits` });
    if (manager >= 8) insights.push({ icon: '👥', text: `Manager quality at ${manager}/10 correlates with -${Math.round((manager-6)*4)}% team attrition` });
    if (remote <= 20) insights.push({ icon: '🏢', text: 'Strong RTO policy may increase exit risk in Engineering and Data Science teams' });
    if (promoYears <= 2) insights.push({ icon: '⬆', text: `Accelerated promotion pace saves ~$${Math.round(savings * 0.3 / 1000)}K in replacement costs` });
    if (insights.length === 0) insights.push({ icon: '📊', text: 'Baseline scenario — adjust levers to model intervention impact' });

    return {
      projectedAttrition: +(projectedAttrition * 100).toFixed(1),
      baseline: +(baseline * 100).toFixed(1),
      savings: Math.max(0, Math.round(savings)),
      forecast,
      years,
      insights,
      highRiskCount: results.filter(r => r.risk > 0.6).length,
    };
  }

  // ── SHAP EXPLANATION CARD ─────────────────────────────────────
  function getShapExplanation(employee) {
    const { risk, features } = computeAttritionRisk(employee);
    return Object.entries(features)
      .map(([k, v]) => ({ driver: k, contribution: +v.toFixed(4) }))
      .sort((a, b) => b.contribution - a.contribution);
  }

  // ── SKILL GAP SCORING ─────────────────────────────────────────
  function computeSkillGapScore(skill) {
    const gap = skill.demand - skill.current;
    const urgency = gap / skill.demand;
    const reskillCost = gap * 450; // $450 per skill point
    const timeToClose = gap / 8; // months
    return { gap, urgency: +urgency.toFixed(2), reskillCost, timeToClose: +timeToClose.toFixed(0) };
  }

  // ── TURNOVER COST ENGINE ──────────────────────────────────────
  function computeTurnoverCost(assumptions, headcount = HRMetrics.headcount, attritionRate = 0.182) {
    const exits = Math.round(headcount * attritionRate);
    const avgSalary = 98000;
    const replacement = exits * avgSalary * assumptions.replacementMultiplier;
    const hiring = exits * assumptions.hiringCost;
    const onboarding = exits * assumptions.onboardingCost;
    const rampLoss = exits * avgSalary * (assumptions.rampUpMonths / 12) * (1 - assumptions.productivityLoss);
    const total = replacement + hiring + onboarding + rampLoss;
    const regrettable = total * assumptions.regrettablePremium * 0.4;

    return {
      exits,
      categories: {
        'Replacement': Math.round(replacement),
        'Hiring': Math.round(hiring),
        'Onboarding': Math.round(onboarding),
        'Ramp Loss': Math.round(rampLoss),
      },
      total: Math.round(total),
      regrettable: Math.round(regrettable),
      costPerExit: Math.round(total / exits),
    };
  }

  // ── DEI METRICS ───────────────────────────────────────────────
  function computePayEquityGap(genderData) {
    const gap = ((genderData.Male - genderData.Female) / genderData.Male * 100);
    return +gap.toFixed(1);
  }

  return {
    computeAttritionRisk,
    runScenario,
    getShapExplanation,
    computeSkillGapScore,
    computeTurnoverCost,
    computePayEquityGap,
  };
})();
