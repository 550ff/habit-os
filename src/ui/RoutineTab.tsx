import React, { useMemo, useState } from 'react';
import {
  formatCadenceLabel,
  getStepsForDate,
  resolveHabitIcon,
  toLocalDateKey,
  WINDOWS,
} from '../logic/habits';
import {
  computeScheduledTimeline,
  computeWindowSlots,
  DEFAULT_HOLIDAY_END,
  DEFAULT_HOLIDAY_START,
  getHolidayCountdown,
  resolveScheduleMode,
} from '../logic/schedule';
import { sendTestNotification, triggerHaptic } from '../native/bridge';
import type {
  Habit,
  HabitStoreState,
  ScheduleModePref,
  ScheduleSettings,
  WindowId,
} from '../types';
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
import { IosSwitch, SegmentedControl } from './IosControls';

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
  const activeMode = resolveScheduleMode(state.schedule, todayKey);
  const holidayInfo = getHolidayCountdown(state.schedule, todayKey);

  const slots = useMemo(
    () => computeWindowSlots(state.schedule, activeMode),
    [state.schedule, activeMode],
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

  const handleScheduleChange = <K extends keyof ScheduleSettings>(
    key: K,
    value: ScheduleSettings[K],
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

  return (
    <div className="tab-panel">
      {/* Mode & Schedule Engine Card */}
      <section className="card-panel" id="auto-schedule-card">
        <div className="panel-head">
          <span className="panel-title">Schedule Mode</span>
          <button
            type="button"
            className="jump-day-btn"
            onClick={() => void handleTestNotification()}
          >
            <BellIcon size={14} />
            Test Alert
          </button>
        </div>

        <SegmentedControl<ScheduleModePref>
          ariaLabel="Schedule mode"
          value={state.schedule.modePref ?? 'auto'}
          onChange={(next) => {
            handleScheduleChange('modePref', next);
            onToast(
              next === 'auto'
                ? 'Auto mode (Holiday till Feb 4)'
                : next === 'holiday'
                  ? 'Holiday Mode active'
                  : 'College Mode active',
            );
          }}
          options={[
            { value: 'auto', label: 'Auto' },
            { value: 'holiday', label: 'Holiday' },
            { value: 'college', label: 'College' },
          ]}
        />

        <div className="distribution-summary mono">
          {holidayInfo.label} · {planned.items.length} anchors active today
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
          {activeMode === 'holiday' ? (
            <>
              <label className="time-field">
                <span className="field-label">Holiday Start</span>
                <input
                  type="date"
                  className="time-field-input"
                  value={state.schedule.holidayStart ?? DEFAULT_HOLIDAY_START}
                  onChange={(e) => handleScheduleChange('holidayStart', e.target.value)}
                />
              </label>
              <label className="time-field">
                <span className="field-label">Holiday End</span>
                <input
                  type="date"
                  className="time-field-input"
                  value={state.schedule.holidayEnd ?? DEFAULT_HOLIDAY_END}
                  onChange={(e) => handleScheduleChange('holidayEnd', e.target.value)}
                />
              </label>
            </>
          ) : (
            <>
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
            </>
          )}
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

      {/* Window Habit Lists */}
      {WINDOWS.map((win) => {
        const items = state.habits.filter((h) => h.window === win.id);
        const slot = slots.find((s) => s.id === win.id);

        return (
          <section key={win.id} className="routine-window-block">
            <div className="routine-section-bar">
              <div className="routine-section-left">
                <span className="routine-section-title">
                  {slot?.label ?? win.label}
                </span>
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
                aria-label={`Add habit to ${slot?.label ?? win.label}`}
              >
                <PlusIcon size={17} />
              </button>
            </div>

            {items.length > 0 ? (
              <div className="inset-group">
                {items.map((habit, idx) => {
                  const isEnabled = habit.enabled !== false;
                  const stepCount = getStepsForDate(habit, todayKey).length;
                  const slotTime = plannedByHabitId.get(habit.id);
                  const modeTag =
                    habit.modes && habit.modes.length === 1
                      ? habit.modes[0].toUpperCase()
                      : null;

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
                          {(modeTag || habit.optional || (habit.badges?.length ?? 0) > 0) && (
                            <div className="routine-badges-row">
                              {modeTag && (
                                <span className="micro-badge">{modeTag}</span>
                              )}
                              {habit.badges?.map((b) => (
                                <span key={b.label} className="micro-badge is-solid">
                                  {b.label}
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
