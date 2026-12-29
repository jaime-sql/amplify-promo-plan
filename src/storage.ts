import type { SelectedCard, TypicalAmounts } from '../data/schema/promo';

const KEY = 'promo-plan.v1';

export interface SavedState {
  cards: SelectedCard[];
  amounts: TypicalAmounts;
}

export const DEFAULT_AMOUNTS: TypicalAmounts = {
  Súper: 80,
  Farmacia: 40,
  Combustible: 60,
  Restaurantes: 45,
  Cafetería: 25,
};

export function loadSavedState(): SavedState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { cards: [], amounts: { ...DEFAULT_AMOUNTS } };
    const parsed = JSON.parse(raw) as Partial<SavedState>;
    const cards = Array.isArray(parsed.cards)
      ? parsed.cards.filter(
          (card): card is SelectedCard =>
            !!card && typeof card.bank === 'string' && typeof card.product === 'string',
        )
      : [];
    const amounts = { ...DEFAULT_AMOUNTS, ...(parsed.amounts ?? {}) };
    return { cards, amounts };
  } catch {
    return { cards: [], amounts: { ...DEFAULT_AMOUNTS } };
  }
}

export function saveState(state: SavedState): void {
  localStorage.setItem(KEY, JSON.stringify(state));
}
