import React, { useRef, useState } from 'react';
import { formatFocusTotal, getTotalFocusMinutes } from '../logic/stats';
import {
  isNativeCapacitor,
  sendTestNotification,
  triggerHaptic,
} from '../native/bridge';
import { exportStateToJson, importStateFromJson } from '../save/storage';
import type { HabitStoreState, ScheduleSettings } from '../types';
import {
  BellIcon,
  CloseIcon,
  CopyIcon,
  DownloadIcon,
  ResetIcon,
  ShareIcon,
  UploadIcon,
} from './icons';
import { IosSwitch } from './IosControls';

interface SettingsSheetProps {
  state: HabitStoreState;
  onUpdateSchedule: (next: ScheduleSettings) => void;
  onReplaceState: (next: HabitStoreState) => void;
  onResetDefaults: () => void;
  onToast: (message: string) => void;
  onClose: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  state,
  onUpdateSchedule,
  onReplaceState,
  onResetDefaults,
  onToast,
  onClose,
}) => {
  const [confirmReset, setConfirmReset] = useState(false);
  const [pasteMode, setPasteMode] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isNative = isNativeCapacitor();
  const focusTotal = getTotalFocusMinutes(state.logs);
  const loggedDays = Object.keys(state.logs).length;

  const handleTestAlert = async () => {
    triggerHaptic('light');
    const res = await sendTestNotification();
    if (res.ok) {
      setFeedback(
        res.mode === 'native'
          ? 'Test notification scheduled (fires in 2s).'
          : 'Browser notification sent.',
      );
    } else if (res.mode === 'denied') {
      setFeedback('Notification permission denied in Android settings.');
    } else {
      setFeedback('Notifications unavailable in this preview.');
    }
  };

  const handleCopyJson = async () => {
    const json = exportStateToJson(state);
    try {
      await navigator.clipboard.writeText(json);
      triggerHaptic('success');
      setFeedback('Backup JSON copied to clipboard.');
      onToast('Backup copied');
    } catch {
      setPasteMode(true);
      setPasteText(json);
      setFeedback('Clipboard blocked — copy from the box below.');
    }
  };

  const handleShareJson = async () => {
    const json = exportStateToJson(state);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Habit OS Backup',
          text: json,
        });
        triggerHaptic('success');
        setFeedback('Shared backup JSON.');
        return;
      } catch {
        // User canceled share or unsupported payload — fall back to download.
      }
    }
    handleDownloadJson();
  };

  const handleDownloadJson = () => {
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
      setFeedback('Downloaded JSON backup.');
    } catch {
      setFeedback('Download blocked — use Copy JSON instead.');
    }
  };

  const applyImportedJson = (text: string) => {
    const result = importStateFromJson(text);
    if (!result.ok) {
      setFeedback(`Import failed: ${result.error}`);
      return;
    }
    onReplaceState(result.state);
    triggerHaptic('success');
    onToast(
      `Restored ${result.state.habits.length} habits · ${
        Object.keys(result.state.logs).length
      } days`,
    );
    onClose();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      applyImportedJson(await file.text());
    } catch {
      setFeedback('Could not read JSON file.');
    }
  };

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and backup"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="sheet-panel">
        <div className="sheet-handle" aria-hidden="true" />
        <div className="panel-head">
          <span className="sheet-title">Settings</span>
          <button
            type="button"
            className="round-chrome-btn"
            onClick={onClose}
            aria-label="Close settings"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="settings-stat-grid">
          <div className="settings-mini-card">
            <span className="stat-label">Mode</span>
            <span className="settings-mini-val mono">
              {isNative ? 'APK' : 'WEB'}
            </span>
          </div>
          <div className="settings-mini-card">
            <span className="stat-label">Schema</span>
            <span className="settings-mini-val mono">v{state.schemaVersion}</span>
          </div>
          <div className="settings-mini-card">
            <span className="stat-label">Days</span>
            <span className="settings-mini-val mono">{loggedDays}</span>
          </div>
          <div className="settings-mini-card">
            <span className="stat-label">Focus</span>
            <span className="settings-mini-val mono">
              {formatFocusTotal(focusTotal)}
            </span>
          </div>
        </div>

        {feedback && <div className="status-banner">{feedback}</div>}

        <div className="inset-group">
          <div className="switch-row">
            <div>
              <div className="switch-row-title">Daily Reminders</div>
              <div className="switch-row-sub">
                Block start &amp; custom habit alerts
              </div>
            </div>
            <IosSwitch
              checked={state.schedule.notificationsEnabled}
              onChange={(next) =>
                onUpdateSchedule({
                  ...state.schedule,
                  notificationsEnabled: next,
                })
              }
              ariaLabel="Daily reminders"
            />
          </div>
          <button
            type="button"
            className="inset-action-row"
            onClick={() => void handleTestAlert()}
          >
            <BellIcon size={16} />
            <span>Send Test Notification</span>
          </button>
        </div>

        <div className="field-group">
          <span className="field-label">Backup &amp; Restore</span>
          <div className="data-actions-grid">
            <button type="button" className="btn-secondary" onClick={() => void handleShareJson()}>
              <ShareIcon size={15} />
              Share
            </button>
            <button type="button" className="btn-secondary" onClick={() => void handleCopyJson()}>
              <CopyIcon size={15} />
              Copy JSON
            </button>
            <button type="button" className="btn-secondary" onClick={handleDownloadJson}>
              <DownloadIcon size={15} />
              Save File
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon size={15} />
              Import File
            </button>
          </div>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => setPasteMode((prev) => !prev)}
          >
            {pasteMode ? 'Hide Paste Box' : 'Paste Backup JSON'}
          </button>

          {pasteMode && (
            <div className="field-group">
              <textarea
                className="field-textarea mono"
                style={{ minHeight: 110, fontSize: 11.5 }}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder='{"schemaVersion": 2, ...}'
              />
              <button
                type="button"
                className="btn-primary"
                onClick={() => applyImportedJson(pasteText)}
              >
                Restore from Text
              </button>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          onChange={(e) => void handleFileChange(e)}
        />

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
            <span className="confirm-copy">
              Restore the 15 default habits, default schedule, and clear logs?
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
                  onToast('Reset to defaults');
                  onClose();
                }}
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
