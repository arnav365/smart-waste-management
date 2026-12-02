import { supabase, isSupabaseClientConfigured } from '../lib/supabase';

export const BUCKET_NAME = 'waste-reports';
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

/**
 * Validates file type and size for evidence uploads.
 */
export function validateReportImage(file) {
  if (!file) {
    return { valid: false, error: 'No file provided.' };
  }

  if (!ALLOWED_MIME_TYPES.includes(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'Invalid file format. Please upload JPG, PNG, or WebP images.'
    };
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      error: 'File size exceeds 5MB limit. Please choose a smaller photo.'
    };
  }

  return { valid: true, error: null };
}

/**
 * Uploads a waste report evidence photo to Supabase Storage in the user's folder.
 * Path pattern: <userId>/<timestamp>-<sanitized_filename>
 */
export async function uploadReportImage(file, userId) {
  const validation = validateReportImage(file);
  if (!validation.valid) {
    return { ok: false, error: validation.error };
  }

  if (!isSupabaseClientConfigured()) {
    return { ok: false, error: 'Supabase storage is not configured.' };
  }

  try {
    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const filePath = `${userId}/${Date.now()}-${cleanName}`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) {
      console.error('Supabase storage upload error:', uploadError);
      return { ok: false, error: uploadError.message };
    }

    const { data: publicUrlData } = supabase.storage
      .from(BUCKET_NAME)
      .getPublicUrl(filePath);

    return {
      ok: true,
      path: filePath,
      publicUrl: publicUrlData?.publicUrl || null
    };
  } catch (err) {
    console.error('Unhandled storage upload error:', err);
    return { ok: false, error: err.message || 'Image upload failed.' };
  }
}

/**
 * Resolves the public accessible URL for a given image path.
 */
export function getReportImageUrl(imagePath) {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  if (!isSupabaseClientConfigured()) return null;

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(imagePath);
  return data?.publicUrl || null;
}

/**
 * Deletes an uploaded image from storage.
 */
export async function deleteReportImage(imagePath) {
  if (!imagePath || !isSupabaseClientConfigured()) return false;
  try {
    const { error } = await supabase.storage.from(BUCKET_NAME).remove([imagePath]);
    return !error;
  } catch {
    return false;
  }
}
