/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useState, useEffect } from "react";
import { ZoomIn, ZoomOut, User, Activity, Clock, Layers, Volume2 } from "lucide-react";
import { AnnotationProject, Speaker, WordChip } from "../types";

interface WaveformTimelineProps {
  project: AnnotationProject;
  currentTime: number;
  selectedWordId: string | null;
  onSelectWord: (id: string | null) => void;
  onUpdateWordTiming: (id: string, startTime: number, endTime: number) => void;
  onSeek: (time: number) => void;
  audioPeaks: number[]; // real peaks if loaded
}

export const WaveformTimeline: React.FC<WaveformTimelineProps> = ({
  project,
  currentTime,
  selectedWordId,
  onSelectWord,
  onUpdateWordTiming,
  onSeek,
  audioPeaks,
}) => {
  const [pixelsPerSecond, setPixelsPerSecond] = useState<number>(50); // Zoom level: px/sec
  const timelineContainerRef = useRef<HTMLDivElement>(null);
  
  // Drag states
  const [dragState, setDragState] = useState<{
    type: "move" | "resize-left" | "resize-right" | "timeline";
    wordId?: string;
    initialMouseX: number;
    initialStartTime?: number;
    initialEndTime?: number;
  } | null>(null);

  // Synthetic peak generator for nice default backgrounds
  const generateSyntheticPeaksForSpeaker = (speakerId: string, duration: number) => {
    const peaks: number[] = [];
    const count = Math.ceil(duration * 4); // 4 peaks per second
    for (let i = 0; i < count; i++) {
      const time = i / 4;
      // Check if any word chip for this speaker covers this timestamp
      const isSpeaking = project.words.some(
        (w) => w.speakerId === speakerId && time >= w.startTime && time <= w.endTime
      );
      if (isSpeaking) {
        peaks.push(0.4 + Math.sin(i * 1.3) * 0.4 + Math.random() * 0.2);
      } else {
        peaks.push(0.04 + Math.random() * 0.05); // quiet noise
      }
    }
    return peaks;
  };

  const handleZoomIn = () => {
    setPixelsPerSecond((prev) => Math.min(180, prev + 15));
  };

  const handleZoomOut = () => {
    setPixelsPerSecond((prev) => Math.max(15, prev - 15));
  };

  // Center timeline playhead on zoom scale change
  const timelineWidth = project.audioDuration * pixelsPerSecond;

  // Handle ruler click or drag to seek
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineContainerRef.current) return;
    const rect = timelineContainerRef.current.getBoundingClientRect();
    const scrollLeft = timelineContainerRef.current.scrollLeft;
    const clickX = e.clientX - rect.left + scrollLeft;
    const newTime = clickX / pixelsPerSecond;
    onSeek(Math.min(project.audioDuration, Math.max(0, newTime)));
  };

  // Mouse Interaction handlers for Word dragging/resizing
  const handleWordMouseDown = (
    e: React.MouseEvent,
    wordId: string,
    type: "move" | "resize-left" | "resize-right"
  ) => {
    e.stopPropagation(); // Stop seeking click
    const word = project.words.find((w) => w.id === wordId);
    if (!word) return;

    onSelectWord(wordId);

    setDragState({
      type,
      wordId,
      initialMouseX: e.clientX,
      initialStartTime: word.startTime,
      initialEndTime: word.endTime,
    });
  };

  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!dragState) return;

      const { type, wordId, initialMouseX, initialStartTime, initialEndTime } = dragState;
      
      if (wordId) {
        const deltaX = e.clientX - initialMouseX;
        const deltaTime = deltaX / pixelsPerSecond;
        const word = project.words.find((w) => w.id === wordId);
        if (!word) return;

        let start = word.startTime;
        let end = word.endTime;

        if (type === "move" && initialStartTime !== undefined && initialEndTime !== undefined) {
          const duration = initialEndTime - initialStartTime;
          start = Math.max(0, initialStartTime + deltaTime);
          end = start + duration;
          if (end > project.audioDuration) {
            end = project.audioDuration;
            start = end - duration;
          }
        } else if (type === "resize-left" && initialStartTime !== undefined) {
          start = Math.max(0, Math.min(word.endTime - 0.1, initialStartTime + deltaTime));
        } else if (type === "resize-right" && initialEndTime !== undefined) {
          end = Math.max(word.startTime + 0.1, Math.min(project.audioDuration, initialEndTime + deltaTime));
        }

        onUpdateWordTiming(wordId, start, end);
      }
    };

    const handleGlobalMouseUp = () => {
      if (dragState) {
        setDragState(null);
      }
    };

    if (dragState) {
      window.addEventListener("mousemove", handleGlobalMouseMove);
      window.addEventListener("mouseup", handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener("mousemove", handleGlobalMouseMove);
      window.removeEventListener("mouseup", handleGlobalMouseUp);
    };
  }, [dragState, pixelsPerSecond, project.words, onUpdateWordTiming]);

  // Timeline Auto-scroll following playhead
  useEffect(() => {
    if (timelineContainerRef.current && dragState === null) {
      const container = timelineContainerRef.current;
      const playheadX = currentTime * pixelsPerSecond;
      const containerWidth = container.clientWidth;
      const scrollLeft = container.scrollLeft;

      // Auto-center playhead if it goes out of visual margins (80%)
      if (playheadX > scrollLeft + containerWidth * 0.8 || playheadX < scrollLeft + containerWidth * 0.1) {
        container.scrollTo({
          left: playheadX - containerWidth * 0.4,
          behavior: "smooth"
        });
      }
    }
  }, [currentTime, pixelsPerSecond, dragState]);

  // Format ruler tick intervals (Dynamic density)
  const getRulerTicks = () => {
    const ticks: number[] = [];
    const interval = pixelsPerSecond < 30 ? 5 : pixelsPerSecond < 65 ? 1 : 0.5; // seconds
    const count = Math.ceil(project.audioDuration / interval);
    for (let i = 0; i <= count; i++) {
      ticks.push(i * interval);
    }
    return ticks;
  };

  return (
    <div className="flex-1 bg-slate-50 flex flex-col min-h-0 border-b border-slate-200 relative select-none" id="waveform-timeline-section">
      
      {/* Waveform Timeline controls toolbar */}
      <div className="flex items-center justify-between p-3 bg-white border-b border-slate-200 text-xs shrink-0 px-6 shadow-xs">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-emerald-600" />
          <span className="font-semibold text-slate-800">Waveform & Lane Alignment Workspace</span>
        </div>

        {/* Zoom Engine */}
        <div className="flex items-center gap-3 font-sans">
          <div className="flex items-center gap-1.5 text-[10px] uppercase font-bold text-slate-500 pr-2 border-r border-slate-200">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            <span>Scale: {pixelsPerSecond} px/s</span>
          </div>

          <div className="flex bg-[#f1f5f9] p-0.5 rounded-md border border-slate-200">
            <button 
              onClick={handleZoomOut}
              className="p-1 px-2.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 transition duration-100 cursor-pointer"
              title="Zoom Out (Shorter scale)"
              disabled={pixelsPerSecond <= 15}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button 
              onClick={handleZoomIn}
              className="p-1 px-2.5 rounded hover:bg-slate-200/70 text-slate-500 hover:text-slate-900 transition duration-100 cursor-pointer"
              title="Zoom In (High resolution alignment)"
              disabled={pixelsPerSecond >= 180}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Drag-Scrolled Timeline Canvas */}
      <div 
        ref={timelineContainerRef}
        className="flex-1 overflow-x-auto overflow-y-auto relative p-6 min-h-0 bg-[#f8fafc]"
        id="waveform-scroller"
        style={{ scrollBehavior: dragState ? "auto" : "smooth" }}
      >
        <div 
          className="relative min-h-full flex flex-col gap-5.5"
          style={{ width: `${timelineWidth}px` }}
        >
          
          {/* =======================================================
              1. TIMELINE TICK RULER
              ======================================================= */}
          <div 
            onClick={handleTimelineClick}
            className="h-7 border-b border-slate-250 bg-slate-100/80 relative rounded cursor-ew-resize hover:bg-slate-100 transition text-slate-600 font-mono select-none"
          >
            {getRulerTicks().map((sec) => (
              <div 
                key={sec} 
                className="absolute transform -translate-x-1/2 flex flex-col items-center h-full pt-1"
                style={{ left: `${sec * pixelsPerSecond}px` }}
              >
                <span className="text-[9px] font-bold tracking-tight text-slate-600">
                  {sec.toFixed(1)}s
                </span>
                <div className="w-px h-1.5 bg-slate-400 mt-auto"></div>
              </div>
            ))}
          </div>

          {/* =======================================================
              2. DYNAMIC SPEAKER STACKED TIMELINE LANES
              ======================================================= */}
          {project.speakers.map((spk) => {
            const peaks = generateSyntheticPeaksForSpeaker(spk.id, project.audioDuration);
            return (
              <div 
                key={spk.id}
                className="relative bg-white border border-slate-200 rounded-lg group h-20 shadow-xs overflow-hidden flex items-center transition hover:border-slate-300"
              >
                {/* Lane Label left anchor */}
                <div 
                  className="absolute left-0 top-0 bottom-0 w-36 bg-[#f8fafc] border-r border-slate-200 flex flex-col justify-center px-3 z-10 select-none shadow-xs"
                  style={{ borderLeft: `4px solid ${spk.color}` }}
                >
                  <span className="text-xs font-bold text-slate-800 truncate" title={spk.name}>
                    {spk.name}
                  </span>
                  <span className="text-[8px] font-mono uppercase font-bold tracking-wider mt-0.5" style={{ color: spk.color }}>
                    {spk.role || "Speaker Lane"}
                  </span>
                </div>

                {/* WAVEFORM RENDERING CANVAS CONTAINER */}
                <div 
                  className="absolute inset-0 left-36 right-0 flex items-center opacity-30 pointer-events-none"
                  id={`peaks-${spk.id}`}
                >
                  <div className="w-full flex items-center justify-between h-14 px-2 select-none">
                    {peaks.map((height, idx) => (
                      <div 
                        key={idx}
                        className="w-[2px] rounded-full mx-[1px]"
                        style={{ 
                          height: `${height * 100}%`, 
                          backgroundColor: spk.color 
                        }}
                      ></div>
                    ))}
                  </div>
                </div>

                {/* TRACK LANES CLICKS SINK - SEEK ACTION */}
                <div 
                  onClick={handleTimelineClick}
                  className="absolute inset-0 left-36 cursor-crosshair h-full"
                ></div>

                {/* DRAGGABLE WORD CHIPS EMBEDDED IN SPEAKERS */}
                <div className="absolute inset-y-0 left-36 right-0">
                  {project.words
                    .filter((w) => w.speakerId === spk.id)
                    .map((word) => {
                      const leftPos = word.startTime * pixelsPerSecond;
                      const widthVal = (word.endTime - word.startTime) * pixelsPerSecond;
                      const isSelected = selectedWordId === word.id;
                      
                      return (
                        <div
                          key={word.id}
                          className={`absolute inset-y-2 rounded-md shadow-sm border py-1.5 px-2 flex flex-col justify-center items-center transition cursor-grab group/chip select-none overflow-hidden ${
                            isSelected 
                              ? "bg-slate-800 text-white z-20 shadow-md" 
                              : "bg-[#f1f5f9] text-slate-700 hover:bg-slate-200/80 border-slate-250 hover:border-slate-350"
                          } z-10`}
                          style={{
                            left: `${leftPos}px`,
                            width: `${Math.max(25, widthVal)}px`,
                            borderColor: isSelected ? spk.color : `${spk.color}40`
                          }}
                          onMouseDown={(e) => handleWordMouseDown(e, word.id, "move")}
                          title={`Click to select [${word.text}] | Drag horizontally to move timing lane.`}
                        >
                          {/* Resizing left edge handle */}
                          <div 
                            className="absolute left-0 top-0 bottom-0 w-1.5 hover:bg-blue-500 cursor-ew-resize z-30 transition bg-transparent"
                            onMouseDown={(e) => handleWordMouseDown(e, word.id, "resize-left")}
                            title="Drag to edit START boundary"
                          ></div>

                          {/* Word Content label */}
                          <p className="text-[11px] font-bold truncate max-w-full font-sans tracking-wide text-center">
                            {word.text}
                          </p>
                          
                          {/* Timing range helper text (renders when zoomed/selected) */}
                          {(pixelsPerSecond > 60 || isSelected) && (
                            <span className="text-[7.5px] font-mono text-slate-500 mt-0.5 truncate select-none">
                              {(word.endTime - word.startTime).toFixed(2)}s
                            </span>
                          )}

                          {/* Resizing right edge handle */}
                          <div 
                            className="absolute right-0 top-0 bottom-0 w-1.5 hover:bg-blue-500 cursor-ew-resize z-30 transition bg-transparent"
                            onMouseDown={(e) => handleWordMouseDown(e, word.id, "resize-right")}
                            title="Drag to edit END boundary"
                          ></div>
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}

          {/* =======================================================
              3. TRACK FOR OVERLAP DETECTIONS
              ======================================================= */}
          <div 
            onClick={handleTimelineClick}
            className="relative bg-[#fdf2f8]/70 border border-pink-200 rounded-lg group h-12 flex items-center shadow-inner select-none overflow-hidden cursor-crosshair"
          >
            <div className="absolute left-0 top-0 bottom-0 w-36 bg-[#fdf2f8] border-r border-pink-250 flex items-center justify-between px-3 z-10">
              <span className="text-[10px] uppercase font-bold text-pink-650 tracking-wider flex items-center gap-1 font-sans">
                <Layers className="w-3 h-3" /> Overlays
              </span>
              <span className="text-[8px] text-pink-700 font-mono px-1.5 py-0.2 bg-white rounded border border-pink-200">
                [{project.overlaps.length}]
              </span>
            </div>

            {/* Overlap timeline segments mapped visually */}
            <div className="absolute inset-y-0 left-36 right-0 pb-1.5">
              {project.overlaps.map((ov) => {
                const ovLeft = ov.startTime * pixelsPerSecond;
                const ovWidth = (ov.endTime - ov.startTime) * pixelsPerSecond;
                return (
                  <div
                    key={ov.id}
                    className={`absolute inset-y-2.5 rounded border border-dashed border-pink-500/50 select-none flex items-center justify-center text-[10px] font-mono font-bold text-pink-650 cursor-pointer shadow-sm ${
                      ov.severity === "high" ? "bg-red-50 text-red-600 border-red-250" : "bg-pink-50/80 text-pink-650"
                    }`}
                    style={{
                      left: `${ovLeft}px`,
                      width: `${Math.max(15, ovWidth)}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(ov.startTime);
                    }}
                    title={`Click to seek Overlap segment: ${ov.label} (${ov.startTime.toFixed(2)}s - ${ov.endTime.toFixed(2)}s)`}
                  >
                    <span>⚡</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* =======================================================
              4. TRACK FOR NOISES / EVENTS
              ======================================================= */}
          <div 
            onClick={handleTimelineClick}
            className="relative bg-[#fef3c7]/60 border border-amber-250 rounded-lg group h-12 flex items-center shadow-inner select-none overflow-hidden cursor-crosshair"
          >
            <div className="absolute left-0 top-0 bottom-0 w-36 bg-[#fef3c7] border-r border-[#f59e0b]/20 flex items-center justify-between px-3 z-10 font-sans">
              <span className="text-[10px] uppercase font-bold text-amber-700 tracking-wider flex items-center gap-1 font-sans">
                <Volume2 className="w-3.5 h-3.5" /> Noise Lane
              </span>
              <span className="text-[8px] text-amber-800 font-mono px-1.5 py-0.2 bg-white rounded border border-amber-200">
                [{project.noises.length}]
              </span>
            </div>

            {/* Noise segments mapped visually */}
            <div className="absolute inset-y-0 left-36 right-0 pb-1.5 font-sans">
              {project.noises.map((ns) => {
                const nsLeft = ns.startTime * pixelsPerSecond;
                const nsWidth = (ns.endTime - ns.startTime) * pixelsPerSecond;
                return (
                  <div
                    key={ns.id}
                    className="absolute inset-y-2 rounded bg-white hover:bg-amber-50 text-[9px] font-bold font-mono border border-amber-300 text-amber-700 flex items-center justify-center p-1 cursor-pointer select-none truncate shadow-sm"
                    style={{
                      left: `${nsLeft}px`,
                      width: `${Math.max(20, nsWidth)}px`
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSeek(ns.startTime);
                    }}
                    title={`Seek environmental event: [${ns.type}] intensity:${ns.intensity}`}
                  >
                    <span>🔇 {ns.type}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* =======================================================
              5. CURRENT PLAYHEAD RED VERTICAL SWEEP MASTER LINE
              ======================================================= */}
          <div 
            className="absolute top-0 bottom-0 w-[2px] bg-blue-600 z-30 pointer-events-none before:content-[''] before:absolute before:top-0 before:left-1/2 before:transform before:-translate-x-1/2 before:border-x-4 before:border-x-transparent before:border-t-6 before:border-t-blue-600 shadow-[0_0_8px_rgba(37,99,235,0.6)]"
            style={{ left: `${currentTime * pixelsPerSecond}px` }}
          ></div>

        </div>
      </div>
    </div>
  );
};
