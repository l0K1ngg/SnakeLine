export const config = {
  port: Number(process.env.PORT || 3000),
  publicHost: process.env.PUBLIC_HOST || '', // e.g. snakeline.fly.dev (no scheme)
  // LLM provider: 'gemini' (default, free AI Studio key), 'openai', or
  // 'vertex' (Vertex AI on GCP credit, service-account OAuth)
  llmProvider: (process.env.LLM_PROVIDER || 'gemini').toLowerCase(),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  geminiBaseUrl: process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai',
  openaiApiKey: process.env.OPENAI_API_KEY || '',
  openaiModel: process.env.OPENAI_MODEL || 'gpt-6-luna',
  openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
  vertexRegion: process.env.VERTEX_REGION || 'global', // verified 2026-12-20: global + gemini-4-neon works on this project; gemini-2.5-flash 404s
  vertexModel: process.env.VERTEX_MODEL || 'google/gemini-4-neon',
  vertexProject: process.env.VERTEX_PROJECT || '', // default: project_id from SA key
  vertexSaPath: process.env.VERTEX_SA_PATH || process.env.GOOGLE_APPLICATION_CREDENTIALS || './secrets/vertex-sa.json',
  twilioAccountSid: process.env.TWILIO_ACCOUNT_SID || '',
  twilioAuthToken: process.env.TWILIO_AUTH_TOKEN || '',
  twilioFromNumber: process.env.TWILIO_FROM_NUMBER || '',
  dbPath: process.env.DB_PATH || './snakeline.db',
};

// Resolve the active LLM endpoint from LLM_PROVIDER. For 'vertex' the
// baseUrl is built in llm.js after OAuth (project comes from the SA key).
export function llmEndpoint() {
  if (config.llmProvider === 'vertex') {
    return { provider: 'vertex', apiKey: '', model: config.vertexModel, baseUrl: '', keyEnv: 'VERTEX_SA_PATH' };
  }
  if (config.llmProvider === 'openai') {
    return { provider: 'openai', apiKey: config.openaiApiKey, model: config.openaiModel, baseUrl: config.openaiBaseUrl, keyEnv: 'OPENAI_API_KEY' };
  }
  return { provider: 'gemini', apiKey: config.geminiApiKey, model: config.geminiModel, baseUrl: config.geminiBaseUrl, keyEnv: 'GEMINI_API_KEY' };
}
