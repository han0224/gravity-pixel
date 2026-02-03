import { DEFAULT_COLORS } from "../constants";

interface ColorPickerProps {
  selectedColor: string;
  onColorChange: (color: string) => void;
}

const ColorPicker = ({ selectedColor, onColorChange }: ColorPickerProps) => {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-white text-sm font-semibold">Color</label>
      <div className="flex items-center gap-3">
        {/* 색상 입력 필드 */}
        <input
          type="color"
          value={selectedColor}
          onChange={(e) => onColorChange(e.target.value)}
          className="w-12 h-12 rounded border-2 border-gray-600 cursor-pointer"
        />

        {/* 팔레트 버튼들 */}
        <div className="flex gap-2">
          {DEFAULT_COLORS.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={`w-10 h-10 rounded border-2 transition-all ${
                selectedColor === color
                  ? "border-white scale-110"
                  : "border-gray-600 hover:border-gray-400"
              }`}
              style={{ backgroundColor: color }}
              title={color}
            />
          ))}
        </div>
      </div>
    </div>
  );
};

export default ColorPicker;
