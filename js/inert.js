// Shared background inert lock for modal layers and drawer sheets.
export function createInertLock() {
  let inerted = [];
  return {
    set(layer) {
      for (const el of inerted) el.inert = false;
      inerted = [];
      for (const el of layer.parentElement.children) {
        if (el === layer || el.inert) continue;
        el.inert = true;
        inerted.push(el);
      }
    },
    clear() {
      for (const el of inerted) el.inert = false;
      inerted = [];
    },
  };
}

export function focusableIn(layer) {
  return Array.from(layer.querySelectorAll('button, input, select, textarea, a[href], [tabindex]:not([tabindex="-1"])'))
    .filter((el) => !el.disabled && el.getClientRects().length > 0);
}

export function trapTab(event, layer) {
  const items = focusableIn(layer);
  if (!items.length) return;
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (!layer.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  } else if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}
