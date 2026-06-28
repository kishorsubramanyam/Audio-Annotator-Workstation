/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { 
  FileText, 
  Settings2, 
  Clock, 
  Trash2, 
  ClipboardCheck, 
  Keyboard, 
  ArrowRight,
  Sparkles,
  ChevronRight,
  Database
} from "lucide-react";
import { AnnotationProject, Speaker, WordChip } from "../types";

interface RightSidebarProps {
  project: AnnotationProject;
  selectedWordId: string | null;
  onUpdateWordText: (id: string, text: string) => void;
  onUpdateWordSpeakerId: (id: string, speakerId: string | null) => void;
  onUpdateWordTiming: (id: string, startTime: number, endTime: number) => void;
  onDeleteWord: (id: string) => void;
  onUpdateReviewerNotes: (notes: string) => void;
}

export const RightSidebar: React.FC<RightSidebarProps> = ({
  project,
  selectedWordId,
  onUpdateWordText,
  onUpdateWordSpeakerId,
  onUpdateWordTiming,
  onDeleteWord,
  onUpdateReviewerNotes,
}) => {
  const selectedWord = project.words.find((w) => w.id === selectedWordId);

  // Micro timing shifts
  const adjustTiming = (type: "start" | "end", amount: number) => {
    if (!selectedWord) return;
    let newStart = selectedWord.startTime;
    let newEnd = selectedWord.endTime;

    if (type === "start") {
      newStart = Math.max(0, Math.min(selectedWord.endTime - 0.05, selectedWord.startTime + amount));
    } else {
      newEnd = Math.max(selectedWord.startTime + 0.05, Math.min(project.audioDuration, selectedWord.endTime + amount));
    }
    onUpdateWordTiming(selectedWord.id, newStart, newEnd);
  };

  const formatSec = (s: number) => `${s.toFixed(3)}s`;

  return (
    <aside className="w-[240px] bg-[#f8fafc] border-l border-[#cbd5e1] text-slate-800 flex flex-col shrink-0 overflow-y-auto select-none font-sans" id="right-sidebar-main">
      
      {/* 1. WORD COMPONENT PROPERTIES */}
      <section className="p-4 border-b border-slate-200 flex flex-col gap-3 shrink-0">
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2">
          <Settings2 className="w-4 h-4 text-blue-600" />
          <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Selection Inspector</h3>
        </div>

        {selectedWord ? (
          <div className="flex flex-col gap-3.5 fade-in">
            {/* Plain edit text */}
            <div>
              <label className="block text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">
                Transcript Chip Text
              </label>
              <input
                type="text"
                value={selectedWord.text}
                onChange={(e) => onUpdateWordText(selectedWord.id, e.target.value)}
                className="w-full bg-white border border-slate-300 rounded px-2.5 py-1.5 text-xs text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium"
              />
            </div>

            {/* Speaker Track reassignment */}
            <div>
              <label className="block text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">
                Speaker track lane
              </label>
              <div className="flex gap-1.5">
                <select
                  value={selectedWord.speakerId || ""}
                  onChange={(e) => onUpdateWordSpeakerId(selectedWord.id, e.target.value || null)}
                  className="flex-1 bg-white border border-slate-300 rounded p-1 py-1.5 text-xs text-slate-800 font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">-- Unassigned (Float Lane) --</option>
                  {project.speakers.map((spk) => (
                    <option key={spk.id} value={spk.id}>
                      {spk.name} ({spk.role})
                    </option>
                  ))}
                </select>
                {selectedWord.speakerId && (
                  <div 
                    className="w-4 h-7 my-auto rounded border border-slate-300 shrink-0 shadow-sm"
                    style={{ backgroundColor: project.speakers.find(s => s.id === selectedWord.speakerId)?.color }}
                  ></div>
                )}
              </div>
            </div>

            {/* Micro Timing Adjustments */}
            <div className="bg-[#f1f5f9] p-2.5 rounded border border-slate-200 shadow-sm">
              <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block mb-2">Micro-Timing Aligners</span>
              
              <div className="flex flex-col gap-2">
                {/* Start boundary */}
                <div className="flex items-center justify-between gap-1.5 text-xs">
                  <span className="font-mono text-[10px] text-slate-500 w-16">Start Time:</span>
                  <span className="font-mono text-blue-600 font-bold text-xs w-16 text-center bg-white border border-slate-250 p-0.5 rounded shadow-sm">
                    {formatSec(selectedWord.startTime)}
                  </span>
                  <div className="flex gap-1 shrink-0 font-bold font-mono">
                    <button 
                      onClick={() => adjustTiming("start", -0.05)}
                      className="px-1.5 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] rounded text-slate-700 cursor-pointer shadow-xs transition"
                      title="Shift start left (earlier by 50ms)"
                    >
                      -50ms
                    </button>
                    <button 
                      onClick={() => adjustTiming("start", 0.05)}
                      className="px-1.5 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] rounded text-slate-700 cursor-pointer shadow-xs transition"
                      title="Shift start right (later by 50ms)"
                    >
                      +50ms
                    </button>
                  </div>
                </div>

                {/* End boundary */}
                <div className="flex items-center justify-between gap-1.5 text-xs">
                  <span className="font-mono text-[10px] text-slate-500 w-16">End Time:</span>
                  <span className="font-mono text-amber-600 font-bold text-xs w-16 text-center bg-white border border-slate-250 p-0.5 rounded shadow-sm">
                    {formatSec(selectedWord.endTime)}
                  </span>
                  <div className="flex gap-1 shrink-0 font-bold font-mono">
                    <button 
                      onClick={() => adjustTiming("end", -0.05)}
                      className="px-1.5 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] rounded text-slate-700 cursor-pointer shadow-xs transition"
                      title="Shift end left (earlier by 50ms)"
                    >
                      -50ms
                    </button>
                    <button 
                      onClick={() => adjustTiming("end", 0.05)}
                      className="px-1.5 py-0.5 bg-white hover:bg-slate-50 border border-slate-200 text-[10px] rounded text-slate-700 cursor-pointer shadow-xs transition"
                      title="Shift end right (later by 50ms)"
                    >
                      +50ms
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Delete chip buttons */}
            <button
              onClick={() => onDeleteWord(selectedWord.id)}
              className="w-full flex items-center justify-center gap-1.5 bg-rose-50 hover:bg-rose-100 font-bold text-rose-600 border border-rose-200 px-3 py-2 rounded text-xs transition cursor-pointer shadow-sm"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Decommission Word Chip</span>
            </button>
          </div>
        ) : (
          <div className="text-center py-6 bg-[#f1f5f9]/50 rounded border border-slate-200 border-dashed text-xs text-slate-400 italic">
            Select an alignable word chip on the waveform track to adjust tags.
          </div>
        )}
      </section>

      {/* 2. KEYBOARD SHORTCUT CHIP */}
      <section className="p-4 border-b border-slate-200 flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 text-slate-800">
          <Keyboard className="w-4 h-4 text-blue-600" />
          <h3 className="text-xs uppercase tracking-wider font-bold">Linguistic Hotkeys Map</h3>
        </div>

        <div className="flex flex-col gap-1.5 bg-[#f1f5f9] p-2 text-[10px] font-mono rounded border border-slate-200 shadow-sm">
          <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
            <span className="text-slate-500 font-sans">Space</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Play / Pause</span>
          </div>
          <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
            <span className="text-slate-500 font-sans">A / D</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Rew / Fwd 1.5s</span>
          </div>
          <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
            <span className="text-slate-500 font-sans">Q</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Add Word Track</span>
          </div>
          <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
            <span className="text-slate-500 font-sans">S</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Split word limit</span>
          </div>
          <div className="flex justify-between border-b border-slate-200/60 pb-1.5">
            <span className="text-slate-500 font-sans">Del</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Remove selected</span>
          </div>
          <div className="flex justify-between pb-0.5">
            <span className="text-slate-500 font-sans">1 / 2 / 3 / 4</span>
            <span className="text-slate-700 bg-white px-1.5 py-0.2 rounded border border-slate-200 font-sans font-medium">Map speaker lane</span>
          </div>
        </div>
      </section>

      {/* 3. REVIEWER NOTES AREA */}
      <section className="p-4 border-b border-slate-200 flex flex-col gap-2 shrink-0">
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 text-slate-100 font-sans">
          <ClipboardCheck className="w-4 h-4 text-blue-600 animate-pulse" />
          <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Reviewer Notes Logs</h3>
        </div>

        <textarea
          value={project.reviewerNotes}
          onChange={(e) => onUpdateReviewerNotes(e.target.value)}
          placeholder="Enter regional dialectological notes, accent observations, or review logs..."
          className="w-full bg-white font-sans text-xs text-slate-705 border border-slate-300 rounded p-2 h-20 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:border-transparent resize-none leading-relaxed"
        />
      </section>

      {/* 4. EXP-HISTORY */}
      <section className="p-4 flex flex-col gap-2 font-sans grow overflow-y-auto">
        <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 text-slate-800">
          <Database className="w-4 h-4 text-blue-600" />
          <h3 className="text-xs uppercase tracking-wider font-bold">ML Dataset Exports</h3>
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto max-h-[160px] pr-1">
          {project.exportHistory.length === 0 ? (
            <p className="text-[10px] text-slate-400 italic text-center py-4 bg-[#f1f5f9]/50 border border-slate-200 border-dashed rounded">
              No historic exports recorded.
            </p>
          ) : (
            project.exportHistory.map((hist, index) => (
              <div 
                key={index} 
                className="bg-white p-2.5 rounded border border-slate-200 flex flex-col gap-1 font-mono text-[9px] hover:border-blue-300 hover:shadow-sm transition shadow-xs"
              >
                <div className="flex justify-between text-[10px] font-bold text-slate-800 border-b border-slate-100 pb-1">
                  <span className="text-blue-600">[{hist.format}] Package</span>
                  <span className="text-[8.5px] uppercase text-slate-450 font-sans">{hist.timestamp.split(" ")[0]}</span>
                </div>
                <span className="text-slate-500 max-w-full truncate font-medium" title={hist.filename}>
                  {hist.filename}
                </span>
                <span className="text-slate-500 font-semibold font-mono flex items-center justify-between">
                  <span>Audited Records:</span>
                  <span className="text-slate-800 font-extrabold text-[10px]">{hist.recordCount} entries</span>
                </span>
              </div>
            ))
          )}
        </div>
      </section>

    </aside>
  );
};
