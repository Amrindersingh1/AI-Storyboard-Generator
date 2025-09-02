import React, { useState, useCallback } from 'react';
import { SAMPLE_PROMPT } from './constants';
import type { Shot, CharacterSheet } from './types';
import { ShotCard } from './components/ShotCard';
import { CharacterCard } from './components/CharacterCard';
import { generateImageForShot, generateVideoForShot, generateStoryboardFromScript, generateCharacterSheets } from './services/geminiService';
import { SpinnerIcon } from './components/icons/SpinnerIcon';

type MediaStatus = {
  imageUrl?: string;
  videoUrl?: string;
  isImageLoading: boolean;
  isVideoLoading: boolean;
  imageError?: string;
  videoError?: string;
  videoProgress?: string;
};

const App: React.FC = () => {
  const [characterSheets, setCharacterSheets] = useState<CharacterSheet[]>([]);
  const [isGeneratingCharacters, setIsGeneratingCharacters] = useState<boolean>(false);
  const [characterGenerationError, setCharacterGenerationError] = useState<string | null>(null);

  const [scriptContent, setScriptContent] = useState<string>(SAMPLE_PROMPT);
  const [storyboard, setStoryboard] = useState<Shot[]>([]);
  const [mediaStatuses, setMediaStatuses] = useState<Record<number, MediaStatus>>({});
  const [error, setError] = useState<string | null>(null);
  const [isProcessingAll, setIsProcessingAll] = useState<boolean>(false);
  const [globalStatus, setGlobalStatus] = useState<string>('');
  const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
  const [isStoryboardGenerated, setIsStoryboardGenerated] = useState<boolean>(false);
  
  const handleGenerateCharacterSheets = useCallback(async () => {
    setIsGeneratingCharacters(true);
    setCharacterGenerationError(null);
    setCharacterSheets([]);
    try {
      const sheets = await generateCharacterSheets(scriptContent);
      setCharacterSheets(sheets);
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      setCharacterGenerationError(`Failed to generate characters: ${errorMessage}`);
    } finally {
      setIsGeneratingCharacters(false);
    }
  }, [scriptContent]);

  const handleUpdateStoryboard = useCallback(() => {
    try {
      setError(null);
      const parsed = JSON.parse(scriptContent);
      if (parsed && Array.isArray(parsed.storyboard)) {
        setStoryboard(parsed.storyboard);
        const initialStatuses: Record<number, MediaStatus> = {};
        parsed.storyboard.forEach((_: Shot, index: number) => {
          initialStatuses[index] = {
            ...mediaStatuses[index],
            isImageLoading: false,
            isVideoLoading: false,
          };
        });
        setMediaStatuses(initialStatuses);
      } else {
        throw new Error("Invalid JSON format. The root object must have a 'storyboard' property which is an array.");
      }
    } catch (e) {
      if (e instanceof Error) {
        setError(`Failed to parse JSON: ${e.message}`);
      } else {
        setError('An unknown error occurred during parsing.');
      }
      setStoryboard([]);
    }
  }, [scriptContent, mediaStatuses]);
  
  const handleGenerateFromScript = useCallback(async () => {
    setIsGeneratingScript(true);
    setError(null);
    setStoryboard([]);
    setMediaStatuses({});
    
    try {
      const jsonString = await generateStoryboardFromScript(scriptContent, characterSheets);
      setScriptContent(jsonString);
      
      const parsed = JSON.parse(jsonString);
      if (parsed && Array.isArray(parsed.storyboard)) {
        setStoryboard(parsed.storyboard);
        const initialStatuses: Record<number, MediaStatus> = {};
        parsed.storyboard.forEach((_: Shot, index: number) => {
          initialStatuses[index] = { isImageLoading: false, isVideoLoading: false };
        });
        setMediaStatuses(initialStatuses);
        setIsStoryboardGenerated(true);
      } else {
         throw new Error("AI returned invalid JSON format.");
      }

    } catch (e) {
        const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
        setError(`Failed to generate storyboard: ${errorMessage}`);
    } finally {
        setIsGeneratingScript(false);
    }
  }, [scriptContent, characterSheets]);

  const updateMediaStatus = (index: number, newStatus: Partial<MediaStatus>) => {
    setMediaStatuses(prev => ({
      ...prev,
      [index]: {
        ...prev[index],
        ...newStatus,
      }
    }));
  };

  const handleGenerateImage = useCallback(async (shotIndex: number) => {
    if (mediaStatuses[shotIndex]?.isImageLoading || mediaStatuses[shotIndex]?.imageUrl) return;
    
    updateMediaStatus(shotIndex, { isImageLoading: true, imageError: undefined });
    
    try {
      const url = await generateImageForShot(storyboard[shotIndex]);
      updateMediaStatus(shotIndex, { imageUrl: url, isImageLoading: false });
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      updateMediaStatus(shotIndex, { imageError: errorMessage, isImageLoading: false });
    }
  }, [storyboard, mediaStatuses]);

  const handleGenerateVideo = useCallback(async (shotIndex: number) => {
    if (mediaStatuses[shotIndex]?.isVideoLoading || mediaStatuses[shotIndex]?.videoUrl) return;

    updateMediaStatus(shotIndex, { isVideoLoading: true, videoError: undefined, videoProgress: 'Initializing...'});

    const onProgress = (message: string) => {
      updateMediaStatus(shotIndex, { videoProgress: message });
    };

    try {
      const url = await generateVideoForShot(storyboard[shotIndex], onProgress);
      updateMediaStatus(shotIndex, { videoUrl: url, isVideoLoading: false, videoProgress: '' });
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : 'An unknown error occurred.';
      updateMediaStatus(shotIndex, { videoError: errorMessage, isVideoLoading: false, videoProgress: '' });
    }
  }, [storyboard, mediaStatuses]);

  const handleGenerateAllImages = async () => {
    setIsProcessingAll(true);
    for (let i = 0; i < storyboard.length; i++) {
        if (!mediaStatuses[i].imageUrl) {
            setGlobalStatus(`Generating image ${i + 1} of ${storyboard.length}...`);
            await handleGenerateImage(i);
        }
    }
    setGlobalStatus('');
    setIsProcessingAll(false);
  };

  const handleGenerateAllVideos = async () => {
    setIsProcessingAll(true);
    for (let i = 0; i < storyboard.length; i++) {
        if (!mediaStatuses[i].videoUrl) {
            setGlobalStatus(`Generating video ${i + 1} of ${storyboard.length}...`);
            await handleGenerateVideo(i);
        }
    }
    setGlobalStatus('');
    setIsProcessingAll(false);
  };
  
  return (
    <div className="min-h-screen p-4 sm:p-6 lg:p-8 space-y-8">
      <header className="text-center">
        <h1 className="text-4xl sm:text-5xl font-black uppercase text-pink-600 tracking-wider">
          AI Storyboard Generator
        </h1>
        <p className="mt-2 text-gray-600">
          From character concept to cinematic sequence, all in one place.
        </p>
      </header>
      
      <main className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Panel: Controls */}
        <div className="lg:col-span-1 bg-white border-2 border-black shadow-[8px_8px_0px_#000] p-6 flex flex-col h-[calc(100vh-12rem)] space-y-6">
            <div className='flex-grow flex flex-col space-y-6 overflow-y-auto pr-2'>
                {/* Step 1: Script */}
                <div className="flex flex-col h-1/3">
                    <h2 className="text-2xl font-bold mb-4 pb-2 uppercase text-pink-600 border-b-2 border-black flex items-center gap-2">
                        <span className="bg-pink-500 text-white font-black text-xl rounded-full w-8 h-8 flex items-center justify-center">1</span>
                        {isStoryboardGenerated ? 'Generated Script (JSON)' : 'Write Your Story'}
                    </h2>
                    <textarea
                        className="w-full flex-grow bg-white text-gray-900 p-4 resize-none border-2 border-black focus:outline-none focus:border-pink-500 font-mono text-sm"
                        value={scriptContent}
                        onChange={(e) => setScriptContent(e.target.value)}
                        placeholder={isStoryboardGenerated ? "Edit the generated JSON here..." : "Describe your story here..."}
                    />
                </div>
                
                {/* Step 2: Characters */}
                <div>
                    <h2 className="text-2xl font-bold mb-4 pb-2 uppercase text-pink-600 border-b-2 border-black flex items-center gap-2">
                        <span className="bg-pink-500 text-white font-black text-xl rounded-full w-8 h-8 flex items-center justify-center">2</span>
                        Generate Characters
                    </h2>
                    <p className="text-gray-600 mb-4 text-sm">The AI will analyze your script to extract characters, create descriptions, and generate portraits.</p>
                    <button
                        onClick={handleGenerateCharacterSheets}
                        disabled={!scriptContent.trim() || isGeneratingCharacters}
                        className="w-full bg-pink-500 text-white font-bold py-3 px-4 border-2 border-black shadow-[4px_4px_0px_#000] transition-all duration-150 ease-in-out hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:translate-x-1 active:translate-y-1 active:shadow-none disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                        {isGeneratingCharacters ? <><SpinnerIcon className="w-5 h-5 mr-2" /> Generating...</> : 'Generate Character Sheets from Script'}
                    </button>
                    {characterGenerationError && <p className="mt-4 text-red-700 bg-red-100 p-3 border border-red-400">{characterGenerationError}</p>}
                    <div className="mt-4 bg-gray-800 p-4 border-2 border-black min-h-[150px] flex items-center">
                        {characterSheets.length > 0 ? (
                            <div className="w-full overflow-x-auto">
                                <div className="flex flex-nowrap gap-4">
                                    {characterSheets.map(char => <CharacterCard key={char.name} character={char} />)}
                                </div>
                            </div>
                        ) : (
                            <div className="w-full text-center text-gray-500">
                                {isGeneratingCharacters ? <SpinnerIcon className="mx-auto" /> : 'Your generated character cast will appear here.'}
                            </div>
                        )}
                    </div>
                </div>

                {/* Step 3: Storyboard */}
                <div className='pt-4 border-t-2 border-black'>
                     <h2 className="text-2xl font-bold mb-4 pb-2 uppercase text-pink-600 border-b-2 border-black flex items-center gap-2">
                        <span className="bg-pink-500 text-white font-black text-xl rounded-full w-8 h-8 flex items-center justify-center">3</span>
                        Generate Storyboard
                    </h2>
                    <p className="text-gray-600 mb-4 text-sm">Using your script and character sheets, the AI will generate the full storyboard.</p>
                    <button
                        onClick={isStoryboardGenerated ? handleUpdateStoryboard : handleGenerateFromScript}
                        disabled={!scriptContent.trim() || isGeneratingScript || characterSheets.length === 0}
                        className="w-full bg-pink-500 text-white font-bold py-3 px-4 border-2 border-black shadow-[4px_4px_0px_#000] transition-all duration-150 ease-in-out hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:translate-x-1 active:translate-y-1 active:shadow-none disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                        {isGeneratingScript ? (
                        <><SpinnerIcon className="w-5 h-5 mr-2" /> Generating...</>
                        ) : isStoryboardGenerated ? (
                        'Update Storyboard from JSON'
                        ) : (
                        'Generate Storyboard'
                        )}
                    </button>
                    {characterSheets.length === 0 && <p className="mt-2 text-sm text-gray-500">Note: Please generate character sheets in Step 2 first.</p>}
                    {error && <p className="mt-4 text-red-700 bg-red-100 p-3 border border-red-400">{error}</p>}
                </div>
            </div>
        </div>

        {/* Right Panel: Visual Storyboard */}
        <div className="lg:col-span-2 bg-white border-2 border-black shadow-[8px_8px_0px_#000] h-[calc(100vh-12rem)] flex flex-col">
          <div className="flex justify-between items-center p-6 border-b-2 border-black">
            <h2 className="text-2xl font-bold uppercase text-pink-600">Visual Storyboard</h2>
            {storyboard.length > 0 && (
                <div className="flex gap-2">
                    <button onClick={handleGenerateAllImages} disabled={isProcessingAll} className="bg-pink-500 text-white text-sm font-bold py-2 px-3 border-2 border-black shadow-[4px_4px_0px_#000] transition-all duration-150 ease-in-out hover:shadow-none hover:translate-x-1 hover:translate-y-1 disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0">
                        Generate All Images
                    </button>
                     <button onClick={handleGenerateAllVideos} disabled={isProcessingAll} className="bg-pink-500 text-white text-sm font-bold py-2 px-3 border-2 border-black shadow-[4px_4px_0px_#000] transition-all duration-150 ease-in-out hover:shadow-none hover:translate-x-1 hover:translate-y-1 disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0">
                        Generate All Videos
                    </button>
                </div>
            )}
          </div>
           {isProcessingAll && <p className="text-center text-pink-600 my-2 px-6">{globalStatus}</p>}
          <div className="flex-grow bg-gray-800 p-4 overflow-hidden">
             {storyboard.length > 0 ? (
                <div className="h-full overflow-x-auto overflow-y-hidden">
                    <div className="flex flex-nowrap gap-6 h-full items-center">
                        {storyboard.map((shot, index) => (
                        <ShotCard 
                            key={index} 
                            shot={shot} 
                            shotNumber={index + 1}
                            status={mediaStatuses[index]}
                            onGenerateImage={() => handleGenerateImage(index)}
                            onGenerateVideo={() => handleGenerateVideo(index)}
                        />
                        ))}
                    </div>
                </div>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-500">
                <p>Your generated film roll will appear here.</p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
