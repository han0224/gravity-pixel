import { useState, useRef, useEffect, useCallback } from "react";
import { Waves, Eraser, PaintBucket, ToyBrick as Brick } from "lucide-react";
import {
  GRID_SIZE,
  PIXEL_SIZE,
  DEFAULT_COLOR,
  V0_COLORS,
} from "./constants";
import type { BrushType, Cell, Tool } from "./types";
import Header from "./components/Header";
import CanvasArea from "./components/CanvasArea";
import ColorSidebar from "./components/ColorSidebar";
import Toolbar from "./components/Toolbar";
import StatusBar from "./components/StatusBar";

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
  const [cursorPos, setCursorPos] = useState({ x: 0, y: 0 });
  const [pixelCount, setPixelCount] = useState(0);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gridRef = useRef<Cell[][]>([]);
  const animationFrameIdRef = useRef<number | null>(null);
  const historyStackRef = useRef<Cell[][][]>([]);
  const historyIndexRef = useRef<number>(-1);

  // Tools 배열 정의 (V0 디자인 구조)
  const tools: Tool[] = [
    { id: "sand", label: "Sand", icon: Waves, shortcut: "S" },
    { id: "wall", label: "Wall", icon: Brick, shortcut: "W" },
    { id: "eraser", label: "Eraser", icon: Eraser, shortcut: "E" },
    { id: "bucket", label: "Fill", icon: PaintBucket, shortcut: "F" },
  ];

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
    setPixelCount(0);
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
    let count = 0;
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
          count++;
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
          count++;
        }
      }
    }
    setPixelCount(count);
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
      gridRef.current = snapshot.map((row) =>
        row.map((cell) => ({ ...cell }))
      );
      render();
    }
  }, [render]);

  const handleRedo = useCallback(() => {
    if (
      historyIndexRef.current < historyStackRef.current.length - 1
    ) {
      historyIndexRef.current++;
      const snapshot = historyStackRef.current[historyIndexRef.current];
      gridRef.current = snapshot.map((row) =>
        row.map((cell) => ({ ...cell }))
      );
      render();
    }
  }, [render]);

  const canUndo = historyIndexRef.current > 0;
  const canRedo =
    historyIndexRef.current < historyStackRef.current.length - 1;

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
      const pos = getGridPosition(e.clientX, e.clientY);
      if (pos) {
        setCursorPos({ x: pos[0], y: pos[1] });
        if (isDrawing && brushType !== "bucket") {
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

  // Tool 변경 핸들러
  const handleToolChange = useCallback(
    (tool: BrushType) => {
      setBrushType(tool);
      if (tool === "sand" || tool === "wall") {
        setLastFillType(tool);
      }
    },
    []
  );

  // 키보드 단축키
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 입력 필드에 포커스가 있으면 무시
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      const key = e.key.toLowerCase();

      // V0 디자인 단축키
      switch (key) {
        case "s":
          setBrushType("sand");
          setLastFillType("sand");
          break;
        case "w":
          setBrushType("wall");
          setLastFillType("wall");
          break;
        case "e":
          setBrushType("eraser");
          break;
        case "f":
          setBrushType("bucket");
          break;
        case " ":
          e.preventDefault();
          handlePlayPause();
          break;
      }

      // 기존 Undo/Redo 단축키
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
  }, [handleUndo, handleRedo, handlePlayPause]);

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
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <Header
        onUndo={handleUndo}
        onRedo={handleRedo}
        onReset={handleReset}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      <main className="flex-1 flex items-center justify-center gap-6 p-6 relative min-h-0 pb-24">
        <CanvasArea
          canvasRef={canvasRef}
          isPlaying={isPlaying}
          onPlayPause={handlePlayPause}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          cursorPos={cursorPos}
        />

        <ColorSidebar
          selectedColor={selectedColor}
          onColorChange={setSelectedColor}
          colors={V0_COLORS}
        />
      </main>

      <Toolbar
        activeTool={brushType}
        onToolChange={handleToolChange}
        tools={tools}
      />

      <StatusBar activeTool={brushType} cursorPos={cursorPos} pixelCount={pixelCount} />
    </div>
  );
}

export default App;
