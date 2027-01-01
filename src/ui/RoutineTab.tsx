import React, { useMemo, useState } from 'react';
import {
  formatCadenceLabel,
  resolveHabitIcon,
  WINDOWS,
} from '../logic/habits';
import {
  computeWindowSlots,
  formatClock12,
  parseTimeToMinutes,
} from '../logic/schedule';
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
  morning: 'rgba(255,255,255,0.45)',
  midday: 'rgba(255,255,255,0.22)',
  afternoon: 'rgba(255,255,255,0.55)',
  evening: 'rgba(255,255,255,0.82)',
  night: 'rgba(255,255,255,0.32)',
};

function getRotationTags(habit: Habit): string[] {
  const tags: string[] = [];
  if (habit.badges) {
    for (const rule of habit.badges) tags.push(rule.label);
  }
  if (habit.id === 'home_workout' && !tags.includes('WORKOUT')) {
    tags.push('WORKOUT');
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

  const slots = useMemo(
    () => computeWindowSlots(state.schedule),
    [state.schedule],
  );
  const awakeSpan = Math.max(1, slots[slots.length - 1].endMinutes - slots[0].startMinutes);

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
    if (res.ok) onToast('Test alert sent');
    else if (res.mode === 'denied') onToast('Enable notifications in Settings');
    else onToast('Alerts unavailable in browser preview');
  };

  return (
    <div className="tab-panel">
      {/* Auto Schedule Card */}
      <section className="card-panel" id="auto-schedule-card">
        <div className="panel-head">
          <span className="panel-title">Auto Schedule</span>
          <button
            type="button"
            className="jump-day-btn"
            onClick={() => void handleTestNotification()}
          >
            <BellIcon size={12} />
            Test Alert
          </button>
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
            <span className="field-label">Wake</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.wakeTime}
              onChange={(e) => handleScheduleChange('wakeTime', e.target.value)}
            />
          </label>
          <label className="time-field">
            <span className="field-label">Sleep</span>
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
          {slots.map((slot) => (
            <div className="slot-preview-row" key={slot.id}>
              <span className="slot-preview-name">{slot.label}</span>
              <span className="slot-preview-time mono">{slot.rangeLabel}</span>
            </div>
          ))}
        </div>

        <div className="switch-row is-compact">
          <div>
            <div className="switch-row-title">Block Reminders</div>
            <div className="switch-row-sub">Notify at each block &amp; habit alert</div>
          </div>
          <IosSwitch
            checked={state.schedule.notificationsEnabled}
            onChange={(next) => handleScheduleChange('notificationsEnabled', next)}
            ariaLabel="Block reminders"
          />
        </div>
      </section>

      {/* Window Habit Lists */}
      {WINDOWS.map((win) => {
        const items = state.habits.filter((h) => h.window === win.id);
        const slot = slots.find((s) => s.id === win.id);

        return (
          <section key={win.id} className="routine-window-block">
            <div className="routine-section-bar">
              <div>
                <span className="panel-title">{win.label}</span>
                {slot && (
                  <span className="routine-section-range mono">
                    {' · '}
                    {slot.startLabel}
                  </span>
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
                <PlusIcon size={14} />
              </button>
            </div>

            {items.length > 0 ? (
              <div className="inset-group">
                {items.map((habit, idx) => {
                  const isEnabled = habit.enabled !== false;
                  const tags = getRotationTags(habit);

                  return (
                    <div
                      key={habit.id}
                      className={`ios-routine-row${isEnabled ? '' : ' is-disabled'}`}
                    >
                      <div className="ios-routine-top">
                        <span className="habit-icon-badge is-sm">
                          <HabitGlyph icon={resolveHabitIcon(habit)} size={14} />
                        </span>
                        <div className="routine-info">
                          <div className="routine-title">{habit.title}</div>
                          <div className="routine-sub mono">
                            {formatCadenceLabel(habit.cadence)}
                            {habit.timerMinutes ? ` · ${habit.timerMinutes}m` : ''}
                            {habit.targetCount ? ` · x${habit.targetCount}` : ''}
                            {habit.reminderTime
                              ? ` · ${formatClock12(parseTimeToMinutes(habit.reminderTime))}`
                              : ''}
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
                            <ArrowUpIcon size={14} />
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
                            <ArrowDownIcon size={14} />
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
                            <CopyIcon size={13} />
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
                            <EditIcon size={14} />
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
                              <TrashIcon size={14} />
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
