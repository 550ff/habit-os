import React, { useEffect, useMemo, useState } from 'react';
import {
  createHabitId,
  cycleHabitCount,
  formatDisplayDate,
  getDayCompletionStats,
  moveHabitWithinWindow,
  setBatchLowStatus,
  setEntryStatus,
  shiftDateKey,
  toLocalDateKey,
} from './logic/habits';
import { getActiveBlockStatus } from './logic/schedule';
import { syncDailyReminders, triggerHaptic } from './native/bridge';
import { createDefaultState, loadState, saveState } from './save/storage';
import type {
  CompletionStatus,
  Habit,
  HabitStoreState,
  ScheduleSettings,
  TabId,
} from './types';
import { FocusTimerModal } from './ui/FocusTimerModal';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RoutineIcon,
  StatsIcon,
  TodayIcon,
} from './ui/icons';
import { RoutineTab } from './ui/RoutineTab';
import { StatsTab } from './ui/StatsTab';
import { TodayTab } from './ui/TodayTab';

const HEADER_RING_R = 20;
const HEADER_RING_C = 2 * Math.PI * HEADER_RING_R;

export const App: React.FC = () => {
  const [store, setStore] = useState<HabitStoreState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('today');
  const [now, setNow] = useState<Date>(() => new Date());
  const todayKey = toLocalDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [timerHabit, setTimerHabit] = useState<Habit | null>(null);

  // Persist every state change to versioned localStorage (v2).
  useEffect(() => {
    saveState(store);
  }, [store]);

  // Keep native local reminders synced whenever habits or schedule change.
  useEffect(() => {
    void syncDailyReminders(store.habits, store.schedule);
  }, [store.habits, store.schedule]);

  // Refresh clock every 30s so active block countdown stays crisp.
  useEffect(() => {
    const id = window.setInterval(() => {
      setNow(new Date());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const blockStatus = useMemo(
    () =>
      getActiveBlockStatus(
        now,
        store.schedule,
        store.habits,
        store.logs,
        todayKey,
      ),
    [now, store.schedule, store.habits, store.logs, todayKey],
  );

  const dayStats = useMemo(
    () => getDayCompletionStats(store.habits, store.logs, selectedDateKey),
    [store.habits, store.logs, selectedDateKey],
  );

  const ringOffset = HEADER_RING_C * (1 - dayStats.percent / 100);
  const progressScale = Math.max(0, Math.min(1, dayStats.percent / 100));
  const isToday = selectedDateKey === todayKey;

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

  const handleReplaceState = (next: HabitStoreState) => {
    setStore(next);
  };

  const handleResetDefaults = () => {
    setStore(createDefaultState());
    setSelectedDateKey(toLocalDateKey(new Date()));
  };

  const handleSwitchTab = (tab: TabId) => {
    if (tab === activeTab) return;
    triggerHaptic('light');
    setActiveTab(tab);
  };

  return (
    <div className="app-viewport">
      <div className="grain-overlay" aria-hidden="true" />

      <div className="phone-shell">
        <header className="app-header">
          <div className="header-row">
            <div className="header-left">
              <div className="date-nav">
                <button
                  type="button"
                  className="date-step-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedDateKey((prev) => shiftDateKey(prev, -1));
                  }}
                  aria-label="Previous day"
                >
                  <ChevronLeftIcon size={16} />
                </button>
                <span className="header-date">
                  {formatDisplayDate(selectedDateKey)}
                </span>
                <button
                  type="button"
                  className="date-step-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    setSelectedDateKey((prev) => shiftDateKey(prev, 1));
                  }}
                  aria-label="Next day"
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>

              <div className="header-subrow">
                <span className="block-pill">
                  <span className="block-dot" />
                  {blockStatus.activeSlot.pillLabel}
                </span>
                {!isToday && (
                  <button
                    type="button"
                    className="today-jump-btn"
                    onClick={() => {
                      triggerHaptic('light');
                      setSelectedDateKey(todayKey);
                    }}
                  >
                    TODAY
                  </button>
                )}
              </div>
            </div>

            <div
              className="ring-wrap"
              aria-label={`Daily progress ${dayStats.percent}%`}
            >
              <svg className="ring-svg" viewBox="0 0 48 48">
                <circle className="ring-track" cx="24" cy="24" r={HEADER_RING_R} />
                <circle
                  className="ring-fill"
                  cx="24"
                  cy="24"
                  r={HEADER_RING_R}
                  strokeDasharray={HEADER_RING_C}
                  strokeDashoffset={ringOffset}
                />
              </svg>
              <span className="ring-label">{dayStats.percent}%</span>
            </div>
          </div>

          <div className="header-progress-rail" aria-hidden="true">
            <div
              className="header-progress-bar"
              style={{ transform: `scaleX(${progressScale})` }}
            />
          </div>
        </header>

        <main className="app-main">
          {activeTab === 'today' && (
            <TodayTab
              habits={store.habits}
              logs={store.logs}
              schedule={store.schedule}
              blockStatus={blockStatus}
              activeDateKey={selectedDateKey}
              isToday={isToday}
              onSetStatus={handleSetStatus}
              onBatchLow={handleBatchLow}
              onCycleCount={handleCycleCount}
              onOpenTimer={(habit) => setTimerHabit(habit)}
            />
          )}

          {activeTab === 'stats' && (
            <StatsTab
              habits={store.habits}
              logs={store.logs}
              asOfDateKey={selectedDateKey}
            />
          )}

          {activeTab === 'routine' && (
            <RoutineTab
              state={store}
              onSaveHabit={handleSaveHabit}
              onDeleteHabit={handleDeleteHabit}
              onMoveHabit={handleMoveHabit}
              onDuplicateHabit={handleDuplicateHabit}
              onToggleHabitEnabled={handleToggleHabitEnabled}
              onUpdateSchedule={handleUpdateSchedule}
              onReplaceState={handleReplaceState}
              onResetDefaults={handleResetDefaults}
            />
          )}
        </main>

        <div className="dock-wrap">
          <nav className="bottom-dock" aria-label="Main navigation">
            <button
              type="button"
              className={`dock-btn${activeTab === 'today' ? ' is-active' : ''}`}
              onClick={() => handleSwitchTab('today')}
              aria-current={activeTab === 'today' ? 'page' : undefined}
            >
              <TodayIcon size={20} />
              <span>Today</span>
            </button>
            <button
              type="button"
              className={`dock-btn${activeTab === 'stats' ? ' is-active' : ''}`}
              onClick={() => handleSwitchTab('stats')}
              aria-current={activeTab === 'stats' ? 'page' : undefined}
            >
              <StatsIcon size={20} />
              <span>Stats</span>
            </button>
            <button
              type="button"
              className={`dock-btn${activeTab === 'routine' ? ' is-active' : ''}`}
              onClick={() => handleSwitchTab('routine')}
              aria-current={activeTab === 'routine' ? 'page' : undefined}
            >
              <RoutineIcon size={20} />
              <span>Routine</span>
            </button>
          </nav>
        </div>

        {timerHabit && (
          <FocusTimerModal
            habit={timerHabit}
            onClose={() => setTimerHabit(null)}
            onMarkDone={(habit) => handleSetStatus(habit, 'done')}
          />
        )}
      </div>
    </div>
  );
};
