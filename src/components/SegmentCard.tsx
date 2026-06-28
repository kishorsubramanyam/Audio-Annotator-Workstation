/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { motion } from "motion/react";
import { GripVertical } from "lucide-react";
import { Segment } from "../types";

interface SegmentCardProps {
  segment: Segment;
  speakerColor: string;
  speakerName: string;
  isSelected: boolean;
  onSelect: (id: string) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, segmentId: string) => void;
  onDragEnd?: () => void;
  isCurrentlyDragged?: boolean;
}

export const SegmentCard: React.FC<SegmentCardProps> = ({
  segment,
  speakerColor,
  speakerName,
  isSelected,
  onSelect,
  onDragStart,
  onDragEnd,
  isCurrentlyDragged = false,
}) => {
  return (
    <motion.div
      id={`segment-card-${segment.id}`}
      layoutId={`segment-${segment.id}`}
      whileHover={{ y: -3, scale: 1.02, boxShadow: "0 8px 16px rgba(0,0,0,0.08)" }}
      whileTap={{ scale: 0.98 }}
      onClick={() => onSelect(segment.id)}
      draggable
      onDragStart={(e) => onDragStart(e, segment.id)}
      onDragEnd={onDragEnd}
      title="Drag and drop onto its speaker track on the timeline above"
      className={`flex flex-col bg-white border rounded-xl overflow-hidden cursor-grab active:cursor-grabbing font-sans transition-all relative select-none shadow-2xs h-24 min-w-[210px] ${
        isSelected
          ? "border-blue-600 ring-2 ring-blue-600/35 bg-blue-50/10"
          : "border-slate-200 hover:border-slate-350 hover:shadow-xs"
      } ${isCurrentlyDragged ? "opacity-35 border-dashed border-blue-400 scale-95" : ""}`}
      style={{
        borderLeft: `5px solid ${speakerColor}`
      }}
    >
      {/* Speaker Tag Header */}
      <div 
        className="px-3 py-1.5 shrink-0 flex items-center justify-between border-b border-slate-100 bg-slate-50/50"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripVertical className="w-3.5 h-3.5 text-slate-305 shrink-0 hover:text-slate-500 cursor-grab active:cursor-grabbing" />
          <span 
            className="text-[9.5px] font-black tracking-wider uppercase truncate"
            style={{ color: speakerColor }}
          >
            {speakerName}
          </span>
        </div>
        <span className="text-[9px] text-slate-400 font-mono font-bold bg-white px-1.5 py-0.2 rounded border border-slate-100 shrink-0">
          #{segment.index}
        </span>
      </div>

      {/* Body Copy - Segment Text */}
      <div className="flex-grow p-3 flex items-center justify-start overflow-hidden">
        <p className="text-xs font-semibold leading-relaxed text-slate-700 clamp-2 select-text cursor-default align-middle">
          {segment.text}
        </p>
      </div>

      {/* Drag Helper Accent Indicator */}
      <div className="absolute right-2 bottom-1.5 opacity-50">
        <svg className="w-3.5 h-3.5 text-slate-350" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
          <circle cx="9" cy="5" r="1.5" />
          <circle cx="9" cy="12" r="1.5" />
          <circle cx="9" cy="19" r="1.5" />
          <circle cx="15" cy="5" r="1.5" />
          <circle cx="15" cy="12" r="1.5" />
          <circle cx="15" cy="19" r="1.5" />
        </svg>
      </div>
    </motion.div>
  );
};
