/* Tiffany's City: Live Urban Economics & Behavioral Psychology Simulation Engine
 * Grounded in:
 * - DiPasquale & Wheaton (1996, MIT): 4-quadrant stock-flow equilibrium & user-cost cap rate
 * - Waddell (2003, UC Berkeley UrbanSim): spatial hedonic distance-decay pricing
 * - Glaeser, Gyourko & Saks (2005, Harvard/Stanford): housing supply elasticity multiplier
 * - Schelling (1969/1971): neighborhood preference sorting across NPC cohorts
 * - Geanakoplos, Axtell & Farmer (2012): mortgage rate leverage sensitivity
 * - Kahneman & Tversky (1979): Prospect Theory loss aversion asymmetry (~2.1x)
 * - Shiller (2000): FOMO, social contagion & narrative herding momentum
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
    { id: 'architects', label: 'Architects / Designers', wPark: 0.45, wBeach: 0.3, wJobs: 0.45, wQuiet: 0.35, wPrice: 0.28 },
  ];

  const MAX_HISTORY = 24;
  const MAX_FEED = 14;
  const LOSS_AVERSION_RATIO = 2.1;

  const AGENT_TEMPLATES = [
    {
      id: 'npc-01', name: 'Maya Chen', role: 'Students / Grads',
      homeDistrict: 'residential', workplaceDistrict: 'civic',
      personality: ['budget-minded', 'social'],
      riskTolerance: 0.42, lossAversion: 0.62, herdSensitivity: 0.68, fomo: 0.52, trust: 0.64, mood: 0.61,
      activity: 'comparing shared leases near Central Park',
      thought: 'Walkability beats square footage this semester.',
      savings: 18500, influenceWeight: 0.7,
    },
    {
      id: 'npc-02', name: 'Devon Brooks', role: 'Students / Grads',
      homeDistrict: 'civic', workplaceDistrict: 'commercial',
      personality: ['curious', 'impulsive'],
      riskTolerance: 0.58, lossAversion: 0.45, herdSensitivity: 0.74, fomo: 0.61, trust: 0.56, mood: 0.66,
      activity: 'browsing cafe lofts off the plaza',
      thought: 'Everyone in my studio cohort is moving downtown.',
      savings: 14200, influenceWeight: 0.65,
    },
    {
      id: 'npc-03', name: 'Priya Nair', role: 'Remote Tech Workers',
      homeDistrict: 'beach', workplaceDistrict: 'beach',
      personality: ['analytical', 'optimistic'],
      riskTolerance: 0.72, lossAversion: 0.38, herdSensitivity: 0.48, fomo: 0.54, trust: 0.69, mood: 0.73,
      activity: 'comparing Beachfront comps on her tablet',
      thought: 'Ocean light justifies the $/sf spread.',
      savings: 210000, influenceWeight: 1.15,
    },
    {
      id: 'npc-04', name: 'Lucas Meyer', role: 'Remote Tech Workers',
      homeDistrict: 'commercial', workplaceDistrict: 'commercial',
      personality: ['data-driven', 'momentum'],
      riskTolerance: 0.68, lossAversion: 0.42, herdSensitivity: 0.58, fomo: 0.59, trust: 0.58, mood: 0.68,
      activity: 'running mortgage payoff sensitivity sheets',
      thought: 'If rates dip 50 bps I will lock a unit.',
      savings: 165000, influenceWeight: 1.05,
    },
    {
      id: 'npc-05', name: 'Elena Morales', role: 'Families',
      homeDistrict: 'residential', workplaceDistrict: 'civic',
      personality: ['cautious', 'patient'],
      riskTolerance: 0.28, lossAversion: 0.78, herdSensitivity: 0.36, fomo: 0.31, trust: 0.74, mood: 0.58,
      activity: 'touring Central Park with a stroller',
      thought: 'Quiet blocks and green buffers matter most.',
      savings: 142000, influenceWeight: 0.95,
    },
    {
      id: 'npc-06', name: 'David Kim', role: 'Families',
      homeDistrict: 'residential', workplaceDistrict: 'commercial',
      personality: ['protective', 'methodical'],
      riskTolerance: 0.31, lossAversion: 0.74, herdSensitivity: 0.41, fomo: 0.34, trust: 0.66, mood: 0.55,
      activity: 'reviewing lease renewal terms',
      thought: 'Watching monthly carrying cost closely.',
      savings: 118000, influenceWeight: 0.85,
    },
    {
      id: 'npc-07', name: 'Claire Holloway', role: 'Developers / Investors',
      homeDistrict: 'commercial', workplaceDistrict: 'commercial',
      personality: ['contrarian', 'opportunistic'],
      riskTolerance: 0.86, lossAversion: 0.29, herdSensitivity: 0.32, fomo: 0.44, trust: 0.52, mood: 0.71,
      activity: 'underwriting infill tower yield spreads',
      thought: 'Strict zoning quietly protects core asset values.',
      savings: 980000, influenceWeight: 1.85,
    },
    {
      id: 'npc-08', name: 'Marcus Grant', role: 'Developers / Investors',
      homeDistrict: 'beach', workplaceDistrict: 'commercial',
      personality: ['leveraged', 'trend-chaser'],
      riskTolerance: 0.82, lossAversion: 0.34, herdSensitivity: 0.66, fomo: 0.67, trust: 0.49, mood: 0.69,
      activity: 'sketching mixed-use coastal financing',
      thought: 'Cap rates feel tight, momentum is still bids.',
      savings: 760000, influenceWeight: 1.65,
    },
    {
      id: 'npc-09', name: 'Arthur Vance', role: 'Retirees / Downsizers',
      homeDistrict: 'beach', workplaceDistrict: 'civic',
      personality: ['measured', 'security-first'],
      riskTolerance: 0.22, lossAversion: 0.81, herdSensitivity: 0.25, fomo: 0.19, trust: 0.77, mood: 0.62,
      activity: 'walking the morning boardwalk loop',
      thought: 'Steady neighborhood calm over speculation.',
      savings: 420000, influenceWeight: 1.0,
    },
    {
      id: 'npc-10', name: 'Nadia Okafor', role: 'Retirees / Downsizers',
      homeDistrict: 'civic', workplaceDistrict: 'civic',
      personality: ['warm', 'conservative'],
      riskTolerance: 0.26, lossAversion: 0.76, herdSensitivity: 0.29, fomo: 0.22, trust: 0.79, mood: 0.64,
      activity: 'reading beneath the pavilion arcade',
      thought: 'Glad the park frontage stays sunlit.',
      savings: 385000, influenceWeight: 0.9,
    },
    {
      id: 'npc-11', name: 'Sofia Alvarez', role: 'Local Retail Founders',
      homeDistrict: 'commercial', workplaceDistrict: 'commercial',
      personality: ['scrappy', 'observant'],
      riskTolerance: 0.56, lossAversion: 0.54, herdSensitivity: 0.52, fomo: 0.46, trust: 0.68, mood: 0.63,
      activity: 'counting afternoon foot traffic on Main',
      thought: 'New offices mean stronger espresso mornings.',
      savings: 94000, influenceWeight: 1.1,
    },
    {
      id: 'npc-12', name: 'Kenji Sato', role: 'Local Retail Founders',
      homeDistrict: 'civic', workplaceDistrict: 'beach',
      personality: ['craft-focused', 'resilient'],
      riskTolerance: 0.49, lossAversion: 0.59, herdSensitivity: 0.44, fomo: 0.41, trust: 0.72, mood: 0.60,
      activity: 'scouting corner storefront daylight',
      thought: 'Corner lots justify rent when weekend crowds hold.',
      savings: 86000, influenceWeight: 0.95,
    },
    {
      id: 'npc-13', name: 'Hannah Lindholm', role: 'Architects / Designers',
      homeDistrict: 'civic', workplaceDistrict: 'commercial',
      personality: ['detail-driven', 'aesthetic'],
      riskTolerance: 0.45, lossAversion: 0.51, herdSensitivity: 0.39, fomo: 0.36, trust: 0.71, mood: 0.67,
      activity: 'studying timber shadow lines at noon',
      thought: 'Human-scale facades keep streets resilient.',
      savings: 128000, influenceWeight: 1.25,
    },
    {
      id: 'npc-14', name: 'Owen Park', role: 'Architects / Designers',
      homeDistrict: 'residential', workplaceDistrict: 'commercial',
      personality: ['pragmatic', 'collaborative'],
      riskTolerance: 0.51, lossAversion: 0.48, herdSensitivity: 0.46, fomo: 0.42, trust: 0.69, mood: 0.65,
      activity: 'reviewing courtyard setback proportions',
      thought: 'Good daylighting adds quiet long-term value.',
      savings: 112000, influenceWeight: 1.1,
    },
  ];

  const ACTIVITIES_BY_ROLE = {
    'Students / Grads': [
      'comparing shared leases near Central Park',
      'browsing cafe lofts off the plaza',
      'checking transit times to the core',
      'splitting rent estimates with roommates',
    ],
    'Remote Tech Workers': [
      'comparing Beachfront comps on her tablet',
      'running mortgage payoff sensitivity sheets',
      'testing afternoon balcony daylight',
      'benchmarking home-office square footage',
    ],
    'Families': [
      'touring Central Park with a stroller',
      'reviewing lease renewal terms',
      'checking quiet-block evening noise',
      'comparing yard buffers near Garden blocks',
    ],
    'Developers / Investors': [
      'underwriting infill tower yield spreads',
      'sketching mixed-use coastal financing',
      'tracking absorption on open parcels',
      'modeling rate-cut refinancing upside',
    ],
    'Retirees / Downsizers': [
      'walking the morning boardwalk loop',
      'reading beneath the pavilion arcade',
      'comparing low-maintenance courtyard homes',
      'watching harbor fog lift from the bench',
    ],
    'Local Retail Founders': [
      'counting afternoon foot traffic on Main',
      'scouting corner storefront daylight',
      'negotiating ground-floor patio seating',
      'mapping weekend visitor flows near Beach',
    ],
    'Architects / Designers': [
      'studying timber shadow lines at noon',
      'reviewing courtyard setback proportions',
      'photographing brick and limestone joints',
      'annotating street-edge pedestrian scale',
    ],
  };

  function cloneAgents() {
    return AGENT_TEMPLATES.map((a) => ({
      ...a,
      personality: a.personality.slice(),
    }));
  }

  const state = {
    demandIndex: 1.0,       // 0.70 to 1.40
    interestRate: 0.055,    // 3.5% to 8.5%
    supplyElasticity: 0.45, // 0.15 (strict zoning) to 0.90 (flexible)
    tickPhase: 0,
    tickCount: 0,
    cityData: null,
    valuations: new Map(),
    agents: cloneAgents(),
    moodShock: 0,           // -0.45 to +0.45
    fomoBoost: 0,           // -0.40 to +0.40
    confidenceIndex: 0.64,  // 0..1
    fomoIndex: 0.44,        // 0..1
    herdingIndex: 0.46,     // 0..1
    lossAversionIndex: 0.52,// 0..1
    psychMultiplier: 1.0,   // clamped 0.86..1.18
    prevAvgPsf: null,
    priceVelocity: 0,
    history: [],
    feed: [],
    lastDistrictAvgs: { commercial: 0, civic: 0, residential: 0, beach: 0 },
    lastAvgCapRate: 0.055,
    seeded: false,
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

  function computePsychMultiplier() {
    const raw =
      1.0 +
      0.16 * (state.confidenceIndex - 0.5) +
      0.14 * (state.fomoIndex - 0.4) -
      0.09 * Math.max(0, state.lossAversionIndex - 0.45) +
      state.moodShock * 0.12;
    return clamp(raw, 0.86, 1.18);
  }

  function formatTimeTag() {
    const min = 41 + (state.tickCount % 18);
    return `9:${min < 10 ? '0' : ''}${min}`;
  }

  function pushFeed(agent, text, kind) {
    const item = {
      id: `evt-${state.tickCount}-${state.feed.length}-${Math.floor(Math.random() * 999)}`,
      time: formatTimeTag(),
      agentId: agent ? agent.id : null,
      agent: agent ? agent.name : 'Market Pulse',
      role: agent ? agent.role : 'System',
      text,
      kind: kind || 'note',
      mood: agent ? Number(agent.mood.toFixed(2)) : Number(state.confidenceIndex.toFixed(2)),
    };
    state.feed.unshift(item);
    if (state.feed.length > MAX_FEED) state.feed.length = MAX_FEED;
    return item;
  }

  function weightedAvgMood(district) {
    let sum = 0;
    let wt = 0;
    for (const a of state.agents) {
      if (district && a.homeDistrict !== district && a.workplaceDistrict !== district) continue;
      sum += a.mood * a.influenceWeight;
      wt += a.influenceWeight;
    }
    return wt > 0 ? sum / wt : 0.6;
  }

  function updateAgentThought(agent, relDelta, rateDelta) {
    if (rateDelta > 0.004) {
      agent.thought = agent.lossAversion > 0.6
        ? 'Higher mortgage rates make waiting feel safer.'
        : 'Rate hike cools froth; checking seller concessions.';
    } else if (rateDelta < -0.004) {
      agent.thought = agent.riskTolerance > 0.55
        ? 'Lower rates open the door to move faster.'
        : 'Easing financing pressure improves monthly comfort.';
    } else if (relDelta < -0.01) {
      agent.thought = agent.lossAversion > 0.6
        ? 'Price dip feels sharper than the last gain.'
        : 'Watching for a clean entry if softening continues.';
    } else if (agent.fomo > 0.68) {
      agent.thought = 'Fear of missing the next block repricing is rising.';
    } else if (agent.mood > 0.72) {
      agent.thought = 'Neighborhood energy feels constructive this week.';
    } else if (agent.mood < 0.42) {
      agent.thought = 'Holding cash until sentiment stabilizes.';
    }
  }

  function updateBehavioralState(options) {
    const opts = options || {};
    const rateDelta = opts.rateDelta || 0;
    const relDelta = opts.relDelta || 0;
    const demandSignal = clamp((state.demandIndex - 1.0) / 0.35, -1, 1);
    const rateSignal = clamp((0.055 - state.interestRate) / 0.03, -1, 1);
    const shockSignal = state.moodShock;
    const elasticityBuffer = 0.75 + 0.5 * state.supplyElasticity;

    // Prospect Theory asymmetry: drops hurt ~2.1x as much as equivalent gains help
    const prospectImpulse = relDelta < 0
      ? relDelta * LOSS_AVERSION_RATIO * 3.8
      : relDelta * 3.8;

    // Velocity feeds FOMO & herding momentum
    state.priceVelocity = state.priceVelocity * 0.55 + relDelta * 0.45;
    const cityMood = weightedAvgMood(null);

    let totalFomo = 0;
    let totalHerd = 0;
    let totalLoss = 0;
    let totalMood = 0;
    let totalWeight = 0;

    for (let i = 0; i < state.agents.length; i++) {
      const a = state.agents[i];
      const hoodMood = weightedAvgMood(a.homeDistrict);

      // Social contagion toward neighborhood & city mood
      const contagion = (hoodMood - a.mood) * 0.14 * a.herdSensitivity + (cityMood - a.mood) * 0.06;

      // Agent-specific Prospect Theory response
      const lossWeight = 1 + (LOSS_AVERSION_RATIO - 1) * a.lossAversion;
      const priceReaction = relDelta < 0
        ? relDelta * lossWeight * 1.9
        : relDelta * (0.8 + 0.4 * a.riskTolerance) * 1.2;

      const macroPush =
        demandSignal * 0.045 * (0.7 + a.riskTolerance * 0.5) +
        rateSignal * 0.055 * (1.1 - a.riskTolerance * 0.3) +
        shockSignal * 0.18 +
        prospectImpulse * 0.08 / elasticityBuffer;

      a.mood = clamp(a.mood + contagion + priceReaction + macroPush * 0.38, 0.12, 0.96);

      // FOMO surges on positive velocity & herding; fades under high rates or panic
      const fomoDrift =
        Math.max(0, state.priceVelocity) * 2.6 * a.herdSensitivity +
        Math.max(0, demandSignal) * 0.05 +
        state.fomoBoost * 0.22 -
        Math.max(0, -rateSignal) * 0.045 -
        Math.max(0, -shockSignal) * 0.08;
      a.fomo = clamp(a.fomo * 0.90 + (0.34 + a.herdSensitivity * 0.22) * 0.10 + fomoDrift, 0.08, 0.97);

      if (opts.rotateActivities && ((state.tickCount + i) % 3 === 0)) {
        const list = ACTIVITIES_BY_ROLE[a.role];
        if (list && list.length) {
          a.activity = list[(state.tickCount + i) % list.length];
        }
      }
      if (opts.updateThoughts) {
        updateAgentThought(a, relDelta, rateDelta);
      }

      totalMood += a.mood * a.influenceWeight;
      totalFomo += a.fomo * a.influenceWeight;
      totalHerd += (a.herdSensitivity * (0.65 + 0.35 * Math.abs(cityMood - 0.5) * 2)) * a.influenceWeight;
      totalLoss += (a.lossAversion * (a.mood < 0.52 ? 1.18 : 0.92)) * a.influenceWeight;
      totalWeight += a.influenceWeight;
    }

    if (totalWeight > 0) {
      state.confidenceIndex = clamp(totalMood / totalWeight, 0.1, 0.96);
      state.fomoIndex = clamp(totalFomo / totalWeight, 0.08, 0.96);
      state.herdingIndex = clamp(totalHerd / totalWeight, 0.12, 0.95);
      state.lossAversionIndex = clamp(totalLoss / totalWeight, 0.18, 0.96);
    }

    // Gentle decay of temporary shocks each simulation tick
    if (opts.decayShocks) {
      state.moodShock *= 0.90;
      state.fomoBoost *= 0.88;
      if (Math.abs(state.moodShock) < 0.005) state.moodShock = 0;
      if (Math.abs(state.fomoBoost) < 0.005) state.fomoBoost = 0;
    }

    state.psychMultiplier = computePsychMultiplier();
  }

  function buildRecalcContext(data) {
    const parks = (data.grid && data.grid.parks) || [];
    const parkCenters = new Array(parks.length);
    for (let i = 0; i < parks.length; i++) {
      const pk = parks[i];
      parkCenters[i] = { x: pk.gx + pk.w * 0.5, y: pk.gy + pk.h * 0.5 };
    }
    const roadMaxCol = data.grid && data.grid.roadCols ? Math.max(...data.grid.roadCols) : 40;
    const towerCenters = [];
    let builtCount = 0;
    for (let i = 0; i < data.plots.length; i++) {
      const o = data.plots[i];
      if (o.status === 'built') builtCount++;
      if (o.district === 'commercial' && o.status !== 'empty') {
        towerCenters.push({ x: o.gx + o.w * 0.5, y: o.gy + o.h * 0.5, hFactor: o.style === 'skyscraper' ? 1.0 : 0.65 });
      }
    }
    const fomoDemandFeedback = 1 + (state.fomoIndex - 0.44) * 0.24;
    const effectiveDemand = state.demandIndex * fomoDemandFeedback;
    const rateFactor = Math.pow(0.055 / state.interestRate, 0.62);
    const supplyPressure = 1 + (0.09 * (effectiveDemand - 1)) / (0.35 + state.supplyElasticity);
    const scarcityAdj = 1 + clamp((12 - builtCount) * 0.008, -0.08, 0.08);
    const psychMultiplierPct = Math.round((state.psychMultiplier - 1) * 100);
    return {
      parkCenters,
      roadMaxCol,
      towerCenters,
      effectiveDemand,
      rateFactor,
      supplyPressure,
      scarcityAdj,
      psychMultiplierPct,
    };
  }

  function computePlotValuation(plot, ctx, waveOffset) {
    const cx = plot.gx + plot.w * 0.5;
    const cy = plot.gy + plot.h * 0.5;

    // 1. Distance to nearest landscaped buffer park
    let dPark = 999;
    for (let i = 0; i < ctx.parkCenters.length; i++) {
      const pc = ctx.parkCenters[i];
      const d = Math.hypot(cx - pc.x, cy - pc.y);
      if (d < dPark) dPark = d;
    }

    // 2. Distance to sandy beach / ocean boardwalk
    const dBeach = Math.max(0, ctx.roadMaxCol + 0.8 - cx);

    // 3. Distance to commercial core / jobs & high-rise shadow externality
    let dCbd = 999;
    let towerPenalty = 0;
    const isRes = plot.district === 'residential';
    for (let i = 0; i < ctx.towerCenters.length; i++) {
      const tw = ctx.towerCenters[i];
      const d = Math.hypot(cx - tw.x, cy - tw.y);
      if (d < dCbd) dCbd = d;
      if (isRes) {
        towerPenalty += 0.22 * tw.hFactor * Math.exp(-d / 6.5);
      }
    }
    if (isRes) towerPenalty = clamp(towerPenalty, 0, 0.32);

    // Spatial hedonic terms
    const parkScore = Math.exp(-dPark / 9.5);
    const beachScore = Math.exp(-dBeach / 7.5);
    const jobScore = Math.exp(-dCbd / 15.0);
    const quietScore = clamp(1 - (plot.district === 'commercial' ? 0.72 : towerPenalty * 2.2), 0.1, 1.0);

    const parkPrem = 0.18 * parkScore;
    const beachPrem = 0.26 * beachScore;
    const jobPrem = 0.14 * jobScore;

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
      ctx.effectiveDemand *
      ctx.rateFactor *
      ctx.supplyPressure *
      ctx.scarcityAdj *
      statusMult *
      state.psychMultiplier *
      microCycle
    );

    const sqft = estSqft(plot);
    const totalValue = pricePerSqft * sqft;

    // Cap rate derived from mortgage rate + district risk premium - growth expectation
    const riskPrem = plot.district === 'commercial' ? 0.016 : plot.district === 'beach' ? 0.006 : 0.009;
    const growthExp = 0.012 + 0.008 * parkScore + 0.009 * beachScore + Math.max(0, state.fomoIndex - 0.5) * 0.008;
    const capRate = clamp(state.interestRate * 0.88 + riskPrem - growthExp, 0.032, 0.088);
    const monthlyRent = Math.round((totalValue * capRate * 1.18) / 12);

    // NPC archetype utility bidding
    const normPrice = clamp((pricePerSqft - 250) / 850, 0, 1.3);
    let topArchetype = ARCHETYPES[0];
    let topUtil = -999;
    for (let i = 0; i < ARCHETYPES.length; i++) {
      const a = ARCHETYPES[i];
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
      psychMultiplierPct: ctx.psychMultiplierPct,
      topBidder: topArchetype.label,
      dPark: Math.round(dPark * 10) / 10,
      dCbd: Math.round(dCbd * 10) / 10,
    };
  }

  function recordHistoryPoint(summary) {
    const point = {
      t: state.tickCount,
      avgPsf: summary.avgPricePerSqft,
      beach: summary.districtAvgs.beach || 0,
      commercial: summary.districtAvgs.commercial || 0,
      residential: summary.districtAvgs.residential || 0,
      civic: summary.districtAvgs.civic || 0,
      confidence: Math.round(state.confidenceIndex * 100),
      fomo: Math.round(state.fomoIndex * 100),
      capRate: Number((state.lastAvgCapRate * 100).toFixed(2)),
    };
    state.history.push(point);
    if (state.history.length > MAX_HISTORY) {
      state.history.splice(0, state.history.length - MAX_HISTORY);
    }
  }

  function seedInitialHistoryAndFeed(summary) {
    if (state.seeded) return;
    state.seeded = true;
    state.history = [];
    const baseAvg = summary.avgPricePerSqft || 680;
    const baseBeach = summary.districtAvgs.beach || 740;
    const baseComm = summary.districtAvgs.commercial || 680;
    const baseRes = summary.districtAvgs.residential || 610;
    const baseCivic = summary.districtAvgs.civic || 540;
    const baseConf = Math.round(state.confidenceIndex * 100);
    const baseFomo = Math.round(state.fomoIndex * 100);
    const baseCap = Number((state.lastAvgCapRate * 100).toFixed(2));

    for (let i = MAX_HISTORY - 1; i >= 0; i--) {
      const wave = Math.sin(i * 0.42) * 0.018 + (MAX_HISTORY - 1 - i) * 0.0012 - 0.015;
      const mult = 1 + wave;
      state.history.push({
        t: -(i),
        avgPsf: Math.round(baseAvg * mult),
        beach: Math.round(baseBeach * (mult + 0.004 * Math.cos(i * 0.5))),
        commercial: Math.round(baseComm * (mult - 0.003 * Math.sin(i * 0.6))),
        residential: Math.round(baseRes * (mult + 0.002 * Math.sin(i * 0.35))),
        civic: Math.round(baseCivic * (mult - 0.002 * Math.cos(i * 0.4))),
        confidence: clamp(Math.round(baseConf + Math.sin(i * 0.45) * 4), 20, 95),
        fomo: clamp(Math.round(baseFomo + Math.cos(i * 0.38) * 5), 15, 95),
        capRate: Number((baseCap - wave * 0.8).toFixed(2)),
      });
    }

    pushFeed(state.agents[2], 'Comparing Beachfront comps after morning tide walk.', 'sighting');
    pushFeed(state.agents[6], 'Noted tight zoning keeps core yields resilient.', 'market');
    pushFeed(state.agents[4], 'Garden District park buffer remains top family draw.', 'life');
    pushFeed(state.agents[0], 'Roommates debating downtown walkability vs studio rent.', 'life');
  }

  function recalc(data) {
    if (data) state.cityData = data;
    if (!state.cityData) return null;

    state.psychMultiplier = computePsychMultiplier();
    state.valuations.clear();
    const ctx = buildRecalcContext(state.cityData);

    let totalCap = 0;
    let avgPsf = 0;
    let capSum = 0;
    let builtCount = 0;
    const districtTotals = { commercial: [], civic: [], residential: [], beach: [] };

    const plots = state.cityData.plots;
    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      const v = computePlotValuation(p, ctx, state.tickPhase);
      state.valuations.set(p.id, v);
      if (p.status !== 'empty') {
        totalCap += v.totalValue;
        avgPsf += v.pricePerSqft;
        capSum += v.capRate;
        builtCount++;
      }
      if (districtTotals[p.district]) districtTotals[p.district].push(v.pricePerSqft);
    }

    const districtAvgs = {};
    for (const [k, arr] of Object.entries(districtTotals)) {
      districtAvgs[k] = arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0;
    }

    state.lastDistrictAvgs = districtAvgs;
    state.lastAvgCapRate = builtCount ? capSum / builtCount : 0.055;
    const nextAvgPsf = builtCount ? Math.round(avgPsf / builtCount) : 0;

    const summary = {
      totalMarketValue: totalCap,
      avgPricePerSqft: nextAvgPsf,
      districtAvgs,
      builtCount,
      openCount: state.cityData.plots.length - builtCount,
      psychMultiplier: state.psychMultiplier,
      confidence: Math.round(state.confidenceIndex * 100),
      fomo: Math.round(state.fomoIndex * 100),
    };

    if (!state.seeded) {
      seedInitialHistoryAndFeed(summary);
    }
    if (state.prevAvgPsf === null) {
      state.prevAvgPsf = nextAvgPsf;
    }

    return summary;
  }

  function step(dt) {
    state.tickPhase += dt * 0.45;
    state.tickCount += 1;

    const prevPsf = state.prevAvgPsf || 0;
    const preSummary = recalc();
    if (!preSummary) return null;

    const relDelta = prevPsf > 0 ? (preSummary.avgPricePerSqft - prevPsf) / prevPsf : 0;
    updateBehavioralState({
      relDelta,
      decayShocks: true,
      rotateActivities: true,
      updateThoughts: state.tickCount % 2 === 0,
    });

    const summary = recalc();
    state.prevAvgPsf = summary.avgPricePerSqft;
    recordHistoryPoint(summary);

    // Emit concise MiroFish-style life/market update periodically
    if (state.tickCount % 2 === 1) {
      const idx = (state.tickCount * 5) % state.agents.length;
      const agent = state.agents[idx];
      const text = `${agent.activity}. ${agent.thought}`;
      pushFeed(agent, text, state.fomoIndex > 0.62 ? 'fomo' : (state.confidenceIndex < 0.45 ? 'caution' : 'life'));
    }

    return summary;
  }

  function setDemand(v) {
    const next = clamp(Number(v), 0.7, 1.4);
    const diff = next - state.demandIndex;
    state.demandIndex = next;
    updateBehavioralState({ relDelta: diff * 0.08, updateThoughts: true });
    if (Math.abs(diff) >= 0.04) {
      const lead = diff > 0 ? state.agents[7] : state.agents[5];
      pushFeed(
        lead,
        diff > 0
          ? `Demand lifted to ${next.toFixed(2)}x; bidders competing harder on core parcels.`
          : `Demand cooled to ${next.toFixed(2)}x; buyers pausing to reassess offers.`,
        diff > 0 ? 'fomo' : 'caution'
      );
    }
    const res = recalc();
    if (res) {
      state.prevAvgPsf = res.avgPricePerSqft;
      recordHistoryPoint(res);
    }
    return res;
  }

  function setInterestRate(v) {
    const next = clamp(Number(v), 0.035, 0.085);
    const rateDelta = next - state.interestRate;
    state.interestRate = next;
    updateBehavioralState({ rateDelta, relDelta: -rateDelta * 1.6, updateThoughts: true });
    if (Math.abs(rateDelta) >= 0.002) {
      const lead = rateDelta > 0 ? state.agents[4] : state.agents[3];
      pushFeed(
        lead,
        rateDelta > 0
          ? `Mortgage rate rose to ${(next * 100).toFixed(1)}%; loss aversion weighs on sentiment.`
          : `Mortgage rate eased to ${(next * 100).toFixed(1)}%; refinancing optimism lifts confidence.`,
        rateDelta > 0 ? 'caution' : 'market'
      );
    }
    const res = recalc();
    if (res) {
      state.prevAvgPsf = res.avgPricePerSqft;
      recordHistoryPoint(res);
    }
    return res;
  }

  function setSupplyElasticity(v) {
    const next = clamp(Number(v), 0.15, 0.9);
    const diff = next - state.supplyElasticity;
    state.supplyElasticity = next;
    updateBehavioralState({ relDelta: -diff * 0.03, updateThoughts: true });
    if (Math.abs(diff) >= 0.05) {
      pushFeed(
        state.agents[12],
        next < 0.35
          ? `Strict zoning (${next.toFixed(2)}) limits new supply, stiffening scarcity premiums.`
          : `Flexible zoning (${next.toFixed(2)}) absorbs demand spikes more calmly.`,
        'market'
      );
    }
    const res = recalc();
    if (res) {
      state.prevAvgPsf = res.avgPricePerSqft;
      recordHistoryPoint(res);
    }
    return res;
  }

  function setMoodShock(delta) {
    const d = clamp(Number(delta), -0.5, 0.5);
    if (d === 0) {
      state.moodShock = 0;
      state.fomoBoost = 0;
      state.confidenceIndex = 0.64;
      state.fomoIndex = 0.44;
      state.herdingIndex = 0.46;
      state.lossAversionIndex = 0.52;
      state.priceVelocity = 0;
      for (let i = 0; i < state.agents.length; i++) {
        state.agents[i].mood = AGENT_TEMPLATES[i].mood;
        state.agents[i].fomo = AGENT_TEMPLATES[i].fomo;
        state.agents[i].thought = AGENT_TEMPLATES[i].thought;
      }
      pushFeed(null, 'Sentiment and FOMO shocks reset to baseline equilibrium.', 'market');
    } else {
      state.moodShock = clamp(state.moodShock + d, -0.45, 0.45);
      // Prospect Theory: negative shock triggers stronger immediate mood impact
      const eff = d < 0 ? d * 1.35 : d;
      for (const a of state.agents) {
        const sensitivity = d < 0 ? (0.75 + a.lossAversion * 0.5) : (0.7 + a.riskTolerance * 0.45);
        a.mood = clamp(a.mood + eff * 0.42 * sensitivity, 0.12, 0.96);
        updateAgentThought(a, d * 0.04, 0);
      }
      updateBehavioralState({ relDelta: d * 0.03, updateThoughts: false });
      const lead = d > 0 ? state.agents[2] : state.agents[8];
      pushFeed(
        lead,
        d > 0
          ? 'Optimism shock swept the city; buyers expect firmer resale comps.'
          : 'Market anxiety shock triggered defensive pricing and loss aversion.',
        d > 0 ? 'fomo' : 'caution'
      );
    }
    const res = recalc();
    if (res) {
      state.prevAvgPsf = res.avgPricePerSqft;
      recordHistoryPoint(res);
    }
    return res;
  }

  function setFomoBoost(delta) {
    const d = clamp(Number(delta), -0.4, 0.4);
    state.fomoBoost = clamp(state.fomoBoost + d, -0.4, 0.4);
    for (const a of state.agents) {
      a.fomo = clamp(a.fomo + d * (0.65 + a.herdSensitivity * 0.6), 0.08, 0.97);
      if (d > 0 && a.fomo > 0.68) {
        a.thought = 'Bidding tension rising across comparable blocks.';
      }
    }
    updateBehavioralState({ relDelta: d * 0.025, updateThoughts: false });
    pushFeed(
      state.agents[7],
      d > 0
        ? 'FOMO wave accelerated herding momentum and effective demand.'
        : 'FOMO cooled as buyers shifted back to fundamentals.',
      d > 0 ? 'fomo' : 'market'
    );
    const res = recalc();
    if (res) {
      state.prevAvgPsf = res.avgPricePerSqft;
      recordHistoryPoint(res);
    }
    return res;
  }

  function getYieldCurve() {
    const rates = [0.035, 0.045, 0.055, 0.065, 0.075, 0.085];
    const basePsf = state.prevAvgPsf || (state.history.length ? state.history[state.history.length - 1].avgPsf : 650);
    return rates.map((r) => {
      const cap = clamp(r * 0.88 + 0.01 - 0.016, 0.032, 0.088);
      const ratio = Math.pow(state.interestRate / r, 0.62);
      return {
        rate: Number((r * 100).toFixed(1)),
        capRate: Number((cap * 100).toFixed(2)),
        avgPsf: Math.round(basePsf * ratio),
      };
    });
  }

  function getAnalytics() {
    const districtCounts = { commercial: 0, civic: 0, residential: 0, beach: 0 };
    if (state.cityData && Array.isArray(state.cityData.plots)) {
      for (const p of state.cityData.plots) {
        if (districtCounts[p.district] !== undefined) districtCounts[p.district]++;
      }
    }
    let topDistrict = 'beach';
    let topAvg = -1;
    for (const [k, v] of Object.entries(state.lastDistrictAvgs)) {
      if (v > topAvg) { topAvg = v; topDistrict = k; }
    }
    return {
      history: state.history.slice(),
      psychology: {
        confidence: Math.round(state.confidenceIndex * 100),
        fomo: Math.round(state.fomoIndex * 100),
        lossAversion: Math.round(state.lossAversionIndex * 100),
        herding: Math.round(state.herdingIndex * 100),
        psychMultiplierPct: Math.round((state.psychMultiplier - 1) * 100),
      },
      yieldCurve: getYieldCurve(),
      districtCounts,
      agentCount: state.agents.length,
      topDistrict,
    };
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
    setDemand,
    setInterestRate,
    setSupplyElasticity,
    setMoodShock,
    setFomoBoost,
    getAnalytics,
    getFeed: () => state.feed.slice(),
    getAgents: () => state.agents.map((a) => ({ ...a, personality: a.personality.slice() })),
  };
})(typeof window !== 'undefined' ? window : globalThis);
