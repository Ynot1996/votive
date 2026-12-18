import { RECIPES } from './town/recipes.ts';
import { createStore } from './store.ts';

// Cooking skill. Kept in this browser for now; it moves to the account once
// progress needs to follow you between devices.

const KEY = 'votive.cooking';
/** Experience needed for each skill level. */
export const XP_PER_LEVEL = 100;

export interface CookingState {
  xp: number;
  /** How many times each recipe has been made. */
  made: Record<string, number>;
}

function load(): CookingState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved.xp === 'number') return { xp: saved.xp, made: saved.made ?? {} };
  } catch {
    // No storage (private mode) or bad data: start fresh.
  }
  return { xp: 0, made: {} };
}

export const cooking = createStore<CookingState>(load());

export const levelOf = (xp: number) => Math.floor(xp / XP_PER_LEVEL) + 1;

/** Record a finished dish. A perfect run earns full experience; each mistake costs a fifth. */
export function finishDish(recipeId: string, mistakes: number) {
  const recipe = RECIPES[recipeId];
  const earned = Math.max(Math.round(recipe.xp * 0.2), Math.round(recipe.xp * (1 - 0.2 * mistakes)));
  const s = cooking.get();
  const next = { xp: s.xp + earned, made: { ...s.made, [recipeId]: (s.made[recipeId] ?? 0) + 1 } };
  cooking.set(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Not saved; it still counts for this visit.
  }
  return earned;
}
