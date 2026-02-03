import {
  useState,
  useRef,
  useCallback,
  useEffect,
  forwardRef,
  useImperativeHandle,
} from "react";
import { GRID_SIZE, PIXEL_SIZE } from "../constants";
import type { BrushType, Cell } from "../types";

export interface CanvasHandle {
  render: () => void;
  placePixel: (x: number, y: number, brushType: BrushType, color: string) => void;
  fillArea: (x: number, y: number, fillType: 'sand' | 'wall', color: string) => void;
  getGridPosition: (
    clientX: number,
    clientY: number
  ) => [number, number] | null;
}

interface CanvasProps {
  gridRef: React.MutableRefObject<Cell[][]>;
  brushType: BrushType;
  selectedColor: string;
  fillType?: 'sand' | 'wall'; // Bucket Tool용 채우기 타입
  onRender?: () => void;
}

const Canvas = forwardRef<CanvasHandle, CanvasProps>(
  ({ gridRef, brushType, selectedColor, fillType = 'sand', onRender }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [isDrawing, setIsDrawing] = useState(false);

    // Canvas 렌더링 함수
    const render = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const grid = gridRef.current;

      // 그리드가 초기화되지 않았으면 리턴
      if (!grid || grid.length === 0 || !grid[0]) return;

      // 캔버스 클리어
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // 그리드 렌더링
      for (let y = 0; y < GRID_SIZE; y++) {
        if (!grid[y]) continue; // 안전성 체크
        for (let x = 0; x < GRID_SIZE; x++) {
          const cell = grid[y][x];
          const pixelX = x * PIXEL_SIZE;
          const pixelY = y * PIXEL_SIZE;

          if (cell.type === "SAND" || cell.type === "WALL") {
            ctx.fillStyle = cell.color;
            ctx.fillRect(pixelX, pixelY, PIXEL_SIZE, PIXEL_SIZE);
          }
        }
      }

      onRender?.();
    }, [gridRef, onRender]);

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
        if (!grid || !grid[y]) return; // 안전성 체크

        if (currentBrushType === "sand") {
          grid[y][x] = { type: "SAND", color };
        } else if (currentBrushType === "wall") {
          grid[y][x] = { type: "WALL", color };
        } else if (currentBrushType === "eraser") {
          grid[y][x] = { type: "EMPTY", color: "#000000" };
        }

        render();
      },
      [gridRef, render]
    );

    // Bucket Tool (BFS 알고리즘)
    const fillArea = useCallback(
      (startX: number, startY: number, fillType: 'sand' | 'wall', color: string) => {
        const grid = gridRef.current;
        if (!grid || !grid[startY]) return;

        const startCell = grid[startY][startX];
        if (!startCell) return;

        const targetType = startCell.type;
        const newType = fillType === "sand" ? "SAND" : "WALL";

        // 같은 타입이고 같은 색상이면 채우기 불필요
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

          // 4방향 탐색
          queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }

        render();
      },
      [gridRef, render]
    );

    // useImperativeHandle로 외부에서 접근 가능한 메서드 노출
    useImperativeHandle(
      ref,
      () => ({
        render,
        placePixel,
        fillArea,
        getGridPosition,
      }),
      [render, placePixel, fillArea, getGridPosition]
    );

    // 초기화 (한 번만 실행)
    useEffect(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.width = GRID_SIZE * PIXEL_SIZE;
        canvas.height = GRID_SIZE * PIXEL_SIZE;

        // 그리드가 초기화될 때까지 기다린 후 렌더링
        const checkAndRender = () => {
          const grid = gridRef.current;
          if (grid && grid.length > 0 && grid[0]) {
            render();
          } else {
            // 그리드가 아직 초기화되지 않았으면 잠시 후 다시 시도
            setTimeout(checkAndRender, 10);
          }
        };

        checkAndRender();
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // 초기 마운트 시에만 실행

    // 마우스 이벤트 핸들러
    const handleMouseDown = useCallback(
      (e: React.MouseEvent<HTMLCanvasElement>) => {
        setIsDrawing(true);
        const pos = getGridPosition(e.clientX, e.clientY);
        if (pos) {
          if (brushType === "bucket") {
            // Bucket Tool 사용 시, 전달받은 fillType 사용
            fillArea(pos[0], pos[1], fillType, selectedColor);
          } else {
            placePixel(pos[0], pos[1], brushType, selectedColor);
          }
        }
      },
      [getGridPosition, placePixel, fillArea, brushType, selectedColor]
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

    return (
      <canvas
        ref={canvasRef}
        className="border-2 border-gray-700 cursor-crosshair"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      />
    );
  }
);

Canvas.displayName = "Canvas";

export default Canvas;
