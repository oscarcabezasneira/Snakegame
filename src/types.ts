export type Point = { x: number; y: number };

export enum Direction {
  UP = 'UP',
  DOWN = 'DOWN',
  LEFT = 'LEFT',
  RIGHT = 'RIGHT',
}

export enum GameStatus {
  IDLE = 'IDLE',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAME_OVER = 'GAME_OVER',
}

export enum FoodType {
  NORMAL = 'NORMAL',
  GOLDEN = 'GOLDEN',
  SPEED = 'SPEED',
  SLOW = 'SLOW',
}

export interface Food {
  position: Point;
  type: FoodType;
  expiresAt?: number;
}

export const GRID_SIZE = 20;
export const INITIAL_SPEED = 150;
export const MIN_SPEED = 60;
export const SPEED_INCREMENT = 2;
