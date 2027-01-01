import React, { useEffect, useMemo, useState } from 'react';
import {
  getContextualBadges,
  getDayCompletionStats,
  getEntry,
  getHabitStreak,
  getWeekStripDays,
  resolveHabitIcon,
  shiftDateKey,
} from '../logic/habits';
import { resolveScheduledTimeline } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type {
  ActiveBlockStatus,
  CompletionStatus,
  Habit,
  LogsByDate,
  ScheduleSettings,
  TaskItem,
  WindowId,
} from '../types';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  EditIcon,
  FastForwardIcon,
  HabitGlyph,
  LowBoltIcon,
  PlayIcon,
  TasksIcon,
} from './icons';
import { SegmentedControl, WeekStrip } from './IosControls';
import { RightNowCard } from './RightNowCard';
import { SwipeHabitRow } from './SwipeHabitRow';

interface TodayTabProps {
  habits: Habit[];
  tasks: TaskItem[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  blockStatus: ActiveBlockStatus;
  now: Date;
  selectedDateKey: string;
  todayKey: string;
  shiftMinutes: number;
  activeFocusHabitId: string | null;
  onSelectDate: (dateKey: string) => void;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onToggleStep: (habit: Habit, stepId: string) => void;
  onBatchLow: (habitIds: string[]) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
  onEditHabit: (habit: Habit) => void;
  onToggleTask: (task: TaskItem) => void;
  onToggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  onEditTask: (task: TaskItem) => void;
  onStartTaskTimer: (task: TaskItem) => void;
  onShiftDay: () => void;
  onResetShift: () => void;
  onOpenSchedule: () => void;
}

type TodayViewMode = 'timeline' | 'pending';

const RIBBON_SHADES: Record<WindowId, string> = {
  morning: 'rgba(255,255,255,0.28)',
  midday: 'rgba(255,255,255,0.16)',
  afternoon: 'rgba(255,255,255,0.34)',
  evening: 'rgba(255,255,255,0.44)',
  night: 'rgba(255,255,255,0.22)',
};

export const TodayTab: React.FC<TodayTabProps> = ({
  habits,
  tasks,
  logs,
  schedule,
  blockStatus,
  now,
  selectedDateKey,
  todayKey,
  shiftMinutes,
  activeFocusHabitId,
  onSelectDate,
  onSetStatus,
  onToggleStep,
  onBatchLow,
  onCycleCount,
  onOpenTimer,
  onEditHabit,
  onToggleTask,
  onToggleTaskSubtask,
  onEditTask,
  onStartTaskTimer,
  onShiftDay,
  onResetShift,
  onOpenSchedule,
}) => {
  const isToday = selectedDateKey === todayKey;
  const activeWindow = blockStatus.activeWindow;

  const [viewMode, setViewMode] = useState<TodayViewMode>('timeline');
  const [openWindows, setOpenWindows] = useState<Record<WindowId, boolean>>(() => ({
    morning: true,
    midday: true,
    afternoon: true,
    evening: true,
    night: true,
  }));
  const [completedOpen, setCompletedOpen] = useState(false);
  const [catchUpOpen, setCatchUpOpen] = useState(false);

  useEffect(() => {
    setOpenWindows((prev) => ({ ...prev, [activeWindow]: true }));
  }, [activeWindow]);

  const timeline = useMemo(
    () =>
      resolveScheduledTimeline(
        habits,
        tasks,
        logs,
        schedule,
        selectedDateKey,
        now,
        isToday ? shiftMinutes : 0,
      ),
    [habits, tasks, logs, schedule, selectedDateKey, now, isToday, shiftMinutes],
  );

  const weekDays = useMemo(
    () => getWeekStripDays(habits, logs, selectedDateKey, selectedDateKey, todayKey),
    [habits, logs, selectedDateKey, todayKey],
  );

  const dayStats = useMemo(
    () => getDayCompletionStats(habits, logs, selectedDateKey),
    [habits, logs, selectedDateKey],
  );

  const awakeStart = timeline.slots[0].startMinutes;
  const awakeSpan = Math.max(
    1,
    timeline.slots[timeline.slots.length - 1].endMinutes - awakeStart,
  );
  const rawMin = now.getHours() * 60 + now.getMinutes();
  const sleepEnd = timeline.slots[timeline.slots.length - 1].endMinutes;
  const nowMinutes = sleepEnd > 1440 && rawMin < awakeStart ? rawMin + 1440 : rawMin;

  const heroItem = timeline.nowItem ?? timeline.nextItem;
  const pendingItems = timeline.items.filter(
    (item) => item.state !== 'done' && item.state !== 'low',
  );
  const doneItems = timeline.items.filter(
    (item) => item.state === 'done' || item.state === 'low',
  );

  const missedHabitIds = blockStatus.missedWindows.flatMap((w) => w.pendingHabitIds);
  const missedHabits = habits.filter((h) => missedHabitIds.includes(h.id));

  const toggleWindow = (id: WindowId) => {
    triggerHaptic('light');
    setOpenWindows((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const renderScheduledRow = (item: (typeof timeline.items)[number]) => {
    if (item.kind === 'habit' && item.habit) {
      return (
        <SwipeHabitRow
          key={item.key}
          habit={item.habit}
          entry={getEntry(logs, selectedDateKey, item.habit.id)}
          dateKey={selectedDateKey}
          streak={getHabitStreak(item.habit, logs, selectedDateKey)}
          badges={getContextualBadges(item.habit, selectedDateKey)}
          timeLabel={item.startLabel}
          durationMinutes={item.durationMinutes}
          scheduleState={item.state}
          isFocusActive={activeFocusHabitId === item.habit.id}
          onSetStatus={onSetStatus}
          onToggleStep={onToggleStep}
          onCycleCount={onCycleCount}
          onOpenTimer={onOpenTimer}
          onEditHabit={onEditHabit}
        />
      );
    }

    if (item.kind === 'task' && item.task) {
      const task = item.task;
      const subDone = task.subtasks.filter((s) => s.done).length;
      return (
        <div
          key={item.key}
          className={`task-schedule-row${task.done ? ' is-done' : ''}${
            item.state === 'now' ? ' is-now-row' : ''
          }`}
          onClick={() => onEditTask(task)}
        >
          <button
            type="button"
            className="ios-check-hit"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic(task.done ? 'light' : 'success');
              onToggleTask(task);
            }}
            aria-label={task.done ? `Reopen ${task.title}` : `Complete ${task.title}`}
          >
            <span className={`ios-check-circle${task.done ? ' is-done' : ''}`}>
              {task.done && <CheckIcon size={16} />}
            </span>
          </button>

          <div className="habit-icon-badge is-task">
            <TasksIcon size={18} />
          </div>

          <div className="ios-habit-copy">
            <div className="ios-habit-title-row">
              <span className="ios-habit-title">{task.title}</span>
              <span className="micro-badge is-solid">TASK</span>
              {task.priority === 'high' && (
                <span className="micro-badge is-solid">HIGH</span>
              )}
              {item.state === 'now' && (
                <span className="micro-badge is-solid">NOW</span>
              )}
            </div>
            <div className="ios-habit-sub">
              <span className="mono time-strong">
                {item.startLabel} · {item.durationMinutes}m
              </span>
              {task.subtasks.length > 0 && (
                <span className="mono">{` · ${subDone}/${task.subtasks.length} steps`}</span>
              )}
              {task.notes && ` · ${task.notes}`}
            </div>
          </div>

          {!task.done && (
            <button
              type="button"
              className="ios-play-pill"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('medium');
                onStartTaskTimer(task);
              }}
              aria-label={`Start ${task.durationMinutes}m timer for ${task.title}`}
            >
              <PlayIcon size={11} />
              <span className="mono">{task.durationMinutes}m</span>
            </button>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="tab-panel">
      {/* 7-Day Interactive Week Strip */}
      <WeekStrip
        days={weekDays}
        onSelectDay={onSelectDate}
        onShiftWeek={(delta) => onSelectDate(shiftDateKey(selectedDateKey, delta))}
      />

      {/* Hero RIGHT NOW Action Card with live steps & big buttons */}
      {isToday && heroItem && (
        <RightNowCard
          item={heroItem}
          isLiveNow={heroItem.state === 'now'}
          nowMinutes={nowMinutes}
          dateKey={selectedDateKey}
          habitEntry={
            heroItem.kind === 'habit' && heroItem.habit
              ? getEntry(logs, selectedDateKey, heroItem.habit.id)
              : undefined
          }
          shiftMinutes={shiftMinutes}
          onCompleteHabit={onSetStatus}
          onToggleHabitStep={onToggleStep}
          onStartHabitTimer={onOpenTimer}
          onToggleTask={onToggleTask}
          onToggleTaskSubtask={onToggleTaskSubtask}
          onStartTaskTimer={onStartTaskTimer}
          onShiftDay={onShiftDay}
          onResetShift={onResetShift}
        />
      )}

      {/* Day Ribbon Overview */}
      {isToday ? (
        <button
          type="button"
          className="day-ribbon-card"
          onClick={() => {
            triggerHaptic('light');
            onOpenSchedule();
          }}
        >
          <div className="day-ribbon-head">
            <span className="day-ribbon-title">{blockStatus.activeSlot.label}</span>
            <div className="day-ribbon-right">
              <span className="day-ribbon-countdown mono">
                {blockStatus.remainingLabel}
              </span>
              <ChevronRightIcon size={16} className="muted-icon" />
            </div>
          </div>

          <div className="day-ribbon-bar" aria-hidden="true">
            {timeline.slots.map((slot) => {
              const widthPct = ((slot.endMinutes - slot.startMinutes) / awakeSpan) * 100;
              const isCurrent = slot.id === activeWindow && !blockStatus.isPastSleep;
              return (
                <div
                  key={slot.id}
                  className={`day-ribbon-seg${isCurrent ? ' is-current' : ''}`}
                  style={{
                    width: `${widthPct}%`,
                    background: isCurrent ? '#ffffff' : RIBBON_SHADES[slot.id],
                  }}
                />
              );
            })}
            <span
              className="day-ribbon-needle"
              style={{
                left: `${Math.max(1, Math.min(99, blockStatus.dayProgress * 100))}%`,
              }}
            />
          </div>

          <div className="day-ribbon-foot mono">
            <span>{blockStatus.nextLabel}</span>
            <span>
              {doneItems.length}/{timeline.items.length} done
            </span>
          </div>
        </button>
      ) : (
        <div className="past-day-banner">
          <div className="past-day-copy">
            <strong>
              {selectedDateKey < todayKey ? 'Viewing Past Day' : 'Upcoming Day'}
            </strong>
            <span className="mono">
              {dayStats.doneCount + dayStats.lowCount}/{dayStats.scheduledCount} habits ·{' '}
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
            Back to Today
          </button>
        </div>
      )}

      {/* Shifted indicator / Late Catch-up Controls */}
      {isToday && (shiftMinutes > 0 || blockStatus.hasCatchUp) && (
        <div className="utility-strip">
          {shiftMinutes > 0 && (
            <button
              type="button"
              className="utility-pill"
              onClick={() => {
                triggerHaptic('light');
                onResetShift();
              }}
            >
              <FastForwardIcon size={14} />
              <span className="mono">Shifted +{shiftMinutes}m · Reset</span>
            </button>
          )}
          {blockStatus.hasCatchUp && (
            <button
              type="button"
              className="utility-pill is-solid"
              onClick={() => {
                triggerHaptic('light');
                setCatchUpOpen(true);
              }}
            >
              <LowBoltIcon size={14} />
              <span>
                {blockStatus.totalMissedPendingCount} unlogged earlier · Catch up
              </span>
            </button>
          )}
        </div>
      )}

      {/* Segmented Switcher */}
      <SegmentedControl<TodayViewMode>
        ariaLabel="Schedule view"
        value={viewMode}
        onChange={setViewMode}
        options={[
          { value: 'timeline', label: 'Full Schedule' },
          { value: 'pending', label: `Pending (${pendingItems.length})` },
        ]}
      />

      {/* Full Distributed Timeline View */}
      {viewMode === 'timeline' && (
        <div className="ios-timeline">
          {timeline.slots.map((slot, index) => {
            const slotItems = timeline.items.filter((i) => i.windowId === slot.id);
            if (slotItems.length === 0) return null;

            const slotPending = slotItems.filter(
              (i) => i.state !== 'done' && i.state !== 'low',
            );
            const doneCount = slotItems.length - slotPending.length;
            const isCurrent = isToday && slot.id === activeWindow;
            const isOpen = openWindows[slot.id];
            const isLast = index === timeline.slots.length - 1;
            const allDone = doneCount === slotItems.length;

            return (
              <section
                key={slot.id}
                className={`timeline-node${isCurrent ? ' is-current' : ''}`}
              >
                <div className="timeline-rail-col" aria-hidden="true">
                  <span
                    className={`timeline-dot${isCurrent ? ' is-live' : ''}${
                      allDone ? ' is-done' : ''
                    }`}
                  />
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
                      <span className="timeline-block-name">{slot.label}</span>
                      {isCurrent && <span className="micro-badge is-solid">NOW</span>}
                      <span className="timeline-clock mono">{slot.rangeLabel}</span>
                    </div>
                    <div className="timeline-head-right">
                      <span className="timeline-count mono">
                        {doneCount}/{slotItems.length}
                      </span>
                      <ChevronDownIcon
                        size={18}
                        className={`chevron-icon${isOpen ? ' is-open' : ''}`}
                      />
                    </div>
                  </button>

                  <div className={`accordion-wrap${isOpen ? ' is-open' : ''}`}>
                    <div className="accordion-inner">
                      <div className="inset-group">
                        {slotPending.length > 0 ? (
                          slotPending.map((item) => renderScheduledRow(item))
                        ) : (
                          <div className="inset-empty-row">
                            <CheckIcon size={16} />
                            <span>All {slot.label.toLowerCase()} items finished.</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Flat Pending List ordered by exact clock time */}
      {viewMode === 'pending' && (
        <div className="inset-group">
          {pendingItems.length > 0 ? (
            pendingItems.map((item) => renderScheduledRow(item))
          ) : (
            <div className="inset-empty-row is-centered">
              <CheckIcon size={18} />
              <span>Everything scheduled for today is complete!</span>
            </div>
          )}
        </div>
      )}

      {pendingItems.length > 0 && (
        <div className="gesture-hint">
          Tap any row for step-by-step guide · Swipe right = Done · Left = Low
        </div>
      )}

      {/* Completed Drawer */}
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
            Completed ({doneItems.length})
          </span>
          <div className="timeline-head-right">
            <span className="timeline-count mono">{dayStats.percent}%</span>
            <ChevronDownIcon
              size={18}
              className={`chevron-icon${completedOpen ? ' is-open' : ''}`}
            />
          </div>
        </button>

        <div className={`accordion-wrap${completedOpen ? ' is-open' : ''}`}>
          <div className="accordion-inner">
            <div className="inset-group" style={{ marginTop: 8 }}>
              {doneItems.length > 0 ? (
                doneItems.map((item) => renderScheduledRow(item))
              ) : (
                <div className="inset-empty-row">
                  <span>No items completed yet today.</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Catch-Up Sheet */}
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
                <CloseIcon size={19} />
              </button>
            </div>

            <div className="catchup-sheet-sub">
              Log missed habits below — Low-Energy (0.5) protects your streak smoothly.
            </div>

            {missedHabits.length > 0 ? (
              <>
                <div className="inset-group">
                  {missedHabits.map((habit) => (
                    <div className="catchup-item" key={habit.id}>
                      <div className="catchup-item-left">
                        <span className="habit-icon-badge is-sm">
                          <HabitGlyph icon={resolveHabitIcon(habit)} size={16} />
                        </span>
                        <div className="catchup-item-copy">
                          <strong>{habit.title}</strong>
                          <span>{habit.lowEnergyTarget}</span>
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
                  onClick={() => {
                    triggerHaptic('success');
                    onBatchLow(missedHabitIds);
                    setCatchUpOpen(false);
                  }}
                >
                  <LowBoltIcon size={16} />
                  Protect All (Mark Low)
                </button>
              </>
            ) : (
              <div className="inset-empty-row is-centered">
                <CheckIcon size={17} />
                <span>All earlier blocks caught up.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
