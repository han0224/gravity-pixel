import { Pipette } from "lucide-react";

interface ColorSidebarProps {
  selectedColor: string;
  onColorChange: (color: string) => void;
  colors: readonly string[];
}

const ColorSidebar = ({
  selectedColor,
  onColorChange,
  colors,
}: ColorSidebarProps) => {
  return (
    <aside className="w-20 flex-shrink-0 flex flex-col gap-4">
      <div className="bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-3">
        {/* Current Color */}
        <div className="mb-3">
          <p className="text-[10px] uppercase tracking-wider text-slate-500 mb-2 text-center">
            Color
          </p>
          <div
            className="w-full aspect-square rounded-xl border-2 border-slate-600 shadow-lg"
            style={{ backgroundColor: selectedColor }}
          />
        </div>

        {/* Divider */}
        <div className="h-px bg-slate-700/50 my-3" />

        {/* Color Grid */}
        <div className="grid grid-cols-2 gap-1.5">
          {colors.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={`w-full aspect-square rounded-lg transition-all duration-150 hover:scale-110 ${
                selectedColor === color
                  ? "ring-2 ring-yellow-400 ring-offset-2 ring-offset-slate-900"
                  : "hover:ring-1 hover:ring-slate-500"
              }`}
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>

        {/* Divider */}
        <div className="h-px bg-slate-700/50 my-3" />

        {/* Pipette */}
        <button className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-800/50 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-all duration-200 text-xs">
          <Pipette className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
};

export default ColorSidebar;
