import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  ShieldCheck,
  Building2,
} from 'lucide-react';
import { useTempleStore } from '../store/useTempleStore';
import { PERMISSIONS, ROLES, SCHEMA_VERSION } from '../lib/constants';
import { exportToJSON } from '../lib/export';
import { formatDisplayDateTime } from '../lib/utils';
import { ModuleKey } from '../types';
import {
  PageHeader,
  ConfirmDialog,
  FieldLabel,
  inputClass,
  btnPrimaryClass,
  btnSecondaryClass,
} from '../components/ui';

const MODULE_LABELS: { key: ModuleKey; label: string }[] = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'services', label: 'Services' },
  { key: 'bookings', label: 'Bookings' },
  { key: 'donations', label: 'Donations' },
  { key: 'schedules', label: 'Schedules' },
  { key: 'festivals', label: 'Festivals' },
  { key: 'supplies', label: 'Supplies' },
  { key: 'reports', label: 'Reports' },
  { key: 'settings', label: 'Settings' },
];

export const SettingsPage: React.FC = () => {
  const store = useTempleStore();
  const { settings, updateSettings, branches, activeRole, setActiveRole, activityLog, restoreFromBackup, resetDemoData, pushToast } = store;

  const [profile, setProfile] = useState({ ...settings });
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(profile);
    pushToast({
      title: 'Settings saved',
      description: 'Updated profile and configuration will reflect across printouts and forms.',
      variant: 'success',
    });
  };

  const handleBackup = () => {
    exportToJSON(`leo-templeconnect-backup-v${SCHEMA_VERSION}.json`, {
      schemaVersion: store.schemaVersion,
      settings: store.settings,
      branches: store.branches,
      services: store.services,
      bookings: store.bookings,
      donations: store.donations,
      staff: store.staff,
      schedules: store.schedules,
      festivals: store.festivals,
      supplies: store.supplies,
      supplyMovements: store.supplyMovements,
      activityLog: store.activityLog,
      notifications: store.notifications,
    });
    pushToast({ title: 'Backup downloaded', variant: 'success' });
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = restoreFromBackup(String(reader.result ?? ''));
      if (!res.ok) {
        pushToast({ title: 'Restore failed', description: res.error, variant: 'error' });
      } else {
        pushToast({ title: 'Backup restored successfully', variant: 'success' });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Roles"
        description="Configure temple trust details for printouts, demo role permissions, backups, and LocalStorage reset."
      />

      {/* Business Profile */}
      <form onSubmit={handleSave} className="rounded-xl border border-[#E5D9C8] bg-white p-5 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-serif text-base font-semibold">Temple Trust Profile & Printout Header</h2>
            <p className="text-xs text-[#6E5C52] dark:text-[#B5A398]">Changes immediately update demo acknowledgement receipts and reports.</p>
          </div>
          <button type="submit" className={btnPrimaryClass}>
            <Save className="h-3.5 w-3.5" /> Save Settings
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div><FieldLabel label="Trust / Temple Name" /><input type="text" value={profile.trustName} onChange={(e) => setProfile({ ...profile, trustName: e.target.value })} className={inputClass} /></div>
          <div><FieldLabel label="Subtitle" /><input type="text" value={profile.trustSubtitle} onChange={(e) => setProfile({ ...profile, trustSubtitle: e.target.value })} className={inputClass} /></div>
          <div><FieldLabel label="Primary Email" /><input type="email" value={profile.primaryEmail} onChange={(e) => setProfile({ ...profile, primaryEmail: e.target.value })} className={inputClass} /></div>
          <div><FieldLabel label="Primary Phone" /><input type="text" value={profile.primaryPhone} onChange={(e) => setProfile({ ...profile, primaryPhone: e.target.value })} className={inputClass} /></div>
          <div className="sm:col-span-2"><FieldLabel label="Address" /><input type="text" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} className={inputClass} /></div>
          <div>
            <FieldLabel label="Date Display Format" />
            <select value={profile.dateFormat} onChange={(e) => setProfile({ ...profile, dateFormat: e.target.value as typeof profile.dateFormat })} className={inputClass}>
              <option value="dd MMM yyyy">25 Dec 2026 (dd MMM yyyy)</option>
              <option value="dd/MM/yyyy">25/12/2026 (dd/MM/yyyy)</option>
              <option value="yyyy-MM-dd">2026-12-25 (yyyy-MM-dd)</option>
            </select>
          </div>
          <div>
            <FieldLabel label="Operating Hours" />
            <input type="text" value={profile.operatingHours} onChange={(e) => setProfile({ ...profile, operatingHours: e.target.value })} className={inputClass} />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={profile.conflictWarningEnabled} onChange={(e) => setProfile({ ...profile, conflictWarningEnabled: e.target.checked })} className="h-4 w-4 accent-[#6B1D2C]" />
            Block overlapping priest/volunteer shift conflicts
          </label>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input type="checkbox" checked={profile.taxEnabled} onChange={(e) => setProfile({ ...profile, taxEnabled: e.target.checked })} className="h-4 w-4 accent-[#6B1D2C]" />
            Enable configurable demo levy on bookings
          </label>
          {profile.taxEnabled && (
            <>
              <div><FieldLabel label="Levy Label (Demo)" /><input type="text" value={profile.taxLabel} onChange={(e) => setProfile({ ...profile, taxLabel: e.target.value })} className={inputClass} /></div>
              <div><FieldLabel label="Levy Rate (%)" /><input type="number" min={0} max={30} step={0.5} value={profile.taxRatePercent} onChange={(e) => setProfile({ ...profile, taxRatePercent: Number(e.target.value) })} className={inputClass} /></div>
            </>
          )}
        </div>
      </form>

      {/* Branches */}
      <div className="rounded-xl border border-[#E5D9C8] bg-white p-5 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
        <h2 className="mb-3 flex items-center gap-2 font-serif text-base font-semibold">
          <Building2 className="h-4 w-4 text-[#C2410C]" /> Temple Branches ({branches.length})
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {branches.map((b) => (
            <div key={b.id} className="rounded-lg border border-[#EFE7DC] bg-[#FAF6EF] p-3.5 text-xs dark:border-[#342925] dark:bg-[#241C19]">
              <div className="font-mono text-[10px] font-bold text-[#9A3412]">{b.code} · {b.city}</div>
              <div className="mt-1 font-semibold">{b.name}</div>
              <div className="mt-0.5 text-[11px] text-[#6E5C52] dark:text-[#B5A398]">{b.deity}</div>
              <div className="mt-1 text-[10px] text-[#8A776C]">{b.timingSummary}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Role Permissions Matrix */}
      <div className="rounded-xl border border-[#E5D9C8] bg-white p-5 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-serif text-base font-semibold">
              <ShieldCheck className="h-4 w-4 text-[#6B1D2C] dark:text-[#FCD9A5]" /> Demo Role Permissions Matrix
            </h2>
            <p className="text-xs text-[#6E5C52] dark:text-[#B5A398]">Frontend demo visibility controls only — not production authentication or security.</p>
          </div>
          <select value={activeRole} onChange={(e) => setActiveRole(e.target.value as typeof activeRole)} className={`${inputClass} w-auto py-1.5 text-xs`}>
            {ROLES.map((r) => <option key={r.key} value={r.key}>Active: {r.label}</option>)}
          </select>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-[#E5D9C8] bg-[#FAF6EF] text-[10px] font-semibold uppercase dark:border-[#342925] dark:bg-[#191311]">
                <th className="px-3 py-2">Module</th>
                {ROLES.map((r) => (
                  <th key={r.key} className="px-3 py-2">{r.shortLabel}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EAE0] dark:divide-[#2D231F]">
              {MODULE_LABELS.map((m) => (
                <tr key={m.key}>
                  <td className="px-3 py-2 font-medium">{m.label}</td>
                  {ROLES.map((r) => (
                    <td key={r.key} className="px-3 py-2 text-[#6E5C52] dark:text-[#B5A398]">
                      {(PERMISSIONS[r.key][m.key] ?? []).join(', ')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Backup / Restore / Reset */}
      <div className="rounded-xl border border-[#E5D9C8] bg-white p-5 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
        <h2 className="mb-1 font-serif text-base font-semibold">Local Data Management</h2>
        <p className="mb-4 text-xs text-[#6E5C52] dark:text-[#B5A398]">All data persists in your browser LocalStorage (Schema v{SCHEMA_VERSION}).</p>
        <div className="flex flex-wrap gap-2.5">
          <button type="button" onClick={handleBackup} className={btnSecondaryClass}>
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </button>
          <label className={`${btnSecondaryClass} cursor-pointer`}>
            <Upload className="h-3.5 w-3.5" /> Restore JSON Backup
            <input type="file" accept="application/json" onChange={handleRestoreFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
        </div>
      </div>

      {/* Recent Activity Audit Log */}
      <div className="rounded-xl border border-[#E5D9C8] bg-white p-5 shadow-xs dark:border-[#342925] dark:bg-[#1E1715]">
        <h2 className="mb-3 font-serif text-base font-semibold">Activity History ({activityLog.length})</h2>
        <div className="max-h-64 overflow-y-auto divide-y divide-[#F2EAE0] text-xs dark:divide-[#2D231F]">
          {activityLog.slice(0, 20).map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div>
                <span className="font-semibold text-[#6B1D2C] dark:text-[#FCD9A5]">{l.entityRef}</span> · {l.action} — {l.summary}
              </div>
              <div className="text-[10px] text-[#8A776C]">
                {l.actor} · {formatDisplayDateTime(l.timestamp, settings.dateFormat)}
              </div>
            </div>
          ))}
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="Reset Demo Data"
        message="This will erase any changes saved in LocalStorage and restore the initial fictional Tamil Nadu temple seed dataset."
        confirmLabel="Reset to Seed Data"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoData();
          setConfirmReset(false);
        }}
      />
    </div>
  );
};
