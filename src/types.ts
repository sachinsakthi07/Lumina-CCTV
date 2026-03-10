export interface Camera {
  id: string;
  name: string;
  url: string;
  type: 'webcam' | 'rtsp' | 'file';
  status: 'online' | 'offline';
  enabled: boolean;
  enhancementMode: 'auto' | 'manual' | 'off';
  settings: {
    gamma: number;
    clahe: boolean;
    noiseReduction: boolean;
    sharpen: boolean;
  };
}

export interface FrameAnalysis {
  brightness: number;
  contrast: number;
  noise: number;
  classification: 'normal' | 'low-light' | 'low-contrast' | 'noisy';
  histogram: { bin: number; value: number }[];
}

export interface SecurityEvent {
  id: string;
  cameraId: string;
  timestamp: number;
  type: 'motion' | 'low-visibility';
  thumbnail: string;
  description: string;
}
