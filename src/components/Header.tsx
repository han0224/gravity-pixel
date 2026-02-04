import { Sparkles, Undo2, Redo2, RotateCcw } from "lucide-react";

interface HeaderProps {
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const Header = ({ onUndo, onRedo, onReset, canUndo, canRedo }: HeaderProps) => {
  return (
    <header className="flex items-center justify-between px-6 py-4 border-b border-slate-800/50 bg-slate-900/50 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <div className="relative">
          <div className="absolute inset-0 bg-yellow-400/20 blur-xl rounded-full" />
          <Sparkles className="w-7 h-7 text-yellow-400 relative" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-100">
            Gravity Pixel
          </h1>
          <p className="text-xs text-slate-500">Physics-based pixel art</p>
        </div>
      </div>

      <div className="flex items-center gap-1">
        <button
          onClick={onUndo}
          disabled={!canUndo}
          className="p-2.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          title="Undo (Cmd+Z)"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          onClick={onRedo}
          disabled={!canRedo}
          className="p-2.5 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
          title="Redo (Cmd+Shift+Z)"
        >
          <Redo2 className="w-4 h-4" />
        </button>
        <div className="w-px h-6 bg-slate-800 mx-2" />
        <button
          onClick={onReset}
          className="p-2.5 rounded-xl text-slate-400 hover:text-red-400 hover:bg-red-400/10 transition-all duration-200"
          title="Reset Canvas"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
};

export default Header;
