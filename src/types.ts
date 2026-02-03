export type BrushType = 'sand' | 'wall' | 'eraser' | 'bucket';

export interface Cell {
  type: 'EMPTY' | 'WALL' | 'SAND';
  color: string;
}
