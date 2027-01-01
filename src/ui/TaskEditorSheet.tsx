import React, { useState } from 'react';
import { triggerHaptic } from '../native/bridge';
import type { TaskItem, TaskPriority, TaskSubtask } from '../types';
import { CloseIcon, PlusIcon, TrashIcon } from './icons';

interface TaskEditorSheetProps {
  existingTask: TaskItem | null;
  defaultDateKey: string;
  onSave: (task: TaskItem, isNew: boolean) => void;
  onDelete?: (taskId: string) => void;
  onClose: () => void;
}

const DURATIONS = [10, 15, 25, 40, 60];
const PRIORITIES: { id: TaskPriority; label: string }[] = [
  { id: 'high', label: 'High' },
  { id: 'normal', label: 'Normal' },
  { id: 'low', label: 'Low' },
];

export const TaskEditorSheet: React.FC<TaskEditorSheetProps> = ({
  existingTask,
  defaultDateKey,
  onSave,
  onDelete,
  onClose,
}) => {
  const [title, setTitle] = useState(existingTask?.title ?? '');
  const [dateKey, setDateKey] = useState(existingTask?.dateKey ?? defaultDateKey);
  const [startTime, setStartTime] = useState(existingTask?.startTime ?? '');
  const [durationMinutes, setDurationMinutes] = useState(
    existingTask?.durationMinutes ?? 25,
  );
  const [priority, setPriority] = useState<TaskPriority>(
    existingTask?.priority ?? 'normal',
  );
  const [notes, setNotes] = useState(existingTask?.notes ?? '');
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>(
    existingTask ? existingTask.subtasks.map((s) => ({ ...s })) : [],
  );
  const [newSubtask, setNewSubtask] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleAddSubtask = () => {
    const label = newSubtask.trim();
    if (!label) return;
    triggerHaptic('light');
    setSubtasks((prev) => [
      ...prev,
      { id: `st_${Date.now()}_${prev.length}`, label, done: false },
    ]);
    setNewSubtask('');
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Enter a task title.');
      return;
    }

    const finalSubtasks = newSubtask.trim()
      ? [
          ...subtasks,
          { id: `st_${Date.now()}_last`, label: newSubtask.trim(), done: false },
        ]
      : subtasks;

    const task: TaskItem = {
      id: existingTask?.id ?? `task_${Date.now()}`,
      title: cleanTitle,
      dateKey,
      ...(startTime.trim() ? { startTime: startTime.trim() } : {}),
      durationMinutes,
      priority,
      done: existingTask?.done ?? false,
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      subtasks: finalSubtasks,
      createdAt: existingTask?.createdAt ?? new Date().toISOString(),
    };

    triggerHaptic('success');
    onSave(task, !existingTask);
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={existingTask ? 'Edit task' : 'New task'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="sheet-panel" onSubmit={handleSubmit}>
        <div className="sheet-handle" aria-hidden="true" />
        <div className="panel-head">
          <span className="sheet-title">
            {existingTask ? 'Edit Task' : 'New Task'}
          </span>
          <button
            type="button"
            className="round-chrome-btn"
            onClick={onClose}
            aria-label="Close task editor"
          >
            <CloseIcon size={19} />
          </button>
        </div>

        {error && <div className="status-banner">{error}</div>}

        <div className="field-group">
          <label className="field-label" htmlFor="te-title">
            Task Title
          </label>
          <input
            id="te-title"
            className="field-input"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Finish PHP assignment Unit 2"
            required
          />
        </div>

        <div className="field-row-2">
          <div className="field-group">
            <label className="field-label" htmlFor="te-date">
              Date
            </label>
            <input
              id="te-date"
              className="time-field-input"
              type="date"
              value={dateKey}
              onChange={(e) => setDateKey(e.target.value)}
              required
            />
          </div>
          <div className="field-group">
            <label className="field-label" htmlFor="te-time">
              Exact Time
            </label>
            <input
              id="te-time"
              className="time-field-input"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Duration</span>
          <div className="window-pill-grid">
            {DURATIONS.map((mins) => (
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

        <div className="field-group">
          <span className="field-label">Priority</span>
          <div className="priority-pill-grid">
            {PRIORITIES.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`choice-pill${priority === p.id ? ' is-selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setPriority(p.id);
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Steps / Subtasks</span>
          {subtasks.length > 0 && (
            <div className="editor-steps-list">
              {subtasks.map((st, idx) => (
                <div key={st.id} className="editor-step-item">
                  <span className="editor-step-num mono">{idx + 1}</span>
                  <span className="editor-step-text">{st.label}</span>
                  <button
                    type="button"
                    className="tiny-icon-btn"
                    onClick={() =>
                      setSubtasks((prev) => prev.filter((item) => item.id !== st.id))
                    }
                    aria-label={`Remove ${st.label}`}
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
              value={newSubtask}
              onChange={(e) => setNewSubtask(e.target.value)}
              placeholder="Add a step (e.g. Write code, test...)"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddSubtask();
                }
              }}
            />
            <button
              type="button"
              className="inline-add-btn"
              onClick={handleAddSubtask}
              aria-label="Add subtask"
            >
              <PlusIcon size={20} />
            </button>
          </div>
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="te-notes">
            Notes (Optional)
          </label>
          <textarea
            id="te-notes"
            className="field-textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Links, page numbers, reminders..."
          />
        </div>

        <button type="submit" className="btn-primary">
          {existingTask ? 'Save Task' : 'Add to Schedule'}
        </button>

        {existingTask && onDelete && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              triggerHaptic('medium');
              onDelete(existingTask.id);
              onClose();
            }}
          >
            <TrashIcon size={16} />
            Delete Task
          </button>
        )}
      </form>
    </div>
  );
};
