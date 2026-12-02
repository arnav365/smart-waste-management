import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Check server/.env first, then fallback to root .env
const serverEnvPath = path.resolve(__dirname, '../../.env');
const rootEnvPath = path.resolve(__dirname, '../../../.env');

if (fs.existsSync(serverEnvPath)) {
  dotenv.config({ path: serverEnvPath });
} else if (fs.existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
} else {
  dotenv.config();
}

export const config = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  supabase: {
    url: process.env.SUPABASE_URL || '',
    anonKey:
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY ||
      process.env.SUPABASE_KEY ||
      '',
    serviceRoleKey:
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.SUPABASE_SERVICE_KEY ||
      ''
  },
  ai: {
    provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-3-flash-preview',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiModel: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    timeoutMs: parseInt(process.env.AI_TIMEOUT_MS, 10) || 20000,
    maxImageSizeMb: parseInt(process.env.AI_MAX_IMAGE_SIZE_MB, 10) || 5,
    duplicateRadiusMeters: parseInt(process.env.DUPLICATE_RADIUS_METERS, 10) || 250,
    duplicateWindowDays: parseInt(process.env.DUPLICATE_WINDOW_DAYS, 10) || 14
  }
};

export const isSupabaseConfigured = () => {
  const { url, anonKey } = config.supabase;
  if (!url || !anonKey) return false;

  const lowerUrl = url.toLowerCase();
  const lowerKey = anonKey.toLowerCase();

  // Guard against unreplaced template placeholders
  if (
    lowerUrl.includes('your-project') ||
    lowerUrl.includes('<') ||
    lowerUrl.includes('placeholder') ||
    lowerKey.includes('your-supabase') ||
    lowerKey.includes('<') ||
    lowerKey.includes('placeholder')
  ) {
    return false;
  }

  return true;
};
