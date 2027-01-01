import React, { useRef, useState } from 'react';
import { getStepsForDate, resolveHabitIcon } from '../logic/habits';
import { triggerHaptic } from '../native/bridge';
import type {
  CompletionStatus,
  Habit,
  HabitLogEntry,
  ScheduledItemStatus,
} from '../types';
import {
  CheckIcon,
  ChevronDownIcon,
  EditIcon,
  HabitGlyph,
  LowBoltIcon,
  PlayIcon,
} from './icons';

interface SwipeHabitRowProps {
  habit: Habit;
  entry: HabitLogEntry;
  dateKey: string;
  streak: number;
  badges: string[];
  timeLabel?: string;
  durationMinutes?: number;
  scheduleState?: ScheduledItemStatus;
  isFocusActive: boolean;
  defaultExpanded?: boolean;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onToggleStep: (habit: Habit, stepId: string) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
  onEditHabit: (habit: Habit) => void;
}

const SWIPE_THRESHOLD = 68;
const MAX_DRAG = 104;

export const SwipeHabitRow: React.FC<SwipeHabitRowProps> = ({
  habit,
  entry,
  dateKey,
  streak,
  badges,
  timeLabel,
  durationMinutes,
  scheduleState,
  isFocusActive,
  defaultExpanded = false,
  onSetStatus,
  onToggleStep,
  onCycleCount,
  onOpenTimer,
  onEditHabit,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [bouncing, setBouncing] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const didSwipeRef = useRef(false);

  const isDone = entry.status === 'done';
  const isLow = entry.status === 'low';
  const iconId = resolveHabitIcon(habit);
  const activeSteps = getStepsForDate(habit, dateKey);
  const doneStepSet = new Set(entry.completedStepIds ?? []);
  const doneStepCount = activeSteps.filter((s) => doneStepSet.has(s.id)).length;

  const targetCount = habit.targetCount;
  const countVal =
    targetCount !== undefined
      ? entry.count ?? (isDone ? targetCount : 0)
      : undefined;

  const pulse = () => {
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 260);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    startXRef.current = t.clientX;
    startYRef.current = t.clientY;
    lockAxisRef.current = 'none';
    didSwipeRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    const dx = t.clientX - startXRef.current;
    const dy = t.clientY - startYRef.current;

    if (lockAxisRef.current === 'none') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        lockAxisRef.current = 'x';
        setIsDragging(true);
      } else {
        lockAxisRef.current = 'y';
        return;
      }
    }

    if (lockAxisRef.current === 'x') {
      didSwipeRef.current = true;
      setDragX(Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx)));
    }
  };

  const handleTouchEnd = () => {
    if (lockAxisRef.current === 'x') {
      if (dragX >= SWIPE_THRESHOLD) {
        pulse();
        triggerHaptic('success');
        onSetStatus(habit, 'done');
      } else if (dragX <= -SWIPE_THRESHOLD) {
        pulse();
        triggerHaptic('medium');
        onSetStatus(habit, isLow ? 'none' : 'low');
      }
    }
    setDragX(0);
    setIsDragging(false);
    lockAxisRef.current = 'none';
  };

  const handlePrimaryToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    pulse();
    triggerHaptic(isDone ? 'light' : 'success');
    onSetStatus(habit, isDone ? 'none' : 'done');
  };

  const handleBodyClick = () => {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    triggerHaptic('light');
    setExpanded((prev) => !prev);
  };

  const revealSide = dragX > 8 ? 'done' : dragX < -8 ? 'low' : 'none';
  const revealReady = Math.abs(dragX) >= SWIPE_THRESHOLD;

  const stateChip =
    scheduleState === 'now'
      ? { label: 'NOW', solid: true }
      : scheduleState === 'next'
        ? { label: 'NEXT', solid: false }
        : scheduleState === 'overdue'
          ? { label: 'LATE', solid: false }
          : null;

  return (
    <div
      className={`swipe-row-shell${isDone ? ' is-done' : ''}${isLow ? ' is-low' : ''}${
        scheduleState === 'now' ? ' is-now-row' : ''
      }`}
    >
      <div
        className={`swipe-reveal swipe-reveal-left${revealSide === 'done' ? ' is-visible' : ''}${
          revealSide === 'done' && revealReady ? ' is-ready' : ''
        }`}
        aria-hidden="true"
      >
        <CheckIcon size={20} />
        <span>DONE</span>
      </div>
      <div
        className={`swipe-reveal swipe-reveal-right${revealSide === 'low' ? ' is-visible' : ''}${
          revealSide === 'low' && revealReady ? ' is-ready' : ''
        }`}
        aria-hidden="true"
      >
        <span>{isLow ? 'CLEAR' : 'LOW'}</span>
        <LowBoltIcon size={17} />
      </div>

      <div
        className={`swipe-row-card${isDragging ? ' is-dragging' : ''}${
          bouncing ? ' is-bouncing' : ''
        }`}
        style={{ transform: `translate3d(${dragX}px, 0, 0)` }}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
      >
        <div className="ios-habit-row" onClick={handleBodyClick}>
          <button
            type="button"
            className="ios-check-hit"
            onClick={handlePrimaryToggle}
            aria-label={isDone ? `Uncheck ${habit.title}` : `Complete ${habit.title}`}
          >
            <span
              className={`ios-check-circle${isDone ? ' is-done' : ''}${
                isLow ? ' is-low' : ''
              }`}
            >
              {isDone && <CheckIcon size={16} />}
              {isLow && <LowBoltIcon size={13} />}
            </span>
          </button>

          <div className={`habit-icon-badge${isDone ? ' is-done' : ''}`}>
            <HabitGlyph icon={iconId} size={19} />
          </div>

          <div className="ios-habit-copy">
            <div className="ios-habit-title-row">
              <span className="ios-habit-title">{habit.title}</span>
              {stateChip && (
                <span className={`micro-badge${stateChip.solid ? ' is-solid' : ''}`}>
                  {stateChip.label}
                </span>
              )}
              {badges.map((badge) => (
                <span key={badge} className="micro-badge is-solid">
                  {badge}
                </span>
              ))}
              {habit.optional && <span className="micro-badge">OPT</span>}
            </div>

            <div className="ios-habit-sub">
              {timeLabel && (
                <span className="mono time-strong">
                  {timeLabel}
                  {durationMinutes ? ` · ${durationMinutes}m` : ''}
                </span>
              )}
              {timeLabel && ' · '}
              <span>
                {isLow
                  ? habit.lowEnergyTarget
                  : habit.shortHint ?? habit.normalTarget}
              </span>
            </div>

            {/* Step progress bar preview right under row */}
            {activeSteps.length > 0 && !isDone && (
              <div className="row-step-meta">
                <div className="mini-progress-track is-inline" aria-hidden="true">
                  <div
                    className="mini-progress-fill"
                    style={{
                      transform: `scaleX(${doneStepCount / activeSteps.length})`,
                    }}
                  />
                </div>
                <span className="mono step-count-label">
                  {doneStepCount}/{activeSteps.length} steps
                </span>
                {entry.focusMinutes && entry.focusMinutes > 0 && (
                  <span className="mono step-count-label">
                    · {entry.focusMinutes}m
                  </span>
                )}
              </div>
            )}

            {targetCount !== undefined && countVal !== undefined && (
              <div
                className="droplet-bar"
                onClick={(e) => {
                  e.stopPropagation();
                  pulse();
                  const nextDone = countVal + 1 === targetCount;
                  triggerHaptic(nextDone ? 'success' : 'light');
                  onCycleCount(habit);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    e.stopPropagation();
                    onCycleCount(habit);
                  }
                }}
                aria-label={`${habit.title} progress ${countVal} of ${targetCount}. Tap to add.`}
              >
                <div className="droplet-segments">
                  {Array.from({ length: Math.min(targetCount, 8) }, (_, idx) => (
                    <span
                      key={idx}
                      className={`droplet-seg${idx < countVal ? ' is-filled' : ''}`}
                    />
                  ))}
                </div>
                <span className="droplet-count mono">
                  {countVal}/{targetCount}
                </span>
              </div>
            )}
          </div>

          <div className="ios-habit-trailing" onClick={(e) => e.stopPropagation()}>
            {habit.timerMinutes !== undefined && !isDone ? (
              <button
                type="button"
                className={`ios-play-pill${isFocusActive ? ' is-active' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  onOpenTimer(habit);
                }}
                aria-label={`Start ${habit.timerMinutes}m timer for ${habit.title}`}
              >
                <PlayIcon size={11} />
                <span className="mono">
                  {isFocusActive ? 'LIVE' : `${habit.timerMinutes}m`}
                </span>
              </button>
            ) : (
              <button
                type="button"
                className="expand-chevron-btn"
                onClick={handleBodyClick}
                aria-label={expanded ? 'Collapse steps' : 'Expand steps'}
              >
                {streak > 0 && <span className="streak-pill mono">{streak}d</span>}
                <ChevronDownIcon
                  size={17}
                  className={`chevron-icon${expanded ? ' is-open' : ''}`}
                />
              </button>
            )}
          </div>
        </div>

        {/* Smooth CSS Grid Accordion Step Drawer */}
        <div className={`accordion-wrap${expanded ? ' is-open' : ''}`}>
          <div className="accordion-inner">
            <div className="ios-habit-drawer" onClick={(e) => e.stopPropagation()}>
              {activeSteps.length > 0 ? (
                <div className="step-checklist">
                  {activeSteps.map((step, idx) => {
                    const checked = isDone || doneStepSet.has(step.id);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        className={`step-check-row${checked ? ' is-checked' : ''}`}
                        onClick={() => {
                          triggerHaptic(checked ? 'light' : 'success');
                          onToggleStep(habit, step.id);
                        }}
                      >
                        <span className={`step-box${checked ? ' is-checked' : ''}`}>
                          {checked ? (
                            <CheckIcon size={13} />
                          ) : (
                            <span className="mono">{idx + 1}</span>
                          )}
                        </span>
                        <span className="step-label">{step.label}</span>
                        {step.durationMin && (
                          <span className="step-dur mono">{step.durationMin}m</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="drawer-targets">
                  <div className="drawer-target-line">
                    <span className="drawer-tag">FULL</span>
                    <span>{habit.normalTarget}</span>
                  </div>
                  <div className="drawer-target-line">
                    <span className="drawer-tag">LOW</span>
                    <span>{habit.lowEnergyTarget}</span>
                  </div>
                </div>
              )}

              <div className="drawer-actions">
                <button
                  type="button"
                  className={`drawer-btn${isDone ? ' is-active' : ''}`}
                  onClick={() => {
                    pulse();
                    triggerHaptic('success');
                    onSetStatus(habit, isDone ? 'none' : 'done');
                  }}
                >
                  <CheckIcon size={14} />
                  {isDone ? 'Undo' : 'Done'}
                </button>
                <button
                  type="button"
                  className={`drawer-btn${isLow ? ' is-active' : ''}`}
                  onClick={() => {
                    pulse();
                    triggerHaptic('medium');
                    onSetStatus(habit, isLow ? 'none' : 'low');
                  }}
                >
                  <LowBoltIcon size={14} />
                  {isLow ? 'Clear' : 'Low 0.5'}
                </button>
                <button
                  type="button"
                  className="drawer-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenTimer(habit);
                  }}
                >
                  <PlayIcon size={12} />
                  Focus
                </button>
                <button
                  type="button"
                  className="drawer-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onEditHabit(habit);
                  }}
                >
                  <EditIcon size={14} />
                  Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
