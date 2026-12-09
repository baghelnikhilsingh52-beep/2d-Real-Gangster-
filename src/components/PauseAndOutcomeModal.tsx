import React from 'react';
import { GraphicsQuality, PedestrianDensity, WeatherType } from '../game/types';

interface PauseModalProps {
  graphics: GraphicsQuality;
  pedestrianDensity: PedestrianDensity;
  weather: WeatherType;
  hour: number;
  day: number;
  cash: number;
  completedJobs: number;
  completedMissions: number;
  buildingsCollapsed?: number;
  onResume: () => void;
  onSelectGraphics: (q: GraphicsQuality) => void;
  onSelectPedestrianDensity: (d: PedestrianDensity) => void;
  onSelectWeather: (w: WeatherType) => void;
  onSkipTime: (deltaHours: number) => void;
  onSaveGame: () => void;
  onTriggerPoliceDrill: () => void;
  onRebuildCity?: () => void;
  onOpenQaDiagnostics?: () => void;
  onQuitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  graphics,
  pedestrianDensity,
  weather,
  day,
  cash,
  completedJobs,
  completedMissions,
  buildingsCollapsed = 0,
  onResume,
  onSelectGraphics,
  onSelectPedestrianDensity,
  onSelectWeather,
  onSkipTime,
  onSaveGame,
  onTriggerPoliceDrill,
  onRebuildCity,
  onOpenQaDiagnostics,
  onQuitToTitle,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0907]/80">
      <div
        role="dialog"
        aria-label="Pause Menu"
        className="w-full max-w-md rounded-2xl bg-[#1a130e] border border-[#e8b86d]/45 shadow-2xl p-5 text-[#fff6ea]"
      >
        <div className="flex items-center justify-between mb-4 gap-2">
          <h2 className="font-display font-bold text-2xl tracking-wider uppercase text-[#fbbf24]">
            Paused
          </h2>
          <span className="text-[11px] text-[#d6b68d] tabular-nums text-right">
            Day {day} · ₹{cash.toLocaleString('en-IN')} · {completedJobs}J / {completedMissions}M
          </span>
        </div>

        {/* Mobile Graphics Setting */}
        <div className="mb-3">
          <div className="text-xs uppercase tracking-wider text-[#d6b68d] mb-1.5">
            Mobile Graphics Quality
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => onSelectGraphics(q)}
                className={`py-2 rounded-lg text-xs font-bold uppercase border cursor-pointer ${
                  graphics === q
                    ? 'bg-[#d97706] text-[#140d08] border-[#fde68a]'
                    : 'bg-[#261c15] text-[#e8d5bd] border-[#e8b86d]/30'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Mobile Pedestrian Density */}
        <div className="mb-4">
          <div className="text-xs uppercase tracking-wider text-[#d6b68d] mb-1.5">
            Pedestrian Density (Mobile FPS)
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['low', 'medium', 'high'] as PedestrianDensity[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => onSelectPedestrianDensity(d)}
                className={`py-1.5 rounded-lg text-xs font-bold uppercase border cursor-pointer ${
                  pedestrianDensity === d
                    ? 'bg-[#0f766e] text-white border-[#5eead4]'
                    : 'bg-[#261c15] text-[#e8d5bd] border-[#e8b86d]/30'
                }`}
              >
                {d === 'low' ? 'Low (12)' : d === 'medium' ? 'Med (22)' : 'High (32)'}
              </button>
            ))}
          </div>
        </div>

        {/* Weather & Time Controls */}
        <div className="mb-4">
          <div className="text-xs uppercase tracking-wider text-[#d6b68d] mb-1.5">
            Indrapur Weather & Time
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2">
            {(['clear', 'rain', 'fog', 'thunderstorm'] as WeatherType[]).map((w) => (
              <button
                key={w}
                type="button"
                onClick={() => onSelectWeather(w)}
                className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize border cursor-pointer ${
                  weather === w
                    ? 'bg-[#0f766e] text-white border-[#5eead4]'
                    : 'bg-[#261c15] text-[#e8d5bd] border-[#e8b86d]/25'
                }`}
              >
                {w === 'thunderstorm' ? 'Storm' : w}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onSkipTime(3)}
              className="py-1.5 rounded-lg bg-[#261c15] border border-[#e8b86d]/30 text-xs text-[#f5e6d3] cursor-pointer"
            >
              +3 Hours
            </button>
            <button
              type="button"
              onClick={() => onSkipTime(6)}
              className="py-1.5 rounded-lg bg-[#261c15] border border-[#e8b86d]/30 text-xs text-[#f5e6d3] cursor-pointer"
            >
              +6 Hours
            </button>
            <button
              type="button"
              onClick={onTriggerPoliceDrill}
              className="py-1.5 rounded-lg bg-[#3b1a1a] border border-[#fca5a5]/35 text-xs text-[#fca5a5] cursor-pointer"
            >
              Police Alert
            </button>
          </div>
        </div>

        {buildingsCollapsed > 0 && onRebuildCity && (
          <button
            type="button"
            onClick={onRebuildCity}
            className="w-full mb-3 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white font-bold text-xs uppercase tracking-wider cursor-pointer"
          >
            Rebuild {buildingsCollapsed} Collapsed Indrapur Structures
          </button>
        )}

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 rounded-xl bg-[#d97706] hover:bg-[#ea8a12] text-[#140d08] font-display font-bold uppercase tracking-wider cursor-pointer"
          >
            Resume Indrapur
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onSaveGame}
              className="py-2.5 rounded-xl bg-[#261c15] border border-[#e8b86d]/40 text-xs font-semibold uppercase tracking-wide text-[#fbbf24] cursor-pointer"
            >
              Save Progress
            </button>
            <button
              type="button"
              onClick={onQuitToTitle}
              className="py-2.5 rounded-xl bg-[#261c15] border border-[#e8b86d]/30 text-xs font-semibold uppercase tracking-wide text-[#e8d5bd] cursor-pointer"
            >
              Title Screen
            </button>
          </div>
          {onOpenQaDiagnostics && (
            <button
              type="button"
              onClick={onOpenQaDiagnostics}
              className="w-full py-2 rounded-xl bg-[#132030] hover:bg-[#1b2e44] border border-sky-400/40 text-xs font-semibold uppercase tracking-wider text-sky-300 cursor-pointer"
            >
              Engine QA Diagnostics [F9]
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

interface OutcomeModalProps {
  kind: 'arrest' | 'knockout';
  title: string;
  subtitle: string;
  finePaid: number;
  bailCost?: number;
  politicalDiscountApplied?: boolean;
  cashRemaining: number;
  completedJobs: number;
  onContinue: () => void;
  onPayBail?: () => void;
  onServeTime?: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  kind,
  title,
  subtitle,
  finePaid,
  bailCost = finePaid,
  politicalDiscountApplied = false,
  cashRemaining,
  completedJobs,
  onContinue,
  onPayBail,
  onServeTime,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0907]/85">
      <div
        role="dialog"
        aria-label={title}
        className="w-full max-w-md rounded-2xl bg-[#1a130e] border border-[#e8b86d]/50 shadow-2xl p-6 text-center"
      >
        <div className="text-[11px] font-bold uppercase tracking-widest text-amber-400/90 mb-1">
          {kind === 'arrest' ? 'KOTWALI JUSTICE & BAIL SYSTEM' : 'INDRAPUR CIVIL HOSPITAL'}
        </div>
        <h2 className="font-display font-bold text-3xl uppercase tracking-wider text-[#fbbf24] mb-1">
          {title}
        </h2>
        <p className="text-sm text-[#e3cba9] mb-4">{subtitle}</p>

        {politicalDiscountApplied && kind === 'arrest' && (
          <div className="mb-4 px-3 py-1.5 rounded-lg bg-emerald-950/80 border border-emerald-500/40 text-xs text-emerald-300 font-semibold">
            Political Influence & Commissioner Discount Applied to Bail!
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 mb-5">
          <div className="rounded-lg bg-[#261c15] p-2.5 border border-[#e8b86d]/25">
            <div className="text-[10px] uppercase text-[#d6b68d]">
              {kind === 'arrest' ? 'Bail Amount' : 'Medical Fee'}
            </div>
            <div className="font-display font-bold text-base text-[#fca5a5] tabular-nums">
              ₹{(kind === 'arrest' ? bailCost : finePaid).toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-lg bg-[#261c15] p-2.5 border border-[#e8b86d]/25">
            <div className="text-[10px] uppercase text-[#d6b68d]">Cash Left</div>
            <div className="font-display font-bold text-base text-[#fbbf24] tabular-nums">
              ₹{cashRemaining.toLocaleString('en-IN')}
            </div>
          </div>
          <div className="rounded-lg bg-[#261c15] p-2.5 border border-[#e8b86d]/25">
            <div className="text-[10px] uppercase text-[#d6b68d]">Jobs Done</div>
            <div className="font-display font-bold text-base text-[#fff6ea] tabular-nums">
              {completedJobs}
            </div>
          </div>
        </div>

        {kind === 'arrest' && onPayBail && onServeTime ? (
          <div className="flex flex-col gap-2">
            <button
              type="button"
              data-start="true"
              onClick={onPayBail}
              className="w-full py-3 rounded-xl bg-[#d97706] hover:bg-[#ea8a12] text-[#140d08] font-display font-bold uppercase tracking-wider cursor-pointer"
            >
              Post Bail Immediately (₹{bailCost.toLocaleString('en-IN')})
            </button>
            <button
              type="button"
              onClick={onServeTime}
              className="w-full py-2.5 rounded-xl bg-[#261c15] hover:bg-[#33251c] border border-[#e8b86d]/40 text-xs font-bold uppercase tracking-wider text-[#f5e6d3] cursor-pointer"
            >
              Serve Sentence (+6 Hours · 50% Reduced Fine)
            </button>
          </div>
        ) : (
          <button
            type="button"
            data-start="true"
            onClick={onContinue}
            className="w-full py-3 rounded-xl bg-[#d97706] hover:bg-[#ea8a12] text-[#140d08] font-display font-bold uppercase tracking-wider cursor-pointer"
          >
            {kind === 'knockout' ? 'Discharge & Return to Indrapur' : 'Back on the Streets'}
          </button>
        )}
      </div>
    </div>
  );
};
