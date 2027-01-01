import React from 'react';
import { getStepsForDate, resolveHabitIcon } from '../logic/habits';
import { formatDurationShort } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type {
  CompletionStatus,
  Habit,
  HabitLogEntry,
  ScheduledItem,
  TaskItem,
} from '../types';
import {
  CheckIcon,
  ClockIcon,
  FastForwardIcon,
  HabitGlyph,
  LowBoltIcon,
  PlayIcon,
  TasksIcon,
} from './icons';

interface RightNowCardProps {
  item: ScheduledItem;
  isLiveNow: boolean;
  nowMinutes: number;
  dateKey: string;
  habitEntry?: HabitLogEntry;
  shiftMinutes: number;
  onCompleteHabit: (habit: Habit, status: CompletionStatus) => void;
  onToggleHabitStep: (habit: Habit, stepId: string) => void;
  onStartHabitTimer: (habit: Habit) => void;
  onToggleTask: (task: TaskItem) => void;
  onToggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  onStartTaskTimer: (task: TaskItem) => void;
  onShiftDay: () => void;
  onResetShift: () => void;
}

export const RightNowCard: React.FC<RightNowCardProps> = ({
  item,
  isLiveNow,
  nowMinutes,
  dateKey,
  habitEntry,
  shiftMinutes,
  onCompleteHabit,
  onToggleHabitStep,
  onStartHabitTimer,
  onToggleTask,
  onToggleTaskSubtask,
  onStartTaskTimer,
  onShiftDay,
  onResetShift,
}) => {
  const title = item.kind === 'habit' ? item.habit!.title : item.task!.title;
  const elapsed = Math.max(0, Math.min(item.durationMinutes, nowMinutes - item.startMinutes));
  const progress = isLiveNow
    ? Math.max(0.05, Math.min(1, elapsed / Math.max(1, item.durationMinutes)))
    : 0;
  const minsRemaining = isLiveNow
    ? Math.max(1, item.endMinutes - nowMinutes)
    : Math.max(1, item.startMinutes - nowMinutes);

  const habitSteps =
    item.kind === 'habit' && item.habit
      ? getStepsForDate(item.habit, dateKey)
      : [];
  const doneStepSet = new Set(habitEntry?.completedStepIds ?? []);
  const taskSubtasks = item.kind === 'task' && item.task ? item.task.subtasks : [];

  return (
    <section
      className={`hero-now-card${isLiveNow ? ' is-live' : ''}`}
      aria-label={isLiveNow ? 'Current active item' : 'Up next item'}
    >
      <div className="hero-now-top">
        <div className="hero-now-kicker-wrap">
          <span className={`live-pulse-dot${isLiveNow ? '' : ' is-dim'}`} aria-hidden="true" />
          <span className="hero-now-kicker mono">
            {isLiveNow
              ? `RIGHT NOW · ${formatDurationShort(minsRemaining)} LEFT`
              : `UP NEXT · IN ${formatDurationShort(minsRemaining)}`}
          </span>
        </div>

        <button
          type="button"
          className={`shift-chip mono${shiftMinutes > 0 ? ' is-active' : ''}`}
          onClick={() => {
            triggerHaptic('light');
            if (shiftMinutes >= 60) onResetShift();
            else onShiftDay();
          }}
          aria-label={shiftMinutes > 0 ? `Shifted +${shiftMinutes}m. Tap to push or reset.` : 'Running late? Shift schedule forward 15 minutes'}
        >
          <FastForwardIcon size={13} />
          <span>{shiftMinutes > 0 ? `+${shiftMinutes}m` : '+15m'}</span>
        </button>
      </div>

      <div className="hero-now-head">
        <div className="hero-now-icon">
          {item.kind === 'habit' && item.habit ? (
            <HabitGlyph icon={resolveHabitIcon(item.habit)} size={24} />
          ) : (
            <TasksIcon size={23} />
          )}
        </div>
        <div className="hero-now-titles">
          <h2 className="hero-now-title">{title}</h2>
          <div className="hero-now-time mono">
            <ClockIcon size={14} />
            <span>
              {item.rangeLabel} · {item.durationMinutes}m
            </span>
          </div>
        </div>
      </div>

      {isLiveNow && (
        <div className="hero-progress-rail" aria-hidden="true">
          <div
            className="hero-progress-fill"
            style={{ transform: `scaleX(${progress})` }}
          />
        </div>
      )}

      {/* Accurate interactive steps right inside the hero card */}
      {item.kind === 'habit' && item.habit && habitSteps.length > 0 && (
        <div className="hero-steps-list">
          {habitSteps.map((step, idx) => {
            const done = habitEntry?.status === 'done' || doneStepSet.has(step.id);
            return (
              <button
                key={step.id}
                type="button"
                className={`hero-step-row${done ? ' is-checked' : ''}`}
                onClick={() => {
                  triggerHaptic(done ? 'light' : 'success');
                  onToggleHabitStep(item.habit!, step.id);
                }}
              >
                <span className={`step-box is-hero${done ? ' is-checked' : ''}`}>
                  {done ? <CheckIcon size={13} /> : <span className="mono">{idx + 1}</span>}
                </span>
                <span className="hero-step-label">{step.label}</span>
                {step.durationMin && (
                  <span className="hero-step-dur mono">{step.durationMin}m</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {item.kind === 'task' && item.task && taskSubtasks.length > 0 && (
        <div className="hero-steps-list">
          {taskSubtasks.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              className={`hero-step-row${st.done ? ' is-checked' : ''}`}
              onClick={() => {
                triggerHaptic(st.done ? 'light' : 'success');
                onToggleTaskSubtask(item.task!.id, st.id);
              }}
            >
              <span className={`step-box is-hero${st.done ? ' is-checked' : ''}`}>
                {st.done ? <CheckIcon size={13} /> : <span className="mono">{idx + 1}</span>}
              </span>
              <span className="hero-step-label">{st.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Big thumb action buttons */}
      <div className="hero-actions">
        <button
          type="button"
          className="hero-btn-primary"
          onClick={() => {
            triggerHaptic('success');
            if (item.kind === 'habit' && item.habit) {
              onCompleteHabit(item.habit, 'done');
            } else if (item.kind === 'task' && item.task) {
              onToggleTask(item.task);
            }
          }}
        >
          <CheckIcon size={18} />
          <span>Mark Done</span>
        </button>

        <button
          type="button"
          className="hero-btn-secondary"
          onClick={() => {
            triggerHaptic('medium');
            if (item.kind === 'habit' && item.habit) {
              onStartHabitTimer(item.habit);
            } else if (item.kind === 'task' && item.task) {
              onStartTaskTimer(item.task);
            }
          }}
        >
          <PlayIcon size={14} />
          <span>Start</span>
        </button>

        {item.kind === 'habit' && item.habit && (
          <button
            type="button"
            className="hero-btn-secondary is-compact"
            onClick={() => {
              triggerHaptic('medium');
              onCompleteHabit(item.habit!, 'low');
            }}
            aria-label="Log Low-Energy fallback"
          >
            <LowBoltIcon size={16} />
          </button>
        )}
      </div>
    </section>
  );
};
