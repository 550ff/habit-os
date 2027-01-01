import React from 'react';
import { triggerHaptic } from '../native/bridge';
import {
  ClockIcon,
  CloseIcon,
  FastForwardIcon,
  LowBoltIcon,
  PlusIcon,
  TasksIcon,
} from './icons';

interface QuickAddSheetProps {
  missedCount: number;
  shiftMinutes: number;
  onCreateTask: () => void;
  onCreateHabit: () => void;
  onStartQuickFocus: (minutes: number) => void;
  onShiftDay: () => void;
  onCatchUpLow: () => void;
  onClose: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  missedCount,
  shiftMinutes,
  onCreateTask,
  onCreateHabit,
  onStartQuickFocus,
  onShiftDay,
  onCatchUpLow,
  onClose,
}) => (
  <div
    className="overlay-backdrop"
    role="dialog"
    aria-modal="true"
    aria-label="Quick actions"
    onClick={(e) => {
      if (e.target === e.currentTarget) onClose();
    }}
  >
    <div className="sheet-panel">
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-head">
        <span className="sheet-title">Quick Actions</span>
        <button
          type="button"
          className="round-chrome-btn"
          onClick={onClose}
          aria-label="Close quick actions"
        >
          <CloseIcon size={19} />
        </button>
      </div>

      <button
        type="button"
        className="quick-hero-btn"
        onClick={() => {
          triggerHaptic('light');
          onCreateTask();
        }}
      >
        <span className="quick-hero-icon">
          <TasksIcon size={21} />
        </span>
        <span className="quick-hero-copy">
          <strong>New Task</strong>
          <span>One-off deadline, time slot &amp; subtasks</span>
        </span>
      </button>

      <button
        type="button"
        className="quick-hero-btn is-subtle"
        onClick={() => {
          triggerHaptic('light');
          onCreateHabit();
        }}
      >
        <span className="quick-hero-icon">
          <PlusIcon size={21} />
        </span>
        <span className="quick-hero-copy">
          <strong>New Habit</strong>
          <span>Recurring routine item with step-by-step guide</span>
        </span>
      </button>

      <button
        type="button"
        className="quick-hero-btn is-subtle"
        onClick={() => {
          triggerHaptic('light');
          onShiftDay();
        }}
      >
        <span className="quick-hero-icon">
          <FastForwardIcon size={19} />
        </span>
        <span className="quick-hero-copy">
          <strong>Running Late? Shift +15m</strong>
          <span>
            {shiftMinutes > 0
              ? `Currently shifted +${shiftMinutes}m today`
              : 'Push today’s remaining timetable forward cleanly'}
          </span>
        </span>
      </button>

      {missedCount > 0 && (
        <button
          type="button"
          className="quick-hero-btn is-subtle"
          onClick={() => {
            triggerHaptic('success');
            onCatchUpLow();
          }}
        >
          <span className="quick-hero-icon">
            <LowBoltIcon size={18} />
          </span>
          <span className="quick-hero-copy">
            <strong>Protect Streak ({missedCount} unlogged)</strong>
            <span>Mark earlier missed habits as Low (0.5 credit)</span>
          </span>
        </button>
      )}

      <div className="field-group">
        <span className="field-label">Quick Focus Timer</span>
        <div className="quick-preset-grid">
          {[15, 25, 45, 60].map((m) => (
            <button
              key={m}
              type="button"
              className="quick-timer-tile mono"
              onClick={() => {
                triggerHaptic('medium');
                onStartQuickFocus(m);
              }}
            >
              <ClockIcon size={17} />
              <span>{m}m</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  </div>
);
