import React, { useState } from 'react';
import { ChevronRight, Film, ShieldAlert, Sparkles, X } from 'lucide-react';
import { CutsceneSlide } from '../game/types';

interface StoryCutsceneModalProps {
  title: string;
  subtitle?: string;
  slides: CutsceneSlide[];
  onFinish: () => void;
}

export const StoryCutsceneModal: React.FC<StoryCutsceneModalProps> = ({
  title,
  subtitle,
  slides,
  onFinish,
}) => {
  const [index, setIndex] = useState(0);
  const current = slides[index] || slides[0];
  if (!current) return null;

  const isLast = index >= slides.length - 1;
  const isFictionalMoon = Boolean(current.fictionalTag);
  const isAlien = !isFictionalMoon && (current.accentColor === '#22d3ee' || current.accentColor === '#38bdf8' || current.accentColor === '#34d399' || current.accentColor === '#a78bfa');

  const moodStyle = isFictionalMoon
    ? 'border-amber-400/75 bg-[#1a140d]'
    : isAlien
      ? 'border-cyan-400/70 bg-[#081523]'
      : 'border-red-500/70 bg-[#1a0d0e]';

  const badgeStyle = isFictionalMoon
    ? 'bg-amber-500/20 text-amber-300 border-amber-400/50'
    : isAlien
      ? 'bg-cyan-500/20 text-cyan-300 border-cyan-400/50'
      : 'bg-red-500/20 text-red-300 border-red-400/50';

  return (
    <div
      data-testid="story-cutscene-modal"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-3 sm:p-6"
    >
      <div
        role="dialog"
        aria-label={title}
        className={`w-full max-w-2xl rounded-2xl border-2 shadow-2xl overflow-hidden text-stone-100 ${moodStyle}`}
      >
        {/* Top Letterbox Cinema Header */}
        <div className="px-5 py-3.5 bg-black/65 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className={`p-2 rounded-lg border ${badgeStyle}`}>
              {isAlien ? (
                <Sparkles className="w-4 h-4" />
              ) : isFictionalMoon ? (
                <Film className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                {current.fictionalTag
                  ? current.fictionalTag
                  : isAlien
                    ? 'Alien Research Campaign Briefing'
                    : 'Classified Story Cutscene'}
              </div>
              <h2 className="text-sm sm:text-base font-extrabold text-white truncate">{title}</h2>
              {subtitle && <div className="text-[11px] text-stone-400 truncate">{subtitle}</div>}
            </div>
          </div>
          <button
            type="button"
            data-testid="cutscene-skip-btn"
            onClick={onFinish}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-xs font-bold text-stone-200 cursor-pointer shrink-0"
          >
            Skip
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Cinematic Visual Frame */}
        <div className="px-6 py-6 sm:py-8 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={`px-2.5 py-1 rounded-md border font-bold uppercase tracking-wider text-[11px] ${badgeStyle}`}>
              {current.speaker} · {current.role}
            </span>
            <span className="text-[11px] font-mono text-stone-400">{current.locationLabel}</span>
          </div>

          <blockquote className="text-base sm:text-lg leading-relaxed font-medium text-stone-100 bg-black/35 border border-white/10 rounded-xl p-4 sm:p-5">
            &ldquo;{current.text}&rdquo;
          </blockquote>

          {isFictionalMoon && (
            <div className="text-[11px] text-amber-200/85 bg-amber-950/50 border border-amber-500/35 rounded-lg px-3 py-2">
              In-Game Fictional Lore: Project Chandra is a fictional conspiracy-mystery storyline created for open-world exploration inside Indrapur Pradesh.
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="px-5 py-3.5 bg-black/55 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {slides.map((_, i) => (
              <span
                key={i}
                className={`h-2 rounded-full transition-all ${
                  i === index ? 'w-6 bg-amber-400' : i < index ? 'w-2 bg-cyan-400' : 'w-2 bg-stone-700'
                }`}
              />
            ))}
            <span className="ml-2 text-[11px] font-mono text-stone-400">
              {index + 1} / {slides.length}
            </span>
          </div>

          <button
            type="button"
            data-testid="cutscene-next-btn"
            onClick={() => {
              if (isLast) onFinish();
              else setIndex((prev) => prev + 1);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer"
          >
            {isLast ? 'Begin Operation' : 'Continue'}
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
