/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AnnotationProject } from "./types";

export const PRESET_LANGUAGES = [
  "Auto detect",
  "English (US)",
  "English (UK)",
  "French (Creole)",
  "Spanish (Latin American)",
  "Spanish (Peninsular)",
  "German (Standard)",
  "Arabic (Levantine)",
  "Arabic (Gulf)",
  "Portuguese (Brazilian)",
  "Chinese (Mandarin)",
  "Vietnamese",
];

export const INITIAL_PROJECTS: AnnotationProject[] = [
  {
    id: "appalachian-dialect-study",
    name: "Harlan County Dialect Study (Interviewer B)",
    audioName: "harlan_county_interview_042.wav",
    audioDuration: 30, // 30 seconds
    language: "English (US)",
    dialect: "Southern Appalachian (Harlan County, KY)",
    speakers: [
      { id: "spk-1", name: "Speaker 1 (Interviewer)", color: "#3B82F6", role: "Interviewer", dialectNotes: "Standard American English with mild southern run" },
      { id: "spk-2", name: "Speaker 2 (Informant)", color: "#F59E0B", role: "Informant", dialectNotes: "Harlan County local, notable cot-caught merger, intrusive r" },
      { id: "spk-3", name: "Speaker 3 (Narrator)", color: "#10B981", role: "Narrator", dialectNotes: "Code switcher, standard register" }
    ],
    words: [
      // Speaker 1 (Interviewer): 0.5s - 4.5s
      { id: "w-1", text: "Can", startTime: 0.5, endTime: 0.8, speakerId: "spk-1", notes: "Clear pronunciation" },
      { id: "w-2", text: "you", startTime: 0.82, endTime: 1.1, speakerId: "spk-1" },
      { id: "w-3", text: "tell", startTime: 1.15, endTime: 1.5, speakerId: "spk-1" },
      { id: "w-4", text: "me", startTime: 1.52, endTime: 1.7, speakerId: "spk-1" },
      { id: "w-5", text: "about", startTime: 1.75, endTime: 2.1, speakerId: "spk-1" },
      { id: "w-6", text: "growing", startTime: 2.15, endTime: 2.6, speakerId: "spk-1" },
      { id: "w-7", text: "up", startTime: 2.62, endTime: 2.9, speakerId: "spk-1" },
      { id: "w-8", text: "near", startTime: 2.95, endTime: 3.3, speakerId: "spk-1" },
      { id: "w-9", text: "the", startTime: 3.32, endTime: 3.5, speakerId: "spk-1" },
      { id: "w-10", text: "creek?", startTime: 3.55, endTime: 4.2, speakerId: "spk-1", notes: "Slight laughter at end" },

      // Speaker 2 (Informant): 4.8s - 13.5s
      { id: "w-11", text: "Well,", startTime: 4.8, endTime: 5.3, speakerId: "spk-2", notes: "Drawn out 'We-ll'" },
      { id: "w-12", text: "we", startTime: 5.35, endTime: 5.6, speakerId: "spk-2" },
      { id: "w-13", text: "used", startTime: 5.65, endTime: 6.0, speakerId: "spk-2", notes: "Pronounced as 'yust'" },
      { id: "w-14", text: "to", startTime: 6.02, endTime: 6.2, speakerId: "spk-2" },
      { id: "w-15", text: "gather", startTime: 6.25, endTime: 6.7, speakerId: "spk-2", notes: "Intrusive d-sound: 'gader'" },
      { id: "w-16", text: "them", startTime: 6.72, endTime: 6.9, speakerId: "spk-2" },
      { id: "w-17", text: "wild", startTime: 6.95, endTime: 7.4, speakerId: "spk-2", notes: "Monophthongized 'wahld'" },
      { id: "w-18", text: "berries", startTime: 7.45, endTime: 7.9, speakerId: "spk-2" },
      { id: "w-19", text: "down", startTime: 7.95, endTime: 8.3, speakerId: "spk-2", notes: "Nasalized vowel" },
      { id: "w-20", text: "yonder", startTime: 8.35, endTime: 8.9, speakerId: "spk-2", notes: "Lexical choice: southern spatial marker" },
      { id: "w-21", text: "by", startTime: 9.0, endTime: 9.2, speakerId: "spk-2" },
      { id: "w-22", text: "the", startTime: 9.22, endTime: 9.4, speakerId: "spk-2" },
      { id: "w-23", text: "holler.", startTime: 9.45, endTime: 10.1, speakerId: "spk-2", notes: "Dialect variant of 'hollow'" },

      // Speaker 2 continues after brief pause
      { id: "w-24", text: "It", startTime: 10.8, endTime: 11.0, speakerId: "spk-2" },
      { id: "w-25", text: "was", startTime: 11.05, endTime: 11.3, speakerId: "spk-2" },
      { id: "w-26", text: "mighty", startTime: 11.35, endTime: 11.8, speakerId: "spk-2", notes: "Aesthetic amplifier 'mahty'" },
      { id: "w-27", text: "cold", startTime: 11.85, endTime: 12.3, speakerId: "spk-2" },
      { id: "w-28", text: "in", startTime: 12.32, endTime: 12.5, speakerId: "spk-2" },
      { id: "w-29", text: "winter.", startTime: 12.55, endTime: 13.2, speakerId: "spk-2" },

      // Speaker 1 & Speaker 2 Overlap: 13.5s - 16.5s
      { id: "w-30", text: "Yeah,", startTime: 13.5, endTime: 14.1, speakerId: "spk-1", notes: "Affirmation overlay" },
      { id: "w-31", text: "really", startTime: 14.15, endTime: 14.6, speakerId: "spk-1" },
      { id: "w-32", text: "cold?", startTime: 14.65, endTime: 15.2, speakerId: "spk-1" },

      { id: "w-33", text: "Oh,", startTime: 13.8, endTime: 14.2, speakerId: "spk-2", notes: "Interrupting" },
      { id: "w-34", text: "freeze", startTime: 14.25, endTime: 14.8, speakerId: "spk-2" },
      { id: "w-35", text: "the", startTime: 14.82, endTime: 15.1, speakerId: "spk-2" },
      { id: "w-36", text: "pipes", startTime: 15.15, endTime: 15.8, speakerId: "spk-2" },
      { id: "w-37", text: "solid!", startTime: 15.85, endTime: 16.5, speakerId: "spk-2" },

      // Speaker 3 (Narrator): 18.0s - 24.0s
      { id: "w-38", text: "This", startTime: 18.0, endTime: 18.4, speakerId: "spk-3" },
      { id: "w-39", text: "concludes", startTime: 18.45, endTime: 19.1, speakerId: "spk-3" },
      { id: "w-40", text: "segment", startTime: 19.15, endTime: 19.6, speakerId: "spk-3" },
      { id: "w-41", text: "number", startTime: 19.65, endTime: 20.1, speakerId: "spk-3" },
      { id: "w-42", text: "fourteen", startTime: 20.15, endTime: 20.8, speakerId: "spk-3" },
      { id: "w-43", text: "recorded", startTime: 21.0, endTime: 21.6, speakerId: "spk-3" },
      { id: "w-44", text: "for", startTime: 21.65, endTime: 21.9, speakerId: "spk-3" },
      { id: "w-45", text: "the", startTime: 21.92, endTime: 22.1, speakerId: "spk-3" },
      { id: "w-46", text: "linguistics", startTime: 22.15, endTime: 22.9, speakerId: "spk-3" },
      { id: "w-47", text: "archive.", startTime: 22.95, endTime: 24.0, speakerId: "spk-3" }
    ],
    overlaps: [
      {
        id: "ov-1",
        label: "Spk-1 and Spk-2 crosstalk",
        startTime: 13.6,
        endTime: 15.4,
        severity: "medium",
        speakersInvolved: ["spk-1", "spk-2"],
        notes: "Laughter overlaying agreement during narrative shift."
      }
    ],
    noises: [
      {
        id: "ns-1",
        type: "cough",
        startTime: 4.3,
        endTime: 4.7,
        intensity: "normal",
        notes: "Cleared throat before speaking"
      },
      {
        id: "ns-2",
        type: "background-hum",
        startTime: 0.0,
        endTime: 30.0,
        intensity: "soft",
        notes: "Constant tape register motor hiss"
      },
      {
        id: "ns-3",
        type: "laughter",
        startTime: 13.9,
        endTime: 14.5,
        intensity: "normal",
        notes: "Light chuckles during agreement"
      }
    ],
    reviewerNotes: "Primary acoustics are good. Accent registers highly clear rural Appalachian. Speaker 2 dialect notes have been cross-checked with county mapping indexes.",
    exportHistory: [
      { timestamp: "2026-05-28 14:30:22", format: "JSON", filename: "harlan_county_interview_042_final.json", recordCount: 47 }
    ],
    lastModified: "2026-05-29T08:00:00Z"
  },
  {
    id: "louisiana-creole-study",
    name: "St. Martin Parish Creole Narrative",
    audioName: "creole_st_martin_009.mp3",
    audioDuration: 20,
    language: "French (Creole)",
    dialect: "Basilectal Louisiana Creole (Prairie Region)",
    speakers: [
      { id: "spk-1", name: "Speaker 1 (Elder)", color: "#EC4899", role: "Narrator", dialectNotes: "Prairie Creole basilect speaker, highly conserving" },
      { id: "spk-2", name: "Speaker 2 (Student)", color: "#14B8A6", role: "Interviewer", dialectNotes: "Modern acrolect switcher learning regional vernacular" }
    ],
    words: [
      { id: "lc-1", text: "Mo", startTime: 1.0, endTime: 1.3, speakerId: "spk-1", notes: "Creole 1st person pronoun" },
      { id: "lc-2", text: "te", startTime: 1.35, endTime: 1.6, speakerId: "spk-1", notes: "Past tense marker" },
      { id: "lc-3", text: "courri", startTime: 1.65, endTime: 2.1, speakerId: "spk-1", notes: "Linguistic shift from french 'aller'" },
      { id: "lc-4", text: "la", startTime: 2.15, endTime: 2.4, speakerId: "spk-1" },
      { id: "lc-5", text: "maison.", startTime: 2.45, endTime: 3.1, speakerId: "spk-1" },

      { id: "lc-6", text: "Li", startTime: 3.6, endTime: 3.9, speakerId: "spk-1", notes: "3rd person marker" },
      { id: "lc-7", text: "di", startTime: 3.95, endTime: 4.2, speakerId: "spk-1" },
      { id: "lc-8", text: "mo", startTime: 4.25, endTime: 4.5, speakerId: "spk-1" },
      { id: "lc-9", text: "vien", startTime: 4.55, endTime: 4.9, speakerId: "spk-1" },
      { id: "lc-10", text: "drét", startTime: 4.95, endTime: 5.4, speakerId: "spk-1", notes: "'Drét' dialect variant of 'tout de suite'" },

      { id: "lc-11", text: "Pardon?", startTime: 5.8, endTime: 6.4, speakerId: "spk-2", notes: "Student seeks clarification" },
      { id: "lc-12", text: "Vous", startTime: 6.45, endTime: 6.7, speakerId: "spk-2" },
      { id: "lc-13", text: "di", startTime: 6.75, endTime: 6.9, speakerId: "spk-2" },
      { id: "lc-14", text: "quoi?", startTime: 6.95, endTime: 7.5, speakerId: "spk-2" }
    ],
    overlaps: [],
    noises: [
      { id: "ns-lc1", type: "clicking", startTime: 2.1, endTime: 2.5, intensity: "soft", notes: "Analog cassette toggle click" }
    ],
    reviewerNotes: "Basilectal features are fully verified. Conserves grammatical aspects singular to Creole development separate from standard French.",
    exportHistory: [],
    lastModified: "2026-05-29T08:12:00Z"
  }
];
