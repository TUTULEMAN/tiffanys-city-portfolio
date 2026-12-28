import assert from "node:assert";
import {
  INTERESTS, INTEREST_LIMIT, isInterestId, normalizeInterests, toggleInterest, interestLabels,
} from "../js/interests.js";
import { createBlockyAvatarSvg, createAvatarPreview } from "../js/avatar-3d.js";
import { defaultDesign } from "../js/avatar.js";

// --- Data file: 10 to 12 plain interests, unique ids and labels ---
{
  assert.equal(INTEREST_LIMIT, 6);
  assert.ok(INTERESTS.length >= 10 && INTERESTS.length <= 12, `count=${INTERESTS.length}`);
  assert.ok(Object.isFrozen(INTERESTS), "list is frozen");
  const ids = INTERESTS.map((item) => item.id);
  const labels = INTERESTS.map((item) => item.label);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  assert.equal(new Set(labels).size, labels.length, "labels are unique");
  for (const item of INTERESTS) {
    assert.ok(/^[a-z][a-z0-9-]*$/.test(item.id), `slug id: ${item.id}`);
    assert.ok(typeof item.label === "string" && item.label.length > 1, `label: ${item.label}`);
    assert.deepEqual(Object.keys(item).sort(), ["id", "label"], "data entries carry only id and label");
    assert.ok(Object.isFrozen(item), "entry is frozen");
  }
  for (const expected of ["building", "repair", "growing-food", "care", "teaching", "research", "music", "art", "trade", "exploring"]) {
    assert.ok(ids.includes(expected), `city interest present: ${expected}`);
  }
  // Nothing here can be read as a tier, seed, or test marker.
  const blob = JSON.stringify(INTERESTS);
  assert.ok(!/infant|toddler|adolescent|elder|tier|seed|verifier|sandbox|\bAGI\b/i.test(blob), "no tier or mission wording");
}

// --- Validation on read (fail closed) ---
{
  assert.deepEqual(normalizeInterests(undefined), []);
  assert.deepEqual(normalizeInterests(null), []);
  assert.deepEqual(normalizeInterests("music"), []);
  assert.deepEqual(normalizeInterests({ 0: "music" }), []);
  assert.deepEqual(normalizeInterests([]), []);
  assert.deepEqual(normalizeInterests(["music", "junk", "music", 42, null, "art"]), ["music", "art"],
    "unknown, duplicate and non-string ids are dropped");
  const seven = INTERESTS.slice(0, 7).map((item) => item.id);
  assert.deepEqual(normalizeInterests(seven), seven.slice(0, 6), "list longer than 6 is cut to 6");
  assert.deepEqual(normalizeInterests(INTERESTS.map((item) => item.id)), INTERESTS.slice(0, 6).map((item) => item.id));
  assert.equal(isInterestId("music"), true);
  assert.equal(isInterestId("constructor"), false, "prototype keys are not ids");
  assert.equal(isInterestId("__proto__"), false);
  assert.equal(isInterestId(7), false);
}

// --- Toggle with hard cap 6 ---
{
  assert.equal(INTEREST_LIMIT, 6);
  let state = [];
  const ids = INTERESTS.map((item) => item.id);
  for (let i = 0; i < 6; i += 1) {
    const result = toggleInterest(state, ids[i]);
    assert.equal(result.changed, true);
    assert.equal(result.limitReached, false);
    state = result.interests;
  }
  assert.equal(state.length, 6);
  const seventh = toggleInterest(state, ids[6]);
  assert.equal(seventh.changed, false, "7th pick does nothing");
  assert.equal(seventh.limitReached, true, "7th pick reports limit reached");
  assert.deepEqual(seventh.interests, state, "state is unchanged at the cap");
  const removed = toggleInterest(state, ids[2]);
  assert.equal(removed.changed, true);
  assert.equal(removed.limitReached, false);
  assert.ok(!removed.interests.includes(ids[2]), "second tap removes a pick");
  assert.equal(removed.interests.length, 5);
  const again = toggleInterest(removed.interests, ids[6]);
  assert.equal(again.changed, true, "a freed slot accepts another pick");
  assert.equal(again.interests.length, 6);
  const unknown = toggleInterest(again.interests, "junk");
  assert.equal(unknown.changed, false);
  assert.equal(unknown.limitReached, false);
  assert.equal(toggleInterest(null, "music").changed, true, "bad input starts clean");
}

// --- Labels ---
{
  assert.deepEqual(interestLabels(["music", "art", "junk", "music"]), ["Music", "Art"]);
  assert.deepEqual(interestLabels(undefined), []);
  assert.deepEqual(interestLabels(["building", "repair"]), ["Building", "Repair"]);
}

// --- Blocky SVG fallback and ID card portrait (no DOM, no WebGL needed) ---
{
  const design = { ...defaultDesign(), name: "Marina" };
  const adult = createBlockyAvatarSvg(design, "adult");
  const baby = createBlockyAvatarSvg(design, "baby");
  assert.ok(adult.startsWith("<svg") && adult.endsWith("</svg>"));
  assert.ok(adult.includes('viewBox="0 0 200 260"'));
  assert.ok(adult.includes('aria-hidden="true"'));
  assert.ok((adult.match(/<rect /g) || []).length > 25, "blocky figure is built from rects");
  assert.ok(baby !== adult, "baby has baby proportions");
  assert.ok((adult.match(/<rect /g) || []).length > (adult.match(/<ellipse /g) || []).length, "rects outnumber ellipses");
  assert.ok((adult.match(/<ellipse /g) || []).length <= 1, "only the ground shadow is an ellipse");
  assert.ok(adult.includes("#211914"), "guide belt shade is used");
  assert.ok(adult.includes("#b09665"), "guide brass shade is used");

  const other = createBlockyAvatarSvg({ ...design, hairStyle: "curly", skin: "espresso", glasses: "round", clothes: "sea-jacket" }, "adult");
  assert.notEqual(other, adult, "design changes change the fallback picture");
  assert.ok(other.includes("<circle"), "round glasses use circle rings");
  for (const style of ["short", "bob", "long", "bun", "curly", "bald"]) {
    for (const glasses of ["none", "round", "square", "half-moon"]) {
      const svg = createBlockyAvatarSvg({ ...design, hairStyle: style, glasses }, "baby");
      assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"), `${style}/${glasses}`);
    }
  }
  // Names are never injected into the picture.
  const named = createBlockyAvatarSvg({ ...design, name: "<script>alert(1)</script>" }, "adult");
  assert.equal(named, adult, "name does not change the picture");
  assert.ok(!named.includes("script"));
  // Without THREE the 3D preview reports itself unavailable instead of throwing.
  assert.equal(createAvatarPreview(null), null);
  assert.equal(createAvatarPreview({ appendChild() {} }), null, "no THREE global gives no 3D preview");
}

console.log("all interest tests pass");
