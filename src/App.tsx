import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import type { PromoRule, SelectedCard } from '../data/schema/promo';
import { parsePurchaseAmount } from './amount';
import { BestDayGrid } from './BestDayGrid';
import { CardFace } from './cards/CardFace';
import { bankKey, canonicalProduct, promoAppliesToCard } from './cards/aliases';
import { buildCatalog } from './cards/catalog';
import { cardDisplayName, productChipLabel, shortBank } from './cards/faces';
import {
  addDays,
  calculatePlan,
  formatDayLong,
  formatDayShort,
  formatHeroEyebrow,
  parseISODate,
  relativeDayLabel,
  toISODate,
} from './calculator';
import { ruleForPurchase } from './calculator/bestDay';
import type { RankedPurchase } from './calculator';
import { loadDataset, loadProducts } from './data/loadDataset';
import {
  categoryLabel,
  categoryPhrase,
  limitCopy,
  moneyParts,
  plainMoney,
  priorStepLabel,
  priorStepTimingWord,
} from './format';
import { t } from './i18n';
import { useLanguage } from './i18n/language-context';
import { loadSavedState, saveState } from './storage';
import { alsoTodayPreview } from './alsoToday';
import { displayItemScope } from './itemScope';
import { formatCalendarDate } from './calculator';

const loaded = loadDataset();
const loadedProducts = loadProducts();

function localToday(): string {
  return toISODate(new Date());
}

function sameCard(a: SelectedCard, b: SelectedCard): boolean {
  return a.bank === b.bank && canonicalProduct(a.bank, a.product) === canonicalProduct(b.bank, b.product);
}

function resolveSavedCard(card: SelectedCard): SelectedCard {
  return { bank: card.bank, product: canonicalProduct(card.bank, card.product) };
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
  const { lang, setLang, t } = useLanguage();
  const today = localToday();
  const catalog = useMemo(() => buildCatalog(loaded.dataset.promos, loadedProducts), []);
  const saved = useMemo(() => loadSavedState(), []);
  const [cards, setCards] = useState<SelectedCard[]>(() => saved.cards.map(resolveSavedCard));
  const [amounts, setAmounts] = useState(saved.amounts);
  const [openBank, setOpenBank] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [amountError, setAmountError] = useState<string | null>(null);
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
    const parsed = parsePurchaseAmount(draft);
    const next = { ...amounts };
    if (editingCategory && parsed.ok) {
      next[editingCategory] = parsed.value;
    }
    return next;
  }, [amounts, draft, editing, editingCategory]);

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
    const category = editingCategory;
    const parsed = parsePurchaseAmount(draft);
    if (!parsed.ok) {
      const key =
        parsed.reason === 'not_positive' ? 'amountNotPositive' : parsed.reason === 'too_large' ? 'amountTooLarge' : 'amountInvalid';
      setAmountError(t(key));
      return;
    }
    if (category) {
      setAmounts((current) => ({ ...current, [category]: parsed.value }));
    }
    setEditing(null);
    setEditingCategory(null);
    setDraft('');
    setAmountError(null);
  }

  function cancelEdit() {
    setEditing(null);
    setEditingCategory(null);
    setDraft('');
    setAmountError(null);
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
        <div className="banner">{t('banner')}</div>
      ) : null}
      <main>
        <header className="top wrap">
          <div className="brand">
            <span className="logo">P</span>
            <span className="name">Promo Plan</span>
          </div>
          <span className="top-end">
            <span className="country">
              <span className="sv">SV</span>
              <span className="country-name">{t('country')}</span>
            </span>
            <span className="lang" role="group" aria-label={t('langGroup')}>
              <button type="button" aria-pressed={lang === 'es'} onClick={() => setLang('es')}>
                ES
              </button>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>
                EN
              </button>
            </span>
          </span>
        </header>
        <section className="intro wrap">
          <h1>
            {t('headlineBefore')}
            <em>{t('headlineEm')}</em>
          </h1>
          <p className="lead">
            {t('leadBefore')}
            <strong>{t('leadStrong1')}</strong>
            {t('leadMid')}
            <strong>{t('leadStrong2')}</strong>
            {t('leadAfter')}
          </p>
        </section>
        <div className="wrap layout">
          <section className="cards-sec" aria-labelledby="h-cards">
            <div className="panel picker">
              <div className="pk-head">
                <h2 id="h-cards">{cards.length ? t('yourCards') : t('pickCards')}</h2>
                {cards.length ? (
                  <span className="cnt">
                    {cards.length} {cards.length === 1 ? t('addedOne') : t('addedMany')}
                  </span>
                ) : null}
              </div>
              {!cards.length ? (
                <p className="muted" style={{ fontSize: 13, marginBottom: 8 }}>
                  {t('pickHint')}
                </p>
              ) : null}
              {cards.length ? (
                <div className="saved-chips" aria-label={t('savedCards')}>
                  {cards.map((card) => (
                    <span className="schip" key={`${card.bank}-${card.product}`} title={cardDisplayName(card.product)}>
                      <CardFace
                        bank={card.bank}
                        product={card.product}
                        className="face-chip"
                        designLabel={t('faceDesign', { product: card.product })}
                      />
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
                        aria-label={t('removeCard', { product: card.product })}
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
                    <Icon name="check" /> {t('allAdded', { count: allProducts.length })}
                  </span>
                ) : (
                  <>
                    <span className="lbl">{cards.length ? t('add') : t('bank')}</span>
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
                          <CardFace
                            bank={bank.bank}
                            product={preview}
                            className="face-bank"
                            designLabel={t('faceDesign', { product: preview })}
                          />
                          <span className="full">{bank.bank === 'BAC' ? 'BAC Credomatic' : bank.bank === 'Cuscatlán' ? 'Banco Cuscatlán' : bank.bank}</span>
                          <span className="short">{shortBank(bank.bank)}</span>
                          {done ? (
                            <span className="ck" aria-label={t('alreadyAdded')}>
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
                <div className="prods" role="group" aria-label={t('productsOf', { bank: openBank })}>
                  <span className="lbl">{t('tapProduct')}</span>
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
                          <CardFace
                            bank={openBank}
                            product={product}
                            className="face-chip"
                            designLabel={t('faceDesign', { product })}
                          />
                          <span>{productChipLabel(openBank, product)}</span>
                          {added ? <span>{t('alreadyAddedMark')}</span> : <span className="plus" aria-hidden="true">＋</span>}
                        </button>
                      );
                    })}
                </div>
              ) : null}
              <p className="privacy">
                <span>
                  <Icon name="lock" /> {t('privacyShort')}
                  <span className="long">&nbsp;{t('privacyLong')}</span>
                </span>
                <span>
                  <Icon name="check" /> {t('privacySaved')}
                </span>
              </p>
            </div>
          </section>
          <PlanSection
            cards={cards}
            catalog={catalog}
            plan={plan}
            rules={loaded.dataset.promos}
            amounts={liveAmounts}
            today={today}
            example={example}
            lang={lang}
            openRow={openRow}
            editing={editing}
            draft={draft}
            amountError={amountError}
            inputRef={inputRef}
            onToggle={(id) => {
              if (editing) commitEdit();
              setOpenRow((current) => (current === id ? null : id));
            }}
            onEdit={(purchase) => {
              setEditing(purchase.id);
              setEditingCategory(purchase.category);
              setDraft(String(liveAmounts[purchase.category] ?? purchase.amount));
              setAmountError(null);
            }}
            onDraft={(value) => setDraft(value.replace(/[^0-9.,-]/g, ''))}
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
  rules,
  amounts,
  today,
  example,
  lang,
  openRow,
  editing,
  draft,
  amountError,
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
  rules: PromoRule[];
  amounts: Record<string, number>;
  today: string;
  example: boolean;
  lang: 'es' | 'en';
  openRow: string | null;
  editing: string | null;
  draft: string;
  amountError: string | null;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  onToggle: (id: string) => void;
  onEdit: (purchase: RankedPurchase) => void;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  if (!cards.length) {
    return (
      <section className="plan-sec" aria-label={t(lang, 'yourPlan')}>
        <EmptyPlan catalog={catalog} lang={lang} />
      </section>
    );
  }
  const listed = new Set(
    plan.purchases.map((purchase) => `${bankKey(purchase.bank)}::${purchase.merchant}::${purchase.category}`),
  );
  const horizonEnd = toISODate(addDays(parseISODate(today), 6));
  const otherPromos = rules.filter((rule) => {
    if (!cards.some((card) => promoAppliesToCard(rule, card))) return false;
    if (listed.has(`${bankKey(rule.bank)}::${rule.merchant}::${rule.category}`)) return false;
    return rule.valid_from <= horizonEnd && rule.valid_to >= today;
  });

  if (!plan.purchases.length && !otherPromos.length) {
    return (
      <section className="plan-sec" aria-label={t(lang, 'yourPlan')}>
        <EmptyPlan catalog={catalog} lang={lang} message={t(lang, 'noPurchasesForCards')} />
      </section>
    );
  }

  const names = cards.map((card) => card.product).join(', ');
  const partial = cards.length < catalog.flatMap((bank) => bank.products).length;

  return (
    <section className="plan-sec" aria-label={t(lang, 'yourPlan')}>
      <Hero plan={plan} today={today} example={example} lang={lang} />
      <div className="week">
        <div className="week-head">
          <div>
            <h3>{t(lang, 'yourWeek')}</h3>
            <div className="sub">{t(lang, 'weekSub')}</div>
          </div>
          <div className="tot">
            <div className="v">
              <Money value={plan.totalSavings} />
            </div>
            <div className="l">{t(lang, 'totalReal')}</div>
          </div>
        </div>
        {plan.days.map((day) => (
          <div className="daygrp" key={day.date}>
            <div className="daylbl">
              <span className="dn">{formatDayLong(day.date, lang)}</span>
              <span className={`rel${day.date === today ? ' hoy' : ''}`}>{relativeDayLabel(day.date, today, lang)}</span>
              <span className="ds">{plainMoney(day.savings)}</span>
            </div>
            {day.purchases.map((purchase) => (
              <PurchaseRow
                key={purchase.id}
                purchase={purchase}
                today={today}
                example={example}
                lang={lang}
                rule={ruleForPurchase(rules, purchase)}
                alternative={!plan.bestPurchaseIds.includes(purchase.id)}
                open={openRow === purchase.id}
                editing={editing === purchase.id}
                draft={draft}
                amountError={amountError}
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
        {otherPromos.length ? (
          <div className="other-promos">
            <h3>{t(lang, 'otherPromos')}</h3>
            <p className="muted">{t(lang, 'otherPromosHint')}</p>
            {otherPromos.map((rule) => {
              const id = `other|${rule.bank}|${rule.merchant}|${rule.category}`;
              const open = openRow === id;
              const card = cards.find((item) => promoAppliesToCard(rule, item));
              const amount = amounts[rule.category] ?? 40;
              return (
                <div className={`row${open ? ' open' : ''}`} key={id}>
                  <button type="button" className="other-row" aria-expanded={open} onClick={() => onToggle(id)}>
                    <span className="mer-full">{rule.merchant}</span>
                    <span className="muted">{categoryLabel(rule.category, lang)}</span>
                  </button>
                  {open && card ? (
                    <div className="detail">
                      <p className="mer-full">{rule.merchant}</p>
                      <BestDayGrid rule={rule} amount={amount} today={today} lang={lang} />
                      <div className="calc">
                        <div className="k">{t(lang, 'finePrint')}</div>
                        <p className="fine" style={{ marginTop: 6 }}>
                          {rule.exclusions.join(' · ')}
                          {lang === 'en' ? ` ${t(lang, 'bankSpanish')}` : ''}
                        </p>
                        <p className="fine">{t(lang, 'validity', { from: formatCalendarDate(rule.valid_from, lang), to: formatCalendarDate(rule.valid_to, lang) })}</p>
                        <p className="fine">
                          {t(lang, 'source')}
                          <a href={rule.source_url} target="_blank" rel="noreferrer">
                            {rule.source_url}
                          </a>
                          {rule.linked_from_url ? (
                            <>
                              {' · '}
                              <a href={rule.linked_from_url} target="_blank" rel="noreferrer">
                                {t(lang, 'bankPage')}
                              </a>
                            </>
                          ) : null}
                          {' · '}
                          {formatCalendarDate(rule.retrieved_at, lang)}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
        <div className="week-foot">
          <span>
            {plan.purchases.length}{' '}
            {plan.purchases.length === 1
              ? example
                ? t(lang, 'purchaseOneExample')
                : t(lang, 'purchaseOne')
              : example
                ? t(lang, 'purchaseManyExample')
                : t(lang, 'purchaseMany')}
            {t(lang, 'capsApplied')}
            {plan.uncappedTotal > plan.totalSavings ? (
              <>
                {' '}
                {t(lang, 'withoutFinePrint')}
                <b>{plainMoney(plan.uncappedTotal)}</b>.
              </>
            ) : null}
          </span>
          <span>{t(lang, 'bestOfWeek')}</span>
        </div>
      </div>
      {partial ? (
        <p className="plan-note">
          <b>{t(lang, 'partialPlan')}</b>
          {cards.length === 1 ? t(lang, 'partialOne') : t(lang, 'partialMany', { count: cards.length })} ({names})
          {t(lang, 'partialTail')}
        </p>
      ) : null}
      {example ? (
        <p className="foot">
          {t(lang, 'exampleFoot')}
        </p>
      ) : null}
    </section>
  );
}

function EmptyPlan({
  catalog,
  message,
  lang,
}: {
  catalog: { bank: string; products: string[] }[];
  message?: string;
  lang: 'es' | 'en';
}) {
  const faces = catalog.flatMap((bank) => bank.products.map((product) => ({ bank: bank.bank, product }))).slice(0, 3);
  return (
    <div className="plan-empty">
      <p className="eyebrow muted">{message ? t(lang, 'noPurchases') : t(lang, 'whenFirstCard')}</p>
      <h3 style={{ marginTop: 6 }}>{message || t(lang, 'emptyPlan')}</h3>
      <div className="faces-row">
        {faces.map((face) => (
          <CardFace
            key={face.product}
            bank={face.bank}
            product={face.product}
            className="face-empty"
            designLabel={t(lang, 'faceDesign', { product: face.product })}
          />
        ))}
      </div>
      <div className="promise">
        <div>
          <div className="k">01</div>
          <div className="t">{t(lang, 'promise1Title')}</div>
          <div className="d">{t(lang, 'promise1Body')}</div>
        </div>
        <div>
          <div className="k">02</div>
          <div className="t">{t(lang, 'promise2Title')}</div>
          <div className="d">{t(lang, 'promise2Body')}</div>
        </div>
        <div>
          <div className="k">03</div>
          <div className="t">{t(lang, 'promise3Title')}</div>
          <div className="d">{t(lang, 'promise3Body')}</div>
        </div>
      </div>
    </div>
  );
}

function AlsoToday({ items, lang }: { items: RankedPurchase[]; lang: 'es' | 'en' }) {
  const preview = alsoTodayPreview(
    items.map((item) => ({
      merchant: item.merchant,
      savings: item.savings,
      dedupeKey: item.promoId ?? undefined,
    })),
  );
  return (
    <p className="more">
      {t(lang, 'alsoToday')}
      {preview.shown.map((item, index) => (
        <span key={item.dedupeKey ?? item.merchant}>
          {index ? '; ' : ''}
          {t(lang, 'alsoTodayItem', { merchant: item.merchant, amount: plainMoney(item.savings) })}
        </span>
      ))}
      {preview.more ? ` ${t(lang, 'alsoTodayMore', { count: preview.more })}` : '.'}
    </p>
  );
}

function Hero({
  plan,
  today,
  example,
  lang,
}: {
  plan: ReturnType<typeof calculatePlan>;
  today: string;
  example: boolean;
  lang: 'es' | 'en';
}) {
  const top = (
    <div className="hero-top">
      <span className="eyebrow">{formatHeroEyebrow(today, lang)}</span>
      {example ? <span className="tag-ex">{t(lang, 'exampleTag')}</span> : null}
    </div>
  );

  if (!plan.hero) {
    const next = plan.nextPurchase;
    const nextText = next ? t(lang, 'nextPurchase', { day: formatDayLong(next.date, lang).toLowerCase() }) : '';
    return (
      <div className="hero none">
        {top}
        <div className="hero-body">
          <div />
          <h2>{t(lang, 'noPurchasesToday')}</h2>
        </div>
        {nextText ? <p className="more">{nextText}</p> : null}
      </div>
    );
  }

  const item = plan.hero;
  const phrase = categoryPhrase(item.category, lang);
  const sentence =
    item.savings > 0 ? (
      <>
        {t(lang, 'heroPay', { phrase })}
        <span className="cardname">{cardDisplayName(item.product)}</span>
        {t(lang, 'heroSave')}
        <span className="sv">{plainMoney(item.savings)}</span>
      </>
    ) : (
      <>
        {t(lang, 'heroZero', { phrase })}
        <span className="cardname">{cardDisplayName(item.product)}</span>
        {t(lang, 'heroSaveZero')}
        <span className="sv">$0</span>
      </>
    );
  const prior = priorStepLabel(item.priorStep, lang);
  const limit = limitCopy(item, lang);

  return (
    <div className="hero">
      {top}
      <div className="hero-body">
        <CardFace
          bank={item.bank}
          product={item.product}
          className="face-hero"
          designLabel={t(lang, 'faceDesign', { product: item.product })}
        />
        <div>
          <h2>{sentence}</h2>
          {item.priorStep || item.savings === 0 ? (
            <div className="hero-meta">
              {item.priorStep ? (
                <>
                  <span className="before-k">{priorStepTimingWord(item.priorStep, item.priorStepTiming, lang)}</span>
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
            <AlsoToday items={plan.todayOthers} lang={lang} />
          ) : null}
        </div>
      </div>
    </div>
  );
}

function PurchaseRow({
  purchase,
  rule,
  alternative,
  today,
  example,
  lang,
  open,
  editing,
  draft,
  amountError,
  inputRef,
  onToggle,
  onEdit,
  onDraft,
  onCommit,
  onCancel,
}: {
  purchase: RankedPurchase;
  rule: PromoRule | undefined;
  alternative: boolean;
  today: string;
  example: boolean;
  lang: 'es' | 'en';
  open: boolean;
  editing: boolean;
  draft: string;
  amountError: string | null;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  onToggle: () => void;
  onEdit: () => void;
  onDraft: (value: string) => void;
  onCommit: () => void;
  onCancel: () => void;
}) {
  const belowMin = purchase.limitingCondition === 'minimum';
  const prior = priorStepLabel(purchase.priorStep, lang);
  const limit = limitCopy(purchase, lang);
  const bankNote = lang === 'en' ? ` ${t(lang, 'bankSpanish')}` : '';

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
        <CardFace
          bank={purchase.bank}
          product={purchase.product}
          className="face-row"
          designLabel={t(lang, 'faceDesign', { product: purchase.product })}
        />
        <span className="what">
          <span className="daytag">
            <b>{formatDayShort(purchase.date, lang)}</b>
            {purchase.date === today ? ` · ${t(lang, 'today')}` : ''}
            {alternative ? ` · ${t(lang, 'alternative')}` : ''}
            {purchase.itemScope ? ` · ${t(lang, 'itemScopeOnly', { scope: displayItemScope(purchase.itemScope) })}` : ''}
          </span>
          <span className="cat">
            <span className={`rankdot${purchase.rank === 1 && purchase.savings > 0 ? ' best' : ''}`} title={t(lang, 'rankTitle')}>
              {purchase.rank}
            </span>
            <span className="cat-label">{categoryLabel(purchase.category, lang)}</span>
          </span>
          <span className="mer">{purchase.merchant}</span>
          {belowMin && purchase.minimum != null ? (
            <span className="why">{t(lang, 'belowMin', { amount: plainMoney(purchase.minimum) })}</span>
          ) : null}
          <span className="cardn desk-card">{cardDisplayName(purchase.product)}</span>
        </span>
        <span className="amt">
          <span className="k">{t(lang, 'purchase')}</span>
          {editing ? (
            <>
            <label className="sr" htmlFor={`amount-${purchase.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`}>
              {t(lang, 'amountAria', { category: categoryLabel(purchase.category, lang) })}
            </label>
            <input
              ref={inputRef}
              id={`amount-${purchase.id.replace(/[^a-zA-Z0-9_-]/g, '-')}`}
              name="purchase-amount"
              className="amt-in"
              type="text"
              inputMode="decimal"
              value={draft}
              aria-invalid={amountError ? true : undefined}
              aria-label={t(lang, 'amountAria', { category: categoryLabel(purchase.category, lang) })}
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
            </>
          ) : (
            <button
              type="button"
              className="amt-btn"
              aria-label={t(lang, 'typicalAria', { category: categoryLabel(purchase.category, lang), amount: plainMoney(purchase.amount) })}
              onClick={(event) => {
                event.stopPropagation();
                onEdit();
              }}
            >
              {plainMoney(purchase.amount)}
              <Icon name="pen" />
            </button>
          )}
          {editing && amountError ? <span className="why">{amountError}</span> : null}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="sv">
            <span className={`v num${purchase.savings === 0 ? ' zero' : ''}`}>
              <span className="cur">$</span>
              {plainMoney(purchase.savings).slice(1)}
            </span>
            <span className="l">{t(lang, 'youSave')}</span>
          </span>
          <span className="chev" aria-hidden="true">
            <Icon name="down" />
          </span>
        </span>
      </div>
      {open ? (
        <div className="detail">
          <p className="mer-full">{purchase.merchant}</p>
          {purchase.itemScope ? <p className="scope-label">{t(lang, 'itemScopeOnly', { scope: displayItemScope(purchase.itemScope) })}</p> : null}
          {rule ? <BestDayGrid rule={rule} amount={purchase.amount} today={today} lang={lang} /> : null}
          <div className="calc fine-block">
            <div className="k">{t(lang, 'finePrint')}</div>
            <p className="fine" style={{ marginTop: 6 }}>
              {purchase.finePrint.join(' · ')}.{bankNote}
            </p>
            {purchase.creditCardNote ? (
              <p className="fine">
                {lang === 'en' ? t(lang, 'creditNote', { bank: purchase.bank }) : purchase.creditCardNote}
              </p>
            ) : null}
            {purchase.eligibilityText ? (
              <p className="fine">
                {t(lang, 'eligibility')}
                {purchase.eligibilityText}
                {bankNote}
              </p>
            ) : null}
            {purchase.limitingCondition === 'cap' ? (
              <p className="fine">
                {t(lang, 'withoutCap')}
                <s>{plainMoney(purchase.rawSavings)}</s>.
              </p>
            ) : null}
            <p className="fine">
              {example ? t(lang, 'typicalExample') : t(lang, 'typical')}: {plainMoney(purchase.defaultAmount)}
              {t(lang, 'tapAmount')}
            </p>
            <p className="fine">{t(lang, 'validity', { from: formatCalendarDate(purchase.validFrom, lang), to: formatCalendarDate(purchase.validTo, lang) })}</p>
            <p className="fine">
              {t(lang, 'source')}
              <a href={purchase.sourceUrl} target="_blank" rel="noreferrer">
                {purchase.sourceUrl}
              </a>
              {purchase.linkedFromUrl ? (
                <>
                  {' · '}
                  <a href={purchase.linkedFromUrl} target="_blank" rel="noreferrer">
                    {t(lang, 'bankPage')}
                  </a>
                </>
              ) : null}
              {' · '}
              {formatCalendarDate(purchase.retrievedAt, lang)}
            </p>
          </div>
          <div className="payline">
            <span className="k">{t(lang, 'payWith')}</span>
            <CardFace
              bank={purchase.bank}
              product={purchase.product}
              className="face-chip"
              designLabel={t(lang, 'faceDesign', { product: purchase.product })}
            />
            <b>{cardDisplayName(purchase.product)}</b>
            <span className="muted">{formatDayLong(purchase.date, lang)}</span>
            <span className="k" style={{ marginLeft: 6 }}>
              {priorStepTimingWord(purchase.priorStep, purchase.priorStepTiming, lang)}
            </span>
            <span className={`badge ${prior.kind}`}>
              <Icon name={priorIcon(purchase.priorStep)} />
              {prior.label}
            </span>
            <span className="muted">{t(lang, 'rankPlace', { rank: purchase.rank })}</span>
          </div>
          <div className="calc">
            <div className="k">{t(lang, 'realSavings')}</div>
            <ol>
              <li>
                <span className="op" />
                <span>
                  {t(lang, 'calcLine', { percent: purchase.percent, amount: plainMoney(purchase.amount) })}
                  <b>{plainMoney(purchase.rawSavings)}</b>
                </span>
              </li>
              {belowMin && purchase.minimum != null ? (
                <li>
                  <span className="op">→</span>
                  <span>
                    {t(lang, 'minNotReached')}
                    <b>{plainMoney(purchase.minimum)}</b>
                    {t(lang, 'minNotReachedTail', { amount: plainMoney(purchase.amount) })}
                  </span>
                </li>
              ) : purchase.limitingCondition === 'cap' && purchase.cap != null ? (
                <li>
                  <span className="op">→</span>
                  <span>
                    {t(lang, 'capIs')}
                    <b>{plainMoney(purchase.cap)}</b>
                  </span>
                </li>
              ) : (
                <li>
                  <span className="op">→</span>
                  <span>
                    {purchase.cap != null
                      ? t(lang, 'capNotReached', { amount: plainMoney(purchase.cap) })
                      : t(lang, 'noCap')}
                  </span>
                </li>
              )}
              <li className={`res${purchase.savings === 0 ? ' zero' : ''}`}>
                <span className="op">=</span>
                <span>
                  {t(lang, 'youSave')} <b>{plainMoney(purchase.savings)}</b>
                </span>
              </li>
            </ol>
            <span className={`limit${limit.kind === 'ok' ? ' ok' : limit.kind === 'bad' ? ' bad' : ''}`}>{limit.text}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
