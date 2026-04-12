interface ScoreCardProps {
  title: string;
  score: string | number;
  classification?: string;
  backgroundColor: string;
  isColumn?: boolean;
}

export function ScoreCard({ title, score, classification, backgroundColor, isColumn = true }: ScoreCardProps) {
  return (
    <div
      className="rounded-lg p-4 text-white shadow-md border"
      style={{
        backgroundColor,
        borderColor: backgroundColor,
      }}
    >
      {isColumn ? (
        // Column layout
        <div className="flex flex-col items-center gap-2">
          <h3 className="font-semibold text-sm text-center">{title}</h3>
          <p className="font-bold text-2xl">{score}</p>
          {classification && <p className="text-xs text-center opacity-90">{classification}</p>}
        </div>
      ) : (
        // Row layout
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-semibold flex-1">{title}</h3>
          <div className="text-right">
            <p className="font-bold text-2xl">{score}</p>
            {classification && <p className="text-xs opacity-90">{classification}</p>}
          </div>
        </div>
      )}
    </div>
  );
}

// Helper functions to get colors based on scores (matching mobile app logic)

export function getDASS21Color(subscale: 'depression' | 'anxiety' | 'stress', score: number): string {
  const colorMap: Record<string, Record<string, string>> = {
    depression: {
      normal: '#49AF3F', // 0-9
      mild: '#EBCB4B', // 10-13
      moderate: '#FFA500', // 14-20
      severe: '#E76565', // 21-27
      extremelySevere: '#C73030', // 28+
    },
    anxiety: {
      normal: '#49AF3F', // 0-7
      mild: '#EBCB4B', // 8-9
      moderate: '#FFA500', // 10-14
      severe: '#E76565', // 15-19
      extremelySevere: '#C73030', // 20+
    },
    stress: {
      normal: '#49AF3F', // 0-14
      mild: '#EBCB4B', // 15-18
      moderate: '#FFA500', // 19-25
      severe: '#E76565', // 26-33
      extremelySevere: '#C73030', // 34+
    },
  };

  const ranges = colorMap[subscale];
  if (!ranges) return '#B9B9B9';

  if (subscale === 'depression') {
    if (score <= 9) return ranges.normal;
    if (score <= 13) return ranges.mild;
    if (score <= 20) return ranges.moderate;
    if (score <= 27) return ranges.severe;
    return ranges.extremelySevere;
  } else if (subscale === 'anxiety') {
    if (score <= 7) return ranges.normal;
    if (score <= 9) return ranges.mild;
    if (score <= 14) return ranges.moderate;
    if (score <= 19) return ranges.severe;
    return ranges.extremelySevere;
  } else if (subscale === 'stress') {
    if (score <= 14) return ranges.normal;
    if (score <= 18) return ranges.mild;
    if (score <= 25) return ranges.moderate;
    if (score <= 33) return ranges.severe;
    return ranges.extremelySevere;
  }

  return '#B9B9B9';
}

export function interpolateColor(min: string, max: string, t: number): string {
  // Convert hex to RGB
  const minRGB = hexToRGB(min);
  const maxRGB = hexToRGB(max);

  const r = Math.round(minRGB.r + (maxRGB.r - minRGB.r) * t);
  const g = Math.round(minRGB.g + (maxRGB.g - minRGB.g) * t);
  const b = Math.round(minRGB.b + (maxRGB.b - minRGB.b) * t);

  return `rgb(${r}, ${g}, ${b})`;
}

function hexToRGB(hex: string): { r: number; g: number; b: number } {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16),
      }
    : { r: 0, g: 0, b: 0 };
}

export function getMAASColor(score: number): string {
  const minColor = '#C73030';
  const maxColor = '#39BA2D';
  const t = Math.max(0, Math.min(1, (score - 1) / 5));
  return interpolateColor(minColor, maxColor, t);
}

export function getPWS18Color(score: number): string {
  const minColor = '#C73030';
  const maxColor = '#39BA2D';
  const t = Math.max(0, Math.min(1, (score - 1) / 5));
  return interpolateColor(minColor, maxColor, t);
}

export function getDASS21Classification(subscale: 'depression' | 'anxiety' | 'stress', score: number): string {
  if (subscale === 'depression') {
    if (score <= 9) return 'Normal';
    if (score <= 13) return 'Mild';
    if (score <= 20) return 'Moderate';
    if (score <= 27) return 'Severe';
    return 'Extremely Severe';
  } else if (subscale === 'anxiety') {
    if (score <= 7) return 'Normal';
    if (score <= 9) return 'Mild';
    if (score <= 14) return 'Moderate';
    if (score <= 19) return 'Severe';
    return 'Extremely Severe';
  } else if (subscale === 'stress') {
    if (score <= 14) return 'Normal';
    if (score <= 18) return 'Mild';
    if (score <= 25) return 'Moderate';
    if (score <= 33) return 'Severe';
    return 'Extremely Severe';
  }
  return 'Unknown';
}
