import React, { useMemo, useRef, useState } from 'react';
import {
  createHabitId,
  formatCadenceLabel,
  WINDOWS,
} from '../logic/habits';
import {
  computeWindowSlots,
  formatClock12,
  parseTimeToMinutes,
} from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import { exportStateToJson, importStateFromJson } from '../save/storage';
import type {
  Habit,
  HabitStoreState,
  ScheduleSettings,
  WindowId,
} from '../types';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BellIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  EditIcon,
  PlusIcon,
  ResetIcon,
  SettingsIcon,
  TrashIcon,
  UploadIcon,
} from './icons';

interface RoutineTabProps {
  state: HabitStoreState;
  onSaveHabit: (habit: Habit, isNew: boolean) => void;
  onDeleteHabit: (habitId: string) => void;
  onMoveHabit: (habitId: string, direction: -1 | 1) => void;
  onDuplicateHabit: (habit: Habit) => void;
  onToggleHabitEnabled: (habitId: string) => void;
  onUpdateSchedule: (next: ScheduleSettings) => void;
  onReplaceState: (next: HabitStoreState) => void;
  onResetDefaults: () => void;
}

const WEEKDAY_BTNS = [
  { day: 1, label: 'M' },
  { day: 2, label: 'T' },
  { day: 3, label: 'W' },
  { day: 4, label: 'T' },
  { day: 5, label: 'F' },
  { day: 6, label: 'S' },
  { day: 0, label: 'S' },
];

interface DraftHabit {
  id: string | null;
  title: string;
  window: WindowId;
  cadence: number[];
  normalTarget: string;
  lowEnergyTarget: string;
  timerMinutes: string;
  targetCount: string;
  reminderTime: string;
  optional: boolean;
  enabled: boolean;
}

function emptyDraft(): DraftHabit {
  return {
    id: null,
    title: '',
    window: 'morning',
    cadence: [0, 1, 2, 3, 4, 5, 6],
    normalTarget: '',
    lowEnergyTarget: '',
    timerMinutes: '',
    targetCount: '',
    reminderTime: '',
    optional: false,
    enabled: true,
  };
}

function draftFromHabit(habit: Habit): DraftHabit {
  return {
    id: habit.id,
    title: habit.title,
    window: habit.window,
    cadence: [...habit.cadence],
    normalTarget: habit.normalTarget,
    lowEnergyTarget: habit.lowEnergyTarget,
    timerMinutes: habit.timerMinutes ? String(habit.timerMinutes) : '',
    targetCount: habit.targetCount ? String(habit.targetCount) : '',
    reminderTime: habit.reminderTime ?? '',
    optional: Boolean(habit.optional),
    enabled: habit.enabled !== false,
  };
}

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
  onSaveHabit,
  onDeleteHabit,
  onMoveHabit,
  onDuplicateHabit,
  onToggleHabitEnabled,
  onUpdateSchedule,
  onReplaceState,
  onResetDefaults,
}) => {
  const [draft, setDraft] = useState<DraftHabit | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const slots = useMemo(
    () => computeWindowSlots(state.schedule),
    [state.schedule],
  );

  const showStatus = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 4500);
  };

  const handleScheduleChange = (
    key: keyof ScheduleSettings,
    value: string | boolean,
  ) => {
    triggerHaptic('light');
    onUpdateSchedule({
      ...state.schedule,
      [key]: value,
    });
  };

  const handleToggleDay = (day: number) => {
    triggerHaptic('light');
    setDraft((prev) => {
      if (!prev) return prev;
      const exists = prev.cadence.includes(day);
      const next = exists
        ? prev.cadence.filter((d) => d !== day)
        : [...prev.cadence, day].sort((a, b) => a - b);
      return { ...prev, cadence: next };
    });
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft) return;

    const title = draft.title.trim();
    if (!title) {
      setFormError('Enter a habit name.');
      return;
    }
    if (draft.cadence.length === 0) {
      setFormError('Pick at least one weekday.');
      return;
    }

    const existingHabit = draft.id
      ? state.habits.find((h) => h.id === draft.id)
      : undefined;

    const id =
      draft.id ??
      createHabitId(title, new Set(state.habits.map((h) => h.id)));

    const timerVal = Number(draft.timerMinutes);
    const countVal = Number(draft.targetCount);

    const habit: Habit = {
      id,
      title,
      window: draft.window,
      cadence: [...draft.cadence].sort((a, b) => a - b),
      normalTarget: draft.normalTarget.trim() || 'Complete target',
      lowEnergyTarget: draft.lowEnergyTarget.trim() || 'Minimum viable effort',
      ...(Number.isFinite(timerVal) && timerVal > 0
        ? { timerMinutes: Math.min(240, Math.round(timerVal)) }
        : {}),
      ...(Number.isFinite(countVal) && countVal > 0
        ? { targetCount: Math.min(50, Math.round(countVal)) }
        : {}),
      ...(draft.reminderTime.trim() ? { reminderTime: draft.reminderTime.trim() } : {}),
      ...(draft.optional ? { optional: true } : {}),
      ...(!draft.enabled ? { enabled: false } : {}),
      ...(existingHabit?.badges ? { badges: existingHabit.badges } : {}),
    };

    triggerHaptic('success');
    onSaveHabit(habit, !draft.id);
    setDraft(null);
    setFormError(null);
    showStatus(draft.id ? `Updated "${habit.title}".` : `Added "${habit.title}".`);
  };

  const handleExport = () => {
    const json = exportStateToJson(state);
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `habit-os-backup-v${state.schemaVersion}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      triggerHaptic('success');
      showStatus('Exported JSON backup.');
    } catch {
      showStatus('Export failed in this browser.');
    }
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const result = importStateFromJson(text);
      if (!result.ok) {
        showStatus(`Import failed: ${result.error}`);
        return;
      }
      onReplaceState(result.state);
      triggerHaptic('success');
      setSettingsOpen(false);
      showStatus(
        result.migratedFrom
          ? `Migrated v${result.migratedFrom} → v${result.state.schemaVersion} (${result.state.habits.length} habits).`
          : `Imported ${result.state.habits.length} habits & ${
              Object.keys(result.state.logs).length
            } days.`,
      );
    } catch {
      showStatus('Could not read JSON file.');
    }
  };

  return (
    <div className="tab-panel">
      {/* Top Action Row: Add Habit + Settings bottom-sheet trigger */}
      <div className="routine-top-actions">
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            triggerHaptic('light');
            setFormError(null);
            setDraft(emptyDraft());
          }}
        >
          <PlusIcon size={17} />
          Add Habit
        </button>
        <button
          type="button"
          className="settings-icon-btn"
          onClick={() => {
            triggerHaptic('light');
            setConfirmReset(false);
            setSettingsOpen(true);
          }}
          aria-label="Backup and data settings"
        >
          <SettingsIcon size={19} />
        </button>
      </div>

      {statusMessage && (
        <div className="status-banner" role="status">
          {statusMessage}
        </div>
      )}

      {/* Auto Schedule Card */}
      <section className="card-panel">
        <div className="panel-head">
          <span className="panel-title">Auto Schedule</span>
          <button
            type="button"
            className={`toggle-pill${
              state.schedule.notificationsEnabled ? ' is-on' : ''
            }`}
            onClick={() =>
              handleScheduleChange(
                'notificationsEnabled',
                !state.schedule.notificationsEnabled,
              )
            }
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <BellIcon size={11} />
              {state.schedule.notificationsEnabled ? 'Alerts ON' : 'Muted'}
            </span>
          </button>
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
              onChange={(e) =>
                handleScheduleChange('collegeStart', e.target.value)
              }
            />
          </label>
          <label className="time-field">
            <span className="field-label">College End</span>
            <input
              type="time"
              className="time-field-input"
              value={state.schedule.collegeEnd}
              onChange={(e) =>
                handleScheduleChange('collegeEnd', e.target.value)
              }
            />
          </label>
        </div>

        <div className="slot-preview-list" aria-label="Calculated daily block ranges">
          {slots.map((slot) => (
            <div className="slot-preview-row" key={slot.id}>
              <span className="slot-preview-name">{slot.label}</span>
              <span className="slot-preview-time">{slot.rangeLabel}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Window Habit Lists with Reorder, Duplicate, Toggle Active, Edit, Delete */}
      {WINDOWS.map((win) => {
        const items = state.habits.filter((h) => h.window === win.id);
        if (items.length === 0) return null;
        const slot = slots.find((s) => s.id === win.id);

        return (
          <section key={win.id} className="window-section">
            <div className="window-header" style={{ cursor: 'default' }}>
              <div className="window-title-stack">
                <span className="window-title">{win.label}</span>
                {slot && (
                  <span className="window-time-range">{slot.rangeLabel}</span>
                )}
              </div>
              <span className="window-meta">{items.length}</span>
            </div>
            <div className="window-list">
              {items.map((habit, idx) => {
                const isEnabled = habit.enabled !== false;
                const tags = getRotationTags(habit);

                return (
                  <div
                    key={habit.id}
                    className={`routine-item${isEnabled ? '' : ' is-disabled'}`}
                    style={{ alignItems: 'flex-start' }}
                  >
                    <div className="routine-info">
                      <div className="routine-title">{habit.title}</div>
                      <div className="routine-sub">
                        {formatCadenceLabel(habit.cadence)}
                        {habit.timerMinutes ? ` · ${habit.timerMinutes}m` : ''}
                        {habit.targetCount ? ` · x${habit.targetCount}` : ''}
                        {habit.reminderTime
                          ? ` · ${formatClock12(parseTimeToMinutes(habit.reminderTime))}`
                          : ''}
                      </div>

                      <div className="routine-badges-row">
                        {tags.map((tag) => (
                          <span key={tag} className="routine-meta-chip">
                            {tag}
                          </span>
                        ))}
                        {habit.optional && (
                          <span className="routine-meta-chip is-dim">
                            OPTIONAL
                          </span>
                        )}
                      </div>

                      <div className="routine-action-strip">
                        <button
                          type="button"
                          className={`toggle-pill${isEnabled ? ' is-on' : ''}`}
                          onClick={() => {
                            triggerHaptic('light');
                            onToggleHabitEnabled(habit.id);
                          }}
                          aria-label={`${isEnabled ? 'Pause' : 'Enable'} ${habit.title}`}
                        >
                          {isEnabled ? 'ON' : 'PAUSED'}
                        </button>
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
                            showStatus(`Duplicated "${habit.title}".`);
                          }}
                          aria-label={`Duplicate ${habit.title}`}
                        >
                          <CopyIcon size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="routine-item-actions">
                      <button
                        type="button"
                        className="icon-action-btn"
                        onClick={() => {
                          triggerHaptic('light');
                          setFormError(null);
                          setDraft(draftFromHabit(habit));
                        }}
                        aria-label={`Edit ${habit.title}`}
                      >
                        <EditIcon size={16} />
                      </button>
                      {pendingDeleteId === habit.id ? (
                        <button
                          type="button"
                          className="pill-action is-active"
                          onClick={() => {
                            triggerHaptic('medium');
                            onDeleteHabit(habit.id);
                            setPendingDeleteId(null);
                            showStatus(`Deleted "${habit.title}".`);
                          }}
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="icon-action-btn"
                          onClick={() => setPendingDeleteId(habit.id)}
                          aria-label={`Delete ${habit.title}`}
                        >
                          <TrashIcon size={16} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Hidden file input shared with Settings bottom sheet */}
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        onChange={handleImportFile}
      />

      {/* Settings & Backup Bottom Sheet */}
      {settingsOpen && (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Backup and data settings"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div className="sheet-panel">
            <div className="sheet-handle" aria-hidden="true" />
            <div className="panel-head">
              <span className="panel-title">Settings & Backup</span>
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close settings"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="summary-strip">
              <span>Storage schema</span>
              <span className="mono">
                <strong>v{state.schemaVersion}</strong> ·{' '}
                {Object.keys(state.logs).length} logged days
              </span>
            </div>

            <div className="data-actions-grid">
              <button
                type="button"
                className="btn-secondary"
                onClick={handleExport}
              >
                <DownloadIcon size={15} />
                Export JSON
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => fileInputRef.current?.click()}
              >
                <UploadIcon size={15} />
                Import JSON
              </button>
            </div>

            {!confirmReset ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmReset(true)}
              >
                <ResetIcon size={14} />
                Reset to Defaults
              </button>
            ) : (
              <div className="confirm-bar">
                <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  Restore the 15 default habits, default schedule, and clear saved logs?
                </span>
                <div className="confirm-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setConfirmReset(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      triggerHaptic('medium');
                      onResetDefaults();
                      setConfirmReset(false);
                      setSettingsOpen(false);
                      showStatus('Reset to default timetable.');
                    }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Habit Bottom Sheet */}
      {draft && (
        <div
          className="overlay-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={draft.id ? 'Edit habit' : 'Add habit'}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDraft(null);
          }}
        >
          <form className="sheet-panel" onSubmit={handleSubmit}>
            <div className="sheet-handle" aria-hidden="true" />
            <div className="panel-head">
              <span className="panel-title">
                {draft.id ? 'Edit Habit' : 'New Habit'}
              </span>
              <button
                type="button"
                className="icon-action-btn"
                onClick={() => setDraft(null)}
                aria-label="Close form"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {formError && <div className="status-banner">{formError}</div>}

            <div className="field-group">
              <label className="field-label" htmlFor="habit-title">
                Name
              </label>
              <input
                id="habit-title"
                className="field-input"
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="e.g. Evening Walk"
                required
              />
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="habit-window">
                  Time Window
                </label>
                <select
                  id="habit-window"
                  className="field-select"
                  value={draft.window}
                  onChange={(e) =>
                    setDraft({ ...draft, window: e.target.value as WindowId })
                  }
                >
                  {WINDOWS.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="habit-reminder">
                  Reminder Time
                </label>
                <input
                  id="habit-reminder"
                  className="time-field-input"
                  type="time"
                  value={draft.reminderTime}
                  onChange={(e) =>
                    setDraft({ ...draft, reminderTime: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Schedule Days (Mon–Sun)</span>
              <div className="weekday-chips">
                {WEEKDAY_BTNS.map(({ day, label }) => {
                  const selected = draft.cadence.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      className={`day-chip${selected ? ' is-selected' : ''}`}
                      onClick={() => handleToggleDay(day)}
                      aria-pressed={selected}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="habit-normal">
                Normal Target
              </label>
              <textarea
                id="habit-normal"
                className="field-textarea"
                value={draft.normalTarget}
                onChange={(e) =>
                  setDraft({ ...draft, normalTarget: e.target.value })
                }
                placeholder="What a full day looks like"
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="habit-low">
                Low-Energy Fallback
              </label>
              <textarea
                id="habit-low"
                className="field-textarea"
                value={draft.lowEnergyTarget}
                onChange={(e) =>
                  setDraft({ ...draft, lowEnergyTarget: e.target.value })
                }
                placeholder="Minimum version that protects your streak"
              />
            </div>

            <div className="field-row-2">
              <div className="field-group">
                <label className="field-label" htmlFor="habit-timer">
                  Timer (min)
                </label>
                <input
                  id="habit-timer"
                  className="field-input mono"
                  type="number"
                  min={0}
                  max={240}
                  inputMode="numeric"
                  value={draft.timerMinutes}
                  onChange={(e) =>
                    setDraft({ ...draft, timerMinutes: e.target.value })
                  }
                  placeholder="Optional"
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="habit-count">
                  Tap Counter
                </label>
                <input
                  id="habit-count"
                  className="field-input mono"
                  type="number"
                  min={0}
                  max={50}
                  inputMode="numeric"
                  value={draft.targetCount}
                  onChange={(e) =>
                    setDraft({ ...draft, targetCount: e.target.value })
                  }
                  placeholder="e.g. 3"
                />
              </div>
            </div>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={draft.optional}
                onChange={(e) =>
                  setDraft({ ...draft, optional: e.target.checked })
                }
              />
              Optional habit (won&apos;t break daily streak if skipped)
            </label>

            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) =>
                  setDraft({ ...draft, enabled: e.target.checked })
                }
              />
              Active in daily schedule &amp; reminders
            </label>

            <button type="submit" className="btn-primary">
              {draft.id ? 'Save Changes' : 'Create Habit'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
