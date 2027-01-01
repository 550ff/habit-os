import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getAtmosphereForHour } from './logic/engine';
import {
  addFocusMinutes,
  createHabitId,
  cycleHabitCount,
  formatFriendlyDate,
  getDayCompletionStats,
  getEntry,
  getStepsForDate,
  moveHabitWithinWindow,
  setBatchLowStatus,
  setEntrySkipped,
  setEntrySnoozed,
  setEntryStatus,
  toggleHabitStep,
  toLocalDateKey,
} from './logic/habits';
import {
  formatClock12,
  getActiveBlockStatus,
  resolveScheduleMode,
} from './logic/schedule';
import {
  syncDailyReminders,
  syncStatusBarDark,
  triggerHaptic,
} from './native/bridge';
import { createDefaultState, loadState, saveState } from './save/storage';
import type {
  CompletionStatus,
  FocusSession,
  Habit,
  HabitStoreState,
  ScheduleSettings,
  TabId,
  TaskItem,
  TaskPriority,
  WindowId,
} from './types';
import { FocusTimerModal } from './ui/FocusTimerModal';
import { HabitEditorSheet } from './ui/HabitEditorSheet';
import {
  PlusIcon,
  RoutineIcon,
  SettingsIcon,
  StatsIcon,
  TasksIcon,
  TodayIcon,
} from './ui/icons';
import { DynamicIslandPill, ProgressRing } from './ui/IosControls';
import { QuickAddSheet } from './ui/QuickAddSheet';
import { RoutineTab } from './ui/RoutineTab';
import { SettingsSheet } from './ui/SettingsSheet';
import { StatsTab } from './ui/StatsTab';
import { TaskEditorSheet } from './ui/TaskEditorSheet';
import { TasksTab } from './ui/TasksTab';
import { TodayTab } from './ui/TodayTab';

function greetingTitle(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Morning';
  if (hour >= 12 && hour < 17) return 'Afternoon';
  if (hour >= 17 && hour < 21) return 'Evening';
  return 'Tonight';
}

export const App: React.FC = () => {
  const [store, setStore] = useState<HabitStoreState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = toLocalDateKey(now);
  const atmosphere = getAtmosphereForHour(now.getHours());

  const [focusSession, setFocusSession] = useState<FocusSession | null>(null);
  const [habitEditor, setHabitEditor] = useState<{
    habit: Habit | null;
    defaultWindow: WindowId;
  } | null>(null);
  const [taskEditor, setTaskEditor] = useState<{
    task: TaskItem | null;
  } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2600);
  };

  useEffect(() => {
    syncStatusBarDark();
  }, []);

  useEffect(() => {
    saveState(store);
  }, [store]);

  useEffect(() => {
    void syncDailyReminders(store.habits, store.schedule, store.tasks);
  }, [store.habits, store.schedule, store.tasks]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 25_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!focusSession?.isRunning || !focusSession.endAtMs) return;
    const id = window.setInterval(() => {
      setFocusSession((prev) => {
        if (!prev || !prev.isRunning || !prev.endAtMs) return prev;
        const remaining = Math.max(0, Math.ceil((prev.endAtMs - Date.now()) / 1000));
        if (remaining === 0) {
          triggerHaptic('success');
          showToast(`Session complete · ${prev.title}`);
          return {
            ...prev,
            remainingSeconds: 0,
            isRunning: false,
            endAtMs: null,
            elapsedSeconds: prev.totalSeconds,
          };
        }
        if (remaining === prev.remainingSeconds) return prev;
        return {
          ...prev,
          remainingSeconds: remaining,
          elapsedSeconds: Math.max(0, prev.totalSeconds - remaining),
        };
      });
    }, 400);
    return () => window.clearInterval(id);
  }, [focusSession?.isRunning, focusSession?.endAtMs]);

  const activeMode = resolveScheduleMode(store.schedule, todayKey);
  const blockStatus = useMemo(
    () => getActiveBlockStatus(now, store.schedule, store.habits, store.logs, todayKey),
    [now, store.schedule, store.habits, store.logs, todayKey],
  );
  const dayStats = useMemo(
    () => getDayCompletionStats(store.habits, store.logs, todayKey, activeMode),
    [store.habits, store.logs, todayKey, activeMode],
  );

  const todayShiftMinutes = store.scheduleShiftsByDate[todayKey] ?? 0;
  const openTasksCount = store.tasks.filter(
    (t) => !t.done && t.dateKey <= todayKey,
  ).length;

  const handleSetStatus = (habit: Habit, status: CompletionStatus) => {
    setStore((prev) => ({
      ...prev,
      logs: setEntryStatus(
        prev.logs,
        todayKey,
        habit,
        status,
        new Date().toISOString(),
      ),
    }));
  };

  const handleToggleHabitStep = (habit: Habit, stepId: string) => {
    setStore((prev) => ({
      ...prev,
      logs: toggleHabitStep(
        prev.logs,
        todayKey,
        habit,
        stepId,
        new Date().toISOString(),
      ),
    }));
  };

  const handleSnoozeHabit = (habit: Habit, minutesFromNow: number) => {
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const until = nowMin + minutesFromNow;
    setStore((prev) => ({
      ...prev,
      logs: setEntrySnoozed(
        prev.logs,
        todayKey,
        habit.id,
        until,
        new Date().toISOString(),
      ),
    }));
    showToast(`Moved "${habit.title}" +${minutesFromNow}m`);
  };

  const handleSkipHabit = (habit: Habit) => {
    setStore((prev) => ({
      ...prev,
      logs: setEntrySkipped(
        prev.logs,
        todayKey,
        habit.id,
        true,
        new Date().toISOString(),
      ),
    }));
    showToast(`Skipped "${habit.title}" today`);
  };

  const handleBatchLow = (habitIds: string[]) => {
    setStore((prev) => ({
      ...prev,
      logs: setBatchLowStatus(
        prev.logs,
        todayKey,
        prev.habits,
        habitIds,
        new Date().toISOString(),
      ),
    }));
    showToast(`Protected ${habitIds.length} habit${habitIds.length > 1 ? 's' : ''}`);
  };

  const handleCycleCount = (habit: Habit) => {
    setStore((prev) => ({
      ...prev,
      logs: cycleHabitCount(
        prev.logs,
        todayKey,
        habit,
        new Date().toISOString(),
      ),
    }));
  };

  const handleSaveHabit = (habit: Habit, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      habits: isNew
        ? [...prev.habits, habit]
        : prev.habits.map((h) => (h.id === habit.id ? habit : h)),
    }));
    setHabitEditor(null);
    showToast(isNew ? `Added "${habit.title}"` : `Saved "${habit.title}"`);
  };

  const handleDeleteHabit = (habitId: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.filter((h) => h.id !== habitId),
    }));
  };

  const handleMoveHabit = (habitId: string, direction: -1 | 1) => {
    setStore((prev) => ({
      ...prev,
      habits: moveHabitWithinWindow(prev.habits, habitId, direction),
    }));
  };

  const handleDuplicateHabit = (habit: Habit) => {
    setStore((prev) => {
      const existingIds = new Set(prev.habits.map((h) => h.id));
      const copy: Habit = {
        ...habit,
        id: createHabitId(`${habit.title} Copy`, existingIds),
        title: `${habit.title} (Copy)`,
        cadence: [...habit.cadence],
        ...(habit.modes ? { modes: [...habit.modes] } : {}),
        badges: habit.badges?.map((b) => ({ ...b, weekdays: [...b.weekdays] })),
        steps: habit.steps?.map((s) => ({
          ...s,
          ...(s.weekdays ? { weekdays: [...s.weekdays] } : {}),
        })),
      };
      const idx = prev.habits.findIndex((h) => h.id === habit.id);
      const nextHabits = [...prev.habits];
      nextHabits.splice(idx >= 0 ? idx + 1 : nextHabits.length, 0, copy);
      return { ...prev, habits: nextHabits };
    });
  };

  const handleToggleHabitEnabled = (habitId: string) => {
    setStore((prev) => ({
      ...prev,
      habits: prev.habits.map((h) =>
        h.id === habitId
          ? { ...h, enabled: h.enabled === false ? true : false }
          : h,
      ),
    }));
  };

  const handleUpdateSchedule = (nextSchedule: ScheduleSettings) => {
    setStore((prev) => ({ ...prev, schedule: nextSchedule }));
  };

  const handleShiftToday = () => {
    setStore((prev) => {
      const current = prev.scheduleShiftsByDate[todayKey] ?? 0;
      const next = Math.min(120, current + 15);
      showToast(`Today shifted +${next}m`);
      return {
        ...prev,
        scheduleShiftsByDate: { ...prev.scheduleShiftsByDate, [todayKey]: next },
      };
    });
  };

  const handleQuickAddTask = (title: string, priority: TaskPriority) => {
    const task: TaskItem = {
      id: `task_${Date.now()}`,
      title,
      dateKey: todayKey,
      durationMinutes: 25,
      priority,
      done: false,
      subtasks: [],
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({ ...prev, tasks: [task, ...prev.tasks] }));
    showToast(`Added "${title}"`);
  };

  const handleSaveTask = (task: TaskItem, isNew: boolean) => {
    setStore((prev) => ({
      ...prev,
      tasks: isNew
        ? [task, ...prev.tasks]
        : prev.tasks.map((t) => (t.id === task.id ? task : t)),
    }));
    setTaskEditor(null);
    showToast(isNew ? `Scheduled "${task.title}"` : `Updated "${task.title}"`);
  };

  const handleToggleTask = (task: TaskItem) => {
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id ? { ...t, done: !t.done } : t,
      ),
    }));
  };

  const handleToggleTaskSubtask = (taskId: string, subtaskId: string) => {
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const nextSubs = t.subtasks.map((s) =>
          s.id === subtaskId ? { ...s, done: !s.done } : s,
        );
        const allDone = nextSubs.length > 0 && nextSubs.every((s) => s.done);
        return { ...t, subtasks: nextSubs, done: allDone };
      }),
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    setStore((prev) => ({
      ...prev,
      tasks: prev.tasks.filter((t) => t.id !== taskId),
    }));
    showToast('Task removed');
  };

  const startHabitTimer = (habit: Habit) => {
    const mins = Math.max(1, habit.timerMinutes ?? habit.durationMinutes ?? 25);
    const totalSeconds = mins * 60;
    const entry = getEntry(store.logs, todayKey, habit.id);
    const doneSet = new Set(entry.completedStepIds ?? []);
    const nextStep = getStepsForDate(habit, todayKey).find((s) => !doneSet.has(s.id));
    setFocusSession({
      habitId: habit.id,
      taskId: null,
      title: habit.title,
      subtitle: habit.shortHint ?? habit.normalTarget,
      activeStepLabel: nextStep?.label,
      totalSeconds,
      remainingSeconds: totalSeconds,
      isRunning: true,
      endAtMs: Date.now() + totalSeconds * 1000,
      elapsedSeconds: 0,
      isExpanded: true,
    });
  };

  const startTaskTimer = (task: TaskItem) => {
    const totalSeconds = Math.max(1, task.durationMinutes) * 60;
    const nextSub = task.subtasks.find((s) => !s.done);
    setFocusSession({
      habitId: null,
      taskId: task.id,
      title: task.title,
      subtitle: task.notes ?? `${task.durationMinutes}m task session`,
      activeStepLabel: nextSub?.label,
      totalSeconds,
      remainingSeconds: totalSeconds,
      isRunning: true,
      endAtMs: Date.now() + totalSeconds * 1000,
      elapsedSeconds: 0,
      isExpanded: true,
    });
  };

  const startQuickTimer = (minutes: number) => {
    const totalSeconds = Math.max(1, minutes) * 60;
    setFocusSession({
      habitId: null,
      taskId: null,
      title: 'Deep Focus',
      subtitle: `${minutes}m distraction-free session`,
      totalSeconds,
      remainingSeconds: totalSeconds,
      isRunning: true,
      endAtMs: Date.now() + totalSeconds * 1000,
      elapsedSeconds: 0,
      isExpanded: true,
    });
  };

  const handleToggleTimerRun = () => {
    setFocusSession((prev) => {
      if (!prev) return null;
      if (prev.isRunning) {
        const remaining = prev.endAtMs
          ? Math.max(0, Math.ceil((prev.endAtMs - Date.now()) / 1000))
          : prev.remainingSeconds;
        return {
          ...prev,
          isRunning: false,
          endAtMs: null,
          remainingSeconds: remaining,
          elapsedSeconds: Math.max(0, prev.totalSeconds - remaining),
        };
      }
      if (prev.remainingSeconds <= 0) return prev;
      return {
        ...prev,
        isRunning: true,
        endAtMs: Date.now() + prev.remainingSeconds * 1000,
      };
    });
  };

  const handleTimerComplete = (status: CompletionStatus) => {
    if (!focusSession) return;
    const elapsedSec = Math.max(
      0,
      focusSession.totalSeconds - focusSession.remainingSeconds,
    );
    const loggedMins = elapsedSec >= 30 ? Math.max(1, Math.round(elapsedSec / 60)) : 0;

    if (focusSession.habitId) {
      const targetHabit = store.habits.find((h) => h.id === focusSession.habitId);
      if (targetHabit) {
        setStore((prev) => ({
          ...prev,
          logs: addFocusMinutes(
            prev.logs,
            todayKey,
            targetHabit,
            loggedMins,
            status,
            new Date().toISOString(),
          ),
        }));
      }
      showToast(
        loggedMins > 0
          ? `Logged ${loggedMins}m · ${focusSession.title}`
          : `Completed · ${focusSession.title}`,
      );
    } else if (focusSession.taskId) {
      setStore((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === focusSession.taskId ? { ...t, done: true } : t,
        ),
      }));
      showToast(`Finished · ${focusSession.title}`);
    } else {
      showToast(loggedMins > 0 ? `Focused ${loggedMins}m` : 'Session finished');
    }

    setFocusSession(null);
  };

  const handleOpenSchedule = () => {
    setActiveTab('routine');
    window.setTimeout(() => {
      document
        .getElementById('auto-schedule-card')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSwitchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    triggerHaptic('light');
    setActiveTab(tab);
  };

  const liveClockLabel = formatClock12(now.getHours() * 60 + now.getMinutes());
  const headerTitle =
    activeTab === 'today'
      ? greetingTitle(now.getHours())
      : activeTab === 'tasks'
        ? 'Tasks'
        : activeTab === 'stats'
          ? 'Stats'
          : 'Plan';

  const headerKicker =
    activeTab === 'today'
      ? `${formatFriendlyDate(todayKey)} · ${liveClockLabel}`
      : activeTab === 'tasks'
        ? `${openTasksCount} pending · Auto-timed into Now`
        : activeTab === 'stats'
          ? 'Consistency & Focus'
          : activeMode === 'holiday'
            ? 'Holiday Mode (Jan 1 – Feb 4)'
            : 'College Mode';

  return (
    <div className="app-viewport" data-atmosphere={atmosphere}>
      <div className="grain-overlay" aria-hidden="true" />

      <div className="phone-shell">
        <div className="ambient-aurora" aria-hidden="true" />

        {focusSession && !focusSession.isExpanded && (
          <DynamicIslandPill
            session={focusSession}
            onExpand={() =>
              setFocusSession((prev) => (prev ? { ...prev, isExpanded: true } : null))
            }
            onToggleRun={handleToggleTimerRun}
          />
        )}

        <header className="ios-header">
          <div className="ios-header-left">
            <span className="ios-header-kicker">{headerKicker}</span>
            <h1 className="ios-header-title">{headerTitle}</h1>
          </div>

          <div className="ios-header-right">
            {activeTab === 'today' && (
              <ProgressRing
                percent={dayStats.percent}
                size={50}
                stroke={3.8}
                label={`${dayStats.percent}%`}
              />
            )}
            <button
              type="button"
              className="round-chrome-btn"
              onClick={() => {
                triggerHaptic('light');
                setSettingsOpen(true);
              }}
              aria-label="Open settings and backup"
            >
              <SettingsIcon size={20} />
            </button>
          </div>
        </header>

        <main className="app-main">
          {activeTab === 'today' && (
            <TodayTab
              habits={store.habits}
              tasks={store.tasks}
              logs={store.logs}
              schedule={store.schedule}
              now={now}
              todayKey={todayKey}
              shiftMinutes={todayShiftMinutes}
              onSetStatus={handleSetStatus}
              onToggleStep={handleToggleHabitStep}
              onSnoozeHabit={handleSnoozeHabit}
              onSkipHabit={handleSkipHabit}
              onCycleCount={handleCycleCount}
              onOpenTimer={startHabitTimer}
              onToggleTask={handleToggleTask}
              onToggleTaskSubtask={handleToggleTaskSubtask}
              onStartTaskTimer={startTaskTimer}
              onOpenSchedule={handleOpenSchedule}
            />
          )}

          {activeTab === 'tasks' && (
            <TasksTab
              tasks={store.tasks}
              todayKey={todayKey}
              selectedDateKey={todayKey}
              onQuickAddTask={handleQuickAddTask}
              onToggleTask={handleToggleTask}
              onToggleSubtask={handleToggleTaskSubtask}
              onEditTask={(task) => setTaskEditor({ task })}
              onDeleteTask={handleDeleteTask}
              onStartTaskTimer={startTaskTimer}
              onOpenFullEditor={() => setTaskEditor({ task: null })}
            />
          )}

          {activeTab === 'stats' && (
            <StatsTab
              habits={store.habits}
              tasks={store.tasks}
              logs={store.logs}
              asOfDateKey={todayKey}
              todayKey={todayKey}
              onJumpToDate={() => setActiveTab('today')}
              onEditHabit={(habit) =>
                setHabitEditor({ habit, defaultWindow: habit.window })
              }
            />
          )}

          {activeTab === 'routine' && (
            <RoutineTab
              state={store}
              onCreateHabit={(defaultWindow) =>
                setHabitEditor({
                  habit: null,
                  defaultWindow: defaultWindow ?? blockStatus.activeWindow,
                })
              }
              onEditHabit={(habit) =>
                setHabitEditor({ habit, defaultWindow: habit.window })
              }
              onDeleteHabit={handleDeleteHabit}
              onMoveHabit={handleMoveHabit}
              onDuplicateHabit={handleDuplicateHabit}
              onToggleHabitEnabled={handleToggleHabitEnabled}
              onUpdateSchedule={handleUpdateSchedule}
              onToast={showToast}
            />
          )}
        </main>

        {toast && (
          <div className="toast-pill" role="status">
            {toast}
          </div>
        )}

        <div className="dock-wrap">
          <div className="dock-cluster">
            <nav className="bottom-dock" aria-label="Main navigation">
              <button
                type="button"
                className={`dock-btn${activeTab === 'today' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('today')}
                aria-current={activeTab === 'today' ? 'page' : undefined}
              >
                <TodayIcon size={21} />
                <span>Now</span>
              </button>
              <button
                type="button"
                className={`dock-btn${activeTab === 'tasks' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('tasks')}
                aria-current={activeTab === 'tasks' ? 'page' : undefined}
              >
                <TasksIcon size={21} />
                <span>Tasks</span>
              </button>
              <button
                type="button"
                className={`dock-btn${activeTab === 'stats' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('stats')}
                aria-current={activeTab === 'stats' ? 'page' : undefined}
              >
                <StatsIcon size={21} />
                <span>Stats</span>
              </button>
              <button
                type="button"
                className={`dock-btn${activeTab === 'routine' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('routine')}
                aria-current={activeTab === 'routine' ? 'page' : undefined}
              >
                <RoutineIcon size={21} />
                <span>Plan</span>
              </button>
            </nav>

            <button
              type="button"
              className="dock-fab"
              onClick={() => {
                triggerHaptic('light');
                setQuickAddOpen(true);
              }}
              aria-label="Quick actions"
            >
              <PlusIcon size={24} />
            </button>
          </div>
        </div>

        {focusSession && focusSession.isExpanded && (
          <FocusTimerModal
            session={focusSession}
            onToggleRun={handleToggleTimerRun}
            onSelectPreset={(mins) => {
              const totalSeconds = mins * 60;
              setFocusSession((prev) =>
                prev
                  ? {
                      ...prev,
                      totalSeconds,
                      remainingSeconds: totalSeconds,
                      elapsedSeconds: 0,
                      endAtMs: prev.isRunning ? Date.now() + totalSeconds * 1000 : null,
                    }
                  : null,
              );
            }}
            onAddFive={() => {
              setFocusSession((prev) => {
                if (!prev) return null;
                const nextRem = prev.remainingSeconds + 300;
                return {
                  ...prev,
                  totalSeconds: prev.totalSeconds + 300,
                  remainingSeconds: nextRem,
                  endAtMs: prev.isRunning ? Date.now() + nextRem * 1000 : null,
                };
              });
            }}
            onReset={() => {
              setFocusSession((prev) =>
                prev
                  ? {
                      ...prev,
                      remainingSeconds: prev.totalSeconds,
                      elapsedSeconds: 0,
                      isRunning: false,
                      endAtMs: null,
                    }
                  : null,
              );
            }}
            onMinimize={() =>
              setFocusSession((prev) => (prev ? { ...prev, isExpanded: false } : null))
            }
            onDiscard={() => setFocusSession(null)}
            onComplete={handleTimerComplete}
          />
        )}

        {quickAddOpen && (
          <QuickAddSheet
            missedCount={blockStatus.totalMissedPendingCount}
            shiftMinutes={todayShiftMinutes}
            onCreateTask={() => {
              setQuickAddOpen(false);
              setTaskEditor({ task: null });
            }}
            onCreateHabit={() => {
              setQuickAddOpen(false);
              setHabitEditor({
                habit: null,
                defaultWindow: blockStatus.activeWindow,
              });
            }}
            onStartQuickFocus={(mins) => {
              setQuickAddOpen(false);
              startQuickTimer(mins);
            }}
            onShiftDay={() => {
              setQuickAddOpen(false);
              handleShiftToday();
            }}
            onCatchUpLow={() => {
              setQuickAddOpen(false);
              handleBatchLow(
                blockStatus.missedWindows.flatMap((w) => w.pendingHabitIds),
              );
            }}
            onClose={() => setQuickAddOpen(false)}
          />
        )}

        {habitEditor && (
          <HabitEditorSheet
            existingHabit={habitEditor.habit}
            allHabits={store.habits}
            defaultWindow={habitEditor.defaultWindow}
            onSave={handleSaveHabit}
            onClose={() => setHabitEditor(null)}
          />
        )}

        {taskEditor && (
          <TaskEditorSheet
            existingTask={taskEditor.task}
            defaultDateKey={todayKey}
            onSave={handleSaveTask}
            onDelete={handleDeleteTask}
            onClose={() => setTaskEditor(null)}
          />
        )}

        {settingsOpen && (
          <SettingsSheet
            state={store}
            onUpdateSchedule={handleUpdateSchedule}
            onReplaceState={setStore}
            onResetDefaults={() => setStore(createDefaultState())}
            onToast={showToast}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
    </div>
  );
};
