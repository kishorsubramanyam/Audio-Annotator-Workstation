/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from "react";
import { HelpCircle, ChevronDown, ChevronRight, Check, AlertTriangle, RefreshCw, Sparkles, CheckCircle2 } from "lucide-react";
import { Segment } from "../types";
import { SEGMENT_SPEAKERS } from "../segmentData";

interface OverlapItem {
  id: string;
  title: string;
  timeRange: string;
  description: string;
  speakers: {
    speakerId: string;
    speakerName: string;
    words: string[];
  }[];
}

const INITIAL_OVERLAPS: OverlapItem[] = [
  {
    id: "overlap-1",
    title: "Overlap 1",
    timeRange: "0:02-0:02",
    description: "Select each speaker's own words spoken during the overlap. Those words will appear as <overlap> tags in the other speaker's transcript, prepended (if they started first) or appended (if they started second):",
    speakers: [
      {
        speakerId: "spk-2",
        speakerName: "Speaker2",
        words: ["Yeah,"]
      },
      {
        speakerId: "spk-1",
        speakerName: "Speaker1",
        words: ["like,"]
      }
    ]
  },
  {
    id: "overlap-2",
    title: "Overlap 2",
    timeRange: "0:02-0:02",
    description: "Select each speaker's own words spoken during the overlap. Those words will appear as <overlap> tags in the other speaker's transcript, prepended (if they started first) or appended (if they started second):",
    speakers: [
      {
        speakerId: "spk-2",
        speakerName: "Speaker2",
        words: ["it"]
      },
      {
        speakerId: "spk-1",
        speakerName: "Speaker1",
        words: ["making"]
      }
    ]
  },
  {
    id: "overlap-3",
    title: "Overlap 3",
    timeRange: "0:02-0:02",
    description: "Select each speaker's own words spoken during the overlap. Those words will appear as <overlap> tags in the other speaker's transcript, prepended (if they started first) or appended (if they started second):",
    speakers: [
      {
        speakerId: "spk-2",
        speakerName: "Speaker2",
        words: ["was,"]
      },
      {
        speakerId: "spk-1",
        speakerName: "Speaker1",
        words: ["it"]
      }
    ]
  },
  {
    id: "overlap-4",
    title: "Overlap 4",
    timeRange: "0:02-0:02",
    description: "Select each speaker's own words spoken during the overlap. Those words will appear as <overlap> tags in the other speaker's transcript, prepended (if they started first) or appended (if they started second):",
    speakers: [
      {
        speakerId: "spk-2",
        speakerName: "Speaker2",
        words: ["like,"]
      },
      {
        speakerId: "spk-1",
        speakerName: "Speaker1",
        words: ["cool."]
      }
    ]
  },
  {
    id: "overlap-5",
    title: "Overlap 5",
    timeRange: "0:02-0:02",
    description: "Select each speaker's own words spoken during the overlap. Those words will appear as <overlap> tags in the other speaker's transcript, prepended (if they started first) or appended (if they started second):",
    speakers: [
      {
        speakerId: "spk-2",
        speakerName: "Speaker2",
        words: ["sounds"]
      },
      {
        speakerId: "spk-3",
        speakerName: "Speaker3",
        words: ["musty."]
      }
    ]
  }
];

interface OverlapAnnotationsProps {
  segments: Segment[];
}

export const OverlapAnnotations: React.FC<OverlapAnnotationsProps> = ({ segments }) => {
  const [isHelpExpanded, setIsHelpExpanded] = useState<boolean>(false);
  
  // State tracking which words are selected: { [overlapId]: { [speakerId]: { [wordIndex]: boolean } } }
  const [selections, setSelections] = useState<Record<string, Record<string, Record<number, boolean>>>>(() => {
    const saved = localStorage.getItem("AUDIO_ANNOTATION_OVERLAP_SELECTIONS");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to parse saved overlap selections", e);
      }
    }
    // Default: select first card items to match screenshot
    return {
      "overlap-1": {
        "spk-2": { 0: true },
        "spk-1": { 0: true }
      }
    };
  });

  // Save to localStorage when selections change
  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_OVERLAP_SELECTIONS", JSON.stringify(selections));
  }, [selections]);

  const toggleWordSelection = (overlapId: string, speakerId: string, wordIdx: number) => {
    setSelections((prev) => {
      const overlapSel = prev[overlapId] || {};
      const speakerSel = overlapSel[speakerId] || {};
      const nextWordVal = !speakerSel[wordIdx];
      
      return {
        ...prev,
        [overlapId]: {
          ...overlapSel,
          [speakerId]: {
            ...speakerSel,
            [wordIdx]: nextWordVal
          }
        }
      };
    });
  };

  const isWordSelected = (overlapId: string, speakerId: string, wordIdx: number): boolean => {
    return !!(selections[overlapId]?.[speakerId]?.[wordIdx]);
  };

  // Computes the actual dynamic overlaps present on the timeline
  const activeOverlaps = useMemo(() => {
    const placed = segments.filter((s) => s.placed && s.speakerId !== "noise");
    const list: OverlapItem[] = [];
    const seenIds = new Set<string>();
    let count = 1;

    for (let i = 0; i < placed.length; i++) {
      const s1 = placed[i];
      for (let j = i + 1; j < placed.length; j++) {
        const s2 = placed[j];
        if (s1.id === s2.id) continue;

        // An overlap exists if max start is less than min end
        const maxStart = Math.max(s1.startTime, s2.startTime);
        const minEnd = Math.min(s1.endTime, s2.endTime);

        // Require at least a tiny overlap of 10ms to register
        if (maxStart < minEnd - 0.01) {
          const formatTime = (t: number) => {
            const m = Math.floor(t / 60);
            const s = Math.floor(t % 60);
            const ms = Math.floor((t % 1) * 10);
            return `${m}:${s.toString().padStart(2, "0")}.${ms}`;
          };

          const s1Name = SEGMENT_SPEAKERS.find((sp) => sp.id === s1.speakerId)?.name || `Speaker ${s1.speakerId.replace("spk-", "")}`;
          const s2Name = SEGMENT_SPEAKERS.find((sp) => sp.id === s2.speakerId)?.name || `Speaker ${s2.speakerId.replace("spk-", "")}`;

          // Clean words
          const s1Words = s1.text.split(/\s+/).filter((w) => w.trim().length > 0);
          const s2Words = s2.text.split(/\s+/).filter((w) => w.trim().length > 0);

          const baseId = `overlap-dyn-${s1.id}-${s2.id}`;
          let uniqueId = baseId;
          let dupSuffix = 1;
          while (seenIds.has(uniqueId)) {
            uniqueId = `${baseId}-dup-${dupSuffix++}`;
          }
          seenIds.add(uniqueId);

          list.push({
            id: uniqueId,
            title: `Overlap ${count++}`,
            timeRange: `${formatTime(maxStart)} - ${formatTime(minEnd)}`,
            description: `Highlight the concurrent words spoken by both ${s1Name} and ${s2Name} during this exact overlap slot:`,
            speakers: [
              {
                speakerId: s1.speakerId,
                speakerName: s1Name,
                words: s1Words,
              },
              {
                speakerId: s2.speakerId,
                speakerName: s2Name,
                words: s2Words,
              }
            ]
          });
        }
      }
    }

    return list.length > 0 ? list : INITIAL_OVERLAPS;
  }, [segments]);

  // An overlap card is "completed" if at least one word from each speaker is selected
  const isOverlapCompleted = (overlap: OverlapItem): boolean => {
    return overlap.speakers.every((spk) => {
      const spkSelObj = selections[overlap.id]?.[spk.speakerId];
      if (!spkSelObj) return false;
      return Object.values(spkSelObj).some(val => val === true);
    });
  };

  const resetAllSelections = () => {
    setSelections({});
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden select-none mb-6 text-left">
      {/* Header */}
      <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
        <div className="flex items-center gap-2.5">
          <span className="text-purple-650 text-base">♫</span>
          <h2 className="font-bold text-slate-800 text-sm tracking-tight flex items-center gap-1.5 font-sans">
            Overlap Annotations
          </h2>
        </div>
        <button 
          onClick={resetAllSelections}
          className="text-[10px] text-slate-450 hover:text-slate-700 flex items-center gap-1 font-semibold transition cursor-pointer"
          title="Reset overlap selections"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Reset All</span>
        </button>
      </div>

      <div className="p-4 flex-grow overflow-y-auto max-h-[660px] flex flex-col gap-3 min-w-0">
        
        {/* Accordion Example */}
        <div className="border border-slate-200 rounded-xl overflow-hidden shadow-3xs bg-slate-50/50">
          <button
            onClick={() => setIsHelpExpanded(!isHelpExpanded)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-100 transition duration-150 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-100" />
              <span>Example / Guide (expand)</span>
            </div>
            {isHelpExpanded ? <ChevronDown className="w-4 h-4 text-slate-400" /> : <ChevronRight className="w-4 h-4 text-slate-400" />}
          </button>
          
          {isHelpExpanded && (
            <div className="px-3.5 pb-3 pt-1 text-[11px] text-slate-500 leading-relaxed border-t border-slate-150 bg-white">
              To annotate voice crosstalk, locate audio overlap points on the timeline. Under each speaker, highlight the exact words spoken simultaneously.
              <ul className="list-disc pl-4 mt-2 flex flex-col gap-1">
                <li><strong className="text-slate-700">Needs words selected</strong> status tells you one or more speaker streams need attention.</li>
                <li><strong className="text-slate-705">Completed</strong> overlaps generate structured tags to preserve alignment timing.</li>
              </ul>
            </div>
          )}
        </div>

        {/* List of Overlap Cards */}
        {activeOverlaps.map((overlap) => {
          const completed = isOverlapCompleted(overlap);
          
          return (
            <div 
              key={overlap.id}
              className={`rounded-xl p-4 transition-all duration-300 border-2 select-none flex flex-col gap-2.5 bg-white text-left ${
                completed 
                  ? "border-emerald-200/90 shadow-3xs bg-emerald-50/5 hover:border-emerald-300 pointer-events-auto" 
                  : "border-amber-150 hover:border-amber-300 shadow-3xs pointer-events-auto"
              }`}
            >
              {/* Card Header row */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-extrabold text-slate-800 font-sans tracking-tight">
                  {overlap.title} - {overlap.timeRange}
                </span>

                {/* Status Badges */}
                {completed ? (
                  <span className="flex items-center gap-1 text-[9.5px] font-black text-emerald-700 font-mono bg-emerald-50 border border-emerald-200/80 px-2 py-0.5 rounded-md">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>completed</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[9.5px] font-extrabold text-amber-700 font-mono bg-amber-50/50 border border-amber-300/80 px-2 py-0.5 rounded-md uppercase tracking-wider">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>needs words selected</span>
                  </span>
                )}
              </div>

              {/* Card Description */}
              <p className="text-[10.5px] leading-relaxed text-slate-500 font-semibold max-w-full">
                {overlap.description}
              </p>

              {/* Interactive word toggles for each speaker */}
              <div className="flex flex-col gap-2 pt-1 border-t border-slate-100/70">
                {overlap.speakers.map((spk, idx) => (
                  <div key={`${spk.speakerId}-${idx}`} className="flex items-center gap-3 py-1">
                    <span className="w-20 text-[10.5px] font-extrabold text-slate-700 font-mono text-left truncate" title={spk.speakerName}>
                      {spk.speakerName}:
                    </span>

                    <div className="flex flex-wrap gap-1.5 flex-1">
                      {spk.words.map((word, wordIdx) => {
                        const isSel = isWordSelected(overlap.id, spk.speakerId, wordIdx);
                        return (
                          <button
                            key={word + "-" + wordIdx}
                            onClick={() => toggleWordSelection(overlap.id, spk.speakerId, wordIdx)}
                            className={`cursor-pointer px-2.5 py-1 text-[11px] font-bold rounded-lg border transition-all shadow-4xs ${
                              isSel 
                                ? "bg-blue-600 text-white border-blue-700 scale-102 font-heavy shadow-2xs" 
                                : "bg-white text-slate-650 border-slate-200 hover:bg-slate-50 hover:border-slate-350"
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

      </div>
    </div>
  );
};
