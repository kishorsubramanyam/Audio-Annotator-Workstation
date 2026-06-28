/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from "react";
import { EMOTIONS_CONFIG, NOISES_CONFIG } from "../segmentData";

interface EmotionPopoverProps {
  x: number;
  y: number;
  segmentId: string;
  segmentText: string;
  currentEmotion: string | null;
  onSelect: (emotion: string) => void;
  onClose: () => void;
  isNoiseChip?: boolean;
}

export const EmotionPopover: React.FC<EmotionPopoverProps> = ({
  x,
  y,
  segmentId,
  segmentText,
  currentEmotion,
  onSelect,
  onClose,
  isNoiseChip = false,
}) => {
  const popoverRef = useRef<HTMLDivElement>(null);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose]);

  // Adjust coordinates so the menu doesn't overflow the viewport
  const adjustedX = Math.min(x, window.innerWidth - 240);
  const adjustedY = Math.min(y, window.innerHeight - 340);

  const items = isNoiseChip ? NOISES_CONFIG : EMOTIONS_CONFIG;
  const titleText = isNoiseChip ? "Set Background Noise" : "Set Voice Emotion";

  return (
    <div
      ref={popoverRef}
      id={`emotion-popover-${segmentId}`}
      className="fixed z-50 w-56 bg-white rounded-xl shadow-xl border border-slate-200 p-3 flex flex-col gap-2 font-sans fade-in animate-duration-150"
      style={{
        left: `${adjustedX}px`,
        top: `${adjustedY}px`,
      }}
    >
      <div className="border-b border-slate-100 pb-1.5 mb-1 text-left">
        <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">{titleText}</span>
        <p className="text-[11px] font-semibold text-slate-700 truncate pr-2 mt-0.5" title={segmentText}>
          &ldquo;{segmentText}&rdquo;
        </p>
      </div>

      <div className="grid grid-cols-1 gap-1 max-h-56 overflow-y-auto">
        {items.map((item) => {
          const isSelected = currentEmotion === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelect(item.id)}
              className={`flex items-center gap-2.5 px-3 py-1.5 text-xs rounded-lg text-left transition cursor-pointer ${
                isSelected
                  ? "bg-slate-100 font-bold text-slate-900 border border-slate-300"
                  : "hover:bg-slate-50 text-slate-650 font-medium"
              }`}
            >
              <span className="text-sm select-none">{item.emoji}</span>
              <span>{item.label}</span>
              {isSelected && (
                <span className="ml-auto text-[9px] text-emerald-600 font-extrabold uppercase bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-250">
                  Active
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
