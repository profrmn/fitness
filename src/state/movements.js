// Pure state updates for custom movements and hidden built-ins.

// What the generator needs from the store: pass it as `{ ...options, ...movementLibrary(s) }`.
export const movementLibrary = (s) => ({ custom: s.customMovements || [], disabled: s.disabledMovements || [] });

export function upsertCustomMovement(s, rec) {
  const list = s.customMovements || [];
  const exists = list.some((r) => r.id === rec.id);
  return { ...s, customMovements: exists ? list.map((r) => (r.id === rec.id ? rec : r)) : [rec, ...list] };
}

export function deleteCustomMovement(s, id) {
  return { ...s, customMovements: (s.customMovements || []).filter((r) => r.id !== id) };
}

export function setBuiltinEnabled(s, id, enabled) {
  const off = new Set(s.disabledMovements || []);
  if (enabled) off.delete(id);
  else off.add(id);
  return { ...s, disabledMovements: [...off] };
}

export const restoreBuiltins = (s) => ({ ...s, disabledMovements: [] });
