import { useMemo, useState } from 'react';
import { saveDayNote, useApp } from '../../app/store';
import { exportHistoryCsv } from '../../app/dataActions';
import {
  byDay,
  localDay,
  perDrill,
  streak,
  totals,
  weekStart,
  type DayNote,
  type HistoryEntry,
} from '../../domain/history';
import { displayName } from '../../domain/names';
import { formatTrainingTime, useT, type Translate } from '../../i18n';
import { BackIcon, PencilIcon } from '../../ui/icons';

const DAY_MS = 86_400_000;

function since(entries: readonly HistoryEntry[], days: number) {
  const limit = new Date(Date.now() - days * DAY_MS).toISOString();
  return totals(entries.filter((e) => e.startedAt >= limit));
}

function Tiles({ t, v }: { t: Translate; v: ReturnType<typeof totals> }) {
  return (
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
    <div className="card chart">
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

function Goal({ t }: { t: Translate }) {
  const history = useApp((s) => s.history);
  const goal = useApp((s) => s.settings.weeklyGoal);
  const week = totals(history, weekStart());
  const days = streak(history);
  return (
    <div className="card goal">
      {goal > 0 ? (
        <>
          <div className="row">
            <strong className="grow">{t('weeklyGoal')}</strong>
            <span>
              {t('goalProgress', { done: week.balls.toLocaleString(), goal: goal.toLocaleString() })}
            </span>
          </div>
          <div className="progress">
            <div style={{ width: `${Math.min(100, (week.balls / goal) * 100)}%` }} />
          </div>
        </>
      ) : (
        <div className="row">
          <strong className="grow">{t('thisWeekShort')}</strong>
          <span>{t('ballsCount', { n: week.balls.toLocaleString() })}</span>
        </div>
      )}
      <div className="muted small">{days > 0 ? t('streakDays', { n: days }) : t('noStreak')}</div>
    </div>
  );
}

function NoteEditor({ t, day, note }: { t: Translate; day: string; note: DayNote | undefined }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note?.text ?? '');
  const [rating, setRating] = useState<number | null>(note?.rating ?? null);
  const save = (next: { text?: string; rating?: number | null }) => {
    const n = { text: next.text ?? text, rating: next.rating !== undefined ? next.rating : rating };
    saveDayNote(day, n);
  };
  if (!editing) {
    return (
      <button className="note" onClick={() => setEditing(true)}>
        {note ? (
          <>
            {note.rating && <span className="stars">{'★'.repeat(note.rating)}</span>} {note.text}
          </>
        ) : (
          <span className="muted">
            <PencilIcon /> {t('addNote')}
          </span>
        )}
      </button>
    );
  }
  return (
    <div className="note editing">
      <div className="stars-input" role="radiogroup" aria-label={t('feeling')}>
        {[1, 2, 3, 4, 5].map((r) => (
          <button
            key={r}
            role="radio"
            aria-checked={rating === r}
            className={rating !== null && r <= rating ? 'on' : ''}
            onClick={() => {
              const v = rating === r ? null : r;
              setRating(v);
              save({ rating: v });
            }}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        value={text}
        placeholder={t('notePlaceholder')}
        rows={3}
        autoFocus
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          save({ text });
          setEditing(false);
        }}
      />
    </div>
  );
}

export function History({ onClose }: { onClose(): void }) {
  const t = useT();
  const history = useApp((s) => s.history);
  const notes = useApp((s) => s.notes);
  const lib = useApp((s) => s.lib);
  const lang = useApp((s) => s.settings.language);
  const [tab, setTab] = useState<'days' | 'drills'>('days');
  const days = useMemo(() => byDay(history), [history]);
  const drills = useMemo(() => perDrill(history), [history]);
  const today = localDay(new Date().toISOString());
  const yesterday = localDay(new Date(Date.now() - DAY_MS).toISOString());
  const dayFmt = new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long' });
  const dateFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short' });
  const timeFmt = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' });
  const endLabel = { completed: t('endCompleted'), user: t('endUser'), disconnect: t('endDisconnect') };
  const nameOf = (id: string, fallback: string) =>
    lib.drills[id] ? displayName(lib.drills[id]!, lang) : fallback;

  return (
    <div className="screen" role="dialog" aria-modal aria-label={t('history')}>
      <header className="screen-header">
        <button className="icon-btn" aria-label={t('close')} onClick={onClose}>
          <BackIcon />
        </button>
        <h2>{t('history')}</h2>
        {history.length > 0 && (
          <button className="link-btn inline" onClick={() => void exportHistoryCsv()}>
            CSV
          </button>
        )}
      </header>
      <div className="container">
        {history.length === 0 ? (
          <p className="muted empty">{t('historyEmpty')}</p>
        ) : (
          <>
            <Goal t={t} />
            <Bars entries={history} lang={lang} />
            <div className="section-label">{t('thisWeek')}</div>
            <Tiles t={t} v={since(history, 7)} />
            <div className="section-label">{t('thisMonth')}</div>
            <Tiles t={t} v={since(history, 30)} />
            <div className="section-label">{t('allTime')}</div>
            <Tiles t={t} v={totals(history)} />

            <div className="seg tabs-seg">
              <button className={tab === 'days' ? 'active' : ''} onClick={() => setTab('days')}>
                {t('byDay')}
              </button>
              <button className={tab === 'drills' ? 'active' : ''} onClick={() => setTab('drills')}>
                {t('byDrill')}
              </button>
            </div>

            {tab === 'days' &&
              days.map((d) => (
                <div key={d.day} className="history-day">
                  <div className="history-day-head">
                    <span>
                      {d.day === today
                        ? t('today')
                        : d.day === yesterday
                          ? t('yesterday')
                          : dayFmt.format(new Date(d.day + 'T12:00:00'))}
                    </span>
                    <span className="muted small">
                      {t('ballsCount', { n: d.balls.toLocaleString() })} · {formatTrainingTime(t, d.seconds)}
                    </span>
                  </div>
                  <NoteEditor t={t} day={d.day} note={notes[d.day]} />
                  <div className="menu-group">
                    {d.entries.map((e) => (
                      <div key={e.id} className="history-item">
                        <div>
                          <div className="strong">{nameOf(e.drillId, e.drillName)}</div>
                          <div className="muted small">
                            {timeFmt.format(new Date(e.startedAt))} · {t('levelShort', { n: e.level })} ·{' '}
                            {endLabel[e.endReason]}
                          </div>
                        </div>
                        <div className="right">
                          <div className="strong">{e.balls}</div>
                          <div className="muted small">{formatTrainingTime(t, e.activeSeconds)}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}

            {tab === 'drills' && (
              <div className="menu-group">
                {drills.map((s) => (
                  <div key={s.drillId} className="history-item">
                    <div>
                      <div className="strong">{nameOf(s.drillId, s.drillName)}</div>
                      <div className="muted small">
                        {t('timesPlayed', { n: s.drills })} ·{' '}
                        {t('lastPlayed', { date: dateFmt.format(new Date(s.lastPlayed)) })}
                      </div>
                    </div>
                    <div className="right">
                      <div className="strong">{s.balls.toLocaleString()}</div>
                      <div className="muted small">{formatTrainingTime(t, s.seconds)}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
