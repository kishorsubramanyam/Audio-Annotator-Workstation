/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { 
  FileJson, 
  FileSpreadsheet, 
  Plus, 
  Sparkles, 
  Trash2, 
  FileUp, 
  Play, 
  GitMerge, 
  Scissors, 
  Upload, 
  CheckCircle,
  Clock,
  ArrowRight
} from "lucide-react";
import { AnnotationProject, Speaker, WordChip } from "../types";

interface TranscriptEditorProps {
  project: AnnotationProject;
  currentTime: number;
  selectedWordId: string | null;
  onSelectWord: (id: string | null) => void;
  onUpdateWordText: (id: string, text: string) => void;
  onAddWord: (word: WordChip) => void;
  onDeleteWord: (id: string) => void;
  onImportProject: (imported: AnnotationProject) => void;
  onAddExportLog: (format: "JSON" | "CSV") => void;
  onMultiUpdateWords: (words: WordChip[]) => void;
  onSeek: (time: number) => void;
}

export const TranscriptEditor: React.FC<TranscriptEditorProps> = ({
  project,
  currentTime,
  selectedWordId,
  onSelectWord,
  onUpdateWordText,
  onAddWord,
  onDeleteWord,
  onImportProject,
  onAddExportLog,
  onMultiUpdateWords,
  onSeek,
}) => {
  const [newWordText, setNewWordText] = useState("");
  const importInputRef = useRef<HTMLInputElement>(null);
  const [importedMessage, setImportedMessage] = useState<string | null>(null);

  // Chronologically sorted words for rendering
  const sortedWords = [...project.words].sort((a, b) => a.startTime - b.startTime);

  // Word Insertion
  const handleInsertWord = (e: React.FormEvent) => {
    e.preventDefault();
    const text = newWordText.trim() || "[Speech]";
    const wordId = `w-new-${Date.now()}`;
    const duration = 1.0;
    const start = currentTime;
    const end = Math.min(project.audioDuration, start + duration);

    onAddWord({
      id: wordId,
      text,
      startTime: start,
      endTime: end,
      speakerId: project.speakers[0]?.id || null,
    });
    setNewWordText("");
    onSelectWord(wordId);
  };

  // Split selected word at current timeline playhead
  const handleSplitWord = () => {
    if (!selectedWordId) return;
    const word = project.words.find(w => w.id === selectedWordId);
    if (!word) return;

    if (currentTime <= word.startTime || currentTime >= word.endTime) {
      alert("Please position the timeline playhead INSIDE the selected word's boundaries to split it.");
      return;
    }

    const firstHalf: WordChip = {
      ...word,
      text: word.text.slice(0, Math.ceil(word.text.length / 2)) + "-",
      endTime: currentTime,
    };

    const secondHalf: WordChip = {
      id: `w-split-${Date.now()}`,
      text: "-" + word.text.slice(Math.ceil(word.text.length / 2)),
      startTime: currentTime,
      endTime: word.endTime,
      speakerId: word.speakerId,
    };

    // Remove old, insert two new words
    const updated = project.words.filter(w => w.id !== word.id);
    onMultiUpdateWords([...updated, firstHalf, secondHalf]);
    onSelectWord(firstHalf.id);
  };

  // Merge selected word with the next sequential word
  const handleMergeWord = () => {
    if (!selectedWordId) return;
    const currentIdx = sortedWords.findIndex(w => w.id === selectedWordId);
    if (currentIdx === -1 || currentIdx === sortedWords.length - 1) {
      alert("No subsequent word available to merge with.");
      return;
    }

    const itemA = sortedWords[currentIdx];
    const itemB = sortedWords[currentIdx + 1];

    const merged: WordChip = {
      ...itemA,
      text: `${itemA.text} ${itemB.text}`,
      endTime: itemB.endTime, // stretch to end of B
    };

    // Keep all words except A and B. Add merged word.
    const remaining = project.words.filter(w => w.id !== itemA.id && w.id !== itemB.id);
    onMultiUpdateWords([...remaining, merged]);
    onSelectWord(merged.id);
  };

  // Export JSON Final Annotations
  const handleExportJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchor = document.createElement("a");
    const sanitizedName = project.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
    const filename = `${sanitizedName}_export.json`;

    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    onAddExportLog("JSON");
  };

  // Export CSV Final Annotations (Tabular ML Ready)
  const handleExportCSV = () => {
    const csvRows = [
      ["Project ID", "Project Name", "Language", "Dialect", "Audio File", "Word ID", "Word Text", "Start Time (s)", "End Time (s)", "Speaker ID", "Speaker Name", "Speaker Role", "Reviewer Notes"],
    ];

    sortedWords.forEach(w => {
      const spkObj = project.speakers.find(s => s.id === w.speakerId);
      csvRows.push([
        project.id,
        project.name,
        project.language,
        project.dialect,
        project.audioName,
        w.id,
        w.text,
        w.startTime.toString(),
        w.endTime.toString(),
        w.speakerId || "unassigned",
        spkObj?.name || "N/A",
        spkObj?.role || "N/A",
        project.reviewerNotes ? project.reviewerNotes.replace(/\n,/g, " ") : "",
      ]);
    });

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.map(e => e.map(val => `"${val.replace(/"/g, '""')}"`).join(",")).join("\n");
    const downloadAnchor = document.createElement("a");
    const sanitizedName = project.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
    const filename = `${sanitizedName}_dataset.csv`;

    downloadAnchor.setAttribute("href", encodeURI(csvContent));
    downloadAnchor.setAttribute("download", filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    onAddExportLog("CSV");
  };

  // Import JSON Project
  const handleImportJSONClick = () => {
    importInputRef.current?.click();
  };

  const handleImportFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const fileReader = new FileReader();
    fileReader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (!parsed.id || !parsed.name || !Array.isArray(parsed.words)) {
          alert("Invalid schema. Make sure the imported file includes mandatory Project attributes: id, name, words[] and speakers[].");
          return;
        }
        onImportProject(parsed);
        setImportedMessage(`File "${files[0].name}" synchronized successfully!`);
        setTimeout(() => setImportedMessage(null), 4000);
      } catch (err) {
        alert("Failed to parse file. Ensure it is a valid JSON container.");
      }
    };
    fileReader.readAsText(files[0]);
  };

  return (
    <footer className="h-72 bg-[#f8fafc] border-t border-[#cbd5e1] text-slate-800 flex select-none font-sans shrink-0 overflow-hidden" id="transcript-editor-section">
      
      {/* LEFT: Export Controls & Insertion Box */}
      <div className="w-[360px] border-r border-[#cbd5e1] p-4 shrink-0 flex flex-col gap-4 bg-[#f1f5f9]">
        
        {/* Insert Word */}
        <form onSubmit={handleInsertWord} className="flex flex-col gap-1.5 shrink-0">
          <label className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
            Insert new transcript token
          </label>
          <div className="flex gap-1.5 focus-within:ring-1 focus-within:ring-blue-500 rounded">
            <input
              type="text"
              placeholder="Type word (inserts at playhead)"
              value={newWordText}
              onChange={(e) => setNewWordText(e.target.value)}
              className="flex-grow bg-white text-slate-800 placeholder-slate-400 rounded border border-slate-300 px-2.5 py-1.5 text-xs focus:outline-none"
            />
            <button
              type="submit"
              className="bg-[#2563EB] hover:bg-blue-600 font-bold px-3 py-1.5 rounded text-white flex items-center justify-center text-xs cursor-pointer transition shadow"
              title="Add word chip into current playhead index"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>

        {/* Word Operators */}
        {selectedWordId ? (
          <div className="flex flex-col gap-1.5 bg-white p-2.5 border border-slate-200 rounded shrink-0 shadow-xs">
            <span className="text-[9px] text-slate-500 uppercase tracking-widest font-bold">Linguistic Actions (Active Selected)</span>
            <div className="grid grid-cols-2 gap-1.5 mt-0.5">
              <button 
                onClick={handleSplitWord}
                className="flex items-center gap-1 bg-slate-50 hover:bg-slate-100 text-xs px-2 py-1.5 rounded text-slate-700 transition font-semibold cursor-pointer border border-slate-200 shadow-2xs"
                title={`Split absolute text at playhead position [${currentTime.toFixed(2)}s]`}
              >
                <Scissors className="w-3 h-3 text-cyan-600" />
                <span>Split Token</span>
              </button>
              <button 
                onClick={handleMergeWord}
                className="flex items-center gap-1 bg-slate-50 hover:bg-slate-100 text-xs px-2 py-1.5 rounded text-slate-700 transition font-semibold cursor-pointer border border-slate-200 shadow-2xs"
                title="Merge selected chip boundaries sequentially with subsequent token"
              >
                <GitMerge className="w-3.5 h-3.5 text-pink-600" />
                <span>Merge Next</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 text-center border border-slate-200 bg-white/60 text-[10px] text-slate-400 italic rounded">
            No active token selected. Operators unlocked upon selecting a waveform word chip.
          </div>
        )}

        {/* ML Ready Dataset Exports */}
        <div className="flex flex-col gap-1.5 mt-auto">
          <span className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Linguistic Exports & Sync</span>
          <div className="grid grid-cols-2 gap-2 text-xs">
            {/* Export JSON */}
            <button
              onClick={handleExportJSON}
              className="flex items-center justify-center gap-1 bg-white hover:bg-slate-50 border border-slate-250 px-2.5 py-2 rounded text-slate-700 font-semibold cursor-pointer transition shadow-2xs"
              title="Download fully detailed JSON dataset"
            >
              <FileJson className="w-3.5 h-3.5 text-blue-600" />
              <span>Export JSON</span>
            </button>

            {/* Export CSV */}
            <button
              onClick={handleExportCSV}
              className="flex items-center justify-center gap-1 bg-white hover:bg-slate-50 border border-slate-250 px-2.5 py-2 rounded text-slate-700 font-semibold cursor-pointer transition shadow-2xs"
              title="Download ML-Ready CSV transcript timing file"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
              <span>Export CSV</span>
            </button>
          </div>

          <div className="grid grid-cols-1 mt-1">
            <button
              onClick={handleImportJSONClick}
              className="flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 border border-slate-250 py-1.5 font-bold rounded text-xs text-slate-605 hover:text-slate-800 cursor-pointer transition border-dashed"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Restore saved project (JSON)</span>
            </button>
            <input
              type="file"
              ref={importInputRef}
              onChange={handleImportFileChange}
              accept=".json"
              className="hidden"
            />
          </div>

          {importedMessage && (
            <span className="text-[10px] text-emerald-600 font-medium text-center animate-bounce mt-1 italic">
              {importedMessage}
            </span>
          )}
        </div>
      </div>

      {/* RIGHT: Flow Segment Sequential grid */}
      <div className="flex-grow p-4 flex flex-col min-w-0 bg-white">
        <div className="flex items-center justify-between pb-2 border-b border-slate-200 grow-0 shrink-0">
          <div className="flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-blue-600" />
            <h3 className="text-xs uppercase tracking-wider font-bold text-slate-800">Linguistic Word Sequencing Flow</h3>
            <span className="text-[9.5px] text-slate-400 italic hidden sm:inline">(Aligned chronologically)</span>
          </div>

          <span className="text-[10px] font-mono bg-slate-50 border border-slate-200 px-2 py-0.5 rounded text-blue-600 font-bold shadow-2xs">
            Total tokens: {sortedWords.length}
          </span>
        </div>

        {/* Dense scrollable word array */}
        <div className="flex-1 overflow-y-auto mt-4 pr-1">
          {sortedWords.length === 0 ? (
            <div className="text-center py-10 text-slate-400 italic text-xs">
              No transcript words drafted. Use the timeline operator (+ Add) or type in a text token above.
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5 p-1">
              {sortedWords.map((word) => {
                const spkObj = project.speakers.find((s) => s.id === word.speakerId);
                const isSelected = selectedWordId === word.id;
                const isCurrent = currentTime >= word.startTime && currentTime <= word.endTime;

                return (
                  <div
                    key={word.id}
                    onClick={() => {
                      onSelectWord(word.id);
                      // Auto-seek when clicking sequential flow
                      onSeek(word.startTime);
                    }}
                    className={`relative p-2 rounded-md hover:scale-101 border transition cursor-pointer flex items-center gap-2 select-none shadow-2xs hover:shadow-xs ${
                      isSelected
                        ? "bg-slate-800 border-slate-800 text-white font-bold ring-1 ring-slate-800 shadow-sm"
                        : isCurrent
                        ? "bg-blue-55 border-blue-400 text-blue-700 font-bold shadow-[0_0_8px_rgba(37,99,235,0.15)]"
                        : "bg-[#f8fafc] border-slate-200 text-slate-705 hover:border-slate-350 hover:bg-slate-100/50"
                    }`}
                  >
                    {/* Speaker Lane identifier circle dot */}
                    <div 
                      className="w-2.5 h-2.5 rounded-full shrink-0 animate-pulse-slow"
                      style={{ backgroundColor: spkObj?.color || "#94A3B8" }}
                    ></div>

                    <div className="flex flex-col text-left">
                      {/* Inline Word Text input */}
                      <input
                        type="text"
                        value={word.text}
                        onChange={(e) => onUpdateWordText(word.id, e.target.value)}
                        onClick={(e) => e.stopPropagation()} // prevents unnecessary playing triggers
                        className={`bg-transparent text-xs border-none max-w-[85px] px-1 py-0.2 focus:outline-none rounded ${
                          isSelected 
                            ? "font-bold text-white hover:bg-slate-700/50 focus:bg-slate-700" 
                            : "font-semibold text-slate-800 hover:bg-slate-250 focus:bg-white focus:ring-1 focus:ring-blue-500"
                        }`}
                      />
                      
                      {/* Clock range */}
                      <span className="text-[8px] font-mono text-slate-450 mt-0.5 flex items-center gap-0.5 font-bold">
                        <Clock className="w-1.5 h-1.5 text-slate-400" />
                        <span>{word.startTime.toFixed(1)}s-{word.endTime.toFixed(1)}s</span>
                      </span>
                    </div>

                    {/* Word indices tags */}
                    <span className="text-[7.5px] font-mono text-slate-500 bg-slate-100 border border-slate-200 p-0.5 rounded font-extrabold uppercase">
                      {spkObj?.role.slice(0, 3) || "UNK"}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

    </footer>
  );
};
