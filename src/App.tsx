/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Save, 
  Trash2, 
  RotateCcw, 
  Undo2, 
  Play, 
  Pause, 
  CheckCircle, 
  AlertCircle, 
  X,
  FileJson,
  Plus,
  HelpCircle,
  Copy,
  FolderOpen,
  Sparkles,
  Database,
  Terminal,
  Info,
  Layers,
  FileText,
  Cloud,
  CloudOff,
  CloudLightning,
  Loader2
} from "lucide-react";

import { Segment, Speaker, AudioTask } from "./types";
import { SEGMENT_SPEAKERS, INITIAL_SEGMENTS, EMOTIONS_CONFIG } from "./segmentData";
import { SpeakerTimelineLanes } from "./components/SpeakerTimelineLanes";
import { SegmentCard } from "./components/SegmentCard";
import { EmotionPopover } from "./components/EmotionPopover";
import { OverlapAnnotations } from "./components/OverlapAnnotations";
import { SpeakerAccentIdentification } from "./components/SpeakerAccentIdentification";

import {
  initAuth,
  googleSignIn,
  logoutDrive,
  createPlaceholderWavBlob,
  findDriveFolder,
  createDriveFolder,
  uploadFileToDrive
} from "./lib/googleDrive";

// DEFAULT EDITABLE TRANSCRIPT TEXT CAPTURING ORIGINAL SEGMENTS SEQUENTIALLY
const DEFAULT_TRANSCRIPT_TEXT = `<Speaker1> I feel great.
| <Speaker2> See, there you go. No one's worried about Joe...
| <Speaker3> You guys are all- But he's not showering.
| <Speaker1> Like, I already swim in the lake...
| <Speaker2> Okay. Natural water. Obviously it's not working...
| <Speaker4> I mean- Oh.
| <Speaker5> Joe.
| <Speaker2> Sounds musty.
| <Speaker1> It's just that the weather is warm.
| <Speaker3> We should probably check the water level.
| <Speaker4> Is there anyone else around?
| <Speaker5> Not really, just us.
| <Speaker2> Let's head back to the cabin.
| <Speaker1> Alright, lead the way!`;

// High-fidelity Regex Parser of Transcript Method text block inputs
const parseTranscriptText = (text: string): { text: string; speakerId: string }[] => {
  const items = text.split(/[|\n]/);
  const parsed: { text: string; speakerId: string }[] = [];
  
  items.forEach(item => {
    const trimmed = item.trim();
    if (!trimmed) return;
    
    // Test for speaker tags
    const match = trimmed.match(/<([^>]+)>(.*)/s);
    if (match) {
      const tag = match[1].trim().toLowerCase();
      const segmentText = match[2].trim();
      
      let speakerId = "spk-1";
      if (tag.includes("1") || tag === "speaker1") speakerId = "spk-1";
      else if (tag.includes("2") || tag === "speaker2") speakerId = "spk-2";
      else if (tag.includes("3") || tag === "speaker3") speakerId = "spk-3";
      else if (tag.includes("4") || tag === "speaker4") speakerId = "spk-4";
      else if (tag.includes("5") || tag === "speaker5") speakerId = "spk-5";
      else if (tag === "noise") speakerId = "noise";
      else if (tag.includes("noise")) speakerId = "noise";
      
      parsed.push({
        text: segmentText,
        speakerId
      });
    } else {
      // Inherit previous speaker or default to spk-1
      const lastSpeaker = parsed.length > 0 ? parsed[parsed.length - 1].speakerId : "spk-1";
      parsed.push({
        text: trimmed,
        speakerId: lastSpeaker
      });
    }
  });
  
  return parsed;
};

// Task ID generator helper
const generateTaskId = (): string => {
  const chars = "0123456789ABCDEF";
  let firstPart = "";
  let secondPart = "";
  for (let i = 0; i < 4; i++) {
    firstPart += chars[Math.floor(Math.random() * chars.length)];
    secondPart += chars[Math.floor(Math.random() * chars.length)];
  }
  return `TSK-${firstPart}-${secondPart}`;
};

export default function App() {
  // 1. AUDIO TASKS WORKSPACE STATE
  const [tasks, setTasks] = useState<AudioTask[]>(() => {
    const savedTasksStr = localStorage.getItem("AUDIO_ANNOTATION_TASKS_STORE");
    if (savedTasksStr) {
      try {
        const parsed = JSON.parse(savedTasksStr);
        if (parsed && parsed.length > 0) return parsed;
      } catch (e) {
        console.error("Failed to parse saved tasks", e);
      }
    }
    
    // Default demo task
    const demoTask: AudioTask = {
      id: "TSK-DEMO-2026",
      fileName: "Harlan County Narratives.mp3",
      audioDuration: 20,
      audioUrl: "", // Uses synthesized mock stream by default
      transcriptText: DEFAULT_TRANSCRIPT_TEXT,
      segments: INITIAL_SEGMENTS,
      uploadedAt: new Date().toISOString()
    };
    return [demoTask];
  });

  const [activeTaskId, setActiveTaskId] = useState<string>(() => {
    return localStorage.getItem("AUDIO_ANNOTATION_ACTIVE_TASK_ID") || "TSK-DEMO-2026";
  });

  const currentTask = tasks.find(t => t.id === activeTaskId) || tasks[0];
  const AUDIO_DURATION_SEC = currentTask ? currentTask.audioDuration : 20;

  // 2. DYNAMIC WORKSPACE COMPILER BUFFER (linked to the selected active task)
  const [transcriptText, setTranscriptText] = useState<string>(() => {
    return currentTask ? currentTask.transcriptText : DEFAULT_TRANSCRIPT_TEXT;
  });

  const [syncStatus, setSyncStatus] = useState<"saved" | "typing">("saved");

  const [segments, setSegments] = useState<Segment[]>(() => {
    return currentTask ? currentTask.segments : INITIAL_SEGMENTS;
  });

  // Track task context changes
  const lastActiveTaskIdRef = useRef<string>(activeTaskId);

  useEffect(() => {
    if (lastActiveTaskIdRef.current !== activeTaskId) {
      const nextTask = tasks.find(t => t.id === activeTaskId) || tasks[0];
      if (nextTask) {
        setTranscriptText(nextTask.transcriptText);
        setSegments(nextTask.segments);
        setCurrentTime(0);
        setIsPlaying(false);
      }
      lastActiveTaskIdRef.current = activeTaskId;
    }
  }, [activeTaskId, tasks]);

  // Sync current active task back into the list and save globally in the background
  useEffect(() => {
    const timer = setTimeout(() => {
      setTasks((prevTasks) => {
        const idx = prevTasks.findIndex(t => t.id === activeTaskId);
        if (idx === -1) return prevTasks;
        
        const current = prevTasks[idx];
        if (current.transcriptText === transcriptText && JSON.stringify(current.segments) === JSON.stringify(segments)) {
          return prevTasks;
        }

        const updated = [...prevTasks];
        updated[idx] = {
          ...current,
          segments,
          transcriptText,
          lastModified: new Date().toISOString()
        };
        localStorage.setItem("AUDIO_ANNOTATION_TASKS_STORE", JSON.stringify(updated));
        return updated;
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [segments, transcriptText, activeTaskId]);

  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_ACTIVE_TASK_ID", activeTaskId);
  }, [activeTaskId]);

  // Global Workspace controls
  const [zoomLevel, setZoomLevel] = useState<number>(100); // 50%, 100%, 150%, 200%
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedSegmentId, setSelectedSegmentId] = useState<string | null>(null);
  const [hoveredSegmentId, setHoveredSegmentId] = useState<string | null>(null);
  const [draggedSegmentId, setDraggedSegmentId] = useState<string | null>(null);

  // Playback parameters
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isLoopEnabled, setIsLoopEnabled] = useState<boolean>(false);

  // Undo (History) Stack
  const [history, setHistory] = useState<Segment[][]>([]);

  // Toast / Status Message
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "warn" } | null>(null);

  // Emotion Popover Position
  const [emotionPopoverState, setEmotionPopoverState] = useState<{
    segmentId: string;
    x: number;
    y: number;
  } | null>(null);

  // Submission / Success State
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  // Google Drive state & caching hooks
  const [googleUser, setGoogleUser] = useState<any>(null);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [driveUploadState, setDriveUploadState] = useState<"idle" | "uploading" | "success" | "error">("idle");
  const [driveFolderName, setDriveFolderName] = useState<string>("");
  const [driveUploadError, setDriveUploadError] = useState<string>("");
  const uploadedFilesRef = useRef<Record<string, File>>({});

  useEffect(() => {
    const unsubscribe = initAuth(
      (user, token) => {
        setGoogleUser(user);
        setDriveToken(token);
      },
      () => {
        setGoogleUser(null);
        setDriveToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleDriveLogin = async () => {
    try {
      const result = await googleSignIn();
      if (result) {
        setGoogleUser(result.user);
        setDriveToken(result.accessToken);
        triggerToast(`Google Account Connected! Drive backups enabled.`, "success");
      }
    } catch (err: any) {
      console.error(err);
      triggerToast(`Google Connection failed: ${err.message}`, "warn");
    }
  };

  const handleDriveLogout = async () => {
    try {
      await logoutDrive();
      setGoogleUser(null);
      setDriveToken(null);
      triggerToast("Google Drive disconnected successfully.", "success");
    } catch (err: any) {
      triggerToast(`Logout failed: ${err.message}`, "warn");
    }
  };

  const handleUploadTaskToDrive = async (taskIdToUpload = activeTaskId) => {
    const token = driveToken;
    if (!token) {
      triggerToast("Google Drive not connected. Please login first.", "warn");
      return;
    }

    const taskToUpload = tasks.find(t => t.id === taskIdToUpload) || currentTask;
    if (!taskToUpload) return;

    setDriveUploadState("uploading");
    try {
      // 1. Search or create the primary folder
      let rootFolderId = await findDriveFolder(token, "Audio Annotation Submitted Tasks");
      if (!rootFolderId) {
        rootFolderId = await createDriveFolder(token, "Audio Annotation Submitted Tasks");
      }

      // 2. Create a clean specific subfolder for this submission
      const cleanFileName = taskToUpload.fileName.replace(/[^a-zA-Z0-9]/g, "_");
      const folderName = `Submission_${taskToUpload.id}_${cleanFileName}`;
      
      let taskFolderId = await findDriveFolder(token, folderName);
      if (!taskFolderId) {
        taskFolderId = await createDriveFolder(token, folderName, rootFolderId);
      }
      setDriveFolderName(folderName);

      // 3. Assemble and build datasets in multiple file representations
      // A. Whisper JSON format
      const whisperPayload = {
        task_id: taskToUpload.id,
        audio_filename: taskToUpload.fileName,
        duration_seconds: parseFloat(taskToUpload.audioDuration.toFixed(2)),
        text: segments.filter(s => s.placed).map(s => s.text).join(" "),
        language: "en",
        segments: segments.filter(s => s.placed).map(s => ({
          id: s.id,
          start: parseFloat(s.startTime.toFixed(2)),
          end: parseFloat(s.endTime.toFixed(2)),
          text: s.text,
          speaker_id: s.speakerId,
          speaker_name: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
          emotion: s.emotion || "neutral"
        }))
      };
      const whisperBlob = new Blob([JSON.stringify(whisperPayload, null, 2)], { type: "application/json" });

      // B. Hugging Face dataset format
      const hfPayload = segments.filter(s => s.placed).map((s) => ({
        dataset_item_id: `${taskToUpload.id}_seg_${s.index}`,
        audio_id: taskToUpload.id,
        audio_source: taskToUpload.fileName,
        segment_index: s.index,
        timespan: {
          start_sec: parseFloat(s.startTime.toFixed(3)),
          end_sec: parseFloat(s.endTime.toFixed(3)),
          duration: parseFloat((s.endTime - s.startTime).toFixed(3))
        },
        transcription: s.text,
        speaker_metadata: {
          speaker_id: s.speakerId,
          label: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
          role: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.role || "unknown"
        },
        vocal_features: {
          emotion_attribute: s.emotion || "neutral",
          dialect_context: "Harlan County Appalaches"
        }
      }));
      const hfBlob = new Blob([JSON.stringify(hfPayload, null, 2)], { type: "application/json" });

      // C. RTTM format
      const rttmContent = segments.filter(s => s.placed).map(s => {
        const duration = s.endTime - s.startTime;
        const spkLabel = SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name.replace(/\s+/g, "_") || s.speakerId;
        return `SPEAKER\t${taskToUpload.id}\t1\t${s.startTime.toFixed(3)}\t${duration.toFixed(3)}\t<NA>\t<NA>\t${spkLabel}\t<NA>\t<NA>`;
      }).join("\n");
      const rttmBlob = new Blob([rttmContent], { type: "text/plain" });

      // D. The actual audio media file
      let mediaBlob: Blob;
      let mediaMimeType = "audio/wav";
      let originalMediaName = taskToUpload.fileName;

      const userUploadedFile = uploadedFilesRef.current[taskToUpload.id];
      if (userUploadedFile) {
        mediaBlob = userUploadedFile;
        mediaMimeType = userUploadedFile.type || "audio/mpeg";
        originalMediaName = userUploadedFile.name;
      } else {
        // Safe programmatic generation of a real PCM WAV bleep file for the default task
        mediaBlob = createPlaceholderWavBlob(Math.min(5, Math.ceil(taskToUpload.audioDuration)));
        mediaMimeType = "audio/wav";
        if (!originalMediaName.endsWith(".wav") && !originalMediaName.endsWith(".mp3")) {
          originalMediaName += ".wav";
        }
      }

      // Convert destination filename as taskId in Google Drive
      const getExtension = (name: string, fallback = ".wav"): string => {
        const dotIndex = name.lastIndexOf(".");
        if (dotIndex !== -1) {
          const ext = name.substring(dotIndex).toLowerCase();
          if (ext.length >= 2 && ext.length <= 6) {
            return ext;
          }
        }
        return fallback;
      };

      const fileExt = getExtension(originalMediaName);
      const driveAudioFileName = `${taskToUpload.id}${fileExt}`;

      // 4. Concurrently upload all 4 items directly into Google Drive
      await Promise.all([
        uploadFileToDrive(token, `dataset_whisper_${taskToUpload.id}.json`, "application/json", whisperBlob, taskFolderId),
        uploadFileToDrive(token, `dataset_huggingface_${taskToUpload.id}.json`, "application/json", hfBlob, taskFolderId),
        uploadFileToDrive(token, `diarization_${taskToUpload.id}.rttm`, "text/plain", rttmBlob, taskFolderId),
        uploadFileToDrive(token, driveAudioFileName, mediaMimeType, mediaBlob, taskFolderId)
      ]);

      setDriveUploadState("success");
      triggerToast(`Task successfully archived with media on Google Drive!`, "success");
    } catch (err: any) {
      console.error(err);
      setDriveUploadState("error");
      setDriveUploadError(err.message || "Unknown file system error");
      triggerToast(`Google Drive sync error: ${err.message}`, "warn");
    }
  };

  const [transcriptionLanguage, setTranscriptionLanguage] = useState<string>("none");
  const [aiTranscribing, setAiTranscribing] = useState<boolean>(false);
  const [aiDetectedLanguage, setAiDetectedLanguage] = useState<string>("");

  const LANGUAGES_SUPPORTED = [
    { id: "none", name: "Auto Detect Language" },
    { id: "Tamil", name: "Tamil (தமிழ்)" },
    { id: "English", name: "English" },
    { id: "Spanish", name: "Spanish (Español)" },
    { id: "French", name: "French (Français)" },
    { id: "German", name: "German" },
    { id: "Hindi", name: "Hindi (हिन्दी)" },
    { id: "Japanese", name: "Japanese" },
    { id: "Chinese", name: "Chinese (Mandarin)" },
    { id: "Arabic", name: "Arabic" },
    { id: "Portuguese", name: "Portuguese" }
  ];

  const blobToBase64 = (blob: Blob): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const commaIndex = result.indexOf(",");
        if (commaIndex !== -1) {
          resolve(result.substring(commaIndex + 1));
        } else {
          resolve(result);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const triggerAiTranscription = async () => {
    if (aiTranscribing) return;
    setAiTranscribing(true);
    setAiDetectedLanguage("");
    
    try {
      let fileBlob: Blob;
      let mimeType = "audio/wav";
      let base64Data: string | null = null;
      let audioUrlToSend: string | null = null;
      
      const userUploadedFile = uploadedFilesRef.current[activeTaskId];
      if (userUploadedFile) {
        fileBlob = userUploadedFile;
        mimeType = userUploadedFile.type || "audio/wav";
        base64Data = await blobToBase64(fileBlob);
      } else if (currentTask.audioUrl) {
        if (currentTask.audioUrl.startsWith("blob:")) {
          const response = await fetch(currentTask.audioUrl);
          fileBlob = await response.blob();
          mimeType = fileBlob.type || "audio/wav";
          base64Data = await blobToBase64(fileBlob);
        } else {
          audioUrlToSend = currentTask.audioUrl;
        }
      } else {
        fileBlob = createPlaceholderWavBlob(5);
        mimeType = "audio/wav";
        base64Data = await blobToBase64(fileBlob);
      }
      
      const response = await fetch("/api/analyze-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64Data,
          audioUrl: audioUrlToSend,
          mimeType: mimeType,
          languageHint: transcriptionLanguage
        })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to transcribe audio.");
      }
      
      const data = await response.json();
      if (data.transcriptionText) {
        setTranscriptText(data.transcriptionText);
        // Save back into task as well
        setTasks((prev) => {
          const next = prev.map(t => t.id === activeTaskId ? { ...t, transcriptText: data.transcriptionText } : t);
          localStorage.setItem("AUDIO_ANNOTATION_TASKS_STORE", JSON.stringify(next));
          return next;
        });
        if (data.detectedLanguage) {
          setAiDetectedLanguage(data.detectedLanguage);
          triggerToast(`AI Transcription completed! Detected language: ${data.detectedLanguage}`, "success");
        } else {
          triggerToast(`AI Transcription completed successfully!`, "success");
        }
      } else {
        throw new Error("No transcription text returned from the AI model.");
      }
    } catch (error: any) {
      console.error("AI copilot error:", error);
      triggerToast(`AI Copilot error: ${error.message}`, "warn");
    } finally {
      setAiTranscribing(false);
    }
  };

  const triggerAutoTranscriptionForTask = async (taskId: string, fileBlob: Blob) => {
    setAiTranscribing(true);
    setAiDetectedLanguage("");
    try {
      const mimeType = fileBlob.type || "audio/wav";
      const base64Data = await blobToBase64(fileBlob);
      
      const response = await fetch("/api/analyze-audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64: base64Data,
          mimeType: mimeType,
          languageHint: transcriptionLanguage
        })
      });
      
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.error || "Failed to transcribe audio.");
      }
      
      const data = await response.json();
      if (data.transcriptionText) {
        setTranscriptText(data.transcriptionText);
        setTasks((prev) => {
          const next = prev.map(t => t.id === taskId ? { ...t, transcriptText: data.transcriptionText } : t);
          localStorage.setItem("AUDIO_ANNOTATION_TASKS_STORE", JSON.stringify(next));
          return next;
        });
        if (data.detectedLanguage) {
          setAiDetectedLanguage(data.detectedLanguage);
          triggerToast(`AI language classification completed: ${data.detectedLanguage}`, "success");
        } else {
          triggerToast("AI transcription generated!", "success");
        }
      } else {
        throw new Error("Transcriber did not return text");
      }
    } catch (err: any) {
      console.error(err);
      triggerToast(`Auto-transcription error: ${err.message}`, "warn");
    } finally {
      setAiTranscribing(false);
    }
  };
  
  // AI Training Dataset Hub states
  const [showDatasetHub, setShowDatasetHub] = useState<boolean>(false);
  const [datasetHubTab, setDatasetHubTab] = useState<"whisper" | "huggingface" | "rttm" | "instructions">("whisper");

  // Active track audio simulation (play synthesiser looping for a single lane)
  const [activeAudioSpeakerId, setActiveAudioSpeakerId] = useState<string | null>(null);

  // Reference for textarea cursor insertions
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Refs for custom tasks
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);

  // Get list of speakers that are actually mentioned in the current transcript / segments
  const activeSpeakers = useMemo(() => {
    // Collect all speakerIds present in the current segments list
    const speakerIdsInSegments = new Set(segments.map(s => s.speakerId));
    
    // Always include "noise" to keep its lineup lane static
    speakerIdsInSegments.add("noise");
    
    // Always include at least spk-1 if nothing is mentioned (alongside noise), to prevent empty lanes
    if (speakerIdsInSegments.size === 1) {
      speakerIdsInSegments.add("spk-1");
    }
    
    // Filter the global SEGMENT_SPEAKERS array to only include the used ones
    return SEGMENT_SPEAKERS.filter(spk => speakerIdsInSegments.has(spk.id));
  }, [segments]);

  // Check if there are any overlapping segmented clips on the timeline
  const hasPlacedOverlap = useMemo(() => {
    const placedSegs = segments.filter(s => s.placed && s.speakerId !== "noise");
    for (let i = 0; i < placedSegs.length; i++) {
      const s1 = placedSegs[i];
      for (let j = i + 1; j < placedSegs.length; j++) {
        const s2 = placedSegs[j];
        if (s1.id === s2.id) continue;
        // Standard interval overlap checkout
        const maxStart = Math.max(s1.startTime, s2.startTime);
        const minEnd = Math.min(s1.endTime, s2.endTime);
        // Overlap requires at least 10ms of overlap
        if (maxStart < minEnd - 0.01) {
          return true;
        }
      }
    }
    return false;
  }, [segments]);

  const handleDragEndCard = () => {
    setDraggedSegmentId(null);
  };

  // Master player keyboard shortcuts: play/pause (tab), forward 5s (alt+right), backward 5s (alt+left)
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      // 1. Tab key for play/pause toggle
      if (e.key === "Tab") {
        e.preventDefault();
        setIsPlaying(prev => !prev);
      }

      // 2. Alt + ArrowRight: Forward 5s
      if (e.altKey && e.key === "ArrowRight") {
        e.preventDefault();
        setCurrentTime(prev => Math.min(AUDIO_DURATION_SEC, prev + 5));
      }

      // 3. Alt + ArrowLeft: Backward 5s
      if (e.altKey && e.key === "ArrowLeft") {
        e.preventDefault();
        setCurrentTime(prev => Math.max(0, prev - 5));
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      window.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [AUDIO_DURATION_SEC]);

  // HTML5 audio elements play/pause synchronization
  useEffect(() => {
    if (!audioElRef.current || !currentTask.audioUrl) return;
    if (isPlaying) {
      audioElRef.current.play().catch(() => {});
    } else {
      audioElRef.current.pause();
    }
  }, [isPlaying, currentTask.audioUrl]);

  useEffect(() => {
    if (audioElRef.current && currentTask.audioUrl) {
      audioElRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed, currentTask.audioUrl]);

  // Synchronize seek position of audio
  useEffect(() => {
    if (audioElRef.current && currentTask.audioUrl) {
      const diff = Math.abs(audioElRef.current.currentTime - currentTime);
      if (diff > 0.35) {
        audioElRef.current.currentTime = currentTime;
      }
    }
  }, [currentTime, currentTask.audioUrl]);

  const handleAudioTaskUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    const file = files[0];
    const objectUrl = URL.createObjectURL(file);
    const audio = new Audio(objectUrl);
    
    const createAndSwitch = (duration: number) => {
      const newId = generateTaskId();
      
      const initialSegs: Segment[] = [];

      const newTask: AudioTask = {
        id: newId,
        fileName: file.name,
        audioDuration: duration,
        audioUrl: objectUrl,
        transcriptText: "",
        segments: initialSegs,
        uploadedAt: new Date().toISOString()
      };

      // Store in memory for Google Drive export with media
      uploadedFilesRef.current[newId] = file;

      setTasks(prev => {
        const next = [...prev, newTask];
        localStorage.setItem("AUDIO_ANNOTATION_TASKS_STORE", JSON.stringify(next));
        return next;
      });

      setActiveTaskId(newId);
      setTranscriptText("");
      setSegments(initialSegs);
      setCurrentTime(0);
      setIsPlaying(false);

      triggerToast(`Task ${newId} created successfully for uploaded audio.`, "success");

      // Auto trigger AI language detection & transcription for the new task
      setTimeout(() => {
        triggerAutoTranscriptionForTask(newId, file);
      }, 100);
    };

    audio.addEventListener("loadedmetadata", () => {
      const duration = audio.duration && !isNaN(audio.duration) && audio.duration > 0 ? audio.duration : 20;
      createAndSwitch(duration);
    });

    audio.addEventListener("error", () => {
      createAndSwitch(20);
    });
  };

  const handleDeleteActiveTask = () => {
    if (tasks.length <= 1) return;
    
    const remainingTasks = tasks.filter(t => t.id !== activeTaskId);
    const nextTask = remainingTasks[0];
    
    setTasks(remainingTasks);
    setActiveTaskId(nextTask.id);
    setTranscriptText(nextTask.transcriptText);
    setSegments(nextTask.segments);
    setCurrentTime(0);
    setIsPlaying(false);
    
    triggerToast("Task deleted safely.", "warn");
  };
  
  const handleSwitchTask = (taskId: string) => {
    // 1. Immediately save current task before we replace buffers
    setTasks((prevTasks) =>
      prevTasks.map((t) => {
        if (t.id === activeTaskId) {
          return {
            ...t,
            transcriptText,
            segments,
            lastModified: new Date().toISOString(),
          };
        }
        return t;
      })
    );

    const nextTask = tasks.find((t) => t.id === taskId);
    if (nextTask) {
      setActiveTaskId(taskId);
      setTranscriptText(nextTask.transcriptText);
      setSegments(nextTask.segments);
      setCurrentTime(0);
      setIsPlaying(false);
      triggerToast(`Switched workspace to Task [${taskId}]`, "success");
    }
  };

  // 3. TIMING METADATA

  // Zoom pixels-per-second multiplier
  const pixelsPerSecond = (zoomLevel / 100) * 55;

  // Web Audio Context Synthesizer reference
  const audioContextRef = useRef<AudioContext | null>(null);

  // Connection overlay rendering coordinates state
  const [connectorLine, setConnectorLine] = useState<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    color: string;
  } | null>(null);

  // Sync state changes to local storage
  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_SEGMENTS_STORE", JSON.stringify(segments));
  }, [segments]);

  // Debounced Effect: 1.5s after user stops typing in the Edit Transcript tool, parse and regenerate unplaced chips!
  useEffect(() => {
    setSyncStatus("typing");
    const handleSync = () => {
      localStorage.setItem("AUDIO_ANNOTATION_TRANSCRIPT_TEXT_STORE", transcriptText);
      const parsedItems = parseTranscriptText(transcriptText);

      setSegments((currSegments) => {
        const usedIds = new Set<string>();
        return parsedItems.map((item, idx) => {
          const idx1 = idx + 1;
          const matched = currSegments.find(s => !usedIds.has(s.id) && (s.index === idx1 || s.text === item.text));
          if (matched) {
            usedIds.add(matched.id);
            return {
              ...matched,
              index: idx1,
              text: item.text,
              speakerId: item.speakerId
            };
          }
          return {
            id: `seg-dyn-${Date.now()}-${idx}`,
            index: idx1,
            text: item.text,
            speakerId: item.speakerId,
            placed: false,
            startTime: 0,
            endTime: 0,
            emotion: null
          };
        });
      });
      setSyncStatus("saved");
    };

    const timer = setTimeout(handleSync, 1500);
    return () => clearTimeout(timer);
  }, [transcriptText]);

  // Push state to Undo History stack
  const pushStateToHistory = (currSegments: Segment[]) => {
    setHistory((prev) => {
      // Limit history size to 30 steps
      const cloned = prev.slice(-29);
      return [...cloned, JSON.parse(JSON.stringify(currSegments))];
    });
  };

  // Toast Trigger
  const triggerToast = (text: string, type: "success" | "warn" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  // 4. ANNOTATION WORKSPACE ACTIONS
  // Save current transcript progress
  const handleSave = () => {
    localStorage.setItem("AUDIO_ANNOTATION_TRANSCRIPT_TEXT_STORE", transcriptText);
    localStorage.setItem("AUDIO_ANNOTATION_SEGMENTS_STORE", JSON.stringify(segments));
    setSyncStatus("saved");
    triggerToast("Workspace session saved successfully to LocalStorage!", "success");
  };

  // Remove All Placed word blocks
  const handleRemoveAll = () => {
    pushStateToHistory(segments);
    setSegments((prev) =>
      prev.map((s) => ({
        ...s,
        placed: false,
        startTime: 0,
        endTime: 0,
        emotion: null,
      }))
    );
    setSelectedSegmentId(null);
    triggerToast("Returned all segment blocks back to the pool.", "warn");
  };

  // Revert Edit Transcript to original DEFAULT
  const handleRevertToOriginal = () => {
    pushStateToHistory(segments);
    setTranscriptText(DEFAULT_TRANSCRIPT_TEXT);
    setSyncStatus("saved");
    triggerToast("Reverted transcript content back to default values.", "success");
  };

  // Clear Edit Transcript completely
  const handleClearTranscript = () => {
    pushStateToHistory(segments);
    setTranscriptText("");
    setSyncStatus("saved");
    triggerToast("Cleared transcript text. Pool has been emptied.", "warn");
  };

  // Insert helper strings at current selection point inside the Editor Textarea
  const insertTextAtCursor = (insertedText: string) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const startPos = textarea.selectionStart;
    const endPos = textarea.selectionEnd;
    const currentVal = textarea.value;

    const newVal = currentVal.substring(0, startPos) + insertedText + currentVal.substring(endPos);
    setTranscriptText(newVal);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursorPos = startPos + insertedText.length;
      textarea.selectionStart = nextCursorPos;
      textarea.selectionEnd = nextCursorPos;
    });
  };

  // Start Over / Reset completely (clears timing data, restores presets, clears emotions)
  const handleStartOver = () => {
    pushStateToHistory(segments);
    setSegments(INITIAL_SEGMENTS);
    setSelectedSegmentId(null);
    setCurrentTime(0);
    setIsPlaying(false);
    triggerToast("Application reset. Starting transcription exercise from scratch.", "success");
  };

  // Undo previous adjustment
  const handleUndo = () => {
    if (history.length === 0) {
      triggerToast("No previous actions available to undo.", "warn");
      return;
    }
    const prevHistory = [...history];
    const restored = prevHistory.pop();
    if (restored) {
      setSegments(restored);
      setHistory(prevHistory);
      triggerToast("Undid last horizontal timing adjustment.", "success");
    }
  };

  // Zoom Operations
  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(200, prev + 25));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => Math.max(50, prev - 25));
  };

  const handleZoomFit = () => {
    setZoomLevel(100);
  };

  // Drop Segments on Track Timeline
  const handleDropSegmentOnLane = (segmentId: string, speakerId: string, timeSeconds: number) => {
    // 1. Get the matching segment
    const segment = segments.find((s) => s.id === segmentId);
    if (!segment) return;

    // Check if dragging onto the correct speaker track
    if (segment.speakerId !== speakerId) {
      triggerToast(
        `This segment is categorized for Speaker ${speakerId.replace("spk-", "")}. Placing on the correct track makes alignment cleaner!`,
        "warn"
      );
      // We still map it to the target lane to satisfy user drop actions but keep categorising correct.
    }

    pushStateToHistory(segments);

    // Calculate a default 2.2 second width starting at drop point
    const start = Math.max(0, Math.min(AUDIO_DURATION_SEC - 0.5, timeSeconds));
    const end = Math.min(AUDIO_DURATION_SEC, start + 2.2);

    setSegments((prev) =>
      prev.map((s) => {
        if (s.id === segmentId) {
          return {
            ...s,
            placed: true,
            speakerId: speakerId, // Drop transfers segment to target lane
            startTime: start,
            endTime: end,
          };
        }
        return s;
      })
    );
    setSelectedSegmentId(segmentId);
    setDraggedSegmentId(null);
  };

  // Double Click unplaces segment returning it to pool
  const handleUnplaceSegment = (segmentId: string) => {
    pushStateToHistory(segments);
    setSegments((prev) =>
      prev.map((s) => {
        if (s.id === segmentId) {
          return {
            ...s,
            placed: false,
            startTime: 0,
            endTime: 0,
            emotion: null,
          };
        }
        return s;
      })
    );
    if (selectedSegmentId === segmentId) {
      setSelectedSegmentId(null);
    }
    triggerToast("Returned segment to transcript pool.", "success");
  };

  // Update a segment timing boundaries (triggered by slider slide / drag handles)
  const handleUpdateSegmentTiming = (segmentId: string, startTime: number, endTime: number) => {
    setSegments((prev) =>
      prev.map((s) => {
        if (s.id === segmentId) {
          return {
            ...s,
            startTime,
            endTime,
          };
        }
        return s;
      })
    );
  };

  // HTML5 Drag Events
  const handleDragStartCard = (e: React.DragEvent<HTMLDivElement>, segmentId: string) => {
    setDraggedSegmentId(segmentId);
    e.dataTransfer.setData("text/plain", segmentId);
    e.dataTransfer.effectAllowed = "copy";
  };

  // Playback engine ticker
  useEffect(() => {
    let timerFrame: number;
    let lastTime = performance.now();

    const updatePlayheadTicker = () => {
      const now = performance.now();
      const deltaSec = (now - lastTime) / 1000;
      lastTime = now;

      setCurrentTime((prev) => {
        let next = prev + deltaSec * playbackSpeed;
        if (audioElRef.current && currentTask.audioUrl) {
          next = audioElRef.current.currentTime;
        }

        if (next >= AUDIO_DURATION_SEC) {
          if (isLoopEnabled) {
            if (audioElRef.current && currentTask.audioUrl) {
              audioElRef.current.currentTime = 0;
              audioElRef.current.play().catch(() => {});
            }
            return 0;
          } else {
            setIsPlaying(false);
            return AUDIO_DURATION_SEC;
          }
        }

        // PHYSICAL SPEECH SYNTH TRIGGER (Web Audio)
        // If playhead enters any placed segment word blocks, synthesize its voice tone
        if (isPlaying) {
          triggerAcousticFrequenciesForTime(next);
        }

        return next;
      });

      if (isPlaying) {
        timerFrame = requestAnimationFrame(updatePlayheadTicker);
      }
    };

    if (isPlaying) {
      lastTime = performance.now();
      timerFrame = requestAnimationFrame(updatePlayheadTicker);
    }

    return () => cancelAnimationFrame(timerFrame);
  }, [isPlaying, playbackSpeed, isLoopEnabled, currentTask.audioUrl]);

  // lazy acoustic voice hum generator mapping speaker identities
  const triggerAcousticFrequenciesForTime = (timeSec: number) => {
    try {
      const activeSeg = segments.find(
        (s) => s.placed && timeSec >= s.startTime && timeSec <= s.endTime
      );
      if (!activeSeg) return;

      const spkIdx = SEGMENT_SPEAKERS.findIndex((s) => s.id === activeSeg.speakerId);
      if (spkIdx === -1) return;

      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      // speech vowels: Speaker 1 (high), Speaker 3 (middle), Speaker 5 (deep pitch)
      const baseFreq = 
        activeSeg.speakerId === "spk-1" ? 220 :
        activeSeg.speakerId === "spk-2" ? 300 :
        activeSeg.speakerId === "spk-3" ? 170 :
        activeSeg.speakerId === "spk-4" ? 250 :
        activeSeg.speakerId === "noise" ? 80 : 130;

      if (Math.random() > 0.88) {
        const osc = ctx.createOscillator();
        const gainNode = ctx.createGain();

        osc.type = activeSeg.speakerId === "noise" ? "sine" : "triangle";
        osc.frequency.setValueAtTime(baseFreq + Math.sin(timeSec * 22) * 20, ctx.currentTime);

        gainNode.gain.setValueAtTime(0.015, ctx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

        osc.connect(gainNode);
        gainNode.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.16);
      }
    } catch (e) {
      // Swallowed silently
    }
  };

  // Play single lane synthesized voice tones
  const handleToggleTrackAudioPreview = (speakerId: string) => {
    if (activeAudioSpeakerId === speakerId && isPlaying) {
      setIsPlaying(false);
      setActiveAudioSpeakerId(null);
    } else {
      setActiveAudioSpeakerId(speakerId);
      setIsPlaying(true);
      setCurrentTime(0);
      triggerToast(`Audible preview enabled for ${SEGMENT_SPEAKERS.find(s=>s.id===speakerId)?.name}.`, "success");
    }
  };

  // Open emotion selector right click
  const handleOpenEmotionMenu = (segmentId: string, x: number, y: number) => {
    setEmotionPopoverState({
      segmentId,
      x,
      y,
    });
  };

  // Assign emotion update
  const handleAssignEmotion = (emotionId: string) => {
    if (!emotionPopoverState) return;
    const { segmentId } = emotionPopoverState;

    pushStateToHistory(segments);
    setSegments((prev) =>
      prev.map((s) => {
        if (s.id === segmentId) {
          return {
            ...s,
            emotion: emotionId as any,
          };
        }
        return s;
      })
    );
    setEmotionPopoverState(null);
    triggerToast(`Assigned emotion to segment!`, "success");
  };

  // Chronological order verification algorithm
  // "Segments must be placed in transcript order (left to right)."
  // Computes which segment IDs are violating the left-to-right order check
  const getTranscriptOrderViolations = (): string[] => {
    const placed = segments
      .filter((s) => s.placed)
      .sort((a, b) => a.startTime - b.startTime);

    const outOfOrderSegments = new Set<string>();

    for (let i = 0; i < placed.length; i++) {
      for (let j = i + 1; j < placed.length; j++) {
        // If a segment that comes LATER in transcript order starts BEFORE a segment that comes EARLIER in the transcript order,
        // it means they are violating chronological alignment!
        if (placed[i].index > placed[j].index) {
          outOfOrderSegments.add(placed[i].id);
          outOfOrderSegments.add(placed[j].id);
        }
      }
    }
    return Array.from(outOfOrderSegments);
  };

  const orderViolations = getTranscriptOrderViolations();
  const placedCount = segments.filter((s) => s.placed).length;
  const missingEmotionsCount = segments.filter((s) => s.placed && !s.emotion).length;

  // Render curved connection lines relative to active selected pool card
  useEffect(() => {
    const targetId = selectedSegmentId || hoveredSegmentId;
    if (!targetId) {
      setConnectorLine(null);
      return;
    }

    const seg = segments.find((s) => s.id === targetId);
    if (!seg || seg.placed) {
      setConnectorLine(null);
      return;
    }

    const cardEl = document.getElementById(`segment-card-${targetId}`);
    const trackIdSuffix = seg.speakerId;
    const lanesViewport = document.getElementById("lanes-scroller-viewport");

    if (cardEl && lanesViewport) {
      const cardRect = cardEl.getBoundingClientRect();
      const viewportRect = lanesViewport.getBoundingClientRect();

      // Find matched speaker track row to seek correct height
      const matchedSpk = SEGMENT_SPEAKERS.find((s) => s.id === trackIdSuffix);
      if (matchedSpk) {
        const startX = cardRect.left + cardRect.width / 2;
        const startY = cardRect.top;
        const endX = viewportRect.left + 230; // drop placeholder visual point on timeline lanes
        
        const spIdx = SEGMENT_SPEAKERS.findIndex((s) => s.id === trackIdSuffix);
        const endY = viewportRect.top + 36 + (spIdx * 80) + 40; // Approx height inside lanes rows offset

        setConnectorLine({
          startX,
          startY,
          endX,
          endY,
          color: matchedSpk.color,
        });
      }
    }
  }, [selectedSegmentId, hoveredSegmentId, segments, zoomLevel]);

  // Submission Validation Triage
  const handleVerifyAndSubmit = () => {
    setIsVerifying(true);
    setTimeout(() => {
      setIsVerifying(false);

      if (placedCount < segments.length) {
        triggerToast(`You have only placed ${placedCount}/${segments.length} segments. Please drop all segments on the lanes first!`, "warn");
        return;
      }

      if (missingEmotionsCount > 0) {
        triggerToast(`All placed segments must have emotions set before submitting! Right click to choose emotions.`, "warn");
        return;
      }

      if (orderViolations.length > 0) {
        triggerToast("Some segments are placed out of chronological order! Rearrange them sequentially from left to right.", "warn");
        return;
      }

      // Success sequence
      setIsSubmitted(true);
      triggerToast("Linguistic Alignment submitted successfully with zero compiler warnings!", "success");

      // Auto sync to Google Drive if connected
      if (driveToken) {
        handleUploadTaskToDrive(activeTaskId);
      }
    }, 1200);
  };

  const handleAccentFormSubmit = (accentData: any) => {
    // Trigger chronology checks on speaker accent submit
    handleVerifyAndSubmit();
  };

  const handleDownloadDataset = (format: "whisper" | "huggingface" | "rttm") => {
    let content = "";
    let fileExtension = "json";
    
    if (format === "whisper") {
      const payload = {
        task_id: currentTask.id,
        audio_filename: currentTask.fileName,
        duration_seconds: parseFloat(currentTask.audioDuration.toFixed(2)),
        text: segments.filter(s => s.placed).map(s => s.text).join(" "),
        language: "en",
        segments: segments.filter(s => s.placed).map(s => ({
          id: s.id,
          start: parseFloat(s.startTime.toFixed(2)),
          end: parseFloat(s.endTime.toFixed(2)),
          text: s.text,
          speaker_id: s.speakerId,
          speaker_name: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
          emotion: s.emotion || "neutral"
        }))
      };
      content = JSON.stringify(payload, null, 2);
    } else if (format === "huggingface") {
      const payload = segments.filter(s => s.placed).map((s) => ({
        dataset_item_id: `${currentTask.id}_seg_${s.index}`,
        audio_id: currentTask.id,
        audio_source: currentTask.fileName,
        segment_index: s.index,
        timespan: {
          start_sec: parseFloat(s.startTime.toFixed(3)),
          end_sec: parseFloat(s.endTime.toFixed(3)),
          duration: parseFloat((s.endTime - s.startTime).toFixed(3))
        },
        transcription: s.text,
        speaker_metadata: {
          speaker_id: s.speakerId,
          label: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
          role: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.role || "unknown"
        },
        vocal_features: {
          emotion_attribute: s.emotion || "neutral",
          dialect_context: "Harlan County Appalaches"
        }
      }));
      content = JSON.stringify(payload, null, 2);
    } else if (format === "rttm") {
      content = segments.filter(s => s.placed).map(s => {
        const duration = s.endTime - s.startTime;
        const spkLabel = SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name.replace(/\s+/g, "_") || s.speakerId;
        return `SPEAKER\t${currentTask.id}\t1\t${s.startTime.toFixed(3)}\t${duration.toFixed(3)}\t<NA>\t<NA>\t${spkLabel}\t<NA>\t<NA>`;
      }).join("\n");
      fileExtension = "rttm";
    }

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${currentTask.id}_${format}_training.${fileExtension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerToast(`Downloaded ${format.toUpperCase()} dataset successfully!`, "success");
  };

  // Quick Action: Place active selected card sequence-wise
  const handleQuickPlaceAtPlayhead = () => {
    const nextUnplaced = segments.find((s) => !s.placed);
    if (!nextUnplaced) return;

    pushStateToHistory(segments);
    const start = currentTime;
    const end = Math.min(AUDIO_DURATION_SEC, start + 2.2);

    setSegments((prev) =>
      prev.map((s) => {
        if (s.id === nextUnplaced.id) {
          return {
            ...s,
            placed: true,
            startTime: start,
            endTime: end,
          };
        }
        return s;
      })
    );
    setSelectedSegmentId(nextUnplaced.id);
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc] text-slate-800 font-sans" id="segmentation-workbench-workspace">
      
      {/* 1. BRAND HEADER AND METADATA */}
      <header className="bg-white border-b border-slate-200/90 py-3.5 px-6 flex items-center justify-between shrink-0 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-blue-600 text-white shadow-xs">
            <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M4 19V5a2 2 0 0 1 2-2h13.4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4Z" />
              <path d="M12 11h4" />
              <path d="M12 7h4" />
              <path d="M8 7v4" />
            </svg>
          </div>
          <div className="flex flex-col text-left">
            <h1 className="text-sm font-extrabold text-slate-900 tracking-tight leading-none uppercase">
              Linguistic Segment Alignment System
            </h1>
            <span className="text-[10px] text-slate-400 font-mono mt-1 font-bold">
              ACTIVE TASK ID: <span className="text-blue-650 font-bold">{currentTask.id}</span> / WAVEFORM: <span className="text-slate-600 font-bold">{currentTask.fileName}</span>
            </span>
          </div>
        </div>

        {/* Global Track and Google Drive Backup controllers */}
        <div className="flex items-center gap-3">
          {/* Google Drive Auth Status Badge/Button */}
          {googleUser ? (
            <div className="flex items-center gap-2 bg-[#f0f9ff] hover:bg-[#e0f2fe] border border-sky-200/85 px-3 py-1.5 rounded-xl transition shadow-2xs group relative">
              <Cloud className="w-4 h-4 text-sky-600 animate-pulse shrink-0" />
              <div className="flex flex-col text-left">
                <span className="text-[9px] uppercase font-mono font-bold tracking-wider text-sky-500 leading-none">Drive Ready</span>
                <span className="text-[10px] font-bold text-sky-850 leading-tight truncate max-w-[125px]" title={googleUser.email}>
                  {googleUser.displayName || googleUser.email}
                </span>
              </div>
              <button
                onClick={handleDriveLogout}
                className="text-[10px] text-slate-400 hover:text-rose-600 font-extrabold ml-1.5 pl-1.5 border-l border-sky-200 transition cursor-pointer"
                title="Disconnect Google Drive"
              >
                Disconnect
              </button>
            </div>
          ) : (
            <button
              onClick={handleDriveLogin}
              className="cursor-pointer group flex items-center gap-2 px-3.5 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/90 shadow-2xs rounded-xl transition"
              title="Connect Google Drive to automatically backup speech data and media on submit!"
            >
              <svg className="w-4 h-4" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                <path fill="none" d="M0 0h48v48H0z"></path>
              </svg>
              <span className="text-xs font-bold leading-none text-slate-600 select-none">Drive Backup</span>
            </button>
          )}

          <div className="h-4 w-[1px] bg-slate-200"></div>

          <button
            onClick={() => setIsPlaying((p) => !p)}
            className={`cursor-pointer flex items-center gap-2 px-4 py-2 font-bold text-xs rounded-xl transition border shadow-2xs ${
              isPlaying 
                ? "bg-slate-900 text-white border-slate-900" 
                : "bg-blue-600 hover:bg-blue-500 text-white border-blue-700 shadow-sm"
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause Master</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                <span>Play Master</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* 1B. AUDIO TASK WORKSPACE BAR */}
      <div className="bg-slate-900 text-white px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 select-none z-10 border-b border-slate-850">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-slate-400 uppercase tracking-widest font-black font-sans">Active Annotation Task:</span>
            <select
              value={activeTaskId}
              onChange={(e) => handleSwitchTask(e.target.value)}
              className="bg-slate-800 text-slate-100 font-mono text-xs font-bold rounded-lg px-3 py-1.5 border border-slate-700 focus:outline-none focus:ring-1 focus:ring-blue-500 cursor-pointer animate-none"
            >
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  [{task.id}] {task.fileName} ({Math.round(task.audioDuration)}s)
                </option>
              ))}
            </select>
          </div>

          <div className="h-4 w-[1px] bg-slate-700 hidden sm:block"></div>

          <span className="hidden md:inline text-[10px] text-slate-400 font-mono">
            Workspace: <span className="text-emerald-400 font-bold">{tasks.length} total active format task{tasks.length > 1 ? 's' : ''}</span>
          </span>
        </div>

        {/* Upload Audio File to Create a Task button */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-xs transition cursor-pointer"
            title="Upload any audio file to instantiate a brand new annotation task"
          >
            <FolderOpen className="w-4 h-4 text-white shrink-0" />
            <span>Upload Audio File (New Task)</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleAudioTaskUpload}
            accept="audio/*"
            className="hidden"
          />

          <button
            onClick={() => setShowDatasetHub(true)}
            className="flex items-center gap-1.5 bg-gradient-to-r from-teal-600 to-indigo-650 hover:from-teal-500 hover:to-indigo-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl shadow-md transition cursor-pointer"
            title="Explore, preview, or download this task's annotation dataset formatted for Whisper, PyAnnote, or Hugging Face speech models."
          >
            <Database className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>AI Dataset Format Hub</span>
          </button>

          {tasks.length > 1 && (
            <button
              onClick={handleDeleteActiveTask}
              className="flex items-center gap-1 text-xs text-rose-455 hover:text-rose-450 font-bold hover:bg-rose-500/10 p-1.5 px-3 rounded-xl border border-rose-500/20 transition cursor-pointer"
              title="Delete current task"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>Delete Task</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. EXERCISE INSTRUCTIONS OUTLINE */}
      <div className="p-6 pb-2 shrink-0">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-2xs flex items-start gap-4">
          <div className="p-2.5 rounded-xl bg-orange-50 text-orange-600 border border-orange-100 shrink-0">
            <HelpCircle className="w-5 h-5" />
          </div>
          <div className="flex flex-col text-left">
            <span className="text-[10px] text-orange-600 font-extrabold uppercase tracking-widest font-mono">Workflow Instructions</span>
            <p className="text-xs font-semibold leading-relaxed text-slate-650 mt-1 max-w-5xl">
              Use <span className="font-bold text-slate-850">Step 1: Transcription Validation Tool</span> to write/correct transcripts and separate speakers using tags like <span className="font-mono text-blue-600">&lt;Speaker1&gt;</span> separated by pipe (|) symbols. Unplaced segment cards are parsed dynamically. In <span className="font-bold text-slate-850">Step 2: Timeline segmentation</span>, drag those segment chips onto the speaker waveforms and right-click to annotate their voice emotions!
            </p>
          </div>
        </div>
      </div>

      {/* STEP 1: TRANSCRIPTION METHOD TOOL */}
      <div className="px-6 py-2 shrink-0">
        <div className="flex items-center gap-2 mb-3">
          <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-blue-105 bg-blue-100 text-blue-700 font-extrabold text-xs">1</div>
          <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider font-sans">Step 1: Transcription Method Tool</h2>
          <div className="flex-grow h-[1px] bg-slate-250"></div>
          {syncStatus === "typing" ? (
            <span className="flex items-center gap-1.5 text-[10px] font-bold text-amber-600 font-mono bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-md animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
              <span>Drafting (auto-parsing in 1.5s)</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-[10px] font-bold text-emerald-700 font-mono bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>Draft Saved &amp; Segmented Pool Synced</span>
            </span>
          )}
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl shadow-3xs overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[400px]">
          {/* LEFT PANEL: Waveform Zoom & Playback */}
          <div className="lg:col-span-5 bg-slate-50/70 p-5 border-r border-slate-200 flex flex-col justify-between text-left select-none gap-4">
            
            {/* Waveform Zoom */}
            <div>
              <span className="text-[10px] text-slate-450 font-extrabold uppercase tracking-widest font-mono">Waveform Zoom &amp; Scale</span>
              <div className="flex items-center justify-between mt-1 rounded-xl bg-white border border-slate-200 p-1.5 shadow-3xs">
                <div className="flex items-center gap-1">
                  <button 
                    onClick={handleZoomOut}
                    className="cursor-pointer w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 font-extrabold text-xs text-slate-600 transition disabled:opacity-45"
                    disabled={zoomLevel <= 50}
                  >
                    –
                  </button>
                  <span className="w-14 text-center text-xs font-bold font-mono text-slate-850">
                    {zoomLevel}%
                  </span>
                  <button 
                    onClick={handleZoomIn}
                    className="cursor-pointer w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 font-extrabold text-xs text-slate-600 transition disabled:opacity-45"
                    disabled={zoomLevel >= 200}
                  >
                    +
                  </button>
                </div>
                <button 
                  onClick={handleZoomFit}
                  className="cursor-pointer px-3.5 py-1.5 rounded-lg border border-slate-150 bg-white hover:bg-slate-50 font-bold text-xs text-slate-650 transition shadow-3xs"
                >
                  Fit Default
                </button>
              </div>
            </div>

            {/* Simulated Purple Interactive Waveform */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] text-slate-450 font-extrabold uppercase tracking-widest font-mono font-sans">Waveform Preview</span>
                <span className="text-[10.5px] text-purple-700 font-bold font-mono">Seek: {Math.floor(currentTime / 60)}:{(Math.floor(currentTime % 60)).toString().padStart(2, "0")} / 0:20</span>
              </div>
              <div 
                className="relative h-16 bg-purple-50 hover:bg-purple-100/60 border border-purple-100 rounded-xl overflow-hidden cursor-pointer flex items-center justify-between px-2.5 transition"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const clickX = e.clientX - rect.left;
                  const ratio = clickX / rect.width;
                  setCurrentTime(Math.max(0, Math.min(AUDIO_DURATION_SEC, ratio * AUDIO_DURATION_SEC)));
                }}
              >
                {/* Simulated vertical audio volume heights (total 40 peaks) */}
                <div className="absolute inset-0 flex items-center justify-between px-3 pointer-events-none">
                  {[25, 45, 60, 25, 15, 35, 70, 80, 45, 20, 50, 65, 30, 20, 40, 60, 85, 35, 10, 40, 50, 30, 20, 55, 75, 45, 20, 10, 35, 55, 65, 30, 45, 20, 40, 60, 70, 35, 15, 25].map((h, i) => {
                    const isActive = (currentTime / AUDIO_DURATION_SEC) * 100 > (i / 40) * 100;
                    return (
                      <div 
                        key={i} 
                        className="w-1 rounded-sm transition-all duration-150"
                        style={{ 
                          height: `${h}%`,
                          backgroundColor: isActive ? "#8b5cf6" : "#e9d5ff" 
                        }}
                      ></div>
                    );
                  })}
                </div>

                {/* Progress bar overlay indicator */}
                <div 
                  className="absolute top-0 bottom-0 left-0 bg-purple-600/5 border-r border-purple-650 pointer-events-none transition-all duration-75"
                  style={{ width: `${(currentTime / AUDIO_DURATION_SEC) * 100}%` }}
                ></div>
                {/* Floating scrubber handle */}
                <div 
                  className="absolute top-0 bottom-0 w-0 px-[1px] bg-purple-605 pointer-events-none transition-all duration-75"
                  style={{ left: `${(currentTime / AUDIO_DURATION_SEC) * 105}%` }}
                >
                  <div className="absolute top-0 -translate-x-1/2 w-2 h-2 rounded-full bg-purple-600 shadow-sm"></div>
                </div>
              </div>
            </div>

            {/* Master Player Controls */}
            <div>
              <span className="text-[10px] text-slate-450 font-extrabold uppercase tracking-widest font-mono">Master Player Controls</span>
              <div className="grid grid-cols-12 gap-2 mt-1 items-center">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className={`col-span-4 cursor-pointer flex items-center justify-center gap-1.5 py-2 px-3 font-bold text-xs rounded-lg transition border uppercase tracking-wider ${
                    isPlaying 
                      ? "bg-slate-900 border-slate-950 text-white" 
                      : "bg-blue-600 border-blue-700 text-white hover:bg-blue-500"
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                  <span>{isPlaying ? "Pause" : "Play"}</span>
                </button>

                <div className="col-span-8 flex items-center gap-1.5">
                  <button 
                    onClick={() => setCurrentTime(prev => Math.max(0, prev - 5))}
                    className="cursor-pointer flex-1 py-1.5 text-center border border-slate-200 bg-white rounded-lg font-extrabold text-[11px] text-slate-600 hover:bg-slate-100"
                    title="Seek backward 5 seconds"
                  >
                    -5s
                  </button>
                  <button 
                    onClick={() => setCurrentTime(prev => Math.min(AUDIO_DURATION_SEC, prev + 5))}
                    className="cursor-pointer flex-1 py-1.5 text-center border border-slate-200 bg-white rounded-lg font-extrabold text-[11px] text-slate-600 hover:bg-slate-100"
                    title="Seek forward 5 seconds"
                  >
                    +5s
                  </button>
                  
                  <div className="flex flex-col items-center justify-center px-1.5 min-w-[70px]">
                    <span className="text-[9px] font-extrabold text-slate-400 font-mono leading-none uppercase">Speed</span>
                    <span className="text-xs font-black text-blue-600 font-mono mt-0.5">{playbackSpeed.toFixed(2)}x</span>
                  </div>
                </div>
              </div>

              {/* Speed slider below */}
              <div className="mt-2 flex items-center gap-2 bg-white border border-slate-150 p-2 rounded-xl">
                <span className="text-[10px] font-extrabold text-slate-400 font-mono">0.5x</span>
                <input 
                  type="range" 
                  min="0.5" 
                  max="2.0" 
                  step="0.25"
                  value={playbackSpeed}
                  onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
                  className="flex-grow accent-blue-650 cursor-pointer h-1 bg-slate-150 rounded-lg appearance-none"
                />
                <span className="text-[10px] font-extrabold text-slate-400 font-mono">2.0x</span>
              </div>

              {/* Keyboard Shortcuts Helper */}
              <div className="mt-2 bg-slate-50 border border-slate-150 rounded-xl p-2 flex justify-around items-center text-[10px] font-mono text-slate-500 shadow-5xs">
                <span className="flex items-center gap-1">
                  <kbd className="px-1.5 py-0.5 bg-white border border-slate-200 rounded text-slate-600 font-black shadow-4xs">Tab</kbd>
                  <span className="text-[9px] font-sans font-semibold">Play/Pause</span>
                </span>
                <span className="flex items-center gap-0.5">
                  <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-slate-600 font-black shadow-4xs">Alt</kbd>
                  <span>+</span>
                  <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-slate-600 font-black shadow-4xs">◀</kbd>
                  <span className="text-[9px] font-sans font-semibold">-5s</span>
                </span>
                <span className="flex items-center gap-0.5">
                  <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-slate-600 font-black shadow-4xs">Alt</kbd>
                  <span>+</span>
                  <kbd className="px-1 py-0.5 bg-white border border-slate-200 rounded text-slate-600 font-black shadow-4xs">▶</kbd>
                  <span className="text-[9px] font-sans font-semibold">+5s</span>
                </span>
              </div>
            </div>

            {/* Loop Controls */}
            <div>
              <span className="text-[10px] text-slate-450 font-extrabold uppercase tracking-widest font-mono">Playback Loop Region</span>
              <div className="flex items-center justify-between mt-1 p-2 bg-white border border-slate-150 rounded-xl">
                <span className="text-[10px] leading-snug text-slate-450 font-sans text-left max-w-[210px] font-semibold">
                  When ON, audio loops back to 0:00 immediately.
                </span>
                <button
                  onClick={() => setIsLoopEnabled(!isLoopEnabled)}
                  className={`cursor-pointer px-3 py-1.5 rounded-lg border text-xs font-bold transition uppercase tracking-wider ${
                    isLoopEnabled 
                      ? "bg-purple-100 border-purple-300 text-purple-700" 
                      : "bg-slate-100 border-slate-250 text-slate-600 hover:bg-slate-150"
                  }`}
                >
                  {isLoopEnabled ? "Loop ON" : "Loop OFF"}
                </button>
              </div>
            </div>

            {/* Speakers Tag Buttons */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[9.5px] text-slate-450 font-extrabold uppercase tracking-widest font-mono">Insert Speaker Tag Only</span>
                <button 
                  onClick={() => {
                    const label = prompt("Enter custom speaker tag (e.g. Moderator, Interruption):");
                    if (label) {
                      insertTextAtCursor(`<${label.replace(/\s+/g, "")}>`);
                      triggerToast(`Added custom tag: <${label}>`, "success");
                    }
                  }}
                  className="text-[10px] text-indigo-650 font-bold hover:underline cursor-pointer"
                >
                  + Add Tag
                </button>
              </div>
              
              <div className="flex flex-wrap gap-1 mb-2.5">
                {SEGMENT_SPEAKERS.map((spk) => (
                  <button
                    key={spk.id}
                    onClick={() => insertTextAtCursor(`<${spk.name.replace(/\s+/g, "")}> `)}
                    className="cursor-pointer text-[10px] font-extrabold px-2 py-0.5 rounded-md transition-colors flex items-center gap-1 shadow-3xs"
                    style={{ 
                      backgroundColor: `${spk.color}15`, 
                      color: spk.color,
                      border: `1px solid ${spk.color}35`
                    }}
                  >
                    <span>&lt;{spk.name.replace(/\s+/g, "")}&gt;</span>
                  </button>
                ))}
              </div>

              <span className="text-[9.5px] text-slate-450 font-extrabold uppercase tracking-widest font-mono block mb-1">Insert Speaker with Pipe (|) Separator</span>
              <div className="flex flex-wrap gap-1">
                {SEGMENT_SPEAKERS.map((spk) => (
                  <button
                    key={spk.id + "-pipe"}
                    onClick={() => insertTextAtCursor(`\n| <${spk.name.replace(/\s+/g, "")}> `)}
                    className="cursor-pointer text-[10px] font-bold px-2 py-0.5 rounded-md bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 transition shadow-4xs"
                  >
                    <span>| &lt;{spk.name.replace(/\s+/g, "")}&gt;</span>
                  </button>
                ))}
              </div>
            </div>

          </div>

          {/* RIGHT PANEL: Monospace scroll-synced Editor */}
          <div className="lg:col-span-7 p-5 flex flex-col justify-between text-left gap-4">
            <div>
              {/* AI Speech Copilot Integrated Control Panel */}
              <div className="mb-4 bg-gradient-to-r from-blue-50/80 to-indigo-50/50 border border-blue-100 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-3xs">
                <div className="flex items-start gap-2.5 text-left">
                  <div className="p-2 rounded-xl bg-blue-600 text-white shrink-0 shadow-xs animate-pulse">
                    <Sparkles className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-mono font-bold tracking-widest text-indigo-600 block">AI Speech Copilot</span>
                    <h4 className="text-xs font-black text-slate-800 leading-tight mt-0.5">Automated Multi-lingual Transcriber</h4>
                    {aiDetectedLanguage ? (
                      <span className="inline-block mt-1 text-[9px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                        Language Detected: {aiDetectedLanguage}
                      </span>
                    ) : (
                      <span className="inline-block mt-1 text-[9px] font-mono font-bold text-slate-500 bg-slate-100 border border-slate-205 px-2 py-0.5 rounded-md">
                        Standby
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <div className="flex flex-col text-right">
                    <span className="text-[9px] text-slate-450 font-bold mb-1 uppercase font-mono">Input Language</span>
                    <select
                      value={transcriptionLanguage}
                      onChange={(e) => setTranscriptionLanguage(e.target.value)}
                      disabled={aiTranscribing}
                      className="bg-white text-slate-700 font-extrabold text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-4xs shrink-0 cursor-pointer"
                    >
                      {LANGUAGES_SUPPORTED.map((lang) => (
                        <option key={lang.id} value={lang.id}>
                          {lang.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    onClick={triggerAiTranscription}
                    disabled={aiTranscribing}
                    className="cursor-pointer self-end flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl transition shadow-sm border border-blue-700 disabled:opacity-55"
                    title="Translate and segment audio with Gemini AI model"
                  >
                    {aiTranscribing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 text-white animate-spin shrink-0" />
                        <span>Transcribing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5 text-white shrink-0" />
                        <span>AI Run</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pb-1 inline-flex w-full">
                <h3 className="font-extrabold text-slate-900 text-sm tracking-tight font-sans">
                  Edit Audio Transcript
                </h3>
              </div>
              <p className="text-[11px] leading-relaxed text-slate-455 mt-0.5 mb-3 select-none">
                Correct the transcript text below. Use | Pipe with a segment tag (e.g. <span className="font-mono font-bold text-purple-600">&lt;Speaker1&gt;</span>) to create timeline segments. Changes sync automatically (1.5 s after you stop typing).
              </p>

              {/* Action badges line */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2 mb-3 select-none">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button 
                    onClick={() => insertTextAtCursor("<unintelligible/>")}
                    className="cursor-pointer text-[10px] font-bold px-2.5 py-1 border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg tracking-wide shadow-3xs"
                  >
                    &lt;unintelligible/&gt;
                  </button>
                  <button 
                    onClick={() => insertTextAtCursor(" #word#")}
                    className="cursor-pointer text-[10px] font-bold px-2.5 py-1 border border-cyan-200 bg-cyan-50 hover:bg-cyan-100 text-cyan-750 rounded-lg tracking-wide shadow-3xs"
                  >
                    Foreign word #word#
                  </button>
                  <button 
                    onClick={() => insertTextAtCursor(" | ")}
                    className="cursor-pointer text-[10px] font-bold px-2 py-1 border border-slate-200 bg-slate-100 text-slate-700 rounded-lg tracking-wide shadow-3xs hover:bg-slate-200"
                  >
                    | Pipe
                  </button>
                </div>
                
                <span className="text-[10px] text-slate-400 font-semibold italic pr-1">
                  English: no special formatting needed
                </span>
              </div>

              {/* Monospace line-numbered textarea */}
              <div className="relative border border-slate-200/90 rounded-xl flex bg-white overflow-hidden shadow-3xs h-72">
                
                {/* Scroll synced line numbers gutter */}
                <div 
                  id="editor-line-numbers"
                  className="w-10 bg-slate-50/60 border-r border-slate-200/80 py-3 select-none overflow-y-hidden text-right pr-2.5 font-mono text-[11px] text-slate-350 font-bold leading-6"
                >
                  {transcriptText.split("\n").map((_, i) => (
                    <div key={i}>{i + 1}</div>
                  ))}
                  {/* Keep at least line 1 */}
                  {transcriptText.length === 0 && <div>1</div>}
                </div>

                {/* Main textarea */}
                <textarea
                  ref={textareaRef}
                  value={transcriptText}
                  onChange={(e) => setTranscriptText(e.target.value)}
                  onScroll={(e) => {
                    const lineNumbersEl = document.getElementById("editor-line-numbers");
                    if (lineNumbersEl) {
                      lineNumbersEl.scrollTop = e.currentTarget.scrollTop;
                    }
                  }}
                  placeholder="Enter audio transcript here..."
                  className="flex-grow p-3 font-mono text-[11px] leading-6 text-slate-800 bg-transparent resize-none overflow-y-auto focus:outline-none focus:ring-0 whitespace-pre-wrap break-words focus:bg-slate-50/5"
                  spellCheck={false}
                ></textarea>
              </div>

            </div>

            {/* Bottom action row */}
            <div className="pt-2 border-t border-slate-150 flex flex-wrap items-center justify-between gap-3 select-none">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleSave}
                  className="cursor-pointer flex items-center gap-1 px-4 py-1.5 bg-blue-600 hover:bg-blue-500 hover:shadow-xs text-white border border-blue-700 rounded-xl text-xs font-bold transition shadow-3xs"
                  title="Directly forces save & synchronizes unplaced chips pool"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Save Draft</span>
                </button>
                <button
                  onClick={handleRevertToOriginal}
                  className="cursor-pointer flex items-center gap-1 px-3.5 py-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 rounded-xl text-xs font-semibold transition"
                  title="Wipes layout modifications and parses original transcript sentences"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  <span>Revert to Original</span>
                </button>
              </div>

              <button
                onClick={handleClearTranscript}
                className="cursor-pointer flex items-center gap-1 px-3 py-1.5 border border-rose-150 bg-rose-50/20 hover:bg-rose-50 text-rose-600 rounded-xl text-xs font-semibold transition"
                title="Clears everything"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                <span>Clear All</span>
              </button>
            </div>

          </div>
        </div>
      </div>

      {/* STEP 2: TIME-ALIGNMENT WORKSPACE */}
      <div className="px-6 pt-3 shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-lg bg-blue-100 text-blue-700 font-extrabold text-xs">2</div>
          <h2 className="text-sm font-extrabold text-slate-800 uppercase tracking-wider font-sans">Step 2: Timeline Segmentation &amp; Dialect Metadata Align</h2>
          <div className="flex-grow h-[1px] bg-slate-250"></div>
        </div>
      </div>

      {/* 4. MAIN CENTRAL SPEAKER TIMELINE CARD LANES */}
      <main className="px-6 flex-grow flex flex-col min-h-0 mt-4">
        
        {/* Connection overlay (svg curve line rendering) */}
        {connectorLine && (
          <svg className="fixed top-0 left-0 w-full h-full pointer-events-none z-40">
            <path
              d={`M ${connectorLine.startX},${connectorLine.startY} C ${connectorLine.startX},${(connectorLine.startY + connectorLine.endY) / 2} ${connectorLine.endX},${(connectorLine.startY + connectorLine.endY) / 2} ${connectorLine.endX},${connectorLine.endY}`}
              fill="none"
              stroke={connectorLine.color}
              strokeWidth="2.5"
              strokeDasharray="6,6"
              className="animate-pulse"
            />
            {/* Start end nodes */}
            <circle cx={connectorLine.startX} cy={connectorLine.startY} r="4" fill={connectorLine.color} />
            <circle cx={connectorLine.endX} cy={connectorLine.endY} r="4" fill={connectorLine.color} />
          </svg>
        )}

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start w-full">
          {/* Timeline and stats panel */}
          <div className={`${hasPlacedOverlap ? "xl:col-span-8" : "xl:col-span-12"} flex flex-col min-h-0 w-full`}>
            
            {/* Combining split utterances Banner */}
            <div className="bg-purple-50/50 border border-purple-200 rounded-2xl p-4.5 mb-6 text-left relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 select-none">
              <div className="flex-1 min-w-0">
                <h4 className="text-xs font-black text-purple-900 font-sans tracking-tight leading-normal">
                  Combining split utterances: <span className="font-semibold text-purple-750 font-sans">When one speaker&apos;s sentence is cut in half by another speaker, you&apos;ll have two blocks for the same utterance.</span>
                </h4>
                
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-2.5">
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full border border-purple-300 text-purple-700 bg-purple-100/30 flex items-center justify-center text-[10.5px] font-extrabold font-mono shadow-4xs">1</span>
                    <span className="text-[11px] font-semibold text-purple-800 leading-none">Place both blocks so each overlaps the interrupting speaker&apos;s lane.</span>
                  </div>
                  
                  <span className="text-purple-300 text-[11px] font-bold hidden sm:inline">&rarr;</span>
                  
                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full border border-purple-300 text-purple-700 bg-purple-100/30 flex items-center justify-center text-[10.5px] font-extrabold font-mono shadow-4xs">2</span>
                    <span className="text-[11px] font-semibold text-purple-800 leading-none"><kbd className="bg-purple-100 text-purple-900 px-1 py-0.5 rounded border border-purple-200 text-[10px] font-bold font-sans">SHIFT</kbd> + click each block (purple outline appears)</span>
                  </div>

                  <span className="text-purple-300 text-[11px] font-bold hidden sm:inline">&rarr;</span>

                  <div className="flex items-center gap-1.5">
                    <span className="w-5 h-5 rounded-full border border-purple-300 text-purple-700 bg-purple-100/30 flex items-center justify-center text-[10.5px] font-extrabold font-mono shadow-4xs">3</span>
                    <span className="text-[11px] font-semibold text-purple-800 leading-none">Click <span className="underline decoration-purple-400 font-bold">Combine</span> in the toolbar</span>
                  </div>
                </div>
              </div>
              
              <div className="shrink-0 flex sm:flex-col items-start gap-1 py-1.5 lg:py-0 border-t sm:border-t-0 sm:border-l border-purple-200/60 pl-0 sm:pl-4">
                <span className="text-[10px] font-mono text-purple-650 font-bold uppercase tracking-wider">Quick Hint</span>
                <span className="text-[10.5px] text-purple-800 font-semibold leading-relaxed">
                  Right-click a combined block &mdash; Uncombine group to undo.
                </span>
              </div>
            </div>

            <SpeakerTimelineLanes
              speakers={activeSpeakers}
              segments={segments}
              currentTime={currentTime}
              pixelsPerSecond={pixelsPerSecond}
              audioDuration={AUDIO_DURATION_SEC}
              onSeek={setCurrentTime}
              onUpdateSegmentTiming={handleUpdateSegmentTiming}
              onUnplaceSegment={handleUnplaceSegment}
              onOpenEmotionMenu={handleOpenEmotionMenu}
              onDropSegmentOnLane={handleDropSegmentOnLane}
              draggedSegmentId={draggedSegmentId}
              selectedSegmentId={selectedSegmentId}
              onSelectSegment={setSelectedSegmentId}
              playlistAudioPlaying={isPlaying && activeAudioSpeakerId !== null}
              onToggleTrackAudio={handleToggleTrackAudioPreview}
              activePlayingSpeakerId={activeAudioSpeakerId}
              transcriptOrderViolations={orderViolations}
              
              zoomLevel={zoomLevel}
              onZoomIn={handleZoomIn}
              onZoomOut={handleZoomOut}
              onZoomFit={handleZoomFit}
              onSave={handleSave}
              onRemoveAll={handleRemoveAll}
              onStartOver={handleStartOver}
              onUndo={handleUndo}
              canUndo={history.length > 0}
            />

            {/* 5. UNPLACED TRANSCRIPT POOL CARD */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-6 flex flex-col gap-4 mt-6 mb-6 text-left relative overflow-hidden">
              
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 bg-blue-600 rounded-full"></div>
                  <h3 className="font-extrabold text-slate-800 text-sm tracking-tight font-sans">
                    Unplaced Segments
                  </h3>
                </div>
                <span className="text-[11px] italic text-slate-450 text-wrap font-sans">
                  Pool updates automatically when you edit the transcript. Use manual drag or press the &rdquo;+ Auto-Place&rdquo; below.
                </span>
              </div>

              {/* Grid of pool cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 max-h-[340px] overflow-y-auto pr-1">
                <AnimatePresence mode="pop_layout">
                  {segments
                    .filter((s) => !s.placed)
                    .map((seg) => {
                      const spkObj = SEGMENT_SPEAKERS.find((x) => x.id === seg.speakerId) || SEGMENT_SPEAKERS[0];
                      return (
                        <div
                          key={seg.id}
                          onMouseEnter={() => setHoveredSegmentId(seg.id)}
                          onMouseLeave={() => setHoveredSegmentId(null)}
                        >
                          <SegmentCard
                            segment={seg}
                            speakerColor={spkObj.color}
                            speakerName={spkObj.name}
                            isSelected={selectedSegmentId === seg.id}
                            onSelect={setSelectedSegmentId}
                            onDragStart={handleDragStartCard}
                            onDragEnd={handleDragEndCard}
                            isCurrentlyDragged={draggedSegmentId === seg.id}
                          />
                        </div>
                      );
                    })}
                </AnimatePresence>

                {segments.filter((s) => !s.placed).length === 0 && (
                  <div className="col-span-full py-16 text-center flex flex-col items-center justify-center gap-2.5 bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl">
                    <CheckCircle className="w-8 h-8 text-emerald-500" />
                    <span className="text-xs font-bold text-slate-700 font-sans">
                      All 14 transcript segments successfully placed!
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Verify chronological sequences and assign emotion annotations.
                    </span>
                  </div>
                )}
              </div>

              {/* Quick operations */}
              {segments.some((s) => !s.placed) && (
                <div className="mt-2 border-t border-slate-150 pt-4 flex items-center justify-between">
                  <button
                    onClick={handleQuickPlaceAtPlayhead}
                    className="cursor-pointer flex items-center gap-1.5 px-4 py-2 border border-slate-205 text-slate-700 hover:bg-slate-50 rounded-xl text-xs font-bold transition shadow-2xs shrink-0"
                    title="Places the next sequential card automatically at current playhead position"
                  >
                    <Plus className="w-4 h-4 text-blue-500" />
                    <span>+ Safe Auto-Place At Seeker</span>
                  </button>
                  
                  <span className="text-[10px] text-slate-450 uppercase tracking-widest font-mono font-bold">
                    Remaining pool items: {segments.filter(s=>!s.placed).length}
                  </span>
                </div>
              )}
            </div>

            {/* Dynamic Placed Progress Counter Row */}
            <div className="flex flex-col sm:flex-row items-center justify-between pb-4 gap-3 font-sans shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  {placedCount} / {segments.length} Segments Placed
                </span>
                <div className="h-2 w-48 bg-slate-200 rounded-full overflow-hidden border border-slate-300">
                  <div 
                    className="h-full bg-blue-500 rounded-full transition-all duration-300 ease-out" 
                    style={{ width: `${(placedCount / segments.length) * 100}%` }}
                  ></div>
                </div>
              </div>

              <div className="flex items-center gap-4">
                {/* Validation Triage summary notes */}
                {placedCount < segments.length ? (
                  <span className="text-[11px] font-bold text-slate-400 italic">
                    Placement remaining. Drag word blocks from pool onto speaker tracks.
                  </span>
                ) : missingEmotionsCount > 0 ? (
                  <span className="text-[11px] font-bold text-orange-500 flex items-center gap-1.5 animate-pulse">
                    <AlertCircle className="w-3.5 h-3.5" /> Set {missingEmotionsCount} voice emotions/noises before submitting!
                  </span>
                ) : orderViolations.length > 0 ? (
                  <span className="text-[11px] font-bold text-rose-500 flex items-center gap-1.5 animate-pulse">
                    <AlertCircle className="w-3.5 h-3.5" /> Order incorrect! Rearrange timeline cards logically left to right.
                  </span>
                ) : (
                  <span className="text-[11px] font-extrabold text-emerald-600 flex items-center gap-1.5 font-sans uppercase tracking-wide">
                    <CheckCircle className="w-4 h-4" /> Ready to finalize alignment report!
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Overlap Annotation section */}
          {hasPlacedOverlap && (
            <div className="xl:col-span-4 w-full animate-in fade-in slide-in-from-right duration-300">
              <OverlapAnnotations segments={segments} />
            </div>
          )}
        </div>

        {/* 6. SPEAKER ACCENT IDENTIFICATION SECTION */}
        <SpeakerAccentIdentification 
          speakers={activeSpeakers}
          onTriggerSubmit={handleAccentFormSubmit}
          isMainSubmitted={isSubmitted}
          onToast={triggerToast}
        />

        {/* 7. COMPOSER COMPLETED SUBMIT ACTIONS BAR */}
        <div className="flex items-center justify-center pb-12 shrink-0 select-none">
          <button
            onClick={handleVerifyAndSubmit}
            disabled={isSubmitted}
            className={`cursor-pointer group flex items-center gap-2.5 px-9 py-4 text-sm font-extrabold rounded-2xl border transition shadow-sm font-sans ${
              isSubmitted
                ? "bg-emerald-50 border-emerald-300 text-emerald-700 select-none cursor-default"
                : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 shadow-md transform hover:-translate-y-0.5"
            }`}
          >
            {isSubmitted ? (
              <>
                <CheckCircle className="w-5 h-5" />
                <span>EXERCISE SUBMITTED SUCCESSFULLY!</span>
              </>
            ) : (
              <>
                <span>VERIFY &amp; SUBMIT CHRONOLOGY REPORT</span>
                <svg className="w-4 h-4 transform group-hover:translate-x-1.5 transition-transform" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </>
            )}
          </button>
        </div>

      </main>

      {/* 7. CONTEXT SELECTORS HOOK */}
      {emotionPopoverState && (
        (() => {
          const matchedSeg = segments.find((s) => s.id === emotionPopoverState.segmentId);
          if (!matchedSeg) return null;
          return (
            <EmotionPopover
              x={emotionPopoverState.x}
              y={emotionPopoverState.y}
              segmentId={emotionPopoverState.segmentId}
              segmentText={matchedSeg.text}
              currentEmotion={matchedSeg.emotion}
              onSelect={handleAssignEmotion}
              onClose={() => setEmotionPopoverState(null)}
              isNoiseChip={matchedSeg.speakerId === "noise"}
            />
          );
        })()
      )}

      {/* 8. TOAST NOTIFICATION STYLING */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 35, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className={`fixed bottom-6 right-6 z-50 px-5 py-3 rounded-2xl flex items-center gap-3 border shadow-xl max-w-sm text-left font-sans ${
              toastMessage.type === "warn"
                ? "bg-red-50 border-red-300 text-red-900"
                : "bg-slate-900 border-slate-800 text-white"
            }`}
          >
            <div className="shrink-0">
              {toastMessage.type === "warn" ? (
                <AlertCircle className="w-4 h-4 text-red-650" />
              ) : (
                <CheckCircle className="w-4 h-4 text-blue-500" />
              )}
            </div>
            <p className="text-[11px] font-bold leading-relaxed">{toastMessage.text}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 9. SUBMISSION SUCCESS CELEBRATION CARDS CONTAINER SCREEN OVERLAY */}
      <AnimatePresence>
        {isSubmitted && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-6 font-sans">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl border border-slate-200 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-8 shadow-2xl flex flex-col text-left gap-6 relative"
            >
              <button 
                onClick={() => setIsSubmitted(false)}
                className="absolute top-5 right-5 p-2 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition"
                title="Close Report window"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-3 border-b border-slate-150 pb-4">
                <div className="p-2.5 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                  <CheckCircle className="w-6 h-6 fill-emerald-50" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-800 text-lg tracking-tight">
                    Segmentation Assignment Certified!
                  </h3>
                  <p className="text-xs text-slate-505 font-medium mt-0.5">
                    Chronology checks completed. Outputs are ready for dataset integration.
                  </p>
                </div>
              </div>

              {/* Verified metadata log */}
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-slate-50 border border-slate-150 rounded-2xl text-left">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-widest leading-none">Task Performance</span>
                  <span className="text-lg font-black text-slate-800 font-mono inline-block mt-2">100% Correct</span>
                </div>
                <div className="p-4 bg-slate-50 border border-slate-150 rounded-2xl text-left">
                  <span className="text-[9px] uppercase font-bold text-slate-400 block tracking-widest leading-none">Total Alignment Tokens</span>
                  <span className="text-lg font-black text-slate-800 font-mono inline-block mt-2">{segments.length} / {segments.length} placed</span>
                </div>
              </div>

              {/* Google Drive Sync Status Panel */}
              <div className="p-5 rounded-2xl border bg-slate-50 border-slate-150 flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Cloud className="w-5 h-5 text-blue-600 shrink-0" />
                    <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider font-sans">
                      Google Drive Cloud Integration
                    </span>
                  </div>
                  {googleUser && (
                    <span className="text-[10px] font-mono font-bold bg-[#f0f9ff] text-sky-700 px-2.5 py-0.5 rounded-lg border border-sky-100">
                      Connected
                    </span>
                  )}
                </div>

                {!googleUser ? (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
                    <p className="text-[11px] text-slate-500 font-medium leading-relaxed max-w-[420px]">
                      Your submitted task details (Whisper payload, Hugging Face metadata, RTTM diarization) and its <strong>acoustic media file</strong> can be safely archived in a dedicated folder in your Google Drive.
                    </p>
                    <button
                      onClick={async () => {
                        await handleDriveLogin();
                      }}
                      className="cursor-pointer shrink-0 flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-xs transition border border-slate-900 shadow-2xs hover:shadow-sm"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 48 48">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                        <path fill="none" d="M0 0h48v48H0z"></path>
                      </svg>
                      <span>Connect Profile</span>
                    </button>
                  </div>
                ) : (
                  <div className="text-left py-1 text-xs font-semibold">
                    {driveUploadState === "idle" && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-slate-500">
                          Drive connected as <strong className="text-slate-700">{googleUser.email}</strong>. Ready to archive submission files.
                        </span>
                        <button
                          onClick={() => handleUploadTaskToDrive(activeTaskId)}
                          className="cursor-pointer shrink-0 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-xl border border-blue-700 font-extrabold shadow-sm text-xs transition"
                        >
                          Sync Submission Now
                        </button>
                      </div>
                    )}

                    {driveUploadState === "uploading" && (
                      <div className="flex items-center gap-3 bg-blue-50/50 border border-blue-100 p-3.5 rounded-xl">
                        <Loader2 className="w-5 h-5 text-blue-600 animate-spin shrink-0" />
                        <div className="flex flex-col">
                          <span className="text-blue-800 font-extrabold">Archiving to Google Drive...</span>
                          <p className="text-[10px] text-blue-650 mt-0.5 font-medium leading-tight">
                            Uploading transcripts, Whisper JSON, Hugging Face metadata, and the acoustic media file binary.
                          </p>
                        </div>
                      </div>
                    )}

                    {driveUploadState === "success" && (
                      <div className="flex items-start gap-3 bg-emerald-50/80 border border-emerald-200 p-3.5 rounded-xl">
                        <CheckCircle className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                        <div className="flex flex-col text-left">
                          <span className="text-emerald-800 font-black">Archive Complete &amp; Media Included!</span>
                          <p className="text-[11px] text-emerald-750 mt-1 font-medium leading-relaxed">
                            All transcription layouts, metadata, and the acoustic audio file are fully saved in Google Drive:
                          </p>
                          <code className="text-[10px] font-mono font-bold bg-white text-emerald-900 border border-emerald-250 px-2.5 py-1.5 rounded-lg mt-1.5 block select-all break-all leading-tight">
                            Audio Annotation Submitted Tasks / {driveFolderName}
                          </code>
                        </div>
                      </div>
                    )}

                    {driveUploadState === "error" && (
                      <div className="flex items-start gap-3 bg-red-50 border border-red-200 p-3.5 rounded-xl">
                        <CloudLightning className="w-5 h-5 text-red-600 mt-0.5 shrink-0 animate-pulse" />
                        <div className="flex flex-col flex-grow text-left">
                          <span className="text-red-900 font-extrabold">Sync Failed</span>
                          <span className="text-[10px] text-red-750 font-medium leading-relaxed mt-0.5">
                            {driveUploadError}
                          </span>
                        </div>
                        <button
                          onClick={() => handleUploadTaskToDrive(activeTaskId)}
                          className="cursor-pointer shrink-0 bg-red-600 hover:bg-red-705 text-white font-extrabold text-[10px] px-3 py-1.5 rounded-lg transition"
                        >
                          Retry Sync
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Raw JSON alignment report output container */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider flex items-center gap-1.5 font-mono">
                    <FileJson className="w-4 h-4 text-blue-500" /> Export JSON payload
                  </span>
                  
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(segments, null, 2));
                      triggerToast("Copied JSON payload safely to clipboard!", "success");
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer hover:shadow-2xs border border-slate-250 cursor-grab"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy JSON</span>
                  </button>
                </div>

                <pre className="p-4 bg-slate-900 border border-slate-800 text-emerald-400 rounded-2xl font-mono text-[11px] overflow-auto max-h-[260px] text-left leading-relaxed">
                  {JSON.stringify(
                    segments.map(s => ({
                      track_index: s.index,
                      vocal_text: s.text,
                      classified_speaker: s.speakerId,
                      timestamp_range: `${s.startTime.toFixed(2)}s - ${s.endTime.toFixed(2)}s`,
                      vocal_annotation_emotion: s.emotion
                    })), 
                    null, 
                    2
                  )}
                </pre>
              </div>

              <div className="pt-2 border-t border-slate-150 flex justify-end gap-2 shrink-0">
                <button
                  onClick={() => setIsSubmitted(false)}
                  className="cursor-pointer px-4 py-2 bg-slate-100 hover:bg-slate-250 font-bold text-slate-700 rounded-xl text-xs transition"
                >
                  Edit Timeline
                </button>
                <button
                  onClick={() => {
                    setIsSubmitted(false);
                    handleStartOver();
                  }}
                  className="cursor-pointer px-5 py-2 bg-blue-600 hover:bg-blue-700 font-bold text-white rounded-xl text-xs transition shadow-md shadow-blue-500/10 border border-blue-700"
                >
                  Restart Exercise
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* AI TRAINING FORMATS & EXPORTS HUB */}
      <AnimatePresence>
        {showDatasetHub && (
          <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 font-sans">
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              className="bg-slate-900 border border-slate-800 rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto p-6 md:p-8 shadow-2xl flex flex-col text-left gap-5 relative text-slate-100 animate-none"
            >
              <button 
                onClick={() => setShowDatasetHub(false)}
                className="absolute top-5 right-5 p-2 rounded-xl bg-slate-800 hover:bg-slate-755 text-slate-400 hover:text-slate-200 transition cursor-pointer"
                title="Close AI Dataset Hub"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="flex items-start gap-3.5 border-b border-slate-800 pb-4">
                <div className="p-3 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-2xl">
                  <Database className="w-6 h-6 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-extrabold text-white text-lg tracking-tight">
                      AI Speech Dataset Formats Hub
                    </h3>
                    <span className="bg-indigo-500/25 text-indigo-300 text-[9px] font-black tracking-widest px-2.5 py-0.5 rounded-full uppercase">
                      ML Ready
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 font-medium mt-1">
                    Analyze, preview, and download your customized audio task annotations into standardized file formats suitable for AI training and fine-tuning pipelines.
                  </p>
                </div>
              </div>

              {/* Task identifier context summary state */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-950 p-4 rounded-2xl border border-slate-800/65">
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-500 block tracking-widest font-mono">Dataset Task ID</span>
                  <span className="text-sm font-extrabold text-blue-400 font-mono inline-block mt-1">{currentTask.id}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-500 block tracking-widest font-mono">Target Audio File</span>
                  <span className="text-xs font-bold text-slate-300 truncate block mt-1" title={currentTask.fileName}>{currentTask.fileName}</span>
                </div>
                <div>
                  <span className="text-[9px] uppercase font-bold text-slate-500 block tracking-widest font-mono">Task Status</span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-400 mt-1">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>{segments.filter(s => s.placed).length} / {segments.length} segments aligned</span>
                  </span>
                </div>
              </div>

              {/* Interactive formatting Tabs switcher */}
              <div className="flex border-b border-slate-800 p-0.5 bg-slate-950 rounded-xl">
                <button
                  onClick={() => setDatasetHubTab("whisper")}
                  className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    datasetHubTab === "whisper"
                      ? "bg-blue-600 text-white font-extrabold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                  }`}
                >
                  Whisper JSON
                </button>
                <button
                  onClick={() => setDatasetHubTab("huggingface")}
                  className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    datasetHubTab === "huggingface"
                      ? "bg-blue-600 text-white font-extrabold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                  }`}
                >
                  Hugging Face JSON
                </button>
                <button
                  onClick={() => setDatasetHubTab("rttm")}
                  className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    datasetHubTab === "rttm"
                      ? "bg-blue-600 text-white font-extrabold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                  }`}
                >
                  PyAnnote RTTM
                </button>
                <button
                  onClick={() => setDatasetHubTab("instructions")}
                  className={`flex-1 py-2 text-center text-xs font-bold rounded-lg transition-colors cursor-pointer ${
                    datasetHubTab === "instructions"
                      ? "bg-blue-600 text-white font-extrabold"
                      : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/40"
                  }`}
                >
                  Python Import Instructions
                </button>
              </div>

              {/* Viewport for payload previews */}
              <div className="flex-1 flex flex-col gap-3.5 min-h-[300px]">
                {datasetHubTab === "whisper" && (
                  <div className="flex flex-col gap-3 flex-1">
                    <div className="flex justify-between items-center text-xs text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Info className="w-4 h-4 text-slate-400 shrink-0" />
                        Ideal format for fine-tuning OpenAI Whisper speech-to-text models & timestamps.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const payload = {
                              task_id: currentTask.id,
                              audio_filename: currentTask.fileName,
                              duration_seconds: parseFloat(currentTask.audioDuration.toFixed(2)),
                              text: segments.filter(s => s.placed).map(s => s.text).join(" "),
                              language: "en",
                              segments: segments.filter(s => s.placed).map((s, i) => ({
                                id: i,
                                start: parseFloat(s.startTime.toFixed(2)),
                                end: parseFloat(s.endTime.toFixed(2)),
                                text: s.text,
                                speaker_id: s.speakerId,
                                speaker_name: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
                                emotion: s.emotion || "neutral"
                              }))
                            };
                            navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
                            triggerToast("Whisper payload copied!", "success");
                          }}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-755 text-slate-200 font-bold rounded-lg text-[11px] border border-slate-700 transition cursor-pointer"
                        >
                          Copy Output
                        </button>
                        <button
                          onClick={() => handleDownloadDataset("whisper")}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] transition cursor-pointer"
                        >
                          Download JSON
                        </button>
                      </div>
                    </div>

                    <pre className="p-4 bg-slate-950 border border-slate-850 text-sky-400 font-mono text-[11.5px] rounded-2xl overflow-auto h-[260px] leading-relaxed text-left">
                      {JSON.stringify({
                        task_id: currentTask.id,
                        audio_filename: currentTask.fileName,
                        duration_seconds: parseFloat(currentTask.audioDuration.toFixed(2)),
                        text: segments.filter(s => s.placed).map(s => s.text).join(" "),
                        language: "en",
                        segments: segments.filter(s => s.placed).map((s, i) => ({
                          id: i,
                          start: parseFloat(s.startTime.toFixed(2)),
                          end: parseFloat(s.endTime.toFixed(2)),
                          text: s.text,
                          speaker_id: s.speakerId,
                          speaker_name: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
                          emotion: s.emotion || "neutral"
                        }))
                      }, null, 2)}
                    </pre>
                  </div>
                )}

                {datasetHubTab === "huggingface" && (
                  <div className="flex flex-col gap-3 flex-1">
                    <div className="flex justify-between items-center text-xs text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Info className="w-4 h-4 text-slate-400 shrink-0" />
                        Tabular list format suitable for Hugging Face Audio datasets (diarization metadata).
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const payload = segments.filter(s => s.placed).map((s) => ({
                              dataset_item_id: `${currentTask.id}_seg_${s.index}`,
                              audio_id: currentTask.id,
                              audio_source: currentTask.fileName,
                              segment_index: s.index,
                              timespan: {
                                start_sec: parseFloat(s.startTime.toFixed(3)),
                                end_sec: parseFloat(s.endTime.toFixed(3)),
                                duration: parseFloat((s.endTime - s.startTime).toFixed(3))
                              },
                              transcription: s.text,
                              speaker_metadata: {
                                speaker_id: s.speakerId,
                                label: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
                                role: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.role || "unknown"
                              },
                              vocal_features: {
                                emotion_attribute: s.emotion || "neutral",
                                dialect_context: "Harlan County Appalaches"
                              }
                            }));
                            navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
                            triggerToast("Hugging Face payload copied!", "success");
                          }}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-755 text-slate-200 font-bold rounded-lg text-[11px] border border-slate-700 transition cursor-pointer"
                        >
                          Copy Output
                        </button>
                        <button
                          onClick={() => handleDownloadDataset("huggingface")}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] transition cursor-pointer"
                        >
                          Download JSON
                        </button>
                      </div>
                    </div>

                    <pre className="p-4 bg-slate-950 border border-slate-850 text-sky-450 font-mono text-[11.5px] rounded-2xl overflow-auto h-[260px] leading-relaxed text-left">
                      {JSON.stringify(segments.filter(s => s.placed).map((s) => ({
                        dataset_item_id: `${currentTask.id}_seg_${s.index}`,
                        audio_id: currentTask.id,
                        audio_source: currentTask.fileName,
                        segment_index: s.index,
                        timespan: {
                          start_sec: parseFloat(s.startTime.toFixed(3)),
                          end_sec: parseFloat(s.endTime.toFixed(3)),
                          duration: parseFloat((s.endTime - s.startTime).toFixed(3))
                        },
                        transcription: s.text,
                        speaker_metadata: {
                          speaker_id: s.speakerId,
                          label: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name || s.speakerId,
                          role: SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.role || "unknown"
                        },
                        vocal_features: {
                          emotion_attribute: s.emotion || "neutral",
                          dialect_context: "Harlan County Appalaches"
                        }
                      })), null, 2)}
                    </pre>
                  </div>
                )}

                {datasetHubTab === "rttm" && (
                  <div className="flex flex-col gap-3 flex-1">
                    <div className="flex justify-between items-center text-xs text-slate-400">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Info className="w-4 h-4 text-slate-400 shrink-0" />
                        Rich Transcription Time Marked (RTTM) standard for validating Speaker Diarization performance.
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const rttm = segments.filter(s => s.placed).map(s => {
                              const duration = s.endTime - s.startTime;
                              const spkLabel = SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name.replace(/\s+/g, "_") || s.speakerId;
                              return `SPEAKER\t${currentTask.id}\t1\t${s.startTime.toFixed(3)}\t${duration.toFixed(3)}\t<NA>\t<NA>\t${spkLabel}\t<NA>\t<NA>`;
                            }).join("\n");
                            navigator.clipboard.writeText(rttm);
                            triggerToast("RTTM file contents copied!", "success");
                          }}
                          className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-755 text-slate-200 font-bold rounded-lg text-[11px] border border-slate-700 transition cursor-pointer"
                        >
                          Copy Output
                        </button>
                        <button
                          onClick={() => handleDownloadDataset("rttm")}
                          className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-[11px] transition cursor-pointer"
                        >
                          Download RTTM
                        </button>
                      </div>
                    </div>

                    <pre className="p-4 bg-slate-950 border border-slate-850 text-rose-350 font-mono text-[12px] rounded-2xl overflow-auto h-[260px] leading-relaxed text-left">
                      {segments.filter(s => s.placed).map(s => {
                        const duration = s.endTime - s.startTime;
                        const spkLabel = SEGMENT_SPEAKERS.find(sp => sp.id === s.speakerId)?.name.replace(/\s+/g, "_") || s.speakerId;
                        return `SPEAKER\t${currentTask.id}\t1\t${s.startTime.toFixed(3)}\t${duration.toFixed(3)}\t<NA>\t<NA>\t${spkLabel}\t<NA>\t<NA>`;
                      }).join("\n") || "# Place segments on the timeline first to preview RTTM diarization records."}
                    </pre>
                  </div>
                )}

                {datasetHubTab === "instructions" && (
                  <div className="flex flex-col gap-4 flex-1 text-xs text-slate-350 overflow-y-auto max-h-[300px] bg-slate-950 p-5 rounded-2xl border border-slate-850 text-left leading-relaxed">
                    <div className="flex items-start gap-2">
                      <Terminal className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="font-bold text-white mb-1 uppercase tracking-wider text-[11px] font-mono">Dataset Schema Integration</h4>
                        <p className="text-slate-400">For AI speech models, each audio file is processed as a standalone <strong>Task</strong> with a unique ID (e.g. <code>{currentTask.id}</code>). Each segment is aligned down to precise millisecond intervals.</p>
                      </div>
                    </div>

                    <div className="h-[1px] bg-slate-800 my-1"></div>

                    <h5 className="font-extrabold text-indigo-300 uppercase tracking-widest text-[10px]">Loading in Python:</h5>
                    <pre className="p-3.5 bg-slate-900 border border-slate-800 rounded-xl text-[11px] font-mono text-emerald-400 overflow-x-auto leading-relaxed">
{`# 1. Read task segments
import json
with open("${currentTask.id}_huggingface_training.json", "r") as f:
    schema = json.load(f)

# 2. Iterate segments for Whisper fine-tuning / Diarization
for segment in schema:
    print(f"[{segment['timespan']['start_sec']}s -> {segment['timespan']['end_sec']}s]: {segment['transcription']}")
    print(f"Speaker Tag: {segment['speaker_metadata']['label']} (Emotion: {segment['vocal_features']['emotion_attribute']})")
`}
                    </pre>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-800 flex justify-end shrink-0">
                <button
                  onClick={() => setShowDatasetHub(false)}
                  className="cursor-pointer px-5 py-2.5 bg-slate-800 hover:bg-slate-750 font-bold text-slate-300 rounded-xl text-xs transition border border-slate-700"
                >
                  Back to Workspace
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>
      
      {/* Hidden HTML5 Audio Player for high-fidelity sync */}
      {currentTask.audioUrl && (
        <audio
          ref={audioElRef}
          src={currentTask.audioUrl}
          className="hidden"
          onEnded={() => {
            if (isLoopEnabled) {
              if (audioElRef.current) {
                audioElRef.current.currentTime = 0;
                audioElRef.current.play().catch(() => {});
              }
              setCurrentTime(0);
            } else {
              setIsPlaying(false);
              setCurrentTime(AUDIO_DURATION_SEC);
            }
          }}
        />
      )}

    </div>
  );
}
