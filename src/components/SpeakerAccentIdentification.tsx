/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import { AlertCircle, CheckCircle, Globe, HelpCircle, Check, ShieldAlert } from "lucide-react";
import { Speaker } from "../types";

interface SpeakerAccentData {
  speakerId: string;
  locale: string;
  accentDescription: string;
}

interface SpeakerAccentProps {
  speakers: Speaker[];
  onTriggerSubmit: (accentData: SpeakerAccentData[]) => void;
  isMainSubmitted: boolean;
  onToast: (msg: string, type: "success" | "warn") => void;
}

const LOCALES_BY_GROUP = [
  {
    group: "International Locales",
    options: [
      { value: "en-US", label: "English (United States)" },
      { value: "en-GB", label: "English (United Kingdom)" },
      { value: "en-AU", label: "English (Australia)" },
      { value: "en-CA", label: "English (Canada)" },
      { value: "es-US", label: "Spanish (United States)" },
      { value: "es-MX", label: "Spanish (Mexico)" },
      { value: "fr-FR", label: "French (France)" },
      { value: "de-DE", label: "German (Germany)" },
      { value: "it-IT", label: "Italian (Italy)" },
      { value: "ja-JP", label: "Japanese (Japan)" },
      { value: "zh-CN", label: "Chinese (Simplified)" },
    ],
  },
  {
    group: "Indian Languages & Locales",
    options: [
      { value: "en-IN", label: "English (India)" },
      { value: "hi-IN", label: "Hindi (India) / हिन्दी" },
      { value: "bn-IN", label: "Bengali (India) / বাংলা" },
      { value: "as-IN", label: "Assamese (India) / অসমীয়া" },
      { value: "brx-IN", label: "Bodo (India) / बड़ो" },
      { value: "doi-IN", label: "Dogri (India) / डोगरी" },
      { value: "gu-IN", label: "Gujarati (India) / ગુજરાતી" },
      { value: "kn-IN", label: "Kannada (India) / ಕನ್ನಡ" },
      { value: "ks-IN", label: "Kashmiri (India) / कश्मीरी" },
      { value: "kok-IN", label: "Konkani (India) / कोंकणी" },
      { value: "mai-IN", label: "Maithili (India) / मैथिली" },
      { value: "ml-IN", label: "Malayalam (India) / മലയാളം" },
      { value: "mni-IN", label: "Manipuri (India) / मणिपुरी" },
      { value: "mr-IN", label: "Marathi (India) / मराठी" },
      { value: "ne-IN", label: "Nepali (India) / नेपाली" },
      { value: "or-IN", label: "Odia (India) / ଓଡ଼ିଆ" },
      { value: "pa-IN", label: "Punjabi (India) / ਪੰਜਾਬੀ" },
      { value: "sa-IN", label: "Sanskrit (India) / संस्कृतम्" },
      { value: "sat-IN", label: "Santali (India) / संताली" },
      { value: "sd-IN", label: "Sindhi (India) / सिंधी" },
      { value: "ta-IN", label: "Tamil (India) / தமிழ்" },
      { value: "te-IN", label: "Telugu (India) / తెలుగు" },
      { value: "ur-IN", label: "Urdu (India) / اردو" },
    ],
  },
];

export const SpeakerAccentIdentification: React.FC<SpeakerAccentProps> = ({
  speakers,
  onTriggerSubmit,
  isMainSubmitted,
  onToast,
}) => {
  // Filter out the noise track from accent requirements
  const activeSpeakers = speakers.filter(s => s.id !== "noise");

  // Load from local storage for high-fidelity state recovery
  const [accentState, setAccentState] = useState<Record<string, { locale: string; accentDescription: string }>>(() => {
    const saved = localStorage.getItem("AUDIO_ANNOTATION_SPEAKER_ACCENTS_DATA");
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error("Failed to recover speaker accents storage", e);
      }
    }
    // Pre-fill defaults to some values, or keep clean
    return {};
  });

  const [hasReviewed, setHasReviewed] = useState<boolean>(() => {
    return localStorage.getItem("AUDIO_ANNOTATION_ACCENTS_REVIEWED") === "true";
  });

  const [noDisfluenciesConfirm, setNoDisfluenciesConfirm] = useState<boolean>(() => {
    return localStorage.getItem("AUDIO_ANNOTATION_DISFLUENCIES_CONFIRMED") === "true";
  });

  const [attemptedSubmit, setAttemptedSubmit] = useState<boolean>(false);

  // Auto-save changes to localStorage
  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_SPEAKER_ACCENTS_DATA", JSON.stringify(accentState));
  }, [accentState]);

  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_ACCENTS_REVIEWED", String(hasReviewed));
  }, [hasReviewed]);

  useEffect(() => {
    localStorage.setItem("AUDIO_ANNOTATION_DISFLUENCIES_CONFIRMED", String(noDisfluenciesConfirm));
  }, [noDisfluenciesConfirm]);

  const handleLocaleChange = (speakerId: string, locale: string) => {
    setAccentState(prev => ({
      ...prev,
      [speakerId]: {
        locale,
        accentDescription: prev[speakerId]?.accentDescription || ""
      }
    }));
  };

  const handleDescriptionChange = (speakerId: string, accentDescription: string) => {
    setAccentState(prev => ({
      ...prev,
      [speakerId]: {
        locale: prev[speakerId]?.locale || "",
        accentDescription
      }
    }));
  };

  // Validations
  const getMissingLocalesCount = () => {
    let missingCount = 0;
    activeSpeakers.forEach(spk => {
      if (!accentState[spk.id]?.locale) {
        missingCount++;
      }
    });
    return missingCount;
  };

  const missingLocalesCount = getMissingLocalesCount();
  const isFormValid = missingLocalesCount === 0 && hasReviewed && noDisfluenciesConfirm;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAttemptedSubmit(true);

    if (!isFormValid) {
      onToast("Please correct the form validation errors before submitting.", "warn");
      return;
    }

    // Format output
    const formattedData = activeSpeakers.map(spk => ({
      speakerId: spk.id,
      locale: accentState[spk.id]?.locale || "",
      accentDescription: accentState[spk.id]?.accentDescription || ""
    }));

    onTriggerSubmit(formattedData);
  };

  // Re-checking form constraints
  const showMissingLocaleAlert = attemptedSubmit && missingLocalesCount > 0;
  const showNoReviewAlert = attemptedSubmit && !hasReviewed;
  const showNoDisfluenciesAlert = attemptedSubmit && !noDisfluenciesConfirm;
  const showErrorsBox = showMissingLocaleAlert || showNoReviewAlert || showNoDisfluenciesAlert;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-xs p-6 mb-8 text-left select-none relative overflow-hidden font-sans">
      {/* Title */}
      <div className="flex items-center gap-2 mb-2">
        <div className="w-5 h-5 rounded-full bg-cyan-400 flex items-center justify-center text-white text-xs font-bold shadow-6xs border border-cyan-500/20">
          ●
        </div>
        <h3 className="font-extrabold text-slate-800 text-sm uppercase tracking-wider font-sans">
          Speaker Accent Identification
        </h3>
      </div>

      <p className="text-xs text-slate-500 font-medium leading-relaxed mb-5">
        Pre-filled from prior phase. Verify or update each speaker's locale and accent description.
      </p>

      {/* Main Table Form */}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <div className="border border-slate-200/90 rounded-xl overflow-hidden shadow-4xs bg-slate-50/20">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-450 font-bold tracking-wide uppercase text-[10px]">
                <th className="py-2.5 px-4 w-1/4">Speaker</th>
                <th className="py-2.5 px-4 w-1/3">Locale</th>
                <th className="py-2.5 px-4">Accent Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-150 bg-white">
              {activeSpeakers.map((spk) => {
                const currentVal = accentState[spk.id] || { locale: "", accentDescription: "" };
                return (
                  <tr key={spk.id} className="hover:bg-slate-50/30 transition-colors">
                    {/* Speaker name column */}
                    <td className="py-3 px-4 font-bold text-slate-800 flex items-center gap-2.5 mt-1.5 border-0">
                      <span 
                        className="w-3 h-3 rounded-md border border-slate-300"
                        style={{ backgroundColor: spk.color }}
                      ></span>
                      <span>&lt;{spk.name.replace(/\s+/g, "")}&gt;</span>
                    </td>

                    {/* Locale Dropdown */}
                    <td className="py-3 px-4 border-0">
                      <select
                        value={currentVal.locale}
                        onChange={(e) => handleLocaleChange(spk.id, e.target.value)}
                        className="w-full bg-white border border-slate-200 p-2.5 rounded-lg text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500/30 focus:border-blue-500 cursor-pointer text-xs"
                      >
                        <option value="">-- Select locale --</option>
                        {LOCALES_BY_GROUP.map((group) => (
                          <optgroup key={group.group} label={group.group}>
                            {group.options.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </td>

                    {/* Accent description textbox */}
                    <td className="py-3 px-4 border-0">
                      <textarea
                        value={currentVal.accentDescription}
                        onChange={(e) => handleDescriptionChange(spk.id, e.target.value)}
                        placeholder="e.g. Southern US, RP British..."
                        rows={1}
                        className="w-full border border-slate-200 p-2.5 rounded-lg text-slate-700 font-medium placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500/30 focus:border-blue-500 text-xs resize-y"
                      ></textarea>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Verification Checkbox Accent */}
        <div className="flex flex-col gap-3 py-3 px-4.5 bg-slate-50/50 border border-slate-150 rounded-xl">
          <label className="flex items-start gap-3 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasReviewed}
              onChange={(e) => setHasReviewed(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30 w-4 h-4 cursor-pointer"
            />
            <span className="text-xs font-semibold text-slate-700 leading-normal">
              I have reviewed every speaker's accent and confirmed the information above.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer select-none border-t border-slate-200/60 pt-2.5">
            <input
              type="checkbox"
              checked={noDisfluenciesConfirm}
              onChange={(e) => setNoDisfluenciesConfirm(e.target.checked)}
              className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500/30 w-4 h-4 cursor-pointer"
            />
            <span className="text-xs font-semibold text-slate-700 leading-normal">
              No disfluencies were detected in the audio recordings.
            </span>
          </label>
        </div>

        {/* Red Warning Alerts Container */}
        {showErrorsBox && (
          <div className="bg-rose-50 border border-rose-200 rounded-xl p-4.5 text-rose-800 text-xs flex gap-3 text-left">
            <div className="shrink-0 text-rose-500">
              <ShieldAlert className="w-5 h-5 mt-0.5" />
            </div>
            <div className="flex flex-col gap-1.5 flex-1">
              <span className="font-extrabold text-rose-900 flex items-center gap-1">
                Please fix before submitting:
              </span>
              <ul className="list-disc pl-4.5 flex flex-col gap-1 font-semibold">
                {showMissingLocaleAlert && (
                  <li>
                    Select a locale for every speaker ({missingLocalesCount} missing).
                  </li>
                )}
                {showNoReviewAlert && (
                  <li>
                    Check the box confirming you have reviewed every speaker's accent.
                  </li>
                )}
                {showNoDisfluenciesAlert && (
                  <li>
                    No disfluencies were detected &mdash; please check the verification box to confirm.
                  </li>
                )}
              </ul>
            </div>
          </div>
        )}

        {/* Legend / Language & Submit row */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-slate-150 select-none">
          <div className="flex flex-col text-left">
            <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 font-mono">Language Indicator</span>
            <span className="text-xs font-black text-blue-600 font-mono mt-0.5">Language: en</span>
          </div>

          <div className="flex flex-col sm:flex-row items-end sm:items-center gap-3">
            <span className="text-[10px] text-slate-400 font-medium italic select-none hidden sm:inline">
              Automatically verifies all timeline logic on save
            </span>
            <button
              type="submit"
              disabled={isMainSubmitted}
              className={`cursor-pointer flex items-center gap-2 px-6 py-3 font-extrabold rounded-xl border text-xs transition duration-150 shadow-2xs uppercase tracking-wide cursor-pointer ${
                isMainSubmitted
                  ? "bg-emerald-50 border-emerald-250 text-emerald-700 shadow-none cursor-default"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-700 hover:shadow-xs active:scale-98"
              }`}
            >
              <Check className="w-4 h-4 text-white" />
              <span>Submit &amp; Save</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
