/* Tiffany's City: Live Urban Economics & Real Estate Simulation Engine
 * Grounded in:
 * - DiPasquale & Wheaton (1996, MIT): 4-quadrant stock-flow equilibrium & user-cost cap rate
 * - Waddell (2003, UC Berkeley UrbanSim): spatial hedonic distance-decay pricing
 * - Glaeser, Gyourko & Saks (2005, Harvard/Stanford): housing supply elasticity multiplier
 * - Schelling (1969/1971): neighborhood preference sorting across NPC cohorts
 * - Geanakoplos, Axtell & Farmer (2012): mortgage rate leverage sensitivity
 */
(function (global) {
  'use strict';

  const ARCHETYPES = [
    { id: 'students', label: 'Students / Grads', wPark: 0.25, wBeach: 0.15, wJobs: 0.5, wQuiet: 0.1, wPrice: 0.65 },
    { id: 'tech', label: 'Remote Tech Workers', wPark: 0.35, wBeach: 0.45, wJobs: 0.25, wQuiet: 0.3, wPrice: 0.2 },
    { id: 'families', label: 'Families', wPark: 0.6, wBeach: 0.25, wJobs: 0.2, wQuiet: 0.75, wPrice: 0.35 },
    { id: 'developers', label: 'Developers / Investors', wPark: 0.2, wBeach: 0.35, wJobs: 0.7, wQuiet: 0.05, wPrice: 0.25 },
    { id: 'retirees', label: 'Retirees / Downsizers', wPark: 0.55, wBeach: 0.5, wJobs: 0.05, wQuiet: 0.8, wPrice: 0.3 },
    { id: 'retail', label: 'Local Retail Founders', wPark: 0.4, wBeach: 0.35, wJobs: 0.65, wQuiet: 0.0, wPrice: 0.4 },
  ];

  const state = {
    demandIndex: 1.0,       // 0.70 to 1.40
    interestRate: 0.055,    // 3.5% to 8.5%
    supplyElasticity: 0.45, // 0.15 (strict zoning) to 0.90 (flexible)
    tickPhase: 0,
    cityData: null,
    valuations: new Map(),
  };

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function plotCenter(p) {
    return { x: p.gx + p.w * 0.5, y: p.gy + p.h * 0.5 };
  }

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  function estSqft(p) {
    const base = p.w * p.h * 920;
    if (p.style === 'skyscraper') return Math.round(base * 4.8);
    if (p.style === 'tower') return Math.round(base * 2.9);
    if (p.style === 'pavilion') return Math.round(base * 1.4);
    if (p.status === 'empty') return Math.round(p.w * p.h * 1100);
    return Math.round(base);
  }

  function computePlotValuation(plot, data, waveOffset) {
    const parks = (data.grid && data.grid.parks) || [];
    const roadMaxCol = data.grid && data.grid.roadCols ? Math.max(...data.grid.roadCols) : 40;
    const c = plotCenter(plot);

    // 1. Distance to nearest landscaped buffer park
    let dPark = 999;
    for (const pk of parks) {
      const pc = { x: pk.gx + pk.w * 0.5, y: pk.gy + pk.h * 0.5 };
      const d = dist(c, pc);
      if (d < dPark) dPark = d;
    }

    // 2. Distance to sandy beach / ocean boardwalk
    const dBeach = Math.max(0, roadMaxCol + 0.8 - c.x);

    // 3. Distance to commercial core / jobs (centroid of commercial built towers)
    const towers = data.plots.filter((o) => o.district === 'commercial' && o.status !== 'empty');
    let dCbd = 999;
    for (const tw of towers) {
      const d = dist(c, plotCenter(tw));
      if (d < dCbd) dCbd = d;
    }

    // 4. High-rise shadow & congestion externality on residential properties
    let towerPenalty = 0;
    if (plot.district === 'residential') {
      for (const tw of towers) {
        const d = dist(c, plotCenter(tw));
        const hFactor = tw.style === 'skyscraper' ? 1.0 : 0.65;
        towerPenalty += 0.22 * hFactor * Math.exp(-d / 6.5);
      }
      towerPenalty = clamp(towerPenalty, 0, 0.32);
    }

    // Spatial hedonic terms
    const parkScore = Math.exp(-dPark / 9.5);
    const beachScore = Math.exp(-dBeach / 7.5);
    const jobScore = Math.exp(-dCbd / 15.0);
    const quietScore = clamp(1 - (plot.district === 'commercial' ? 0.72 : towerPenalty * 2.2), 0.1, 1.0);

    const parkPrem = 0.18 * parkScore;
    const beachPrem = 0.26 * beachScore;
    const jobPrem = 0.14 * jobScore;

    // DiPasquale-Wheaton user-cost & mortgage rate sensitivity
    const rateFactor = Math.pow(0.055 / state.interestRate, 0.62);
    const builtCount = data.plots.filter((o) => o.status === 'built').length;
    const supplyPressure = 1 + (0.09 * (state.demandIndex - 1)) / (0.35 + state.supplyElasticity);
    const scarcityAdj = 1 + clamp((12 - builtCount) * 0.008, -0.08, 0.08);
    const microCycle = 1 + Math.sin(waveOffset + (plot.gx * 0.37) + (plot.gy * 0.23)) * 0.012;

    const districtBase =
      plot.district === 'commercial' ? 680 :
      plot.district === 'beach' ? 740 :
      plot.district === 'civic' ? 540 : 610;

    const statusMult =
      plot.status === 'built' ? 1.0 :
      plot.status === 'in-progress' ? 0.78 : 0.42;

    const pricePerSqft = Math.round(
      districtBase *
      (1 + parkPrem + beachPrem + jobPrem - towerPenalty) *
      state.demandIndex *
      rateFactor *
      supplyPressure *
      scarcityAdj *
      statusMult *
      microCycle
    );

    const sqft = estSqft(plot);
    const totalValue = pricePerSqft * sqft;

    // Cap rate derived from mortgage rate + district risk premium - growth expectation
    const riskPrem = plot.district === 'commercial' ? 0.016 : plot.district === 'beach' ? 0.006 : 0.009;
    const growthExp = 0.012 + 0.008 * parkScore + 0.009 * beachScore;
    const capRate = clamp(state.interestRate * 0.88 + riskPrem - growthExp, 0.032, 0.088);
    const monthlyRent = Math.round((totalValue * capRate * 1.18) / 12);

    // NPC archetype utility bidding
    const normPrice = clamp((pricePerSqft - 250) / 850, 0, 1.3);
    let topArchetype = ARCHETYPES[0];
    let topUtil = -999;
    for (const a of ARCHETYPES) {
      const u = a.wPark * parkScore + a.wBeach * beachScore + a.wJobs * jobScore + a.wQuiet * quietScore - a.wPrice * normPrice;
      if (u > topUtil) { topUtil = u; topArchetype = a; }
    }

    return {
      id: plot.id,
      pricePerSqft,
      sqft,
      totalValue,
      capRate,
      monthlyRent,
      parkPremPct: Math.round(parkPrem * 100),
      beachPremPct: Math.round(beachPrem * 100),
      jobPremPct: Math.round(jobPrem * 100),
      towerPenaltyPct: Math.round(towerPenalty * 100),
      topBidder: topArchetype.label,
      dPark: Math.round(dPark * 10) / 10,
      dCbd: Math.round(dCbd * 10) / 10,
    };
  }

  function recalc(data) {
    if (data) state.cityData = data;
    if (!state.cityData) return null;
    state.valuations.clear();
    let totalCap = 0;
    let avgPsf = 0;
    let builtCount = 0;
    const districtTotals = { commercial: [], civic: [], residential: [], beach: [] };

    for (const p of state.cityData.plots) {
      const v = computePlotValuation(p, state.cityData, state.tickPhase);
      state.valuations.set(p.id, v);
      if (p.status !== 'empty') {
        totalCap += v.totalValue;
        avgPsf += v.pricePerSqft;
        builtCount++;
      }
      if (districtTotals[p.district]) districtTotals[p.district].push(v.pricePerSqft);
    }

    const districtAvgs = {};
    for (const [k, arr] of Object.entries(districtTotals)) {
      districtAvgs[k] = arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    }

    return {
      totalMarketValue: totalCap,
      avgPricePerSqft: builtCount ? Math.round(avgPsf / builtCount) : 0,
      districtAvgs,
      builtCount,
      openCount: state.cityData.plots.length - builtCount,
    };
  }

  function step(dt) {
    state.tickPhase += dt * 0.45;
    return recalc();
  }

  function fmtUSD(n) {
    if (n >= 1e6) return `$${(n / 1e6).toFixed(2)}M`;
    if (n >= 1e3) return `$${Math.round(n / 1e3).toLocaleString()}k`;
    return `$${Math.round(n).toLocaleString()}`;
  }

  global.CityMarket = {
    state,
    recalc,
    step,
    getValuation: (id) => state.valuations.get(id) || null,
    fmtUSD,
    setDemand: (v) => { state.demandIndex = clamp(Number(v), 0.7, 1.4); return recalc(); },
    setInterestRate: (v) => { state.interestRate = clamp(Number(v), 0.035, 0.085); return recalc(); },
    setSupplyElasticity: (v) => { state.supplyElasticity = clamp(Number(v), 0.15, 0.9); return recalc(); },
  };
})(window);
