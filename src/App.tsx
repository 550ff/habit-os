import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  addFocusMinutes,
  createHabitId,
  cycleHabitCount,
  formatFriendlyDate,
  getDayCompletionStats,
  moveHabitWithinWindow,
  setBatchLowStatus,
  setEntryStatus,
  toLocalDateKey,
} from './logic/habits';
import { getActiveBlockStatus } from './logic/schedule';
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
  WindowId,
} from './types';
import { FocusTimerModal } from './ui/FocusTimerModal';
import { HabitEditorSheet } from './ui/HabitEditorSheet';
import {
  PlusIcon,
  RoutineIcon,
  SettingsIcon,
  StatsIcon,
  TodayIcon,
} from './ui/icons';
import { DynamicIslandPill, ProgressRing } from './ui/IosControls';
import { QuickAddSheet } from './ui/QuickAddSheet';
import { RoutineTab } from './ui/RoutineTab';
import { SettingsSheet } from './ui/SettingsSheet';
import { StatsTab } from './ui/StatsTab';
import { TodayTab } from './ui/TodayTab';

const TAB_TITLES: Record<TabId, string> = {
  today: 'Today',
  stats: 'Stats',
  routine: 'Routine',
};

export const App: React.FC = () => {
  const [store, setStore] = useState<HabitStoreState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = toLocalDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Persistent Focus Session (powers full-screen timer + Dynamic Island pill)
  const [focusSession, setFocusSession] = useState<FocusSession | null>(null);
  const [editorState, setEditorState] = useState<{
    habit: Habit | null;
    defaultWindow: WindowId;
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
    void syncDailyReminders(store.habits, store.schedule);
  }, [store.habits, store.schedule]);

  // Keep schedule clock crisp every 30s.
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Lock-screen accurate wall-clock ticker for active Focus Session.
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
    }, 450);
    return () => window.clearInterval(id);
  }, [focusSession?.isRunning, focusSession?.endAtMs]);

  const blockStatus = useMemo(
    () =>
      getActiveBlockStatus(now, store.schedule, store.habits, store.logs, todayKey),
    [now, store.schedule, store.habits, store.logs, todayKey],
  );

  const dayStats = useMemo(
    () => getDayCompletionStats(store.habits, store.logs, selectedDateKey),
    [store.habits, store.logs, selectedDateKey],
  );

  const handleSetStatus = (habit: Habit, status: CompletionStatus) => {
    setStore((prev) => ({
      ...prev,
      logs: setEntryStatus(
        prev.logs,
        selectedDateKey,
        habit,
        status,
        new Date().toISOString(),
      ),
    }));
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
        selectedDateKey,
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
    setEditorState(null);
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
        badges: habit.badges?.map((b) => ({ ...b, weekdays: [...b.weekdays] })),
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
    setStore((prev) => ({
      ...prev,
      schedule: nextSchedule,
    }));
  };

  const startHabitTimer = (habit: Habit) => {
    const mins = Math.max(1, habit.timerMinutes ?? 25);
    const totalSeconds = mins * 60;
    setFocusSession({
      habitId: habit.id,
      title: habit.title,
      subtitle: habit.normalTarget,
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

  const handleSelectTimerPreset = (minutes: number) => {
    const totalSeconds = minutes * 60;
    setFocusSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        totalSeconds,
        remainingSeconds: totalSeconds,
        elapsedSeconds: 0,
        endAtMs: prev.isRunning ? Date.now() + totalSeconds * 1000 : null,
      };
    });
  };

  const handleTimerAddFive = () => {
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
  };

  const handleTimerReset = () => {
    setFocusSession((prev) => {
      if (!prev) return null;
      return {
        ...prev,
        remainingSeconds: prev.totalSeconds,
        elapsedSeconds: 0,
        isRunning: false,
        endAtMs: null,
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
            selectedDateKey,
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
          : `${status === 'low' ? 'Low logged' : 'Completed'} · ${focusSession.title}`,
      );
    } else {
      showToast(
        loggedMins > 0 ? `Focused ${loggedMins}m` : 'Focus session finished',
      );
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

  const handleJumpToDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setActiveTab('today');
  };

  const handleSwitchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    triggerHaptic('light');
    setActiveTab(tab);
  };

  const headerKicker =
    activeTab === 'today'
      ? formatFriendlyDate(selectedDateKey)
      : activeTab === 'stats'
        ? 'Consistency & Focus'
        : `${store.habits.filter((h) => h.enabled !== false).length} active habits`;

  return (
    <div className="app-viewport">
      <div className="grain-overlay" aria-hidden="true" />

      <div className="phone-shell">
        {/* Dynamic Island Live Focus Pill (persists across every tab) */}
        {focusSession && !focusSession.isExpanded && (
          <DynamicIslandPill
            session={focusSession}
            onExpand={() =>
              setFocusSession((prev) => (prev ? { ...prev, isExpanded: true } : null))
            }
            onToggleRun={handleToggleTimerRun}
          />
        )}

        {/* iOS Large Title Header */}
        <header className="ios-header">
          <div className="ios-header-left">
            <span className="ios-header-kicker">{headerKicker}</span>
            <h1 className="ios-header-title">{TAB_TITLES[activeTab]}</h1>
          </div>

          <div className="ios-header-right">
            {activeTab === 'today' && (
              <ProgressRing
                percent={dayStats.percent}
                size={44}
                stroke={3.2}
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
              <SettingsIcon size={18} />
            </button>
          </div>
        </header>

        <main className="app-main">
          {activeTab === 'today' && (
            <TodayTab
              habits={store.habits}
              logs={store.logs}
              schedule={store.schedule}
              blockStatus={blockStatus}
              selectedDateKey={selectedDateKey}
              todayKey={todayKey}
              activeFocusHabitId={focusSession?.habitId ?? null}
              onSelectDate={setSelectedDateKey}
              onSetStatus={handleSetStatus}
              onBatchLow={handleBatchLow}
              onCycleCount={handleCycleCount}
              onOpenTimer={startHabitTimer}
              onEditHabit={(habit) =>
                setEditorState({ habit, defaultWindow: habit.window })
              }
              onOpenSchedule={handleOpenSchedule}
            />
          )}

          {activeTab === 'stats' && (
            <StatsTab
              habits={store.habits}
              logs={store.logs}
              asOfDateKey={selectedDateKey}
              todayKey={todayKey}
              onJumpToDate={handleJumpToDate}
              onEditHabit={(habit) =>
                setEditorState({ habit, defaultWindow: habit.window })
              }
            />
          )}

          {activeTab === 'routine' && (
            <RoutineTab
              state={store}
              onCreateHabit={(defaultWindow) =>
                setEditorState({
                  habit: null,
                  defaultWindow: defaultWindow ?? blockStatus.activeWindow,
                })
              }
              onEditHabit={(habit) =>
                setEditorState({ habit, defaultWindow: habit.window })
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

        {/* Toast Feedback Pill */}
        {toast && (
          <div className="toast-pill" role="status">
            {toast}
          </div>
        )}

        {/* Detached iOS 18 Floating Dock + Circular Quick-Add FAB */}
        <div className="dock-wrap">
          <div className="dock-cluster">
            <nav className="bottom-dock" aria-label="Main navigation">
              <button
                type="button"
                className={`dock-btn${activeTab === 'today' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('today')}
                aria-current={activeTab === 'today' ? 'page' : undefined}
              >
                <TodayIcon size={19} />
                <span>Today</span>
              </button>
              <button
                type="button"
                className={`dock-btn${activeTab === 'stats' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('stats')}
                aria-current={activeTab === 'stats' ? 'page' : undefined}
              >
                <StatsIcon size={19} />
                <span>Stats</span>
              </button>
              <button
                type="button"
                className={`dock-btn${activeTab === 'routine' ? ' is-active' : ''}`}
                onClick={() => handleSwitchTab('routine')}
                aria-current={activeTab === 'routine' ? 'page' : undefined}
              >
                <RoutineIcon size={19} />
                <span>Routine</span>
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
              <PlusIcon size={22} />
            </button>
          </div>
        </div>

        {/* Full-Screen Focus Timer Modal */}
        {focusSession && focusSession.isExpanded && (
          <FocusTimerModal
            session={focusSession}
            onToggleRun={handleToggleTimerRun}
            onSelectPreset={handleSelectTimerPreset}
            onAddFive={handleTimerAddFive}
            onReset={handleTimerReset}
            onMinimize={() =>
              setFocusSession((prev) => (prev ? { ...prev, isExpanded: false } : null))
            }
            onDiscard={() => setFocusSession(null)}
            onComplete={handleTimerComplete}
          />
        )}

        {/* Quick Actions Sheet */}
        {quickAddOpen && (
          <QuickAddSheet
            habits={store.habits}
            missedCount={blockStatus.totalMissedPendingCount}
            onCreateHabit={() => {
              setQuickAddOpen(false);
              setEditorState({
                habit: null,
                defaultWindow: blockStatus.activeWindow,
              });
            }}
            onStartQuickFocus={(mins) => {
              setQuickAddOpen(false);
              startQuickTimer(mins);
            }}
            onStartHabitFocus={(habit) => {
              setQuickAddOpen(false);
              startHabitTimer(habit);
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

        {/* Habit Editor Sheet (shared across Today, Stats, Routine & Quick Add) */}
        {editorState && (
          <HabitEditorSheet
            existingHabit={editorState.habit}
            allHabits={store.habits}
            defaultWindow={editorState.defaultWindow}
            onSave={handleSaveHabit}
            onClose={() => setEditorState(null)}
          />
        )}

        {/* Global Settings & Backup Sheet */}
        {settingsOpen && (
          <SettingsSheet
            state={store}
            onUpdateSchedule={handleUpdateSchedule}
            onReplaceState={setStore}
            onResetDefaults={() => {
              setStore(createDefaultState());
              setSelectedDateKey(toLocalDateKey(new Date()));
            }}
            onToast={showToast}
            onClose={() => setSettingsOpen(false)}
          />
        )}
      </div>
    </div>
  );
};
