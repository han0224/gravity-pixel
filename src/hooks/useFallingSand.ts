import { useRef, useCallback } from "react";
import { GRID_SIZE } from "../constants";
import type { Cell } from "../types";

export const useFallingSand = () => {
  const gridRef = useRef<Cell[][]>([]);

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
  }, []);

  // Falling Sand 물리 엔진
  const updatePhysics = useCallback(() => {
    const grid = gridRef.current;

    // 그리드가 초기화되지 않았으면 리턴
    if (!grid || grid.length === 0 || !grid[0]) return;

    const newGrid = grid.map((row) => row.map((cell) => ({ ...cell }))); // 깊은 복사

    // 아래에서 위로 스캔 (중복 이동 방지)
    for (let y = GRID_SIZE - 2; y >= 0; y--) {
      if (!grid[y] || !newGrid[y]) continue; // 안전성 체크
      for (let x = 0; x < GRID_SIZE; x++) {
        if (grid[y][x].type === "SAND" && newGrid[y][x].type === "SAND") {
          // 아래 확인 (원본 그리드와 새 그리드 모두 확인)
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
          // 아래가 막혀있으면 좌하단 확인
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
          // 좌하단도 막혀있으면 우하단 확인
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

  return {
    gridRef,
    initializeGrid,
    updatePhysics,
  };
};
