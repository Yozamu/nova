import { useMemo } from 'react';
import { useApp } from '../../app/store';
import { byDay, localDay, totals, type HistoryEntry } from '../../domain/history';
import { formatTrainingTime, useT, type Translate } from '../../i18n';
import { BackIcon } from '../../ui/icons';

const DAY_MS = 86_400_000;

function since(entries: readonly HistoryEntry[], days: number) {
  const limit = new Date(Date.now() - days * DAY_MS).toISOString();
  return totals(entries.filter((e) => e.startedAt >= limit));
}

function Tiles({ t, label, v }: { t: Translate; label: string; v: ReturnType<typeof totals> }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <div className="section-label" style={{ marginTop: 0 }}>
        {label}
      </div>
      <div className="stat-tiles">
        <div className="stat-tile">
          <div className="value">{v.balls.toLocaleString()}</div>
          <div className="label">{t('balls')}</div>
        </div>
        <div className="stat-tile">
          <div className="value">{v.drills.toLocaleString()}</div>
          <div className="label">{t('drillsCount')}</div>
        </div>
        <div className="stat-tile">
          <div className="value">{formatTrainingTime(t, v.seconds)}</div>
          <div className="label">{t('time')}</div>
        </div>
      </div>
    </div>
  );
}

/** Balls per day over the last 14 days. */
function Bars({ entries, lang }: { entries: readonly HistoryEntry[]; lang: string }) {
  const days = Array.from({ length: 14 }, (_, i) =>
    localDay(new Date(Date.now() - (13 - i) * DAY_MS).toISOString()),
  );
  const perDay = new Map<string, number>();
  for (const e of entries)
    perDay.set(localDay(e.startedAt), (perDay.get(localDay(e.startedAt)) ?? 0) + e.balls);
  const max = Math.max(1, ...days.map((d) => perDay.get(d) ?? 0));
  const fmt = new Intl.DateTimeFormat(lang, { day: 'numeric' });
  return (
    <div className="card" style={{ marginBottom: 12, padding: 10 }}>
      <div className="bars" role="img" aria-label="14 days">
        {days.map((d) => (
          <div
            key={d}
            className="bar"
            style={{ height: `${((perDay.get(d) ?? 0) / max) * 100}%` }}
            title={`${d}: ${perDay.get(d) ?? 0}`}
          />
        ))}
      </div>
      <div className="bars-labels">
        {days.map((d) => (
          <span key={d}>{fmt.format(new Date(d + 'T12:00:00'))}</span>
        ))}
      </div>
    </div>
  );
}

export function History({ onClose }: { onClose(): void }) {
  const t = useT();
  const history = useApp((s) => s.history);
  const lang = useApp((s) => s.settings.language);
  const days = useMemo(() => byDay(history), [history]);
  const today = localDay(new Date().toISOString());
  const yesterday = localDay(new Date(Date.now() - DAY_MS).toISOString());
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
  const timeFmt = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' });
  const endLabel = { completed: t('endCompleted'), user: t('endUser'), disconnect: t('endDisconnect') };

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('history')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={onClose}>
          <BackIcon />
        </button>
        <h2>{t('history')}</h2>
      </header>
      <div className="container">
        {history.length === 0 ? (
          <p className="muted" style={{ textAlign: 'center', marginTop: 40 }}>
            {t('historyEmpty')}
          </p>
        ) : (
          <>
            <Bars entries={history} lang={lang} />
            <Tiles t={t} label={t('thisWeek')} v={since(history, 7)} />
            <Tiles t={t} label={t('thisMonth')} v={since(history, 30)} />
            <Tiles t={t} label={t('allTime')} v={totals(history)} />
            {days.map((d) => (
              <div key={d.day} style={{ marginTop: 18 }}>
                <div className="history-day-head">
                  <span>
                    {d.day === today
                      ? t('today')
                      : d.day === yesterday
                        ? t('yesterday')
                        : dayFmt.format(new Date(d.day + 'T12:00:00'))}
                  </span>
                  <span className="muted small">
                    {d.balls.toLocaleString()} {t('balls').toLowerCase()} · {formatTrainingTime(t, d.seconds)}
                  </span>
                </div>
                <div className="menu-group">
                  {d.entries.map((e) => (
                    <div key={e.id} className="history-item">
                      <div>
                        <div style={{ fontWeight: 700 }}>{e.drillName}</div>
                        <div className="muted small">
                          {timeFmt.format(new Date(e.startedAt))} · {t('levelShort', { n: e.level })} ·{' '}
                          {endLabel[e.endReason]}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontWeight: 700 }}>{e.balls}</div>
                        <div className="muted small">{formatTrainingTime(t, e.activeSeconds)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </div>
  );
}
