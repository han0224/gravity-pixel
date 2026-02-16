import { Play, Pause } from "lucide-react";
import { GRID_SIZE, PIXEL_SIZE } from "../constants";

interface CanvasAreaProps {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  containerRef?: React.RefObject<HTMLDivElement | null>;
  isPlaying: boolean;
  onPlayPause: () => void;
  onMouseDown: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseMove: (e: React.MouseEvent<HTMLCanvasElement>) => void;
  onMouseUp: () => void;
  onMouseLeave: () => void;
  cursorPos: { x: number; y: number };
}

const CanvasArea = ({
  canvasRef,
  containerRef,
  isPlaying,
  onPlayPause,
  onMouseDown,
  onMouseMove,
  onMouseUp,
  onMouseLeave,
}: CanvasAreaProps) => {
  return (
    <div className="flex-1 flex items-center justify-center min-h-0">
      <div className="relative" id="canvas-area">
        {/* Glow Effect */}
        <div className="absolute -inset-1 bg-gradient-to-r from-yellow-400/30 via-cyan-400/30 to-yellow-400/30 rounded-2xl blur-xl opacity-60" />
        <div className="absolute -inset-0.5 bg-gradient-to-r from-yellow-400/50 via-cyan-400/50 to-yellow-400/50 rounded-2xl blur-sm" />

        {/* Canvas Container */}
        <div
          ref={containerRef}
          className="relative bg-slate-900 rounded-2xl overflow-hidden border border-slate-700/50"
        >
          {/* Canvas Header */}
          <div className="flex items-center justify-between px-4 py-2 bg-slate-800/30 border-b border-slate-700/30">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isPlaying ? "bg-green-400 animate-pulse" : "bg-slate-500"
                }`}
              />
              <span className="text-xs text-slate-400">
                {isPlaying ? "Simulating" : "Paused"}
              </span>
            </div>
            <button
              onClick={onPlayPause}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${
                isPlaying
                  ? "bg-yellow-400/10 text-yellow-400 hover:bg-yellow-400/20"
                  : "bg-slate-700/50 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3" />
                  Pause
                </>
              ) : (
                <>
                  <Play className="w-3 h-3" />
                  Play
                </>
              )}
            </button>
          </div>

          {/* Canvas */}
          <div
            className="relative bg-slate-950"
            style={{
              width: GRID_SIZE * PIXEL_SIZE,
              height: GRID_SIZE * PIXEL_SIZE,
            }}
          >
            <canvas
              ref={canvasRef}
              className="w-full h-full cursor-crosshair"
              style={{
                width: GRID_SIZE * PIXEL_SIZE,
                height: GRID_SIZE * PIXEL_SIZE,
              }}
              onMouseDown={onMouseDown}
              onMouseMove={onMouseMove}
              onMouseUp={onMouseUp}
              onMouseLeave={onMouseLeave}
            />
            {/* Grid Pattern Overlay */}
            <div
              className="absolute inset-0 pointer-events-none opacity-10"
              style={{
                backgroundImage: `
                  linear-gradient(to right, rgba(148, 163, 184, 0.3) 1px, transparent 1px),
                  linear-gradient(to bottom, rgba(148, 163, 184, 0.3) 1px, transparent 1px)
                `,
                backgroundSize: `${PIXEL_SIZE}px ${PIXEL_SIZE}px`,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default CanvasArea;
