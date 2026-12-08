import React from 'react';
import { ActiveDialogueState } from '../game/types';

interface DialogueModalProps {
  dialogue: ActiveDialogueState;
  onChat: () => void;
  onAskDirections: () => void;
  onMakeFriend: () => void;
  onToggleFollow: () => void;
  onToggleWait: () => void;
  onOuting: (kind: 'restaurant' | 'shopping') => void;
  onClose: () => void;
}

const PERSONALITY_COLORS: Record<ActiveDialogueState['personality'], string> = {
  Friendly: '#0f766e',
  Streetwise: '#b45309',
  Cheerful: '#be185d',
  Busy: '#475569',
};

export const DialogueModal: React.FC<DialogueModalProps> = ({
  dialogue,
  onChat,
  onAskDirections,
  onMakeFriend,
  onToggleFollow,
  onToggleWait,
  onOuting,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-3 sm:p-4 bg-[#090605]/70">
      <div
        role="dialog"
        aria-label={`Conversation with ${dialogue.name}`}
        className="w-full max-w-md rounded-2xl bg-[#18120e] border-2 border-[#e8b86d]/55 shadow-2xl p-4 sm:p-5 text-[#fff6ea]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-display font-bold text-lg sm:text-xl text-[#fbbf24] leading-tight">
                {dialogue.name}
              </h2>
              <span
                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider text-white"
                style={{ backgroundColor: PERSONALITY_COLORS[dialogue.personality] }}
              >
                {dialogue.personality}
              </span>
              {dialogue.isFriend && (
                <span className="px-2 py-0.5 rounded bg-[#14532d] text-[#86efac] text-[10px] font-bold uppercase">
                  Friend
                </span>
              )}
            </div>
            <div className="text-xs text-[#d6b68d] mt-0.5">
              {dialogue.role}
              {dialogue.ageGroup ? ` · ${dialogue.ageGroup}` : ''} · Affinity {dialogue.affinity}% ·{' '}
              {dialogue.chatsRemembered} chats remembered
            </div>
          </div>

          <button
            type="button"
            aria-label="Close Dialogue"
            onClick={onClose}
            className="px-2.5 py-1 rounded-lg bg-[#2b2019] hover:bg-[#3e2e24] text-xs font-bold text-[#f5e6d3] cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Spoken Dialogue Line */}
        <div className="rounded-xl bg-[#241a13] border border-[#e8b86d]/30 p-3.5 mb-4">
          <p className="text-sm leading-relaxed text-[#fff6ea]" data-testid="dialogue-line">
            “{dialogue.currentLine}”
          </p>
        </div>

        {/* Interactive Conversation Options */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onChat}
            className="py-2.5 px-3 rounded-xl bg-[#d97706] hover:bg-[#ea8a12] text-[#140d08] text-xs font-bold uppercase tracking-wide cursor-pointer"
          >
            Friendly Chat
          </button>

          <button
            type="button"
            onClick={onAskDirections}
            className="py-2.5 px-3 rounded-xl bg-[#0f766e] hover:bg-[#115e59] text-white text-xs font-bold uppercase tracking-wide cursor-pointer"
          >
            Ask Directions
          </button>

          {!dialogue.isFriend ? (
            <button
              type="button"
              onClick={onMakeFriend}
              className="col-span-2 py-2.5 px-3 rounded-xl bg-[#15803d] hover:bg-[#166534] text-white text-xs font-bold uppercase tracking-wide cursor-pointer"
            >
              Make Friend (Unlock Follow & Vehicle Rides)
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleFollow}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wide cursor-pointer ${
                  dialogue.following
                    ? 'bg-[#7f1d1d] text-white'
                    : 'bg-[#15803d] text-white'
                }`}
              >
                {dialogue.following ? 'Stop Following' : 'Follow & Ride With Me'}
              </button>

              <button
                type="button"
                disabled={!dialogue.following}
                onClick={onToggleWait}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wide ${
                  !dialogue.following
                    ? 'bg-[#231a14] text-[#78716c] cursor-not-allowed'
                    : dialogue.waiting
                      ? 'bg-[#2563eb] text-white cursor-pointer'
                      : 'bg-[#33251c] text-[#fde68a] border border-[#e8b86d]/30 cursor-pointer'
                }`}
              >
                {dialogue.waiting ? 'Resume Follow' : 'Wait Here'}
              </button>

              <button
                type="button"
                onClick={() => onOuting('restaurant')}
                className="py-2 px-3 rounded-xl bg-[#2a1f18] border border-[#e8b86d]/30 text-[#fde68a] text-xs font-semibold cursor-pointer"
              >
                Dhaba Meal (₹200)
              </button>

              <button
                type="button"
                onClick={() => onOuting('shopping')}
                className="py-2 px-3 rounded-xl bg-[#2a1f18] border border-[#e8b86d]/30 text-[#bae6fd] text-xs font-semibold cursor-pointer"
              >
                Mall Outing (₹350)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
