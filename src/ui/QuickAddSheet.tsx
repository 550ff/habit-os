import React from 'react';
import { resolveHabitIcon } from '../logic/habits';
import { triggerHaptic } from '../native/bridge';
import type { Habit } from '../types';
import {
  ClockIcon,
  CloseIcon,
  HabitGlyph,
  LowBoltIcon,
  PlayIcon,
  PlusIcon,
} from './icons';

interface QuickAddSheetProps {
  habits: Habit[];
  missedCount: number;
  onCreateHabit: () => void;
  onStartQuickFocus: (minutes: number) => void;
  onStartHabitFocus: (habit: Habit) => void;
  onCatchUpLow: () => void;
  onClose: () => void;
}

export const QuickAddSheet: React.FC<QuickAddSheetProps> = ({
  habits,
  missedCount,
  onCreateHabit,
  onStartQuickFocus,
  onStartHabitFocus,
  onCatchUpLow,
  onClose,
}) => {
  const timedHabits = habits.filter(
    (h) => h.enabled !== false && h.timerMinutes && h.timerMinutes > 0,
  );

  return (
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
            <CloseIcon size={18} />
          </button>
        </div>

        <button
          type="button"
          className="quick-hero-btn"
          onClick={() => {
            triggerHaptic('light');
            onCreateHabit();
          }}
        >
          <span className="quick-hero-icon">
            <PlusIcon size={20} />
          </span>
          <span className="quick-hero-copy">
            <strong>New Habit</strong>
            <span>Add to any daily block with Low-Energy fallback</span>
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
              <LowBoltIcon size={16} />
            </span>
            <span className="quick-hero-copy">
              <strong>Protect Streak ({missedCount} missed)</strong>
              <span>Mark earlier unlogged habits as Low (0.5 credit)</span>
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
                <ClockIcon size={15} />
                <span>{m}m</span>
              </button>
            ))}
          </div>
        </div>

        {timedHabits.length > 0 && (
          <div className="field-group">
            <span className="field-label">Start Habit Session</span>
            <div className="inset-group">
              {timedHabits.slice(0, 5).map((habit) => (
                <button
                  key={habit.id}
                  type="button"
                  className="inset-action-row is-spaced"
                  onClick={() => {
                    triggerHaptic('medium');
                    onStartHabitFocus(habit);
                  }}
                >
                  <span className="quick-habit-left">
                    <span className="habit-icon-badge is-sm">
                      <HabitGlyph icon={resolveHabitIcon(habit)} size={14} />
                    </span>
                    <span>{habit.title}</span>
                  </span>
                  <span className="ios-play-pill">
                    <PlayIcon size={9} />
                    <span className="mono">{habit.timerMinutes}m</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
