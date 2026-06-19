import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder-none.supabase.co';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder';

/**
 * @fileOverview Central Supabase Client.
 * Hardened to prevent crashes if environment variables are missing.
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);

/**
 * Helper to upload a base64 image to Supabase Storage.
 * Falls back to returning the base64 string if keys are not configured.
 */
export async function uploadBase64Image(base64: string, bucket: string, path: string): Promise<string> {
  if (supabaseUrl.includes('placeholder')) {
    console.warn("Supabase not configured. Using local image data.");
    return base64;
  }

  try {
    const matches = base64.match(/^data:([a-zA-Z0-9]+\/[a-zA-Z0-9-.+]+);base64,(.*)$/);
    
    if (!matches || matches.length !== 3) {
      if (base64.startsWith('http')) return base64;
      throw new Error("Invalid base64 format");
    }

    const mimeType = matches[1];
    const base64Data = matches[2];

    let finalPath = path;
    if (!path.includes('.')) {
      const ext = mimeType.includes('png') ? 'png' : 'jpg';
      finalPath = `${path}.${ext}`;
    }

    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: mimeType });

    const { error } = await supabase.storage
      .from(bucket)
      .upload(finalPath, blob, {
        contentType: mimeType,
        upsert: true,
      });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage
      .from(bucket)
      .getPublicUrl(finalPath);

    return publicUrl;
  } catch (err: any) {
    console.error("Upload process failed:", err.message);
    return base64;
  }
}
