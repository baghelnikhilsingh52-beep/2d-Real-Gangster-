import React, { useState } from 'react';
import { QaCategory, QaDiagnosticReport } from '../game/types';

interface QaDiagnosticModalProps {
  report: QaDiagnosticReport;
  repairStatus: string | null;
  onRerun: () => void;
  onAutoRepair: () => void;
  onClose: () => void;
}

const CATEGORY_LABELS: { id: 'all' | QaCategory; label: string }[] = [
  { id: 'all', label: 'All Tests' },
  { id: 'interiors', label: 'Interiors' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'collision', label: 'Collision' },
  { id: 'physics', label: 'Physics' },
  { id: 'water', label: 'Water' },
  { id: 'npc_ai', label: 'NPC & AI' },
  { id: 'performance', label: 'Perf' },
  { id: 'compatibility', label: 'Compat' },
];

export const QaDiagnosticModal: React.FC<QaDiagnosticModalProps> = ({
  report,
  repairStatus,
  onRerun,
  onAutoRepair,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | QaCategory>('all');

  const visibleChecks =
    filter === 'all' ? report.checks : report.checks.filter((c) => c.category === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#090d14]/88">
      <div
        role="dialog"
        aria-label="Automated Engine QA Diagnostics"
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-[#111827] border border-[#38bdf8]/40 shadow-2xl text-[#f8fafc] overflow-hidden"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[#0f172a] border-b border-slate-700/80">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-sky-400">
              REAL WORLD GANGSTER · ENGINE QA &amp; BUG DETECTOR [F9]
            </div>
            <h2 className="font-display font-bold text-xl tracking-wide uppercase text-white">
              System Integrity &amp; Automated Test Suite
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRerun}
              className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
            >
              Re-Run Suite
            </button>
            <button
              type="button"
              onClick={onAutoRepair}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
            >
              Safe Auto-Repair
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close QA Diagnostics"
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold uppercase text-slate-200 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 px-5 py-3 bg-[#0b1220] border-b border-slate-800">
          <div className="rounded-lg bg-slate-900 border border-slate-700/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Passed / Total</div>
            <div className="font-display font-bold text-xl text-emerald-400 tabular-nums">
              {report.passedCount} / {report.totalChecks}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-700/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Detected Bugs</div>
            <div
              className={`font-display font-bold text-xl tabular-nums ${
                report.failedCount === 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {report.failedCount}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-700/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Critical Errors</div>
            <div
              className={`font-display font-bold text-xl tabular-nums ${
                report.criticalBugCount === 0 ? 'text-emerald-400' : 'text-rose-500'
              }`}
            >
              {report.criticalBugCount}
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-700/80 p-2.5">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Draw Calls / FPS</div>
            <div className="font-display font-bold text-lg text-sky-300 tabular-nums">
              {report.rendererInfo.drawCalls} · {report.rendererInfo.fpsEstimate} FPS
            </div>
          </div>
          <div className="rounded-lg bg-slate-900 border border-slate-700/80 p-2.5 col-span-2 sm:col-span-1">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Active Colliders</div>
            <div className="font-display font-bold text-sm text-amber-300 tabular-nums">
              {report.rendererInfo.activeColliders}B · {report.rendererInfo.activeRocks}R ·{' '}
              {report.rendererInfo.activeTrees}T
            </div>
          </div>
        </div>

        {/* Live Telemetry & Repair Notice */}
        <div className="px-5 py-2 bg-slate-900/80 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
          <div className="tabular-nums">
            Geometries: <strong>{report.rendererInfo.geometries}</strong> · Textures:{' '}
            <strong>{report.rendererInfo.textures}</strong> · Triangles:{' '}
            <strong>{report.rendererInfo.triangles.toLocaleString()}</strong> · Chunks:{' '}
            <strong>{report.rendererInfo.activeChunks}</strong> · NPCs:{' '}
            <strong>{report.rendererInfo.activeNpcs}</strong> · Vehicles:{' '}
            <strong>{report.rendererInfo.activeVehicles}</strong>
          </div>
          <div className="text-slate-400 tabular-nums">Checked: {report.timestamp}</div>
        </div>

        {repairStatus && (
          <div className="mx-5 mt-2.5 px-3 py-2 rounded-lg bg-emerald-950 border border-emerald-500/40 text-xs text-emerald-200 font-medium">
            {repairStatus}
          </div>
        )}

        {/* Category Filters */}
        <div className="flex flex-wrap gap-1.5 px-5 py-2.5 border-b border-slate-800">
          {CATEGORY_LABELS.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setFilter(cat.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wide border cursor-pointer ${
                filter === cat.id
                  ? 'bg-sky-600 text-white border-sky-400'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Test Checklist */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {visibleChecks.map((chk) => (
            <div
              key={chk.id}
              className={`rounded-xl border p-3 ${
                chk.passed
                  ? 'bg-slate-900/90 border-emerald-700/45'
                  : 'bg-rose-950/50 border-rose-500/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      chk.passed
                        ? 'bg-emerald-900/90 text-emerald-200 border border-emerald-500/40'
                        : 'bg-rose-900 text-rose-100 border border-rose-400/50'
                    }`}
                  >
                    {chk.passed ? 'PASS' : 'FAIL'}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-sky-300">{chk.code}</span>
                  <span className="font-semibold text-sm text-white">{chk.title}</span>
                </div>
                <span className="text-[10px] uppercase tracking-wider text-slate-400 font-mono">
                  {chk.category} · {chk.severity}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{chk.summary}</p>
              {chk.metrics && (
                <div className="mt-1 text-[11px] font-mono text-slate-400">{chk.metrics}</div>
              )}
              {!chk.passed && chk.rootCause && (
                <div className="mt-2 pt-2 border-t border-rose-500/30 text-xs text-rose-200 space-y-0.5">
                  <div>
                    <strong>Root Cause:</strong> {chk.rootCause}
                  </div>
                  {chk.recommendedFix && (
                    <div>
                      <strong>Fix:</strong> {chk.recommendedFix}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
