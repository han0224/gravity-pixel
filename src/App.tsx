import { useState, useRef, useEffect, useCallback } from "react";
import { Waves, Eraser, PaintBucket, ToyBrick as Brick } from "lucide-react";
import html2canvas from "html2canvas";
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
import RecorderPopup from "./components/RecorderPopup";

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
  
  // 녹화 관련 상태
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0); // 초 단위
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [showPopup, setShowPopup] = useState(false);

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<Cell[][]>([]);
  const animationFrameIdRef = useRef<number | null>(null);
  const historyStackRef = useRef<Cell[][][]>([]);
  const historyIndexRef = useRef<number>(-1);
  
  // 녹화 관련 Refs
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const recordingStartTimeRef = useRef<number>(0);
  const maxRecordingTimeRef = useRef<number>(10 * 60 * 1000); // 10분
  const recordingTimerRef = useRef<number | null>(null);
  const compositeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const compositeAnimationRef = useRef<number | null>(null);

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
    setIsPlaying((prev) => {
      const newValue = !prev;
      // 녹화 중이면 녹화 상태도 업데이트
      if (mediaRecorderRef.current && (mediaRecorderRef.current as any).updatePlayingState) {
        (mediaRecorderRef.current as any).updatePlayingState(newValue);
      }
      return newValue;
    });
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

  // 녹화 시작 함수
  const handleStartRecording = useCallback(() => {
    const canvas = canvasRef.current;
    const container = canvasContainerRef.current;
    if (!canvas || !container) return;

    try {
      // canvas-area ID를 가진 요소 찾기 (glow effect 포함)
      const canvasAreaElement = document.getElementById('canvas-area');
      if (!canvasAreaElement) return;
      
      const parentContainer = canvasAreaElement as HTMLElement;
      
      // glow effect가 잘리지 않도록 padding 추가 (blur-xl이 약 25px 정도 확장)
      const glowPadding = 30;
      const rect = parentContainer.getBoundingClientRect();
      const width = rect.width + glowPadding * 2;
      const height = rect.height + glowPadding * 2;

      // 합성용 보조 Canvas 생성 (glow effect 포함)
      const compositeCanvas = document.createElement("canvas");
      const canvasWidth = width * window.devicePixelRatio;
      const canvasHeight = height * window.devicePixelRatio;
      compositeCanvas.width = canvasWidth;
      compositeCanvas.height = canvasHeight;
      compositeCanvas.style.width = `${width}px`;
      compositeCanvas.style.height = `${height}px`;
      compositeCanvas.style.position = "fixed";
      compositeCanvas.style.top = "-9999px";
      compositeCanvas.style.left = "-9999px";
      compositeCanvas.style.pointerEvents = "none";
      document.body.appendChild(compositeCanvas);
      compositeCanvasRef.current = compositeCanvas;

      const compositeCtx = compositeCanvas.getContext("2d");
      if (!compositeCtx) {
        throw new Error("Failed to get 2d context for composite canvas");
      }

      // 고해상도 렌더링을 위한 스케일 조정
      const scale = window.devicePixelRatio;
      compositeCtx.scale(scale, scale);

      // 합성 Canvas 스트림 생성
      const stream = compositeCanvas.captureStream(60); // 60fps

      // MediaRecorder 초기화
      let mimeType = "video/webm;codecs=vp9";
      if (!MediaRecorder.isTypeSupported(mimeType)) {
        mimeType = "video/webm;codecs=vp8";
        if (!MediaRecorder.isTypeSupported(mimeType)) {
          mimeType = "video/webm";
        }
      }

      const options: MediaRecorderOptions = {
        mimeType,
        videoBitsPerSecond: 2500000, // 2.5 Mbps
      };

      const mediaRecorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = mediaRecorder;

      // 녹화 데이터 초기화
      recordingChunksRef.current = [];
      recordingStartTimeRef.current = Date.now();
      setRecordingTime(0);
      setIsRecording(true);
      setShowPopup(false);
      setRecordedBlob(null);

      // MediaRecorder 이벤트 핸들러
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordingChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        console.log("MediaRecorder stopped. Chunks:", recordingChunksRef.current.length);
        // 녹화 완료 시 원본 영상 생성
        if (recordingChunksRef.current.length > 0) {
          const blob = new Blob(recordingChunksRef.current, { type: mimeType });
          console.log("Blob created:", blob.size, "bytes");
          setRecordedBlob(blob);
          setShowPopup(true);
          recordingChunksRef.current = [];
        } else {
          console.warn("No recording chunks available. Creating empty blob to trigger popup.");
          // 빈 Blob이라도 생성하여 팝업 표시 (사용자 피드백)
          const emptyBlob = new Blob([], { type: mimeType });
          setRecordedBlob(emptyBlob);
          setShowPopup(true);
        }
        // 합성 Canvas 정리
        if (compositeCanvasRef.current) {
          document.body.removeChild(compositeCanvasRef.current);
          compositeCanvasRef.current = null;
        }
      };

      // 녹화 시작
      mediaRecorder.start(100); // 100ms마다 데이터 수집

      // 합성 렌더링 루프 시작 (html2canvas 사용)
      const recordingStateRef = { isRecording: true, isPlaying };
      let lastCaptureTime = 0;
      const captureInterval = 1000 / 60; // 60fps
      
      const compositeRender = async () => {
        // ref를 통해 현재 녹화 상태 확인
        if (!recordingStateRef.isRecording || !compositeCtx || !parentContainer) {
          if (compositeAnimationRef.current) {
            cancelAnimationFrame(compositeAnimationRef.current);
            compositeAnimationRef.current = null;
          }
          return;
        }

        const now = Date.now();
        // 60fps로 제한
        if (now - lastCaptureTime < captureInterval) {
          compositeAnimationRef.current = requestAnimationFrame(compositeRender);
          return;
        }
        lastCaptureTime = now;

        try {
          // html2canvas로 실제 DOM 요소 캡처 (glow effect 포함)
          // glow effect가 잘리지 않도록 x, y 오프셋 적용
          const canvasElement = await html2canvas(parentContainer, {
            backgroundColor: "#020617", // slate-950
            scale: scale,
            useCORS: true,
            logging: false,
            width: width,
            height: height,
            x: -glowPadding, // glow effect를 포함하기 위한 오프셋
            y: -glowPadding,
            allowTaint: true,
            foreignObjectRendering: false,
            ignoreElements: () => {
              // SVG는 이제 유지 (스타일시트에서 oklch 처리했으므로)
              return false;
            },
            onclone: (clonedDoc) => {
              // 복제된 문서의 모든 스타일시트와 <style> 태그 완전히 제거 (oklch 파싱 오류 방지)
              try {
                const styleSheets = Array.from(clonedDoc.styleSheets);
                styleSheets.forEach((sheet) => {
                  try {
                    if (sheet.ownerNode) {
                      sheet.ownerNode.parentNode?.removeChild(sheet.ownerNode);
                    }
                  } catch (e) {
                    // 무시
                  }
                });
              } catch (e) {
                // 무시
              }

              const allStyleRules = clonedDoc.querySelectorAll('style');
              allStyleRules.forEach((styleEl) => {
                try {
                  styleEl.parentNode?.removeChild(styleEl);
                } catch (e) {
                  // 무시
                }
              });
              
              // 모든 <link rel="stylesheet"> 태그도 제거
              const allLinks = clonedDoc.querySelectorAll('link[rel="stylesheet"]');
              allLinks.forEach((link) => {
                try {
                  link.parentNode?.removeChild(link);
                } catch (e) {
                  // 무시
                }
              });

              // SVG 요소는 유지 (아이콘 표시를 위해)
              // oklch 문제는 스타일시트에서 처리했으므로 SVG는 그대로 둠

              // 원본 요소 찾기 (canvas-area ID를 가진 요소)
              const originalContainer = document.getElementById('canvas-area') as HTMLElement;
              if (!originalContainer) return;

              // 복제된 컨테이너 찾기 (canvas-area ID 사용)
              let clonedContainer: HTMLElement | null = clonedDoc.getElementById('canvas-area');
              
              if (!clonedContainer) {
                // fallback: ID로 찾기 실패 시 클래스로 찾기
                const clonedElements = clonedDoc.querySelectorAll('*');
                clonedElements.forEach((el) => {
                  if (el.classList.contains('relative') || el.getAttribute('class')?.includes('relative')) {
                    clonedContainer = el as HTMLElement;
                  }
                });
              }
              
              if (!clonedContainer) {
                // fallback: body의 첫 번째 자식
                clonedContainer = clonedDoc.body?.firstElementChild as HTMLElement;
              }
              
              if (!clonedContainer) return;

              // Glow effect div들을 명시적으로 찾아서 blur 필터 보존
              const glowDivs = clonedDoc.querySelectorAll('.absolute');
              glowDivs.forEach((glowDiv) => {
                const clonedGlow = glowDiv as HTMLElement;
                const originalGlow = Array.from(originalContainer.querySelectorAll('.absolute')).find(
                  (el) => {
                    const htmlEl = el as HTMLElement;
                    return htmlEl.classList.contains('absolute') && 
                           (htmlEl.classList.contains('blur-xl') || htmlEl.classList.contains('blur-sm'));
                  }
                ) as HTMLElement;
                
                if (originalGlow) {
                  const computedStyle = window.getComputedStyle(originalGlow);
                  
                  // blur 필터 명시적으로 적용
                  const filterValue = computedStyle.getPropertyValue('filter');
                  if (filterValue && filterValue.includes('blur')) {
                    clonedGlow.style.setProperty('filter', filterValue, 'important');
                  } else if (originalGlow.classList.contains('blur-xl')) {
                    clonedGlow.style.setProperty('filter', 'blur(24px)', 'important');
                  } else if (originalGlow.classList.contains('blur-sm')) {
                    clonedGlow.style.setProperty('filter', 'blur(4px)', 'important');
                  }
                  
                  // background gradient 보존
                  const bgValue = computedStyle.getPropertyValue('background');
                  const bgImageValue = computedStyle.getPropertyValue('backgroundImage');
                  if (bgValue && !bgValue.includes('oklch')) {
                    clonedGlow.style.setProperty('background', bgValue, 'important');
                  }
                  if (bgImageValue && bgImageValue !== 'none' && !bgImageValue.includes('oklch')) {
                    clonedGlow.style.setProperty('backgroundImage', bgImageValue, 'important');
                  }
                  
                  // opacity 보존
                  const opacityValue = computedStyle.getPropertyValue('opacity');
                  if (opacityValue) {
                    clonedGlow.style.setProperty('opacity', opacityValue, 'important');
                  }
                  
                  // position과 inset 보존
                  clonedGlow.style.setProperty('position', 'absolute', 'important');
                  const insetValue = computedStyle.getPropertyValue('inset') || '-1px';
                  clonedGlow.style.setProperty('inset', insetValue, 'important');
                }
              });

              // 모든 요소에 계산된 인라인 스타일 적용
              const walkElements = (originalEl: Element, clonedEl: Element) => {
                const originalHtmlEl = originalEl as HTMLElement;
                const clonedHtmlEl = clonedEl as HTMLElement;
                
                if (!originalHtmlEl || !clonedHtmlEl) return;
                
                // SVG 요소도 스타일 적용 (아이콘 표시를 위해)
                
                try {
                  const computedStyle = window.getComputedStyle(originalHtmlEl);
                  
                  // 모든 스타일 속성을 인라인으로 적용 (oklch 제거, filter는 blur 효과 포함)
                  const allProps = [
                    'color', 'backgroundColor', 'border', 'borderColor', 'borderWidth',
                    'borderStyle', 'borderRadius', 'borderTop', 'borderRight', 'borderBottom', 'borderLeft',
                    'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
                    'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
                    'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
                    'display', 'position', 'top', 'left', 'right', 'bottom', 'inset',
                    'boxShadow', 'textShadow', 'opacity', 'transform', 'filter', // filter는 blur 효과 포함
                    'background', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat',
                    'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'textAlign',
                    'zIndex', 'overflow', 'overflowX', 'overflowY',
                    // Flexbox 속성 추가
                    'flex', 'flexDirection', 'flexWrap', 'justifyContent', 'alignItems', 'alignContent', 'gap',
                    'flexGrow', 'flexShrink', 'flexBasis', 'order', 'alignSelf'
                  ];
                  
                  allProps.forEach((prop) => {
                    try {
                      const value = computedStyle.getPropertyValue(prop);
                      if (value && value.trim() !== '' && value !== 'none' && value !== 'normal' && !value.includes('oklch')) {
                        clonedHtmlEl.style.setProperty(prop, value, 'important');
                      }
                    } catch (e) {
                      // 무시
                    }
                  });
                  
                  // flexbox 관련 속성 명시적으로 확인 (헤더 정렬을 위해)
                  if (originalHtmlEl.classList.contains('flex')) {
                    clonedHtmlEl.style.setProperty('display', 'flex', 'important');
                    const flexDir = computedStyle.getPropertyValue('flex-direction') || 'row';
                    const justifyContent = computedStyle.getPropertyValue('justify-content') || 'flex-start';
                    const alignItems = computedStyle.getPropertyValue('align-items') || 'stretch';
                    const gap = computedStyle.getPropertyValue('gap');
                    
                    clonedHtmlEl.style.setProperty('flex-direction', flexDir, 'important');
                    clonedHtmlEl.style.setProperty('justify-content', justifyContent, 'important');
                    clonedHtmlEl.style.setProperty('align-items', alignItems, 'important');
                    if (gap) {
                      clonedHtmlEl.style.setProperty('gap', gap, 'important');
                    }
                  }
                  
                  // blur 효과가 있는 요소는 filter 속성을 명시적으로 확인
                  const filterValue = computedStyle.getPropertyValue('filter');
                  if (filterValue && filterValue.includes('blur')) {
                    clonedHtmlEl.style.setProperty('filter', filterValue, 'important');
                  }
                  
                  // background 관련 속성도 확인 (gradient 포함)
                  const bgValue = computedStyle.getPropertyValue('background');
                  const bgImageValue = computedStyle.getPropertyValue('backgroundImage');
                  if (bgValue && !bgValue.includes('oklch')) {
                    clonedHtmlEl.style.setProperty('background', bgValue, 'important');
                  }
                  if (bgImageValue && bgImageValue !== 'none' && !bgImageValue.includes('oklch')) {
                    clonedHtmlEl.style.setProperty('backgroundImage', bgImageValue, 'important');
                  }
                  
                  // 클래스 제거 (스타일시트가 없으므로 불필요)
                  clonedHtmlEl.removeAttribute('class');
                } catch (e) {
                  // 무시
                }

                // 자식 요소들도 재귀적으로 처리
                const originalChildren = Array.from(originalEl.children);
                const clonedChildren = Array.from(clonedEl.children);
                
                originalChildren.forEach((originalChild, index) => {
                  if (clonedChildren[index]) {
                    walkElements(originalChild, clonedChildren[index]);
                  }
                });
              };

              walkElements(originalContainer, clonedContainer);
            },
          });

          // 캡처된 Canvas를 합성 Canvas에 그리기
          compositeCtx.clearRect(0, 0, width, height);
          // glow effect가 포함된 전체 영역을 그리기
          compositeCtx.drawImage(canvasElement, 0, 0, width, height);
        } catch (error) {
          console.error("Canvas capture error:", error);
        }

        // 다음 프레임 요청
        compositeAnimationRef.current = requestAnimationFrame(compositeRender);
      };

      compositeRender();

      // 녹화 중지 시 플래그 업데이트를 위한 함수 저장
      const stopRecordingFlag = () => {
        recordingStateRef.isRecording = false;
      };
      
      // handleStopRecording에서 호출할 수 있도록 ref에 저장
      (mediaRecorderRef.current as any).stopRecordingFlag = stopRecordingFlag;
      
      // isPlaying 상태 변경 감지를 위한 업데이트 함수
      const updatePlayingState = (playing: boolean) => {
        recordingStateRef.isPlaying = playing;
      };
      (mediaRecorderRef.current as any).updatePlayingState = updatePlayingState;
    } catch (error) {
      console.error("Recording start error:", error);
      alert("녹화를 시작할 수 없습니다. 브라우저가 MediaRecorder API를 지원하지 않을 수 있습니다.");
      setIsRecording(false);
    }
  }, [isPlaying]);


  // 녹화 중지 함수
  const handleStopRecording = useCallback(() => {
    if (!isRecording) return;

    try {
      // 녹화 플래그 중지
      if (mediaRecorderRef.current && (mediaRecorderRef.current as any).stopRecordingFlag) {
        (mediaRecorderRef.current as any).stopRecordingFlag();
      }

      // 합성 렌더링 루프 중지
      if (compositeAnimationRef.current !== null) {
        cancelAnimationFrame(compositeAnimationRef.current);
        compositeAnimationRef.current = null;
      }

      // MediaRecorder 중지 (onstop 이벤트에서 자동으로 영상 생성됨)
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      
      // 합성 Canvas 정리 (MediaRecorder가 완전히 중지된 후)
      setTimeout(() => {
        if (compositeCanvasRef.current && document.body.contains(compositeCanvasRef.current)) {
          document.body.removeChild(compositeCanvasRef.current);
          compositeCanvasRef.current = null;
        }
      }, 100);

      // 타이머 정리
      if (recordingTimerRef.current !== null) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }

      setIsRecording(false);
      setRecordingTime(0);
    } catch (error) {
      console.error("Recording stop error:", error);
      setIsRecording(false);
    }
  }, [isRecording]);

  // 녹화 토글 함수
  const handleRecordToggle = useCallback(() => {
    if (isRecording) {
      handleStopRecording();
    } else {
      handleStartRecording();
    }
  }, [isRecording, handleStartRecording, handleStopRecording]);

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

  // 녹화 타이머 관리
  useEffect(() => {
    if (!isRecording) {
      if (recordingTimerRef.current !== null) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
      return;
    }

    // 녹화 시간 업데이트 (1초마다)
    recordingTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - recordingStartTimeRef.current;
      const seconds = Math.floor(elapsed / 1000);
      setRecordingTime(seconds);

      // 최대 녹화 시간(10분) 도달 시 자동 중지
      if (elapsed >= maxRecordingTimeRef.current) {
        console.log("Maximum recording time reached. Stopping recording...");
        handleStopRecording();
      }
    }, 1000);

    return () => {
      if (recordingTimerRef.current !== null) {
        clearInterval(recordingTimerRef.current);
        recordingTimerRef.current = null;
      }
    };
  }, [isRecording, handleStopRecording]);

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
          containerRef={canvasContainerRef}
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
        isRecording={isRecording}
        onRecordToggle={handleRecordToggle}
      />

      <StatusBar 
        activeTool={brushType} 
        cursorPos={cursorPos} 
        pixelCount={pixelCount}
        recordingTime={recordingTime}
        isRecording={isRecording}
      />

      {/* Recorder Popup */}
      {showPopup && recordedBlob && (
        <RecorderPopup
          videoBlob={recordedBlob}
          onDownload={() => {
            // 다운로드 완료 후 팝업 유지 (사용자가 닫을 때까지)
          }}
          onClose={() => {
            setShowPopup(false);
            setRecordedBlob(null);
          }}
        />
      )}
    </div>
  );
}

export default App;
