interface ControlPanelProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
}

const ControlPanel = ({ isPlaying, onPlayPause, onReset }: ControlPanelProps) => {
  return (
    <div className="flex gap-2 justify-center">
      <button
        onClick={onPlayPause}
        className={`px-6 py-2 rounded font-semibold transition-colors ${
          isPlaying
            ? 'bg-green-600 text-white hover:bg-green-700'
            : 'bg-blue-600 text-white hover:bg-blue-700'
        }`}
      >
        {isPlaying ? 'Pause' : 'Play'}
      </button>
      <button
        onClick={onReset}
        className="px-6 py-2 rounded font-semibold bg-red-600 text-white hover:bg-red-700 transition-colors"
      >
        Reset
      </button>
    </div>
  );
};

export default ControlPanel;
