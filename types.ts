export enum Direction {
  UP = 0,
  RIGHT = 1,
  DOWN = 2,
  LEFT = 3,
}

export enum EntityType {
  PLAYER = 'PLAYER',
  ENEMY_BASIC = 'ENEMY_BASIC',
  ENEMY_FAST = 'ENEMY_FAST',
  ENEMY_POWER = 'ENEMY_POWER',
  ENEMY_ARMOR = 'ENEMY_ARMOR',
  BULLET = 'BULLET',
  EXPLOSION = 'EXPLOSION',
}

export enum TileType {
  EMPTY = 0,
  BRICK = 1,
  STEEL = 2,
  TREES = 3,
  WATER = 4,
  ICE = 5,
  BASE = 9,
}

export interface Point {
  x: number;
  y: number;
}

export interface GameObject {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  type: EntityType;
  direction: Direction;
  speed: number;
  isMoving: boolean;
  markedForDeletion: boolean;
}

export interface Tank extends GameObject {
  cooldown: number;
  tier: number; // 1-4 for player levels or enemy types
  health: number; // For armor tanks
}

export interface Bullet extends GameObject {
  ownerId: string;
  ownerType: EntityType;
  power: number; // 1 = normal, 2 = break steel
}

export interface Explosion {
  id: string;
  x: number;
  y: number;
  frame: number;
  maxFrames: number;
  type: 'SMALL' | 'BIG';
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export interface GameState {
  gameOver: boolean;
  paused: boolean;
  stage: number;
  lives: number;
  enemiesRemaining: number;
  score: number;
}