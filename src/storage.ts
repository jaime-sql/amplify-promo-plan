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
  restaurantes: 45,
  ropa: 40,
  calzado: 40,
  belleza: 40,
  automotriz: 40,
  gimnasio: 40,
  salud: 40,
  hogar: 40,
  entretenimiento: 40,
  telecomunicaciones: 40,
  librerias: 40,
  cafeteria: 25,
  hoteles: 40,
  floristeria: 40,
  otros: 40,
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
