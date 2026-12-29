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
