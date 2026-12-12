const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** Settings: a gear. */
export const SettingsIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </svg>
);
export const CloseIcon = () => (
  <svg {...base}>
    <line x1="6" y1="6" x2="18" y2="18" />
    <line x1="18" y1="6" x2="6" y2="18" />
  </svg>
);
export const BackIcon = () => (
  <svg {...base}>
    <polyline points="15 18 9 12 15 6" />
  </svg>
);
export const MoreIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="5" r="1.4" fill="currentColor" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    <circle cx="12" cy="19" r="1.4" fill="currentColor" />
  </svg>
);
export const GripIcon = () => (
  <svg {...base}>
    <line x1="5" y1="9" x2="19" y2="9" />
    <line x1="5" y1="15" x2="19" y2="15" />
  </svg>
);
export const PlusIcon = () => (
  <svg {...base}>
    <line x1="12" y1="5" x2="12" y2="19" />
    <line x1="5" y1="12" x2="19" y2="12" />
  </svg>
);
export const ShareIcon = () => (
  <svg {...base}>
    <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
    <polyline points="16 6 12 2 8 6" />
    <line x1="12" y1="2" x2="12" y2="15" />
  </svg>
);
export const TrashIcon = () => (
  <svg {...base}>
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);
export const CopyIcon = () => (
  <svg {...base}>
    <rect x="9" y="9" width="13" height="13" rx="2" />
    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
  </svg>
);
export const SwapIcon = () => (
  <svg {...base}>
    <polyline points="7 4 7 20" />
    <polyline points="3 8 7 4 11 8" />
    <polyline points="17 20 17 4" />
    <polyline points="13 16 17 20 21 16" />
  </svg>
);
export const PencilIcon = () => (
  <svg {...base}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </svg>
);
export const HistoryIcon = () => (
  <svg {...base}>
    <path d="M3 3v5h5" />
    <path d="M3.05 13A9 9 0 1 0 6 5.3L3 8" />
    <polyline points="12 7 12 12 15 14" />
  </svg>
);
export const QrIcon = () => (
  <svg {...base}>
    <rect x="3" y="3" width="7" height="7" />
    <rect x="14" y="3" width="7" height="7" />
    <rect x="3" y="14" width="7" height="7" />
    <path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 17h4v4h-4" />
  </svg>
);
export const PlayIcon = () => (
  <svg {...base}>
    <polygon points="7 4 20 12 7 20 7 4" fill="currentColor" />
  </svg>
);
/** Play one pass: a play triangle and a "1". */
export const PlayOnceIcon = () => (
  <svg {...base}>
    <polygon points="3 5 13 12 3 19 3 5" fill="currentColor" />
    <path d="M16.5 8 19.5 5.5V19" />
  </svg>
);
/** Play in a loop: a play triangle inside a looping arrow. */
export const PlayLoopIcon = () => (
  <svg {...base}>
    <path d="M20 12a8 8 0 1 1-2.6-5.9" />
    <polyline points="20 3 20 7 16 7" />
    <polygon points="10 8.5 15.5 12 10 15.5 10 8.5" fill="currentColor" strokeWidth={1.4} />
  </svg>
);
/** Save: a floppy disk. */
export const SaveIcon = () => (
  <svg {...base}>
    <path d="M5 3h11l4 4v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a1 1 0 0 1 1-2z" />
    <path d="M8 3v5h7V3" />
    <rect x="7.5" y="13" width="9" height="8" />
  </svg>
);
export const PauseIcon = () => (
  <svg {...base}>
    <rect x="6" y="4" width="4" height="16" fill="currentColor" />
    <rect x="14" y="4" width="4" height="16" fill="currentColor" />
  </svg>
);
export const PowerIcon = () => (
  <svg {...base}>
    <path d="M18.4 6.6a9 9 0 1 1-12.8 0" />
    <line x1="12" y1="2" x2="12" y2="12" />
  </svg>
);
export const BluetoothIcon = () => (
  <svg {...base}>
    <polyline points="7 7 17 17 12 22 12 2 17 7 7 17" />
  </svg>
);
export const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg {...base} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform 0.2s' }}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
export const UpIcon = () => (
  <svg {...base}>
    <polyline points="18 15 12 9 6 15" />
  </svg>
);
export const DownIcon = () => (
  <svg {...base}>
    <polyline points="6 9 12 15 18 9" />
  </svg>
);
export const SearchIcon = () => (
  <svg {...base}>
    <circle cx="11" cy="11" r="7" />
    <line x1="16.5" y1="16.5" x2="21" y2="21" />
  </svg>
);
export const ClockIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <polyline points="12 7 12 12 15.5 14" />
  </svg>
);
/** Passes / repetitions. */
export const RepeatIcon = () => (
  <svg {...base}>
    <polyline points="17 2 21 6 17 10" />
    <path d="M3 11V9a3 3 0 0 1 3-3h15" />
    <polyline points="7 22 3 18 7 14" />
    <path d="M21 13v2a3 3 0 0 1-3 3H3" />
  </svg>
);
/** Settings sliders. */
export const TuneIcon = () => (
  <svg {...base}>
    <path d="M4 7h3M11 7h9M4 17h9M17 17h3" />
    <circle cx="9" cy="7" r="2.2" />
    <circle cx="15" cy="17" r="2.2" />
  </svg>
);
export const StarIcon = ({ filled }: { filled?: boolean }) => (
  <svg {...base} strokeWidth={2}>
    <polygon
      points="12 2.5 14.9 8.6 21.5 9.4 16.6 13.9 17.9 20.5 12 17.2 6.1 20.5 7.4 13.9 2.5 9.4 9.1 8.6"
      fill={filled ? 'currentColor' : 'none'}
    />
  </svg>
);
export const ShuffleIcon = () => (
  <svg {...base}>
    <polyline points="16 3 21 3 21 8" />
    <line x1="4" y1="20" x2="21" y2="3" />
    <polyline points="21 16 21 21 16 21" />
    <line x1="15" y1="15" x2="21" y2="21" />
    <line x1="4" y1="4" x2="9" y2="9" />
  </svg>
);
/** Automatic test. */
export const BoltIcon = () => (
  <svg {...base}>
    <polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2" />
  </svg>
);
/** A ball with a plus: add a variant. */
export const VariantIcon = () => (
  <svg {...base}>
    <circle cx="9" cy="13" r="6" />
    <path d="M13.5 5.5A6 6 0 0 1 21 11" />
    <line x1="18" y1="16" x2="18" y2="22" />
    <line x1="15" y1="19" x2="21" y2="19" />
  </svg>
);
/** Difficulty level. */
export const LevelIcon = () => (
  <svg {...base}>
    <line x1="6" y1="20" x2="6" y2="15" />
    <line x1="12" y1="20" x2="12" y2="10" />
    <line x1="18" y1="20" x2="18" y2="4" />
  </svg>
);
/** Speed. */
export const GaugeIcon = () => (
  <svg {...base}>
    <path d="M3.5 17a9 9 0 1 1 17 0" />
    <line x1="12" y1="15" x2="16.5" y2="9.5" />
  </svg>
);
/** Rhythm (balls per minute). */
export const PulseIcon = () => (
  <svg {...base}>
    <polyline points="2 12 6 12 9 5 15 19 18 12 22 12" />
  </svg>
);
/** Spin of the ball. */
export const SpinIcon = () => (
  <svg {...base}>
    <path d="M20 12a8 8 0 1 1-2.34-5.66" />
    <polyline points="20 4 20 9 15 9" />
  </svg>
);
/** Progression over the session. */
export const TrendIcon = () => (
  <svg {...base}>
    <polyline points="3 17 9 11 13 15 21 7" />
    <polyline points="15 7 21 7 21 13" />
  </svg>
);
export const TransferIcon = () => (
  <svg {...base}>
    <polyline points="17 3 21 7 17 11" />
    <line x1="21" y1="7" x2="8" y2="7" />
    <polyline points="7 13 3 17 7 21" />
    <line x1="3" y1="17" x2="16" y2="17" />
  </svg>
);
export const TargetIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="5" />
    <circle cx="12" cy="12" r="1" fill="currentColor" />
  </svg>
);
export const CrosshairIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 2v5M12 17v5M2 12h5M17 12h5" />
  </svg>
);
export const PaletteIcon = () => (
  <svg {...base}>
    <path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-.5-.2-.9-.5-1.2-.3-.4-.5-.8-.5-1.3 0-1 .8-1.8 1.8-1.8H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z" />
    <circle cx="7.5" cy="11" r="1" fill="currentColor" />
    <circle cx="10" cy="7" r="1" fill="currentColor" />
    <circle cx="15" cy="7.5" r="1" fill="currentColor" />
  </svg>
);
export const DatabaseIcon = () => (
  <svg {...base}>
    <ellipse cx="12" cy="5" rx="8" ry="3" />
    <path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5" />
    <path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3" />
  </svg>
);
export const InfoIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <line x1="12" y1="11" x2="12" y2="16" />
    <circle cx="12" cy="7.5" r="0.6" fill="currentColor" />
  </svg>
);
/** Help: a question mark in a circle. */
export const HelpIcon = () => (
  <svg {...base}>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.4" />
    <circle cx="12" cy="17" r="0.6" fill="currentColor" />
  </svg>
);
/** Side of the table where a ball went (left, center, right). */
export const ArrowIcon = ({ dir }: { dir: 'left' | 'right' | 'up' }) => (
  <svg
    {...base}
    style={{ transform: dir === 'left' ? 'rotate(180deg)' : dir === 'up' ? 'rotate(-90deg)' : undefined }}
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="13 6 19 12 13 18" />
  </svg>
);
/** Training programs: a playlist (lines and a play triangle). */
export const ProgramsIcon = () => (
  <svg {...base}>
    <line x1="3" y1="6" x2="15" y2="6" />
    <line x1="3" y1="12" x2="12" y2="12" />
    <line x1="3" y1="18" x2="10" y2="18" />
    <polygon points="15 12 21 15.5 15 19 15 12" fill="currentColor" />
  </svg>
);
/** Undo: an arrow curling back to the left. */
export const UndoIcon = () => (
  <svg {...base}>
    <polyline points="9 14 4 9 9 4" />
    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
);
/** Redo: an arrow curling forward to the right. */
export const RedoIcon = () => (
  <svg {...base}>
    <polyline points="15 14 20 9 15 4" />
    <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
  </svg>
);
