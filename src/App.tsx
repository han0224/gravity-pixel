import { useState, useRef, useEffect, useCallback } from "react";
import {
  Undo,
  Redo,
  Play,
  Pause,
  RefreshCw,
  Eraser,
  PaintBucket,
  MousePointer2,
  Square,
} from "lucide-react";
import {
  GRID_SIZE,
  PIXEL_SIZE,
  DEFAULT_COLOR,
  DEFAULT_COLORS,
} from "./constants";
import type { BrushType, Cell } from "./types";

const MAX_HISTORY = 20;

// 색상 유틸리티 함수
const hexToRgb = (hex: string): [number, number, number] | null => {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [
        parseInt(result[1], 16),
        parseInt(result[2], 16),
        parseInt(result[3], 16),
      ]
    : null;
};

const rgbToHex = (r: number, g: number, b: number): string => {
  return `#${[r, g, b]
    .map((x) => {
      const hex = Math.round(x).toString(16);
      return hex.length === 1 ? `0${hex}` : hex;
    })
    .join("")}`;
};

const darkenColor = (color: string, percent: number): string => {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  const [r, g, b] = rgb.map((c) => Math.max(0, c * (1 - percent / 100)));
  return rgbToHex(r, g, b);
};

const lightenColor = (color: string, percent: number): string => {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  const [r, g, b] = rgb.map((c) =>
    Math.min(255, c + (255 - c) * (percent / 100))
  );
  return rgbToHex(r, g, b);
};

function App() {
  // 상태 관리
  const [brushType, setBrushType] = useState<BrushType>("sand");
  const [isPlaying, setIsPlaying] = useState(false);
  const [selectedColor, setSelectedColor] = useState<string>(DEFAULT_COLOR);
  const [lastFillType, setLastFillType] = useState<"sand" | "wall">("sand");
  const [isDrawing, setIsDrawing] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<Cell[][]>([]);
  const animationFrameIdRef = useRef<number | null>(null);
  const historyStackRef = useRef<Cell[][][]>([]);
  const historyIndexRef = useRef<number>(-1);

  // 그리드 초기화
  const initializeGrid = useCallback(() => {
    const grid: Cell[][] = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      grid[y] = [];
      for (let x = 0; x < GRID_SIZE; x++) {
        grid[y][x] = { type: "EMPTY", color: "#000000" };
      }
    }
    gridRef.current = grid;
    historyStackRef.current = [];
    historyIndexRef.current = -1;
  }, []);

  // Canvas 렌더링 함수
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const grid = gridRef.current;

    if (!grid || grid.length === 0 || !grid[0]) return;

    // 캔버스 클리어
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // 그리드 렌더링
    for (let y = 0; y < GRID_SIZE; y++) {
      if (!grid[y]) continue;
      for (let x = 0; x < GRID_SIZE; x++) {
        const cell = grid[y][x];
        const pixelX = x * PIXEL_SIZE;
        const pixelY = y * PIXEL_SIZE;

        if (cell.type === "SAND") {
          // Sand 렌더링 (약간의 입자감)
          ctx.fillStyle = cell.color;
          ctx.globalAlpha = 0.98; // 약간의 투명도로 입자감 추가
          ctx.fillRect(pixelX, pixelY, PIXEL_SIZE, PIXEL_SIZE);
          ctx.globalAlpha = 1.0;
        } else if (cell.type === "WALL") {
          // Wall 렌더링 (테두리 효과로 벽돌/타일 느낌)
          ctx.fillStyle = cell.color;
          ctx.fillRect(pixelX, pixelY, PIXEL_SIZE, PIXEL_SIZE);

          // 내부 테두리 그리기 (어두운 색)
          ctx.strokeStyle = darkenColor(cell.color, 30);
          ctx.lineWidth = 1;
          ctx.strokeRect(
            pixelX + 0.5,
            pixelY + 0.5,
            PIXEL_SIZE - 1,
            PIXEL_SIZE - 1
          );

          // 상단/좌측 하이라이트 (밝은 색)
          ctx.strokeStyle = lightenColor(cell.color, 20);
          ctx.beginPath();
          ctx.moveTo(pixelX + 0.5, pixelY + 0.5);
          ctx.lineTo(pixelX + PIXEL_SIZE - 0.5, pixelY + 0.5);
          ctx.moveTo(pixelX + 0.5, pixelY + 0.5);
          ctx.lineTo(pixelX + 0.5, pixelY + PIXEL_SIZE - 0.5);
          ctx.stroke();
        }
      }
    }
  }, []);

  // Falling Sand 물리 엔진
  const updatePhysics = useCallback(() => {
    const grid = gridRef.current;

    if (!grid || grid.length === 0 || !grid[0]) return;

    const newGrid = grid.map((row) => row.map((cell) => ({ ...cell })));

    // 아래에서 위로 스캔 (중복 이동 방지)
    for (let y = GRID_SIZE - 2; y >= 0; y--) {
      if (!grid[y] || !newGrid[y]) continue;
      for (let x = 0; x < GRID_SIZE; x++) {
        if (grid[y][x].type === "SAND" && newGrid[y][x].type === "SAND") {
          // 아래 확인
          if (
            y + 1 < GRID_SIZE &&
            grid[y + 1] &&
            grid[y + 1][x].type === "EMPTY" &&
            newGrid[y + 1] &&
            newGrid[y + 1][x].type === "EMPTY"
          ) {
            newGrid[y + 1][x] = { ...newGrid[y][x] };
            newGrid[y][x] = { type: "EMPTY", color: "#000000" };
          }
          // 좌하단 확인
          else if (
            y + 1 < GRID_SIZE &&
            x - 1 >= 0 &&
            grid[y + 1] &&
            grid[y + 1][x - 1].type === "EMPTY" &&
            newGrid[y + 1] &&
            newGrid[y + 1][x - 1].type === "EMPTY"
          ) {
            newGrid[y + 1][x - 1] = { ...newGrid[y][x] };
            newGrid[y][x] = { type: "EMPTY", color: "#000000" };
          }
          // 우하단 확인
          else if (
            y + 1 < GRID_SIZE &&
            x + 1 < GRID_SIZE &&
            grid[y + 1] &&
            grid[y + 1][x + 1].type === "EMPTY" &&
            newGrid[y + 1] &&
            newGrid[y + 1][x + 1].type === "EMPTY"
          ) {
            newGrid[y + 1][x + 1] = { ...newGrid[y][x] };
            newGrid[y][x] = { type: "EMPTY", color: "#000000" };
          }
        }
      }
    }

    gridRef.current = newGrid;
  }, []);

  // History 관리
  const saveSnapshot = useCallback(() => {
    const grid = gridRef.current;
    if (!grid || grid.length === 0) return;

    const snapshot = grid.map((row) => row.map((cell) => ({ ...cell })));

    // 현재 인덱스 이후의 히스토리 제거 (새로운 작업 시작)
    historyStackRef.current = historyStackRef.current.slice(
      0,
      historyIndexRef.current + 1
    );

    // 새 스냅샷 추가
    historyStackRef.current.push(snapshot);

    // 최대 크기 제한
    if (historyStackRef.current.length > MAX_HISTORY) {
      historyStackRef.current.shift();
    } else {
      historyIndexRef.current = historyStackRef.current.length - 1;
    }
  }, []);

  const handleUndo = useCallback(() => {
    if (historyIndexRef.current > 0) {
      historyIndexRef.current--;
      const snapshot = historyStackRef.current[historyIndexRef.current];
      gridRef.current = snapshot.map((row) => row.map((cell) => ({ ...cell })));
      render();
    }
  }, [render]);

  const handleRedo = useCallback(() => {
    if (historyIndexRef.current < historyStackRef.current.length - 1) {
      historyIndexRef.current++;
      const snapshot = historyStackRef.current[historyIndexRef.current];
      gridRef.current = snapshot.map((row) => row.map((cell) => ({ ...cell })));
      render();
    }
  }, [render]);

  const canUndo = historyIndexRef.current > 0;
  const canRedo = historyIndexRef.current < historyStackRef.current.length - 1;

  // 마우스 좌표를 그리드 좌표로 변환
  const getGridPosition = useCallback(
    (clientX: number, clientY: number): [number, number] | null => {
      const canvas = canvasRef.current;
      if (!canvas) return null;

      const rect = canvas.getBoundingClientRect();
      const x = Math.floor((clientX - rect.left) / PIXEL_SIZE);
      const y = Math.floor((clientY - rect.top) / PIXEL_SIZE);

      if (x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE) {
        return [x, y];
      }
      return null;
    },
    []
  );

  // 픽셀 배치/제거
  const placePixel = useCallback(
    (x: number, y: number, currentBrushType: BrushType, color: string) => {
      const grid = gridRef.current;
      if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return;
      if (!grid || !grid[y]) return;

      if (currentBrushType === "sand") {
        grid[y][x] = { type: "SAND", color };
      } else if (currentBrushType === "wall") {
        grid[y][x] = { type: "WALL", color };
      } else if (currentBrushType === "eraser") {
        grid[y][x] = { type: "EMPTY", color: "#000000" };
      }

      render();
    },
    [render]
  );

  // Bucket Tool (BFS 알고리즘)
  const fillArea = useCallback(
    (
      startX: number,
      startY: number,
      fillType: "sand" | "wall",
      color: string
    ) => {
      const grid = gridRef.current;
      if (!grid || !grid[startY]) return;

      const startCell = grid[startY][startX];
      if (!startCell) return;

      const targetType = startCell.type;
      const newType = fillType === "sand" ? "SAND" : "WALL";

      if (targetType === newType && startCell.color === color) return;

      const queue: [number, number][] = [[startX, startY]];
      const visited = new Set<string>();

      while (queue.length > 0) {
        const [x, y] = queue.shift()!;
        const key = `${x},${y}`;

        if (visited.has(key)) continue;
        if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) continue;
        if (!grid[y] || !grid[y][x]) continue;
        if (grid[y][x].type !== targetType) continue;

        visited.add(key);
        grid[y][x] = { type: newType, color };

        queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }

      render();
    },
    [render]
  );

  // 마우스 이벤트 핸들러
  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      setIsDrawing(true);
      saveSnapshot(); // 그리기 시작 시 스냅샷 저장
      const pos = getGridPosition(e.clientX, e.clientY);
      if (pos) {
        if (brushType === "bucket") {
          fillArea(pos[0], pos[1], lastFillType, selectedColor);
        } else {
          placePixel(pos[0], pos[1], brushType, selectedColor);
        }
      }
    },
    [
      getGridPosition,
      placePixel,
      fillArea,
      brushType,
      selectedColor,
      lastFillType,
      saveSnapshot,
    ]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isDrawing && brushType !== "bucket") {
        const pos = getGridPosition(e.clientX, e.clientY);
        if (pos) {
          placePixel(pos[0], pos[1], brushType, selectedColor);
        }
      }
    },
    [isDrawing, getGridPosition, placePixel, brushType, selectedColor]
  );

  const handleMouseUp = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const handleMouseLeave = useCallback(() => {
    setIsDrawing(false);
  }, []);

  // 게임 루프
  const gameLoop = useCallback(() => {
    if (isPlaying) {
      updatePhysics();
      render();
      animationFrameIdRef.current = requestAnimationFrame(gameLoop);
    }
  }, [isPlaying, updatePhysics, render]);

  // Reset 함수
  const handleReset = useCallback(() => {
    initializeGrid();
    render();
  }, [initializeGrid, render]);

  // Play/Pause 토글
  const handlePlayPause = useCallback(() => {
    setIsPlaying((prev) => !prev);
  }, []);

  // 키보드 단축키
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === "y" || (e.key === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        handleRedo();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleUndo, handleRedo]);

  // 초기화
  useEffect(() => {
    initializeGrid();
    const canvas = canvasRef.current;
    if (canvas) {
      canvas.width = GRID_SIZE * PIXEL_SIZE;
      canvas.height = GRID_SIZE * PIXEL_SIZE;
      const checkAndRender = () => {
        const grid = gridRef.current;
        if (grid && grid.length > 0 && grid[0]) {
          render();
        } else {
          setTimeout(checkAndRender, 10);
        }
      };
      checkAndRender();
    }
  }, [initializeGrid, render]);

  // 애니메이션 루프 제어
  useEffect(() => {
    if (isPlaying) {
      animationFrameIdRef.current = requestAnimationFrame(gameLoop);
    } else {
      if (animationFrameIdRef.current !== null) {
        cancelAnimationFrame(animationFrameIdRef.current);
        animationFrameIdRef.current = null;
      }
    }

    return () => {
      if (animationFrameIdRef.current !== null) {
        cancelAnimationFrame(animationFrameIdRef.current);
        animationFrameIdRef.current = null;
      }
    };
  }, [isPlaying, gameLoop]);

  return (
    <div className="min-h-screen bg-slate-950 text-white overflow-hidden">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-slate-900/95 backdrop-blur-sm border-b border-slate-800 shadow-lg">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <h1 className="text-xl font-bold text-white">Gravity Pixel</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={handleUndo}
              disabled={!canUndo}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Undo (Ctrl+Z / Cmd+Z)"
            >
              <Undo size={20} />
            </button>
            <button
              onClick={handleRedo}
              disabled={!canRedo}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              title="Redo (Ctrl+Y / Cmd+Y)"
            >
              <Redo size={20} />
            </button>
            <button
              onClick={handleReset}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
              title="Reset"
            >
              <RefreshCw size={20} />
            </button>
            <button
              onClick={handlePlayPause}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content - Canvas 중앙 배치 */}
      <main className="flex items-center justify-center min-h-screen pt-16 pb-40">
        <div className="relative">
          <canvas
            ref={canvasRef}
            className="border border-slate-800 rounded-xl shadow-2xl cursor-crosshair bg-black"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseLeave}
          />
        </div>
      </main>

      {/* Floating Toolbar - 하단 중앙, 둥근 바 형태 */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-slate-800/95 backdrop-blur-md rounded-2xl shadow-2xl border border-slate-700">
        <div className="flex items-center gap-4 px-6 py-4">
          {/* 도구 버튼 섹션 */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setBrushType("sand");
                setLastFillType("sand");
              }}
              className={`p-2.5 sm:p-3 rounded-lg transition-all ${
                brushType === "sand"
                  ? "bg-indigo-600 ring-2 ring-indigo-400"
                  : "bg-slate-700 hover:bg-slate-600"
              }`}
              title="Sand"
            >
              <MousePointer2 size={20} />
            </button>
            <button
              onClick={() => {
                setBrushType("wall");
                setLastFillType("wall");
              }}
              className={`p-2.5 sm:p-3 rounded-lg transition-all ${
                brushType === "wall"
                  ? "bg-indigo-600 ring-2 ring-indigo-400"
                  : "bg-slate-700 hover:bg-slate-600"
              }`}
              title="Wall"
            >
              <Square size={20} />
            </button>
            <button
              onClick={() => setBrushType("eraser")}
              className={`p-2.5 sm:p-3 rounded-lg transition-all ${
                brushType === "eraser"
                  ? "bg-indigo-600 ring-2 ring-indigo-400"
                  : "bg-slate-700 hover:bg-slate-600"
              }`}
              title="Eraser"
            >
              <Eraser size={20} />
            </button>
            <button
              onClick={() => setBrushType("bucket")}
              className={`p-2.5 sm:p-3 rounded-lg transition-all ${
                brushType === "bucket"
                  ? "bg-indigo-600 ring-2 ring-indigo-400"
                  : "bg-slate-700 hover:bg-slate-600"
              }`}
              title="Bucket"
            >
              <PaintBucket size={20} />
            </button>
          </div>

          {/* Divider */}
          <div className="w-px h-10 bg-slate-700" />

          {/* 색상 팔레트 섹션 */}
          <div className="flex items-center gap-3">
            <input
              type="color"
              value={selectedColor}
              onChange={(e) => setSelectedColor(e.target.value)}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded border-2 border-slate-600 cursor-pointer"
              title="Color Picker"
            />
            <div className="flex gap-2">
              {DEFAULT_COLORS.map((color) => (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={`w-8 h-8 sm:w-10 sm:h-10 rounded border-2 transition-all ${
                    selectedColor === color
                      ? "border-white scale-110"
                      : "border-slate-600 hover:border-slate-400"
                  }`}
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
