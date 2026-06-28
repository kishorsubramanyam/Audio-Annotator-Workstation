/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Speaker, Segment } from "./types";

export const SEGMENT_SPEAKERS: Speaker[] = [
  {
    id: "spk-1",
    name: "Speaker 1",
    color: "#3B82F6", // Blue
    role: "Speaker 1 Lane"
  },
  {
    id: "spk-2",
    name: "Speaker 2",
    color: "#10B981", // Green
    role: "Speaker 2 Lane"
  },
  {
    id: "spk-3",
    name: "Speaker 3",
    color: "#F59E0B", // Orange/Yellow
    role: "Speaker 3 Lane"
  },
  {
    id: "spk-4",
    name: "Speaker 4",
    color: "#EF4444", // Pink/Red
    role: "Speaker 4 Lane"
  },
  {
    id: "spk-5",
    name: "Speaker 5",
    color: "#8B5CF6", // Purple
    role: "Speaker 5 Lane"
  },
  {
    id: "noise",
    name: "Noise",
    color: "#64748B", // Slate/Gray
    role: "Noise Lane"
  }
];

export const INITIAL_SEGMENTS: Segment[] = [
  {
    id: "seg-1",
    index: 1,
    text: "I feel great.",
    speakerId: "spk-1",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-2",
    index: 2,
    text: "See, there you go. No one's worried about Joe...",
    speakerId: "spk-2",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-3",
    index: 3,
    text: "You guys are all- But he's not showering.",
    speakerId: "spk-3",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-4",
    index: 4,
    text: "Like, I already swim in the lake...",
    speakerId: "spk-1",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-5",
    index: 5,
    text: "Okay. Natural water. Obviously it's not working...",
    speakerId: "spk-2",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-6",
    index: 6,
    text: "I mean- Oh.",
    speakerId: "spk-4",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-7",
    index: 7,
    text: "Joe.",
    speakerId: "spk-5",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-8",
    index: 8,
    text: "Sounds musty.",
    speakerId: "spk-2",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-9",
    index: 9,
    text: "It's just that the weather is warm.",
    speakerId: "spk-1",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-10",
    index: 10,
    text: "We should probably check the water level.",
    speakerId: "spk-3",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-11",
    index: 11,
    text: "Is there anyone else around?",
    speakerId: "spk-4",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-12",
    index: 12,
    text: "Not really, just us.",
    speakerId: "spk-5",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-13",
    index: 13,
    text: "Let's head back to the cabin.",
    speakerId: "spk-2",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  },
  {
    id: "seg-14",
    index: 14,
    text: "Alright, lead the way!",
    speakerId: "spk-1",
    placed: false,
    startTime: 0,
    endTime: 0,
    emotion: null
  }
];

export const EMOTIONS_CONFIG = [
  { id: "neutral", label: "Neutral", emoji: "😐", color: "bg-slate-100 border-slate-300 text-slate-800" },
  { id: "happy", label: "Happy", emoji: "😊", color: "bg-emerald-50 border-emerald-300 text-emerald-800" },
  { id: "sad", label: "Sad", emoji: "😢", color: "bg-blue-50 border-blue-300 text-blue-850" },
  { id: "angry", label: "Angry", emoji: "😠", color: "bg-red-50 border-red-350 text-red-800" },
  { id: "excited", label: "Excited", emoji: "🤩", color: "bg-amber-50 border-amber-300 text-amber-800" },
  { id: "surprised", label: "Surprised", emoji: "😮", color: "bg-cyan-50 border-cyan-300 text-cyan-800" },
  { id: "fearful", label: "Fearful", emoji: "😨", color: "bg-purple-50 border-purple-300 text-purple-800" }
];

export const NOISES_CONFIG = [
  { id: "notification", label: "Notification Tone", emoji: "🔔", color: "bg-cyan-50 border-cyan-300 text-cyan-850" },
  { id: "ringing", label: "Phone Ringing", emoji: "📞", color: "bg-blue-50 border-blue-300 text-blue-850" },
  { id: "applause", label: "Applause", emoji: "👏", color: "bg-amber-50 border-amber-300 text-amber-850" },
  { id: "knock", label: "Door Knock", emoji: "✊", color: "bg-orange-50 border-orange-300 text-orange-850" },
  { id: "horn", label: "Car Horn", emoji: "📯", color: "bg-rose-50 border-rose-300 text-rose-850" },
  { id: "cheering", label: "Cheering", emoji: "🎉", color: "bg-emerald-50 border-emerald-300 text-emerald-850" },
  { id: "laughter", label: "Laughter", emoji: "😆", color: "bg-yellow-50 border-yellow-300 text-yellow-850" },
  { id: "typing", label: "Keyboard Typing", emoji: "⌨️", color: "bg-slate-50 border-slate-300 text-slate-850" },
  { id: "barking", label: "Dog Barking", emoji: "🐕", color: "bg-orange-50 border-orange-250 text-orange-900" },
  { id: "chatter", label: "Background Chatter", emoji: "🗣️", color: "bg-violet-50 border-violet-250 text-violet-850" },
  { id: "cough", label: "Coughing", emoji: "😷", color: "bg-blue-50 border-blue-300 text-blue-850" },
  { id: "wind", label: "Wind Blowing", emoji: "💨", color: "bg-teal-50 border-teal-300 text-teal-850" },
  { id: "siren", label: "Siren", emoji: "🚨", color: "bg-red-50 border-red-350 text-red-800" },
  { id: "rain", label: "Rainfall", emoji: "🌧️", color: "bg-indigo-50 border-indigo-300 text-indigo-850" },
  { id: "music", label: "Background Music", emoji: "🎵", color: "bg-violet-50 border-violet-300 text-violet-850" },
  { id: "static", label: "Static / Hiss", emoji: "📻", color: "bg-slate-100 border-slate-400 text-slate-750" },
  { id: "footsteps", label: "Footsteps", emoji: "👣", color: "bg-stone-50 border-stone-300 text-stone-850" },
  { id: "traffic", label: "Street Traffic", emoji: "🚗", color: "bg-zinc-100 border-zinc-350 text-zinc-850" }
];
