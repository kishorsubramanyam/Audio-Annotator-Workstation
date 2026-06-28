/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef } from "react";
import { 
  Play, 
  Pause, 
  ChevronLeft, 
  ChevronRight, 
  Plus, 
  Upload, 
  HardDrive, 
  CloudRain,
  CloudLightning,
  Sparkles,
  RefreshCw,
  FolderOpen
} from "lucide-react";
import { AnnotationProject } from "../types";

interface HeaderMenuBarProps {
  currentProject: AnnotationProject;
  projects: AnnotationProject[];
  onSelectProject: (id: string) => void;
  onNewProject: () => void;
  isPlaying: boolean;
  onTogglePlay: () => void;
  playbackSpeed: number;
  onChangeSpeed: (speed: number) => void;
  currentTime: number;
  onSeek: (time: number) => void;
  onAudioUpload: (file: File) => void;
  cloudSyncEnabled: boolean;
  onToggleCloudSync: () => void;
  isSyncing: boolean;
  onTriggerSync: () => void;
}

export const HeaderMenuBar: React.FC<HeaderMenuBarProps> = ({
  currentProject,
  projects,
  onSelectProject,
  onNewProject,
  isPlaying,
  onTogglePlay,
  playbackSpeed,
  onChangeSpeed,
  currentTime,
  onSeek,
  onAudioUpload,
  cloudSyncEnabled,
  onToggleCloudSync,
  isSyncing,
  onTriggerSync,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainingSecs = Math.floor(secs % 60);
    const ms = Math.floor((secs % 1) * 1000);
    return `${mins.toString().padStart(2, "0")}:${remainingSecs.toString().padStart(2, "0")}.${ms.toString().padStart(3, "0")}`;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      onAudioUpload(files[0]);
    }
  };

  return (
    <header className="flex flex-col bg-[#1E293B] text-slate-100 border-b border-slate-200 font-sans shadow-sm shrink-0 select-none">
      {/* File Menu / Title Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-[#0F172A] border-b border-slate-800 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 bg-blue-500 rounded-full animate-pulse"></span>
            <span className="font-mono tracking-wider text-slate-300 uppercase font-bold">VOICEANNOTATE PRO</span>
            <span className="text-[10px] ml-2 px-1 rounded bg-slate-850 text-amber-500 font-semibold border border-amber-500/20">DESKTOP CONSOLE</span>
          </div>
          <div className="flex gap-3 text-slate-400 font-medium">
            <button className="hover:text-white transition-colors cursor-pointer" onClick={onNewProject}>File</button>
            <button className="hover:text-white transition-colors">Edit</button>
            <button className="hover:text-white transition-colors">View</button>
            <button className="hover:text-white transition-colors" onClick={() => fileInputRef.current?.click()}>Import Audio</button>
            <button className="hover:text-white transition-colors" onClick={onTriggerSync}>Sync</button>
          </div>
        </div>
        
        {/* Sync Indicator */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleCloudSync}
              className={`flex items-center gap-1.5 px-2 py-0.5 rounded transition ${
                cloudSyncEnabled 
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 font-medium" 
                  : "bg-amber-500/15 text-amber-500 border border-amber-500/20 font-medium"
              } cursor-pointer`}
              title={cloudSyncEnabled ? "Cloud-Sync Enabled" : "Offline-Only Mode"}
            >
              {cloudSyncEnabled ? <CloudLightning className="w-3.5 h-3.5" /> : <CloudRain className="w-3.5 h-3.5" />}
              <span>{cloudSyncEnabled ? "Cloud Auto-Sync" : "Local Storage Mode"}</span>
            </button>

            {cloudSyncEnabled && (
              <button 
                onClick={onTriggerSync}
                className="hover:bg-slate-800 p-1 rounded transition text-slate-300"
                disabled={isSyncing}
                title="Force Sync"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin text-emerald-400" : ""}`} />
              </button>
            )}
          </div>
          
          <div className="flex items-center gap-1.5 font-mono text-slate-300">
            <HardDrive className="w-3.5 h-3.5 text-blue-400" />
            <span>ID: {currentProject.id.slice(0, 10)}...</span>
          </div>
        </div>
      </div>

      {/* Main Playback / Controls Row (Styled as crisp light-gray .playback-controls) */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 p-3 px-6 bg-[#f8fafc] text-[#1e293b]">
        
        {/* Left: Project selector & Actions */}
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex flex-col">
            <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Active Workspace File</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <FolderOpen className="w-4 h-4 text-blue-600 shrink-0" />
              <select
                value={currentProject.id}
                onChange={(e) => onSelectProject(e.target.value)}
                className="bg-white text-slate-800 font-mono text-xs font-semibold rounded px-2.5 py-1.5 pr-8 border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.language})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button 
            type="button"
            onClick={onNewProject}
            className="flex items-center gap-1 bg-[#2563EB] hover:bg-blue-700 font-semibold text-xs px-2.5 py-2.5 rounded shadow mt-4 text-white hover:shadow-md transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Project</span>
          </button>
        </div>

        {/* Center: Playback controller engine */}
        <div className="flex flex-col items-center gap-1.5 w-full md:w-auto">
          <div className="flex items-center gap-4 bg-white p-1.5 px-4 rounded-full border border-slate-200 shadow-sm max-w-full">
            {/* Rewind */}
            <button 
              onClick={() => onSeek(Math.max(0, currentTime - 5))}
              className="text-slate-500 hover:text-slate-800 p-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
              title="Jump Back 5s"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Play trigger */}
            <button
              onClick={onTogglePlay}
              className={`p-3.5 rounded-full shadow text-white transition transform active:scale-95 cursor-pointer ${
                isPlaying ? "bg-amber-500 hover:bg-amber-600" : "bg-blue-600 hover:bg-blue-700"
              }`}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            >
              {isPlaying ? <Pause className="w-5 h-5 fill-white" /> : <Play className="w-5 h-5 fill-white" />}
            </button>

            {/* Fast forward */}
            <button 
              onClick={() => onSeek(Math.min(currentProject.audioDuration, currentTime + 5))}
              className="text-slate-500 hover:text-slate-800 p-1.5 rounded-full hover:bg-slate-100 transition cursor-pointer"
              title="Jump Forward 5s"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            {/* Speeds button-slider group */}
            <div className="h-6 w-px bg-slate-200 mx-1"></div>
            
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-bold">Speed:</span>
              <div className="flex rounded bg-slate-100 border border-slate-200 p-0.5">
                {[0.5, 0.75, 1.0, 1.25, 1.5, 2.0].map((spd) => (
                  <button
                    key={spd}
                    onClick={() => onChangeSpeed(spd)}
                    className={`px-1.5 py-0.5 text-[9px] font-mono rounded font-bold cursor-pointer transition ${
                      playbackSpeed === spd 
                        ? "bg-blue-600 text-white shadow-sm" 
                        : "text-slate-600 hover:text-slate-950"
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Time tracker */}
          <div className="flex items-center gap-2">
            <span className="text-xl font-mono font-semibold tracking-wider text-blue-600">
              {formatTime(currentTime)}
            </span>
            <span className="text-xs font-mono text-slate-400">/</span>
            <span className="text-xs font-mono text-slate-600">
              {formatTime(currentProject.audioDuration)}
            </span>
          </div>
        </div>

        {/* Right: Sound Wave Import, Stats */}
        <div className="flex items-center gap-4.5 w-full md:w-auto justify-end">
          <div className="text-right hidden lg:block">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Acoustic Reference</div>
            <div className="text-xs font-mono text-slate-700 max-w-[180px] truncate" title={currentProject.audioName}>
              {currentProject.audioName}
            </div>
          </div>

          <div className="flex flex-col gap-1 items-end">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-950 text-xs px-3 py-2 rounded border border-slate-300 shadow-sm cursor-pointer transition"
              title="Import local WAV or MP3 audio mapping"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Import Audio</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept="audio/*"
              className="hidden"
            />
            {currentProject.audioUrl && (
              <span className="text-[9px] font-mono text-emerald-600 flex items-center gap-0.5 font-bold">
                <Sparkles className="w-2.5 h-2.5 text-emerald-500" /> Real Audio Layer Loaded!
              </span>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
