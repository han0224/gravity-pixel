import type { BrushType } from "../types";
import { GRID_SIZE } from "../constants";

interface StatusBarProps {
  activeTool: BrushType;
  cursorPos: { x: number; y: number };
  pixelCount?: number;
  recordingTime?: number;
  isRecording?: boolean;
}

const StatusBar = ({
  activeTool,
  cursorPos,
  pixelCount = 0,
  recordingTime = 0,
  isRecording = false,
}: StatusBarProps) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <footer className="px-6 py-3 border-t border-slate-800/50 bg-slate-900/50 backdrop-blur-sm flex-shrink-0">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="text-slate-600">Tool:</span>
            <span className="text-slate-300 capitalize">{activeTool}</span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-slate-600">Position:</span>
            <span className="text-slate-300 font-mono">
              {cursorPos.x}, {cursorPos.y}
            </span>
          </span>
          {isRecording && (
            <span className="flex items-center gap-1.5">
              <span className="text-red-500 animate-pulse">●</span>
              <span className="text-red-400 font-mono">
                {formatTime(recordingTime)} / {formatTime(600)}
              </span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span className="text-slate-600">Pixels:</span>
            <span className="text-slate-300 font-mono">
              {pixelCount.toLocaleString()}
            </span>
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-slate-600">Canvas:</span>
            <span className="text-slate-300 font-mono">{GRID_SIZE} x {GRID_SIZE}</span>
          </span>
        </div>
      </div>
    </footer>
  );
};

export default StatusBar;
