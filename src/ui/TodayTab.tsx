import React, { useEffect, useState } from 'react';
import {
  getContextualBadges,
  getDayCompletionStats,
  getEntry,
  getHabitsForDate,
  getHabitStreak,
  getOrderedWindows,
} from '../logic/habits';
import { formatClock12, getWindowSlotMap, parseTimeToMinutes } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type {
  ActiveBlockStatus,
  CompletionStatus,
  Habit,
  LogsByDate,
  ScheduleSettings,
  WindowId,
} from '../types';
import {
  CheckIcon,
  ChevronDownIcon,
  ClockIcon,
  LowBoltIcon,
  PlayIcon,
} from './icons';

interface TodayTabProps {
  habits: Habit[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  blockStatus: ActiveBlockStatus;
  activeDateKey: string;
  isToday: boolean;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onBatchLow: (habitIds: string[]) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  habits,
  logs,
  schedule,
  blockStatus,
  activeDateKey,
  isToday,
  onSetStatus,
  onBatchLow,
  onCycleCount,
  onOpenTimer,
}) => {
  const activeWindow = blockStatus.activeWindow;
  const [openWindows, setOpenWindows] = useState<Record<WindowId, boolean>>(() => ({
    morning: activeWindow === 'morning',
    midday: activeWindow === 'midday',
    afternoon: activeWindow === 'afternoon',
    evening: activeWindow === 'evening',
    night: activeWindow === 'night',
  }));
  const [completedOpen, setCompletedOpen] = useState(false);
  const [bouncingId, setBouncingId] = useState<string | null>(null);

  useEffect(() => {
    setOpenWindows((prev) => ({ ...prev, [activeWindow]: true }));
  }, [activeWindow]);

  const scheduled = getHabitsForDate(habits, activeDateKey);
  const orderedWindows = getOrderedWindows(activeWindow);
  const slotMap = getWindowSlotMap(schedule);
  const dayStats = getDayCompletionStats(habits, logs, activeDateKey);

  const completedHabits = scheduled.filter(
    (h) => getEntry(logs, activeDateKey, h.id).status !== 'none',
  );

  const missedHabitIds = blockStatus.missedWindows.flatMap(
    (w) => w.pendingHabitIds,
  );

  const triggerBounce = (id: string) => {
    setBouncingId(id);
    window.setTimeout(() => {
      setBouncingId((curr) => (curr === id ? null : curr));
    }, 260);
  };

  const toggleWindow = (id: WindowId) => {
    triggerHaptic('light');
    setOpenWindows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCatchUpLow = () => {
    if (missedHabitIds.length === 0) return;
    triggerHaptic('success');
    onBatchLow(missedHabitIds);
  };

  const renderHabitRow = (habit: Habit, isInCompletedDrawer = false) => {
    const entry = getEntry(logs, activeDateKey, habit.id);
    const isDone = entry.status === 'done';
    const isLow = entry.status === 'low';
    const streak = getHabitStreak(habit, logs, activeDateKey);
    const badges = getContextualBadges(habit, activeDateKey);
    const count =
      habit.targetCount !== undefined
        ? entry.count ?? (isDone ? habit.targetCount : 0)
        : undefined;

    const handlePrimaryToggle = () => {
      triggerBounce(habit.id);
      triggerHaptic(isDone ? 'light' : 'success');
      onSetStatus(habit, isDone ? 'none' : 'done');
    };

    const handleLowToggle = () => {
      triggerBounce(habit.id);
      triggerHaptic('medium');
      onSetStatus(habit, isLow ? 'none' : 'low');
    };

    const handleCountTap = () => {
      triggerBounce(habit.id);
      const nextIsDone =
        habit.targetCount !== undefined && (count ?? 0) + 1 === habit.targetCount;
      triggerHaptic(nextIsDone ? 'success' : 'light');
      onCycleCount(habit);
    };

    return (
      <div
        key={`${isInCompletedDrawer ? 'done' : 'todo'}-${habit.id}`}
        className={`habit-row${isDone ? ' is-done' : ''}${isLow ? ' is-low' : ''}${
          bouncingId === habit.id ? ' is-bouncing' : ''
        }`}
      >
        <div className="habit-main">
          <button
            type="button"
            className="check-btn"
            onClick={handlePrimaryToggle}
            aria-label={
              isDone
                ? `Mark ${habit.title} incomplete`
                : `Complete ${habit.title}`
            }
          >
            <span
              className={`check-circle${isDone ? ' is-done' : ''}${
                isLow ? ' is-low' : ''
              }`}
            >
              {isDone && <CheckIcon size={15} />}
              {isLow && <LowBoltIcon size={12} />}
            </span>
          </button>

          <div className="habit-body">
            <div className="habit-title-line">
              <span className="habit-title">{habit.title}</span>
              {badges.map((badge) => (
                <span key={badge} className="habit-chip">
                  {badge}
                </span>
              ))}
              {habit.optional && (
                <span className="habit-chip is-optional">OPTIONAL</span>
              )}
              {isLow && <span className="habit-chip">LOW 0.5</span>}
              {streak > 0 && (
                <span className="habit-streak-chip">{streak}d</span>
              )}
            </div>
            <div className="habit-desc">
              {isLow ? habit.lowEnergyTarget : habit.normalTarget}
            </div>
            {!isLow && !isDone && (
              <div className="habit-low-hint">
                Low: {habit.lowEnergyTarget}
                {habit.reminderTime
                  ? ` · ${formatClock12(parseTimeToMinutes(habit.reminderTime))}`
                  : ''}
              </div>
            )}
          </div>
        </div>

        <div className="habit-actions">
          {habit.targetCount !== undefined && count !== undefined && (
            <button
              type="button"
              className={`pill-action mono${
                count >= habit.targetCount ? ' is-active' : ''
              }`}
              onClick={handleCountTap}
              aria-label={`Increment ${habit.title} count`}
            >
              {count}/{habit.targetCount}
            </button>
          )}

          {habit.timerMinutes !== undefined && (
            <button
              type="button"
              className="pill-action is-timer"
              onClick={() => {
                triggerHaptic('light');
                onOpenTimer(habit);
              }}
              aria-label={`Start ${habit.timerMinutes} minute timer for ${habit.title}`}
            >
              <PlayIcon size={11} />
              {habit.timerMinutes}m
            </button>
          )}

          <button
            type="button"
            className={`pill-action${isLow ? ' is-active' : ''}`}
            onClick={handleLowToggle}
            aria-label={`Log low-energy fallback for ${habit.title}`}
          >
            Low
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="tab-panel">
      {/* Live Automatic Time-Management Bar */}
      <section className="schedule-live-bar" aria-label="Live daily schedule">
        <div className="schedule-live-top">
          <div className="schedule-live-block">
            <ClockIcon size={14} />
            <span className="schedule-live-name">
              {blockStatus.activeSlot.label}
            </span>
          </div>
          <span className="schedule-live-countdown">
            {blockStatus.remainingLabel}
          </span>
        </div>

        <div className="schedule-progress-rail" aria-hidden="true">
          <div
            className="schedule-progress-fill"
            style={{ transform: `scaleX(${blockStatus.dayProgress})` }}
          />
        </div>

        <div className="schedule-live-bottom">
          <span>{blockStatus.nextLabel}</span>
          <span>
            {Math.round(blockStatus.dayProgress * 100)}% of day
          </span>
        </div>
      </section>

      {/* Single clean late-day recovery action */}
      {isToday && blockStatus.hasCatchUp && (
        <div className="catchup-bar" role="status">
          <div className="catchup-copy">
            <span className="catchup-title">
              {blockStatus.totalMissedPendingCount} earlier{' '}
              {blockStatus.totalMissedPendingCount === 1 ? 'habit' : 'habits'} unlogged
            </span>
            <span className="catchup-sub">
              {blockStatus.missedWindows.map((w) => w.label.replace('Late ', '')).join(' · ')}
            </span>
          </div>
          <button
            type="button"
            className="catchup-btn"
            onClick={handleCatchUpLow}
          >
            Catch up · Low
          </button>
        </div>
      )}

      <div className="summary-strip">
        <span>
          <strong className="mono">
            {dayStats.doneCount + dayStats.lowCount}/{dayStats.scheduledCount}
          </strong>{' '}
          checked
        </span>
        <span className="mono">
          {dayStats.lowCount > 0 ? `${dayStats.lowCount} low · ` : ''}
          <strong>
            {dayStats.score % 1 === 0
              ? dayStats.score
              : dayStats.score.toFixed(1)}
          </strong>{' '}
          score
        </span>
      </div>

      {orderedWindows.map((win) => {
        const allInWindow = scheduled.filter((h) => h.window === win.id);
        if (allInWindow.length === 0) return null;

        const pendingInWindow = allInWindow.filter(
          (h) => getEntry(logs, activeDateKey, h.id).status === 'none',
        );
        const doneInWindowCount = allInWindow.length - pendingInWindow.length;
        const isActive = win.id === activeWindow;
        const isOpen = openWindows[win.id];
        const slot = slotMap[win.id];

        return (
          <section
            key={win.id}
            className={`window-section${isActive ? ' is-active' : ''}`}
          >
            <button
              type="button"
              className="window-header"
              onClick={() => toggleWindow(win.id)}
              aria-expanded={isOpen}
            >
              <div className="window-title-stack">
                <div className="window-title-group">
                  <span className="window-title">{win.label}</span>
                  {isActive && <span className="now-chip">NOW</span>}
                </div>
                <span className="window-time-range">{slot.rangeLabel}</span>
              </div>
              <div className="window-right">
                <span className="window-meta">
                  {doneInWindowCount}/{allInWindow.length}
                </span>
                <ChevronDownIcon
                  size={17}
                  className={`chevron-icon${isOpen ? ' is-open' : ''}`}
                />
              </div>
            </button>

            {isOpen && (
              <div className="window-list">
                {pendingInWindow.length > 0 ? (
                  pendingInWindow.map((habit) => renderHabitRow(habit))
                ) : (
                  <div className="window-empty">
                    All {win.label.toLowerCase()} habits logged. Moved to Completed below.
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}

      <section className="completed-drawer">
        <button
          type="button"
          className="window-header"
          onClick={() => {
            triggerHaptic('light');
            setCompletedOpen((prev) => !prev);
          }}
          aria-expanded={completedOpen}
        >
          <div className="window-title-group">
            <span className="window-title">
              Completed ({completedHabits.length})
            </span>
          </div>
          <div className="window-right">
            <span className="window-meta">{dayStats.percent}%</span>
            <ChevronDownIcon
              size={17}
              className={`chevron-icon${completedOpen ? ' is-open' : ''}`}
            />
          </div>
        </button>

        {completedOpen && (
          <div className="window-list">
            {completedHabits.length > 0 ? (
              completedHabits.map((habit) => renderHabitRow(habit, true))
            ) : (
              <div className="window-empty">
                Nothing checked yet for this day. Tap a circle or Low pill to log.
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
