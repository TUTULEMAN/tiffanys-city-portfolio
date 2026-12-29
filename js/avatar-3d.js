// Tiffany's City - blocky 3D avatar preview (pass 1B-2).
// Reuses the page's global THREE. No new libraries, models, textures or fonts.
// The figure matches the property guide look: faceted boxes, low-poly spheres
// and the same material palette and roughness values as js/interior.js.
import {
  BABY_PROPORTIONS, HAIR_STYLES, HAIR_COLORS, BODY_TYPES, CLOTHES, GLASSES, SKIN_COLORS, HEIGHTS,
} from "./avatar.js";

const preset = (list, id) => list.find((item) => item.id === id) || list[0];
const round = (value) => Math.round(value * 10) / 10;

// Same fixed shade palette as the property guide in js/interior.js.
const GUIDE_COLORS = Object.freeze({
  belt: 0x211914,
  brass: 0xb09665,
  shoe: 0x38281c,
  feature: 0x2b2420,
  mouth: 0x9c6e5c,
  lanyard: 0x3f4c44,
  roll: 0xeae4d6,
  cheek: 0xe0a08f,
});

const BODY_WIDTH = Object.freeze({ slim: 0.34, average: 0.38, sturdy: 0.45 });
const LEG_WIDTH = Object.freeze({ slim: 0.125, average: 0.14, sturdy: 0.16 });
const TORSO_HEIGHT = 0.56;
const LEG_HEIGHT = Object.freeze({ short: 0.58, medium: 0.68, tall: 0.8 });
const ADULT_X = -0.74;
const BABY_X = 0.78;

// --- Static blocky SVG in the same palette: fallback and ID card portrait ---
const SVG_LEG = Object.freeze({ short: 34, medium: 44, tall: 54 });
const SVG_TORSO_W = Object.freeze({ slim: 48, average: 56, sturdy: 66 });
const SVG_GROUND = 238;

function svgRect(x, y, w, h, fill, rx = 1.5) {
  return `<rect x="${round(x)}" y="${round(y)}" width="${round(w)}" height="${round(h)}" rx="${rx}" fill="${fill}"/>`;
}

export function createBlockyAvatarSvg(design, stage) {
  const p = stage === "baby" ? BABY_PROPORTIONS : { headScale: 1, bodyScale: 1, eyeScale: 1, limbScale: 1 };
  const skin = preset(SKIN_COLORS, design.skin).hex;
  const hair = preset(HAIR_COLORS, design.hairColor).hex;
  const clothes = preset(CLOTHES, design.clothes);
  const hairStyle = preset(HAIR_STYLES, design.hairStyle).id;
  const frame = preset(GLASSES, design.glasses).id;
  const bodyId = preset(BODY_TYPES, design.bodyType).id;
  const heightId = preset(HEIGHTS, design.height).id;

  const cx = 100;
  const legH = SVG_LEG[heightId] * p.limbScale;
  const torsoW = SVG_TORSO_W[bodyId] * p.bodyScale;
  const torsoH = 82 * p.bodyScale;
  const torsoBottom = SVG_GROUND - legH;
  const torsoTop = torsoBottom - torsoH;
  const headW = 60 * p.headScale;
  const headH = 58 * p.headScale;
  const headX = cx - headW / 2;
  const headY = torsoTop - headH + 7 * p.headScale;
  const eyeY = headY + headH * 0.44;
  const eyeS = 5 * p.eyeScale;
  const eyeOff = headW * 0.2;
  const legW = torsoW * 0.27;
  const armW = 11 * p.limbScale;
  const armH = 52 * p.limbScale;
  const shoulderY = torsoTop + torsoH * 0.14;
  const ink = "#2a2623";

  const parts = [];
  parts.push(`<ellipse cx="${cx}" cy="${SVG_GROUND + 4}" rx="${round(torsoW * 0.9)}" ry="5" fill="rgba(29,32,29,0.12)"/>`);

  if (hairStyle === "long" || hairStyle === "bob") {
    const drop = hairStyle === "long" ? 1.15 : 0.95;
    parts.push(svgRect(headX - 3, headY - 2, headW + 6, headH * drop, hair, 4));
  }

  // Arms, hands, legs and shoes.
  [-1, 1].forEach((side) => {
    const ax = side < 0 ? cx - torsoW / 2 - armW + 2 : cx + torsoW / 2 - 2;
    parts.push(svgRect(ax, shoulderY, armW, armH, clothes.top, armW / 2));
    parts.push(svgRect(ax - 1, shoulderY + armH - 4, armW + 2, 3, clothes.accent, 1));
    parts.push(svgRect(ax, shoulderY + armH, armW, armW, skin, 2));
  });
  [-1, 1].forEach((side) => {
    const lx = side < 0 ? cx - 3 - legW : cx + 3;
    parts.push(svgRect(lx, torsoBottom - 3, legW, legH + 3, clothes.pants, 2));
    parts.push(svgRect(lx - 2, SVG_GROUND - 6, legW + 4, 7, "#3b3a36", 2));
  });

  // Jacket, belt, shirt, lapels, buttons and lanyard badge like the guide.
  parts.push(svgRect(cx - torsoW / 2, torsoTop, torsoW, torsoH, clothes.top, 3));
  parts.push(svgRect(cx - torsoW / 2, torsoTop + 3, torsoW, 5, "#211914", 1));
  parts.push(svgRect(cx - 3, torsoTop + 4, 6, 4, "#b09665", 1));
  parts.push(svgRect(cx - torsoW * 0.15, torsoTop + torsoH * 0.1, torsoW * 0.3, torsoH * 0.42, clothes.accent, 1));
  parts.push(svgRect(cx - torsoW * 0.24, torsoTop + torsoH * 0.3, 5, torsoH * 0.34, clothes.top, 1));
  parts.push(svgRect(cx + torsoW * 0.24 - 5, torsoTop + torsoH * 0.3, 5, torsoH * 0.34, clothes.top, 1));
  parts.push(svgRect(cx + 3, torsoTop + torsoH * 0.56, 3.5, 3.5, "#b09665", 1));
  parts.push(svgRect(cx + 3, torsoTop + torsoH * 0.7, 3.5, 3.5, "#b09665", 1));
  parts.push(svgRect(cx - torsoW * 0.16, torsoTop + torsoH * 0.14, 4, torsoH * 0.3, "#3f4c44", 1));
  parts.push(svgRect(cx - torsoW * 0.22, torsoTop + torsoH * 0.28, 11, 13, "#edeae2", 1));

  // Neck, ears and blocky head.
  parts.push(svgRect(cx - torsoW * 0.1, torsoTop - 5, torsoW * 0.2, 10, skin, 1));
  parts.push(svgRect(headX - 5, headY + headH * 0.38, 6, headH * 0.24, skin, 1.5));
  parts.push(svgRect(headX + headW - 1, headY + headH * 0.38, 6, headH * 0.24, skin, 1.5));
  parts.push(svgRect(headX, headY, headW, headH, skin, 5));

  // Hair by style.
  if (hairStyle !== "bald") {
    parts.push(svgRect(headX - 1.5, headY - 4, headW + 3, headH * 0.32, hair, 4));
    if (hairStyle === "bun") parts.push(svgRect(cx - 10, headY - 16, 20, 14, hair, 5));
    if (hairStyle === "bob" || hairStyle === "long") {
      parts.push(svgRect(headX - 4, headY + headH * 0.18, 7, headH * 0.62, hair, 2));
      parts.push(svgRect(headX + headW - 3, headY + headH * 0.18, 7, headH * 0.62, hair, 2));
    }
    if (hairStyle === "curly") {
      [[-0.8, -0.2, 15], [-0.42, -0.36, 17], [0, -0.44, 18], [0.42, -0.36, 17], [0.8, -0.2, 15]]
        .forEach(([dx, dy, size]) => {
          parts.push(svgRect(cx + headW * dx - size / 2, headY + headH * dy - size / 2, size, size, hair, 5));
        });
    }
  }

  if (stage === "baby") {
    [-1, 1].forEach((side) => {
      parts.push(svgRect(cx + side * headW * 0.28 - 4, headY + headH * 0.62, 8, 5, "#e0a08f", 2));
    });
  }

  // Face.
  [-1, 1].forEach((side) => {
    const ex = cx + side * eyeOff;
    parts.push(svgRect(ex - eyeS / 2, eyeY - eyeS / 2, eyeS, eyeS, ink, 1));
    parts.push(svgRect(ex - eyeS * 0.35, eyeY - eyeS * 0.35, eyeS * 0.35, eyeS * 0.35, "#ffffff", 0.6));
    parts.push(svgRect(ex - 4, eyeY - eyeS - 4, 8, 2, hairStyle === "bald" ? "#4a3b30" : hair, 1));
  });
  parts.push(svgRect(cx - 1.5, headY + headH * 0.46, 3, headH * 0.15, "rgba(60,40,30,0.34)", 1));
  parts.push(svgRect(cx - 5, headY + headH * 0.72, 10, 2.5, "#8a4a3f", 1));

  // Glasses.
  if (frame !== "none") {
    const lens = headW * 0.21;
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOff;
      if (frame === "round") {
        parts.push(`<circle cx="${round(ex)}" cy="${round(eyeY)}" r="${round(lens)}" fill="none" stroke="${ink}" stroke-width="1.8"/>`);
      } else if (frame === "square") {
        parts.push(`<rect x="${round(ex - lens)}" y="${round(eyeY - lens * 0.8)}" width="${round(lens * 2)}" height="${round(lens * 1.6)}" rx="1" fill="none" stroke="${ink}" stroke-width="1.8"/>`);
      } else {
        parts.push(`<path d="M ${round(ex - lens)} ${round(eyeY)} A ${round(lens)} ${round(lens)} 0 0 0 ${round(ex + lens)} ${round(eyeY)} Z" fill="none" stroke="${ink}" stroke-width="1.8"/>`);
      }
    });
    parts.push(`<line x1="${round(cx - eyeOff + lens)}" y1="${round(eyeY)}" x2="${round(cx + eyeOff - lens)}" y2="${round(eyeY)}" stroke="${ink}" stroke-width="1.8"/>`);
  }

  return `<svg viewBox="0 0 200 260" role="img" aria-hidden="true" focusable="false">${parts.join("")}</svg>`;
}

// Probe first so a browser without WebGL never logs a renderer error.
function webglAvailable() {
  try {
    const probe = document.createElement("canvas");
    const gl = probe.getContext("webgl2") || probe.getContext("webgl");
    if (!gl) return false;
    const lose = gl.getExtension("WEBGL_lose_context");
    if (lose) lose.loseContext();
    return true;
  } catch {
    return false;
  }
}

// --- WebGL preview: one renderer for the page, figures rebuilt from cached parts ---
export function createAvatarPreview(mount) {
  const THREE = globalThis.THREE;
  if (!THREE || !mount || !webglAvailable()) return null;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch {
    return null;
  }
  renderer.setClearColor(0x000000, 0);
  if (THREE.sRGBEncoding !== undefined) renderer.outputEncoding = THREE.sRGBEncoding;
  if (THREE.ACESFilmicToneMapping !== undefined) renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;
  renderer.domElement.id = "avatar-3d-canvas";
  renderer.domElement.className = "avatar-3d-canvas";
  renderer.domElement.setAttribute("aria-hidden", "true");
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 30);
  camera.position.set(0, 0.95, 5.6);
  camera.lookAt(0, 0.82, 0);

  // Overcast lighting recipe matching the city and interior guide.
  scene.add(new THREE.HemisphereLight(0xdce4ea, 0x3b352d, 0.9));
  const keyLight = new THREE.DirectionalLight(0xfff0d4, 1.15);
  keyLight.position.set(3.2, 5, 5.5);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xc2d0dc, 0.4);
  fillLight.position.set(-4, 3, 2.5);
  scene.add(fillLight);
  const rimLight = new THREE.DirectionalLight(0x9fb0be, 0.35);
  rimLight.position.set(-2.5, 3.2, -3.8);
  scene.add(rimLight);

  // Shared smooth geometry: allocated once, reused by every rebuild.
  const G = {
    box: new THREE.BoxGeometry(1, 1, 1),
    sphere: new THREE.SphereGeometry(1, 14, 10),
    ball: new THREE.SphereGeometry(1, 10, 8),
    cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
    torus: new THREE.TorusGeometry(1, 0.14, 8, 16),
    halfTorus: new THREE.TorusGeometry(1, 0.14, 8, 12, Math.PI),
    disc: new THREE.CircleGeometry(1, 24),
  };

  const materials = new Map();
  function mat(color, roughness = 0.85, metalness = 0) {
    const key = `${color}|${roughness}|${metalness}`;
    if (!materials.has(key)) {
      materials.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness, flatShading: false }));
    }
    return materials.get(key);
  }
  const shadowMat = new THREE.MeshBasicMaterial({ color: 0x1d201d, transparent: true, opacity: 0.13, depthWrite: false });
  const cheekMat = mat(GUIDE_COLORS.cheek, 0.85);

  const root = new THREE.Group();
  const shadows = new THREE.Group();
  scene.add(root, shadows);

  function boxAt(parent, w, h, d, x, yBottom, z, material, rz = 0) {
    const mesh = new THREE.Mesh(G.box, material);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, yBottom + h * 0.5, z);
    if (rz) mesh.rotation.z = rz;
    parent.add(mesh);
    return mesh;
  }

  function limb(parent, w, len, d, x, yTop, z, material) {
    const mesh = new THREE.Mesh(G.box, material);
    mesh.scale.set(w, len, d);
    mesh.position.set(x, yTop - len * 0.5, z);
    parent.add(mesh);
    return mesh;
  }

  function ballAt(parent, material, sx, sy, sz, x, y, z, geometry = G.sphere) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(sx, sy, sz);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  function buildHair(head, style, hair, hs) {
    if (style === "bald") return;
    ballAt(head, hair, 0.142 * hs, 0.13 * hs, 0.148 * hs, 0, 0.042 * hs, -0.018 * hs);
    boxAt(head, 0.245 * hs, 0.19 * hs, 0.11 * hs, 0, -0.105 * hs, -0.085 * hs, hair);
    if (style === "bun") {
      ballAt(head, hair, 0.07 * hs, 0.07 * hs, 0.07 * hs, 0, 0.19 * hs, -0.03 * hs);
    } else if (style === "bob" || style === "long") {
      const drop = style === "long" ? 0.34 : 0.17;
      boxAt(head, 0.26 * hs, drop * hs, 0.12 * hs, 0, -0.12 * hs - (style === "long" ? drop * hs * 0.5 : 0), -0.075 * hs, hair);
      [-1, 1].forEach((side) => {
        boxAt(head, 0.05 * hs, 0.17 * hs, 0.15 * hs, side * 0.122 * hs, -0.11 * hs, 0.002, hair);
      });
    } else if (style === "curly") {
      [
        [-0.95, 0.06, 0.055], [-0.55, 0.15, 0.065], [0, 0.175, 0.07],
        [0.55, 0.15, 0.065], [0.95, 0.06, 0.055],
      ].forEach(([dx, dy, r]) => {
        ballAt(head, hair, r * hs, r * hs, r * hs, dx * 0.14 * hs, dy * hs, -0.015 * hs);
      });
    }
  }

  function buildGlasses(head, frame, hs) {
    if (frame === "none") return;
    const ink = mat(GUIDE_COLORS.feature, 0.9);
    const eyeOff = 0.048 * hs;
    const eyeY = 0.018 * hs;
    const z = 0.142 * hs;
    const lens = 0.04 * hs;
    [-1, 1].forEach((side) => {
      const ex = side * eyeOff;
      if (frame === "round") {
        const ring = new THREE.Mesh(G.torus, ink);
        ring.scale.set(lens, lens * 0.86, 0.03 * hs);
        ring.position.set(ex, eyeY, z);
        head.add(ring);
      } else if (frame === "square") {
        boxAt(head, lens * 2, 0.008 * hs, 0.012, ex, eyeY - lens * 0.8, z, ink);
        boxAt(head, lens * 2, 0.008 * hs, 0.012, ex, eyeY + lens * 0.8 - 0.008 * hs, z, ink);
        [-1, 1].forEach((edge) => {
          boxAt(head, 0.008 * hs, lens * 1.6, 0.012, ex + edge * (lens - 0.004 * hs), eyeY - lens * 0.8, z, ink);
        });
      } else {
        const arc = new THREE.Mesh(G.halfTorus, ink);
        arc.scale.set(lens, lens * 0.82, 0.03 * hs);
        arc.rotation.z = Math.PI;
        arc.position.set(ex, eyeY + 0.004 * hs, z);
        head.add(arc);
      }
    });
    boxAt(head, 0.03 * hs, 0.008 * hs, 0.01, 0, eyeY - 0.004 * hs, z, ink);
  }

  function buildFigure(design, stage) {
    const p = stage === "baby" ? BABY_PROPORTIONS : { headScale: 1, bodyScale: 1, eyeScale: 1, limbScale: 1 };
    const color = (hex) => new THREE.Color(hex).getHex();
    const blazer = mat(color(preset(CLOTHES, design.clothes).top), 0.84);
    const trouser = mat(color(preset(CLOTHES, design.clothes).pants), 0.88);
    const shirt = mat(color(preset(CLOTHES, design.clothes).accent), 0.86);
    const skin = mat(color(preset(SKIN_COLORS, design.skin).hex), 0.82);
    const hair = mat(color(preset(HAIR_COLORS, design.hairColor).hex), 0.88);
    const hairStyle = preset(HAIR_STYLES, design.hairStyle).id;
    const frame = preset(GLASSES, design.glasses).id;
    const bodyId = preset(BODY_TYPES, design.bodyType).id;
    const heightId = preset(HEIGHTS, design.height).id;
    const shoe = mat(GUIDE_COLORS.shoe, 0.56);
    const belt = mat(GUIDE_COLORS.belt, 0.62);
    const brass = mat(GUIDE_COLORS.brass, 0.36, 0.68);
    const feature = mat(GUIDE_COLORS.feature, 0.9);
    const mouth = mat(GUIDE_COLORS.mouth, 0.85);
    const lanyard = mat(GUIDE_COLORS.lanyard, 0.88);
    const roll = mat(GUIDE_COLORS.roll, 0.88);

    const g = new THREE.Group();
    const torsoW = BODY_WIDTH[bodyId] * p.bodyScale;
    const legW = LEG_WIDTH[bodyId] * p.limbScale;
    const legH = LEG_HEIGHT[heightId] * p.limbScale;
    const shoeH = 0.065;
    const armLen = 0.44 * p.limbScale;

    // Shoes and trousers.
    [-1, 1].forEach((side) => {
      boxAt(g, 0.13, shoeH, 0.24, side * 0.095 * p.bodyScale + side * 0.005, 0, 0.04, shoe);
      boxAt(g, legW, legH, 0.15, side * 0.095 * p.bodyScale + side * 0.005, shoeH, 0, trouser);
    });

    // Torso: belt, jacket, shirt, collar, lapels, buttons, lanyard badge.
    const torso = new THREE.Group();
    torso.position.set(0, shoeH + legH, 0);
    g.add(torso);
    const torsoH = TORSO_HEIGHT * p.bodyScale;
    const top = torsoH + 0.05;
    boxAt(torso, torsoW, 0.05, 0.21, 0, 0, 0, belt);
    boxAt(torso, 0.055, 0.04, 0.02, 0, 0.005, 0.11, brass);
    boxAt(torso, torsoW, torsoH, 0.21, 0, 0.05, 0, blazer);
    boxAt(torso, 0.11, torsoH * 0.5, 0.02, 0, 0.05 + torsoH * 0.5, 0.102, shirt);
    boxAt(torso, 0.15, 0.06, 0.15, 0, top - 0.02, 0.01, shirt);
    const lapH = torsoH * 0.46;
    boxAt(torso, 0.065, lapH, 0.025, -0.068 * p.bodyScale, 0.05 + torsoH * 0.56, 0.11, blazer, 0.22);
    boxAt(torso, 0.065, lapH, 0.025, 0.068 * p.bodyScale, 0.05 + torsoH * 0.56, 0.11, blazer, -0.22);
    boxAt(torso, 0.022, 0.022, 0.015, 0.018, 0.05 + torsoH * 0.36, 0.112, brass);
    boxAt(torso, 0.022, 0.022, 0.015, 0.018, 0.05 + torsoH * 0.22, 0.112, brass);
    boxAt(torso, 0.02, torsoH * 0.28, 0.012, -0.085 * p.bodyScale, 0.05 + torsoH * 0.62, 0.116, lanyard);
    boxAt(torso, 0.065, 0.09, 0.012, -0.085 * p.bodyScale, 0.05 + torsoH * 0.45, 0.122, shirt);

    // Left arm hangs; right arm bends out and holds a rolled plan like the guide.
    const shoulderY = top - 0.04;
    const armL = new THREE.Group();
    armL.position.set(-(torsoW / 2 + 0.045 * p.limbScale), shoulderY, 0);
    armL.rotation.z = 0.08;
    limb(armL, 0.1 * p.limbScale, armLen, 0.11, 0, 0, 0, blazer);
    limb(armL, 0.085, 0.03, 0.095, 0, -armLen + 0.04, 0, shirt);
    limb(armL, 0.078, 0.022, 0.088, 0, -armLen + 0.015, 0, brass);
    ballAt(armL, skin, 0.046, 0.052, 0.042, 0, -armLen - 0.03, 0, G.ball);
    torso.add(armL);

    const armR = new THREE.Group();
    armR.position.set(torsoW / 2 + 0.045 * p.limbScale, shoulderY, 0);
    armR.rotation.x = -0.5;
    armR.rotation.z = -0.16;
    limb(armR, 0.1 * p.limbScale, armLen, 0.11, 0, 0, 0, blazer);
    limb(armR, 0.085, 0.03, 0.095, 0, -armLen + 0.04, 0, shirt);
    ballAt(armR, skin, 0.046, 0.052, 0.042, 0, -armLen - 0.03, 0.01, G.ball);
    const tube = new THREE.Mesh(G.cyl, roll);
    tube.scale.set(0.046 * p.limbScale, 0.54 * p.limbScale, 0.046 * p.limbScale);
    tube.position.set(0.03, -armLen - 0.03, 0.1);
    tube.rotation.x = Math.PI * 0.42;
    tube.rotation.z = 0.25;
    armR.add(tube);
    torso.add(armR);

    // Neck and head.
    const neck = new THREE.Mesh(G.cyl, skin);
    neck.scale.set(0.058, 0.11, 0.058);
    neck.position.set(0, top + 0.04, 0);
    torso.add(neck);

    const head = new THREE.Group();
    const hs = p.headScale;
    const es = p.eyeScale;
    head.position.set(0, top + 0.095 + 0.155 * hs, 0.005);
    torso.add(head);

    ballAt(head, skin, 0.135 * hs, 0.155 * hs, 0.14 * hs, 0, 0, 0);
    [-1, 1].forEach((side) => {
      ballAt(head, skin, 0.024 * hs, 0.04 * hs, 0.03 * hs, side * 0.132 * hs, 0.01 * hs, 0, G.ball);
    });
    buildHair(head, hairStyle, hair, hs);

    [-1, 1].forEach((side) => {
      const ex = side * 0.048 * hs;
      ballAt(head, feature, 0.014 * es, 0.012 * es, 0.01 * es, ex, 0.018 * hs, 0.128 * hs, G.ball);
      ballAt(head, mat(0xffffff, 0.9), 0.004 * es, 0.004 * es, 0.004, ex - 0.004 * es, 0.022 * hs, 0.134 * hs, G.ball);
      boxAt(head, 0.036 * hs, 0.009 * hs, 0.01, ex, 0.04 * hs, 0.128 * hs, hairStyle === "bald" ? mat(0x4a3b30, 0.88) : hair);
    });
    boxAt(head, 0.018, 0.042 * hs, 0.022, 0, -0.039 * hs, 0.132 * hs, skin);
    boxAt(head, 0.046 * hs, 0.011 * hs, 0.01, 0, -0.062 * hs, 0.128 * hs, mouth);
    if (stage === "baby") {
      [-1, 1].forEach((side) => {
        ballAt(head, cheekMat, 0.028 * hs, 0.02 * hs, 0.014 * hs, side * 0.078 * hs, -0.04 * hs, 0.118 * hs, G.ball);
      });
    }
    buildGlasses(head, frame, hs);

    return g;
  }

  function addShadows() {
    shadows.clear();
    [[ADULT_X, 0.4], [BABY_X, 0.34]].forEach(([x, r]) => {
      const disc = new THREE.Mesh(G.disc, shadowMat);
      disc.rotation.x = -Math.PI / 2;
      disc.scale.set(r, r * 0.6, 1);
      disc.position.set(x, 0.002, 0.02);
      shadows.add(disc);
    });
  }

  let currentKey = "";
  function update(design) {
    const key = [
      design.hairStyle, design.hairColor, design.bodyType, design.clothes,
      design.glasses, design.skin, design.height,
    ].join("|");
    if (key === currentKey) return;
    currentKey = key;
    root.clear();
    const adult = buildFigure(design, "adult");
    adult.position.x = ADULT_X;
    const baby = buildFigure(design, "baby");
    baby.position.x = BABY_X;
    root.add(adult, baby);
    addShadows();
  }

  let rafId = 0;
  let running = false;
  let startedAt = 0;

  function resize() {
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    if (!w || !h) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const bw = Math.round(w * dpr);
    const bh = Math.round(h * dpr);
    if (renderer.domElement.width !== bw || renderer.domElement.height !== bh) {
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    return true;
  }

  function frame(now) {
    if (!running) return;
    rafId = requestAnimationFrame(frame);
    if (!resize()) return;
    root.rotation.y = Math.sin((now - startedAt) * 0.0008) * 0.28;
    renderer.render(scene, camera);
  }

  function start() {
    if (running) return;
    running = true;
    startedAt = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    rafId = 0;
  }

  return { update, start, stop, resize };
}
