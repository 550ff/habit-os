import React, { useEffect } from 'react';
import { triggerHaptic } from '../native/bridge';
import type { CompletionStatus, FocusSession } from '../types';
import {
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  LowBoltIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
} from './icons';

interface FocusTimerModalProps {
  session: FocusSession;
  onToggleRun: () => void;
  onSelectPreset: (minutes: number) => void;
  onAddFive: () => void;
  onReset: () => void;
  onMinimize: () => void;
  onDiscard: () => void;
  onComplete: (status: CompletionStatus) => void;
}

const RING_R = 118;
const RING_C = 2 * Math.PI * RING_R;
const PRESETS = [15, 25, 45, 60, 90];

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  session,
  onToggleRun,
  onSelectPreset,
  onAddFive,
  onReset,
  onMinimize,
  onDiscard,
  onComplete,
}) => {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onMinimize();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onMinimize]);

  const progress =
    session.totalSeconds > 0
      ? Math.max(0, Math.min(1, 1 - session.remainingSeconds / session.totalSeconds))
      : 1;
  const dashOffset = RING_C * (1 - progress);
  const isFinished = session.remainingSeconds === 0;
  const elapsedMin = Math.floor(
    Math.max(0, session.totalSeconds - session.remainingSeconds) / 60,
  );
  const activePreset = Math.round(session.totalSeconds / 60);

  return (
    <div
      className="timer-screen"
      role="dialog"
      aria-modal="true"
      aria-label={`${session.title} focus timer`}
    >
      <div className="timer-inner">
        <div className="timer-top">
          <button
            type="button"
            className="round-chrome-btn"
            onClick={() => {
              triggerHaptic('light');
              onMinimize();
            }}
            aria-label="Minimize timer to Dynamic Island"
          >
            <ChevronDownIcon size={21} />
          </button>

          <span className="timer-kicker mono">
            {isFinished
              ? 'SESSION COMPLETE'
              : session.isRunning
                ? 'FOCUSING'
                : 'PAUSED'}
          </span>

          <button
            type="button"
            className="round-chrome-btn"
            onClick={() => {
              triggerHaptic('light');
              onDiscard();
            }}
            aria-label="Close and discard timer"
          >
            <CloseIcon size={19} />
          </button>
        </div>

        <div className="timer-center">
          <div className={`timer-ring-box${session.isRunning ? ' is-breathing' : ''}`}>
            <div className="timer-halo" aria-hidden="true" />
            <svg className="timer-ring-svg" viewBox="0 0 272 272">
              <circle
                cx="136"
                cy="136"
                r={RING_R}
                fill="none"
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="7"
              />
              <circle
                cx="136"
                cy="136"
                r={RING_R}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={RING_C}
                strokeDashoffset={dashOffset}
                style={{
                  transition: 'stroke-dashoffset 280ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </svg>
            <div className="timer-digits">
              <span className="timer-time mono">
                {formatClock(session.remainingSeconds)}
              </span>
              <span className="timer-elapsed mono">
                {elapsedMin > 0 ? `${elapsedMin}m elapsed` : 'Screen-lock safe'}
              </span>
            </div>
          </div>

          <div className="timer-heading">
            <div className="timer-title">{session.title}</div>
            <div className="timer-target">{session.subtitle}</div>
            {session.activeStepLabel && (
              <div className="timer-active-step">
                Current step: {session.activeStepLabel}
              </div>
            )}
          </div>

          <div className="timer-presets" role="group" aria-label="Focus presets">
            {PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`preset-pill mono${activePreset === mins ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  onSelectPreset(mins);
                }}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        <div className="timer-controls">
          <div className="timer-control-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                triggerHaptic('medium');
                if (isFinished) onReset();
                else onToggleRun();
              }}
            >
              {session.isRunning ? (
                <>
                  <PauseIcon size={15} />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon size={14} />
                  {isFinished ? 'Restart' : 'Resume'}
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-secondary mono"
              onClick={() => {
                triggerHaptic('light');
                onAddFive();
              }}
            >
              +5 min
            </button>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              triggerHaptic('success');
              onComplete('done');
            }}
          >
            <CheckIcon size={18} />
            {session.habitId || session.taskId ? 'Complete & Log' : 'Finish Session'}
          </button>

          <div className="timer-bottom-links">
            {session.habitId && (
              <button
                type="button"
                className="timer-text-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onComplete('low');
                }}
              >
                <LowBoltIcon size={14} />
                Log Low (0.5)
              </button>
            )}
            <button
              type="button"
              className="timer-text-btn"
              onClick={() => {
                triggerHaptic('light');
                onReset();
              }}
            >
              <ResetIcon size={14} />
              Reset
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
