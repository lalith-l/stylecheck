"use server";

import { HfInference } from "@huggingface/inference";

export async function generateStyle(imageUrl: string) {
  const apiKey = process.env.HUGGING_FACE_TOKEN;
  
  if (!apiKey) {
    throw new Error("HUGGING_FACE_TOKEN not found in environment variables");
  }

  const hf = new HfInference(apiKey);

  try {
    const response = await hf.textToImage({
      model: "stabilityai/stable-diffusion-xl-base-1.0",
      inputs: `High-quality professional studio portrait of a person with a trendy, modern hairstyle, 8k resolution, salon lighting, original face: ${imageUrl}`,
      parameters: {
        negative_prompt: "blurry, distorted, low resolution, face change, cartoon",
        guidance_scale: 7.5,
      },
    });

    const blob = response as unknown as Blob;
    const arrayBuffer = await blob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString("base64");
    
    return `data:image/png;base64,${base64}`;
  } catch (error: unknown) {
    throw new Error(`AI generation failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}