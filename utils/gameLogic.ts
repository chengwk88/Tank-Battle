import { GameObject, Tank, Bullet, Direction, EntityType, TileType, Explosion } from '../types';
import { MAP_SIZE, CELL_SIZE, DIRECTIONS, TANK_SIZE, SCREEN_WIDTH, SCREEN_HEIGHT, BULLET_SPEED } from '../constants';

// AABB Collision
export const rectIntersect = (
  r1: { x: number; y: number; width: number; height: number },
  r2: { x: number; y: number; width: number; height: number }
) => {
  return !(
    r2.x >= r1.x + r1.width ||
    r2.x + r2.width <= r1.x ||
    r2.y >= r1.y + r1.height ||
    r2.y + r2.height <= r1.y
  );
};

export const getGridPos = (val: number) => Math.floor(val / CELL_SIZE);

// Check wall collisions for movement
export const checkWallCollision = (
  obj: GameObject,
  map: number[][],
  newX: number,
  newY: number
): boolean => {
  // Check all 4 corners of the object
  const checkPoints = [
    { x: newX, y: newY },
    { x: newX + obj.width - 0.1, y: newY },
    { x: newX, y: newY + obj.height - 0.1 },
    { x: newX + obj.width - 0.1, y: newY + obj.height - 0.1 },
  ];

  for (const p of checkPoints) {
    const col = Math.floor(p.x / CELL_SIZE);
    const row = Math.floor(p.y / CELL_SIZE);

    if (row < 0 || row >= MAP_SIZE || col < 0 || col >= MAP_SIZE) {
      return true; // Out of bounds
    }

    const tile = map[row][col];
    // Tanks can't pass Brick, Steel, Water, Base
    if (tile === TileType.BRICK || tile === TileType.STEEL || tile === TileType.WATER || tile === TileType.BASE) {
      return true;
    }
  }
  return false;
};

// Check tank vs tank
export const checkTankCollision = (id: string, newX: number, newY: number, width: number, height: number, tanks: Tank[]): boolean => {
  const myRect = { x: newX, y: newY, width, height };
  for (const t of tanks) {
    if (t.id === id) continue;
    if (rectIntersect(myRect, t)) return true;
  }
  return false;
};

export const createBullet = (tank: Tank): Bullet => {
  const dir = DIRECTIONS[tank.direction];
  // Center bullet
  let bx = tank.x + tank.width / 2 - 3;
  let by = tank.y + tank.height / 2 - 3;

  // Offset to muzzle
  if (tank.direction === Direction.UP) by = tank.y - 6;
  if (tank.direction === Direction.DOWN) by = tank.y + tank.height;
  if (tank.direction === Direction.LEFT) bx = tank.x - 6;
  if (tank.direction === Direction.RIGHT) bx = tank.x + tank.width;

  return {
    id: Math.random().toString(36),
    x: bx,
    y: by,
    width: 6,
    height: 6,
    type: EntityType.BULLET,
    direction: tank.direction,
    speed: BULLET_SPEED, 
    isMoving: true,
    markedForDeletion: false,
    ownerId: tank.id,
    ownerType: tank.type,
    power: 1,
  };
};

export const alignToGrid = (val: number) => {
  const remainder = val % CELL_SIZE;
  if (remainder < CELL_SIZE / 2) return val - remainder;
  return val + (CELL_SIZE - remainder);
};

// Bullet vs Map interaction
export const processBulletMapCollision = (
  bullet: Bullet,
  map: number[][],
  createExplosion: (x: number, y: number, type: 'SMALL' | 'BIG') => void
): boolean => {
  const center = { x: bullet.x + bullet.width / 2, y: bullet.y + bullet.height / 2 };
  const col = Math.floor(center.x / CELL_SIZE);
  const row = Math.floor(center.y / CELL_SIZE);

  if (row < 0 || row >= MAP_SIZE || col < 0 || col >= MAP_SIZE) {
    createExplosion(bullet.x, bullet.y, 'SMALL');
    return true; // Hit edge
  }

  const tile = map[row][col];
  if (tile === TileType.BRICK) {
    map[row][col] = TileType.EMPTY; // Simple destruction for now
    createExplosion(col * CELL_SIZE, row * CELL_SIZE, 'SMALL');
    return true;
  } else if (tile === TileType.STEEL) {
    createExplosion(bullet.x, bullet.y, 'SMALL');
    if (bullet.power > 1) {
      map[row][col] = TileType.EMPTY;
    }
    return true;
  } else if (tile === TileType.BASE) {
     // Game over logic handled elsewhere usually, but we destroy it here
     // Base actually has 4 parts in full grid, but here 1 part.
     map[row][col] = TileType.EMPTY;
     createExplosion(col * CELL_SIZE, row * CELL_SIZE, 'BIG');
     return true;
  }

  return false;
};