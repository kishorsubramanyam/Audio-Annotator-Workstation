import { initializeApp } from "firebase/app";
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User, signOut } from "firebase/auth";
import firebaseConfig from "../../firebase-applet-config.json";

// Initialize Firebase App
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request full Google Drive scope so we can create/read folders and files
provider.addScope("https://www.googleapis.com/auth/drive");
provider.addScope("https://www.googleapis.com/auth/userinfo.profile");

let isSigningIn = false;
let cachedAccessToken: string | null = null;

// Initialize auth state listener
export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

// Start popup sign in flow
export const googleSignIn = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error("Failed to retrieve Google Drive OAuth access token from Firebase Auth");
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error("Google Sign-In Error:", error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const logoutDrive = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};

/**
 * Programmatically generates a lightweight but valid PCM WAV audio tone (440Hz beep) for demo tasks.
 * This ensures that even for the default synthesizer task with no real uploaded binary,
 * a valid playable audio file is created and fully included in Google Drive.
 */
export function createPlaceholderWavBlob(durationSeconds = 2): Blob {
  const sampleRate = 8000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const numSamples = sampleRate * durationSeconds;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = numSamples * blockAlign;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  // RIFF identifier
  view.setUint32(0, 0x52494646, false); // "RIFF"
  view.setUint32(4, 36 + dataSize, true); // Chunk size
  view.setUint32(8, 0x57415645, false); // "WAVE"

  // fmt chunk
  view.setUint32(12, 0x666d7420, false); // "fmt "
  view.setUint32(16, 16, true); // Chunk length
  view.setUint16(20, 1, true); // Sample format (PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data chunk
  view.setUint32(36, 0x64617461, false); // "data"
  view.setUint32(40, dataSize, true);

  // Synthesize soft sine wave tone (440Hz "A" note)
  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const sample = Math.sin((2 * Math.PI * 440 * i) / sampleRate);
    const val = Math.floor(sample * 16384); // comfortable moderate volume
    view.setInt16(offset, val, true);
    offset += 2;
  }

  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Searches for a folder by name in Drive. Returns its ID if found, otherwise null.
 */
export async function findDriveFolder(token: string, folderName: string): Promise<string | null> {
  const q = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id)`;

  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Bearer ${token}` }
  });

  if (!res.ok) {
    throw new Error(`Failed to search Google Drive folders: ${res.statusText}`);
  }

  const data = await res.json();
  if (data.files && data.files.length > 0) {
    return data.files[0].id;
  }
  return null;
}

/**
 * Creates a folder on Google Drive. Optionally takes a parentFolderId.
 */
export async function createDriveFolder(
  token: string,
  folderName: string,
  parentFolderId?: string
): Promise<string> {
  const url = "https://www.googleapis.com/drive/v3/files";
  const metadata = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
    ...(parentFolderId ? { parents: [parentFolderId] } : {})
  };

  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(metadata)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create Google Drive folder: ${res.statusText} (${errText})`);
  }

  const data = await res.json();
  return data.id;
}

/**
 * Uploads a file (text or binary Blob) to Google Drive inside a parent folder using Multipart upload.
 */
export async function uploadFileToDrive(
  token: string,
  filename: string,
  mimeType: string,
  contentBlob: Blob,
  parentFolderId?: string
): Promise<any> {
  const boundary = "------multipart_boundary_audio_annotation_app";
  const metadata = {
    name: filename,
    mimeType: mimeType,
    ...(parentFolderId ? { parents: [parentFolderId] } : {})
  };

  const metadataPart = [
    `--${boundary}\r\n`,
    `Content-Type: application/json; charset=UTF-8\r\n\r\n`,
    JSON.stringify(metadata),
    `\r\n`
  ].join("");

  const binaryPartHeaderBlob = new Blob([
    `--${boundary}\r\n`,
    `Content-Type: ${mimeType}\r\n\r\n`
  ], { type: "text/plain" });

  const closingDelimiterBlob = new Blob([
    `\r\n--${boundary}--\r\n`
  ], { type: "text/plain" });

  // Merge segments as one uploadable binary Blob
  const multipartBlob = new Blob([
    new Blob([metadataPart], { type: "text/plain" }),
    binaryPartHeaderBlob,
    contentBlob,
    closingDelimiterBlob
  ], { type: mimeType });

  const url = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": `multipart/related; boundary=${boundary}`
    },
    body: multipartBlob
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to upload file to Google Drive: ${res.statusText} (${errText})`);
  }

  return res.json();
}
