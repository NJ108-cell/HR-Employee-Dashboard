// ============================================================
//  data.js — Synthetic HR Dataset (15,000 employee simulation)
//  Generates realistic workforce data for the platform
// ============================================================

const HR_DATA = (() => {
  const rand = (min, max) => Math.random() * (max - min) + min;
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const pick = (arr) => arr[randInt(0, arr.length - 1)];
  const gauss = (mean, sd) => {
    let u = 0, v = 0;
    while (!u) u = Math.random();
    while (!v) v = Math.random();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };

  const DEPTS = ['Engineering','Sales','Operations','Marketing','Finance','HR','Product','Data Science','Legal','Support'];
  const LEVELS = ['L1','L2','L3','L4','L5','L6','L7'];
  const GENDERS = ['Male','Female','Non-binary'];
  const ETHNICITIES = ['Asian','Black','Hispanic','White','Other'];
  const WORK_MODES = ['Remote','Hybrid','Onsite'];
  const MANAGERS = Array.from({length: 200}, (_, i) => `MGR-${String(i+1).padStart(3,'0')}`);

  function generateEmployee(id) {
    const dept = pick(DEPTS);
    const level = pick(LEVELS);
    const tenure = Math.max(0.1, gauss(4, 3));
    const gender = Math.random() < 0.46 ? 'Female' : Math.random() < 0.92 ? 'Male' : 'Non-binary';
    const ethnicity = pick(ETHNICITIES);
    const baseSalary = {
      L1: 55000, L2: 70000, L3: 90000, L4: 120000,
      L5: 160000, L6: 210000, L7: 280000
    }[level];

    const performance = Math.min(5, Math.max(1, gauss(3.4, 0.9)));
    const engagement = Math.min(100, Math.max(10, gauss(72, 18)));
    const hoursPerWeek = Math.min(80, Math.max(30, gauss(44, 8)));
    const absenceDays = Math.max(0, gauss(6, 4));
    const timeSincePromo = Math.max(0, gauss(2, 1.5));
    const managerScore = Math.min(10, Math.max(1, gauss(6.5, 1.8)));
    const trainingHours = Math.max(0, gauss(24, 16));
    const projectCount = randInt(1, 6);
    const remoteIntensity = Math.random();
    const lastSurveyScore = Math.min(10, Math.max(1, gauss(6.8, 1.9)));

    // Attrition risk model (logistic-style)
    let riskScore = 0;
    riskScore += (5 - performance) * 0.15;
    riskScore += (100 - engagement) * 0.008;
    riskScore += timeSincePromo * 0.08;
    riskScore += (hoursPerWeek - 40) * 0.01;
    riskScore += (10 - managerScore) * 0.05;
    riskScore += absenceDays * 0.02;
    riskScore += Math.max(0, 5 - tenure) * 0.04;
    if (dept === 'Engineering') riskScore += 0.12;
    if (dept === 'Sales') riskScore += 0.08;
    if (gender === 'Female' && ['L5','L6','L7'].includes(level)) riskScore += 0.06;
    riskScore = Math.min(0.95, Math.max(0.02, riskScore + gauss(0, 0.05)));

    const salary = baseSalary * (1 + gauss(0, 0.15)) * (1 + tenure * 0.03);
    const marketSalary = baseSalary * 1.05;
    const comparatio = salary / marketSalary;

    const attrited = Math.random() < riskScore * 0.25;

    return {
      id,
      dept,
      level,
      tenure: +tenure.toFixed(1),
      gender,
      ethnicity,
      salary: Math.round(salary),
      marketSalary: Math.round(marketSalary),
      comparatio: +comparatio.toFixed(3),
      performance: +performance.toFixed(1),
      engagement: +engagement.toFixed(0),
      hoursPerWeek: +hoursPerWeek.toFixed(0),
      absenceDays: +absenceDays.toFixed(1),
      timeSincePromo: +timeSincePromo.toFixed(1),
      managerScore: +managerScore.toFixed(1),
      trainingHours: +trainingHours.toFixed(0),
      projectCount,
      workMode: pick(WORK_MODES),
      lastSurveyScore: +lastSurveyScore.toFixed(1),
      riskScore: +riskScore.toFixed(3),
      manager: pick(MANAGERS),
      attrited,
      promotionHistory: randInt(0, 4),
    };
  }

  console.time('Dataset generation');
  const employees = Array.from({ length: 15000 }, (_, i) => generateEmployee(i + 1));
  console.timeEnd('Dataset generation');

  return employees;
})();

// ── AGGREGATIONS ─────────────────────────────────────────────

const HRMetrics = (() => {
  const active = HR_DATA.filter(e => !e.attrited);
  const attrited = HR_DATA.filter(e => e.attrited);

  const headcount = active.length;
  const attritionRate = (attrited.length / HR_DATA.length * 100).toFixed(1);

  const byDept = {};
  const depts = ['Engineering','Sales','Operations','Marketing','Finance','HR','Product','Data Science','Legal','Support'];
  depts.forEach(d => {
    const dEmps = active.filter(e => e.dept === d);
    byDept[d] = {
      count: dEmps.length,
      avgRisk: +(dEmps.reduce((s, e) => s + e.riskScore, 0) / dEmps.length).toFixed(3),
      highRisk: dEmps.filter(e => e.riskScore > 0.6).length,
      avgEngagement: +(dEmps.reduce((s, e) => s + e.engagement, 0) / dEmps.length).toFixed(0),
      avgSalary: Math.round(dEmps.reduce((s, e) => s + e.salary, 0) / dEmps.length),
      avgPerformance: +(dEmps.reduce((s, e) => s + e.performance, 0) / dEmps.length).toFixed(2),
      avgAbsence: +(dEmps.reduce((s, e) => s + e.absenceDays, 0) / dEmps.length).toFixed(1),
    };
  });

  const riskBands = {
    high: active.filter(e => e.riskScore > 0.6).length,
    medium: active.filter(e => e.riskScore >= 0.3 && e.riskScore <= 0.6).length,
    low: active.filter(e => e.riskScore < 0.3).length,
  };

  const genderDist = {
    Male: active.filter(e => e.gender === 'Male').length,
    Female: active.filter(e => e.gender === 'Female').length,
    'Non-binary': active.filter(e => e.gender === 'Non-binary').length,
  };

  const leadershipGender = active.filter(e => ['L5','L6','L7'].includes(e.level));
  const leadershipFemale = leadershipGender.filter(e => e.gender === 'Female').length;
  const leadershipFemPct = (leadershipFemale / leadershipGender.length * 100).toFixed(0);

  const payEquityByGender = {
    Male: +(active.filter(e => e.gender === 'Male').reduce((s,e) => s + e.comparatio, 0) / active.filter(e => e.gender === 'Male').length).toFixed(3),
    Female: +(active.filter(e => e.gender === 'Female').reduce((s,e) => s + e.comparatio, 0) / active.filter(e => e.gender === 'Female').length).toFixed(3),
  };

  const avgEngagement = +(active.reduce((s, e) => s + e.engagement, 0) / active.length).toFixed(0);
  const avgSurvey = +(active.reduce((s, e) => s + e.lastSurveyScore, 0) / active.length).toFixed(1);
  const eNPS = Math.round(
    (active.filter(e => e.lastSurveyScore >= 9).length - active.filter(e => e.lastSurveyScore <= 6).length)
    / active.length * 100
  );

  const avgAbsence = +(active.reduce((s, e) => s + e.absenceDays, 0) / active.length).toFixed(1);
  const avgComparatio = +(active.reduce((s, e) => s + e.comparatio, 0) / active.length).toFixed(3);

  // Top risk employees for table
  const topRiskEmps = [...active]
    .sort((a, b) => b.riskScore - a.riskScore)
    .slice(0, 20)
    .map((e, i) => ({
      ...e,
      name: `Employee #${e.id}`,
      topDriver: e.riskScore > 0.7
        ? (e.timeSincePromo > 2.5 ? 'Stagnant Promotion' : e.managerScore < 5 ? 'Low Mgr Score' : 'High Overtime')
        : (e.engagement < 55 ? 'Low Engagement' : 'Salary Gap'),
      estCost: Math.round(e.salary * (0.5 + Math.random() * 0.5)),
    }));

  return {
    headcount, attritionRate, byDept, riskBands,
    genderDist, leadershipFemPct, payEquityByGender,
    avgEngagement, avgSurvey, eNPS, avgAbsence, avgComparatio,
    topRiskEmps, active, attrited,
  };
})();

// ── SKILLS DATA ───────────────────────────────────────────────
const SkillsData = {
  critical: [
    { name: 'Machine Learning / AI', current: 42, demand: 78, priority: 'Critical' },
    { name: 'Cloud Architecture', current: 55, demand: 82, priority: 'Critical' },
    { name: 'Data Engineering', current: 48, demand: 74, priority: 'High' },
    { name: 'Cybersecurity', current: 38, demand: 65, priority: 'High' },
    { name: 'Product Management', current: 61, demand: 75, priority: 'Medium' },
    { name: 'UX Research', current: 44, demand: 58, priority: 'Medium' },
  ],
  mobilityOpps: [
    { from: 'Support Analyst', to: 'Data Analyst', count: 34 },
    { from: 'Sales Rep', to: 'Account Manager', count: 28 },
    { from: 'HR Coordinator', to: 'HRBP', count: 19 },
    { from: 'Junior Dev', to: 'ML Engineer', count: 15 },
    { from: 'Marketing Exec', to: 'Product Manager', count: 12 },
  ],
};

// ── SENTIMENT DATA ────────────────────────────────────────────
const SentimentData = {
  monthly: [
    { month: 'Jun', eNPS: 28, happiness: 70, nps: 44 },
    { month: 'Jul', eNPS: 31, happiness: 71, nps: 45 },
    { month: 'Aug', eNPS: 29, happiness: 69, nps: 43 },
    { month: 'Sep', eNPS: 33, happiness: 72, nps: 47 },
    { month: 'Oct', eNPS: 36, happiness: 73, nps: 49 },
    { month: 'Nov', eNPS: 34, happiness: 72, nps: 48 },
    { month: 'Dec', eNPS: 30, happiness: 68, nps: 44 },
    { month: 'Jan', eNPS: 35, happiness: 73, nps: 50 },
    { month: 'Feb', eNPS: 38, happiness: 74, nps: 51 },
    { month: 'Mar', eNPS: 40, happiness: 75, nps: 53 },
    { month: 'Apr', eNPS: 39, happiness: 74, nps: 52 },
    { month: 'May', eNPS: 42, happiness: 76, nps: 54 },
  ],
  themes: [
    { label: 'Work-Life Balance', score: 62, sentiment: 'negative' },
    { label: 'Career Growth', score: 74, sentiment: 'neutral' },
    { label: 'Manager Support', score: 71, sentiment: 'neutral' },
    { label: 'Compensation', score: 58, sentiment: 'negative' },
    { label: 'Team Culture', score: 82, sentiment: 'positive' },
    { label: 'Innovation', score: 79, sentiment: 'positive' },
    { label: 'DE&I Progress', score: 68, sentiment: 'neutral' },
    { label: 'Leadership Comms', score: 55, sentiment: 'negative' },
  ],
};

// ── ABSENTEEISM DATA ──────────────────────────────────────────
const AbsData = {
  monthly: [5.2, 5.8, 6.1, 7.3, 7.8, 9.2, 8.4, 6.8, 5.9, 6.4, 7.1, 8.3],
  months: ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],
  teamClusters: [
    { team: 'Support EU', rate: 11.2, risk: 'high' },
    { team: 'Sales APAC', rate: 9.8, risk: 'high' },
    { team: 'Ops Night', rate: 8.4, risk: 'medium' },
    { team: 'Engineering', rate: 4.2, risk: 'low' },
    { team: 'Finance', rate: 3.8, risk: 'low' },
    { team: 'HR', rate: 5.1, risk: 'medium' },
  ],
  managers: ['M. Chen','R. Patel','A. Singh','K. Park','L. Santos','J. Williams','S. Okafor'],
  managerRates: [12.4, 9.8, 7.2, 5.9, 5.1, 4.4, 3.2],
};

// ── DEI DATA ─────────────────────────────────────────────────
const DEIData = {
  pyramid: [
    { level: 'IC (L1-L3)', total: 8200, femPct: 44, nonBinPct: 3 },
    { level: 'Senior (L4)', total: 2800, femPct: 39, nonBinPct: 2 },
    { level: 'Lead (L5)', total: 980, femPct: 28, nonBinPct: 2 },
    { level: 'Director (L6)', total: 280, femPct: 22, nonBinPct: 1 },
    { level: 'VP+ (L7)', total: 84, femPct: 19, nonBinPct: 1 },
  ],
  promoFairness: {
    labels: ['Engineering','Sales','Ops','Marketing','Data'],
    male: [8.2, 9.1, 7.8, 8.5, 9.4],
    female: [6.1, 7.2, 7.4, 8.1, 8.8],
  },
  retentionByGroup: {
    labels: ['Asian','Black','Hispanic','White','Other'],
    retention: [91, 85, 87, 92, 89],
  },
};

// ── TURNOVER COST ASSUMPTIONS ─────────────────────────────────
const TurnoverAssumptions = {
  replacementMultiplier: 0.5,  // × salary
  hiringCost: 8000,
  onboardingCost: 3500,
  rampUpMonths: 4,
  productivityLoss: 0.65,
  regrettablePremium: 1.4,
};

// ── HEADCOUNT TREND (12 months) ───────────────────────────────
const HeadcountTrend = {
  months: ['Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May'],
  counts: [14200,14350,14280,14400,14520,14380,14150,14290,14480,14650,14780,14920],
};
