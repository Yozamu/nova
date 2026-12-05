import { useState } from 'react';
import { dismissSummary, saveDayNote, todayKey, useApp } from '../../app/store';
import { useBack } from '../../app/back';
import { formatClock, formatTrainingTime, useT } from '../../i18n';

/** Shown when the robot disconnects, whether the user or the robot ended the session. */
export function SessionSummary() {
  const t = useT();
  const summary = useApp((s) => s.summary);
  const note = useApp((s) => s.notes[todayKey()]);
  const [text, setText] = useState(note?.text ?? '');
  const [rating, setRating] = useState<number | null>(note?.rating ?? null);
  const close = () => {
    if (text !== (note?.text ?? '') || rating !== (note?.rating ?? null))
      saveDayNote(todayKey(), { text, rating });
    dismissSummary();
  };
  useBack(!!summary, close);
  if (!summary) return null;
  return (
    <div className="overlay" onClick={close}>
      <div className="modal" role="dialog" aria-modal onClick={(e) => e.stopPropagation()}>
        <h2>{t('sessionSummary')}</h2>
        <p className="muted">{t('sessionDone')}</p>
        <div className="stat-tiles">
          <div className="stat-tile">
            <div className="value">{summary.drills.toLocaleString()}</div>
            <div className="label">{t('drillsCount')}</div>
          </div>
          <div className="stat-tile">
            <div className="value">{summary.balls.toLocaleString()}</div>
            <div className="label">{t('balls')}</div>
          </div>
          <div className="stat-tile">
            <div className="value">{formatTrainingTime(t, summary.activeSeconds)}</div>
            <div className="label">{t('time')}</div>
          </div>
        </div>
        <p className="muted small center">
          {t('sessionDuration')} : {formatClock(summary.connectedSeconds)}
        </p>
        {summary.drills > 0 && (
          <div className="note editing">
            <div className="stars-input" role="radiogroup" aria-label={t('feeling')}>
              {[1, 2, 3, 4, 5].map((r) => (
                <button
                  key={r}
                  role="radio"
                  aria-checked={rating === r}
                  className={rating !== null && r <= rating ? 'on' : ''}
                  onClick={() => setRating(rating === r ? null : r)}
                >
                  ★
                </button>
              ))}
            </div>
            <textarea
              value={text}
              rows={2}
              placeholder={t('notePlaceholder')}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
        )}
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={close}>
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
}
