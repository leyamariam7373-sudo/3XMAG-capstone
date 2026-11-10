/**
 * 3XMAG Priority Sorting Engine
 * 
 * Rules:
 * 1. Primary Factor: Longest timeline first.
 *    - "Under 1 month" -> 1
 *    - "1–3 months" -> 3
 *    - "3–6 months" -> 6
 *    - "6+ months" / "6-12 Months" -> 12
 * 
 * 2. Secondary Factor: Highest budget available.
 *    - "$10k–$30k" -> $30,000
 *    - "$25,000 – $50,000" -> $50,000
 *    - "$30k–$100k" / "$50,000 – $100,000" -> $100,000
 *    - "$100k+" / "$100,000 – $250,000" -> $200,000 / $250,000
 */

export function parseTimelineMonths(timelineStr) {
  if (!timelineStr || typeof timelineStr !== 'string') return 0;
  const str = timelineStr.toLowerCase().replace(/[\u2013\u2014]/g, '-').trim();

  if (str.includes('under 1') || str.includes('within 1') || str.includes('immediate')) return 1;
  if (str.includes('1-3') || str.includes('1 - 3')) return 3;
  if (str.includes('3-6') || str.includes('3 - 6')) return 6;
  if (str.includes('6-12') || str.includes('6 - 12') || str.includes('6+') || str.includes('12+')) return 12;
  
  const numbers = str.match(/\d+/g);
  if (numbers && numbers.length > 0) {
    const maxNum = Math.max(...numbers.map(Number));
    if (str.includes('year')) return maxNum * 12;
    return maxNum;
  }
  return 0;
}

export function parseBudgetMax(budgetStr) {
  if (!budgetStr || typeof budgetStr !== 'string') return 0;
  const str = budgetStr.toLowerCase().replace(/,/g, '').replace(/[\u2013\u2014]/g, '-').trim();

  if (str.includes('250000+') || str.includes('250k+')) return 250000;
  if (str.includes('100k+') || str.includes('100000+')) return 200000;
  if (str.includes('100000 - 250000') || str.includes('100000-250000') || str.includes('100k-250k')) return 250000;
  if (str.includes('50000 - 100000') || str.includes('50000-100000') || str.includes('30k-100k')) return 100000;
  if (str.includes('25000 - 50000') || str.includes('25000-50000') || str.includes('10k-30k')) return 50000;
  if (str.includes('under 25000') || str.includes('under 25k') || str.includes('under $25,000')) return 25000;

  const matches = str.match(/\$?\s*(\d+)(k|m)?/g);
  if (matches && matches.length > 0) {
    let maxVal = 0;
    for (const m of matches) {
      const isM = m.includes('m');
      const isK = m.includes('k');
      const num = parseFloat(m.replace(/[^0-9.]/g, ''));
      let val = num;
      if (isM) val *= 1000000;
      else if (isK) val *= 1000;
      if (val > maxVal) maxVal = val;
    }
    return maxVal;
  }
  return 0;
}

export function getPriorityScore(item) {
  const timelineMonths = item.timelineMonths || parseTimelineMonths(item.timeline);
  const budgetMax = item.budgetMax || parseBudgetMax(item.budget || item.budgetRange);

  // Score weight: timeline months (scaled by 1,000,000 to strictly prioritize timeline first) + budget
  const score = (timelineMonths * 1000000) + budgetMax;

  let tier = 'STANDARD';
  let tierLabel = 'Standard';
  let badgeColor = '#64748B'; // slate-500
  let badgeClass = 'p-badge-gray';

  if (score >= 6000000 || (timelineMonths >= 6 && budgetMax >= 50000) || budgetMax >= 100000) {
    tier = 'HIGH';
    tierLabel = 'High Priority';
    badgeColor = '#DC2626'; // Red
    badgeClass = 'p-badge-red';
  } else if (score >= 3000000 || timelineMonths >= 3 || budgetMax >= 30000) {
    tier = 'MEDIUM';
    tierLabel = 'Medium Priority';
    badgeColor = '#D97706'; // Amber
    badgeClass = 'p-badge-amber';
  } else {
    tier = 'STANDARD';
    tierLabel = 'Standard';
    badgeColor = '#2563EB'; // Blue
    badgeClass = 'p-badge-blue';
  }

  return {
    score,
    timelineMonths,
    budgetMax,
    tier,
    tierLabel,
    badgeColor,
    badgeClass,
  };
}
