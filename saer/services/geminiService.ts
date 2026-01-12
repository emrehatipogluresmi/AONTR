
import { GoogleGenAI, GenerateContentResponse } from "@google/genai";

const getAIClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API_KEY eksik. Lütfen Vercel ayarlarından 'API_KEY' değişkenini tanımlayın.");
  }
  
  if (apiKey.startsWith('sk-')) {
    throw new Error("OpenAI anahtarı algılandı. AION, Google Gemini altyapısını kullanır. Lütfen ai.google.dev adresinden bir Gemini API Key alın.");
  }
  
  return new GoogleGenAI({ apiKey });
};

/**
 * Kullanıcının yazdığı kısa metni profesyonel bir görsel promptuna dönüştürür.
 */
export const expandPrompt = async (shortPrompt: string): Promise<string> => {
  try {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Sen bir profesyonel prompt mühendisisin. Kullanıcının verdiği şu kısa fikri, görsel olarak zengin, detaylı ve sanatsal bir görsel oluşturma promptuna dönüştür. Sadece genişletilmiş promptu döndür, başka hiçbir şey yazma. 
      Fikir: "${shortPrompt}"`,
      config: {
        temperature: 1,
        maxOutputTokens: 200,
      }
    });
    return response.text?.trim() || shortPrompt;
  } catch (error) {
    console.error("Prompt expansion error:", error);
    return shortPrompt;
  }
};

export const streamChatResponse = async function* (
  message: string,
  history: { role: 'user' | 'model'; parts: { text: string }[] }[]
) {
  try {
    const ai = getAIClient();
    const chat = ai.chats.create({
      model: 'gemini-3-pro-preview',
      config: {
        systemInstruction: "Sen AION'sun. Aion Ekosistemi'nin zekasısın. Apple estetiğine uygun, minimalist, profesyonel ve samimi bir tarzda Türkçe konuş.",
      }
    });

    const result = await chat.sendMessageStream({ message });
    
    for await (const chunk of result) {
      const responseChunk = chunk as GenerateContentResponse;
      yield responseChunk.text || "";
    }
  } catch (error: any) {
    console.error("AION Connection Error:", error);
    yield `Bağlantı Hatası: ${error.message || "Sunucuya ulaşılamıyor."}`;
  }
};

export const generateOrEditImage = async (prompt: string, base64Image?: string): Promise<{ imageUrl: string; text?: string }> => {
  try {
    const ai = getAIClient();
    const model = 'gemini-2.5-flash-image';
    
    const parts: any[] = [{ text: prompt }];
    
    if (base64Image) {
      parts.unshift({
        inlineData: {
          data: base64Image.split(',')[1] || base64Image,
          mimeType: 'image/png',
        },
      });
    }

    const response = await ai.models.generateContent({
      model: model,
      contents: { parts: parts },
      config: {
        imageConfig: {
          aspectRatio: "1:1"
        }
      }
    });

    let imageUrl = '';
    let text = '';

    if (response.candidates?.[0]?.content?.parts) {
      for (const part of response.candidates[0].content.parts) {
        if (part.inlineData) {
          imageUrl = `data:image/png;base64,${part.inlineData.data}`;
        } else if (part.text) {
          text = part.text;
        }
      }
    }

    if (!imageUrl) throw new Error("Görsel oluşturma başarısız oldu.");
    return { imageUrl, text };
  } catch (error: any) {
    console.error("AION Vision Error:", error);
    throw error;
  }
};
