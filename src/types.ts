/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Speaker {
  id: string;
  name: string;
  color: string;
  role: string;
  dialectNotes?: string;
}

export interface WordChip {
  id: string;
  text: string;
  startTime: number; // in seconds
  endTime: number; // in seconds
  speakerId: string | null; // null if unassigned
  notes?: string;
}

export interface OverlapAnnotation {
  id: string;
  label: string;
  startTime: number;
  endTime: number;
  severity: "low" | "medium" | "high";
  speakersInvolved: string[]; // Speaker IDs
  notes?: string;
}

export interface NoiseAnnotation {
  id: string;
  type: "cough" | "laughter" | "snort" | "background-hum" | "clicking" | "crosstalk" | "other";
  startTime: number;
  endTime: number;
  intensity: "soft" | "normal" | "loud";
  notes?: string;
}

export interface ExportHistoryEntry {
  timestamp: string;
  format: "JSON" | "CSV" | "XML";
  filename: string;
  recordCount: number;
}

export interface Segment {
  id: string;
  index: number; // 1-based order in original transcript
  text: string;
  speakerId: string; // target speaker lane id
  placed: boolean;
  startTime: number; // in seconds on timeline
  endTime: number; // in seconds on timeline
  emotion: string | null;
}

export interface AudioTask {
  id: string;
  fileName: string;
  audioDuration: number;
  audioUrl?: string;
  transcriptText: string;
  segments: Segment[];
  uploadedAt: string;
  lastModified?: string;
}

export interface AnnotationProject {
  id: string;
  name: string;
  audioName: string;
  audioDuration: number; // in seconds
  audioUrl?: string; // local or demo source
  language: string; // Predefined or custom
  dialect: string; // Free-form text
  speakers: Speaker[];
  words: WordChip[];
  overlaps: OverlapAnnotation[];
  noises: NoiseAnnotation[];
  reviewerNotes: string;
  exportHistory: ExportHistoryEntry[];
  lastModified: string;
}
