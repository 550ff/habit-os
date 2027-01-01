import React from 'react';
import { triggerHaptic } from '../native/bridge';
import type { FocusSession, WeekStripDay } from '../types';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  PauseIcon,
  PlayIcon,
} from './icons';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: SegmentedControlProps<T>) {
  const activeIdx = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  );
  const count = Math.max(1, options.length);

  return (
    <div
      className="ios-segmented"
      role="tablist"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      <div
        className="ios-segmented-thumb"
        aria-hidden="true"
        style={{
          width: `calc((100% - 6px) / ${count})`,
          transform: `translateX(${activeIdx * 100}%)`,
        }}
      />
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={selected}
            className={`ios-segmented-btn${selected ? ' is-selected' : ''}`}
            onClick={() => {
              if (!selected) {
                triggerHaptic('light');
                onChange(opt.value);
              }
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

interface IosSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
}

export const IosSwitch: React.FC<IosSwitchProps> = ({
  checked,
  onChange,
  ariaLabel,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={ariaLabel}
    className={`ios-switch${checked ? ' is-on' : ''}`}
    onClick={() => {
      triggerHaptic('light');
      onChange(!checked);
    }}
  >
    <span className="ios-switch-thumb" aria-hidden="true" />
  </button>
);

interface ProgressRingProps {
  percent: number;
  size?: number;
  stroke?: number;
  label?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  percent,
  size = 54,
  stroke = 4,
  label,
}) => {
  const safe = Math.max(0, Math.min(100, percent));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - safe / 100);

  return (
    <div
      className="ios-ring"
      style={{ width: size, height: size }}
      aria-label={`Progress ${Math.round(safe)}%`}
    >
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(255,255,255,0.14)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#ffffff"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{
            transition: 'stroke-dashoffset 480ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </svg>
      {label !== undefined && <span className="ios-ring-label">{label}</span>}
    </div>
  );
};

interface WeekStripProps {
  days: WeekStripDay[];
  onSelectDay: (dateKey: string) => void;
  onShiftWeek: (deltaDays: number) => void;
}

export const WeekStrip: React.FC<WeekStripProps> = ({
  days,
  onSelectDay,
  onShiftWeek,
}) => (
  <div className="week-strip-wrap" aria-label="Week calendar strip">
    <button
      type="button"
      className="week-arrow-btn"
      onClick={() => {
        triggerHaptic('light');
        onShiftWeek(-7);
      }}
      aria-label="Previous week"
    >
      <ChevronLeftIcon size={17} />
    </button>

    <div className="week-strip-days">
      {days.map((day) => {
        const ringR = 15;
        const ringC = 2 * Math.PI * ringR;
        const ringOffset = ringC * (1 - Math.max(0, Math.min(100, day.percent)) / 100);
        return (
          <button
            key={day.dateKey}
            type="button"
            className={`week-day-pill${day.isSelected ? ' is-selected' : ''}${
              day.isToday ? ' is-today' : ''
            }${day.isFuture ? ' is-future' : ''}`}
            onClick={() => {
              triggerHaptic('light');
              onSelectDay(day.dateKey);
            }}
            aria-label={`${day.dateKey}, ${day.percent}%`}
            aria-pressed={day.isSelected}
          >
            <span className="week-day-letter">{day.shortLabel}</span>
            <span className="week-day-ring-box">
              <svg viewBox="0 0 36 36" className="week-day-svg" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r={ringR}
                  fill="none"
                  stroke={
                    day.isSelected
                      ? 'rgba(0,0,0,0.18)'
                      : 'rgba(255,255,255,0.13)'
                  }
                  strokeWidth="2.5"
                />
                {day.percent > 0 && (
                  <circle
                    cx="18"
                    cy="18"
                    r={ringR}
                    fill="none"
                    stroke={day.isSelected ? '#000000' : '#ffffff'}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeDasharray={ringC}
                    strokeDashoffset={ringOffset}
                    style={{
                      transition: 'stroke-dashoffset 420ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  />
                )}
              </svg>
              <span className="week-day-num mono">{day.dayNumber}</span>
            </span>
          </button>
        );
      })}
    </div>

    <button
      type="button"
      className="week-arrow-btn"
      onClick={() => {
        triggerHaptic('light');
        onShiftWeek(7);
      }}
      aria-label="Next week"
    >
      <ChevronRightIcon size={17} />
    </button>
  </div>
);

function formatIslandClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

interface DynamicIslandPillProps {
  session: FocusSession;
  onExpand: () => void;
  onToggleRun: () => void;
}

export const DynamicIslandPill: React.FC<DynamicIslandPillProps> = ({
  session,
  onExpand,
  onToggleRun,
}) => {
  const finished = session.remainingSeconds === 0;
  const pct =
    session.totalSeconds > 0
      ? Math.max(0, Math.min(1, 1 - session.remainingSeconds / session.totalSeconds))
      : 1;

  return (
    <div className="island-wrap">
      <div className="island-pill" role="region" aria-label="Active focus timer">
        <button
          type="button"
          className="island-main"
          onClick={() => {
            triggerHaptic('light');
            onExpand();
          }}
        >
          <span
            className={`island-dot${session.isRunning ? ' is-live' : ''}${
              finished ? ' is-done' : ''
            }`}
          />
          <span className="island-title">{session.title}</span>
          <span className="island-clock mono">
            {finished ? 'DONE' : formatIslandClock(session.remainingSeconds)}
          </span>
        </button>

        {!finished && (
          <button
            type="button"
            className="island-ctrl"
            onClick={() => {
              triggerHaptic('light');
              onToggleRun();
            }}
            aria-label={session.isRunning ? 'Pause timer' : 'Resume timer'}
          >
            {session.isRunning ? <PauseIcon size={13} /> : <PlayIcon size={12} />}
          </button>
        )}

        <div className="island-progress-track" aria-hidden="true">
          <div
            className="island-progress-fill"
            style={{ transform: `scaleX(${pct})` }}
          />
        </div>
      </div>
    </div>
  );
};
