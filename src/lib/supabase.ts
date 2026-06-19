import { createClient } from '@supabase/supabase-js';

/**
 * @fileOverview Hardened Supabase Client for QIVO.
 * Uses provided credentials for Auth, Database, and Storage.
 */
const supabaseUrl = 'https://taxmenbtzsiotgcvptue.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRheG1lbmJ0enNpb3RnY3ZwdHVlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMTUzOTMsImV4cCI6MjA5NDY5MTM5M30.KToHUbmwdKus6jDoP7ojmM2xILcbIae3G-9E6Wb4xTw';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Helper to upload a base64 image to Supabase Storage.
 * @param base64 The raw base64 string from the browser.
 * @param bucket The destination bucket (e.g., 'photos').
 * @param path The file path (e.g., 'userId/profile.jpg').
 */
export async function uploadBase64Image(base64: string, bucket: string, path: string): Promise<string> {
  try {
    const matches = base64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.*)$/);
    
    if (!matches || matches.length !== 3) {
      if (base64.startsWith('http')) return base64; // Already a URL
      throw new Error("Invalid base64 format");
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: mimeType });

    // Ensure bucket exists in your Supabase dashboard!
    const { error } = await supabase.storage
      .from(bucket)
      .upload(path, blob, {
        contentType: mimeType,
        upsert: true,
      });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(path);

    return publicUrl;
  } catch (err: any) {
    console.error("Supabase Storage Upload failed:", err.message);
    return base64; // Fallback to base64 if upload fails
  }
}
