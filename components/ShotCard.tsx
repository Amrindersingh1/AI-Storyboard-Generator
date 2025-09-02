import React, { useState } from 'react';
import type { Shot } from '../types';
import { SpinnerIcon } from './icons/SpinnerIcon';
import { VideoIcon } from './icons/VideoIcon';
import { ImageIcon } from './icons/ImageIcon';
import { ErrorIcon } from './icons/ErrorIcon';

type MediaStatus = {
  imageUrl?: string;
  videoUrl?: string;
  isImageLoading: boolean;
  isVideoLoading: boolean;
  imageError?: string;
  videoError?: string;
  videoProgress?: string;
};

interface ShotCardProps {
  shot: Shot;
  shotNumber: number;
  status: MediaStatus;
  onGenerateImage: () => void;
  onGenerateVideo: () => void;
}

const DetailItem: React.FC<{ label: string; value?: string }> = ({ label, value }) => (
    value ? <div><strong className="font-semibold text-pink-700">{label}:</strong> {value}</div> : null
);

const NeuButton: React.FC<{ onClick: () => void; disabled: boolean; children: React.ReactNode }> = ({ onClick, disabled, children }) => (
    <button 
      onClick={onClick} 
      disabled={disabled}
      className="z-10 bg-pink-500 text-white font-bold py-2 px-4 border-2 border-black shadow-[4px_4px_0px_#000] transition-all duration-150 ease-in-out hover:shadow-none hover:translate-x-1 hover:translate-y-1 active:translate-x-1 active:translate-y-1 active:shadow-none disabled:bg-gray-300 disabled:text-gray-500 disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0 disabled:cursor-not-allowed flex items-center gap-2"
    >
      {children}
    </button>
);


export const ShotCard: React.FC<ShotCardProps> = ({ shot, shotNumber, status, onGenerateImage, onGenerateVideo }) => {
  const [isDetailsVisible, setIsDetailsVisible] = useState(false);
  const { imageUrl, videoUrl, isImageLoading, isVideoLoading, imageError, videoError, videoProgress } = status;

  return (
    <div className="flex-shrink-0 w-96 h-full bg-white border-2 border-black shadow-[6px_6px_0px_rgba(0,0,0,1)] flex flex-col">
      {/* Film Frame Image */}
      <div className="aspect-video bg-gray-200 border-b-2 border-black flex items-center justify-center relative">
        {!imageUrl && !isImageLoading && !imageError && (
            <NeuButton onClick={onGenerateImage} disabled={isImageLoading}>
              <ImageIcon /> Generate Image
            </NeuButton>
        )}
        {isImageLoading && <div className="z-10"><SpinnerIcon className="text-pink-500" /></div>}
        {imageError && <div className="p-4 text-center text-red-500 z-10"><ErrorIcon className="mx-auto mb-2" />{imageError}</div>}
        {imageUrl && <img src={imageUrl} alt={`Shot ${shotNumber}`} className="w-full h-full object-cover" />}
      </div>
      
      {/* Shot Info */}
      <div className="p-4 flex-grow flex flex-col overflow-y-auto text-sm text-gray-700">
        <h3 className="text-lg font-bold text-pink-600 uppercase">Shot #{shotNumber}</h3>
        {shot.dialogue && (
            <div className="my-3 p-3 bg-pink-50 border-l-4 border-pink-500 italic">
                <p className="font-bold">{shot.dialogue.character}:</p>
                <p>"{shot.dialogue.line}"</p>
            </div>
        )}
        
        <div className="my-2 space-y-1">
          <DetailItem label="Composition" value={shot.shot.composition} />
        </div>

        <button onClick={() => setIsDetailsVisible(!isDetailsVisible)} className="text-pink-600 hover:underline mt-1 text-sm font-semibold self-start">
          {isDetailsVisible ? 'Hide Details' : 'Show More Details'}
        </button>
        
        {isDetailsVisible && (
          <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
            <DetailItem label="Action" value={shot.visual_details.action} />
            <DetailItem label="Tone" value={shot.cinematography.tone} />
            <DetailItem label="Subject" value={shot.subject.description} />
            <DetailItem label="Location" value={`${shot.scene.location} at ${shot.scene.time_of_day}`} />
            <DetailItem label="Lighting" value={shot.cinematography.lighting} />
            <DetailItem label="Camera Motion" value={shot.shot.camera_motion} />
            <DetailItem label="Color Palette" value={shot.color_palette} />
            <DetailItem label="Audio" value={`${shot.audio.ambient} with ${shot.audio.music}`} />
          </div>
        )}

        {/* Video Element at the bottom */}
        <div className="mt-auto pt-4">
            <h4 className="font-bold text-gray-600 mb-2">Video Asset</h4>
             <div className="aspect-video bg-gray-100 border-2 border-black flex items-center justify-center relative">
                {!videoUrl && !isVideoLoading && !videoError && (
                    <NeuButton onClick={onGenerateVideo} disabled={isVideoLoading}>
                        <VideoIcon /> Generate Video
                    </NeuButton>
                )}
                {isVideoLoading && <div className="text-center z-10"><SpinnerIcon className="text-pink-500" /><p className="mt-2 text-sm text-pink-600 font-mono">{videoProgress}</p></div>}
                {videoError && <div className="p-4 text-center text-red-500 z-10"><ErrorIcon className="mx-auto mb-2" />{videoError}</div>}
                {videoUrl && <video src={videoUrl} controls className="w-full h-full object-cover" />}
            </div>
        </div>
      </div>
    </div>
  );
};