import { useEffect } from 'react';
import { skipCountdown, skipRest, stopRun, togglePause, updateSettings, useApp } from '../../app/store';
import { useBack } from '../../app/back';
import { isMultiLevel, stepsForLevel } from '../../domain/ball';
import { displayName } from '../../domain/names';
import { formatClock, useT } from '../../i18n';
import { ArrowIcon, PauseIcon, PlayIcon } from '../../ui/icons';
import { HoldButton } from '../../ui/HoldButton';
import { DrillPreview } from '../home/DrillPreview';
import { fmtPct } from '../home/SessionSettings';

const CIRC = 2 * Math.PI * 90;

/**
 * Full-screen run view, readable from the table: huge number, progress ring, a big pause button
 * on the lower half of the screen, and the intensity at hand.
 */
export function RunOverlay() {
  const t = useT();
  const run = useApp((s) => s.run);
  const program = useApp((s) => s.program);
  const active = run.phase !== 'idle' || program.phase === 'rest';

  useEffect(() => {
    if (!active) return;
    document.body.classList.add('locked');
    return () => document.body.classList.remove('locked');
  }, [active]);

  // Android back / browser back during a drill: pause rather than leave.
  useBack(active, () => {
    if (run.phase === 'running') togglePause();
  });

  if (!active) return null;
  if (program.phase === 'rest') return <RestView />;
  if (run.test) {
    return (
      <div className="run-screen">
        <div className="run-top">
          <div className="run-title">{t('testing')}</div>
          <div className="muted">{run.drillName}</div>
        </div>
        <div className="run-bottom">
          <HoldButton className="run-stop" label={t('holdToStop')} onHold={stopRun}>
            {t('holdToStop')}
          </HoldButton>
        </div>
      </div>
    );
  }
  return <DrillRunView />;
}

function ProgramLine() {
  const t = useT();
  const program = useApp((s) => s.program);
  if (program.phase === 'idle') return null;
  return (
    <div className="run-program">
      {program.programName} · {t('programStep', { n: program.index + 1, total: program.count })}
    </div>
  );
}

function DrillRunView() {
  const t = useT();
  const run = useApp((s) => s.run);
  const settings = useApp((s) => s.settings);
  const drill = useApp((s) => (s.run.drillId ? s.lib.drills[s.run.drillId] : undefined));
  const countdownTotal = settings.countdownSeconds;

  let value: string;
  let label: string;
  let fraction: number;
  if (run.phase === 'countdown') {
    value = run.countdown === 'GO' ? t('go') : String(run.countdown ?? '');
    label = run.countdown === 'GO' ? '' : t('tapToSkip');
    fraction = run.countdown === 'GO' ? 1 : 1 - (Number(run.countdown) || 0) / Math.max(1, countdownTotal);
  } else {
    value = run.mode === 'time' ? formatClock(run.remaining) : String(run.remaining);
    label = run.phase === 'paused' ? t('paused') : run.mode === 'time' ? t('remaining') : t('passesLeft');
    fraction = run.total ? 1 - run.remaining / run.total : 0;
  }
  const steps = drill ? stepsForLevel(drill, isMultiLevel(drill) ? settings.level : 1) : [];
  const bump = (key: 'speedPct' | 'bpmPct', d: number) =>
    updateSettings({ [key]: Math.max(-30, Math.min(30, settings[key] + d)) });

  return (
    <div className={`run-screen${run.phase === 'paused' ? ' paused' : ''}`}>
      <div className="run-top">
        <ProgramLine />
        <div className="run-title">{drill ? displayName(drill, settings.language) : run.drillName}</div>
        {run.played.length > 0 ? (
          <PassChips />
        ) : (
          steps.length > 0 && <DrillPreview steps={steps} width={120} height={56} />
        )}
      </div>

      <button className="run-ring" onClick={skipCountdown} aria-label={label || value}>
        <svg viewBox="0 0 200 200" aria-hidden>
          <circle className="track" cx="100" cy="100" r="90" />
          <circle
            className="progress"
            cx="100"
            cy="100"
            r="90"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - Math.min(1, Math.max(0, fraction)))}
          />
        </svg>
        <span className="ring-center">
          <span className={`ring-value${value.length > 3 ? ' long' : ''}`}>{value}</span>
          <span className="ring-label">{label}</span>
        </span>
      </button>

      <div className="run-stats muted small">
        {run.pass > 0 &&
          (run.mode === 'reps'
            ? t('passOf', { n: run.pass, total: run.total })
            : t('passN', { n: run.pass })) + ' · '}
        {t('ballsCount', { n: run.ballsThrown })}
      </div>

      <div className="run-intensity">
        <span>{t('speedShort')}</span>
        <button className="round-btn" onClick={() => bump('speedPct', -5)} aria-label={`${t('speed')} −`}>
          −
        </button>
        <strong>{fmtPct(settings.speedPct)}</strong>
        <button className="round-btn" onClick={() => bump('speedPct', 5)} aria-label={`${t('speed')} +`}>
          +
        </button>
        <span>{t('bpmShort')}</span>
        <button className="round-btn" onClick={() => bump('bpmPct', -5)} aria-label={`${t('bpm')} −`}>
          −
        </button>
        <strong>{fmtPct(settings.bpmPct)}</strong>
        <button className="round-btn" onClick={() => bump('bpmPct', 5)} aria-label={`${t('bpm')} +`}>
          +
        </button>
      </div>

      <div className="run-bottom">
        {run.phase !== 'countdown' ? (
          <button
            className={`btn run-big ${run.phase === 'paused' ? 'btn-primary pulse' : 'btn-outline'}`}
            onClick={togglePause}
          >
            {run.phase === 'paused' ? <PlayIcon /> : <PauseIcon />}
            {run.phase === 'paused' ? t('resume') : t('pause')}
          </button>
        ) : (
          <button className="btn btn-outline run-big" onClick={skipCountdown}>
            <PlayIcon /> {t('startNow')}
          </button>
        )}
        <HoldButton className="run-stop" label={t('holdToStop')} onHold={stopRun}>
          {t('holdToStop')}
        </HoldButton>
      </div>
    </div>
  );
}

/** Balls of the current pass in the order drawn (shuffle, variants and scatter included). */
function PassChips() {
  const t = useT();
  const played = useApp((s) => s.run.played);
  const side = (drop: number) =>
    drop < -2 ? t('sideLeftShort') : drop > 2 ? t('sideRightShort') : t('sideCenterShort');
  const dir = (drop: number) => (drop < -2 ? 'left' : drop > 2 ? 'right' : 'up');
  return (
    <div className="pass-chips" aria-label={t('thisPass')}>
      <span className="pass-label">{t('thisPass')}</span>
      <div className="pass-list">
        {played.map((b, i) => (
          <span
            key={i}
            className={`pass-chip ${b.rotation}`}
            aria-label={`${i + 1} ${b.rotation === 'top' ? t('topspin') : t('backspin')} ${side(b.drop)}${b.reps > 1 ? ` ×${b.reps}` : ''}`}
          >
            <span className="pass-num">{i + 1}</span>
            <ArrowIcon dir={dir(b.drop)} />
            {b.reps > 1 && <span>×{b.reps}</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

function RestView() {
  const t = useT();
  const program = useApp((s) => s.program);
  const lang = useApp((s) => s.settings.language);
  const next = useApp((s) => {
    const p = s.programs.find((x) => x.id === s.program.programId);
    const item = p?.items[s.program.index];
    return item ? s.lib.drills[item.drillId] : undefined;
  });
  const fraction = program.restTotal ? 1 - program.restRemaining / program.restTotal : 0;
  return (
    <div className="run-screen rest">
      <div className="run-top">
        <ProgramLine />
        <div className="run-title">{t('rest')}</div>
        {next && (
          <div className="muted">
            {t('next')} : {displayName(next, lang)}
          </div>
        )}
      </div>
      <button className="run-ring" onClick={skipRest} aria-label={t('skipRest')}>
        <svg viewBox="0 0 200 200" aria-hidden>
          <circle className="track" cx="100" cy="100" r="90" />
          <circle
            className="progress"
            cx="100"
            cy="100"
            r="90"
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC * (1 - fraction)}
          />
        </svg>
        <span className="ring-center">
          <span className="ring-value long">{formatClock(program.restRemaining)}</span>
          <span className="ring-label">{t('tapToSkip')}</span>
        </span>
      </button>
      <div className="run-bottom">
        <button className="btn btn-primary run-big" onClick={skipRest}>
          <PlayIcon /> {t('skipRest')}
        </button>
        <HoldButton className="run-stop" label={t('holdToStopProgram')} onHold={stopRun}>
          {t('holdToStopProgram')}
        </HoldButton>
      </div>
    </div>
  );
}
