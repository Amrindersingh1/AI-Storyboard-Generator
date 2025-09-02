import React from 'react';
import type { CharacterSheet } from '../types';

interface CharacterCardProps {
    character: CharacterSheet;
}

export const CharacterCard: React.FC<CharacterCardProps> = ({ character }) => {
    return (
        <div className="flex-shrink-0 w-64 bg-white border-2 border-black flex flex-col">
            <div className="aspect-square bg-gray-200 border-b-2 border-black">
                <img src={character.imageUrl} alt={character.name} className="w-full h-full object-cover" />
            </div>
            <div className="p-3 flex-grow">
                <h3 className="text-lg font-bold text-pink-600">{character.name}</h3>
                <p className="text-sm text-gray-600 mt-1">{character.description}</p>
            </div>
        </div>
    );
};
