import { COLORS, CELL_SIZE, SCREEN_WIDTH, SCREEN_HEIGHT } from '../constants';
import { Tank, Bullet, TileType, Explosion, EntityType, Particle } from '../types';

// Helper for pixel-perfect drawing
const drawRect = (ctx: CanvasRenderingContext2D, baseX: number, baseY: number, x: number, y: number, w: number, h: number, color: string) => {
  ctx.fillStyle = color;
  ctx.fillRect(baseX + x, baseY + y, w, h);
};

export const drawMap = (ctx: CanvasRenderingContext2D, map: number[][], animFrame: number) => {
  ctx.fillStyle = '#050505'; // Slightly lighter black for depth
  ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

  for (let row = 0; row < map.length; row++) {
    for (let col = 0; col < map[row].length; col++) {
      const tile = map[row][col];
      const x = col * CELL_SIZE;
      const y = row * CELL_SIZE;

      if (tile === TileType.BRICK) {
        // Detailed brick with shadow
        ctx.fillStyle = COLORS.BRICK;
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; // Shadow side
        ctx.fillRect(x+8, y, 8, 8); // Top right shadow
        ctx.fillRect(x, y+8, 8, 8); // Bottom left shadow
        
        ctx.fillStyle = '#632c22'; // Mortar
        // Horizontal lines
        ctx.fillRect(x, y + 3, 16, 1);
        ctx.fillRect(x, y + 7, 16, 1);
        ctx.fillRect(x, y + 11, 16, 1);
        ctx.fillRect(x, y + 15, 16, 1);
        // Vertical lines
        ctx.fillRect(x + 7, y, 1, 3);
        ctx.fillRect(x + 15, y, 1, 3);
        ctx.fillRect(x + 3, y + 4, 1, 3);
        ctx.fillRect(x + 11, y + 4, 1, 3);
        ctx.fillRect(x + 7, y + 8, 1, 3);
        ctx.fillRect(x + 15, y + 8, 1, 3);
        ctx.fillRect(x + 3, y + 12, 1, 3);
        ctx.fillRect(x + 11, y + 12, 1, 3);

      } else if (tile === TileType.STEEL) {
        ctx.fillStyle = COLORS.STEEL;
        ctx.fillRect(x, y, 16, 16);
        // Embossed effect
        ctx.fillStyle = '#ffffff'; // Top-left highlight
        ctx.fillRect(x, y, 16, 1);
        ctx.fillRect(x, y, 1, 16);
        ctx.fillRect(x+8, y+4, 4, 4); // Shine
        
        ctx.fillStyle = '#555555'; // Bottom-right shadow
        ctx.fillRect(x, y+15, 16, 1);
        ctx.fillRect(x+15, y, 1, 16);
        ctx.fillRect(x+8, y+8, 1, 16); // Middle split
        ctx.fillRect(x, y+8, 16, 1); // Middle split

      } else if (tile === TileType.WATER) {
        ctx.fillStyle = COLORS.WATER;
        ctx.fillRect(x, y, 16, 16);
        // Animated Waves
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        const offset = animFrame === 0 ? 0 : 2;
        ctx.fillRect(x + 2 + offset, y + 4, 5, 1);
        ctx.fillRect(x + 9 - offset, y + 12, 5, 1);
        
      } else if (tile === TileType.ICE) {
        ctx.fillStyle = COLORS.ICE;
        ctx.fillRect(x, y, 16, 16);
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.4;
        ctx.fillRect(x + 2, y + 2, 2, 2);
        ctx.fillRect(x + 12, y + 12, 2, 2);
        ctx.globalAlpha = 1.0;
        
      } else if (tile === TileType.BASE) {
        drawEagle(ctx, x, y, false);
      }
    }
  }
};

const drawEagle = (ctx: CanvasRenderingContext2D, x: number, y: number, destroyed: boolean) => {
   if (destroyed) {
     ctx.fillStyle = '#000000';
     ctx.fillRect(x, y, 16, 16);
     ctx.fillStyle = '#888888';
     ctx.beginPath();
     ctx.arc(x+8, y+8, 6, 0, Math.PI*2);
     ctx.fill();
   } else {
     ctx.fillStyle = '#888888';
     ctx.fillRect(x, y, 16, 16);
     // Eagle
     ctx.fillStyle = '#DAA520'; // Goldenrod
     ctx.fillRect(x+2, y+2, 12, 12);
     ctx.fillStyle = '#000000'; // Eye
     ctx.fillRect(x+10, y+4, 2, 2);
     ctx.fillStyle = '#8B4513'; // Wing detail
     ctx.fillRect(x+2, y+8, 4, 6);
     ctx.fillRect(x+10, y+8, 4, 6);
   }
};

export const drawTrees = (ctx: CanvasRenderingContext2D, map: number[][]) => {
  for (let row = 0; row < map.length; row++) {
    for (let col = 0; col < map[row].length; col++) {
      if (map[row][col] === TileType.TREES) {
        const x = col * CELL_SIZE;
        const y = row * CELL_SIZE;
        ctx.fillStyle = COLORS.TREES;
        // Dithering pattern for transparency illusion
        for(let i=0; i<4; i++) {
            for(let j=0; j<4; j++) {
                if ((i+j)%2===0) ctx.fillRect(x + i*4, y+j*4, 3, 3);
            }
        }
      }
    }
  }
};

export const drawTank = (ctx: CanvasRenderingContext2D, tank: Tank, animFrame: number) => {
  const x = Math.round(tank.x);
  const y = Math.round(tank.y);
  
  ctx.save();
  ctx.translate(x + tank.width / 2, y + tank.height / 2);
  ctx.rotate((tank.direction * 90 * Math.PI) / 180);
  ctx.translate(-(tank.width / 2), -(tank.height / 2));

  let mainColor = COLORS.PLAYER;
  let detailColor = '#b8860b';
  let lightColor = '#ffeebb';
  
  if (tank.type !== EntityType.PLAYER) {
     if (tank.type === EntityType.ENEMY_FAST) { mainColor = COLORS.ENEMY_FAST; detailColor = '#8888cc'; lightColor = '#eeeeff'; }
     else if (tank.type === EntityType.ENEMY_POWER) { mainColor = COLORS.ENEMY_POWER; detailColor = '#aa55aa'; lightColor = '#ffccff'; }
     else if (tank.type === EntityType.ENEMY_ARMOR) { 
         // Armor color changes with health
         if(tank.health === 4) mainColor = '#006400';
         else if(tank.health === 3) mainColor = '#008000';
         else if(tank.health === 2) mainColor = '#32CD32';
         else mainColor = COLORS.ENEMY_ARMOR;
         detailColor = '#558855'; 
         lightColor = '#ddffdd'; 
     }
     else { mainColor = COLORS.ENEMY_BASIC; detailColor = '#aaaaaa'; lightColor = '#ffffff'; }
  }

  // Tracks
  const trackOffset = (tank.isMoving && animFrame === 1) ? 2 : 0;
  ctx.fillStyle = '#333333';
  ctx.fillRect(0, 0, 6, 28); // Left
  ctx.fillRect(22, 0, 6, 28); // Right
  
  ctx.fillStyle = '#000000';
  for(let i=0; i<7; i++) {
      const ty = (i*4) + trackOffset;
      if (ty < 28) {
        ctx.fillRect(1, ty, 4, 1);
        ctx.fillRect(23, ty, 4, 1);
      }
  }

  // Chassis with shadow
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 4;
  
  ctx.fillStyle = mainColor;
  ctx.fillRect(6, 4, 16, 20);
  
  ctx.shadowBlur = 0; // Reset shadow

  // Engine Vents
  ctx.fillStyle = detailColor;
  ctx.fillRect(8, 19, 12, 3);
  ctx.fillStyle = '#000000';
  ctx.fillRect(9, 20, 10, 1);

  // Turret
  ctx.fillStyle = mainColor;
  ctx.fillRect(8, 8, 12, 10); // Base
  
  // Highlight/Bevel
  ctx.fillStyle = lightColor;
  ctx.fillRect(9, 9, 2, 2);
  ctx.fillStyle = detailColor;
  ctx.fillRect(18, 16, 2, 2);

  // Barrel
  ctx.fillStyle = '#d0d0d0'; // Silver
  ctx.fillRect(12, -4, 4, 14);
  ctx.fillStyle = '#111111'; // Bore
  ctx.fillRect(13, -4, 2, 3);
  
  // Center Hatch
  ctx.fillStyle = detailColor;
  ctx.beginPath();
  ctx.arc(14, 13, 3, 0, Math.PI*2);
  ctx.fill();

  ctx.restore();
};

export const drawBullet = (ctx: CanvasRenderingContext2D, bullet: Bullet) => {
  const cx = bullet.x + bullet.width/2;
  const cy = bullet.y + bullet.height/2;

  // Outer glow
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 100, 100, 0.5)';
  ctx.fill();

  // Core
  ctx.beginPath();
  ctx.arc(cx, cy, 2, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
};

export const drawExplosion = (ctx: CanvasRenderingContext2D, exp: Explosion) => {
  const cx = exp.x + CELL_SIZE/2;
  const cy = exp.y + CELL_SIZE/2;
  
  // Retro rings
  const maxR = exp.type === 'BIG' ? 24 : 12;
  const progress = exp.frame / exp.maxFrames;
  const r = maxR * Math.sin(progress * Math.PI); // Pulse
  
  if (r > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI*2);
      ctx.fillStyle = exp.frame % 4 < 2 ? '#8B0000' : '#FF4500'; // Flash DarkRed / OrangeRed
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.6, 0, Math.PI*2);
      ctx.fillStyle = '#FFFFE0'; // LightYellow center
      ctx.fill();
  }
};

export const drawParticles = (ctx: CanvasRenderingContext2D, particles: Particle[]) => {
    particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
    });
};