import React, { useEffect, useState } from 'react';
import type { Habit } from '../types';
import { CheckIcon, CloseIcon, PauseIcon, PlayIcon, ResetIcon } from './icons';

interface FocusTimerModalProps {
  habit: Habit;
  onClose: () => void;
  onMarkDone: (habit: Habit) => void;
}

const RING_RADIUS = 108;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FocusTimerModal: React.FC<FocusTimerModalProps> = ({
  habit,
  onClose,
  onMarkDone,
}) => {
  const initialSeconds = Math.max(60, (habit.timerMinutes ?? 15) * 60);
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [remainingSeconds, setRemainingSeconds] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    if (!isRunning || remainingSeconds <= 0) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning, remainingSeconds]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const progress =
    totalSeconds > 0
      ? Math.max(0, Math.min(1, 1 - remainingSeconds / totalSeconds))
      : 1;
  const dashOffset = RING_CIRCUMFERENCE * (1 - progress);
  const isFinished = remainingSeconds === 0;

  const handleAddFive = () => {
    setTotalSeconds((prev) => prev + 300);
    setRemainingSeconds((prev) => prev + 300);
  };

  const handleReset = () => {
    setIsRunning(false);
    setTotalSeconds(initialSeconds);
    setRemainingSeconds(initialSeconds);
  };

  return (
    <div
      className="timer-screen"
      role="dialog"
      aria-modal="true"
      aria-label={`${habit.title} focus timer`}
    >
      <div className="timer-inner">
        <div className="timer-top">
          <span className="block-pill">
            <span className="block-dot" />
            FOCUS TIMER
          </span>
          <button
            type="button"
            className="icon-action-btn"
            onClick={onClose}
            aria-label="Close timer"
          >
            <CloseIcon size={22} />
          </button>
        </div>

        <div className="timer-center">
          <div className="timer-ring-box">
            <svg className="timer-ring-svg" viewBox="0 0 248 248">
              <circle
                cx="124"
                cy="124"
                r={RING_RADIUS}
                fill="none"
                stroke="#181818"
                strokeWidth="7"
              />
              <circle
                cx="124"
                cy="124"
                r={RING_RADIUS}
                fill="none"
                stroke="#ffffff"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                strokeDashoffset={dashOffset}
                style={{
                  transition: 'stroke-dashoffset 260ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </svg>
            <div className="timer-digits">
              <span className="timer-time">{formatClock(remainingSeconds)}</span>
              <span className="timer-status">
                {isFinished ? 'COMPLETE' : isRunning ? 'IN SESSION' : 'PAUSED'}
              </span>
            </div>
          </div>

          <div className="timer-heading">
            <div className="timer-title">{habit.title}</div>
            <div className="timer-target">{habit.normalTarget}</div>
          </div>
        </div>

        <div className="timer-controls">
          <div className="timer-control-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                if (isFinished) {
                  handleReset();
                  setIsRunning(true);
                } else {
                  setIsRunning((prev) => !prev);
                }
              }}
            >
              {isRunning ? (
                <>
                  <PauseIcon size={15} />
                  Pause
                </>
              ) : (
                <>
                  <PlayIcon size={14} />
                  {isFinished ? 'Restart' : 'Start'}
                </>
              )}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleAddFive}
            >
              +5m
            </button>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              onMarkDone(habit);
              onClose();
            }}
          >
            <CheckIcon size={17} />
            Mark Done
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={handleReset}
          >
            <ResetIcon size={14} />
            Reset Timer
          </button>
        </div>
      </div>
    </div>
  );
};
