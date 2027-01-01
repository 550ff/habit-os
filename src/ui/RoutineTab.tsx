import React, { useMemo, useState } from 'react';
import {
  formatCadenceLabel,
  getStepsForDate,
  resolveHabitIcon,
  toLocalDateKey,
  WINDOWS,
} from '../logic/habits';
import { computeScheduledTimeline, computeWindowSlots } from '../logic/schedule';
import { sendTestNotification, triggerHaptic } from '../native/bridge';
import type { Habit, HabitStoreState, ScheduleSettings, WindowId } from '../types';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BellIcon,
  CopyIcon,
  EditIcon,
  HabitGlyph,
  PlusIcon,
  TrashIcon,
} from './icons';
import { IosSwitch } from './IosControls';

interface RoutineTabProps {
  state: HabitStoreState;
  onCreateHabit: (defaultWindow?: WindowId) => void;
  onEditHabit: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onMoveHabit: (habitId: string, direction: -1 | 1) => void;
  onDuplicateHabit: (habit: Habit) => void;
  onToggleHabitEnabled: (habitId: string) => void;
  onUpdateSchedule: (next: ScheduleSettings) => void;
  onToast: (message: string) => void;
}

const RIBBON_SHADES: Record<WindowId, string> = {
  morning: 'rgba(255,255,255,0.48)',
  midday: 'rgba(255,255,255,0.24)',
  afternoon: 'rgba(255,255,255,0.6)',
  evening: 'rgba(255,255,255,0.88)',
  night: 'rgba(255,255,255,0.34)',
};

function getRotationTags(habit: Habit): string[] {
  const tags: string[] = [];
  if (habit.badges) {
    for (const rule of habit.badges) tags.push(rule.label);
  }
  return tags;
}

export const RoutineTab: React.FC<RoutineTabProps> = ({
  state,
  onCreateHabit,
  onEditHabit,
  onDeleteHabit,
  onMoveHabit,
  onDuplicateHabit,
  onToggleHabitEnabled,
  onUpdateSchedule,
  onToast,
}) => {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const todayKey = toLocalDateKey(new Date());

  const slots = useMemo(
    () => computeWindowSlots(state.schedule),
    [state.schedule],
  );
  const planned = useMemo(
    () =>
      computeScheduledTimeline(
        state.habits,
        [],
        state.schedule,
        todayKey,
        new Date(),
        0,
      ),
    [state.habits, state.schedule, todayKey],
  );
  const plannedByHabitId = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of planned.items) {
      if (item.kind === 'habit' && item.habit) {
        map.set(item.habit.id, item.rangeLabel);
      }
    }
    return map;
  }, [planned.items]);

  const awakeSpan = Math.max(
    1,
    slots[slots.length - 1].endMinutes - slots[0].startMinutes,
  );

  const handleScheduleChange = (
    key: keyof ScheduleSettings,
    value: string | boolean,
  ) => {
    triggerHaptic('light');
    onUpdateSchedule({ ...state.schedule, [key]: value });
  };

  const handleTestNotification = async () => {
    triggerHaptic('light');
    const res = await sendTestNotification();
    if (res.ok) onToast('Test notification sent');
    else if (res.mode === 'denied') onToast('Allow notifications in Settings');
    else onToast('Alerts unavailable in browser preview');
  };

  const coveredBlocks = WINDOWS.filter((w) =>
    state.habits.some((h) => h.enabled !== false && h.window === w.id),
  ).length;

  return (
    <div className="tab-panel">
      {/* Auto Schedule Anchor & Distribution Card */}
      <section className="card-panel" id="auto-schedule-card">
        <div className="panel-head">
          <span className="panel-title">Auto Schedule</span>
          <button
            type="button"
            className="jump-day-btn"
            onClick={() => void handleTestNotification()}
          >
            <BellIcon size={14} />
            Test Alert
          </button>
        </div>

        <div className="distribution-summary mono">
          {coveredBlocks}/5 blocks balanced · {planned.items.length} habits scheduled today
        </div>

        <div className="day-ribbon-bar is-tall" aria-hidden="true">
          {slots.map((slot) => (
            <div
              key={slot.id}
              className="day-ribbon-seg"
              style={{
                width: `${((slot.endMinutes - slot.startMinutes) / awakeSpan) * 100}%`,
                background: RIBBON_SHADES[slot.id],
              }}
            />
          ))}
        </div>

        <div className="schedule-inputs-grid">
          <label className="time-field">
            <span className="field-label">Wake Time</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.wakeTime}
              onChange={(e) => handleScheduleChange('wakeTime', e.target.value)}
            />
          </label>
          <label className="time-field">
            <span className="field-label">Sleep Time</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.sleepTime}
              onChange={(e) => handleScheduleChange('sleepTime', e.target.value)}
            />
          </label>
          <label className="time-field">
            <span className="field-label">College Start</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.collegeStart}
              onChange={(e) => handleScheduleChange('collegeStart', e.target.value)}
            />
          </label>
          <label className="time-field">
            <span className="field-label">College End</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.collegeEnd}
              onChange={(e) => handleScheduleChange('collegeEnd', e.target.value)}
            />
          </label>
        </div>

        <div className="slot-preview-list">
          {slots.map((slot) => {
            const count = state.habits.filter(
              (h) => h.enabled !== false && h.window === slot.id,
            ).length;
            return (
              <div className="slot-preview-row" key={slot.id}>
                <span className="slot-preview-name">
                  {slot.label} ({count})
                </span>
                <span className="slot-preview-time mono">{slot.rangeLabel}</span>
              </div>
            );
          })}
        </div>

        <div className="switch-row is-compact">
          <div>
            <div className="switch-row-title">Smart Alerts</div>
            <div className="switch-row-sub">
              Block starts, habit alerts &amp; timed tasks
            </div>
          </div>
          <IosSwitch
            checked={state.schedule.notificationsEnabled}
            onChange={(next) => handleScheduleChange('notificationsEnabled', next)}
            ariaLabel="Smart alerts"
          />
        </div>
      </section>

      {/* Window Habit Lists with exact computed time & step count */}
      {WINDOWS.map((win) => {
        const items = state.habits.filter((h) => h.window === win.id);
        const slot = slots.find((s) => s.id === win.id);

        return (
          <section key={win.id} className="routine-window-block">
            <div className="routine-section-bar">
              <div className="routine-section-left">
                <span className="routine-section-title">{win.label}</span>
                {slot && (
                  <span className="routine-section-range mono">{slot.rangeLabel}</span>
                )}
              </div>
              <button
                type="button"
                className="section-add-btn"
                onClick={() => {
                  triggerHaptic('light');
                  onCreateHabit(win.id);
                }}
                aria-label={`Add habit to ${win.label}`}
              >
                <PlusIcon size={17} />
              </button>
            </div>

            {items.length > 0 ? (
              <div className="inset-group">
                {items.map((habit, idx) => {
                  const isEnabled = habit.enabled !== false;
                  const tags = getRotationTags(habit);
                  const stepCount = getStepsForDate(habit, todayKey).length;
                  const slotTime = plannedByHabitId.get(habit.id);

                  return (
                    <div
                      key={habit.id}
                      className={`ios-routine-row${isEnabled ? '' : ' is-disabled'}`}
                    >
                      <div className="ios-routine-top">
                        <span className="habit-icon-badge is-sm">
                          <HabitGlyph icon={resolveHabitIcon(habit)} size={16} />
                        </span>
                        <div className="routine-info">
                          <div className="routine-title">{habit.title}</div>
                          <div className="routine-sub mono">
                            {formatCadenceLabel(habit.cadence)}
                            {slotTime ? ` · ${slotTime}` : ''}
                            {stepCount > 0 ? ` · ${stepCount} steps` : ''}
                          </div>
                          {(tags.length > 0 || habit.optional) && (
                            <div className="routine-badges-row">
                              {tags.map((tag) => (
                                <span key={tag} className="micro-badge is-solid">
                                  {tag}
                                </span>
                              ))}
                              {habit.optional && (
                                <span className="micro-badge">OPT</span>
                              )}
                            </div>
                          )}
                        </div>
                        <IosSwitch
                          checked={isEnabled}
                          onChange={() => onToggleHabitEnabled(habit.id)}
                          ariaLabel={`Toggle ${habit.title}`}
                        />
                      </div>

                      <div className="ios-routine-actions">
                        <div className="routine-order-group">
                          <button
                            type="button"
                            className="tiny-icon-btn"
                            disabled={idx === 0}
                            onClick={() => {
                              triggerHaptic('light');
                              onMoveHabit(habit.id, -1);
                            }}
                            aria-label={`Move ${habit.title} up`}
                          >
                            <ArrowUpIcon size={16} />
                          </button>
                          <button
                            type="button"
                            className="tiny-icon-btn"
                            disabled={idx === items.length - 1}
                            onClick={() => {
                              triggerHaptic('light');
                              onMoveHabit(habit.id, 1);
                            }}
                            aria-label={`Move ${habit.title} down`}
                          >
                            <ArrowDownIcon size={16} />
                          </button>
                          <button
                            type="button"
                            className="tiny-icon-btn"
                            onClick={() => {
                              triggerHaptic('light');
                              onDuplicateHabit(habit);
                              onToast(`Duplicated "${habit.title}"`);
                            }}
                            aria-label={`Duplicate ${habit.title}`}
                          >
                            <CopyIcon size={15} />
                          </button>
                        </div>

                        <div className="routine-order-group">
                          <button
                            type="button"
                            className="tiny-icon-btn"
                            onClick={() => {
                              triggerHaptic('light');
                              onEditHabit(habit);
                            }}
                            aria-label={`Edit ${habit.title}`}
                          >
                            <EditIcon size={16} />
                          </button>
                          {pendingDeleteId === habit.id ? (
                            <button
                              type="button"
                              className="mini-action-btn is-solid"
                              onClick={() => {
                                triggerHaptic('medium');
                                onDeleteHabit(habit.id);
                                setPendingDeleteId(null);
                                onToast(`Removed "${habit.title}"`);
                              }}
                            >
                              Delete
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="tiny-icon-btn"
                              onClick={() => setPendingDeleteId(habit.id)}
                              aria-label={`Delete ${habit.title}`}
                            >
                              <TrashIcon size={16} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="inset-group">
                <div className="inset-empty-row">
                  <span>No habits in this block yet.</span>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
};
