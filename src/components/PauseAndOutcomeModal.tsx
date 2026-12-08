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
  onResume: () => void;
  onSelectGraphics: (q: GraphicsQuality) => void;
  onSelectPedestrianDensity: (d: PedestrianDensity) => void;
  onSelectWeather: (w: WeatherType) => void;
  onSkipTime: (deltaHours: number) => void;
  onSaveGame: () => void;
  onTriggerPoliceDrill: () => void;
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
  onResume,
  onSelectGraphics,
  onSelectPedestrianDensity,
  onSelectWeather,
  onSkipTime,
  onSaveGame,
  onTriggerPoliceDrill,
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
        </div>
      </div>
    </div>
  );
};

interface OutcomeModalProps {
  title: string;
  subtitle: string;
  finePaid: number;
  cashRemaining: number;
  completedJobs: number;
  onContinue: () => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  title,
  subtitle,
  finePaid,
  cashRemaining,
  completedJobs,
  onContinue,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-[#0d0907]/85">
      <div
        role="dialog"
        aria-label={title}
        className="w-full max-w-md rounded-2xl bg-[#1a130e] border border-[#e8b86d]/50 shadow-2xl p-6 text-center"
      >
        <h2 className="font-display font-bold text-3xl uppercase tracking-wider text-[#fbbf24] mb-1">
          {title}
        </h2>
        <p className="text-sm text-[#e3cba9] mb-5">{subtitle}</p>

        <div className="grid grid-cols-3 gap-2 mb-6">
          <div className="rounded-lg bg-[#261c15] p-2.5 border border-[#e8b86d]/25">
            <div className="text-[10px] uppercase text-[#d6b68d]">Fine / Fee</div>
            <div className="font-display font-bold text-base text-[#fca5a5] tabular-nums">
              ₹{finePaid}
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

        <button
          type="button"
          data-start="true"
          onClick={onContinue}
          className="w-full py-3 rounded-xl bg-[#d97706] hover:bg-[#ea8a12] text-[#140d08] font-display font-bold uppercase tracking-wider cursor-pointer"
        >
          Back on the Streets
        </button>
      </div>
    </div>
  );
};
