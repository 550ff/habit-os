import React, { useEffect, useMemo, useState } from 'react';
import {
  getContextualBadges,
  getDayCompletionStats,
  getEntry,
  getHabitsForDate,
  getHabitStreak,
  getOrderedWindows,
  getWeekStripDays,
  resolveHabitIcon,
  shiftDateKey,
} from '../logic/habits';
import { computeWindowSlots, getWindowSlotMap } from '../logic/schedule';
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
  ChevronRightIcon,
  CloseIcon,
  HabitGlyph,
  LowBoltIcon,
} from './icons';
import { SegmentedControl, WeekStrip } from './IosControls';
import { SwipeHabitRow } from './SwipeHabitRow';

interface TodayTabProps {
  habits: Habit[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  blockStatus: ActiveBlockStatus;
  selectedDateKey: string;
  todayKey: string;
  activeFocusHabitId: string | null;
  onSelectDate: (dateKey: string) => void;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onBatchLow: (habitIds: string[]) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
  onEditHabit: (habit: Habit) => void;
  onOpenSchedule: () => void;
}

type TodayViewMode = 'timeline' | 'focus';

const SEGMENT_COLORS: Record<WindowId, string> = {
  morning: 'rgba(255,255,255,0.22)',
  midday: 'rgba(255,255,255,0.14)',
  afternoon: 'rgba(255,255,255,0.26)',
  evening: 'rgba(255,255,255,0.34)',
  night: 'rgba(255,255,255,0.18)',
};

export const TodayTab: React.FC<TodayTabProps> = ({
  habits,
  logs,
  schedule,
  blockStatus,
  selectedDateKey,
  todayKey,
  activeFocusHabitId,
  onSelectDate,
  onSetStatus,
  onBatchLow,
  onCycleCount,
  onOpenTimer,
  onEditHabit,
  onOpenSchedule,
}) => {
  const isToday = selectedDateKey === todayKey;
  const activeWindow = blockStatus.activeWindow;

  const [viewMode, setViewMode] = useState<TodayViewMode>('timeline');
  const [openWindows, setOpenWindows] = useState<Record<WindowId, boolean>>(() => ({
    morning: activeWindow === 'morning',
    midday: activeWindow === 'midday',
    afternoon: activeWindow === 'afternoon',
    evening: activeWindow === 'evening',
    night: activeWindow === 'night',
  }));
  const [completedOpen, setCompletedOpen] = useState(false);
  const [catchUpOpen, setCatchUpOpen] = useState(false);

  useEffect(() => {
    setOpenWindows((prev) => ({ ...prev, [activeWindow]: true }));
  }, [activeWindow]);

  const weekDays = useMemo(
    () =>
      getWeekStripDays(habits, logs, selectedDateKey, selectedDateKey, todayKey),
    [habits, logs, selectedDateKey, todayKey],
  );

  const slots = useMemo(() => computeWindowSlots(schedule), [schedule]);
  const slotMap = useMemo(() => getWindowSlotMap(schedule), [schedule]);
  const scheduled = useMemo(
    () => getHabitsForDate(habits, selectedDateKey),
    [habits, selectedDateKey],
  );
  const orderedWindows = useMemo(
    () => getOrderedWindows(activeWindow),
    [activeWindow],
  );
  const dayStats = useMemo(
    () => getDayCompletionStats(habits, logs, selectedDateKey),
    [habits, logs, selectedDateKey],
  );

  const completedHabits = scheduled.filter(
    (h) => getEntry(logs, selectedDateKey, h.id).status !== 'none',
  );
  const pendingOrderedHabits = orderedWindows.flatMap((w) =>
    scheduled.filter(
      (h) =>
        h.window === w.id &&
        getEntry(logs, selectedDateKey, h.id).status === 'none',
    ),
  );

  const missedIds = blockStatus.missedWindows.flatMap((w) => w.pendingHabitIds);
  const missedHabits = scheduled.filter((h) => missedIds.includes(h.id));

  const awakeStart = slots[0].startMinutes;
  const awakeSpan = Math.max(1, slots[slots.length - 1].endMinutes - awakeStart);

  const toggleWindow = (id: WindowId) => {
    triggerHaptic('light');
    setOpenWindows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCatchUpAllLow = () => {
    if (missedIds.length === 0) return;
    triggerHaptic('success');
    onBatchLow(missedIds);
    setCatchUpOpen(false);
  };

  return (
    <div className="tab-panel">
      {/* 7-Day Interactive Week Strip with completion rings */}
      <WeekStrip
        days={weekDays}
        onSelectDay={onSelectDate}
        onShiftWeek={(delta) => onSelectDate(shiftDateKey(selectedDateKey, delta))}
      />

      {/* Segmented View Switcher */}
      <SegmentedControl<TodayViewMode>
        ariaLabel="Today layout"
        value={viewMode}
        onChange={setViewMode}
        options={[
          { value: 'timeline', label: 'Timeline' },
          { value: 'focus', label: `Up Next (${pendingOrderedHabits.length})` },
        ]}
      />

      {/* Live Day Proportional Timeline Ribbon (Today) */}
      {isToday ? (
        <button
          type="button"
          className="day-ribbon-card"
          onClick={() => {
            triggerHaptic('light');
            onOpenSchedule();
          }}
          aria-label="Open Auto Schedule settings"
        >
          <div className="day-ribbon-head">
            <div className="day-ribbon-title-wrap">
              <span className="live-pulse-dot" aria-hidden="true" />
              <span className="day-ribbon-title">{blockStatus.activeSlot.label}</span>
            </div>
            <div className="day-ribbon-right">
              <span className="day-ribbon-countdown mono">
                {blockStatus.remainingLabel}
              </span>
              <ChevronRightIcon size={14} className="muted-icon" />
            </div>
          </div>

          <div className="day-ribbon-bar" aria-hidden="true">
            {slots.map((slot) => {
              const widthPct = ((slot.endMinutes - slot.startMinutes) / awakeSpan) * 100;
              const isCurrent = slot.id === activeWindow && !blockStatus.isPastSleep;
              return (
                <div
                  key={slot.id}
                  className={`day-ribbon-seg${isCurrent ? ' is-current' : ''}`}
                  style={{
                    width: `${widthPct}%`,
                    background: isCurrent ? '#ffffff' : SEGMENT_COLORS[slot.id],
                  }}
                />
              );
            })}
            <span
              className="day-ribbon-needle"
              style={{ left: `${Math.max(1, Math.min(99, blockStatus.dayProgress * 100))}%` }}
            />
          </div>

          <div className="day-ribbon-foot mono">
            <span>{blockStatus.nextLabel}</span>
            <span>
              {dayStats.doneCount + dayStats.lowCount}/{dayStats.scheduledCount} done
            </span>
          </div>
        </button>
      ) : (
        <div className="past-day-banner">
          <div className="past-day-copy">
            <strong>
              {selectedDateKey < todayKey ? 'Viewing Past Day' : 'Upcoming Preview'}
            </strong>
            <span className="mono">
              {dayStats.doneCount + dayStats.lowCount}/{dayStats.scheduledCount} logged ·{' '}
              {dayStats.percent}%
            </span>
          </div>
          <button
            type="button"
            className="choice-pill is-selected"
            onClick={() => {
              triggerHaptic('light');
              onSelectDate(todayKey);
            }}
          >
            Today
          </button>
        </div>
      )}

      {/* Calm Catch-Up Capsule */}
      {isToday && blockStatus.hasCatchUp && (
        <button
          type="button"
          className="catchup-capsule"
          onClick={() => {
            triggerHaptic('light');
            setCatchUpOpen(true);
          }}
        >
          <span className="catchup-capsule-left">
            <LowBoltIcon size={13} />
            <span>
              {blockStatus.totalMissedPendingCount} unlogged earlier
            </span>
          </span>
          <span className="catchup-capsule-cta">Review</span>
        </button>
      )}

      {/* Mode 1: Vertical iOS Timeline */}
      {viewMode === 'timeline' && (
        <div className="ios-timeline">
          {slots.map((slot, index) => {
            const allInWindow = scheduled.filter((h) => h.window === slot.id);
            if (allInWindow.length === 0) return null;

            const pending = allInWindow.filter(
              (h) => getEntry(logs, selectedDateKey, h.id).status === 'none',
            );
            const doneCount = allInWindow.length - pending.length;
            const isCurrent = isToday && slot.id === activeWindow;
            const isOpen = openWindows[slot.id];
            const isLast = index === slots.length - 1;
            const pct = allInWindow.length > 0 ? Math.round((doneCount / allInWindow.length) * 100) : 0;

            return (
              <section
                key={slot.id}
                className={`timeline-node${isCurrent ? ' is-current' : ''}`}
              >
                <div className="timeline-rail-col" aria-hidden="true">
                  <span className={`timeline-dot${isCurrent ? ' is-live' : ''}${pct === 100 ? ' is-done' : ''}`} />
                  {!isLast && <span className="timeline-line" />}
                </div>

                <div className="timeline-content">
                  <button
                    type="button"
                    className="timeline-head"
                    onClick={() => toggleWindow(slot.id)}
                    aria-expanded={isOpen}
                  >
                    <div className="timeline-head-left">
                      <span className="timeline-clock mono">{slot.startLabel}</span>
                      <span className="timeline-block-name">{slot.label}</span>
                      {isCurrent && <span className="micro-badge is-solid">NOW</span>}
                    </div>
                    <div className="timeline-head-right">
                      <span className="timeline-count mono">
                        {doneCount}/{allInWindow.length}
                      </span>
                      <ChevronDownIcon
                        size={16}
                        className={`chevron-icon${isOpen ? ' is-open' : ''}`}
                      />
                    </div>
                  </button>

                  {isOpen && (
                    <div className="inset-group">
                      {pending.length > 0 ? (
                        pending.map((habit) => (
                          <SwipeHabitRow
                            key={habit.id}
                            habit={habit}
                            entry={getEntry(logs, selectedDateKey, habit.id)}
                            streak={getHabitStreak(habit, logs, selectedDateKey)}
                            badges={getContextualBadges(habit, selectedDateKey)}
                            isFocusActive={activeFocusHabitId === habit.id}
                            onSetStatus={onSetStatus}
                            onCycleCount={onCycleCount}
                            onOpenTimer={onOpenTimer}
                            onEditHabit={onEditHabit}
                          />
                        ))
                      ) : (
                        <div className="inset-empty-row">
                          <CheckIcon size={14} />
                          <span>All {slot.label.toLowerCase()} habits completed</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Mode 2: Distraction-Free Focus List */}
      {viewMode === 'focus' && (
        <div className="inset-group">
          {pendingOrderedHabits.length > 0 ? (
            pendingOrderedHabits.map((habit) => (
              <SwipeHabitRow
                key={habit.id}
                habit={habit}
                entry={getEntry(logs, selectedDateKey, habit.id)}
                streak={getHabitStreak(habit, logs, selectedDateKey)}
                badges={[
                  ...getContextualBadges(habit, selectedDateKey),
                  ...(isToday && habit.window === activeWindow ? ['NOW'] : []),
                ]}
                isFocusActive={activeFocusHabitId === habit.id}
                onSetStatus={onSetStatus}
                onCycleCount={onCycleCount}
                onOpenTimer={onOpenTimer}
                onEditHabit={onEditHabit}
              />
            ))
          ) : (
            <div className="inset-empty-row is-centered">
              <CheckIcon size={16} />
              <span>Day cleared — 100% locked in.</span>
            </div>
          )}
        </div>
      )}

      {/* Subtle Gesture Hint */}
      {pendingOrderedHabits.length > 0 && (
        <div className="gesture-hint mono">
          Swipe right = Done · Swipe left = Low · Tap row = Details
        </div>
      )}

      {/* Completed Collapsible Group */}
      <section className="completed-group">
        <button
          type="button"
          className="completed-head"
          onClick={() => {
            triggerHaptic('light');
            setCompletedOpen((prev) => !prev);
          }}
          aria-expanded={completedOpen}
        >
          <span className="completed-title">
            Completed ({completedHabits.length})
          </span>
          <div className="timeline-head-right">
            <span className="timeline-count mono">{dayStats.percent}%</span>
            <ChevronDownIcon
              size={16}
              className={`chevron-icon${completedOpen ? ' is-open' : ''}`}
            />
          </div>
        </button>

        {completedOpen && (
          <div className="inset-group">
            {completedHabits.length > 0 ? (
              completedHabits.map((habit) => (
                <SwipeHabitRow
                  key={`done-${habit.id}`}
                  habit={habit}
                  entry={getEntry(logs, selectedDateKey, habit.id)}
                  streak={getHabitStreak(habit, logs, selectedDateKey)}
                  badges={getContextualBadges(habit, selectedDateKey)}
                  isFocusActive={activeFocusHabitId === habit.id}
                  onSetStatus={onSetStatus}
                  onCycleCount={onCycleCount}
                  onOpenTimer={onOpenTimer}
                  onEditHabit={onEditHabit}
                />
              ))
            ) : (
              <div className="inset-empty-row">
                <span>Nothing logged yet for this day.</span>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Interactive Catch-Up Bottom Sheet */}
      {catchUpOpen && (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Catch up earlier habits"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCatchUpOpen(false);
          }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="panel-head">
              <span className="sheet-title">Catch Up</span>
              <button
                type="button"
                className="round-chrome-btn"
                onClick={() => setCatchUpOpen(false)}
                aria-label="Close catch up"
              >
                <CloseIcon size={18} />
              </button>
            </div>

            <div className="catchup-sheet-sub">
              Log missed blocks now — Low-Energy (0.5) protects your streak without guilt.
            </div>

            {missedHabits.length > 0 ? (
              <>
                <div className="inset-group">
                  {missedHabits.map((habit) => (
                    <div className="catchup-item" key={habit.id}>
                      <div className="catchup-item-left">
                        <span className="habit-icon-badge is-sm">
                          <HabitGlyph icon={resolveHabitIcon(habit)} size={14} />
                        </span>
                        <div className="catchup-item-copy">
                          <strong>{habit.title}</strong>
                          <span className="mono">{slotMap[habit.window].startLabel}</span>
                        </div>
                      </div>
                      <div className="catchup-item-btns">
                        <button
                          type="button"
                          className="mini-action-btn"
                          onClick={() => {
                            triggerHaptic('medium');
                            onSetStatus(habit, 'low');
                          }}
                        >
                          Low
                        </button>
                        <button
                          type="button"
                          className="mini-action-btn is-solid"
                          onClick={() => {
                            triggerHaptic('success');
                            onSetStatus(habit, 'done');
                          }}
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={handleCatchUpAllLow}
                >
                  <LowBoltIcon size={15} />
                  Protect All (Mark Low)
                </button>
              </>
            ) : (
              <div className="inset-empty-row is-centered">
                <CheckIcon size={15} />
                <span>All earlier blocks caught up.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
