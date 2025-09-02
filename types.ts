export interface ShotDetails {
  composition: string;
  camera_motion: string;
  frame_rate: string;
  film_grain?: string;
}

export interface Subject {
  description: string;
  wardrobe: string;
}

export interface Scene {
  location: string;
  time_of_day: string;
  environment: string;
}

export interface VisualDetails {
  action: string;
  props: string;
}

export interface Cinematography {
  lighting: string;
  tone: string;
}

export interface Audio {
  ambient: string;
  music: string;
}

export interface Dialogue {
  character: string;
  line: string;
  subtitles: boolean;
}

export interface Shot {
  shot: ShotDetails;
  subject: Subject;
  scene: Scene;
  visual_details: VisualDetails;
  cinematography: Cinematography;
  audio: Audio;
  color_palette: string;
  dialogue?: Dialogue;
}

export interface Storyboard {
  storyboard: Shot[];
}

export interface CharacterSheet {
  name: string;
  description: string;
  imageUrl: string;
}