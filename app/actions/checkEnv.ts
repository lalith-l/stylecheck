"use server";

export async function checkEnvironment() {
  const apiKey = process.env.HUGGING_FACE_TOKEN;
  
  return {
    hasApiKey: !!apiKey,
    apiKeyLength: apiKey?.length || 0,
    apiKeyPrefix: apiKey?.substring(0, 5) || "N/A",
    allEnvKeys: Object.keys(process.env)
      .filter(k => k.includes("HUGGING") || k.includes("HF"))
      .map(k => ({ key: k, hasValue: !!process.env[k] })),
  };
}
