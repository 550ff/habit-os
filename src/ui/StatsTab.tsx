import React, { useMemo, useState } from 'react';
import { formatCadenceLabel, formatDisplayDate } from '../logic/habits';
import { buildDetailedStatsReport } from '../logic/stats';
import { triggerHaptic } from '../native/bridge';
import type { Habit, LogsByDate } from '../types';
import { ChevronDownIcon } from './icons';

interface StatsTabProps {
  habits: Habit[];
  logs: LogsByDate;
  asOfDateKey: string;
}

const WEEKDAY_ROWS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const StatsTab: React.FC<StatsTabProps> = ({
  habits,
  logs,
  asOfDateKey,
}) => {
  const report = useMemo(
    () => buildDetailedStatsReport(habits, logs, asOfDateKey),
    [habits, logs, asOfDateKey],
  );

  const [selectedCellKey, setSelectedCellKey] = useState<string>(asOfDateKey);
  const [expandedHabitId, setExpandedHabitId] = useState<string | null>(null);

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
      {/* Core Streaks & Lifetime Totals */}
      <div className="stats-grid-2">
        <div className="stat-card">
          <span className="stat-label">Current Streak</span>
          <span className="stat-value">{report.currentStreak}d</span>
          <span className="stat-sub">Low-energy protects streak</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Best Streak</span>
          <span className="stat-value">{report.bestStreak}d</span>
          <span className="stat-sub">All-time scheduled days</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Logged</span>
          <span className="stat-value is-sm">{report.totalCompletions}</span>
          <span className="stat-sub">Done + low completions</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Active Days</span>
          <span className="stat-value is-sm">{report.activeDays}</span>
          <span className="stat-sub">Days with 1+ check-in</span>
        </div>
      </div>

      {/* Consistency Strip with 7d vs prev 7d Delta */}
      <div className="stats-grid-3">
        <div className="stat-card">
          <span className="stat-label">Today</span>
          <span className="stat-value is-sm">{report.todayPercent}%</span>
        </div>
        <div className="stat-card">
          <div className="stat-card-top">
            <span className="stat-label">7-Day</span>
            <span
              className={`delta-chip${
                report.weekDelta > 0 ? ' is-positive' : ''
              }`}
              aria-label={`7-day change versus previous 7 days: ${deltaLabel}`}
            >
              {deltaLabel}
            </span>
          </div>
          <span className="stat-value is-sm">{report.weekPercent}%</span>
          <span className="stat-sub mono">vs {report.prevWeekPercent}%</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">30-Day</span>
          <span className="stat-value is-sm">{report.monthPercent}%</span>
        </div>
      </div>

      {/* True Weekday-Aligned Mon–Sun 12-Week Heatmap */}
      <section className="card-panel">
        <div className="panel-head">
          <span className="panel-title">12-Week Heatmap</span>
          <span className="panel-meta">Mon–Sun</span>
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

        <div className="heatmap-footer">
          <span className="mono">
            {selectedCell
              ? `${formatDisplayDate(selectedCell.dateKey)} · ${selectedCell.percent}%`
              : ''}
          </span>
          <div className="heatmap-legend" aria-hidden="true">
            <span>Less</span>
            <span className="legend-swatch" style={{ background: '#141414' }} />
            <span className="legend-swatch" style={{ background: '#4a4a4a' }} />
            <span className="legend-swatch" style={{ background: '#a3a3a3' }} />
            <span className="legend-swatch" style={{ background: '#ffffff' }} />
            <span>More</span>
          </div>
        </div>
      </section>

      {/* Window Adherence Breakdown */}
      <section className="card-panel">
        <div className="panel-head">
          <span className="panel-title">Window Adherence</span>
          <span className="panel-meta">30 days</span>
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
              <span className="adherence-pct">{row.percent}%</span>
              <span className="adherence-sub">
                {row.completedScore}/{row.scheduledCount} score
                {row.lowCount > 0 ? ` · ${row.lowCount} low` : ''}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Per-Habit Breakdown sorted weakest consistency first */}
      <section className="card-panel">
        <div className="panel-head">
          <span className="panel-title">Focus Breakdown</span>
          <span className="panel-meta">Weakest first · 30d</span>
        </div>

        <div className="breakdown-list">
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
                  <span className="breakdown-name">{item.habit.title}</span>
                  <span className="habit-stat-pct">{item.percent30d}%</span>
                  <span className="habit-stat-streak">{item.streak}d</span>
                  <ChevronDownIcon
                    size={15}
                    className={`chevron-icon${isOpen ? ' is-open' : ''}`}
                  />
                </button>

                {isOpen && (
                  <div className="habit-stat-detail">
                    <div className="mini-stat-box">
                      <span className="mini-stat-label">30d Score</span>
                      <span className="mini-stat-val">
                        {item.completed30d}/{item.scheduled30d}
                      </span>
                    </div>
                    <div className="mini-stat-box">
                      <span className="mini-stat-label">Done / Low</span>
                      <span className="mini-stat-val">
                        {item.done30d} / {item.low30d}
                      </span>
                    </div>
                    <div className="mini-stat-box">
                      <span className="mini-stat-label">Cadence</span>
                      <span
                        className="mini-stat-val"
                        style={{ fontSize: 10.5, lineHeight: 1.25 }}
                      >
                        {formatCadenceLabel(item.habit.cadence)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
