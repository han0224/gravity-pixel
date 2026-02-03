import type { BrushType } from '../types';

interface BrushSelectorProps {
  brushType: BrushType;
  onBrushChange: (brush: BrushType) => void;
}

const BrushSelector = ({ brushType, onBrushChange }: BrushSelectorProps) => {
  const brushes: { type: BrushType; label: string }[] = [
    { type: 'sand', label: 'Sand' },
    { type: 'wall', label: 'Wall' },
    { type: 'eraser', label: 'Eraser' },
    { type: 'bucket', label: 'Bucket' },
  ];

  const getButtonStyles = (brush: BrushType) => {
    const baseStyles = 'px-4 py-2 rounded font-semibold transition-colors';
    
    if (brushType === brush) {
      switch (brush) {
        case 'sand':
          return `${baseStyles} bg-amber-600 text-white`;
        case 'wall':
          return `${baseStyles} bg-gray-600 text-white`;
        case 'eraser':
          return `${baseStyles} bg-red-600 text-white`;
        case 'bucket':
          return `${baseStyles} bg-blue-600 text-white`;
      }
    }
    
    return `${baseStyles} bg-gray-700 text-gray-300 hover:bg-gray-600`;
  };

  return (
    <div className="flex gap-2 justify-center">
      {brushes.map((brush) => (
        <button
          key={brush.type}
          onClick={() => onBrushChange(brush.type)}
          className={getButtonStyles(brush.type)}
        >
          {brush.label}
        </button>
      ))}
    </div>
  );
};

export default BrushSelector;
