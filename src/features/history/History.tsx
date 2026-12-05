import { useMemo, useState } from 'react';
import { saveDayNote, useApp } from '../../app/store';
import { exportHistoryCsv } from '../../app/dataActions';
import {
  byDay,
  calendarDays,
  localDay,
  longestStreak,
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

/** Five weeks of training days, coloured by the number of balls; tap a day to see it. */
function Calendar({
  entries,
  lang,
  selected,
  onSelect,
}: {
  entries: readonly HistoryEntry[];
  lang: string;
  selected: string | null;
  onSelect(day: string | null): void;
}) {
  const t = useT();
  const days = calendarDays(entries);
  const max = Math.max(1, ...days.map((d) => d.balls));
  const today = localDay(new Date().toISOString());
  const level = (balls: number) => (balls === 0 ? 0 : balls < max / 3 ? 1 : balls < (2 * max) / 3 ? 2 : 3);
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'narrow' });
  const monthFmt = new Intl.DateTimeFormat(lang, { month: 'long' });
  const dayFmt = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' });
  const months = [...new Set(days.map((d) => monthFmt.format(new Date(d.day + 'T12:00:00'))))].join(' – ');
  return (
    <div className="card calendar">
      <div className="calendar-head">
        <strong>{months}</strong>
      </div>
      <div className="calendar-grid">
        {days.slice(0, 7).map((d) => (
          <span key={'h' + d.day} className="calendar-wd" aria-hidden>
            {weekday.format(new Date(d.day + 'T12:00:00'))}
          </span>
        ))}
        {days.map((d) => (
          <button
            key={d.day}
            className={`calendar-day l${level(d.balls)}${d.day === today ? ' today' : ''}${d.day === selected ? ' selected' : ''}`}
            disabled={d.future}
            aria-pressed={d.day === selected}
            aria-label={`${dayFmt.format(new Date(d.day + 'T12:00:00'))} : ${t('ballsCount', { n: d.balls })}`}
            onClick={() => onSelect(d.day === selected ? null : d.day)}
          />
        ))}
      </div>
      <div className="calendar-legend" aria-hidden>
        {t('less')} <span className="calendar-day l0" /> <span className="calendar-day l1" />{' '}
        <span className="calendar-day l2" /> <span className="calendar-day l3" /> {t('more')}
      </div>
    </div>
  );
}

function GoalCard({ t }: { t: Translate }) {
  const history = useApp((s) => s.history);
  const goal = useApp((s) => s.settings.weeklyGoal);
  const week = totals(history, weekStart());
  const days = streak(history);
  const best = longestStreak(history);
  const pct = goal > 0 ? Math.min(1, week.balls / goal) : 0;
  const C = 2 * Math.PI * 27;
  return (
    <div className="card goal">
      {goal > 0 && (
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          role="img"
          aria-label={t('goalPct', { n: Math.round(pct * 100) })}
        >
          <circle cx="32" cy="32" r="27" fill="none" className="goal-track" strokeWidth="8" />
          <circle
            cx="32"
            cy="32"
            r="27"
            fill="none"
            className="goal-fill"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - pct)}
            transform="rotate(-90 32 32)"
          />
          <text x="32" y="37" textAnchor="middle" className="goal-text">
            {Math.round(pct * 100)}%
          </text>
        </svg>
      )}
      <div className="goal-text-block">
        <strong>
          {goal > 0
            ? t('goalProgress', { done: week.balls.toLocaleString(), goal: goal.toLocaleString() })
            : t('weekBalls', { n: week.balls.toLocaleString() })}
        </strong>
        <span className="muted small">
          {days > 0 ? t('streakDays', { n: days }) : t('noStreak')}
          {best > 1 && ` · ${t('bestStreak', { n: best })}`}
        </span>
        {goal === 0 && <span className="muted small">{t('goalHint')}</span>}
      </div>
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
  const [period, setPeriod] = useState<'7' | '30' | 'all'>('7');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const inPeriod = useMemo(() => {
    if (period === 'all') return history;
    const limit = new Date(Date.now() - Number(period) * DAY_MS).toISOString();
    return history.filter((e) => e.startedAt >= limit);
  }, [history, period]);
  const shown = selectedDay ? history.filter((e) => localDay(e.startedAt) === selectedDay) : inPeriod;
  const days = useMemo(() => byDay(shown), [shown]);
  const drills = useMemo(() => perDrill(shown), [shown]);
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
            <GoalCard t={t} />
            <div className="seg tabs-seg" role="tablist" aria-label={t('period')}>
              {(['7', '30', 'all'] as const).map((p) => (
                <button key={p} className={period === p ? 'active' : ''} onClick={() => setPeriod(p)}>
                  {p === '7' ? t('last7') : p === '30' ? t('last30') : t('allTime')}
                </button>
              ))}
            </div>
            <Tiles t={t} v={totals(inPeriod)} />
            <Calendar entries={history} lang={lang} selected={selectedDay} onSelect={setSelectedDay} />
            {selectedDay && (
              <button className="link-btn" onClick={() => setSelectedDay(null)}>
                {t('showAllDays')}
              </button>
            )}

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
