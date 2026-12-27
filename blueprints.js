/* White modern CAD architectural drawings (Floor Plan, Elevation, Section).
 * Renders crisp black structural walls, pale-blue double-line glazing,
 * furniture/fixture outlines, 4-sided slash-tick dimension chains, and
 * title block on a pure white sheet with compact SVG DOM counts.
 */
(function (global) {
  'use strict';

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function n(v) {
    return Number.isInteger(v) ? v : Math.round(v * 10) / 10;
  }

  // Horizontal dimension with 45-degree architectural slash ticks (3 DOM nodes)
  function dimH(x1, x2, y, label, tick = 5) {
    const t = tick;
    const mx = n((x1 + x2) * 0.5);
    const s = String(label);
    const w = n(s.length * 5.6 + 8);
    const d = `M${n(x1)} ${n(y - t)}v${n(t * 2)}M${n(x2)} ${n(y - t)}v${n(t * 2)}M${n(x1 - 3)} ${n(y)}H${n(x2 + 3)}M${n(x1 - 3)} ${n(y + 3)}l6 -6M${n(x2 - 3)} ${n(y + 3)}l6 -6`;
    return `<path d="${d}" class="c-dim"/><rect x="${n(mx - w * 0.5)}" y="${n(y - 6.5)}" width="${w}" height="13" class="c-dbg"/><text x="${mx}" y="${n(y + 3)}" text-anchor="middle" class="c-dtx">${esc(s)}</text>`;
  }

  // Vertical dimension with 45-degree architectural slash ticks (3 DOM nodes)
  function dimV(x, y1, y2, label, tick = 5) {
    const t = tick;
    const my = n((y1 + y2) * 0.5);
    const s = String(label);
    const w = n(s.length * 5.6 + 8);
    const d = `M${n(x - t)} ${n(y1)}h${n(t * 2)}M${n(x - t)} ${n(y2)}h${n(t * 2)}M${n(x)} ${n(y1 - 3)}V${n(y2 + 3)}M${n(x - 3)} ${n(y1 + 3)}l6 -6M${n(x - 3)} ${n(y2 + 3)}l6 -6`;
    return `<path d="${d}" class="c-dim"/><rect x="${n(x - 6.5)}" y="${n(my - w * 0.5)}" width="13" height="${w}" class="c-dbg"/><text transform="translate(${n(x)},${my}) rotate(-90)" x="0" y="3" text-anchor="middle" class="c-dtx">${esc(s)}</text>`;
  }

  // Double-line pale-blue glazing window (horizontal or vertical)
  function winH(x1, x2, y, t = 5) {
    const y0 = n(y - t * 0.5);
    return `<rect x="${n(x1)}" y="${y0}" width="${n(x2 - x1)}" height="${t}" class="c-glz"/><path d="M${n(x1)} ${n(y - 1)}H${n(x2)}M${n(x1)} ${n(y + 1)}H${n(x2)}" class="c-glz-l"/>`;
  }

  function winV(x, y1, y2, t = 5) {
    const x0 = n(x - t * 0.5);
    return `<rect x="${x0}" y="${n(y1)}" width="${t}" height="${n(y2 - y1)}" class="c-glz"/><path d="M${n(x - 1)} ${n(y1)}V${n(y2)}M${n(x + 1)} ${n(y1)}V${n(y2)}" class="c-glz-l"/>`;
  }

  // Single door leaf + swing arc (hinged at x,y; angle in degrees; sweep 1 or 0)
  function door(x, y, r, angle = 0, flip = false) {
    const sy = flip ? -r : r;
    const sw = flip ? 0 : 1;
    const rad = (angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const lx = n(x + r * cos);
    const ly = n(y + r * sin);
    const ex = n(x - sy * sin);
    const ey = n(y + sy * cos);
    return `<path d="M${n(x)} ${n(y)}L${lx} ${ly}" class="c-door"/><path d="M${lx} ${ly}A${r} ${r} 0 0 ${sw} ${ex} ${ey}" class="c-arc"/>`;
  }

  // Compact room label with optional area/dim sublabel
  function lbl(x, y, name, sub) {
    const t = `<text x="${n(x)}" y="${n(y)}" text-anchor="middle" class="c-lbl">${esc(name)}</text>`;
    return sub ? `${t}<text x="${n(x)}" y="${n(y + 10)}" text-anchor="middle" class="c-sub">${esc(sub)}</text>` : t;
  }

  // Furniture & fixture helpers (batched paths to stay ultra-lightweight)
  function bed(x, y, w, h, head = 'top') {
    let p = '';
    if (head === 'top') {
      const pw = n((w - 10) * 0.5);
      p = `M${n(x + 3)} ${n(y + 3)}h${pw}v10h-${pw}zM${n(x + w - 3 - pw)} ${n(y + 3)}h${pw}v10h-${pw}zM${n(x)} ${n(y + 18)}h${w}M${n(x - 10)} ${n(y + 1)}h8v10h-8zM${n(x + w + 2)} ${n(y + 1)}h8v10h-8z`;
    } else if (head === 'left') {
      const ph = n((h - 10) * 0.5);
      p = `M${n(x + 3)} ${n(y + 3)}h10v${ph}h-10zM${n(x + 3)} ${n(y + h - 3 - ph)}h10v${ph}h-10zM${n(x + 18)} ${n(y)}v${h}M${n(x + 1)} ${n(y - 10)}h10v8h-10zM${n(x + 1)} ${n(y + h + 2)}h10v8h-10z`;
    } else {
      const ph = n((h - 10) * 0.5);
      p = `M${n(x + w - 13)} ${n(y + 3)}h10v${ph}h-10zM${n(x + w - 13)} ${n(y + h - 3 - ph)}h10v${ph}h-10zM${n(x + w - 18)} ${n(y)}v${h}M${n(x + w - 11)} ${n(y - 10)}h10v8h-10zM${n(x + w - 11)} ${n(y + h + 2)}h10v8h-10z`;
    }
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="1.5" class="c-furn"/><path d="${p}" class="c-furn"/>`;
  }

  function dining(x, y, w, h, chairsPerSide = 2) {
    let p = '';
    const step = w / chairsPerSide;
    for (let i = 0; i < chairsPerSide; i++) {
      const cx = n(x + step * i + step * 0.5 - 5);
      p += `M${cx} ${n(y - 7)}h10v5h-10zM${cx} ${n(y + h + 2)}h10v5h-10z`;
    }
    p += `M${n(x - 7)} ${n(y + h * 0.5 - 5)}h5v10h-5zM${n(x + w + 2)} ${n(y + h * 0.5 - 5)}h5v10h-5z`;
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="1.5" class="c-furn"/><path d="${p}" class="c-furn"/>`;
  }

  function sofaL(x, y, w, h, arm = 18, flipX = false) {
    const d = flipX
      ? `M${n(x + w)} ${n(y)}H${n(x)}V${n(y + arm)}H${n(x + w - arm)}V${n(y + h)}H${n(x + w)}Z`
      : `M${n(x)} ${n(y)}H${n(x + w)}V${n(y + arm)}H${n(x + arm)}V${n(y + h)}H${n(x)}Z`;
    const cx = flipX ? x + w - arm - 32 : x + arm + 10;
    const cy = y + arm + 12;
    return `<path d="${d}" class="c-furn"/><rect x="${n(cx)}" y="${n(cy)}" width="28" height="16" rx="1" class="c-furn"/>`;
  }

  function fireplace(x, y, w, h, vertical = false) {
    const d = vertical
      ? `M${n(x + 2)} ${n(y + 4)}v${n(h - 8)}h${n(w - 4)}v-${n(h - 8)}zM${n(x + 2)} ${n(y + 4)}l${n(w - 4)} ${n(h - 8)}`
      : `M${n(x + 4)} ${n(y + 2)}h${n(w - 8)}v${n(h - 4)}h-${n(w - 8)}zM${n(x + 4)} ${n(y + 2)}l${n(w - 8)} ${n(h - 4)}`;
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="c-fp"/><path d="${d}" class="c-furn"/>`;
  }

  function kitchenIsland(x, y, w, h) {
    // Sink double bowl + 4 stove burners inside one clean path
    const sx = n(x + 8);
    const sy = n(y + 4);
    const bx = n(x + w - 26);
    const by = n(y + 5);
    const d = `M${sx} ${sy}h18v12h-18zM${n(sx + 9)} ${sy}v12` +
      `M${bx} ${by}a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0` +
      `M${bx + 11} ${by}a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0` +
      `M${bx} ${by + 9}a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0` +
      `M${bx + 11} ${by + 9}a3.2 3.2 0 1 0 6.4 0a3.2 3.2 0 1 0 -6.4 0`;
    return `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" class="c-furn"/><path d="${d}" class="c-furn"/>`;
  }

  function bathFixtures(x, y, w, h, hasTub = true) {
    // Tub/shower box + vanity + toilet in 2 nodes
    let d = '';
    if (hasTub) {
      d += `M${n(x + 2)} ${n(y + 2)}h${n(w - 4)}v20h-${n(w - 4)}zM${n(x + 6)} ${n(y + 6)}h${n(w - 12)}v12h-${n(w - 12)}zM${n(x + 12)} ${n(y + 12)}h1`;
    } else {
      d += `M${n(x + 2)} ${n(y + 2)}h26v26h-26zM${n(x + 2)} ${n(y + 2)}l26 26M${n(x + 28)} ${n(y + 2)}l-26 26`;
    }
    const vy = y + h - 14;
    d += `M${n(x + 4)} ${n(vy)}h22v11h-22zM${n(x + 11)} ${n(vy + 3)}h8v5h-8z`;
    const tx = x + w - 16;
    const ty = y + h - 18;
    d += `M${n(tx)} ${n(ty)}h12v5h-12zM${n(tx + 1)} ${n(ty + 10)}a5 6 0 1 0 10 0a5 6 0 1 0 -10 0`;
    return `<path d="${d}" class="c-furn"/>`;
  }

  function closetRod(x1, y1, x2, y2) {
    return `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" class="c-dash"/>`;
  }

  function stairs(x, y, w, h, steps = 7) {
    let d = `M${n(x)} ${n(y)}h${n(w)}v${n(h)}h-${n(w)}z`;
    const dy = h / steps;
    for (let i = 1; i < steps; i++) {
      d += `M${n(x)} ${n(y + i * dy)}h${n(w)}`;
    }
    d += `M${n(x + w * 0.5)} ${n(y + h - 4)}V${n(y + 5)}l-3 4m3 -4l3 4`;
    return `<path d="${d}" class="c-furn"/>`;
  }

  function garageDoor(x1, x2, y, label = '22x24') {
    return `<line x1="${n(x1)}" y1="${n(y)}" x2="${n(x2)}" y2="${n(y)}" class="c-gdoor"/><text x="${n((x1 + x2) * 0.5)}" y="${n(y - 16)}" text-anchor="middle" class="c-sub">${esc(label)}</text>`;
  }

  function northArrow(x, y) {
    return `<g transform="translate(${x},${y})"><circle r="13" fill="#fff" stroke="#1c1f22" stroke-width="0.9"/><polygon points="0,-10 3.8,5 0,2 -3.8,5" fill="#1c1f22"/><text y="-16" text-anchor="middle" class="c-lbl" style="font-size:8px">N</text></g>`;
  }

  function scaleBar(x, y, label = 'SCALE 1/8" = 1\'-0"') {
    return `<g transform="translate(${x},${y})"><path d="M0 0h28v4H0zM56 0h28v4H56z" fill="#1c1f22"/><path d="M0 0h112v4H0z" fill="none" stroke="#1c1f22" stroke-width="0.8"/><text y="-5" class="c-sub">${esc(label)}</text><text y="13" class="c-sub">0  8'  16'  32'</text></g>`;
  }

  function titleBlock(plot, viewName) {
    const sheet = viewName === 'plan' ? 'A-101' : viewName === 'elevation' ? 'A-201' : 'A-301';
    const rawTitle = plot.status === 'empty' ? `OPEN LOT ${plot.id || ''}` : (plot.title || `LOT ${plot.id || ''}`);
    const title = rawTitle.toUpperCase().slice(0, 28);
    const viewLabel = viewName === 'plan' ? 'FLOOR PLAN' : viewName === 'elevation' ? 'ELEVATION' : 'SECTION A-A';
    const typeLabel = String(plot.buildingType || plot.style || 'STUDY').toUpperCase();
    return `<g transform="translate(534,404)">
      <rect width="224" height="58" fill="#fff" stroke="#1c1f22" stroke-width="1.1"/>
      <path d="M0 20h224M0 39h224M162 20v38" stroke="#8a929a" stroke-width="0.7" fill="none"/>
      <text x="8" y="13.5" class="c-tb-t">${esc(title)}</text>
      <text x="8" y="32.5" class="c-tb-s">${esc(plot.id || 'A1')}  |  ${esc(typeLabel)}  |  ${viewLabel}</text>
      <text x="8" y="51.5" class="c-tb-s">DATE ${esc(plot.date || '2026-12')}   REV 03</text>
      <text x="193" y="32" text-anchor="middle" class="c-sub" style="font-size:6.5px">SHEET</text>
      <text x="193" y="52" text-anchor="middle" class="c-tb-t" style="font-size:11px">${sheet}</text>
    </g>`;
  }

  // Elevation / Section shared ground & roofline helpers
  function elevGround(y) {
    return `<rect x="86" y="${y}" width="600" height="14" class="c-hatch"/><line x1="70" y1="${y}" x2="688" y2="${y}" class="c-gnd"/>`;
  }

  function buildCabin(view) {
    if (view === 'elevation') {
      return `${elevGround(316)}
        <path d="M168 296v20M286 296v20M418 296v20M548 296v20" stroke="#1c1f22" stroke-width="3"/>
        <rect x="148" y="196" width="184" height="100" class="c-ewall"/>
        <rect x="134" y="184" width="212" height="12" class="c-roof"/>
        <rect x="348" y="138" width="222" height="158" class="c-ewall"/>
        <rect x="330" y="124" width="258" height="14" class="c-roof"/>
        <rect x="172" y="212" width="136" height="68" class="c-glz"/>
        <path d="M217 212v68M262 212v68M172 246h136" class="c-glz-l"/>
        <rect x="374" y="158" width="170" height="122" class="c-glz"/>
        <path d="M430 158v122M486 158v122M374 218h170" class="c-glz-l"/>
        <rect x="148" y="280" width="422" height="16" class="c-hatch-l"/>
        ${lbl(240, 174, 'SEDUM ROOF', '+11\'-0"')}
        ${lbl(459, 114, 'CEDAR OVERHANG', '+15\'-6"')}
        ${dimH(148, 332, 82, '24\'-0"')}
        ${dimH(348, 570, 82, '26\'-6"')}
        ${dimH(148, 570, 58, '54\'-0" TOTAL')}
        ${dimV(110, 184, 296, '11\'-0"')}
        ${dimV(614, 124, 296, '15\'-6"')}
        ${dimV(644, 296, 316, '2\'-6"')}`;
    }
    if (view === 'section') {
      return `${elevGround(316)}
        <rect x="148" y="186" width="184" height="106" class="c-sec"/>
        <rect x="348" y="132" width="222" height="160" class="c-sec"/>
        <path d="M138 174h204v12H138zM336 120h246v12H336zM148 286h422v10H148z" class="c-roof"/>
        <path d="M180 296v20M318 296v20M448 296v20M548 296v20" stroke="#1c1f22" stroke-width="3"/>
        <line x1="348" y1="210" x2="570" y2="210" class="c-dash"/>
        ${bed(378, 184, 46, 26, 'left')}
        ${sofaL(176, 240, 62, 42, 14, false)}
        ${lbl(240, 224, 'LIVING STUDIO', 'CLG. 9\'-4"')}
        ${lbl(478, 174, 'MEZZANINE LOFT', 'CLG. 8\'-0"')}
        ${lbl(459, 254, 'KITCHEN / DINING', 'CLG. 9\'-6"')}
        ${dimH(148, 570, 76, 'SECTION A-A  54\'-0"')}
        ${dimH(148, 332, 356, '24\'-0"')}
        ${dimH(348, 570, 356, '26\'-6"')}
        ${dimV(110, 174, 286, '10\'-0"')}
        ${dimV(614, 120, 286, '14\'-8"')}`;
    }
    // Plan: Cedar Lakehouse Study (detailed CAD white floor plan)
    return `
      <rect x="148" y="294" width="444" height="62" class="c-water"/>
      ${lbl(370, 330, 'REFLECTING WATER BASIN', '1,120 SF')}
      <rect x="148" y="252" width="444" height="42" class="c-deck"/>
      <line x1="148" y1="294" x2="592" y2="294" class="c-dash"/>
      <rect x="148" y="102" width="444" height="150" class="c-wext"/>
      <path d="M318 102v150M426 102v150M426 178h166M512 102v76M318 188h108" class="c-wint"/>
      ${winH(174, 276, 102)}${winH(446, 496, 102)}${winH(174, 286, 252)}${winH(344, 408, 252)}${winH(460, 566, 252)}
      ${winV(148, 126, 224)}${winV(592, 198, 236)}
      ${door(318, 198, 22, 90, false)}${door(426, 146, 20, 90, true)}${door(512, 150, 18, 0, true)}${door(292, 252, 22, 180, true)}
      ${sofaL(162, 118, 72, 64, 18, false)}
      ${fireplace(148, 168, 10, 34, true)}
      ${dining(224, 194, 56, 30, 2)}
      ${kitchenIsland(336, 120, 74, 22)}
      ${bathFixtures(518, 108, 68, 62, true)}
      ${closetRod(328, 196, 416, 196)}
      ${bed(442, 192, 54, 46, 'left')}
      ${lbl(244, 156, 'LIVING', '15.3\' x 18\'')}
      ${lbl(372, 164, 'KITCHEN', '12\' x 10.5\'')}
      ${lbl(372, 222, 'STUDY / CLST', '12\' x 8\'')}
      ${lbl(470, 142, 'BATH / DRESS', '10\' x 9.5\'')}
      ${lbl(524, 222, 'PRIMARY SUITE', '15.3\' x 12\'')}
      ${lbl(370, 276, 'TEAK DECK (6\'-0" DEEP)', '')}
      ${dimH(148, 318, 76, '24\'-0"')}
      ${dimH(318, 426, 76, '15.3\'')}
      ${dimH(426, 592, 76, '24.7\'')}
      ${dimH(148, 592, 54, '64\'')}
      ${dimH(148, 386, 376, '34\'')}
      ${dimH(386, 592, 376, '30\'')}
      ${dimV(114, 102, 252, '24\'')}
      ${dimV(114, 252, 356, '18\'')}
      ${dimV(90, 102, 356, '42\'')}
      ${dimV(620, 102, 178, '11.3\'')}
      ${dimV(620, 178, 252, '12.7\'')}
      ${dimV(644, 102, 356, '42\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildCourtyard(view) {
    if (view === 'elevation') {
      return `${elevGround(316)}
        <rect x="138" y="168" width="160" height="148" class="c-ewall"/>
        <rect x="298" y="216" width="150" height="100" class="c-deck"/>
        <rect x="448" y="148" width="176" height="168" class="c-ewall"/>
        <path d="M126 156h184v12H126zM436 136h200v12H436z" class="c-roof"/>
        <rect x="160" y="192" width="116" height="96" class="c-glz"/>
        <rect x="470" y="176" width="132" height="112" class="c-glz"/>
        <path d="M218 192v96M536 176v112M160 240h116M470 232h132" class="c-glz-l"/>
        ${lbl(373, 258, 'BRICK COURTYARD', 'SCREEN WALL')}
        ${dimH(138, 298, 86, '20\'-0"')}
        ${dimH(298, 448, 86, '18\'-0"')}
        ${dimH(448, 624, 86, '22\'-0"')}
        ${dimH(138, 624, 62, '60\'-0"')}
        ${dimV(106, 156, 316, '18\'-0"')}
        ${dimV(652, 136, 316, '21\'-0"')}`;
    }
    if (view === 'section') {
      return `${elevGround(316)}
        <rect x="138" y="166" width="160" height="150" class="c-sec"/>
        <rect x="448" y="148" width="176" height="168" class="c-sec"/>
        <path d="M128 154h180v12H128zM438 136h196v12H438z" class="c-roof"/>
        <line x1="298" y1="316" x2="448" y2="316" class="c-gnd"/>
        <line x1="448" y1="232" x2="624" y2="232" class="c-dash"/>
        ${dining(176, 286, 62, 24, 2)}
        ${bed(498, 206, 52, 26, 'right')}
        ${lbl(218, 224, 'LIVING / DINING', 'CLG. 11\'-0"')}
        ${lbl(373, 272, 'COURTYARD', 'OPEN TO SKY')}
        ${lbl(536, 186, 'PRIMARY SUITE', 'CLG. 9\'-6"')}
        ${lbl(536, 272, 'GARAGE', '22x24')}
        ${dimH(138, 624, 72, 'SECTION A-A  60\'-0"')}
        ${dimV(106, 154, 316, '18\'-0"')}
        ${dimV(652, 136, 316, '21\'-0"')}`;
    }
    // Plan: Brick Courtyard Residence
    return `
      <rect x="148" y="98" width="444" height="248" class="c-wext"/>
      <rect x="296" y="168" width="152" height="114" class="c-deck"/>
      <path d="M296 168h152v114H296z" class="c-wext" fill="none"/>
      <path d="M296 98v70M448 98v70M148 228h148M448 214h144M296 282v64M448 282v64" class="c-wint"/>
      ${winH(180, 264, 98)}${winH(336, 412, 98)}${winH(482, 560, 98)}
      ${winH(322, 422, 168)}${winV(296, 192, 258)}${winV(448, 192, 258)}${winH(178, 266, 346)}
      ${garageDoor(472, 570, 346, 'GARAGE 22x24')}
      ${door(296, 144, 20, 90, false)}${door(448, 144, 20, 90, true)}${door(256, 228, 20, 180, false)}${door(448, 240, 20, 0, true)}
      ${bed(164, 114, 54, 46, 'top')}
      ${bathFixtures(228, 108, 60, 56, true)}
      ${sofaL(314, 112, 74, 42, 14, false)}
      ${kitchenIsland(466, 116, 76, 22)}
      ${dining(176, 252, 62, 30, 2)}
      ${fireplace(148, 272, 10, 34, true)}
      ${closetRod(314, 304, 430, 304)}
      ${lbl(372, 226, 'COURTYARD', '18\' x 14\'')}
      ${lbl(214, 192, 'MASTER', '15.3\' x 14\'')}
      ${lbl(372, 152, 'LIVING', '')}
      ${lbl(520, 178, 'KITCHEN', '16\' x 13\'')}
      ${lbl(224, 316, 'DINING', '15.3\' x 13\'')}
      ${lbl(372, 326, 'MUD / CLOSET', '')}
      ${dimH(148, 296, 74, '18\'-0"')}
      ${dimH(296, 448, 74, '18\'-0"')}
      ${dimH(448, 592, 74, '24\'-0"')}
      ${dimH(148, 592, 52, '60\'')}
      ${dimH(148, 448, 372, '36\'')}
      ${dimH(448, 592, 372, '24\'')}
      ${dimV(114, 98, 228, '19\'-0"')}
      ${dimV(114, 228, 346, '23\'-0"')}
      ${dimV(90, 98, 346, '42\'')}
      ${dimV(620, 98, 214, '17\'-6"')}
      ${dimV(620, 214, 346, '24\'-6"')}
      ${dimV(644, 98, 346, '42\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildPavilion(view) {
    if (view === 'elevation') {
      return `${elevGround(312)}
        <path d="M132 178 Q372 132 612 178 L612 192 Q372 146 132 192 Z" class="c-roof"/>
        <rect x="164" y="184" width="416" height="128" class="c-glz"/>
        <path d="M233 180v132M302 172v140M372 168v144M442 172v140M511 180v132" class="c-glz-l"/>
        <rect x="330" y="184" width="84" height="128" fill="none" stroke="#1c1f22" stroke-width="1.6"/>
        ${lbl(372, 126, 'CURVED CANOPY ROOF', '+16\'-6"')}
        ${lbl(372, 336, 'LOW-IRON CURTAIN WALL', '')}
        ${dimH(164, 580, 82, '58\'-0"')}
        ${dimH(132, 612, 58, '66\'-0" CANOPY')}
        ${dimV(106, 154, 312, '16\'-6"')}
        ${dimV(640, 184, 312, '13\'-0"')}`;
    }
    if (view === 'section') {
      return `${elevGround(312)}
        <path d="M132 178 Q372 132 612 178 L612 192 Q372 146 132 192 Z" class="c-roof"/>
        <path d="M164 184v128M580 184v128M340 166v146M404 166v146" stroke="#1c1f22" stroke-width="2.4"/>
        <rect x="340" y="184" width="64" height="128" class="c-hatch-l"/>
        ${lbl(252, 248, 'READING HALL', 'OPEN SPAN')}
        ${lbl(372, 248, 'SERVICE', 'CORE')}
        ${lbl(492, 248, 'GALLERY', 'OPEN SPAN')}
        ${dimH(164, 580, 78, 'SECTION A-A  58\'-0"')}
        ${dimV(106, 154, 312, '16\'-6"')}
        ${dimV(636, 184, 312, '13\'-0"')}`;
    }
    // Plan: Curved Glass Pavilion
    return `
      <path d="M150 224 Q150 110 370 110 Q590 110 590 224 Q590 338 370 338 Q150 338 150 224 Z" class="c-deck"/>
      <path d="M174 224 Q174 128 370 128 Q566 128 566 224 Q566 320 370 320 Q174 320 174 224 Z" class="c-glz"/>
      <path d="M174 224 Q174 128 370 128 Q566 128 566 224 Q566 320 370 320 Q174 320 174 224 Z" fill="none" stroke="#1c1f22" stroke-width="3.2"/>
      <rect x="336" y="188" width="68" height="72" class="c-wint"/>
      ${bathFixtures(340, 192, 60, 64, false)}
      ${dining(224, 198, 64, 30, 3)}
      ${sofaL(442, 188, 72, 54, 16, true)}
      ${door(370, 320, 22, -90, false)}${door(370, 128, 22, 90, false)}
      ${lbl(256, 260, 'READING LOUNGE', '22\' x 28\'')}
      ${lbl(478, 272, 'EXHIBITION HALL', '22\' x 28\'')}
      ${lbl(370, 174, 'CORE & WC', '')}
      ${dimH(174, 336, 78, '23\'-0"')}
      ${dimH(336, 404, 78, '12\'-0"')}
      ${dimH(404, 566, 78, '23\'-0"')}
      ${dimH(150, 590, 54, '66\'')}
      ${dimH(174, 566, 368, '58\' GLASS SHELL')}
      ${dimV(114, 128, 320, '36\'')}
      ${dimV(90, 110, 338, '42\'')}
      ${dimV(620, 128, 320, '36\'')}
      ${dimV(644, 110, 338, '42\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildTower(view) {
    if (view === 'elevation') {
      return `${elevGround(362)}
        <rect x="172" y="308" width="400" height="54" class="c-ewall"/>
        <rect x="236" y="108" width="272" height="200" class="c-glz"/>
        <rect x="236" y="108" width="272" height="200" fill="none" stroke="#1c1f22" stroke-width="2.4"/>
        <rect x="278" y="68" width="188" height="40" class="c-ewall"/>
        <path d="M236 142h272M236 175h272M236 208h272M236 241h272M236 274h272M290 108v200M372 108v200M454 108v200" class="c-glz-l"/>
        <rect x="276" y="324" width="192" height="38" class="c-glz"/>
        <line x1="372" y1="36" x2="372" y2="68" stroke="#1c1f22" stroke-width="1.6"/>
        ${lbl(556, 334, 'PODIUM', '+16\'-0"')}
        ${lbl(556, 116, 'ROOF', '+84\'-0"')}
        ${lbl(524, 88, 'CROWN', '+98\'-0"')}
        ${dimH(236, 508, 46, '48\'-0" TOWER')}
        ${dimH(172, 572, 392, '72\'-0" PODIUM')}
        ${dimV(136, 68, 362, '98\'-0"')}
        ${dimV(620, 108, 308, '68\'-0"')}`;
    }
    if (view === 'section') {
      return `${elevGround(362)}
        <rect x="172" y="308" width="400" height="54" class="c-sec"/>
        <rect x="236" y="108" width="272" height="200" class="c-sec"/>
        <rect x="336" y="68" width="72" height="294" class="c-hatch"/>
        <path d="M236 142h272M236 175h272M236 208h272M236 241h272M236 274h272M236 308h272" stroke="#1c1f22" stroke-width="1.8"/>
        ${lbl(372, 224, 'CORE', 'ELEV')}
        ${lbl(284, 130, 'LV 7', '')}${lbl(284, 163, 'LV 6', '')}${lbl(284, 196, 'LV 5', '')}
        ${lbl(284, 229, 'LV 4', '')}${lbl(284, 262, 'LV 3', '')}${lbl(284, 295, 'LV 2', '')}
        ${lbl(458, 338, 'LOBBY', '16\'-0"')}
        ${dimH(236, 508, 52, 'TYP. PLATE  48\'-0"')}
        ${dimV(136, 108, 362, '84\'-0"')}
        ${dimV(620, 308, 362, '16\'-0"')}`;
    }
    // Plan: Tower / Skyscraper typical floor plate
    return `
      <rect x="150" y="96" width="444" height="252" class="c-deck"/>
      <rect x="196" y="122" width="352" height="200" class="c-wext"/>
      <rect x="318" y="176" width="108" height="92" class="c-wint"/>
      <rect x="324" y="182" width="46" height="80" class="c-hatch-l"/>
      ${stairs(376, 184, 44, 76, 8)}
      <path d="M196 222h122M426 222h122M318 122v54" class="c-wint"/>
      ${winH(216, 310, 122)}${winH(436, 528, 122)}${winH(216, 528, 322)}
      ${winV(196, 142, 302)}${winV(548, 142, 302)}
      ${door(318, 162, 18, 90, false)}${door(426, 232, 18, 0, true)}
      ${dining(226, 146, 62, 28, 3)}
      ${sofaL(454, 138, 74, 52, 14, true)}
      ${kitchenIsland(454, 246, 74, 22)}
      ${bathFixtures(214, 242, 68, 66, false)}
      ${lbl(256, 198, 'CONF / WORK', '18\' x 16\'')}
      ${lbl(488, 206, 'ATRIUM LOUNGE', '20\' x 16\'')}
      ${lbl(372, 224, 'CORE', '14\' x 12\'')}
      ${lbl(372, 308, 'SKY BALCONY (5\'-0" CANTILEVER)', '')}
      ${dimH(196, 318, 74, '18\'-0"')}
      ${dimH(318, 426, 74, '14\'-0"')}
      ${dimH(426, 548, 74, '16\'-0"')}
      ${dimH(150, 594, 50, '72\' PODIUM')}
      ${dimH(196, 548, 372, '48\' TOWER')}
      ${dimV(114, 122, 222, '17\'-0"')}
      ${dimV(114, 222, 322, '17\'-0"')}
      ${dimV(90, 96, 348, '46\'')}
      ${dimV(620, 122, 322, '34\'')}
      ${dimV(644, 96, 348, '46\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildModernHouse(view) {
    if (view === 'elevation') {
      return `${elevGround(316)}
        <rect x="136" y="182" width="224" height="134" class="c-ewall"/>
        <rect x="360" y="136" width="248" height="180" class="c-ewall"/>
        <path d="M122 170h252v12H122zM346 122h276v14H346z" class="c-roof"/>
        <rect x="160" y="204" width="176" height="90" class="c-glz"/>
        <rect x="386" y="160" width="196" height="66" class="c-glz"/>
        <rect x="386" y="246" width="110" height="70" class="c-deck"/>
        <line x1="386" y1="264" x2="496" y2="264" class="c-dash"/>
        <path d="M218 204v90M276 204v90M452 160v66M518 160v66" class="c-glz-l"/>
        ${lbl(248, 160, 'TERRACE WING', '+14\'-0"')}
        ${lbl(484, 112, 'UPPER VOLUME', '+19\'-6"')}
        ${dimH(136, 360, 82, '32\'-0"')}
        ${dimH(360, 608, 82, '32\'-0"')}
        ${dimH(136, 608, 58, '64\'-0"')}
        ${dimV(104, 170, 316, '14\'-0"')}
        ${dimV(640, 122, 316, '19\'-6"')}`;
    }
    if (view === 'section') {
      return `${elevGround(316)}
        <rect x="136" y="182" width="224" height="134" class="c-sec"/>
        <rect x="360" y="136" width="248" height="180" class="c-sec"/>
        <path d="M126 170h244v12H126zM350 124h268v12H350z" class="c-roof"/>
        <line x1="360" y1="228" x2="608" y2="228" class="c-dash"/>
        ${sofaL(162, 272, 68, 40, 14, false)}
        ${dining(268, 286, 58, 24, 2)}
        ${bed(404, 200, 54, 28, 'left')}
        ${lbl(248, 224, 'GREAT ROOM', 'CLG. 12\'-0"')}
        ${lbl(484, 184, 'PRIMARY LEVEL', 'CLG. 9\'-6"')}
        ${lbl(484, 276, 'GARAGE', '22x24')}
        ${dimH(136, 608, 72, 'SECTION A-A  64\'-0"')}
        ${dimV(104, 170, 316, '14\'-0"')}
        ${dimV(640, 124, 316, '19\'-6"')}`;
    }
    // Plan: Modern Villa / Gables Family House (rich classic residential CAD plan)
    return `
      <rect x="148" y="96" width="444" height="254" class="c-wext"/>
      <path d="M292 96v126M292 222h-144M424 96v254M424 196h168M218 222v128M346 96v126M292 170h132M424 276h74v74" class="c-wint"/>
      ${winH(172, 256, 96)}${winH(308, 336, 96)}${winH(452, 560, 96)}${winH(170, 204, 350)}${winH(248, 368, 350)}
      ${winV(148, 126, 202)}${winV(592, 124, 176)}${winV(592, 220, 290)}
      ${garageDoor(456, 568, 350, '22x24 GARAGE')}
      ${door(292, 192, 20, 90, false)}${door(242, 222, 20, 0, true)}${door(424, 232, 20, 0, true)}${door(346, 134, 18, 90, true)}${door(424, 146, 20, 90, false)}
      ${bed(162, 114, 56, 46, 'top')}
      ${bathFixtures(226, 104, 60, 58, true)}
      ${closetRod(300, 112, 338, 112)}
      ${bed(358, 108, 52, 44, 'top')}
      ${sofaL(162, 238, 48, 62, 14, false)}
      ${sofaL(240, 240, 72, 48, 16, false)}
      ${fireplace(228, 340, 42, 10, false)}
      ${dining(334, 244, 66, 30, 3)}
      ${kitchenIsland(320, 176, 86, 22)}
      ${bathFixtures(436, 106, 68, 64, false)}
      ${bed(518, 114, 58, 48, 'right')}
      ${stairs(432, 206, 56, 60, 7)}
      ${lbl(218, 192, 'BED 2', '11.3\' x 12\'')}
      ${lbl(384, 158, 'BED 3', '10.5\' x 10\'')}
      ${lbl(316, 322, 'LIVING', '15.3\' x 14\'')}
      ${lbl(366, 294, 'DINING', '')}
      ${lbl(520, 182, 'PRIMARY SUITE', '14.5\' x 13\'')}
      ${lbl(538, 250, 'GARAGE', '22x24')}
      ${dimH(148, 292, 74, '19\'-0"')}
      ${dimH(292, 424, 74, '21\'-0"')}
      ${dimH(424, 592, 74, '24\'-0"')}
      ${dimH(148, 592, 52, '64\'')}
      ${dimH(148, 424, 376, '40\'')}
      ${dimH(424, 592, 376, '24\'')}
      ${dimV(114, 96, 222, '19.5\'')}
      ${dimV(114, 222, 350, '22.5\'')}
      ${dimV(90, 96, 350, '42\'')}
      ${dimV(620, 96, 196, '15.3\'')}
      ${dimV(620, 196, 350, '26.7\'')}
      ${dimV(644, 96, 350, '42\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildBeach(view) {
    if (view === 'elevation') {
      return `${elevGround(316)}
        <path d="M168 272v44M268 272v44M372 272v44M476 272v44M572 272v44" stroke="#1c1f22" stroke-width="3.2"/>
        <rect x="148" y="162" width="444" height="110" class="c-ewall"/>
        <path d="M132 148h476v14H132z" class="c-roof"/>
        <rect x="176" y="182" width="184" height="82" class="c-glz"/>
        <rect x="386" y="182" width="176" height="82" class="c-glz"/>
        <path d="M236 182v82M298 182v82M446 182v82M504 182v82" class="c-glz-l"/>
        <rect x="148" y="256" width="444" height="16" class="c-deck"/>
        ${lbl(370, 134, 'COASTAL OVERHANG', '+17\'-0"')}
        ${lbl(370, 296, 'ELEVATED STILT BASE', '+5\'-6"')}
        ${dimH(148, 592, 78, '60\'-0"')}
        ${dimV(106, 148, 272, '11\'-6"')}
        ${dimV(626, 272, 316, '5\'-6"')}`;
    }
    if (view === 'section') {
      return `${elevGround(316)}
        <path d="M168 272v44M372 272v44M572 272v44" stroke="#1c1f22" stroke-width="3.2"/>
        <rect x="148" y="160" width="444" height="112" class="c-sec"/>
        <path d="M132 146h476v14H132z" class="c-roof"/>
        <line x1="148" y1="264" x2="592" y2="264" stroke="#1c1f22" stroke-width="2"/>
        ${sofaL(184, 224, 68, 36, 12, false)}
        ${bed(488, 232, 54, 28, 'right')}
        ${lbl(264, 206, 'OCEAN LOUNGE', 'CLG. 10\'-0"')}
        ${lbl(496, 206, 'SUITE', 'CLG. 10\'-0"')}
        ${dimH(148, 592, 78, 'SECTION A-A  60\'-0"')}
        ${dimV(106, 146, 264, '11\'-0"')}
        ${dimV(626, 264, 316, '5\'-6"')}`;
    }
    // Plan: Driftwood Beach House / Dune Overlook Villa
    return `
      <rect x="148" y="266" width="444" height="72" class="c-deck"/>
      <line x1="148" y1="338" x2="592" y2="338" class="c-dash"/>
      ${stairs(342, 338, 56, 26, 4)}
      ${lbl(370, 306, 'OCEANFRONT VERANDA DECK', '60\' x 10\'')}
      <rect x="148" y="102" width="444" height="164" class="c-wext"/>
      <path d="M312 102v164M440 102v164M440 182h152M148 182h164" class="c-wint"/>
      ${winH(172, 290, 266)}${winH(336, 418, 266)}${winH(464, 566, 266)}${winH(184, 278, 102)}${winH(472, 558, 102)}
      ${door(312, 198, 20, 90, false)}${door(440, 146, 20, 90, true)}${door(312, 142, 20, 0, true)}${door(440, 224, 20, 0, false)}
      ${sofaL(162, 196, 72, 52, 16, false)}
      ${dining(234, 198, 56, 30, 2)}
      ${kitchenIsland(332, 124, 86, 22)}
      ${bed(164, 114, 56, 48, 'left')}
      ${bathFixtures(448, 110, 68, 62, true)}
      ${bed(462, 194, 58, 48, 'right')}
      ${closetRod(526, 118, 582, 118)}
      ${lbl(232, 164, 'GUEST BED', '14\' x 11\'')}
      ${lbl(376, 174, 'KITCHEN', '18\' x 11\'')}
      ${lbl(224, 256, 'GREAT ROOM', '22\' x 12\'')}
      ${lbl(524, 256, 'PRIMARY SUITE', '20\' x 12\'')}
      ${dimH(148, 312, 76, '22\'-0"')}
      ${dimH(312, 440, 76, '18\'-0"')}
      ${dimH(440, 592, 76, '20\'-0"')}
      ${dimH(148, 592, 52, '60\'')}
      ${dimH(148, 592, 378, '60\' DECK WIDTH')}
      ${dimV(114, 102, 182, '11\'-0"')}
      ${dimV(114, 182, 266, '12\'-0"')}
      ${dimV(90, 102, 338, '33\'')}
      ${dimV(620, 102, 266, '23\'')}
      ${dimV(644, 102, 338, '33\'')}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function buildEmpty(plot, view) {
    const fw = (plot.w || 2) * 24;
    const fh = (plot.h || 2) * 20;
    if (view === 'elevation') {
      return `${elevGround(316)}
        <rect x="172" y="152" width="396" height="164" fill="#fafbfc" stroke="#1c1f22" stroke-width="1.2" stroke-dasharray="6 4"/>
        ${lbl(370, 224, 'ALLOWABLE BUILDING ENVELOPE', `MAX HEIGHT 28'-0"  (${fw}' FRONTAGE)`)}
        ${dimH(172, 568, 76, `${fw}'-0" LOT FRONTAGE`)}
        ${dimV(128, 152, 316, '28\'-0" MAX')}`;
    }
    if (view === 'section') {
      return `${elevGround(316)}
        <rect x="172" y="164" width="396" height="152" fill="#fafbfc" stroke="#1c1f22" stroke-width="1.2" stroke-dasharray="6 4"/>
        <line x1="172" y1="242" x2="568" y2="242" class="c-dash"/>
        ${lbl(370, 204, 'UPPER FLOOR ENVELOPE', 'SETBACK 6\'-0"')}
        ${lbl(370, 282, 'GROUND FLOOR ENVELOPE', 'SLAB EL. +0\'-6"')}
        ${dimH(172, 568, 76, 'SECTION A-A  ZONING ENVELOPE')}
        ${dimV(128, 164, 316, '24\'-0"')}`;
    }
    return `
      <rect x="148" y="96" width="444" height="254" fill="#ffffff" stroke="#1c1f22" stroke-width="1.4"/>
      <rect x="178" y="122" width="384" height="202" fill="#f7f9fb" stroke="#4a86b8" stroke-width="1.2" stroke-dasharray="7 4"/>
      <path d="M148 96L592 350M592 96L148 350" stroke="#e3e8ee" stroke-width="0.9"/>
      ${lbl(370, 214, 'BUILDABLE ENVELOPE', `SETBACK 6'-0" ALL SIDES  (${fw}' x ${fh}')`)}
      ${lbl(370, 240, `OPEN LOT ${plot.id || ''}`, 'READY FOR COMMISSION')}
      ${dimH(148, 178, 76, '6\'')}
      ${dimH(178, 562, 76, `${fw - 12}'-0"`)}
      ${dimH(562, 592, 76, '6\'')}
      ${dimH(148, 592, 52, `${fw}'-0"`)}
      ${dimH(148, 592, 376, `${fw}'-0" FRONTAGE`)}
      ${dimV(114, 96, 350, `${fh}'-0"`)}
      ${dimV(620, 122, 324, `${fh - 12}'-0"`)}
      ${dimV(644, 96, 350, `${fh}'-0"`)}
      ${northArrow(56, 72)}
      ${scaleBar(56, 434)}`;
  }

  function renderBlueprintSVG(plot, view) {
    const p = plot || { id: 'A1', title: 'Study', style: 'modern', w: 2, h: 2 };
    const v = view === 'elevation' || view === 'section' ? view : 'plan';
    let inner;
    if (p.status === 'empty') {
      inner = buildEmpty(p, v);
    } else if (p.style === 'cabin') {
      inner = buildCabin(v);
    } else if (p.style === 'courtyard') {
      inner = buildCourtyard(v);
    } else if (p.style === 'pavilion') {
      inner = buildPavilion(v);
    } else if (p.style === 'tower' || p.style === 'skyscraper') {
      inner = buildTower(v);
    } else if (p.style === 'beach') {
      inner = buildBeach(v);
    } else {
      inner = buildModernHouse(v);
    }

    const needHatch = inner.indexOf('c-hatch') !== -1 || inner.indexOf('c-roof') !== -1;
    const defs = needHatch
      ? `<defs><pattern id="cadHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="#b5bcc4" stroke-width="0.9"/></pattern></defs>`
      : '';

    const css = `.cad-svg{width:100%;height:auto;max-width:900px;display:block;background:#fff;font-family:Inter,'Helvetica Neue',Arial,sans-serif}
.c-wext{fill:#fff;stroke:#1c1f22;stroke-width:5.2;stroke-linejoin:miter}
.c-wint{fill:none;stroke:#2b3036;stroke-width:2.5;stroke-linecap:square}
.c-ewall{fill:#fafbfc;stroke:#1c1f22;stroke-width:2.1}
.c-sec{fill:#fff;stroke:#1c1f22;stroke-width:2.6}
.c-roof{fill:url(#cadHatch);stroke:#1c1f22;stroke-width:1.6}
.c-hatch{fill:url(#cadHatch);stroke:#1c1f22;stroke-width:0.9}
.c-hatch-l{fill:url(#cadHatch);stroke:#8d969f;stroke-width:0.7;opacity:.65}
.c-glz{fill:#eaf3fa;stroke:#4a86b8;stroke-width:1.1}
.c-glz-l{fill:none;stroke:#4a86b8;stroke-width:0.95}
.c-deck{fill:#f6f7f8;stroke:#68717a;stroke-width:1}
.c-water{fill:#eef5fb;stroke:#7eaed4;stroke-width:1}
.c-door{stroke:#1c1f22;stroke-width:1.25;fill:none}
.c-arc{stroke:#68717a;stroke-width:0.8;fill:none;stroke-dasharray:2.5 2}
.c-dash{stroke:#5a626a;stroke-width:0.95;stroke-dasharray:4 3;fill:none}
.c-gdoor{stroke:#1c1f22;stroke-width:1.8;stroke-dasharray:6 3}
.c-furn{fill:#fff;stroke:#5d666f;stroke-width:0.95;stroke-linejoin:round}
.c-fp{fill:#f2f4f6;stroke:#1c1f22;stroke-width:1.2}
.c-gnd{stroke:#1c1f22;stroke-width:2.4}
.c-dim{fill:none;stroke:#495057;stroke-width:0.85}
.c-dbg{fill:#fff;stroke:none}
.c-dtx{fill:#1c1f22;font-size:8.6px;font-weight:500;letter-spacing:0.2px}
.c-lbl{fill:#1c1f22;font-size:8.2px;font-weight:600;letter-spacing:0.65px}
.c-sub{fill:#5a626a;font-size:7px;font-weight:400;letter-spacing:0.35px}
.c-tb-t{fill:#1c1f22;font-size:9.2px;font-weight:700;letter-spacing:0.75px}
.c-tb-s{fill:#4e565e;font-size:7px;font-weight:500;letter-spacing:0.45px}`;

    return `<svg class="cad-svg" viewBox="0 0 780 480" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Architectural ${v} drawing for ${esc(p.title || p.id)}">
${defs}<style>${css}</style>
<rect width="780" height="480" fill="#fff"/>
<rect x="14" y="14" width="752" height="452" fill="none" stroke="#1c1f22" stroke-width="1"/>
<rect x="18" y="18" width="744" height="444" fill="none" stroke="#cfd5dc" stroke-width="0.6"/>
${inner}
${titleBlock(p, v)}
</svg>`;
  }

  global.renderBlueprintSVG = renderBlueprintSVG;
})(window);
