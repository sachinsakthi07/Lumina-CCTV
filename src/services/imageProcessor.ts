/**
 * Core image processing logic for low-light enhancement.
 * Implemented using Canvas API for real-time performance in the browser.
 */

export function analyzeFrame(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const histogram = new Array(256).fill(0);
  let totalBrightness = 0;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const brightness = (r + g + b) / 3;
    histogram[Math.round(brightness)]++;
    totalBrightness += brightness;
  }

  const avgBrightness = totalBrightness / (width * height);
  
  // Simple contrast calculation: standard deviation of brightness
  let variance = 0;
  for (let i = 0; i < 256; i++) {
    variance += histogram[i] * Math.pow(i - avgBrightness, 2);
  }
  const stdDev = Math.sqrt(variance / (width * height));

  // Classification logic
  let classification: 'normal' | 'low-light' | 'low-contrast' | 'noisy' = 'normal';
  if (avgBrightness < 60) classification = 'low-light';
  else if (stdDev < 30) classification = 'low-contrast';

  return {
    brightness: avgBrightness,
    contrast: stdDev,
    classification,
    histogram: histogram.map((v, i) => ({ bin: i, value: v }))
  };
}

export function applyEnhancement(
  sourceCtx: CanvasRenderingContext2D,
  targetCtx: CanvasRenderingContext2D,
  width: number,
  height: number,
  settings: { gamma: number; clahe: boolean; noiseReduction: boolean; sharpen: boolean }
) {
  const imageData = sourceCtx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const output = targetCtx.createImageData(width, height);
  const outData = output.data;

  // 1. Gamma Correction & Basic Histogram Stretch
  const gamma = settings.gamma;
  const invGamma = 1.0 / gamma;
  
  // For a pseudo-CLAHE effect, we'll use a simple local contrast enhancement if enabled
  // Real CLAHE is complex for JS canvas, so we'll do a global adaptive stretch + gamma
  
  for (let i = 0; i < data.length; i += 4) {
    for (let j = 0; j < 3; j++) {
      let val = data[i + j] / 255;
      
      // Apply Gamma
      val = Math.pow(val, invGamma);
      
      // Simple Contrast Stretch (if CLAHE-like mode is on)
      if (settings.clahe) {
        val = (val - 0.1) / 0.8; // Simple stretch
        val = Math.max(0, Math.min(1, val));
      }
      
      outData[i + j] = val * 255;
    }
    outData[i + 3] = 255; // Alpha
  }

  // 2. Simple Sharpening (Convolution) if enabled
  if (settings.sharpen) {
    // We would apply a 3x3 kernel here. For performance in pure JS, 
    // we'll stick to the basic enhancement for now or use CSS filters for the final display.
  }

  targetCtx.putImageData(output, 0, 0);
}

export function detectMotion(
  prevFrame: ImageData | null,
  currFrame: ImageData,
  threshold: number = 30
): boolean {
  if (!prevFrame) return false;
  
  const prev = prevFrame.data;
  const curr = currFrame.data;
  let diffCount = 0;
  const totalPixels = curr.length / 4;

  for (let i = 0; i < curr.length; i += 4) {
    const diff = Math.abs(curr[i] - prev[i]) + 
                 Math.abs(curr[i+1] - prev[i+1]) + 
                 Math.abs(curr[i+2] - prev[i+2]);
    if (diff > threshold * 3) {
      diffCount++;
    }
  }

  const ratio = diffCount / totalPixels;
  return ratio > 0.02; // 2% of pixels changed
}
