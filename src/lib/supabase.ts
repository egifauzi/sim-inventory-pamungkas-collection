import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';
export const SUPABASE_FABRIC_BUCKET =
  (import.meta.env.VITE_SUPABASE_FABRIC_BUCKET as string | undefined)?.trim() || 'fabric-motifs';

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes('your-project-id');

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    })
  : null;

/**
 * Mengunggah foto motif kain yang sudah dikompresi ke Supabase Storage
 * bila kredensial aktif; otomatis fallback ke data URL lokal bila mode sandbox.
 */
export async function uploadFabricMotifPhoto(
  blob: Blob,
  dataUrlFallback: string,
  motifSlug: string
): Promise<string> {
  if (!supabase) {
    return dataUrlFallback;
  }

  try {
    const cleanSlug = motifSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const filePath = `motifs/${Date.now()}-${cleanSlug || 'kain'}.webp`;

    const { error } = await supabase.storage
      .from(SUPABASE_FABRIC_BUCKET)
      .upload(filePath, blob, {
        contentType: blob.type || 'image/webp',
        upsert: false,
      });

    if (error) {
      return dataUrlFallback;
    }

    const { data } = supabase.storage.from(SUPABASE_FABRIC_BUCKET).getPublicUrl(filePath);
    return data.publicUrl || dataUrlFallback;
  } catch {
    return dataUrlFallback;
  }
}
