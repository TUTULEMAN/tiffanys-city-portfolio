/* Tiffany's City: Deterministic Building Analytics & Live Activity Engine
 * Classic IIFE exposing window.BuildingAnalytics = { getSnapshot(plot, simTime, liveAgents) }
 */
(function (global) {
  'use strict';

  const FALLBACK_NAMES = [
    'Maya Chen', 'Devon Brooks', 'Priya Nair', 'Lucas Meyer',
    'Elena Morales', 'David Kim', 'Claire Holloway', 'Marcus Grant',
    'Arthur Vance', 'Nadia Okafor', 'Sofia Alvarez', 'Kenji Sato',
    'Hannah Lindholm', 'Owen Park', 'Tessa Howard', 'Samir Patel',
  ];

  const MOODS = ['focused', 'calm', 'upbeat', 'curious', 'relaxed', 'energized'];

  // Hourly traffic profiles (12 buckets: 6am, 8am, 10am, 12pm, 2pm, 4pm, 6pm, 8pm, 10pm, 12am, 2am, 4am)
  const TRAFFIC_DOWNTOWN = [18, 52, 86, 94, 88, 76, 44, 24, 14, 8, 5, 6];
  const TRAFFIC_CIVIC    = [14, 38, 74, 88, 84, 79, 58, 32, 16, 8, 4, 5];
  const TRAFFIC_HOME     = [46, 34, 28, 36, 42, 62, 88, 92, 74, 48, 30, 28];
  const TRAFFIC_COAST    = [22, 34, 52, 72, 84, 96, 90, 74, 48, 26, 12, 10];
  const TRAFFIC_TIKI     = [10, 14, 28, 48, 66, 88, 98, 94, 78, 46, 18, 8];
  const TRAFFIC_GOLF     = [42, 78, 92, 86, 80, 68, 44, 20, 10, 5, 3, 6];
  const TRAFFIC_EMPTY    = [4, 8, 12, 10, 14, 12, 8, 6, 4, 2, 2, 2];

  const STYLE_PROFILES = {
    university: {
      region: 'Downtown',
      typeLabel: 'University Campus',
      capacity: 140,
      traffic: TRAFFIC_CIVIC,
      roles: ['Professor', 'Grad Fellow', 'Researcher', 'Student'],
      activities: [
        'leading a seminar on daylight modeling',
        'reviewing studio pin-up drawings in the atrium',
        'analyzing urban heat data with classmates',
        'sketching timber span details in the courtyard',
      ],
      metricDefs: [
        { label: 'Activity', base: 84 },
        { label: 'Collaboration', base: 88 },
        { label: 'Focus', base: 76 },
        { label: 'Energy Use', base: 64 },
      ],
      focusNote: 'Midday seminars and studio critiques are filling the courtyard wings.',
    },
    library: {
      region: 'Downtown',
      typeLabel: 'Public Library',
      capacity: 95,
      traffic: TRAFFIC_CIVIC,
      roles: ['Librarian', 'Archivist', 'Reader', 'Architect'],
      activities: [
        'cataloging regional masonry monographs',
        'reading quietly beneath the north clerestory',
        'comparing historic waterfront site plans',
        'hosting a small map-reading table',
      ],
      metricDefs: [
        { label: 'Activity', base: 72 },
        { label: 'Collaboration', base: 62 },
        { label: 'Focus', base: 92 },
        { label: 'Energy Use', base: 48 },
      ],
      focusNote: 'Soft daylight keeps the double-height reading hall calm and well used.',
    },
    museum: {
      region: 'Downtown',
      typeLabel: 'Art & Design Museum',
      capacity: 110,
      traffic: TRAFFIC_CIVIC,
      roles: ['Curator', 'Docent', 'Visitor', 'Designer'],
      activities: [
        'adjusting lighting inside the north-light gallery',
        'guiding guests past the courtyard sculpture plinth',
        'sketching structural section diagrams on a bench',
        'preparing placards for the spring exhibition',
      ],
      metricDefs: [
        { label: 'Activity', base: 78 },
        { label: 'Creativity', base: 91 },
        { label: 'Focus', base: 74 },
        { label: 'Energy Use', base: 56 },
      ],
      focusNote: 'Visitors are moving steadily between the sunlit atrium and gallery wings.',
    },
    skyscraper: {
      region: 'Downtown',
      typeLabel: 'High-Rise Tower',
      capacity: 220,
      traffic: TRAFFIC_DOWNTOWN,
      roles: ['Principal', 'Analyst', 'Engineer', 'Product Lead'],
      activities: [
        'reviewing floor-plate leasing charts',
        'coordinating facade mullion shop drawings',
        'running neighborhood commute models',
        'meeting clients near the sky-garden terrace',
      ],
      metricDefs: [
        { label: 'Activity', base: 86 },
        { label: 'Collaboration', base: 82 },
        { label: 'Focus', base: 78 },
        { label: 'Energy Use', base: 74 },
      ],
      focusNote: 'Core office floors and sky terraces are humming through peak work hours.',
    },
    tower: {
      region: 'Downtown',
      typeLabel: 'Mixed-Use Tower',
      capacity: 120,
      traffic: TRAFFIC_DOWNTOWN,
      roles: ['Studio Lead', 'Consultant', 'Designer', 'Founder'],
      activities: [
        'reviewing ground-floor retail foot traffic',
        'sharing coffee on the landscaped podium',
        'updating quarterly city-planning briefs',
        'sketching corner storefront lighting concepts',
      ],
      metricDefs: [
        { label: 'Activity', base: 79 },
        { label: 'Collaboration', base: 76 },
        { label: 'Focus', base: 73 },
        { label: 'Energy Use', base: 62 },
      ],
      focusNote: 'Mid-rise studios balance focused desk work with steady podium foot traffic.',
    },
    beverly: {
      region: 'Living & Coast',
      typeLabel: 'Hillside Estate',
      capacity: 8,
      traffic: TRAFFIC_HOME,
      roles: ['Homeowner', 'Guest', 'Landscape Host', 'Family'],
      activities: [
        'relaxing beside the courtyard lap pool',
        'hosting friends inside the glass living pavilion',
        'reading on the upper cedar terrace',
        'trimming cypress planters along the motor court',
      ],
      metricDefs: [
        { label: 'Activity', base: 52 },
        { label: 'Comfort', base: 92 },
        { label: 'Rest', base: 88 },
        { label: 'Energy Use', base: 58 },
      ],
      focusNote: 'Evening breezes keep the lap pool deck and living pavilion inviting.',
    },
    malibu: {
      region: 'Living & Coast',
      typeLabel: 'Beachfront House',
      capacity: 6,
      traffic: TRAFFIC_COAST,
      roles: ['Resident', 'Surfer', 'Remote Writer', 'Guest'],
      activities: [
        'opening ocean glass sliders to catch the breeze',
        'watching the late tide from the teak deck',
        'rinsing surfboards near the boardwalk steps',
        'preparing dinner overlooking the shoreline',
      ],
      metricDefs: [
        { label: 'Activity', base: 61 },
        { label: 'Comfort', base: 90 },
        { label: 'Rest', base: 86 },
        { label: 'Energy Use', base: 44 },
      ],
      focusNote: 'Ocean sliders stay open all afternoon as residents enjoy the coastal deck.',
    },
    suburban: {
      region: 'Living & Coast',
      typeLabel: 'Suburban Home',
      capacity: 5,
      traffic: TRAFFIC_HOME,
      roles: ['Homeowner', 'Parent', 'Student', 'Neighbor'],
      activities: [
        'chatting with neighbors on the front porch',
        'gardening beside the backyard patio hedges',
        'cooking dinner while lights warm the windows',
        'walking the dog back from the nearby park',
      ],
      metricDefs: [
        { label: 'Activity', base: 56 },
        { label: 'Comfort', base: 84 },
        { label: 'Rest', base: 82 },
        { label: 'Energy Use', base: 46 },
      ],
      focusNote: 'Porch visits and backyard gatherings peak during late afternoon hours.',
    },
    tikibar: {
      region: 'Living & Coast',
      typeLabel: 'Boardwalk Tiki Bar',
      capacity: 48,
      traffic: TRAFFIC_TIKI,
      roles: ['Bartender', 'Musician', 'Beachgoer', 'Regular'],
      activities: [
        'mixing citrus spritzers under the thatch roof',
        'chatting along the curved timber bar stools',
        'racking boards after a sunset volleyball match',
        'stringing warm amber lanterns for the evening',
      ],
      metricDefs: [
        { label: 'Activity', base: 89 },
        { label: 'Social Buzz', base: 94 },
        { label: 'Rest', base: 68 },
        { label: 'Energy Use', base: 52 },
      ],
      focusNote: 'Lantern light and post-beach crowds bring lively energy to the boardwalk.',
    },
    clubhouse: {
      region: 'Living & Coast',
      typeLabel: 'Golf Clubhouse',
      capacity: 64,
      traffic: TRAFFIC_GOLF,
      roles: ['Club Host', 'Golfer', 'Coach', 'Member'],
      activities: [
        'checking tee times along the stone veranda',
        'reviewing scorecards inside the glass lounge',
        'practicing short chips near the sunlit terrace',
        'hosting lunch after the coastal morning round',
      ],
      metricDefs: [
        { label: 'Activity', base: 74 },
        { label: 'Social Buzz', base: 82 },
        { label: 'Rest', base: 76 },
        { label: 'Energy Use', base: 58 },
      ],
      focusNote: 'Morning golfers and afternoon lounge guests keep the veranda active.',
    },
    pavilion: {
      region: 'Downtown',
      typeLabel: 'Park Pavilion',
      capacity: 52,
      traffic: TRAFFIC_CIVIC,
      roles: ['Park Host', 'Sketcher', 'Visitor', 'Musician'],
      activities: [
        'resting in the shade along the colonnade',
        'sketching trees across the central lawn',
        'meeting colleagues for a walk-and-talk break',
        'listening to acoustic music near the steps',
      ],
      metricDefs: [
        { label: 'Activity', base: 68 },
        { label: 'Collaboration', base: 74 },
        { label: 'Rest', base: 85 },
        { label: 'Energy Use', base: 28 },
      ],
      focusNote: 'Shaded benches and open sightlines draw a steady flow of park visitors.',
    },
    cabin: {
      region: 'Living & Coast',
      typeLabel: 'Timber Cabin',
      capacity: 4,
      traffic: TRAFFIC_HOME,
      roles: ['Resident', 'Guest', 'Writer', 'Hiker'],
      activities: [
        'brewing tea on the timber deck',
        'reading by the cedar-framed window',
        'taking notes in a quiet linen journal',
        'tidying firewood along the entry path',
      ],
      metricDefs: [
        { label: 'Activity', base: 42 },
        { label: 'Focus', base: 88 },
        { label: 'Rest', base: 92 },
        { label: 'Energy Use', base: 34 },
      ],
      focusNote: 'A quiet timber retreat with low energy draw and calm afternoon light.',
    },
    house: {
      region: 'Living & Coast',
      typeLabel: 'Family House',
      capacity: 5,
      traffic: TRAFFIC_HOME,
      roles: ['Homeowner', 'Parent', 'Student', 'Neighbor'],
      activities: [
        'greeting neighbors from the oak front porch',
        'setting up dinner near the garden window',
        'reviewing homework at the dining table',
        'watering herbs along the side walkway',
      ],
      metricDefs: [
        { label: 'Activity', base: 54 },
        { label: 'Comfort', base: 85 },
        { label: 'Rest', base: 83 },
        { label: 'Energy Use', base: 45 },
      ],
      focusNote: 'Warm garden light and family routines anchor the evening block.',
    },
    courtyard: {
      region: 'Living & Coast',
      typeLabel: 'Courtyard Residence',
      capacity: 6,
      traffic: TRAFFIC_HOME,
      roles: ['Resident', 'Architect', 'Guest', 'Host'],
      activities: [
        'sharing coffee around the sheltered teak deck',
        'reading quietly beside the lap pool',
        'admiring afternoon brick shadows in the garden',
        'hosting a relaxed dinner under soft lamps',
      ],
      metricDefs: [
        { label: 'Activity', base: 58 },
        { label: 'Comfort', base: 89 },
        { label: 'Rest', base: 86 },
        { label: 'Energy Use', base: 42 },
      ],
      focusNote: 'The inward brick courtyard shelters quiet outdoor gatherings all day.',
    },
    modern: {
      region: 'Living & Coast',
      typeLabel: 'Modernist Residence',
      capacity: 6,
      traffic: TRAFFIC_HOME,
      roles: ['Resident', 'Designer', 'Remote Worker', 'Guest'],
      activities: [
        'working beside the floor-to-ceiling glass wall',
        'walking out onto the sunlit stone terrace',
        'listening to records in the double-height lounge',
        'checking solar shading across the upper wing',
      ],
      metricDefs: [
        { label: 'Activity', base: 60 },
        { label: 'Creativity', base: 82 },
        { label: 'Rest', base: 81 },
        { label: 'Energy Use', base: 40 },
      ],
      focusNote: 'Deep overhangs keep the glazed living room bright and naturally cool.',
    },
    beach: {
      region: 'Living & Coast',
      typeLabel: 'Coastal Villa',
      capacity: 8,
      traffic: TRAFFIC_COAST,
      roles: ['Resident', 'Guest', 'Swimmer', 'Remote Worker'],
      activities: [
        'watching morning waves from the balcony rail',
        'relaxing beneath the shaded coastal pergola',
        'drying towels along the cedar stair landing',
        'enjoying sunset light over the dune line',
      ],
      metricDefs: [
        { label: 'Activity', base: 62 },
        { label: 'Comfort', base: 91 },
        { label: 'Rest', base: 88 },
        { label: 'Energy Use', base: 44 },
      ],
      focusNote: 'Salt breeze and open coastal decks keep afternoon occupancy high.',
    },
    empty: {
      region: 'Downtown',
      typeLabel: 'Open Parcel',
      capacity: 0,
      traffic: TRAFFIC_EMPTY,
      roles: ['Surveyor', 'Planner', 'Visitor'],
      activities: [
        'checking setback markers along the curb',
        'measuring afternoon sunlight across the lot',
        'walking the perimeter before future design',
      ],
      metricDefs: [
        { label: 'Activity', base: 14 },
        { label: 'Readiness', base: 66 },
        { label: 'Sunlight', base: 82 },
        { label: 'Energy Use', base: 6 },
      ],
      focusNote: 'An open parcel awaiting its future architectural design and program.',
    },
  };

  function clamp(v, a, b) {
    return Math.max(a, Math.min(b, v));
  }

  function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function formatStatus(status) {
    if (status === 'built') return 'Built';
    if (status === 'in-progress') return 'In Progress';
    return 'Open Lot';
  }

  function resolveStyleKey(plot) {
    if (!plot) return 'empty';
    if (plot.status === 'empty') return 'empty';
    if (plot.style && STYLE_PROFILES[plot.style]) return plot.style;
    if (plot.region === 'living') {
      if (plot.district === 'beach') return 'malibu';
      return 'suburban';
    }
    if (plot.district === 'commercial') return 'tower';
    if (plot.district === 'civic') return 'pavilion';
    if (plot.district === 'beach') return 'beach';
    return 'house';
  }

  function resolveRegionLabel(plot, profile) {
    if (plot && (plot.region === 'living' || plot.worldPos)) return 'Living & Coast';
    if (plot && plot.region === 'downtown') return 'Downtown';
    if (plot && (plot.style === 'beverly' || plot.style === 'malibu' || plot.style === 'suburban' || plot.style === 'tikibar' || plot.style === 'clubhouse')) {
      return 'Living & Coast';
    }
    return profile.region;
  }

  function pickAgentName(seed, idx, liveAgents) {
    if (Array.isArray(liveAgents) && liveAgents.length > 0 && idx < liveAgents.length) {
      const a = liveAgents[(seed + idx) % liveAgents.length];
      if (typeof a === 'string' && a.trim()) return a.trim();
      if (a && typeof a.name === 'string' && a.name.trim()) return a.name.trim();
    }
    return FALLBACK_NAMES[(seed + idx * 5) % FALLBACK_NAMES.length];
  }

  function getSnapshot(plot, simTime, liveAgents) {
    const safePlot = plot || { id: 'UNKNOWN', title: 'Unnamed Building', status: 'empty', district: 'commercial' };
    const t = typeof simTime === 'number' && Number.isFinite(simTime) ? simTime : 0;
    const seed = hashString(String(safePlot.id || safePlot.title || 'plot'));
    const styleKey = resolveStyleKey(safePlot);
    const profile = STYLE_PROFILES[styleKey] || STYLE_PROFILES.empty;
    const regionLabel = resolveRegionLabel(safePlot, profile);
    const statusLabel = formatStatus(safePlot.status);

    // Deterministic gentle wave over simTime (zero random flicker)
    const phase = (seed % 360) * (Math.PI / 180);
    const wave = Math.sin(t * 0.22 + phase);
    const slowWave = Math.cos(t * 0.11 + phase * 0.7);

    // In-progress sites operate at reduced occupancy while under construction
    const statusFactor =
      safePlot.status === 'built' ? 1.0 :
      safePlot.status === 'in-progress' ? 0.35 : 0;

    const capacity = profile.capacity;
    let occupantsCount = 0;
    let utilizationPct = 0;
    if (capacity > 0 && statusFactor > 0) {
      const targetRatio = clamp(0.56 + ((seed % 29) / 100) + wave * 0.12, 0.22, 0.96);
      occupantsCount = Math.max(1, Math.round(capacity * statusFactor * targetRatio));
      utilizationPct = clamp(Math.round((occupantsCount / capacity) * 100), 5, 100);
    }

    // Build 12-point hourly traffic curve with subtle deterministic plot offset
    const hourlyTraffic = new Array(12);
    for (let i = 0; i < 12; i++) {
      const baseVal = profile.traffic[i];
      const jitter = Math.round(Math.sin(seed * 0.13 + i * 1.1) * 5 + wave * 3);
      hourlyTraffic[i] = clamp(Math.round(baseVal * (safePlot.status === 'in-progress' ? 0.55 : 1) + jitter), 2, 100);
    }

    // Build 4 concise KPI metric bars
    const metrics = profile.metricDefs.map((def, i) => {
      const drift = Math.round(Math.sin(t * 0.18 + phase + i * 1.4) * 6 + ((seed >> (i * 3)) % 9) - 4);
      const scale = safePlot.status === 'in-progress' && i === 0 ? 0.65 : 1;
      const pct = clamp(Math.round(def.base * scale + drift), 8, 99);
      const value = def.label === 'Energy Use' ? `${pct} kWh` : `${pct}%`;
      return { label: def.label, value, pct };
    });

    // Build deterministic active agents list (merges real liveAgents names when passed)
    const agentCount = safePlot.status === 'empty' ? 2 : clamp(capacity <= 8 ? 3 : 4, 2, 4);
    const activeAgents = [];
    const stepShift = Math.floor(Math.max(0, t) / 18);
    for (let i = 0; i < agentCount; i++) {
      const name = pickAgentName(seed, i, liveAgents);
      const role = profile.roles[(seed + i) % profile.roles.length];
      const activity = profile.activities[(seed + i + stepShift) % profile.activities.length];
      const mood = MOODS[(seed + i * 2 + Math.floor(Math.max(0, t) / 28)) % MOODS.length];
      const energyPct = clamp(Math.round(68 + ((seed + i * 17) % 27) + slowWave * 8), 35, 98);
      activeAgents.push({ name, role, activity, mood, energyPct });
    }

    const buildingName = safePlot.title || safePlot.buildingType || safePlot.id || 'Building';
    const typeLabel = safePlot.buildingType || profile.typeLabel;
    const focusNote = safePlot.status === 'in-progress'
      ? `Construction framing is underway for ${buildingName} with site crews active.`
      : profile.focusNote;

    return {
      buildingName,
      regionLabel,
      typeLabel,
      statusLabel,
      occupantsCount,
      capacity,
      utilizationPct,
      activeAgents,
      metrics,
      hourlyTraffic,
      focusNote,
    };
  }

  global.BuildingAnalytics = {
    getSnapshot,
  };
})(typeof window !== 'undefined' ? window : globalThis);
