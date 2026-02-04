import React from 'react';

export type BrushType = 'sand' | 'wall' | 'eraser' | 'bucket';

export interface Cell {
  type: 'EMPTY' | 'WALL' | 'SAND';
  color: string;
}

export interface Tool {
  id: BrushType;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  shortcut: string;
}
