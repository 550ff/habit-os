import React, { useMemo, useState } from 'react';
import {
  formatCadenceLabel,
  formatDisplayDate,
  resolveHabitIcon,
} from '../logic/habits';
import {
  buildDetailedStatsReport,
  formatFocusTotal,
  getOutcomeSplit30d,
  getTotalFocusMinutes,
  getWeeklyBarData,
} from '../logic/stats';
import { triggerHaptic } from '../native/bridge';
import type { Habit, LogsByDate, TaskItem } from '../types';
import {
  ChevronDownIcon,
  ChevronRightIcon,
  EditIcon,
  HabitGlyph,
} from './icons';
import { SegmentedControl } from './IosControls';

interface StatsTabProps {
  habits: Habit[];
  tasks: TaskItem[];
  logs: LogsByDate;
  asOfDateKey: string;
  todayKey: string;
  onJumpToDate: (dateKey: string) => void;
  onEditHabit: (habit: Habit) => void;
}

type StatsViewMode = 'overview' | 'trends' | 'habits';

const WEEKDAY_ROWS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const StatsTab: React.FC<StatsTabProps> = ({
  habits,
  tasks,
  logs,
  asOfDateKey,
  todayKey,
  onJumpToDate,
  onEditHabit,
}) => {
  const [subTab, setSubTab] = useState<StatsViewMode>('overview');
  const [selectedCellKey, setSelectedCellKey] = useState<string>(asOfDateKey);
  const [expandedHabitId, setExpandedHabitId] = useState<string | null>(null);

  const report = useMemo(
    () => buildDetailedStatsReport(habits, logs, asOfDateKey),
    [habits, logs, asOfDateKey],
  );
  const weeklyBars = useMemo(
    () => getWeeklyBarData(habits, logs, asOfDateKey, todayKey),
    [habits, logs, asOfDateKey, todayKey],
  );
  const split30d = useMemo(
    () => getOutcomeSplit30d(habits, logs, asOfDateKey, 30),
    [habits, logs, asOfDateKey],
  );
  const totalFocusMinutes = useMemo(() => getTotalFocusMinutes(logs), [logs]);
  const tasksDone = tasks.filter((t) => t.done).length;

  const selectedCell =
    report.heatmap.cells.find((c) => c.dateKey === selectedCellKey && !c.isFuture) ??
    [...report.heatmap.cells].reverse().find((c) => !c.isFuture);

  const deltaPrefix = report.weekDelta > 0 ? '+' : '';
  const deltaLabel = `${deltaPrefix}${report.weekDelta}%`;

  const monthByCol = useMemo(() => {
    const map = new Map<number, string>();
    for (const m of report.heatmap.monthLabels) {
      map.set(m.colIndex, m.label);
    }
    return map;
  }, [report.heatmap.monthLabels]);

  return (
    <div className="tab-panel">
      <SegmentedControl<StatsViewMode>
        ariaLabel="Stats sections"
        value={subTab}
        onChange={setSubTab}
        options={[
          { value: 'overview', label: 'Overview' },
          { value: 'trends', label: 'Trends' },
          { value: 'habits', label: 'Habits' },
        ]}
      />

      {subTab === 'overview' && (
        <>
          <div className="stats-grid-2">
            <div className="stat-card">
              <span className="stat-label">Streak</span>
              <span className="stat-value mono">{report.currentStreak}d</span>
              <span className="stat-sub">Best {report.bestStreak}d</span>
            </div>
            <div className="stat-card">
              <div className="stat-card-top">
                <span className="stat-label">7-Day</span>
                <span
                  className={`delta-chip mono${
                    report.weekDelta > 0 ? ' is-positive' : ''
                  }`}
                >
                  {deltaLabel}
                </span>
              </div>
              <span className="stat-value mono">{report.weekPercent}%</span>
              <span className="stat-sub mono">prev {report.prevWeekPercent}%</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Focus Time</span>
              <span className="stat-value is-sm mono">
                {formatFocusTotal(totalFocusMinutes)}
              </span>
              <span className="stat-sub">{report.activeDays} active days</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Tasks Done</span>
              <span className="stat-value is-sm mono">
                {tasksDone}/{tasks.length}
              </span>
              <span className="stat-sub">{report.totalCompletions} habit logs</span>
            </div>
          </div>

          <section className="card-panel">
            <div className="panel-head">
              <span className="panel-title">This Week</span>
              <span className="panel-meta">Tap bar to open</span>
            </div>

            <div className="week-chart">
              {weeklyBars.map((bar) => {
                const heightPct = bar.percent > 0 ? Math.max(8, bar.percent) : 0;
                return (
                  <button
                    key={bar.dateKey}
                    type="button"
                    className={`week-chart-col${bar.isToday ? ' is-today' : ''}${
                      bar.isFuture ? ' is-future' : ''
                    }`}
                    onClick={() => {
                      triggerHaptic('light');
                      onJumpToDate(bar.dateKey);
                    }}
                    aria-label={`${formatDisplayDate(bar.dateKey)}: ${bar.percent}%`}
                  >
                    <span className="week-chart-pct mono">
                      {bar.isFuture ? '' : `${bar.percent}`}
                    </span>
                    <div className="week-chart-track">
                      <div
                        className="week-chart-fill"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="week-chart-day mono">{bar.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="card-panel">
            <div className="panel-head">
              <span className="panel-title">30-Day Split</span>
              <span className="panel-meta mono">{report.monthPercent}% avg</span>
            </div>

            <div className="split-bar" aria-label="30-day completion split">
              {split30d.donePct > 0 && (
                <div
                  className="split-seg is-done"
                  style={{ width: `${split30d.donePct}%` }}
                />
              )}
              {split30d.lowPct > 0 && (
                <div
                  className="split-seg is-low"
                  style={{ width: `${split30d.lowPct}%` }}
                />
              )}
              {split30d.missedPct > 0 && (
                <div
                  className="split-seg is-missed"
                  style={{ width: `${split30d.missedPct}%` }}
                />
              )}
            </div>

            <div className="split-legend">
              <div className="split-legend-item">
                <span className="split-dot is-done" />
                <span className="mono">
                  <strong>{split30d.done}</strong> done ({split30d.donePct}%)
                </span>
              </div>
              <div className="split-legend-item">
                <span className="split-dot is-low" />
                <span className="mono">
                  <strong>{split30d.low}</strong> low ({split30d.lowPct}%)
                </span>
              </div>
              <div className="split-legend-item">
                <span className="split-dot is-missed" />
                <span className="mono">
                  <strong>{split30d.missed}</strong> left
                </span>
              </div>
            </div>
          </section>
        </>
      )}

      {subTab === 'trends' && (
        <>
          <section className="card-panel">
            <div className="panel-head">
              <span className="panel-title">12-Week Heatmap</span>
              <span className="panel-meta mono">Mon–Sun</span>
            </div>

            <div className="heatmap-aligned-outer">
              <div className="heatmap-months-row" aria-hidden="true">
                <span />
                {Array.from({ length: 12 }, (_, col) => (
                  <span key={col} className="heatmap-month-cell">
                    {monthByCol.get(col) ?? ''}
                  </span>
                ))}
              </div>

              <div className="heatmap-grid-body">
                <div className="heatmap-day-labels" aria-hidden="true">
                  {WEEKDAY_ROWS.map((lbl, idx) => (
                    <span key={idx} className="heatmap-day-label">
                      {idx % 2 === 0 ? lbl : ''}
                    </span>
                  ))}
                </div>

                <div
                  className="heatmap-wrap"
                  role="grid"
                  aria-label="Monday to Sunday aligned 12-week heatmap"
                >
                  {report.heatmap.columns.map((week, wIdx) => (
                    <div className="heatmap-col" key={wIdx} role="row">
                      {week.map((cell) =>
                        cell.isFuture ? (
                          <span
                            key={cell.dateKey}
                            className="heatmap-cell is-future"
                            aria-hidden="true"
                          />
                        ) : (
                          <button
                            key={cell.dateKey}
                            type="button"
                            role="gridcell"
                            className={`heatmap-cell level-${cell.level}${
                              selectedCell?.dateKey === cell.dateKey
                                ? ' is-selected'
                                : ''
                            }`}
                            onClick={() => {
                              triggerHaptic('light');
                              setSelectedCellKey(cell.dateKey);
                            }}
                            aria-label={`${formatDisplayDate(cell.dateKey)}: ${cell.percent}%`}
                          />
                        ),
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="heatmap-selected-bar">
              <span className="mono">
                {selectedCell
                  ? `${formatDisplayDate(selectedCell.dateKey)} · ${selectedCell.percent}%`
                  : ''}
              </span>
              {selectedCell && (
                <button
                  type="button"
                  className="jump-day-btn"
                  onClick={() => {
                    triggerHaptic('light');
                    onJumpToDate(selectedCell.dateKey);
                  }}
                >
                  Open Day
                  <ChevronRightIcon size={14} />
                </button>
              )}
            </div>
          </section>

          <section className="card-panel">
            <div className="panel-head">
              <span className="panel-title">Block Adherence</span>
              <span className="panel-meta mono">30 days</span>
            </div>

            <div className="adherence-list">
              {report.windowAdherence.map((row) => (
                <div className="adherence-row" key={row.windowId}>
                  <span className="adherence-label">{row.label}</span>
                  <div className="adherence-track" aria-hidden="true">
                    <div
                      className="adherence-fill"
                      style={{
                        transform: `scaleX(${Math.max(0, Math.min(1, row.percent / 100))})`,
                      }}
                    />
                  </div>
                  <span className="adherence-pct mono">{row.percent}%</span>
                  <span className="adherence-sub mono">
                    {row.completedScore}/{row.scheduledCount} score
                    {row.lowCount > 0 ? ` · ${row.lowCount} low` : ''}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}

      {subTab === 'habits' && (
        <section className="inset-group">
          <div className="inset-section-head">
            <span className="panel-title">Weakest First</span>
            <span className="panel-meta mono">30-day score</span>
          </div>

          {report.habitBreakdown.map((item) => {
            const isOpen = expandedHabitId === item.habit.id;
            return (
              <div className="habit-stat-item" key={item.habit.id}>
                <button
                  type="button"
                  className="habit-stat-trigger"
                  onClick={() => {
                    triggerHaptic('light');
                    setExpandedHabitId((prev) =>
                      prev === item.habit.id ? null : item.habit.id,
                    );
                  }}
                  aria-expanded={isOpen}
                >
                  <span className="habit-icon-badge is-sm">
                    <HabitGlyph icon={resolveHabitIcon(item.habit)} size={16} />
                  </span>
                  <div className="breakdown-center">
                    <span className="breakdown-name">{item.habit.title}</span>
                    <div className="mini-progress-track" aria-hidden="true">
                      <div
                        className="mini-progress-fill"
                        style={{
                          transform: `scaleX(${Math.max(0, Math.min(1, item.percent30d / 100))})`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="habit-stat-pct mono">{item.percent30d}%</span>
                  <span className="habit-stat-streak mono">{item.streak}d</span>
                  <ChevronDownIcon
                    size={16}
                    className={`chevron-icon${isOpen ? ' is-open' : ''}`}
                  />
                </button>

                <div className={`accordion-wrap${isOpen ? ' is-open' : ''}`}>
                  <div className="accordion-inner">
                    <div className="habit-stat-detail-wrap">
                      <div className="habit-stat-detail">
                        <div className="mini-stat-box">
                          <span className="mini-stat-label">Score</span>
                          <span className="mini-stat-val mono">
                            {item.completed30d}/{item.scheduled30d}
                          </span>
                        </div>
                        <div className="mini-stat-box">
                          <span className="mini-stat-label">Done / Low</span>
                          <span className="mini-stat-val mono">
                            {item.done30d} / {item.low30d}
                          </span>
                        </div>
                        <div className="mini-stat-box">
                          <span className="mini-stat-label">Focus</span>
                          <span className="mini-stat-val mono">
                            {formatFocusTotal(item.focusMinutes30d ?? 0)}
                          </span>
                        </div>
                      </div>
                      <div className="habit-stat-footer">
                        <span className="mono muted-copy">
                          {formatCadenceLabel(item.habit.cadence)}
                        </span>
                        <button
                          type="button"
                          className="jump-day-btn"
                          onClick={() => {
                            triggerHaptic('light');
                            onEditHabit(item.habit);
                          }}
                        >
                          <EditIcon size={13} />
                          Edit Habit
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
};
