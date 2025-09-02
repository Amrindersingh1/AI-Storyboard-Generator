import { GoogleGenAI, Type } from "@google/genai";
import type { Shot, CharacterSheet } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY as string });

// Schemas for AI responses
const characterSchema = {
    type: Type.OBJECT,
    properties: {
        name: { type: Type.STRING },
        description: { type: Type.STRING },
    },
    required: ['name', 'description']
};

const shotSchema = {
    type: Type.OBJECT,
    properties: {
        shot: {
            type: Type.OBJECT,
            properties: {
                composition: { type: Type.STRING, description: "e.g., 'Wide establishing shot, 24mm lens, Pixar-style 3D animation'" },
                camera_motion: { type: Type.STRING, description: "e.g., 'gentle crane down into the town square'" },
                frame_rate: { type: Type.STRING, description: "e.g., '24fps animation'" },
                film_grain: { type: Type.STRING, description: "e.g., 'clean Pixar-style digital'" },
            },
            required: ['composition', 'camera_motion', 'frame_rate']
        },
        subject: {
            type: Type.OBJECT,
            properties: {
                description: { type: Type.STRING, description: "e.g., 'A small fox cub with oversized ears and bright amber eyes...'" },
                wardrobe: { type: Type.STRING, description: "e.g., 'blue scarf, reddish-orange fur with cream accents'" },
            },
            required: ['description', 'wardrobe']
        },
        scene: {
            type: Type.OBJECT,
            properties: {
                location: { type: Type.STRING, description: "e.g., 'whimsical village square built into the roots of a giant oak tree'" },
                time_of_day: { type: Type.STRING, description: "e.g., 'golden hour, early evening'" },
                environment: { type: Type.STRING, description: "e.g., 'stone pathways, lantern-lit houses, swaying banners...'" },
            },
            required: ['location', 'time_of_day', 'environment']
        },
        visual_details: {
            type: Type.OBJECT,
            properties: {
                action: { type: Type.STRING, description: "e.g., 'the fox trots into the frame, pauses, and gazes up...'" },
                props: { type: Type.STRING, description: "e.g., 'wooden stalls, hanging lanterns'" },
            },
            required: ['action', 'props']
        },
        cinematography: {
            type: Type.OBJECT,
            properties: {
                lighting: { type: Type.STRING, description: "e.g., 'soft golden backlight, rim lighting on fur'" },
                tone: { type: Type.STRING, description: "e.g., 'hopeful, magical'" },
            },
            required: ['lighting', 'tone']
        },
        audio: {
            type: Type.OBJECT,
            properties: {
                ambient: { type: Type.STRING, description: "e.g., 'townsfolk chatter, fading birdsong, ropes creaking'" },
                music: { type: Type.STRING, description: "e.g., 'playful orchestral with strings and woodwinds'" },
            },
            required: ['ambient', 'music']
        },
        color_palette: { type: Type.STRING, description: "e.g., 'warm pastels, golden highlights, soft blue shadows'" },
        dialogue: {
            type: Type.OBJECT,
            properties: {
                character: { type: Type.STRING },
                line: { type: Type.STRING },
                subtitles: { type: Type.BOOLEAN },
            },
            required: ['character', 'line', 'subtitles']
        },
    },
    required: ['shot', 'subject', 'scene', 'visual_details', 'cinematography', 'audio', 'color_palette']
};

async function generateCharacterImage(name: string, description: string): Promise<string> {
    const prompt = `Pixar-style 3D animation character portrait of ${name}, ${description}. Centered, neutral background, full body shot.`;
     try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '1:1',
            },
        });

        if (response.generatedImages && response.generatedImages.length > 0) {
            return `data:image/jpeg;base64,${response.generatedImages[0].image.imageBytes}`;
        }
        throw new Error("No image was generated for character.");

    } catch (error) {
        console.error(`Error generating image for ${name}:`, error);
        throw new Error(`Failed to generate image for ${name}.`);
    }
}

export async function generateCharacterSheets(prompt: string): Promise<CharacterSheet[]> {
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                systemInstruction: "You are an assistant that extracts character information from a text. Identify each character by name, and provide a detailed physical and personality description. Return the information as a JSON object adhering to the provided schema.",
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        characters: {
                            type: Type.ARRAY,
                            items: characterSchema
                        }
                    },
                    required: ['characters']
                },
            },
        });

        const jsonText = response.text.trim();
        const parsed = JSON.parse(jsonText);
        
        if (!parsed.characters || !Array.isArray(parsed.characters)) {
            throw new Error("AI returned invalid character data format.");
        }
        
        const characterData = parsed.characters as { name: string; description: string }[];

        const sheetsWithImages: CharacterSheet[] = await Promise.all(
            characterData.map(async (char) => {
                const imageUrl = await generateCharacterImage(char.name, char.description);
                return { ...char, imageUrl };
            })
        );
        
        return sheetsWithImages;

    } catch (error) {
        console.error("Error generating character sheets:", error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate character sheets: ${error.message}`);
        }
        throw new Error("An unknown error occurred during character sheet generation.");
    }
}

export async function generateStoryboardFromScript(script: string, characters: CharacterSheet[]): Promise<string> {
    const characterContext = characters.map(c => `${c.name}: ${c.description}`).join('\n');
    const systemInstruction = `You are a helpful assistant that converts a story description into a detailed storyboard in JSON format.
The user will provide a script or story idea. You must break it down into a sequence of shots.
For each shot, provide detailed information about the composition, subject, scene, visual details, cinematography, audio, color palette, and any dialogue.
IMPORTANT: You MUST adhere to the physical descriptions of the characters provided below. Ensure their appearance and wardrobe are consistent across all shots.
---
CHARACTER SHEETS:
${characterContext}
---
Adhere strictly to the provided JSON schema for your response.`;
    
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: script,
            config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        storyboard: {
                            type: Type.ARRAY,
                            items: shotSchema
                        }
                    },
                    required: ['storyboard']
                },
            },
        });

        const jsonText = response.text.trim();
        JSON.parse(jsonText); 
        return jsonText;

    } catch (error) {
        console.error("Error generating storyboard from script:", error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate storyboard from Gemini API: ${error.message}`);
        }
        throw new Error("An unknown error occurred during storyboard generation.");
    }
}

function createPromptFromShot(shot: Shot, forVideo: boolean = false): string {
    const { shot: shotDetails, subject, scene, visual_details, cinematography, color_palette } = shot;
    
    let prompt = `${shotDetails.composition}. `;
    prompt += `Style: ${cinematography.tone}. `;
    prompt += `${subject.description}. `;
    prompt += `Scene: ${scene.location} during ${scene.time_of_day}, with ${scene.environment}. `;
    prompt += `Action: ${visual_details.action}. `;

    if (forVideo) {
        prompt += `Camera motion: ${shotDetails.camera_motion}. `;
    }
    
    prompt += `Lighting: ${cinematography.lighting}. `;
    prompt += `Color Palette: ${color_palette}.`;
    
    return prompt.replace(/\s+/g, ' ').trim();
}


export async function generateImageForShot(shot: Shot): Promise<string> {
    const prompt = createPromptFromShot(shot, false);
    
    try {
        const response = await ai.models.generateImages({
            model: 'imagen-4.0-generate-001',
            prompt: prompt,
            config: {
              numberOfImages: 1,
              outputMimeType: 'image/jpeg',
              aspectRatio: '16:9',
            },
        });

        if (response.generatedImages && response.generatedImages.length > 0) {
            const base64ImageBytes: string = response.generatedImages[0].image.imageBytes;
            return `data:image/jpeg;base64,${base64ImageBytes}`;
        }
        throw new Error("No image was generated.");

    } catch (error) {
        console.error("Error generating image:", error);
        throw new Error("Failed to generate image from Gemini API.");
    }
}


export async function generateVideoForShot(shot: Shot, onProgress: (message: string) => void): Promise<string> {
    const prompt = createPromptFromShot(shot, true);

    try {
        onProgress("Starting video generation...");
        let operation = await ai.models.generateVideos({
            model: 'veo-2.0-generate-001',
            prompt: prompt,
            config: {
                numberOfVideos: 1,
            }
        });
        
        let attempts = 0;
        while (!operation.done) {
            onProgress(`Polling for status (attempt ${++attempts})...`);
            await new Promise(resolve => setTimeout(resolve, 10000)); // Poll every 10 seconds
            operation = await ai.operations.getVideosOperation({ operation: operation });
        }

        if (operation.response?.generatedVideos?.[0]?.video?.uri) {
            onProgress("Downloading video...");
            const downloadLink = operation.response.generatedVideos[0].video.uri;
            const videoResponse = await fetch(`${downloadLink}&key=${process.env.API_KEY}`);
            if (!videoResponse.ok) {
                throw new Error(`Failed to download video: ${videoResponse.statusText}`);
            }
            const videoBlob = await videoResponse.blob();
            onProgress("Download complete.");
            return URL.createObjectURL(videoBlob);
        }

        throw new Error("Video generation operation completed, but no video URI was found.");

    } catch (error) {
        console.error("Error generating video:", error);
        if (error instanceof Error) {
            throw new Error(`Failed to generate video: ${error.message}`);
        }
        throw new Error("An unknown error occurred during video generation.");
    }
}