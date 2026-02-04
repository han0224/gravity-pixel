import type { BrushType, Tool } from "../types";

interface ToolbarProps {
  activeTool: BrushType;
  onToolChange: (tool: BrushType) => void;
  tools: Tool[];
}

const Toolbar = ({ activeTool, onToolChange, tools }: ToolbarProps) => {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-auto">
      <div className="bg-slate-900/90 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-2 shadow-2xl shadow-black/50">
        <div className="flex items-center gap-1">
          {tools.map((tool, index) => {
            const Icon = tool.icon;
            const isActive = activeTool === tool.id;

            return (
              <div key={tool.id} className="flex items-center">
                {index > 0 && (
                  <div className="w-px h-8 bg-slate-700/50 mx-1" />
                )}
                <button
                  onClick={() => onToolChange(tool.id)}
                  className={`group relative flex flex-col items-center justify-center w-14 h-14 rounded-xl transition-all duration-200 ${
                    isActive
                      ? "bg-yellow-400/10 text-yellow-400 shadow-lg shadow-yellow-400/20"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-800/50"
                  }`}
                  title={`${tool.label} (${tool.shortcut})`}
                >
                  {isActive && (
                    <div className="absolute inset-0 rounded-xl ring-1 ring-yellow-400/50" />
                  )}
                  <Icon size={20} />
                  <span className="text-[10px] mt-0.5 opacity-60 group-hover:opacity-100">
                    {tool.shortcut}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Toolbar;
