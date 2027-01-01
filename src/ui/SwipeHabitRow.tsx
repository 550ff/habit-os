import React, { useRef, useState } from 'react';
import { resolveHabitIcon } from '../logic/habits';
import { formatClock12, parseTimeToMinutes } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type { CompletionStatus, Habit, HabitLogEntry } from '../types';
import {
  CheckIcon,
  EditIcon,
  HabitGlyph,
  LowBoltIcon,
  PlayIcon,
} from './icons';

interface SwipeHabitRowProps {
  habit: Habit;
  entry: HabitLogEntry;
  streak: number;
  badges: string[];
  isFocusActive: boolean;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
  onEditHabit: (habit: Habit) => void;
}

const SWIPE_THRESHOLD = 66;
const MAX_DRAG = 96;

export const SwipeHabitRow: React.FC<SwipeHabitRowProps> = ({
  habit,
  entry,
  streak,
  badges,
  isFocusActive,
  onSetStatus,
  onCycleCount,
  onOpenTimer,
  onEditHabit,
}) => {
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [bouncing, setBouncing] = useState(false);

  const startXRef = useRef(0);
  const startYRef = useRef(0);
  const lockAxisRef = useRef<'none' | 'x' | 'y'>('none');
  const didSwipeRef = useRef(false);

  const isDone = entry.status === 'done';
  const isLow = entry.status === 'low';
  const iconId = resolveHabitIcon(habit);
  const targetCount = habit.targetCount;
  const countVal =
    targetCount !== undefined
      ? entry.count ?? (isDone ? targetCount : 0)
      : undefined;

  const pulse = () => {
    setBouncing(true);
    window.setTimeout(() => setBouncing(false), 240);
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
      if (Math.abs(dx) > Math.abs(dy) * 1.2) {
        lockAxisRef.current = 'x';
        setIsDragging(true);
      } else {
        lockAxisRef.current = 'y';
        return;
      }
    }

    if (lockAxisRef.current === 'x') {
      didSwipeRef.current = true;
      const clamped = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx));
      setDragX(clamped);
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

  const subLine = isLow
    ? habit.lowEnergyTarget
    : habit.shortHint ?? habit.normalTarget;

  const revealSide = dragX > 6 ? 'done' : dragX < -6 ? 'low' : 'none';
  const revealReady = Math.abs(dragX) >= SWIPE_THRESHOLD;

  return (
    <div className={`swipe-row-shell${isDone ? ' is-done' : ''}${isLow ? ' is-low' : ''}`}>
      {/* Background swipe actions */}
      <div
        className={`swipe-reveal swipe-reveal-left${revealSide === 'done' ? ' is-visible' : ''}${
          revealSide === 'done' && revealReady ? ' is-ready' : ''
        }`}
        aria-hidden="true"
      >
        <CheckIcon size={17} />
        <span>DONE</span>
      </div>
      <div
        className={`swipe-reveal swipe-reveal-right${revealSide === 'low' ? ' is-visible' : ''}${
          revealSide === 'low' && revealReady ? ' is-ready' : ''
        }`}
        aria-hidden="true"
      >
        <span>{isLow ? 'CLEAR' : 'LOW'}</span>
        <LowBoltIcon size={14} />
      </div>

      {/* Foreground interactive row */}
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
              {isDone && <CheckIcon size={14} />}
              {isLow && <LowBoltIcon size={11} />}
            </span>
          </button>

          <div className={`habit-icon-badge${isDone ? ' is-done' : ''}`}>
            <HabitGlyph icon={iconId} size={16} />
          </div>

          <div className="ios-habit-copy">
            <div className="ios-habit-title-row">
              <span className="ios-habit-title">{habit.title}</span>
              {badges.map((badge) => (
                <span key={badge} className="micro-badge is-solid">
                  {badge}
                </span>
              ))}
              {habit.optional && (
                <span className="micro-badge">OPT</span>
              )}
              {isLow && <span className="micro-badge">LOW</span>}
            </div>
            <div className="ios-habit-sub">
              <span>{subLine}</span>
              {habit.reminderTime && (
                <span className="mono">
                  {' · '}
                  {formatClock12(parseTimeToMinutes(habit.reminderTime))}
                </span>
              )}
              {entry.focusMinutes && entry.focusMinutes > 0 && (
                <span className="mono">{` · ${entry.focusMinutes}m focused`}</span>
              )}
            </div>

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
                <PlayIcon size={10} />
                <span className="mono">
                  {isFocusActive ? 'LIVE' : `${habit.timerMinutes}m`}
                </span>
              </button>
            ) : streak > 0 ? (
              <span className="streak-pill mono">{streak}d</span>
            ) : null}
          </div>
        </div>

        {expanded && (
          <div className="ios-habit-drawer" onClick={(e) => e.stopPropagation()}>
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

            <div className="drawer-actions">
              <button
                type="button"
                className={`drawer-btn${isDone ? ' is-active' : ''}`}
                onClick={() => {
                  pulse();
                  triggerHaptic('success');
                  onSetStatus(habit, isDone ? 'none' : 'done');
                  setExpanded(false);
                }}
              >
                <CheckIcon size={13} />
                {isDone ? 'Undo' : 'Done'}
              </button>
              <button
                type="button"
                className={`drawer-btn${isLow ? ' is-active' : ''}`}
                onClick={() => {
                  pulse();
                  triggerHaptic('medium');
                  onSetStatus(habit, isLow ? 'none' : 'low');
                  setExpanded(false);
                }}
              >
                <LowBoltIcon size={12} />
                {isLow ? 'Clear' : 'Low 0.5'}
              </button>
              <button
                type="button"
                className="drawer-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenTimer(habit);
                  setExpanded(false);
                }}
              >
                <PlayIcon size={10} />
                Focus
              </button>
              <button
                type="button"
                className="drawer-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onEditHabit(habit);
                  setExpanded(false);
                }}
              >
                <EditIcon size={12} />
                Edit
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
