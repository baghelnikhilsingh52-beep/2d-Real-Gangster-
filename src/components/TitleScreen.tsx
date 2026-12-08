import React from 'react';
import { GraphicsQuality } from '../game/types';

interface TitleScreenProps {
  hasSavedGame: boolean;
  savedDay: number;
  savedCash: number;
  graphics: GraphicsQuality;
  onSelectGraphics: (q: GraphicsQuality) => void;
  onStartGame: (fresh: boolean) => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  hasSavedGame,
  savedDay,
  savedCash,
  graphics,
  onSelectGraphics,
  onStartGame,
}) => {
  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between p-5 sm:p-10 pointer-events-none"
      style={{
        background:
          'linear-gradient(100deg, rgba(16,11,8,0.78) 0%, rgba(16,11,8,0.44) 36%, rgba(16,11,8,0.05) 64%, rgba(16,11,8,0.0) 100%)',
      }}
    >
      <div className="flex items-start justify-between">
        <div className="pointer-events-auto flex items-center gap-2">
          {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => onSelectGraphics(q)}
              aria-label={`Set graphics quality to ${q}`}
              className={`px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded border cursor-pointer transition-colors ${
                graphics === q
                  ? 'bg-[#d97706] text-[#120d0a] border-[#fbbf24]'
                  : 'bg-[#1a120d]/90 text-[#e8d7c3] border-[#e8b86d]/30 hover:border-[#fbbf24]/70'
              }`}
            >
              {q} GFX
            </button>
          ))}
        </div>
      </div>

      {/* Asymmetric Left-Third Bespoke SVG Title Emblem + CTA over negative space */}
      <div className="max-w-md my-auto pointer-events-auto">
        <svg
          viewBox="0 0 460 156"
          className="w-full max-w-[420px] h-auto mb-5"
          role="img"
          aria-label="Real World Gangster: Indrapur Edition"
        >
          {/* Heritage Brass Arch Crest */}
          <path
            d="M12 18 L52 18 L66 6 L160 6 L174 18 L448 18"
            fill="none"
            stroke="#f59e0b"
            strokeWidth="2.5"
          />
          <polygon points="113,2 121,10 113,18 105,10" fill="#fbbf24" />
          <text
            x="12"
            y="68"
            fill="#fff6ea"
            stroke="#160f0a"
            strokeWidth="6"
            paintOrder="stroke fill"
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontSize: '46px',
              fontWeight: 700,
              letterSpacing: '0.04em',
            }}
          >
            REAL WORLD
          </text>
          <text
            x="12"
            y="118"
            fill="#f59e0b"
            stroke="#160f0a"
            strokeWidth="6"
            paintOrder="stroke fill"
            style={{
              fontFamily: "'Chakra Petch', sans-serif",
              fontSize: '52px',
              fontWeight: 700,
              letterSpacing: '0.05em',
            }}
          >
            GANGSTER
          </text>
          <path
            d="M12 134 L318 134 L330 144 L448 144"
            fill="none"
            stroke="#d97706"
            strokeWidth="2"
          />
          <text
            x="14"
            y="151"
            fill="#e8d2b4"
            style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.26em',
            }}
          >
            INDRAPUR · 3D INDIAN OPEN WORLD
          </text>
        </svg>

        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            data-start="true"
            onClick={() => onStartGame(false)}
            className="px-7 py-3.5 rounded-lg bg-[#d97706] hover:bg-[#ea8a12] active:scale-[0.98] text-[#140d08] font-display font-bold text-lg tracking-wider uppercase shadow-lg border border-[#fde68a]/60 cursor-pointer"
          >
            {hasSavedGame ? `Continue · Day ${savedDay}` : 'Enter Indrapur'}
          </button>

          {hasSavedGame && (
            <button
              type="button"
              onClick={() => onStartGame(true)}
              className="px-5 py-3.5 rounded-lg bg-[#201610]/90 hover:bg-[#2c1f16] text-[#f5e6d3] font-display font-semibold text-sm tracking-wider uppercase border border-[#e8b86d]/40 cursor-pointer"
            >
              New Life
            </button>
          )}
        </div>

        {hasSavedGame && (
          <p className="mt-3 text-xs text-[#e3cba9] tabular-nums">
            Saved Wallet: ₹{savedCash.toLocaleString('en-IN')} · Rajwada Chowk
          </p>
        )}
      </div>

      {/* Single Flat Control-Hint Line */}
      <div className="text-center sm:text-left text-xs text-[#f2dfc6]/90 tracking-wide">
        WASD / Touch Joystick Move · Drag Look · Space Jump · F Drive Vehicle · E Interact · Tab Smartphone · P Pause
      </div>
    </div>
  );
};
