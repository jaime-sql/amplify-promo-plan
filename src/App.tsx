import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { SelectedCard } from '../data/schema/promo';
import { CardFace } from './cards/CardFace';
import { buildCatalog } from './cards/catalog';
import { cardDisplayName, productChipLabel, shortBank } from './cards/faces';
import {
  calculatePlan,
  formatDayLong,
  formatDayShort,
  formatHeroEyebrow,
  relativeDayLabel,
  toISODate,
} from './calculator';
import type { RankedPurchase } from './calculator';
import { loadDataset, loadProducts } from './data/loadDataset';
import {
  categoryPhrase,
  limitCopy,
  moneyParts,
  plainMoney,
  priorStepLabel,
  priorStepTimingWord,
} from './format';
import { loadSavedState, saveState } from './storage';

const loaded = loadDataset();
const loadedProducts = loadProducts();

function localToday(): string {
  return toISODate(new Date());
}

function sameCard(a: SelectedCard, b: SelectedCard): boolean {
  return a.bank === b.bank && a.product === b.product;
}

function Money({ value, className }: { value: number; className?: string }) {
  const parts = moneyParts(value);
  return (
    <span className={`num${className ? ` ${className}` : ''}`}>
      <span className="cur">$</span>
      {parts.sign}
      {parts.whole}
      {parts.cents ? <span className="cents">.{parts.cents}</span> : null}
    </span>
  );
}

function Icon({ name }: { name: 'lock' | 'check' | 'bell' | 'clip' | 'bolt' | 'down' | 'pen' }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (name === 'lock') {
    return (
      <svg {...common}>
        <rect x="4" y="10" width="16" height="11" rx="2.5" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3" />
      </svg>
    );
  }
  if (name === 'check') {
    return (
      <svg {...common}>
        <path d="M5 12.5l4.5 4.5L19 7.5" />
      </svg>
    );
  }
  if (name === 'bell') {
    return (
      <svg {...common}>
        <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
        <path d="M10 20a2 2 0 0 0 4 0" />
      </svg>
    );
  }
  if (name === 'clip') {
    return (
      <svg {...common}>
        <rect x="5" y="4" width="14" height="17" rx="2.5" />
        <path d="M9 4.5h6v3H9z" />
        <path d="M9 12h6M9 16h4" />
      </svg>
    );
  }
  if (name === 'bolt') {
    return (
      <svg {...common}>
        <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" />
      </svg>
    );
  }
  if (name === 'pen') {
    return (
      <svg className="pen" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20h4L19 9l-4-4L4 16z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

function priorIcon(step: string | null): 'bell' | 'clip' | 'bolt' | 'check' {
  if (step === 'reportar') return 'bell';
  if (step === 'inscribirse' || step === 'appointment') return 'clip';
  if (step === 'activar' || step === 'code') return 'bolt';
  return 'check';
}

export default function App() {
  const today = localToday();
  const catalog = useMemo(() => buildCatalog(loaded.dataset.promos, loadedProducts), []);
  const saved = useMemo(() => loadSavedState(), []);
  const [cards, setCards] = useState<SelectedCard[]>(saved.cards);
  const [amounts, setAmounts] = useState(saved.amounts);
  const [openBank, setOpenBank] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveState({ cards, amounts });
  }, [cards, amounts]);

  useEffect(() => {
    document.body.classList.toggle('has-plan', cards.length > 0);
  }, [cards.length]);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const liveAmounts = useMemo(() => {
    if (!editing) return amounts;
    const parsed = parseFloat(draft.replace(/,/g, ''));
    const next = { ...amounts };
    const purchaseCategory = editing.split('|')[1];
    if (purchaseCategory) {
      next[purchaseCategory] = Number.isNaN(parsed) || parsed < 0 ? 0 : parsed;
    }
    return next;
  }, [amounts, draft, editing]);

  const plan = useMemo(
    () =>
      calculatePlan({
        rules: loaded.dataset.promos,
        cards,
        amounts: liveAmounts,
        today,
      }),
    [cards, liveAmounts, today],
  );

  const example = loaded.example;
  const allProducts = catalog.flatMap((bank) => bank.products.map((product) => ({ bank: bank.bank, product })));
  const allAdded = allProducts.length > 0 && allProducts.every((item) => cards.some((card) => sameCard(card, item)));

  function commitEdit() {
    if (!editing) return;
    const category = editing.split('|')[1];
    const parsed = parseFloat(draft.replace(/,/g, ''));
    if (category && !Number.isNaN(parsed) && parsed >= 0) {
      setAmounts((current) => ({ ...current, [category]: Math.round(parsed * 100) / 100 }));
    }
    setEditing(null);
    setDraft('');
  }

  function cancelEdit() {
    setEditing(null);
    setDraft('');
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && openRow && !editing) setOpenRow(null);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openRow, editing]);

  return (
    <>
      {example ? (
        <div className="banner">Datos de ejemplo / Example data. Ninguna cifra, comercio ni promo es real.</div>
      ) : null}
      <main>
        <header className="top wrap">
          <div className="brand">
            <span className="logo">P</span>
            <span className="name">Promo Plan</span>
          </div>
          <span className="country">
            <span className="sv">SV</span>El Salvador
          </span>
        </header>
        <section className="intro wrap">
          <h1>
            Qué comprar, qué día y <em>con qué tarjeta.</em>
          </h1>
          <p className="lead">
            Otras apps te listan o filtran promos. Acá te decimos <strong>qué comprar, qué día y con qué tarjeta</strong>, y{' '}
            <strong>cuánto ahorrás de verdad</strong> después de la letra pequeña: topes, mínimos y días.
          </p>
        </section>
        <div className="wrap layout">
          <section className="cards-sec" aria-labelledby="h-cards">
            <div className="panel picker">
              <div className="pk-head">
                <h2 id="h-cards">{cards.length ? 'Tus tarjetas' : 'Elegí tus tarjetas'}</h2>
                {cards.length ? (
                  <span className="cnt">
                    {cards.length} {cards.length === 1 ? 'agregada' : 'agregadas'}
                  </span>
                ) : null}
              </div>
              {!cards.length ? (
                <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
                  Tocá un banco y después su producto. Se agrega al toque.
                </p>
              ) : null}
              {cards.length ? (
                <div className="saved-chips" aria-label="Tarjetas agregadas">
                  {cards.map((card) => (
                    <span className="schip" key={`${card.bank}-${card.product}`} title={cardDisplayName(card.product)}>
                      <CardFace bank={card.bank} product={card.product} className="face-chip" />
                      <span className="t">
                        <span className="full">
                          {shortBank(card.bank)}
                          <small>{productChipLabel(card.bank, card.product)}</small>
                        </span>
                        <span className="short">{shortBank(card.bank)}</span>
                      </span>
                      <button
                        type="button"
                        className="x"
                        aria-label={`Quitar ${card.product}`}
                        onClick={() => {
                          setCards((current) => current.filter((item) => !sameCard(item, card)));
                          setOpenRow(null);
                        }}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="banks">
                {allAdded && !openBank ? (
                  <span className="allin">
                    <Icon name="check" /> Ya agregaste las {allProducts.length} tarjetas disponibles.
                  </span>
                ) : (
                  <>
                    <span className="lbl">{cards.length ? 'Agregar:' : 'Banco:'}</span>
                    {catalog.map((bank) => {
                      const done = bank.products.every((product) =>
                        cards.some((card) => card.bank === bank.bank && card.product === product),
                      );
                      const on = openBank === bank.bank;
                      if (done && !on) return null;
                      const preview = bank.products[0];
                      return (
                        <button
                          type="button"
                          key={bank.bank}
                          className={`bchip${on ? ' on' : ''}${done ? ' done' : ''}`}
                          aria-pressed={on}
                          onClick={() => setOpenBank(on ? null : bank.bank)}
                        >
                          <CardFace bank={bank.bank} product={preview} className="face-bank" />
                          <span className="full">{bank.bank === 'BAC' ? 'BAC Credomatic' : bank.bank === 'Cuscatlán' ? 'Banco Cuscatlán' : bank.bank}</span>
                          <span className="short">{shortBank(bank.bank)}</span>
                          {done ? (
                            <span className="ck" aria-label="ya agregada">
                              ✓
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
              {openBank ? (
                <div className="prods" role="group" aria-label={`Productos de ${openBank}`}>
                  <span className="lbl">Tocá el producto para agregarlo:</span>
                  {catalog
                    .find((bank) => bank.bank === openBank)
                    ?.products.map((product) => {
                      const added = cards.some((card) => card.bank === openBank && card.product === product);
                      return (
                        <button
                          type="button"
                          className="pchip"
                          key={product}
                          disabled={added}
                          onClick={() => {
                            if (!added) setCards((current) => [...current, { bank: openBank, product }]);
                            setOpenBank(null);
                          }}
                        >
                          <CardFace bank={openBank} product={product} className="face-chip" />
                          <span>{productChipLabel(openBank, product)}</span>
                          {added ? <span>✓ Ya agregada</span> : <span className="plus" aria-hidden="true">＋</span>}
                        </button>
                      );
                    })}
                </div>
              ) : null}
              <p className="privacy">
                <span>
                  <Icon name="lock" /> Solo banco y producto.
                  <span className="long">&nbsp;Sin número, límite, saldo, clave ni correo.</span>
                </span>
                <span>
                  <Icon name="check" /> Sin cuenta. Se guarda solo en este navegador.
                </span>
              </p>
            </div>
          </section>
          <PlanSection
            cards={cards}
            catalog={catalog}
            plan={plan}
            today={today}
            example={example}
            openRow={openRow}
            editing={editing}
            draft={draft}
            inputRef={inputRef}
            onToggle={(id) => {
              if (editing) commitEdit();
              setOpenRow((current) => (current === id ? null : id));
            }}
            onEdit={(purchase) => {
              setEditing(purchase.id);
              setDraft(String(liveAmounts[purchase.category] ?? purchase.amount));
            }}
            onDraft={(value) => setDraft(value.replace(/[^0-9.,]/g, ''))}
            onCommit={commitEdit}
            onCancel={cancelEdit}
          />
        </div>
      </main>
    </>
  );
}

function PlanSection({
  cards,
  catalog,
  plan,
  today,
  example,
  openRow,
  editing,
  draft,
  inputRef,
  onToggle,
  onEdit,
  onDraft,
  onCommit,
  onCancel,
}: {
  cards: SelectedCard[];
  catalog: { bank: string; products: string[] }[];
  plan: ReturnType<typeof calculatePlan>;
  today: string;
  example: boolean;
  openRow: string | null;
  editing: string | null;
  draft: string;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  onToggle: (id: string) => void;
  onEdit: (purchase: RankedPurchase) => void;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  if (!cards.length) {
    return (
      <section className="plan-sec" aria-label="Tu plan">
        <EmptyPlan catalog={catalog} />
      </section>
    );
  }
  if (!plan.purchases.length) {
    return (
      <section className="plan-sec" aria-label="Tu plan">
        <EmptyPlan catalog={catalog} message="Tus tarjetas no tienen compras en este plan." />
      </section>
    );
  }

  const names = cards.map((card) => card.product).join(', ');
  const partial = cards.length < catalog.flatMap((bank) => bank.products).length;

  return (
    <section className="plan-sec" aria-label="Tu plan">
      <Hero plan={plan} today={today} example={example} />
      <div className="week">
        <div className="week-head">
          <div>
            <h3>Tu semana</h3>
            <div className="sub">Por día, y dentro de cada día por ahorro. Tocá una fila para ver la cuenta.</div>
          </div>
          <div className="tot">
            <div className="v">
              <Money value={plan.totalSavings} />
            </div>
            <div className="l">Ahorro real total</div>
          </div>
        </div>
        {plan.days.map((day) => (
          <div className="daygrp" key={day.date}>
            <div className="daylbl">
              <span className="dn">{formatDayLong(day.date)}</span>
              <span className={`rel${day.date === today ? ' hoy' : ''}`}>{relativeDayLabel(day.date, today)}</span>
              <span className="ds">{plainMoney(day.savings)}</span>
            </div>
            {day.purchases.map((purchase) => (
              <PurchaseRow
                key={purchase.id}
                purchase={purchase}
                today={today}
                example={example}
                open={openRow === purchase.id}
                editing={editing === purchase.id}
                draft={draft}
                inputRef={inputRef}
                onToggle={() => onToggle(purchase.id)}
                onEdit={() => onEdit(purchase)}
                onDraft={onDraft}
                onCommit={onCommit}
                onCancel={onCancel}
              />
            ))}
          </div>
        ))}
        <div className="week-foot">
          <span>
            {plan.purchases.length}{' '}
            {plan.purchases.length === 1
              ? example
                ? 'compra de ejemplo'
                : 'compra'
              : example
                ? 'compras de ejemplo'
                : 'compras'}
            , con topes y mínimos aplicados.
            {plan.uncappedTotal > plan.totalSavings ? (
              <>
                {' '}
                Sin la letra pequeña parecerían <b>{plainMoney(plan.uncappedTotal)}</b>.
              </>
            ) : null}
          </span>
          <span>1 = mayor ahorro de la semana</span>
        </div>
      </div>
      {partial ? (
        <p className="plan-note">
          <b>Plan parcial:</b> solo con {cards.length === 1 ? 'tu tarjeta agregada' : `tus ${cards.length} tarjetas agregadas`} (
          {names}). Tocá otro banco para sumar su tarjeta.
        </p>
      ) : null}
      {example ? (
        <p className="foot">
          Datos de ejemplo. Comercios, promos, topes y montos son ficticios y sirven solo para mostrar cómo se calcula el ahorro
          real.
        </p>
      ) : null}
    </section>
  );
}

function EmptyPlan({
  catalog,
  message,
}: {
  catalog: { bank: string; products: string[] }[];
  message?: string;
}) {
  const faces = catalog.flatMap((bank) => bank.products.map((product) => ({ bank: bank.bank, product }))).slice(0, 3);
  return (
    <div className="plan-empty">
      <p className="eyebrow muted">{message ? 'Sin compras' : 'Cuando agregués tu primera tarjeta'}</p>
      <h3 style={{ marginTop: 6 }}>{message || 'Acá aparece qué pagar hoy y tu semana, día por día.'}</h3>
      <div className="faces-row">
        {faces.map((face) => (
          <CardFace key={face.product} bank={face.bank} product={face.product} className="face-empty" />
        ))}
      </div>
      <div className="promise">
        <div>
          <div className="k">01</div>
          <div className="t">Qué pagar hoy</div>
          <div className="d">Una tarjeta grande arriba: qué comprar hoy, con qué tarjeta y cuánto ahorrás.</div>
        </div>
        <div>
          <div className="k">02</div>
          <div className="t">Tu semana en una lista</div>
          <div className="d">Una fila por compra: día, tarjeta, qué comprar y ahorro real. La cuenta se abre al tocarla.</div>
        </div>
        <div>
          <div className="k">03</div>
          <div className="t">Cuánto ahorrás de verdad</div>
          <div className="d">Con topes y mínimos aplicados. Los montos típicos ya vienen puestos y los podés cambiar.</div>
        </div>
      </div>
    </div>
  );
}

function Hero({
  plan,
  today,
  example,
}: {
  plan: ReturnType<typeof calculatePlan>;
  today: string;
  example: boolean;
}) {
  const top = (
    <div className="hero-top">
      <span className="eyebrow">{formatHeroEyebrow(today)}</span>
      {example ? <span className="tag-ex">Datos de ejemplo</span> : null}
    </div>
  );

  if (!plan.hero) {
    const next = plan.nextPurchase;
    const nextText = next
      ? ` Tu próxima compra del plan es el ${formatDayLong(next.date).toLowerCase()}.`
      : '';
    return (
      <div className="hero none">
        {top}
        <div className="hero-body">
          <div />
          <h2>Hoy no hay compras con tus tarjetas.</h2>
        </div>
        {nextText ? <p className="more">{nextText.trim()}</p> : null}
      </div>
    );
  }

  const item = plan.hero;
  const phrase = categoryPhrase(item.category);
  const sentence =
    item.savings > 0 ? (
      <>
        Hoy pagá {phrase} con <span className="cardname">{cardDisplayName(item.product)}</span> y ahorrás{' '}
        <span className="sv">{plainMoney(item.savings)}</span>
      </>
    ) : (
      <>
        Hoy {phrase} con <span className="cardname">{cardDisplayName(item.product)}</span>: ahorrás <span className="sv">$0</span>
      </>
    );
  const prior = priorStepLabel(item.priorStep);
  const limit = limitCopy(item);

  return (
    <div className="hero">
      {top}
      <div className="hero-body">
        <CardFace bank={item.bank} product={item.product} className="face-hero" />
        <div>
          <h2>{sentence}</h2>
          {item.priorStep || item.savings === 0 ? (
            <div className="hero-meta">
              {item.priorStep ? (
                <>
                  <span className="before-k">{priorStepTimingWord(item.priorStep, item.priorStepTiming)}</span>
                  <span className={`badge ${prior.kind}`}>
                    <Icon name={priorIcon(item.priorStep)} />
                    {prior.label}
                  </span>
                </>
              ) : null}
              {item.savings === 0 ? <span className="badge b-report">{limit.text}</span> : null}
            </div>
          ) : null}
          {plan.todayOthers.length ? (
            <p className="more">
              También hoy:{' '}
              {plan.todayOthers.map((other, index) => (
                <span key={other.id}>
                  {index ? '; ' : ''}
                  {other.category.toLowerCase()} con {cardDisplayName(other.product)}, ahorrás{' '}
                  <b>{plainMoney(other.savings)}</b>
                </span>
              ))}
              .
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PurchaseRow({
  purchase,
  today,
  example,
  open,
  editing,
  draft,
  inputRef,
  onToggle,
  onEdit,
  onDraft,
  onCommit,
  onCancel,
}: {
  purchase: RankedPurchase;
  today: string;
  example: boolean;
  open: boolean;
  editing: boolean;
  draft: string;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  onToggle: () => void;
  onEdit: () => void;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const belowMin = purchase.limitingCondition === 'minimum';
  const prior = priorStepLabel(purchase.priorStep);
  const limit = limitCopy(purchase);
  const dayName = formatDayLong(purchase.date).split(' ')[0];

  return (
    <div className={`row${open ? ' open' : ''}`}>
      <div
        className="row-main"
        role="button"
        tabIndex={0}
        aria-expanded={open}
        onClick={onToggle}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            onToggle();
          }
        }}
      >
        <CardFace bank={purchase.bank} product={purchase.product} className="face-row" />
        <span className="what">
          <span className="daytag">
            <b>
              {dayName.slice(0, 3)} {formatDayShort(purchase.date).split(' ')[1]}
            </b>{' '}
            {formatDayShort(purchase.date).split(' ').slice(2).join(' ')}
            {purchase.date === today ? ' · Hoy' : ''}
          </span>
          <span className="cat">
            <span className={`rankdot${purchase.rank === 1 && purchase.savings > 0 ? ' best' : ''}`} title="Lugar por ahorro">
              {purchase.rank}
            </span>
            {purchase.category}
          </span>
          <span className="mer">{purchase.merchant}</span>
          {belowMin && purchase.minimum != null ? (
            <span className="why">Mínimo {plainMoney(purchase.minimum)}: no aplica</span>
          ) : null}
          <span className="cardn desk-card">{cardDisplayName(purchase.product)}</span>
        </span>
        <span className="amt">
          <span className="k">Compra</span>
          {editing ? (
            <input
              ref={inputRef}
              className="amt-in"
              type="text"
              inputMode="decimal"
              value={draft}
              aria-label={`Monto de la compra de ${purchase.category} en dólares`}
              onClick={(event) => event.stopPropagation()}
              onChange={(event) => onDraft(event.target.value)}
              onBlur={onCommit}
              onKeyDown={(event) => {
                event.stopPropagation();
                if (event.key === 'Enter') {
                  event.preventDefault();
                  onCommit();
                } else if (event.key === 'Escape') {
                  event.preventDefault();
                  onCancel();
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="amt-btn"
              aria-label={`Monto típico de ${purchase.category}: ${plainMoney(purchase.amount)}. Tocá para cambiarlo`}
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
            >
              {plainMoney(purchase.amount)}
              <Icon name="pen" />
            </button>
          )}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="sv">
            <span className={`v num${purchase.savings === 0 ? ' zero' : ''}`}>
              <span className="cur">$</span>
              {plainMoney(purchase.savings).slice(1)}
            </span>
            <span className="l">ahorrás</span>
          </span>
          <span className="chev" aria-hidden="true">
            <Icon name="down" />
          </span>
        </span>
      </div>
      {open ? (
        <div className="detail">
          <div className="payline">
            <span className="k">Pagá con</span>
            <CardFace bank={purchase.bank} product={purchase.product} className="face-chip" />
            <b>{cardDisplayName(purchase.product)}</b>
            <span className="muted">{formatDayLong(purchase.date)}</span>
            <span className="k" style={{ marginLeft: 6 }}>
              {priorStepTimingWord(purchase.priorStep, purchase.priorStepTiming)}
            </span>
            <span className={`badge ${prior.kind}`}>
              <Icon name={priorIcon(purchase.priorStep)} />
              {prior.label}
            </span>
            <span className="muted">Lugar {purchase.rank} por ahorro</span>
          </div>
          <div className="calc">
            <div className="k">Ahorro real · la cuenta</div>
            <ol>
              <li>
                <span className="op" />
                <span>
                  {purchase.percent}% de {plainMoney(purchase.amount)} = <b>{plainMoney(purchase.rawSavings)}</b>
                </span>
              </li>
              {belowMin && purchase.minimum != null ? (
                <li>
                  <span className="op">→</span>
                  <span>
                    pero la compra mínima es <b>{plainMoney(purchase.minimum)}</b> y {plainMoney(purchase.amount)} no llega
                  </span>
                </li>
              ) : purchase.limitingCondition === 'cap' && purchase.cap != null ? (
                <li>
                  <span className="op">→</span>
                  <span>
                    pero el tope es <b>{plainMoney(purchase.cap)}</b>
                  </span>
                </li>
              ) : (
                <li>
                  <span className="op">→</span>
                  <span>
                    {purchase.cap != null
                      ? `el tope es ${plainMoney(purchase.cap)}, no se alcanza`
                      : 'no hay tope en esta promo'}
                  </span>
                </li>
              )}
              <li className={`res${purchase.savings === 0 ? ' zero' : ''}`}>
                <span className="op">=</span>
                <span>
                  ahorrás <b>{plainMoney(purchase.savings)}</b>
                </span>
              </li>
            </ol>
            <span className={`limit${limit.kind === 'ok' ? ' ok' : limit.kind === 'bad' ? ' bad' : ''}`}>{limit.text}</span>
          </div>
          <div>
            <div className="calc">
              <div className="k">Letra pequeña</div>
              <p className="fine" style={{ marginTop: 6 }}>
                {purchase.finePrint.join(' · ')}.
              </p>
              {purchase.creditCardNote ? <p className="fine">{purchase.creditCardNote}</p> : null}
              {purchase.eligibilityText ? <p className="fine">Elegibilidad: {purchase.eligibilityText}</p> : null}
              {purchase.limitingCondition === 'cap' ? (
                <p className="fine">
                  Sin el tope serían <s>{plainMoney(purchase.rawSavings)}</s>.
                </p>
              ) : null}
              <p className="fine">
                {example ? 'Monto típico de ejemplo' : 'Monto típico'}: {plainMoney(purchase.defaultAmount)}. Tocá el monto de la
                fila para cambiarlo.
              </p>
              <p className="fine">
                Vigencia: {purchase.validFrom} a {purchase.validTo}.
              </p>
              <p className="fine">
                Fuente:{' '}
                <a href={purchase.sourceUrl} target="_blank" rel="noreferrer">
                  {purchase.sourceUrl}
                </a>
                {purchase.linkedFromUrl ? (
                  <>
                    {' · '}
                    <a href={purchase.linkedFromUrl} target="_blank" rel="noreferrer">
                      Página del banco
                    </a>
                  </>
                ) : null}
                {' · '}
                {purchase.retrievedAt}
              </p>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
