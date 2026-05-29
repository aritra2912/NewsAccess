import { GoogleGenAI, Type } from "@google/genai";
import { NewsArticle, SmartBrief } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to assign images based on category since search results might not easily link images in JSON mode
function getCategoryImage(category: string, index: number): string {
  const cat = category.toLowerCase();
  if (cat.includes('sport')) return `https://picsum.photos/seed/sport${index}/800/400`;
  if (cat.includes('tech')) return `https://picsum.photos/seed/tech${index}/800/400`;
  if (cat.includes('business') || cat.includes('finance')) return `https://picsum.photos/seed/business${index}/800/400`;
  if (cat.includes('india')) return `https://picsum.photos/seed/india${index}/800/400`;
  if (cat.includes('world')) return `https://picsum.photos/seed/world${index}/800/400`;
  return `https://picsum.photos/seed/news${index}/800/400`;
}

export async function fetchLiveNews(): Promise<NewsArticle[]> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Search for the latest, most important news headlines from "The Telegraph", "The Hindu", and "Times of India".
        Select a comprehensive list of 50 distinct, high-quality articles covering a wide mix of topics.
        Categorize them into exactly these categories: "Top Stories", "India", "World", "Business", "Sports", "Technology".
        
        Return a JSON object with a list of articles.
      `,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            articles: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  snippet: { type: Type.STRING },
                  source: { type: Type.STRING },
                  url: { type: Type.STRING },
                  date: { type: Type.STRING },
                  category: { type: Type.STRING }
                },
                required: ["title", "snippet", "source", "url", "date", "category"]
              }
            }
          }
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    const articles: any[] = result.articles || [];

    // Post-process to add IDs and images
    return articles.map((art, idx) => ({
      id: `art-${Date.now()}-${idx}`,
      title: art.title,
      snippet: art.snippet,
      content: art.snippet + " " + art.title, // Initial content is just snippet
      source: art.source,
      url: art.url,
      image: getCategoryImage(art.category, idx),
      date: art.date,
      category: art.category
    })) as NewsArticle[];
  } catch (error) {
    console.error("Error fetching news:", error);
    // Return empty array to handle error state in UI
    return []; 
  }
}

export async function generateSmartBrief(articleTitle: string, initialSnippet: string): Promise<SmartBrief> {
  try {
    // We use Google Search here again because we likely only have a snippet, 
    // so we need the model to find the full story to summarize it accurately.
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `
        Research the following news story and provide a comprehensive "Smart Brief" summary.
        
        Story Title: "${articleTitle}"
        Context: "${initialSnippet}"
        
        The summary should be structured, clear, approximately 150-200 words, 
        and optimized for screen readers or cognitive focus.
        Also provide a very short 1-sentence disclaimer.
      `,
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            disclaimer: { type: Type.STRING }
          },
          required: ["summary", "disclaimer"]
        }
      }
    });

    const result = JSON.parse(response.text || '{}');
    return {
      summary: result.summary || "Summary could not be generated.",
      disclaimer: result.disclaimer || "AI-Generated Summary. Verify with original source."
    };
  } catch (error) {
    console.error("Error generating brief:", error);
    return {
      summary: "Error generating summary. Please try again later.",
      disclaimer: "System Error."
    };
  }
}

export async function speakText(text: string): Promise<void> {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Read clearly: ${text}` }] }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      const audioData = decodeBase64(base64Audio);
      const audioBuffer = await decodeAudioData(audioData, audioCtx, 24000, 1);
      const source = audioCtx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(audioCtx.destination);
      source.start();
    }
  } catch (error) {
    console.error("TTS Error:", error);
    const utterance = new SpeechSynthesisUtterance(text);
    window.speechSynthesis.speak(utterance);
  }
}

function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);
  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}