/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { 
  Languages, 
  MapPin, 
  Users, 
  Plus, 
  Trash2, 
  VolumeX, 
  Layers, 
  MessageSquare,
  Clock,
  Settings,
  X,
  Sparkles
} from "lucide-react";
import { AnnotationProject, Speaker, OverlapAnnotation, NoiseAnnotation } from "../types";
import { PRESET_LANGUAGES } from "../demoData";

interface LeftSidebarProps {
  project: AnnotationProject;
  currentTime: number;
  onUpdateMetadata: (language: string, dialect: string) => void;
  onAddSpeaker: (speaker: Omit<Speaker, "id">) => void;
  onDeleteSpeaker: (id: string) => void;
  onUpdateSpeaker: (id: string, updatedFields: Partial<Speaker>) => void;
  onAddOverlap: (overlap: Omit<OverlapAnnotation, "id">) => void;
  onDeleteOverlap: (id: string) => void;
  onAddNoise: (noise: Omit<NoiseAnnotation, "id">) => void;
  onDeleteNoise: (id: string) => void;
  onSeek: (time: number) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  project,
  currentTime,
  onUpdateMetadata,
  onAddSpeaker,
  onDeleteSpeaker,
  onUpdateSpeaker,
  onAddOverlap,
  onDeleteOverlap,
  onAddNoise,
  onDeleteNoise,
  onSeek,
}) => {
  const [activeTab, setActiveTab] = useState<"metadata" | "speakers" | "overlaps" | "noises">("metadata");

  // State for creating new speaker
  const [newSpkName, setNewSpkName] = useState("");
  const [newSpkColor, setNewSpkColor] = useState("#8B5CF6");
  const [newSpkRole, setNewSpkRole] = useState("Informant");
  const [newSpkDialect, setNewSpkDialect] = useState("");

  // State for creating new overlap
  const [newOvLabel, setNewOvLabel] = useState("Crosstalk");
  const [newOvStart, setNewOvStart] = useState("");
  const [newOvEnd, setNewOvEnd] = useState("");
  const [newOvSeverity, setNewOvSeverity] = useState<"low" | "medium" | "high">("medium");
  const [selectedOvSpks, setSelectedOvSpks] = useState<string[]>([]);

  // State for creating new noise element
  const [newNoiseType, setNewNoiseType] = useState<NoiseAnnotation["type"]>("cough");
  const [newNoiseStart, setNewNoiseStart] = useState("");
  const [newNoiseEnd, setNewNoiseEnd] = useState("");
  const [newNoiseIntensity, setNewNoiseIntensity] = useState<"soft" | "normal" | "loud">("normal");
  const [newNoiseNotes, setNewNoiseNotes] = useState("");

  const formatTimeShort = (secs: number) => {
    return `${secs.toFixed(2)}s`;
  };

  const handleCreateSpeaker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSpkName.trim()) return;
    onAddSpeaker({
      name: newSpkName.trim(),
      color: newSpkColor,
      role: newSpkRole,
      dialectNotes: newSpkDialect.trim() || undefined,
    });
    setNewSpkName("");
    setNewSpkDialect("");
  };

  const handleCreateOverlap = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseFloat(newOvStart) || currentTime;
    const end = parseFloat(newOvEnd) || Math.min(project.audioDuration, start + 2.0);
    
    onAddOverlap({
      label: newOvLabel.trim(),
      startTime: Math.max(0, start),
      endTime: Math.min(project.audioDuration, end),
      severity: newOvSeverity,
      speakersInvolved: selectedOvSpks.length > 0 ? selectedOvSpks : project.speakers.map(s => s.id).slice(0, 2),
      notes: ""
    });

    setNewOvStart("");
    setNewOvEnd("");
    setSelectedOvSpks([]);
  };

  const handleCreateNoise = (e: React.FormEvent) => {
    e.preventDefault();
    const start = parseFloat(newNoiseStart) || currentTime;
    const end = parseFloat(newNoiseEnd) || Math.min(project.audioDuration, start + 1.2);

    onAddNoise({
      type: newNoiseType,
      startTime: Math.max(0, start),
      endTime: Math.min(project.audioDuration, end),
      intensity: newNoiseIntensity,
      notes: newNoiseNotes.trim() || undefined
    });

    setNewNoiseStart("");
    setNewNoiseEnd("");
    setNewNoiseNotes("");
  };

  return (
    <aside className="w-[240px] bg-[#f8fafc] border-r border-[#cbd5e1] text-slate-800 flex flex-col shrink-0 overflow-y-auto select-none" id="left-sidebar-main">
      
      {/* Sidebar Tabs */}
      <nav className="flex bg-[#f1f5f9] border-b border-[#cbd5e1] text-center text-xs text-slate-500 font-medium font-sans divide-x divide-[#cbd5e1] shrink-0">
        <button
          onClick={() => setActiveTab("metadata")}
          className={`flex-1 py-3 hover:text-slate-900 cursor-pointer flex flex-col items-center gap-1 transition-all ${
            activeTab === "metadata" ? "bg-white text-blue-600 border-b-2 border-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Languages className="w-4 h-4" />
          <span>Metadata</span>
        </button>
        <button
          onClick={() => setActiveTab("speakers")}
          className={`flex-1 py-3 hover:text-slate-900 cursor-pointer flex flex-col items-center gap-1 transition-all ${
            activeTab === "speakers" ? "bg-white text-blue-600 border-b-2 border-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Speakers</span>
        </button>
        <button
          onClick={() => setActiveTab("overlaps")}
          className={`flex-1 py-3 hover:text-slate-900 cursor-pointer flex flex-col items-center gap-1 transition-all ${
            activeTab === "overlaps" ? "bg-white text-blue-600 border-b-2 border-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Overlays</span>
        </button>
        <button
          onClick={() => setActiveTab("noises")}
          className={`flex-1 py-3 hover:text-slate-900 cursor-pointer flex flex-col items-center gap-1 transition-all ${
            activeTab === "noises" ? "bg-white text-blue-600 border-b-2 border-blue-600 font-bold" : "text-slate-500"
          }`}
        >
          <VolumeX className="w-4 h-4" />
          <span>Noise</span>
        </button>
      </nav>

      {/* Dynamic Tab Body content */}
      <div className="flex-1 p-4 flex flex-col gap-5 overflow-y-auto">
        
        {/* ======================= METADATA TAB ======================= */}
        {activeTab === "metadata" && (
          <section className="flex flex-col gap-4.5 fade-in">
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2">
              <Languages className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Language & Dialect</h3>
            </div>

            <div>
              <label className="block text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1.5">
                Primary Language Frame
              </label>
              <select
                value={project.language}
                onChange={(e) => onUpdateMetadata(e.target.value, project.dialect)}
                className="w-full bg-white text-slate-800 border border-slate-300 rounded px-2.5 py-1.5 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
              >
                {PRESET_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>{lang}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] text-slate-500 uppercase tracking-wider font-bold mb-1.5">
                Dialect / Cultural Sub-classification
              </label>
              <div className="relative">
                <MapPin className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-450" />
                <input
                  type="text"
                  value={project.dialect}
                  onChange={(e) => onUpdateMetadata(project.language, e.target.value)}
                  placeholder="e.g. Appalachian, Basilectal Creole..."
                  className="w-full bg-white text-slate-800 border border-slate-300 rounded pl-8 pr-3 py-1.5 text-xs transition focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>
              <p className="text-[10px] text-slate-400 mt-1 italic leading-relaxed">
                Free-text designation holds cultural variants for ML-ready labels and phoneme mapping matrices.
              </p>
            </div>

            {/* Quick overview metric cards */}
            <div className="bg-[#f1f5f9] p-3 rounded border border-slate-200 flex flex-col gap-2.5 mt-2 shadow-sm">
              <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Project Audit Data</span>
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-white p-2 rounded border border-slate-200">
                  <span className="block text-lg font-mono font-bold text-blue-600">{project.words.length}</span>
                  <span className="text-[9px] text-slate-500 uppercase tracking-wide font-medium">Tracked Words</span>
                </div>
                <div className="bg-white p-2 rounded border border-slate-200">
                  <span className="block text-lg font-mono font-bold text-pink-600">{project.overlaps.length}</span>
                  <span className="text-[9px] text-slate-500 uppercase tracking-wide font-medium">Overlaps Tagged</span>
                </div>
              </div>
              <div className="text-[10px] text-slate-500 font-mono flex flex-col gap-1.5 border-t border-slate-200 pt-2 leading-relaxed">
                <span className="flex justify-between">
                  <span>Audio Source:</span>
                  <span className="text-slate-700 truncate max-w-[130px]" title={project.audioName}>{project.audioName}</span>
                </span>
                <span className="flex justify-between">
                  <span>File Duration:</span>
                  <span className="text-slate-700">{project.audioDuration} seconds</span>
                </span>
                <span className="flex justify-between">
                  <span>Last Modified:</span>
                  <span className="text-slate-700">{new Date(project.lastModified).toLocaleDateString()}</span>
                </span>
              </div>
            </div>
          </section>
        )}

        {/* ======================= SPEAKERS TAB ======================= */}
        {activeTab === "speakers" && (
          <section className="flex flex-col gap-4 fade-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-1.5">
                <Users className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Lane Speakers</h3>
              </div>
              <span className="text-[9px] bg-slate-100 text-slate-600 border border-slate-200 px-1.5 py-0.5 rounded font-mono">
                {project.speakers.length} Max 4
              </span>
            </div>

            {/* List existing speakers */}
            <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
              {project.speakers.map((spk) => (
                <div 
                  key={spk.id} 
                  className="flex flex-col gap-1.5 p-2 bg-white border border-slate-200 hover:border-slate-300 rounded transition shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {/* Speaker Color Circle */}
                      <input 
                        type="color"
                        value={spk.color}
                        onChange={(e) => onUpdateSpeaker(spk.id, { color: e.target.value })}
                        className="w-4 h-4 border-none rounded-full cursor-pointer bg-transparent"
                        title="Modify Speaker Lane Color"
                      />
                      <input
                        type="text"
                        value={spk.name}
                        onChange={(e) => onUpdateSpeaker(spk.id, { name: e.target.value })}
                        className="bg-transparent font-bold text-xs text-slate-700 hover:bg-slate-100 focus:bg-white focus:ring-1 focus:ring-slate-300 px-1 py-0.5 rounded focus:outline-none"
                      />
                    </div>
                    
                    <button
                      onClick={() => onDeleteSpeaker(spk.id)}
                      className="p-1 hover:bg-slate-100 text-slate-400 hover:text-rose-600 rounded transition cursor-pointer"
                      title="Decommission Speaker Track"
                      disabled={project.speakers.length <= 1}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 mt-0.5">
                    <div>
                      <span className="text-[8px] text-slate-400 uppercase tracking-wider font-bold block mb-0.5">Assigned Role</span>
                      <select
                        value={spk.role}
                        onChange={(e) => onUpdateSpeaker(spk.id, { role: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-200 font-mono text-[9px] text-slate-700 rounded p-0.5 px-1 focus:outline-none focus:ring-1 focus:ring-slate-300"
                      >
                        <option value="Interviewer">Interviewer</option>
                        <option value="Informant">Informant</option>
                        <option value="Narrator">Narrator</option>
                        <option value="Crosstalk">Crosstalk</option>
                        <option value="Subject">Subject</option>
                        <option value="Observer">Observer</option>
                      </select>
                    </div>

                    <div>
                      <span className="text-[8px] text-slate-400 uppercase tracking-wider font-bold block mb-0.5">Dialect Registers</span>
                      <input
                        type="text"
                        value={spk.dialectNotes || ""}
                        onChange={(e) => onUpdateSpeaker(spk.id, { dialectNotes: e.target.value })}
                        placeholder="e.g. Drawled, rhotic..."
                        className="w-full bg-slate-50 border border-slate-200 font-mono text-[9px] text-slate-700 rounded p-0.5 px-1 focus:outline-none focus:ring-1 focus:ring-slate-300"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Create new speaker lane */}
            {project.speakers.length < 4 ? (
              <form onSubmit={handleCreateSpeaker} className="bg-[#f1f5f9] p-3 rounded border border-slate-200 flex flex-col gap-2.5 shadow-sm">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold block">Add New Speaker Timeline</span>
                
                <div className="flex gap-2">
                  <div className="flex-1">
                    <input
                      type="text"
                      placeholder="Name (e.g. Speaker 4)"
                      value={newSpkName}
                      onChange={(e) => setNewSpkName(e.target.value)}
                      className="w-full bg-white text-slate-800 border border-slate-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <input
                      type="color"
                      value={newSpkColor}
                      onChange={(e) => setNewSpkColor(e.target.value)}
                      className="w-7 h-7 bg-transparent border border-slate-200 rounded cursor-pointer"
                      title="Set lane color"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[8px] text-slate-500 uppercase tracking-widest block mb-0.5">Role</label>
                    <select
                      value={newSpkRole}
                      onChange={(e) => setNewSpkRole(e.target.value)}
                      className="w-full bg-white text-slate-700 border border-slate-300 rounded p-1 text-[10px] focus:outline-none"
                    >
                      <option value="Informant">Informant</option>
                      <option value="Interviewer">Interviewer</option>
                      <option value="Narrator">Narrator</option>
                      <option value="Observer">Observer</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[8px] text-slate-500 uppercase tracking-widest block mb-0.5">Dialect Note</label>
                    <input
                      type="text"
                      placeholder="Accent features..."
                      value={newSpkDialect}
                      onChange={(e) => setNewSpkDialect(e.target.value)}
                      className="w-full bg-white text-slate-700 border border-slate-300 rounded p-1 text-[10px] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 font-bold text-xs py-1.5 rounded text-white flex items-center justify-center gap-1 cursor-pointer transition shadow"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Mount Speaker Lane</span>
                </button>
              </form>
            ) : (
              <div className="bg-[#f1f5f9]/60 border border-slate-250 p-3 rounded text-center text-xs text-slate-400 italic">
                Max 4 speakers mounted in waveform lane visualizers.
              </div>
            )}
          </section>
        )}

        {/* ======================= OVERLAPS TAB ======================= */}
        {activeTab === "overlaps" && (
          <section className="flex flex-col gap-4 fade-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-pink-600" />
                <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Overlap Label Sets</h3>
              </div>
              <span className="text-[9px] bg-pink-50 text-pink-600 border border-pink-200 px-1.5 py-0.5 rounded font-mono font-semibold">
                Left Panel Connected
              </span>
            </div>

            <p className="text-[10px] text-slate-400 leading-relaxed italic">
              Record separate overlapping tags independently of core speaker lanes. Indispensable for modeling crosstalk & choral speech segments in speech corpus exports.
            </p>

            {/* Current Overlap list */}
            <div className="flex flex-col gap-2 max-h-[180px] overflow-y-auto pr-1">
              {project.overlaps.length === 0 ? (
                <div className="text-center py-6 border border-slate-200 border-dashed rounded text-xs text-slate-400">
                  No overlap segments registered.
                </div>
              ) : (
                project.overlaps.map((ov) => (
                  <div 
                    key={ov.id}
                    className="p-2.5 bg-white border border-slate-200 hover:border-pink-505/30 rounded flex flex-col gap-1 transition shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="flex flex-col">
                        <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                          {ov.label}
                          <span className={`text-[8px] px-1 py-0.2 rounded uppercase ${
                            ov.severity === "high" ? "bg-red-50 text-red-650 border border-red-200 font-bold" :
                            ov.severity === "medium" ? "bg-amber-50 text-amber-650 border border-amber-200 font-bold" :
                            "bg-[#f1f5f9] text-slate-500 font-bold"
                          }`}>
                            {ov.severity}
                          </span>
                        </span>
                        
                        <button
                          onClick={() => onSeek(ov.startTime)}
                          className="text-[9px] text-blue-600 hover:underline cursor-pointer flex items-center gap-0.5 mt-0.5 font-mono text-left font-semibold"
                        >
                          <Clock className="w-2.5 h-2.5" />
                          <span>{formatTimeShort(ov.startTime)} - {formatTimeShort(ov.endTime)}</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onDeleteOverlap(ov.id)}
                        className="text-slate-400 hover:text-red-500 p-0.5 rounded hover:bg-slate-100 transition shrink-0 cursor-pointer"
                        title="Delete Overlap Label"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {ov.speakersInvolved && ov.speakersInvolved.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1 font-mono text-[8px]">
                        {ov.speakersInvolved.map(spkId => {
                          const originalSpk = project.speakers.find(s => s.id === spkId);
                          return (
                            <span 
                              key={spkId} 
                              className="px-1.5 py-0.2 rounded text-white font-bold"
                              style={{ backgroundColor: originalSpk?.color || "#94A3B8" }}
                            >
                              {originalSpk?.name || "Speaker"}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Overlap Creator */}
            <form onSubmit={handleCreateOverlap} className="bg-[#f1f5f9] p-3 rounded border border-slate-200 flex flex-col gap-2.5 shadow-sm">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold font-sans">Tag Current Playhead Open</span>
                <button
                  type="button"
                  onClick={() => {
                    setNewOvStart(currentTime.toFixed(3));
                    setNewOvEnd((currentTime + 2.0).toFixed(3));
                  }}
                  className="text-[9px] text-blue-605 hover:text-blue-700 font-mono flex items-center gap-0.5 cursor-pointer font-bold"
                  title="Pull timestamps from current player"
                >
                  <Sparkles className="w-2.5 h-2.5" /> Grab Host Time
                </button>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">Label Type</span>
                  <input
                    type="text"
                    value={newOvLabel}
                    onChange={(e) => setNewOvLabel(e.target.value)}
                    placeholder="e.g. Backchannel dialogue"
                    className="w-full bg-white border border-slate-200 rounded px-2 py-1 text-xs text-slate-800 focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">Severity</span>
                  <select
                    value={newOvSeverity}
                    onChange={(e) => setNewOvSeverity(e.target.value as any)}
                    className="bg-white border border-slate-200 rounded p-1 text-[10px] text-slate-705 focus:outline-none"
                  >
                    <option value="low">Low (Partial)</option>
                    <option value="medium">Medium (Crosstalk)</option>
                    <option value="high">High (Choral)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">Start Vowel (s)</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={currentTime.toFixed(2)}
                    value={newOvStart}
                    onChange={(e) => setNewOvStart(e.target.value)}
                    className="w-full bg-white font-mono text-slate-800 border border-slate-200 rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">End Vowel (s)</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={(currentTime + 2.0).toFixed(2)}
                    value={newOvEnd}
                    onChange={(e) => setNewOvEnd(e.target.value)}
                    className="w-full bg-white font-mono text-slate-800 border border-slate-200 rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Speaker checkboxes */}
              <div>
                <span className="text-[8px] text-slate-500 uppercase font-bold block mb-1">Speakers Involved</span>
                <div className="flex flex-wrap gap-1.5 font-sans">
                  {project.speakers.map(s => {
                    const checked = selectedOvSpks.includes(s.id);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          if (checked) {
                            setSelectedOvSpks(selectedOvSpks.filter(id => id !== s.id));
                          } else {
                            setSelectedOvSpks([...selectedOvSpks, s.id]);
                          }
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono border transition cursor-pointer ${
                          checked 
                            ? "bg-slate-200 text-slate-800 border-blue-500 font-semibold" 
                            : "bg-white text-slate-500 border-slate-200"
                        }`}
                      >
                        {s.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-pink-600 hover:bg-pink-700 font-bold text-xs py-1.5 rounded text-white flex items-center justify-center gap-1 transition shadow cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Inject Overlap Zone</span>
              </button>
            </form>
          </section>
        )}

        {/* ======================= NOISES TAB ======================= */}
        {activeTab === "noises" && (
          <section className="flex flex-col gap-4 fade-in">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center gap-1.5">
                <VolumeX className="w-4 h-4 text-amber-600" />
                <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Acoustic & Noise Events</h3>
              </div>
              <span className="text-[9px] bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded font-mono font-bold">
                Isolated Track
              </span>
            </div>

            <p className="text-[10px] text-slate-405 italic leading-relaxed">
              Catalog non-verbal interruptions, deep background hums, clicking recorder gates, or laughing fits separate from phonemic transcript words.
            </p>

            {/* List active noise labels */}
            <div className="flex flex-col gap-2 max-h-[190px] overflow-y-auto pr-1">
              {project.noises.length === 0 ? (
                <div className="text-center py-6 border border-slate-200 border-dashed rounded text-xs text-slate-400">
                  No noise tags configured.
                </div>
              ) : (
                project.noises.map((ns) => (
                  <div 
                    key={ns.id}
                    className="p-2 bg-white border border-slate-200 hover:border-amber-500/20 rounded flex flex-col gap-1 transition shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wide flex items-center gap-1">
                        [{ns.type}]
                        <span className="text-[8px] px-1 py-0.2 rounded bg-slate-100 text-slate-500 font-bold">
                          {ns.intensity}
                        </span>
                      </span>

                      <button
                        onClick={() => onDeleteNoise(ns.id)}
                        className="text-slate-400 hover:text-red-500 p-0.5 rounded hover:bg-slate-50 transition cursor-pointer"
                        title="Deteach Noise Event"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      onClick={() => onSeek(ns.startTime)}
                      className="text-[9px] font-mono text-blue-600 hover:underline cursor-pointer flex items-center gap-0.5 text-left font-semibold"
                    >
                      <Clock className="w-2.5 h-2.5" />
                      <span>{formatTimeShort(ns.startTime)} - {formatTimeShort(ns.endTime)}</span>
                    </button>

                    {ns.notes && (
                      <p className="text-[9px] text-slate-505 bg-slate-50 p-1 rounded font-mono border border-slate-200">
                        {ns.notes}
                      </p>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Noise item injector */}
            <form onSubmit={handleCreateNoise} className="bg-[#f1f5f9] p-2.5 rounded border border-slate-200 flex flex-col gap-2 shadow-sm">
              <div className="flex justify-between items-center">
                <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Inject Non-Speech Event</span>
                <button
                  type="button"
                  onClick={() => {
                    setNewNoiseStart(currentTime.toFixed(3));
                    setNewNoiseEnd((currentTime + 1.2).toFixed(3));
                  }}
                  className="text-[9px] text-blue-600 hover:text-blue-700 font-mono flex items-center gap-0.5 cursor-pointer font-bold"
                >
                  Grab Playhead
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 font-sans">
                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">Noise Preset</span>
                  <select
                    value={newNoiseType}
                    onChange={(e) => setNewNoiseType(e.target.value as any)}
                    className="w-full bg-white text-slate-705 border border-slate-205 rounded p-1 text-[10px] focus:outline-none"
                  >
                    <option value="cough">cough</option>
                    <option value="laughter">laughter</option>
                    <option value="background-hum">background hum</option>
                    <option value="clicking">clicking</option>
                    <option value="crosstalk">crosstalk</option>
                    <option value="other">other</option>
                  </select>
                </div>

                <div>
                  <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5 font-sans">Intensity</span>
                  <select
                    value={newNoiseIntensity}
                    onChange={(e) => setNewNoiseIntensity(e.target.value as any)}
                    className="w-full bg-white text-slate-705 border border-slate-205 rounded p-1 text-[10px] focus:outline-none"
                  >
                    <option value="soft">soft</option>
                    <option value="normal">normal</option>
                    <option value="loud">loud</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[8px] text-slate-505 uppercase font-bold block mb-0.5">Start (s)</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={currentTime.toFixed(2)}
                    value={newNoiseStart}
                    onChange={(e) => setNewNoiseStart(e.target.value)}
                    className="w-full bg-white font-mono text-slate-800 border border-slate-200 rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
                <div>
                  <span className="text-[8px] text-slate-550 uppercase font-bold block mb-0.5">End (s)</span>
                  <input
                    type="number"
                    step="0.01"
                    placeholder={(currentTime + 1.2).toFixed(2)}
                    value={newNoiseEnd}
                    onChange={(e) => setNewNoiseEnd(e.target.value)}
                    className="w-full bg-white font-mono text-slate-800 border border-slate-200 rounded p-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <span className="text-[8px] text-slate-500 uppercase font-bold block mb-0.5">Acoustic Annotation Note</span>
                <input
                  type="text"
                  placeholder="e.g. Dog barked down street..."
                  value={newNoiseNotes}
                  onChange={(e) => setNewNoiseNotes(e.target.value)}
                  className="w-full bg-white text-slate-808 border border-slate-200 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="w-full bg-amber-600 hover:bg-amber-700 font-bold text-xs py-1.5 rounded text-white flex items-center justify-center gap-1 transition shadow cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Deploy Noise Annotation</span>
              </button>
            </form>
          </section>
        )}

      </div>
    </aside>
  );
};
