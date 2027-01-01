import React, { useMemo, useState } from 'react';
import {
  getContextualBadges,
  getDayCompletionStats,
  getEntry,
  getStepsForDate,
  resolveHabitIcon,
} from '../logic/habits';
import { computeLiveFocusState, getDailyGroundingLine } from '../logic/engine';
import { formatDurationShort } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type {
  CompletionStatus,
  Habit,
  LogsByDate,
  ScheduledItem,
  ScheduleSettings,
  TaskItem,
} from '../types';
import {
  CheckIcon,
  ChevronRightIcon,
  ClockIcon,
  CloseIcon,
  FastForwardIcon,
  HabitGlyph,
  LowBoltIcon,
  MoonIcon,
  PlayIcon,
  TasksIcon,
} from './icons';

interface TodayTabProps {
  habits: Habit[];
  tasks: TaskItem[];
  logs: LogsByDate;
  schedule: ScheduleSettings;
  now: Date;
  todayKey: string;
  shiftMinutes: number;
  onSetStatus: (habit: Habit, status: CompletionStatus) => void;
  onToggleStep: (habit: Habit, stepId: string) => void;
  onSnoozeHabit: (habit: Habit, minutesFromNow: number) => void;
  onSkipHabit: (habit: Habit) => void;
  onCycleCount: (habit: Habit) => void;
  onOpenTimer: (habit: Habit) => void;
  onToggleTask: (task: TaskItem) => void;
  onToggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  onStartTaskTimer: (task: TaskItem) => void;
  onOpenSchedule: () => void;
}

export const TodayTab: React.FC<TodayTabProps> = ({
  habits,
  tasks,
  logs,
  schedule,
  now,
  todayKey,
  shiftMinutes,
  onSetStatus,
  onToggleStep,
  onSnoozeHabit,
  onSkipHabit,
  onCycleCount,
  onOpenTimer,
  onToggleTask,
  onToggleTaskSubtask,
  onStartTaskTimer,
  onOpenSchedule,
}) => {
  const [logSheetOpen, setLogSheetOpen] = useState(false);

  const focus = useMemo(
    () => computeLiveFocusState(habits, tasks, logs, schedule, now, shiftMinutes),
    [habits, tasks, logs, schedule, now, shiftMinutes],
  );

  const dayStats = useMemo(
    () => getDayCompletionStats(habits, logs, todayKey, focus.mode),
    [habits, logs, todayKey, focus.mode],
  );

  const groundingLine = useMemo(() => getDailyGroundingLine(todayKey), [todayKey]);

  const primary = focus.primaryItem;
  const primaryHabit = primary?.kind === 'habit' ? primary.habit ?? null : null;
  const primaryTask = primary?.kind === 'task' ? primary.task ?? null : null;

  const primaryEntry = primaryHabit ? getEntry(logs, todayKey, primaryHabit.id) : null;
  const primaryBadges = primaryHabit ? getContextualBadges(primaryHabit, todayKey) : [];
  const primarySteps = primaryHabit ? getStepsForDate(primaryHabit, todayKey) : [];
  const doneStepSet = new Set(primaryEntry?.completedStepIds ?? []);
  const doneStepsCount = primarySteps.filter((s) => doneStepSet.has(s.id)).length;

  const hydrationCount =
    primaryHabit && primaryHabit.targetCount
      ? primaryEntry?.count ??
        (primaryEntry?.status === 'done' ? primaryHabit.targetCount : 0)
      : undefined;

  const renderNextCard = (item: ScheduledItem) => {
    const isHabit = item.kind === 'habit' && item.habit;
    const title = isHabit ? item.habit!.title : item.task!.title;
    return (
      <div className="up-next-card" aria-label="Up next">
        <span className="up-next-icon">
          {isHabit ? (
            <HabitGlyph icon={resolveHabitIcon(item.habit!)} size={17} />
          ) : (
            <TasksIcon size={16} />
          )}
        </span>
        <div className="up-next-copy">
          <span className="up-next-kicker mono">UP NEXT · {item.startLabel}</span>
          <span className="up-next-title">{title}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="tab-panel now-stage">
      {/* Top Rhythm Row: Mode Pill + Visual Dot Flow (zero clutter) */}
      <div className="now-meta-row">
        <button
          type="button"
          className="mode-pill"
          onClick={() => {
            triggerHaptic('light');
            onOpenSchedule();
          }}
        >
          <span className="mode-dot" aria-hidden="true" />
          <span className="mono">{focus.holidayInfo.label}</span>
          <ChevronRightIcon size={14} className="muted-icon" />
        </button>

        <div
          className="flow-dots"
          aria-label={`${focus.completedItems.length} of ${focus.allTodayItems.length} completed`}
        >
          {focus.allTodayItems.slice(0, 14).map((item) => {
            const isDone = item.state === 'done' || item.state === 'low';
            const isCurrent = item.key === primary?.key;
            return (
              <span
                key={item.key}
                className={`flow-dot${isDone ? ' is-done' : ''}${
                  isCurrent ? ' is-current' : ''
                }`}
              />
            );
          })}
        </div>
      </div>

      {/* ===================== HERO SINGLE-FOCUS CARD ===================== */}
      {primary && (
        <section
          className={`focus-card${focus.stage === 'active' ? ' is-live' : ''}`}
          aria-label="Current single focus"
        >
          <div className="focus-card-glow" aria-hidden="true" />

          <div className="focus-card-top">
            <div className="focus-kicker-wrap">
              <span
                className={`live-pulse-dot${focus.stage === 'active' ? '' : ' is-dim'}`}
                aria-hidden="true"
              />
              <span className="focus-kicker mono">
                {focus.stage === 'active'
                  ? primary.rolledOver
                    ? 'FLEXIBLE · DO NOW'
                    : `NOW · ${formatDurationShort(focus.minutesRemaining)} LEFT`
                  : focus.minutesUntilNext <= 1
                    ? 'STARTING NOW'
                    : `STARTS IN ${formatDurationShort(focus.minutesUntilNext)}`}
              </span>
            </div>

            <span className="focus-clock-chip mono">{primary.startLabel}</span>
          </div>

          <div className="focus-card-head">
            <div className="focus-icon-box">
              {primaryHabit ? (
                <HabitGlyph icon={resolveHabitIcon(primaryHabit)} size={27} />
              ) : (
                <TasksIcon size={25} />
              )}
            </div>
            <div className="focus-head-copy">
              <h2 className="focus-title">
                {primaryHabit ? primaryHabit.title : primaryTask?.title}
              </h2>
              <div className="focus-subtitle">
                <ClockIcon size={14} />
                <span className="mono">
                  {primary.rangeLabel} · {primary.durationMinutes}m
                </span>
              </div>
            </div>
          </div>

          {(primaryBadges.length > 0 || (primaryHabit?.optional ?? false)) && (
            <div className="focus-badges">
              {primaryBadges.map((b) => (
                <span key={b} className="micro-badge is-accent">
                  {b}
                </span>
              ))}
              {primaryHabit?.optional && (
                <span className="micro-badge">OPTIONAL</span>
              )}
            </div>
          )}

          {/* Hydration Interactive Bar */}
          {primaryHabit?.targetCount && hydrationCount !== undefined && (
            <button
              type="button"
              className="focus-hydration-btn"
              onClick={() => {
                triggerHaptic(
                  hydrationCount + 1 >= primaryHabit.targetCount! ? 'success' : 'light',
                );
                onCycleCount(primaryHabit);
              }}
            >
              <div className="droplet-segments">
                {Array.from({ length: primaryHabit.targetCount }, (_, i) => (
                  <span
                    key={i}
                    className={`droplet-seg is-lg${i < hydrationCount ? ' is-filled' : ''}`}
                  />
                ))}
              </div>
              <span className="mono focus-hydration-label">
                Tap bottle · {hydrationCount}/{primaryHabit.targetCount}
              </span>
            </button>
          )}

          {/* Ordered Micro-Ritual Steps */}
          {primaryHabit && primarySteps.length > 0 && (
            <div className="focus-steps-wrap">
              <div className="focus-steps-header mono">
                <span>STEPS</span>
                <span>
                  {doneStepsCount}/{primarySteps.length}
                </span>
              </div>
              <div className="focus-steps">
                {primarySteps.map((step, idx) => {
                  const checked = doneStepSet.has(step.id);
                  const isNextStep =
                    !checked &&
                    primarySteps.findIndex((s) => !doneStepSet.has(s.id)) === idx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      className={`focus-step-item${checked ? ' is-checked' : ''}${
                        isNextStep ? ' is-current-step' : ''
                      }`}
                      onClick={() => {
                        triggerHaptic(checked ? 'light' : 'success');
                        onToggleStep(primaryHabit, step.id);
                      }}
                    >
                      <span
                        className={`step-box is-hero${checked ? ' is-checked' : ''}${
                          isNextStep ? ' is-next-box' : ''
                        }`}
                      >
                        {checked ? (
                          <CheckIcon size={14} />
                        ) : (
                          <span className="mono">{idx + 1}</span>
                        )}
                      </span>
                      <span className="focus-step-text">{step.label}</span>
                      {step.durationMin && (
                        <span className="focus-step-dur mono">{step.durationMin}m</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {primaryTask && primaryTask.subtasks.length > 0 && (
            <div className="focus-steps">
              {primaryTask.subtasks.map((st, idx) => (
                <button
                  key={st.id}
                  type="button"
                  className={`focus-step-item${st.done ? ' is-checked' : ''}`}
                  onClick={() => {
                    triggerHaptic(st.done ? 'light' : 'success');
                    onToggleTaskSubtask(primaryTask.id, st.id);
                  }}
                >
                  <span className={`step-box is-hero${st.done ? ' is-checked' : ''}`}>
                    {st.done ? <CheckIcon size={14} /> : <span className="mono">{idx + 1}</span>}
                  </span>
                  <span className="focus-step-text">{st.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Signature Primary Action Row */}
          <div className="focus-primary-actions">
            <button
              type="button"
              className="hero-btn-primary"
              onClick={() => {
                triggerHaptic('success');
                if (primaryHabit) onSetStatus(primaryHabit, 'done');
                else if (primaryTask) onToggleTask(primaryTask);
              }}
            >
              <CheckIcon size={19} />
              <span>Mark Done</span>
            </button>

            <button
              type="button"
              className="hero-btn-secondary"
              onClick={() => {
                triggerHaptic('medium');
                if (primaryHabit) onOpenTimer(primaryHabit);
                else if (primaryTask) onStartTaskTimer(primaryTask);
              }}
            >
              <PlayIcon size={14} />
              <span>Focus</span>
            </button>
          </div>

          {/* Gentle Human Escape Hatches */}
          {primaryHabit && (
            <div className="focus-secondary-actions">
              <button
                type="button"
                className="soft-pill-btn"
                onClick={() => {
                  triggerHaptic('medium');
                  onSetStatus(primaryHabit, 'low');
                }}
              >
                <LowBoltIcon size={14} />
                <span>Low (0.5)</span>
              </button>

              <button
                type="button"
                className="soft-pill-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onSnoozeHabit(primaryHabit, 30);
                }}
              >
                <FastForwardIcon size={13} />
                <span>+30m</span>
              </button>

              <button
                type="button"
                className="soft-pill-btn is-dim"
                onClick={() => {
                  triggerHaptic('light');
                  onSkipHabit(primaryHabit);
                }}
              >
                <span>Skip</span>
              </button>
            </div>
          )}
        </section>
      )}

      {/* Calm Day Complete Card */}
      {focus.stage === 'day_complete' && (
        <section className="day-done-card" aria-label="Day complete">
          <div className="day-done-icon">
            <MoonIcon size={28} />
          </div>
          <h2 className="day-done-title">You&apos;re done for today</h2>
          <p className="day-done-sub">
            {dayStats.percent}% complete · Put your phone away and get deep rest for tomorrow.
          </p>
        </section>
      )}

      {/* Single Quiet Next Preview */}
      {focus.nextItem && renderNextCard(focus.nextItem)}

      {/* ===================== TIME-GATED NIGHT SUMMARY & TOMORROW BRIEF ===================== */}
      {focus.showNightSummary && (
        <section className="night-brief-card" aria-label="Night summary and tomorrow preview">
          <div className="night-brief-head">
            <div className="night-brief-title-row">
              <MoonIcon size={18} />
              <span>Night Wrap &amp; Tomorrow</span>
            </div>
            <span className="night-score-pill mono">{dayStats.percent}% today</span>
          </div>

          <div className="night-tomorrow-box">
            <div className="night-tomorrow-top">
              <span className="night-tomorrow-label">TOMORROW</span>
              <span className="mono night-tomorrow-date">
                {focus.tomorrowBrief.friendlyDate}
              </span>
            </div>

            <div className="night-tomorrow-main">
              <strong>Wake at {focus.tomorrowBrief.wakeLabel}</strong>
              <span>
                {focus.tomorrowBrief.mode === 'holiday'
                  ? 'Holiday Lifestyle'
                  : 'College Rhythm'}
                {' · '}
                {focus.tomorrowBrief.scheduledHabitsCount} anchors
                {focus.tomorrowBrief.scheduledTasksCount > 0
                  ? ` · ${focus.tomorrowBrief.scheduledTasksCount} task${
                      focus.tomorrowBrief.scheduledTasksCount > 1 ? 's' : ''
                    }`
                  : ''}
              </span>
            </div>

            {focus.tomorrowBrief.specialTags.length > 0 && (
              <div className="focus-badges">
                {focus.tomorrowBrief.specialTags.map((tag) => (
                  <span key={tag} className="micro-badge is-accent">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Understated Daily Grounding Whisper */}
      <p className="grounding-whisper">{groundingLine}</p>

      {/* Quiet Optional Check-In Trigger */}
      <div className="quiet-footer-wrap">
        <button
          type="button"
          className="quiet-footer-btn"
          onClick={() => {
            triggerHaptic('light');
            setLogSheetOpen(true);
          }}
        >
          <span>
            Today&apos;s Check-In ({focus.completedItems.length}/{focus.allTodayItems.length})
          </span>
          <ChevronRightIcon size={15} />
        </button>
      </div>

      {/* Slide-Up Check-In Sheet (only opens on explicit tap) */}
      {logSheetOpen && (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Log today's items"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogSheetOpen(false);
          }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="panel-head">
              <span className="sheet-title">Today&apos;s Check-In</span>
              <button
                type="button"
                className="round-chrome-btn"
                onClick={() => setLogSheetOpen(false)}
                aria-label="Close today check-in"
              >
                <CloseIcon size={19} />
              </button>
            </div>

            <div className="catchup-sheet-sub">
              Tick anything you already finished earlier today. Low (0.5) protects your streak.
            </div>

            <div className="inset-group">
              {focus.allTodayItems.map((item) => {
                if (item.kind === 'habit' && item.habit) {
                  const habit = item.habit;
                  const entry = getEntry(logs, todayKey, habit.id);
                  const isDone = entry.status === 'done';
                  const isLow = entry.status === 'low';
                  return (
                    <div className="catchup-item" key={item.key}>
                      <div className="catchup-item-left">
                        <span className="habit-icon-badge is-sm">
                          <HabitGlyph icon={resolveHabitIcon(habit)} size={16} />
                        </span>
                        <div className="catchup-item-copy">
                          <strong>{habit.title}</strong>
                          <span className="mono">{item.startLabel}</span>
                        </div>
                      </div>
                      <div className="catchup-item-btns">
                        <button
                          type="button"
                          className={`mini-action-btn${isLow ? ' is-solid' : ''}`}
                          onClick={() => {
                            triggerHaptic('medium');
                            onSetStatus(habit, isLow ? 'none' : 'low');
                          }}
                        >
                          Low
                        </button>
                        <button
                          type="button"
                          className={`mini-action-btn${isDone ? ' is-solid' : ''}`}
                          onClick={() => {
                            triggerHaptic('success');
                            onSetStatus(habit, isDone ? 'none' : 'done');
                          }}
                        >
                          {isDone ? 'Done ✓' : 'Done'}
                        </button>
                      </div>
                    </div>
                  );
                }

                if (item.kind === 'task' && item.task) {
                  const task = item.task;
                  return (
                    <div className="catchup-item" key={item.key}>
                      <div className="catchup-item-left">
                        <span className="habit-icon-badge is-sm is-task">
                          <TasksIcon size={15} />
                        </span>
                        <div className="catchup-item-copy">
                          <strong>{task.title}</strong>
                          <span className="mono">Task · {item.startLabel}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`mini-action-btn${task.done ? ' is-solid' : ''}`}
                        onClick={() => {
                          triggerHaptic('success');
                          onToggleTask(task);
                        }}
                      >
                        {task.done ? 'Done ✓' : 'Done'}
                      </button>
                    </div>
                  );
                }

                return null;
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
