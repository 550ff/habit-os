import React, { useMemo, useState } from 'react';
import { formatFriendlyDate } from '../logic/habits';
import { formatClock12, parseTimeToMinutes } from '../logic/schedule';
import { triggerHaptic } from '../native/bridge';
import type { TaskItem, TaskPriority } from '../types';
import {
  CheckIcon,
  ClockIcon,
  EditIcon,
  PlayIcon,
  PlusIcon,
  TrashIcon,
} from './icons';
import { SegmentedControl } from './IosControls';

interface TasksTabProps {
  tasks: TaskItem[];
  todayKey: string;
  selectedDateKey: string;
  onQuickAddTask: (title: string, priority: TaskPriority) => void;
  onToggleTask: (task: TaskItem) => void;
  onToggleSubtask: (taskId: string, subtaskId: string) => void;
  onEditTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onStartTaskTimer: (task: TaskItem) => void;
  onOpenFullEditor: () => void;
}

type TaskFilter = 'today' | 'upcoming' | 'done';

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  normal: 1,
  low: 2,
};

export const TasksTab: React.FC<TasksTabProps> = ({
  tasks,
  todayKey,
  selectedDateKey,
  onQuickAddTask,
  onToggleTask,
  onToggleSubtask,
  onEditTask,
  onDeleteTask,
  onStartTaskTimer,
  onOpenFullEditor,
}) => {
  const [filter, setFilter] = useState<TaskFilter>('today');
  const [quickTitle, setQuickTitle] = useState('');
  const [quickPriority, setQuickPriority] = useState<TaskPriority>('normal');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  const filteredTasks = useMemo(() => {
    const sorted = [...tasks].sort((a, b) => {
      if (a.dateKey !== b.dateKey) return a.dateKey.localeCompare(b.dateKey);
      if (a.priority !== b.priority) {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      return (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59');
    });

    if (filter === 'today') {
      return sorted.filter((t) => !t.done && t.dateKey <= selectedDateKey);
    }
    if (filter === 'upcoming') {
      return sorted.filter((t) => !t.done && t.dateKey > selectedDateKey);
    }
    return sorted.filter((t) => t.done).reverse();
  }, [tasks, filter, selectedDateKey]);

  const todayPendingCount = tasks.filter(
    (t) => !t.done && t.dateKey <= selectedDateKey,
  ).length;
  const upcomingCount = tasks.filter(
    (t) => !t.done && t.dateKey > selectedDateKey,
  ).length;
  const doneCount = tasks.filter((t) => t.done).length;

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) return;
    triggerHaptic('success');
    onQuickAddTask(clean, quickPriority);
    setQuickTitle('');
  };

  return (
    <div className="tab-panel">
      {/* Fast Inline Task Entry */}
      <form className="quick-task-card" onSubmit={handleQuickSubmit}>
        <div className="inline-add-row">
          <input
            type="text"
            className="field-input is-big"
            placeholder="Quick add a task..."
            value={quickTitle}
            onChange={(e) => setQuickTitle(e.target.value)}
          />
          <button
            type="submit"
            className="inline-add-btn is-solid"
            aria-label="Add task"
          >
            <PlusIcon size={22} />
          </button>
        </div>

        <div className="quick-task-meta">
          <div className="quick-prio-pills">
            {(['high', 'normal', 'low'] as TaskPriority[]).map((p) => (
              <button
                key={p}
                type="button"
                className={`mini-preset-pill${quickPriority === p ? ' is-selected' : ''}`}
                onClick={() => {
                  triggerHaptic('light');
                  setQuickPriority(p);
                }}
              >
                {p === 'high' ? 'High' : p === 'normal' ? 'Normal' : 'Low'}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="text-link-btn"
            onClick={() => {
              triggerHaptic('light');
              onOpenFullEditor();
            }}
          >
            + Time &amp; Steps
          </button>
        </div>
      </form>

      <SegmentedControl<TaskFilter>
        ariaLabel="Task filters"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'today', label: `Today (${todayPendingCount})` },
          { value: 'upcoming', label: `Next (${upcomingCount})` },
          { value: 'done', label: `Done (${doneCount})` },
        ]}
      />

      {filteredTasks.length > 0 ? (
        <div className="inset-group">
          {filteredTasks.map((task) => {
            const isOpen = expandedTaskId === task.id;
            const isOverdue = !task.done && task.dateKey < todayKey;
            const subDone = task.subtasks.filter((s) => s.done).length;

            return (
              <div
                key={task.id}
                className={`task-row-shell${task.done ? ' is-done' : ''}`}
              >
                <div
                  className="ios-habit-row"
                  onClick={() => {
                    triggerHaptic('light');
                    setExpandedTaskId((prev) => (prev === task.id ? null : task.id));
                  }}
                >
                  <button
                    type="button"
                    className="ios-check-hit"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic(task.done ? 'light' : 'success');
                      onToggleTask(task);
                    }}
                    aria-label={task.done ? `Reopen ${task.title}` : `Finish ${task.title}`}
                  >
                    <span className={`ios-check-circle${task.done ? ' is-done' : ''}`}>
                      {task.done && <CheckIcon size={16} />}
                    </span>
                  </button>

                  <div className="ios-habit-copy">
                    <div className="ios-habit-title-row">
                      <span className="ios-habit-title">{task.title}</span>
                      {task.priority === 'high' && (
                        <span className="micro-badge is-solid">HIGH</span>
                      )}
                      {isOverdue && <span className="micro-badge">OVERDUE</span>}
                    </div>
                    <div className="ios-habit-sub mono">
                      <ClockIcon size={12} />{' '}
                      {task.dateKey === todayKey
                        ? 'Today'
                        : formatFriendlyDate(task.dateKey)}
                      {task.startTime
                        ? ` · ${formatClock12(parseTimeToMinutes(task.startTime))}`
                        : ''}
                      {` · ${task.durationMinutes}m`}
                      {task.subtasks.length > 0
                        ? ` · ${subDone}/${task.subtasks.length} steps`
                        : ''}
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
                      aria-label={`Start timer for ${task.title}`}
                    >
                      <PlayIcon size={11} />
                      <span className="mono">{task.durationMinutes}m</span>
                    </button>
                  )}
                </div>

                <div className={`accordion-wrap${isOpen ? ' is-open' : ''}`}>
                  <div className="accordion-inner">
                    <div className="ios-habit-drawer">
                      {task.notes && (
                        <div className="task-note-text">{task.notes}</div>
                      )}

                      {task.subtasks.length > 0 && (
                        <div className="step-checklist">
                          {task.subtasks.map((st, idx) => (
                            <button
                              key={st.id}
                              type="button"
                              className={`step-check-row${st.done ? ' is-checked' : ''}`}
                              onClick={() => {
                                triggerHaptic(st.done ? 'light' : 'success');
                                onToggleSubtask(task.id, st.id);
                              }}
                            >
                              <span className={`step-box${st.done ? ' is-checked' : ''}`}>
                                {st.done ? (
                                  <CheckIcon size={13} />
                                ) : (
                                  <span className="mono">{idx + 1}</span>
                                )}
                              </span>
                              <span className="step-label">{st.label}</span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="drawer-actions is-two">
                        <button
                          type="button"
                          className="drawer-btn"
                          onClick={() => onEditTask(task)}
                        >
                          <EditIcon size={14} />
                          Edit Task
                        </button>
                        <button
                          type="button"
                          className="drawer-btn"
                          onClick={() => {
                            triggerHaptic('medium');
                            onDeleteTask(task.id);
                          }}
                        >
                          <TrashIcon size={14} />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-state-card">
          <strong className="empty-state-title">
            {filter === 'today'
              ? 'No extra tasks for today'
              : filter === 'upcoming'
                ? 'Nothing scheduled ahead'
                : 'No completed tasks yet'}
          </strong>
          <span className="empty-state-sub">
            Add assignments, errands, or deep-work items above — timed tasks plug directly into your Today schedule.
          </span>
        </div>
      )}
    </div>
  );
};
