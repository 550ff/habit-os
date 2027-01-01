import React, { useState } from 'react';
import { createHabitId, resolveHabitIcon, WINDOWS } from '../logic/habits';
import { triggerHaptic } from '../native/bridge';
import type { Habit, HabitIconId, HabitStep, WindowId } from '../types';
import {
  CloseIcon,
  HABIT_ICON_OPTIONS,
  HabitGlyph,
  PlusIcon,
  TrashIcon,
} from './icons';
import { IosSwitch } from './IosControls';

interface HabitEditorSheetProps {
  existingHabit: Habit | null;
  allHabits: Habit[];
  defaultWindow?: WindowId;
  onSave: (habit: Habit, isNew: boolean) => void;
  onClose: () => void;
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

const CADENCE_PRESETS: { label: string; days: number[] }[] = [
  { label: 'Daily', days: [0, 1, 2, 3, 4, 5, 6] },
  { label: 'Mon–Fri', days: [1, 2, 3, 4, 5] },
  { label: 'Mon–Sat', days: [1, 2, 3, 4, 5, 6] },
  { label: 'Mon/Thu', days: [1, 4] },
];

const WINDOW_SHORT_LABELS: Record<WindowId, string> = {
  morning: 'AM',
  midday: 'College',
  afternoon: 'PM',
  evening: 'Eve',
  night: 'Night',
};

const DURATION_PRESETS = [5, 10, 15, 25, 40];

export const HabitEditorSheet: React.FC<HabitEditorSheetProps> = ({
  existingHabit,
  allHabits,
  defaultWindow = 'morning',
  onSave,
  onClose,
}) => {
  const initialBadge = existingHabit?.badges?.[0];

  const [title, setTitle] = useState(existingHabit?.title ?? '');
  const [shortHint, setShortHint] = useState(existingHabit?.shortHint ?? '');
  const [icon, setIcon] = useState<HabitIconId>(
    existingHabit ? resolveHabitIcon(existingHabit) : 'flame',
  );
  const [win, setWin] = useState<WindowId>(existingHabit?.window ?? defaultWindow);
  const [cadence, setCadence] = useState<number[]>(
    existingHabit ? [...existingHabit.cadence] : [0, 1, 2, 3, 4, 5, 6],
  );
  const [durationMinutes, setDurationMinutes] = useState(
    existingHabit?.durationMinutes ?? 15,
  );
  const [scheduledTime, setScheduledTime] = useState(
    existingHabit?.scheduledTime ?? '',
  );
  const [normalTarget, setNormalTarget] = useState(existingHabit?.normalTarget ?? '');
  const [lowEnergyTarget, setLowEnergyTarget] = useState(
    existingHabit?.lowEnergyTarget ?? '',
  );
  const [timerMinutes, setTimerMinutes] = useState(
    existingHabit?.timerMinutes ? String(existingHabit.timerMinutes) : '',
  );
  const [targetCount, setTargetCount] = useState(
    existingHabit?.targetCount ? String(existingHabit.targetCount) : '',
  );
  const [reminderTime, setReminderTime] = useState(existingHabit?.reminderTime ?? '');
  const [steps, setSteps] = useState<HabitStep[]>(
    existingHabit?.steps
      ? existingHabit.steps.map((s) => ({
          ...s,
          ...(s.weekdays ? { weekdays: [...s.weekdays] } : {}),
        }))
      : [],
  );
  const [newStepLabel, setNewStepLabel] = useState('');
  const [badgeLabel, setBadgeLabel] = useState(initialBadge?.label ?? '');
  const [badgeDays, setBadgeDays] = useState<number[]>(
    initialBadge ? [...initialBadge.weekdays] : [1, 3, 5],
  );
  const [optional, setOptional] = useState(Boolean(existingHabit?.optional));
  const [enabled, setEnabled] = useState(existingHabit?.enabled !== false);
  const [error, setError] = useState<string | null>(null);

  const toggleDay = (
    day: number,
    list: number[],
    setter: (next: number[]) => void,
  ) => {
    triggerHaptic('light');
    const next = list.includes(day)
      ? list.filter((d) => d !== day)
      : [...list, day].sort((a, b) => a - b);
    setter(next);
  };

  const handleAddStep = () => {
    const clean = newStepLabel.trim();
    if (!clean) return;
    triggerHaptic('light');
    setSteps((prev) => [
      ...prev,
      { id: `step_${Date.now()}_${prev.length}`, label: clean },
    ]);
    setNewStepLabel('');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a habit name.');
      return;
    }
    if (cadence.length === 0) {
      setError('Pick at least one weekday.');
      return;
    }

    const id =
      existingHabit?.id ??
      createHabitId(cleanTitle, new Set(allHabits.map((h) => h.id)));

    const timerVal = Number(timerMinutes);
    const countVal = Number(targetCount);
    const cleanBadge = badgeLabel.trim().toUpperCase().slice(0, 18);
    const finalSteps = newStepLabel.trim()
      ? [...steps, { id: `step_${Date.now()}_end`, label: newStepLabel.trim() }]
      : steps;

    const habit: Habit = {
      id,
      title: cleanTitle,
      window: win,
      cadence: [...cadence].sort((a, b) => a - b),
      icon,
      durationMinutes,
      normalTarget: normalTarget.trim() || 'Complete target',
      lowEnergyTarget: lowEnergyTarget.trim() || 'Minimum viable effort',
      ...(shortHint.trim() ? { shortHint: shortHint.trim().slice(0, 48) } : {}),
      ...(scheduledTime.trim() ? { scheduledTime: scheduledTime.trim() } : {}),
      ...(finalSteps.length > 0 ? { steps: finalSteps } : {}),
      ...(Number.isFinite(timerVal) && timerVal > 0
        ? { timerMinutes: Math.min(240, Math.round(timerVal)) }
        : {}),
      ...(Number.isFinite(countVal) && countVal > 0
        ? { targetCount: Math.min(50, Math.round(countVal)) }
        : {}),
      ...(reminderTime.trim() ? { reminderTime: reminderTime.trim() } : {}),
      ...(optional ? { optional: true } : {}),
      ...(!enabled ? { enabled: false } : {}),
      ...(cleanBadge && badgeDays.length > 0
        ? { badges: [{ label: cleanBadge, weekdays: [...badgeDays].sort((a, b) => a - b) }] }
        : {}),
    };

    triggerHaptic('success');
    onSave(habit, !existingHabit);
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={existingHabit ? 'Edit habit' : 'New habit'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="sheet-panel" onSubmit={handleSubmit}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="panel-head">
          <span className="sheet-title">
            {existingHabit ? 'Edit Habit' : 'New Habit'}
          </span>
          <button
            type="button"
            className="round-chrome-btn"
            onClick={onClose}
            aria-label="Close habit editor"
          >
            <CloseIcon size={19} />
          </button>
        </div>

        {error && <div className="status-banner">{error}</div>}

        <div className="field-group">
          <span className="field-label">Icon</span>
          <div className="icon-picker-strip">
            {HABIT_ICON_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`icon-choice-btn${icon === opt.id ? ' is-selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setIcon(opt.id);
                }}
                aria-label={opt.label}
                aria-pressed={icon === opt.id}
              >
                <HabitGlyph icon={opt.id} size={19} />
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="he-title">
            Name
          </label>
          <input
            id="he-title"
            className="field-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Evening Walk"
            required
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="he-hint">
            Short Hint
          </label>
          <input
            id="he-hint"
            className="field-input"
            type="text"
            value={shortHint}
            onChange={(e) => setShortHint(e.target.value)}
            placeholder="e.g. 20m brisk walk + stretch"
          />
        </div>

        <div className="field-group">
          <span className="field-label">Time Block</span>
          <div className="window-pill-grid">
            {WINDOWS.map((w) => (
              <button
                key={w.id}
                type="button"
                className={`choice-pill${win === w.id ? ' is-selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setWin(w.id);
                }}
              >
                {WINDOW_SHORT_LABELS[w.id]}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Estimated Duration</span>
          <div className="window-pill-grid">
            {DURATION_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                className={`choice-pill mono${durationMinutes === mins ? ' is-selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setDurationMinutes(mins);
                }}
              >
                {mins}m
              </button>
            ))}
          </div>
        </div>

        {/* Dynamic Ordered Steps Builder */}
        <div className="field-group">
          <span className="field-label">Step-by-Step Guide ({steps.length})</span>
          {steps.length > 0 && (
            <div className="editor-steps-list">
              {steps.map((s, idx) => (
                <div key={s.id} className="editor-step-item">
                  <span className="editor-step-num mono">{idx + 1}</span>
                  <span className="editor-step-text">{s.label}</span>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    onClick={() =>
                      setSteps((prev) => prev.filter((item) => item.id !== s.id))
                    }
                    aria-label={`Delete step ${idx + 1}`}
                  >
                    <TrashIcon size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="inline-add-row">
            <input
              type="text"
              className="field-input"
              value={newStepLabel}
              onChange={(e) => setNewStepLabel(e.target.value)}
              placeholder="Add accurate step (e.g. Wash 45s & rinse)"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddStep();
                }
              }}
            />
            <button
              type="button"
              className="inline-add-btn"
              onClick={handleAddStep}
              aria-label="Add step"
            >
              <PlusIcon size={20} />
            </button>
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Schedule Days</span>
          <div className="preset-row">
            {CADENCE_PRESETS.map((p) => {
              const sig = [...cadence].sort((a, b) => a - b).join(',');
              const active = sig === p.days.join(',');
              return (
                <button
                  key={p.label}
                  type="button"
                  className={`mini-preset-pill${active ? ' is-selected' : ''}`}
                  onClick={() => {
                    triggerHaptic('light');
                    setCadence([...p.days]);
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="weekday-chips">
            {WEEKDAY_BTNS.map(({ day, label }) => {
              const selected = cadence.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  className={`day-chip${selected ? ' is-selected' : ''}`}
                  onClick={() => toggleDay(day, cadence, setCadence)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="field-row-2">
          <div className="field-group">
            <label className="field-label" htmlFor="he-anchor">
              Fixed Start Time
            </label>
            <input
              id="he-anchor"
              className="time-field-input"
              type="time"
              value={scheduledTime}
              onChange={(e) => setScheduledTime(e.target.value)}
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="he-reminder">
              Alert Time
            </label>
            <input
              id="he-reminder"
              className="time-field-input"
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
            />
          </div>
        </div>

        <div className="field-row-2">
          <div className="field-group">
            <label className="field-label" htmlFor="he-timer">
              Focus Timer (m)
            </label>
            <input
              id="he-timer"
              className="field-input mono"
              type="number"
              min={0}
              max={240}
              inputMode="numeric"
              value={timerMinutes}
              onChange={(e) => setTimerMinutes(e.target.value)}
              placeholder="Optional"
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="he-count">
              Tap Counter
            </label>
            <input
              id="he-count"
              className="field-input mono"
              type="number"
              min={0}
              max={50}
              inputMode="numeric"
              value={targetCount}
              onChange={(e) => setTargetCount(e.target.value)}
              placeholder="e.g. 3"
            />
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="he-normal">
            Full Target
          </label>
          <textarea
            id="he-normal"
            className="field-textarea"
            value={normalTarget}
            onChange={(e) => setNormalTarget(e.target.value)}
            placeholder="Complete session goal"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="he-low">
            Low-Energy Fallback
          </label>
          <textarea
            id="he-low"
            className="field-textarea"
            value={lowEnergyTarget}
            onChange={(e) => setLowEnergyTarget(e.target.value)}
            placeholder="Minimum version that keeps your streak alive"
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="he-badge">
            Rotation Chip (Optional)
          </label>
          <input
            id="he-badge"
            className="field-input"
            type="text"
            value={badgeLabel}
            onChange={(e) => setBadgeLabel(e.target.value)}
            placeholder="e.g. HAIR WASH / SERUM"
          />
          {badgeLabel.trim().length > 0 && (
            <div className="weekday-chips">
              {WEEKDAY_BTNS.map(({ day, label }) => {
                const selected = badgeDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    className={`day-chip${selected ? ' is-selected' : ''}`}
                    onClick={() => toggleDay(day, badgeDays, setBadgeDays)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="inset-group">
          <div className="switch-row">
            <div>
              <div className="switch-row-title">Optional Habit</div>
              <div className="switch-row-sub">Skipping never breaks streak</div>
            </div>
            <IosSwitch
              checked={optional}
              onChange={setOptional}
              ariaLabel="Optional habit"
            />
          </div>
          <div className="switch-row">
            <div>
              <div className="switch-row-title">Active in Schedule</div>
              <div className="switch-row-sub">Included in Today &amp; alerts</div>
            </div>
            <IosSwitch
              checked={enabled}
              onChange={setEnabled}
              ariaLabel="Active in schedule"
            />
          </div>
        </div>

        <button type="submit" className="btn-primary">
          {existingHabit ? 'Save Changes' : 'Add Habit'}
        </button>
      </form>
    </div>
  );
};
