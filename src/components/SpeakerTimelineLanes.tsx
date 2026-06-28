/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Re-designed Speaker Timeline Lanes component matching the exact uploaded mockup specifications.
 */

import React, { useRef, useState, useEffect } from "react";
import { 
  Play, Pause, ChevronDown, ChevronRight, Activity, Clock, 
  HelpCircle, Volume2, AlertCircle, Save, RotateCcw, Undo2, CheckCircle 
} from "lucide-react";
import { Speaker, Segment } from "../types";
import { EMOTIONS_CONFIG, NOISES_CONFIG } from "../segmentData";

interface SpeakerTimelineLanesProps {
  speakers: Speaker[];
  segments: Segment[];
  currentTime: number;
  pixelsPerSecond: number;
  audioDuration: number;
  onSeek: (time: number) => void;
  onUpdateSegmentTiming: (segmentId: string, startTime: number, endTime: number) => void;
  onUnplaceSegment: (segmentId: string) => void;
  onOpenEmotionMenu: (segmentId: string, x: number, y: number) => void;
  onDropSegmentOnLane: (segmentId: string, speakerId: string, timeSeconds: number) => void;
  draggedSegmentId: string | null;
  selectedSegmentId: string | null;
  onSelectSegment: (id: string | null) => void;
  playlistAudioPlaying: boolean;
  onToggleTrackAudio: (speakerId: string) => void;
  activePlayingSpeakerId: string | null;
  transcriptOrderViolations: string[]; // Segment IDs out of order

  // Zoom and Alignment Action props
  zoomLevel: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomFit: () => void;
  onSave: () => void;
  onRemoveAll: () => void;
  onStartOver: () => void;
  onUndo: () => void;
  canUndo: boolean;
}

const LABEL_PANEL_WIDTH = 112; // compact sidebar width to naturally display <Spea 

export const SpeakerTimelineLanes: React.FC<SpeakerTimelineLanesProps> = ({
  speakers,
  segments,
  currentTime,
  pixelsPerSecond,
  audioDuration,
  onSeek,
  onUpdateSegmentTiming,
  onUnplaceSegment,
  onOpenEmotionMenu,
  onDropSegmentOnLane,
  draggedSegmentId,
  selectedSegmentId,
  onSelectSegment,
  playlistAudioPlaying,
  onToggleTrackAudio,
  activePlayingSpeakerId,
  transcriptOrderViolations,

  zoomLevel,
  onZoomIn,
  onZoomOut,
  onZoomFit,
  onSave,
  onRemoveAll,
  onStartOver,
  onUndo,
  canUndo,
}) => {
  const lanesContainerRef = useRef<HTMLDivElement>(null);
  const scrollbarTrackRef = useRef<HTMLDivElement>(null);
  const scrollbarThumbRef = useRef<HTMLDivElement>(null);

  // Expanded track state (collapsible lanes)
  const [collapsedLanes, setCollapsedLanes] = useState<Record<string, boolean>>({});

  // Local drag action states
  const [activeResizerSegmentId, setActiveResizerSegmentId] = useState<string | null>(null);
  const [activeResizerType, setActiveResizerType] = useState<"move" | "left" | "right" | null>(null);
  const [dragStartMouseX, setDragStartMouseX] = useState<number>(0);
  const [dragStartTimes, setDragStartTimes] = useState<{ start: number; end: number }>({ start: 0, end: 0 });

  // Scroll Sync states for horizontal custom scrollbar
  const [scrollPercentage, setScrollPercentage] = useState<number>(0);
  const [isScrollingCustom, setIsScrollingCustom] = useState<boolean>(false);
  const [dragScrollStartX, setDragScrollStartX] = useState<number>(0);
  const [dragScrollLeft, setDragScrollLeft] = useState<number>(0);

  const timelineWidth = audioDuration * pixelsPerSecond;
  const placedCount = segments.filter((s) => s.placed).length;

  useEffect(() => {
    const activeWord = segments.find(
      (w) => w.placed && currentTime >= w.startTime && currentTime <= w.endTime
    );
    if (activeWord) {
      onSelectSegment(activeWord.id);
    }
  }, [currentTime]);

  const toggleLaneCollapse = (spkId: string) => {
    setCollapsedLanes((prev) => ({
      ...prev,
      [spkId]: !prev[spkId],
    }));
  };

  // Convert timeline client X to exact time-seconds
  const getTimeFromEvent = (clientX: number): number => {
    if (!lanesContainerRef.current) return 0;
    const rect = lanesContainerRef.current.getBoundingClientRect();
    const scrollLeft = lanesContainerRef.current.scrollLeft;
    const relativeX = clientX - rect.left - LABEL_PANEL_WIDTH + scrollLeft;
    return Math.max(0, Math.min(audioDuration, relativeX / pixelsPerSecond));
  };

  // Click on Ruler/Track seeking
  const handleTimelineSeekingClick = (clientX: number) => {
    const time = getTimeFromEvent(clientX);
    onSeek(time);
  };

  const handleLaneDragOver = (e: React.DragEvent, speakerId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  };

  const handleLaneDrop = (e: React.DragEvent, speakerId: string) => {
    e.preventDefault();
    const segmentId = e.dataTransfer.getData("text/plain") || draggedSegmentId;
    if (!segmentId) return;

    const time = getTimeFromEvent(e.clientX);
    onDropSegmentOnLane(segmentId, speakerId, time);
  };

  // POINTER EVENT DRAG INTERACTION (Horizontal segment adjustment)
  const handleSegmentPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    segmentId: string,
    type: "move" | "left" | "right"
  ) => {
    e.stopPropagation();
    const segment = segments.find((s) => s.id === segmentId);
    if (!segment) return;

    onSelectSegment(segmentId);
    setActiveResizerSegmentId(segmentId);
    setActiveResizerType(type);
    setDragStartMouseX(e.clientX);
    setDragStartTimes({ start: segment.startTime, end: segment.endTime });
    
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
  };

  const handleSegmentPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activeResizerSegmentId || !activeResizerType) return;
    e.stopPropagation();

    const deltaX = e.clientX - dragStartMouseX;
    const deltaSeconds = deltaX / pixelsPerSecond;
    const duration = dragStartTimes.end - dragStartTimes.start;

    let nextStart = dragStartTimes.start;
    let nextEnd = dragStartTimes.end;

    if (activeResizerType === "move") {
      nextStart = Math.max(0, dragStartTimes.start + deltaSeconds);
      nextEnd = nextStart + duration;
      if (nextEnd > audioDuration) {
        nextEnd = audioDuration;
        nextStart = nextEnd - duration;
      }
    } else if (activeResizerType === "left") {
      nextStart = Math.max(0, Math.min(dragStartTimes.end - 0.2, dragStartTimes.start + deltaSeconds));
    } else if (activeResizerType === "right") {
      nextEnd = Math.max(dragStartTimes.start + 0.2, Math.min(audioDuration, dragStartTimes.end + deltaSeconds));
    }

    onUpdateSegmentTiming(activeResizerSegmentId, nextStart, nextEnd);
  };

  const handleSegmentPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeResizerSegmentId) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setActiveResizerSegmentId(null);
      setActiveResizerType(null);
    }
  };

  const handleTimelineScroll = () => {
    if (!lanesContainerRef.current) return;
    const container = lanesContainerRef.current;
    const maxScroll = container.scrollWidth - container.clientWidth;
    if (maxScroll <= 0) {
      setScrollPercentage(0);
      return;
    }
    const currentPercent = (container.scrollLeft / maxScroll) * 100;
    setScrollPercentage(currentPercent);
  };

  const handleCustomScrollbarPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrollbarTrackRef.current || !scrollbarThumbRef.current || !lanesContainerRef.current) return;
    e.stopPropagation();
    setIsScrollingCustom(true);
    setDragScrollStartX(e.clientX);
    setDragScrollLeft(lanesContainerRef.current.scrollLeft);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCustomScrollbarPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isScrollingCustom || !scrollbarTrackRef.current || !lanesContainerRef.current) return;
    
    const deltaX = e.clientX - dragScrollStartX;
    const trackWidth = scrollbarTrackRef.current.clientWidth;
    const container = lanesContainerRef.current;
    const maxScrollLeft = container.scrollWidth - container.clientWidth;
    if (maxScrollLeft <= 0) return;

    const scrollRatio = deltaX / trackWidth;
    const additionalScroll = scrollRatio * maxScrollLeft;
    container.scrollLeft = Math.min(maxScrollLeft, Math.max(0, dragScrollLeft + additionalScroll * 1.5));
  };

  const handleCustomScrollbarPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setIsScrollingCustom(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  // Auto scroll timeline center playhead
  useEffect(() => {
    if (lanesContainerRef.current && !activeResizerSegmentId && !isScrollingCustom) {
      const container = lanesContainerRef.current;
      const playheadX = currentTime * pixelsPerSecond + LABEL_PANEL_WIDTH; 
      const containerWidth = container.clientWidth;
      const scrollLeft = container.scrollLeft;

      if (playheadX > scrollLeft + containerWidth * 0.8 || playheadX < scrollLeft + containerWidth * 0.1) {
        container.scrollTo({
          left: playheadX - containerWidth * 0.5,
          behavior: "smooth"
        });
      }
    }
  }, [currentTime, pixelsPerSecond, activeResizerSegmentId, isScrollingCustom]);

  const getRulerTicks = () => {
    const ticks: number[] = [];
    const step = pixelsPerSecond < 35 ? 2.5 : pixelsPerSecond < 65 ? 0.5 : 0.2;
    const numTicks = Math.ceil(audioDuration / step);
    for (let i = 0; i <= numTicks; i++) {
      ticks.push(i * step);
    }
    return ticks;
  };

  const formatTickLabel = (sec: number): string => {
    if (sec === 0) return "0.0";
    const minutes = Math.floor(sec / 60);
    const remainingSeconds = sec % 60;
    const formattedSec = remainingSeconds < 10 ? `0${remainingSeconds.toFixed(1)}` : remainingSeconds.toFixed(1);
    return `${minutes}:${formattedSec}`;
  };

  // Continuous background voice waveforms with beautiful dense outlines & transparent fill matching Reference Image
  const generateWaveformPathStr = (speakerId: string, width: number, height: number): string => {
    const points: string[] = [];
    const divisions = 240;
    const middleY = height / 2;

    const seed = speakerId === "noise" ? 77 : speakerId === "spk-1" ? 33 : 99;
    const getSeedRandom = (i: number) => {
      const x = Math.sin(i * 9.81 + seed) * 31415.9265;
      return x - Math.floor(x);
    };

    points.push(`M 0,${middleY}`);

    for (let i = 0; i < divisions; i++) {
      const x = (i / divisions) * width;
      // Speech active phrase envelopes vs brief pause intervals
      const phraseEnv = Math.sin((i / 15) * Math.PI) * Math.cos((i / 80) * Math.PI);
      const frequencyJitter = 0.25 + 0.75 * getSeedRandom(i);
      const silenceKey = Math.sin((i / divisions) * Math.PI * 14) > -0.45 ? 1 : 0.04;
      const amplitude = Math.max(1.5, Math.min(height * 0.42, Math.abs(phraseEnv * frequencyJitter) * (height * 0.45) * silenceKey));
      points.push(`L ${x.toFixed(1)},${(middleY - amplitude).toFixed(1)}`);
    }

    for (let i = divisions - 1; i >= 0; i--) {
      const x = (i / divisions) * width;
      const phraseEnv = Math.sin((i / 15) * Math.PI) * Math.cos((i / 80) * Math.PI);
      const frequencyJitter = 0.25 + 0.75 * getSeedRandom(i);
      const silenceKey = Math.sin((i / divisions) * Math.PI * 14) > -0.45 ? 1 : 0.04;
      const amplitude = Math.max(1.5, Math.min(height * 0.42, Math.abs(phraseEnv * frequencyJitter) * (height * 0.45) * silenceKey));
      points.push(`L ${x.toFixed(1)},${(middleY + amplitude).toFixed(1)}`);
    }

    points.push(`Z`);
    return points.join(" ");
  };

  return (
    <div className="flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden select-none mb-6">
      
      {/* ===================================================================
          1. INTEGRATED WORKBENCH COMPACT ACTIONS TOOLBAR (EXACT IMAGE LOOK)
          =================================================================== */}
      <div className="px-6 py-4 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 shrink-0 font-sans select-none">
        
        {/* Zoom Operators */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-550 font-sans mr-1">Zoom:</span>
          
          <button 
            onClick={onZoomOut}
            className="w-8 h-8 flex items-center justify-center border border-slate-205 bg-white hover:bg-slate-50 text-slate-700 text-sm font-extrabold rounded-lg cursor-pointer transition shadow-3xs"
            title="De-zoom ruler scale"
            disabled={zoomLevel <= 50}
          >
            &ndash;
          </button>
          
          <div className="w-16 h-8 flex items-center justify-center border border-slate-205 bg-slate-50/50 text-slate-705 text-xs font-bold rounded-lg font-mono min-w-[64px]">
            {zoomLevel}%
          </div>
          
          <button 
            onClick={onZoomIn}
            className="w-8 h-8 flex items-center justify-center border border-slate-205 bg-white hover:bg-slate-50 text-slate-700 text-sm font-extrabold rounded-lg cursor-pointer transition shadow-3xs"
            title="Zoom inside lanes waveforms"
            disabled={zoomLevel >= 200}
          >
            +
          </button>
 
          <button 
            onClick={onZoomFit}
            className="px-3.5 h-8 flex items-center justify-center border border-slate-205 bg-white hover:bg-slate-50 font-bold text-xs text-slate-705 transition cursor-pointer shadow-3xs rounded-lg ml-0.5"
            title="Restore default scale"
          >
            Fit
          </button>
        </div>

        {/* Separator / Actions bar */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="h-6 w-px bg-slate-200 mx-1 hidden sm:block"></div>

          {/* Save Action */}
          <button
            onClick={onSave}
            className="flex items-center gap-1.5 h-8 px-3.5 border border-blue-200 text-blue-650 hover:bg-blue-50/50 bg-white rounded-lg text-xs font-bold transition shadow-3xs cursor-pointer"
          >
            <span className="text-[14px]">💾</span>
            <span>Save</span>
          </button>

          {/* Remove All */}
          <button
            onClick={onRemoveAll}
            className="flex items-center gap-1.5 h-8 px-3.5 border border-amber-500/60 text-amber-650 hover:bg-amber-50/50 bg-white rounded-lg text-xs font-extrabold transition shadow-3xs cursor-pointer"
          >
            <span className="text-[13px] font-bold">&ndash;</span>
            <span>Remove All</span>
          </button>

          {/* Start Over */}
          <button
            onClick={onStartOver}
            className="flex items-center gap-1.5 h-8 px-3.5 border border-red-200 hover:border-red-300 text-red-650 hover:bg-red-50 bg-white rounded-lg text-xs font-bold transition shadow-3xs cursor-pointer"
          >
            <span className="text-[13px]">⟲</span>
            <span>Start Over</span>
          </button>

          {/* Undo */}
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className="flex items-center gap-1.5 h-8 px-3.5 border border-slate-205 text-slate-650 hover:bg-slate-50 bg-white rounded-lg text-xs font-bold transition shadow-3xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <span className="text-[13px]">⎌</span>
            <span>Undo</span>
          </button>
        </div>
      </div>

      {/* ===================================================================
          2. SCROLLABLE LANES & RULER SCROLLER AREA
          =================================================================== */}
      <div 
        ref={lanesContainerRef}
        onScroll={handleTimelineScroll}
        className="overflow-x-auto overflow-y-hidden relative min-h-[260px] border-b border-slate-100"
        id="lanes-scroller-viewport"
      >
        <div 
          className="relative flex flex-col pt-9"
          style={{ width: `${timelineWidth + LABEL_PANEL_WIDTH}px` }} 
        >
          {/* Timeline Height Vertical Alignment Ruler */}
          <div 
            onClick={(e) => handleTimelineSeekingClick(e.clientX)}
            className="absolute top-0 left-[112px] right-0 h-9 bg-slate-50/70 border-b border-slate-150 flex items-center cursor-ew-resize hover:bg-slate-100/30 transition-colors z-20"
          >
            {getRulerTicks().map((tickSec) => {
              const tickLeft = tickSec * pixelsPerSecond;
              return (
                <div 
                  key={tickSec}
                  className="absolute transform -translate-x-1/2 flex flex-col items-center h-full pt-1.5"
                  style={{ left: `${tickLeft}px` }}
                >
                  <span className="text-[9px] font-bold text-slate-500 font-mono tracking-tight select-none">
                    {formatTickLabel(tickSec)}
                  </span>
                  <div className="w-px h-1.5 bg-slate-300 mt-auto"></div>
                </div>
              );
            })}
          </div>

          {/* Vertical Playhead Cursor Sweeper overlay */}
          <div 
            className="absolute top-0 bottom-0 w-0.5 bg-blue-600 transition-shadow z-35 pointer-events-none"
            style={{ 
              left: `${currentTime * pixelsPerSecond + LABEL_PANEL_WIDTH}px`,
              boxShadow: "0 0 10px rgba(37, 99, 235, 0.9)"
            }}
          >
            <div className="absolute -top-[1px] -left-1 w-2.5 h-2.5 bg-blue-600 rounded-full border-2 border-white shadow-sm"></div>
          </div>

          {/* Single Stack Lanes */}
          {speakers.map((spk) => {
            const isCollaborator = spk.id !== "noise";
            const laneSegments = segments.filter((s) => s.placed && s.speakerId === spk.id);
            const isDraggedActive = draggedSegmentId !== null && segments.find(s => s.id === draggedSegmentId)?.speakerId === spk.id;
            const isCollapsed = collapsedLanes[spk.id] || false;

            return (
              <div
                key={spk.id}
                onDragOver={(e) => handleLaneDragOver(e, spk.id)}
                onDrop={(e) => handleLaneDrop(e, spk.id)}
                className={`relative flex items-center transition-colors border-b border-slate-100 ${
                  isDraggedActive 
                    ? "bg-blue-50/10" 
                    : "hover:bg-slate-50/5"
                }`}
                style={{ height: isCollapsed ? "44px" : "80px" }}
              >
                {/* Lane Sticky Label panel (Compact Layout matches screenshot) */}
                <div 
                  className="absolute left-0 top-0 bottom-0 shrink-0 bg-[#f8fafc]/95 border-r border-slate-200/80 flex items-center px-2.5 gap-2 z-10 select-none cursor-default shadow-xs"
                  style={{ width: `${LABEL_PANEL_WIDTH}px` }}
                >
                  {/* Collapser Chevron arrow */}
                  <button 
                    onClick={() => toggleLaneCollapse(spk.id)}
                    className="p-0.5 rounded hover:bg-slate-200/80 text-slate-400 hover:text-slate-650 transition-colors cursor-pointer"
                  >
                    {isCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  {/* Play preview segment audio trigger button */}
                  <button 
                    onClick={() => onToggleTrackAudio(spk.id)}
                    className={`w-5.5 h-5.5 rounded-md flex items-center justify-center transition border cursor-pointer ${
                      activePlayingSpeakerId === spk.id && playlistAudioPlaying
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-white hover:bg-slate-50 text-slate-500 border-slate-200 shadow-2xs"
                    }`}
                  >
                    {activePlayingSpeakerId === spk.id && playlistAudioPlaying ? (
                      <Pause className="w-3 h-3 fill-current" />
                    ) : (
                      <Play className="w-3 h-3 fill-current ml-0.5" />
                    )}
                  </button>

                  {/* Dot + Truncated Label */}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span 
                      className="w-2.5 h-2.5 rounded-full inline-block shrink-0 shadow-3xs"
                      style={{ backgroundColor: spk.color }}
                    ></span>
                    <span className="text-xs font-extrabold text-slate-700 font-sans tracking-tight truncate select-none">
                      {spk.id === "noise" ? "Noise" : "<Spea"}
                    </span>
                  </div>
                </div>

                {/* TIMELINE TRACKS AREA */}
                <div 
                  className="absolute inset-0 left-[112px] right-0 h-full flex items-center"
                  onClick={(e) => handleTimelineSeekingClick(e.clientX)}
                >
                  {/* Dynamic Speech Waves drawing background with precise filled outlines */}
                  {!isCollapsed && (
                    <div className="absolute inset-0 flex items-center pointer-events-none select-none">
                      <svg width="100%" height="80" className="w-full h-[80px]">
                        <path 
                          d={generateWaveformPathStr(spk.id, timelineWidth, 80)} 
                          fill={spk.color} 
                          fillOpacity={0.16}
                          stroke={spk.color}
                          strokeOpacity={0.5}
                          strokeWidth={1}
                        />
                      </svg>
                    </div>
                  )}

                  {/* Highlights/Guide indicators when segment dragged/dropped */}
                  {isDraggedActive && (
                    <div 
                      className="absolute inset-x-0 top-1 bottom-1 border-2 border-dashed rounded-lg animate-pulse flex items-center justify-center pointer-events-none z-20"
                      style={{ 
                        borderColor: spk.color, 
                        backgroundColor: `${spk.color}12`,
                        boxShadow: `0 0 12px ${spk.color}25`
                      }}
                    >
                      <span 
                        className="text-[10px] uppercase tracking-wider font-bold block px-3 py-1 rounded-full shadow-sm border font-mono text-center"
                        style={{ 
                          color: spk.color, 
                          backgroundColor: "#ffffff",
                          borderColor: `${spk.color}35`
                        }}
                      >
                        Drop {spk.name} block here
                      </span>
                    </div>
                  )}

                  {/* PLACED SEGMENTS BLOCKS CONTAINER */}
                  <div className="absolute inset-x-0 top-0 bottom-0 z-10">
                    {laneSegments.map((seg) => {
                      const leftVal = seg.startTime * pixelsPerSecond;
                      const widthVal = (seg.endTime - seg.startTime) * pixelsPerSecond;
                      const isSelected = selectedSegmentId === seg.id;
                      const isNoise = seg.speakerId === "noise";
                      const configEmotion = isNoise
                        ? NOISES_CONFIG.find((n) => n.id === seg.emotion)
                        : EMOTIONS_CONFIG.find((e) => e.id === seg.emotion);
                      const isViolation = transcriptOrderViolations.includes(seg.id);

                      return (
                        <div
                          key={seg.id}
                          onPointerDown={(e) => handleSegmentPointerDown(e, seg.id, "move")}
                          onPointerMove={handleSegmentPointerMove}
                          onPointerUp={handleSegmentPointerUp}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            onUnplaceSegment(seg.id);
                          }}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onOpenEmotionMenu(seg.id, e.clientX, e.clientY);
                          }}
                          className={`absolute inset-y-2.5 rounded-xl border-2 flex items-center justify-between px-3 select-none transition-shadow ${
                            isSelected
                              ? "shadow-md bg-white border-blue-500"
                              : isViolation
                              ? "bg-red-50 border-red-500 text-red-700 animate-pulse"
                              : "bg-white hover:bg-slate-50 hover:border-slate-350 shadow-2xs border-slate-205"
                          }`}
                          style={{
                            left: `${leftVal}px`,
                            width: `${Math.max(48, widthVal)}px`,
                            borderLeftColor: spk.color,
                            borderLeftWidth: "6px",
                            opacity: isSelected ? 0.85 : 0.70
                          }}
                        >
                          {/* L resizer handle */}
                          <div
                            onPointerDown={(e) => handleSegmentPointerDown(e, seg.id, "left")}
                            onPointerMove={handleSegmentPointerMove}
                            onPointerUp={handleSegmentPointerUp}
                            className="absolute -left-1 top-0 bottom-0 w-2.5 hover:bg-blue-600/20 active:bg-blue-600/45 cursor-ew-resize z-20 rounded-l"
                          ></div>

                          {/* Content text */}
                          <div className="flex-1 flex items-center gap-1.5 min-w-0 pr-1 select-none pointer-events-none">
                            <span 
                              className="w-5 h-5 rounded-full flex items-center justify-center font-bold font-sans text-[9px] text-white shrink-0 shadow-lg"
                              style={{ backgroundColor: spk.color }}
                            >
                              S{seg.index}
                            </span>
                            
                            <span className="text-[11px] font-bold text-slate-705 truncate max-w-full leading-snug">
                              {seg.text}
                            </span>
                          </div>

                          {/* Right Emotion or Warning indicators */}
                          <div className="flex items-center gap-1.5 shrink-0 select-none">
                            {isViolation && (
                              <AlertCircle className="w-4 h-4 text-red-500 shrink-0" title="Out of order!" />
                            )}
                            {seg.emotion ? (
                              <span className="text-sm select-none p-0.5">
                                {configEmotion?.emoji}
                              </span>
                            ) : (
                              <span 
                                className="w-5 h-5 rounded-lg border border-dashed border-red-300 bg-red-50 text-[10px] flex items-center justify-center font-bold text-red-650 px-1 shrink-0 animate-bounce cursor-pointer leading-none"
                                title={isNoise ? "Set background noise label" : "Set voice emotion"}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenEmotionMenu(seg.id, e.clientX || 200, e.clientY || 200);
                                }}
                              >
                                ?
                              </span>
                            )}
                          </div>

                          {/* R resizer handle */}
                          <div
                            onPointerDown={(e) => handleSegmentPointerDown(e, seg.id, "right")}
                            onPointerMove={handleSegmentPointerMove}
                            onPointerUp={handleSegmentPointerUp}
                            className="absolute -right-1 top-0 bottom-0 w-2.5 hover:bg-blue-600/20 active:bg-blue-600/45 cursor-ew-resize z-20 rounded-r"
                          ></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ===================================================================
          3. SCROLLER CAROUSEL TRACK BAR WITH EXACT IMAGE FLANK ARROWS
          =================================================================== */}
      <div className="p-3 bg-slate-50/50 border-t border-slate-100 flex items-center justify-center relative w-full select-none">
        
        {/* Left Arrow Icon Indicator */}
        <button 
          onClick={() => {
            if (lanesContainerRef.current) lanesContainerRef.current.scrollLeft -= 100;
          }}
          className="absolute left-4.5 text-slate-400 hover:text-slate-600 cursor-pointer text-xs"
        >
          &#9664;
        </button>

        {/* Sync horizontal Scroll slider track */}
        <div 
          ref={scrollbarTrackRef}
          onPointerDown={handleCustomScrollbarPointerDown}
          onPointerMove={handleCustomScrollbarPointerMove}
          onPointerUp={handleCustomScrollbarPointerUp}
          className="w-[85%] h-3 bg-slate-200/60 rounded-full relative overflow-hidden cursor-pointer shadow-inner"
        >
          <div 
            ref={scrollbarThumbRef}
            className="absolute top-[1.5px] h-2 rounded-full col-span-12 bg-slate-400/80 hover:bg-slate-500/95 active:bg-slate-650 transition-colors cursor-grab"
            style={{ 
              left: `${scrollPercentage}%`,
              width: "15%",
              transform: "translateX(-50%)"
            }}
          ></div>
        </div>

        {/* Right Arrow Icon Indicator */}
        <button 
          onClick={() => {
            if (lanesContainerRef.current) lanesContainerRef.current.scrollLeft += 100;
          }}
          className="absolute right-4.5 text-slate-400 hover:text-slate-600 cursor-pointer text-xs"
        >
          &#9654;
        </button>
      </div>

      {/* ===================================================================
          4. FOOTER CARD INFORMATION ROW (EXACT IMAGE LOOK)
          =================================================================== */}
      <div className="px-5 py-3.5 bg-white border-t border-slate-100 flex items-center text-xs font-bold text-slate-550 font-sans tracking-tight">
        {placedCount} / {segments.length} segments placed.
      </div>
    </div>
  );
};
