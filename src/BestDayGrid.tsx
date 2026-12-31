import { useState } from 'react';
import type { PromoRule } from '../data/schema/promo';
import {
  bestDayVerdict,
  bestDayWeek,
  bestDayWhy,
  weekdayAbbrev,
} from './calculator/bestDay';
import { parseISODate } from './calculator/dates';
import { plainMoney } from './format';
import { t, type Lang } from './i18n';

export function BestDayGrid({
  rule,
  amount,
  today,
  lang,
}: {
  rule: PromoRule;
  amount: number;
  today: string;
  lang: Lang;
}) {
  const cells = bestDayWeek(rule, amount, today);
  const [asked, setAsked] = useState(false);
  const [showExclusions, setShowExclusions] = useState(false);
  const flagged = rule.blackout_unparsed === true;

  return (
    <section className="best-day" aria-label={t(lang, 'bestDayTitle')}>
      <h4 className="best-day-title">{t(lang, 'bestDayTitle')}</h4>
      {rule.item_scope ? null : (
        <p className="verdict">
          {bestDayVerdict(cells, lang)
            .split('\n')
            .map((line) => (
              <span key={line}>{line}</span>
            ))}
        </p>
      )}
      <div className="best-grid" role="list">
        {cells.map((cell) => {
          const label = cell.unparsed
            ? '?'
            : plainMoney(cell.savings ?? 0);
          const className = [
            'best-cell',
            cell.best ? 'best' : '',
            cell.savings === 0 ? 'zero' : '',
            cell.unparsed ? 'unparsed' : '',
            cell.today ? 'today' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <button
              key={cell.date}
              type="button"
              role="listitem"
              className={className}
              aria-label={`${weekdayAbbrev(cell.weekday, lang)} ${parseISODate(cell.date).getDate()} ${label}`}
              onClick={() => {
                if (cell.unparsed) setAsked(true);
              }}
            >
              <span className="d">{weekdayAbbrev(cell.weekday, lang)}</span>
              <span className="n">{parseISODate(cell.date).getDate()}</span>
              <span className="s">{label}</span>
            </button>
          );
        })}
      </div>
      {asked ? <p className="best-ask">{t(lang, 'checkWithBank')}</p> : null}
      <p className="why-zero">{bestDayWhy(rule, cells, lang)}</p>
      {flagged ? (
        <div className="excl-mark">
          <button type="button" className="excl-btn" onClick={() => setShowExclusions((open) => !open)}>
            {t(lang, 'reviewExclusions')}
          </button>
          {showExclusions ? (
            <p className="fine">
              {rule.exclusions.join(' · ')}
              {lang === 'en' ? ` ${t(lang, 'bankSpanish')}` : ''}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
