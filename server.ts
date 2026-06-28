import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

// Increase payload limits for handling audio files in base64 format safely
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

let aiInstance: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  if (!aiInstance) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY environment variable is required. Please add it to your user secrets inside the applet settings.");
    }
    aiInstance = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiInstance;
}

// Health check endpoint
app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

// AI Audio transcription & language identification endpoint
app.post("/api/analyze-audio", async (req: express.Request, res: express.Response) => {
  try {
    const { audioBase64, audioUrl, mimeType, languageHint } = req.body;
    
    let finalBase64 = audioBase64;
    let cleanMimeType = mimeType || "audio/wav";

    if (!finalBase64 && audioUrl) {
      const url = audioUrl;
      try {
        let fetchRes;
        if (url.startsWith("http://") || url.startsWith("https://")) {
          fetchRes = await fetch(url);
        } else if (url.startsWith("/")) {
          const localUrl = `http://localhost:${PORT}${url}`;
          fetchRes = await fetch(localUrl);
        } else {
          throw new Error(`Unsupported audio URL format: ${url}`);
        }

        if (!fetchRes.ok) {
          throw new Error(`Failed to fetch audio from URL ${url}: ${fetchRes.statusText}`);
        }

        const arrayBuffer = await fetchRes.arrayBuffer();
        finalBase64 = Buffer.from(arrayBuffer).toString("base64");
        const contentType = fetchRes.headers.get("content-type");
        if (contentType) {
          cleanMimeType = contentType;
        }
      } catch (fetchErr: any) {
        console.error("Failed to fetch audioUrl in backend:", fetchErr);
        return res.status(400).json({ error: `Backend failed to fetch audio URL: ${fetchErr.message}` });
      }
    }

    if (!finalBase64) {
      return res.status(400).json({ error: "No audio stream data (base64) or audioUrl provided for classification." });
    }

    const ai = getAI();

    const promptText = `Analyze the attached audio recording. Detect its spoken language and transcribe the full voice content in that exact language.
Use speaker identifiers like <Speaker1>, <Speaker2> if there are multiple people talking. Keep the conversation flow natural using the exact dialect/vocabulary of the speaker.
The transcription format should follow the Transcription Method Tool structure.

CRITICAL FORMATTING & SEGMENTATION RULES:
1. First Speaker Tag (Start of Transcript):
   - Insert speaker tag ONLY at the very start of the transcript with no pipe symbol. Example:
     <Speaker1> நைட் பார்த்து ஜாஸ்தி இருக்கு.
2. Subsequent Speaker Changes (After the First):
   - Every subsequent speaker change or turn MUST start on its own completely clean line, prefixed with a pipe symbol (|) and a space, then the speaker tag. Example:
     | <Speaker2> இல்ல கோயில்பட்டிக்கு போயிட்டீங்கன்னா...
     | <Speaker1> அப்புறம்?
3. Every segment separated by | must start with a speaker tag: <Speaker1>, <Speaker2>, etc.
4. Non-speech sounds and source-based division:
   - Speaker-made sounds (e.g., cough, laugh, sigh, clearing throat, gasping, or [pause]): Insert these inline within the speaker's segment where they occur. Do NOT use pipe symbols for these. Example:
     | <Speaker1> ஆமா, [சிரிப்பு] அது அப்படித்தான் இருக்கு.
   - Environmental or crowd sounds BETWEEN speaker turns (e.g., background crash, crowd clapping, applause, phone ringing): Give these their own separate region on a new line, preceded by a pipe symbol. Never place a trailing pipe after a noise tag unless a speaker tag follows it immediately. Example:
     | <Speaker1> நன்றி எல்லோருக்கும்.
     | [கைதட்டல்]
     | <Speaker2> ஆமாம், மிகவும் நன்று.
5. Non-Speech Sounds & [pause] Tags:
   - Tag non-speech sounds using square brackets [ ] in the target language of the job (e.g. if Tamil transcription is used, write Tamil descriptions like [சிரிப்பு], [இருமல்], [கைதட்டல்], or use English equivalents if appropriate, maintaining consistency with the audio's language).
   - Use a descriptive tag based on what the sound actually is. Do not write [noise] for everything.
   - Tag loud/relevant noises: Tag it when the noise is relevant to the speech (e.g., [crowd laughing], [applause], [pause]) or as loud as or interferes with the speech (e.g., [bang], [knock]).
   - Skip quiet/irrelevant background sound: Do not tag quiet background sound that doesn't interfere with speech, such as soft static, distant traffic, light footsteps, or light wind.

Important rules:
${languageHint && languageHint !== "none" ? `- The spoken language is specified as: '${languageHint}'. Prioritize and transcribe the audio in '${languageHint}'.` : "- Detect the spoken language automatically."}
- Be precise down to the actual spoken words in their original native script (like Tamil script, English script, Spanish, etc.).
- Exclude any translator comments or formatting brackets other than speaker tags.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        {
          inlineData: {
            mimeType: cleanMimeType,
            data: finalBase64,
          },
        },
        promptText,
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            detectedLanguage: {
              type: Type.STRING,
              description: "The primary detected spoken language of the audio.",
            },
            transcriptionText: {
              type: Type.STRING,
              description: "Strictly formatted verbatim, high-fidelity transcription. Every conversational turn must start on a new line with a speaker tag. The first starts with <Speaker1> and later turns must start with a newline and | <SpeakerX> prefix.",
            },
          },
          required: ["detectedLanguage", "transcriptionText"],
        },
      },
    });

    const parsedResult = JSON.parse(response.text || "{}");
    return res.json({
      detectedLanguage: parsedResult.detectedLanguage,
      transcriptionText: parsedResult.transcriptionText,
    });
  } catch (error: any) {
    console.error("AI Transcription failed:", error);
    return res.status(500).json({ error: error.message || "Failed to analyze audio." });
  }
});

// Vite middleware configuration for serving the React application
async function run() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT} in env: ${process.env.NODE_ENV || "development"}`);
  });
}

run();
