import React, { useRef, useEffect, useState, useCallback } from 'react';
import { 
  SCREEN_WIDTH, SCREEN_HEIGHT, INITIAL_MAP, TANK_SIZE, PLAYER_SPEED, 
  DIRECTIONS, SPAWN_INTERVAL, SHOOT_COOLDOWN, CELL_SIZE, COLORS 
} from '../constants';
import { 
  GameState, Tank, Bullet, EntityType, Direction, Explosion, TileType, Particle 
} from '../types';
import { 
  checkWallCollision, checkTankCollision, createBullet, 
  rectIntersect, processBulletMapCollision, alignToGrid 
} from '../utils/gameLogic';
import { drawMap, drawTank, drawBullet, drawExplosion, drawTrees, drawParticles } from '../utils/renderer';
import { Play, RotateCcw, Pause, Volume2 } from 'lucide-react';
import { soundManager } from '../utils/audio';

const GameCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>();
  
  // Game State Refs
  const mapRef = useRef<number[][]>(JSON.parse(JSON.stringify(INITIAL_MAP)));
  const playerRef = useRef<Tank | null>(null);
  const enemiesRef = useRef<Tank[]>([]);
  const bulletsRef = useRef<Bullet[]>([]);
  const explosionsRef = useRef<Explosion[]>([]);
  const particlesRef = useRef<Particle[]>([]); // New Particle System
  const keysPressed = useRef<{ [key: string]: boolean }>({});
  const frameCount = useRef(0);
  const spawnTimer = useRef(0);
  const globalAnimFrame = useRef(0); 
  
  // React State
  const [gameState, setGameState] = useState<GameState>({
    gameOver: false,
    paused: true,
    stage: 1,
    lives: 3,
    enemiesRemaining: 20,
    score: 0,
  });

  const [audioEnabled, setAudioEnabled] = useState(false);

  // Helper to spawn particles
  const createParticles = (x: number, y: number, color: string, count: number) => {
    for(let i=0; i<count; i++) {
        particlesRef.current.push({
            x: x + 8, // Center offset
            y: y + 8,
            vx: (Math.random() - 0.5) * 4,
            vy: (Math.random() - 0.5) * 4,
            life: 20 + Math.random() * 10,
            color: color,
            size: 2 + Math.random() * 2
        });
    }
  };

  const initGame = useCallback(() => {
    // Enable Audio Context on user interaction
    if (!audioEnabled) {
        soundManager.resume();
        setAudioEnabled(true);
    }
    soundManager.playStart();
    
    // Start BGM with a slight delay to let start jingle play
    setTimeout(() => {
        soundManager.startMusic();
    }, 1000);

    mapRef.current = JSON.parse(JSON.stringify(INITIAL_MAP));
    playerRef.current = {
      id: 'player',
      x: 9 * 16, 
      y: 24 * 16,
      width: TANK_SIZE,
      height: TANK_SIZE,
      type: EntityType.PLAYER,
      direction: Direction.UP,
      speed: PLAYER_SPEED,
      isMoving: false,
      markedForDeletion: false,
      cooldown: 0,
      tier: 1,
      health: 1,
    };
    enemiesRef.current = [];
    bulletsRef.current = [];
    explosionsRef.current = [];
    particlesRef.current = [];
    frameCount.current = 0;
    spawnTimer.current = 0;
    globalAnimFrame.current = 0;
    
    setGameState({
      gameOver: false,
      paused: false,
      stage: 1,
      lives: 3,
      enemiesRemaining: 20,
      score: 0,
    });
  }, [audioEnabled]);

  const togglePause = () => {
      setGameState(p => {
          const newPaused = !p.paused;
          if (newPaused) soundManager.pauseMusic();
          else soundManager.resumeMusic();
          return { ...p, paused: newPaused };
      });
  };

  const resetGame = () => {
      soundManager.stopMusic();
      initGame();
  };

  // Input Handling
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keysPressed.current[e.code] = true;
      if (e.code === 'KeyP') togglePause();
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.current[e.code] = false;
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const update = useCallback(() => {
    if (gameState.paused || gameState.gameOver) return;
    frameCount.current++;
    if (frameCount.current % 15 === 0) globalAnimFrame.current = globalAnimFrame.current === 0 ? 1 : 0;

    const player = playerRef.current;
    
    // --- Player Logic ---
    if (player && !player.markedForDeletion) {
      let dx = 0, dy = 0, moving = false, newDir = player.direction;

      if (keysPressed.current['ArrowUp'] || keysPressed.current['KeyW']) { dy = -1; newDir = Direction.UP; moving = true; }
      else if (keysPressed.current['ArrowDown'] || keysPressed.current['KeyS']) { dy = 1; newDir = Direction.DOWN; moving = true; }
      else if (keysPressed.current['ArrowLeft'] || keysPressed.current['KeyA']) { dx = -1; newDir = Direction.LEFT; moving = true; }
      else if (keysPressed.current['ArrowRight'] || keysPressed.current['KeyD']) { dx = 1; newDir = Direction.RIGHT; moving = true; }

      if (moving) {
        if (newDir !== player.direction) {
             if (newDir === Direction.UP || newDir === Direction.DOWN) player.x = alignToGrid(player.x);
             else player.y = alignToGrid(player.y);
        }
        player.direction = newDir;
        const proposedX = player.x + dx * player.speed;
        const proposedY = player.y + dy * player.speed;
        const wallHit = checkWallCollision(player, mapRef.current, proposedX, proposedY);
        const tankHit = checkTankCollision(player.id, proposedX, proposedY, player.width, player.height, enemiesRef.current);

        if (!wallHit && !tankHit) {
          player.x = proposedX;
          player.y = proposedY;
          player.isMoving = true;
        } else player.isMoving = false;
      } else player.isMoving = false;

      // Shooting
      if (player.cooldown > 0) player.cooldown--;
      if ((keysPressed.current['Space'] || keysPressed.current['Enter']) && player.cooldown <= 0) {
        bulletsRef.current.push(createBullet(player));
        soundManager.playShoot();
        player.cooldown = SHOOT_COOLDOWN;
      }
    }

    // --- Enemy Spawning ---
    if (gameState.enemiesRemaining > 0 && enemiesRef.current.length < 4) {
      spawnTimer.current++;
      if (spawnTimer.current > SPAWN_INTERVAL) {
        const spawnPositions = [{x: 0, y: 0}, {x: 12*16, y: 0}, {x: 24*16, y: 0}];
        const pos = spawnPositions[Math.floor(Math.random() * 3)];
        const blocked = checkTankCollision('spawn', pos.x, pos.y, TANK_SIZE, TANK_SIZE, [player as Tank, ...enemiesRef.current]);
        
        if (!blocked) {
          let type = EntityType.ENEMY_BASIC, speed = 1.0, tier = 1, health = 1;
          const rand = Math.random();
          if (rand > 0.8) { type = EntityType.ENEMY_FAST; speed = 1.8; tier = 2; }
          else if (rand > 0.6) { type = EntityType.ENEMY_POWER; speed = 1.0; tier = 3; }
          else if (rand > 0.5) { type = EntityType.ENEMY_ARMOR; speed = 0.8; health = 4; tier = 4; }

          enemiesRef.current.push({
            id: `enemy_${Date.now()}_${Math.random()}`,
            x: pos.x, y: pos.y, width: TANK_SIZE, height: TANK_SIZE,
            type, direction: Direction.DOWN, speed, isMoving: true,
            markedForDeletion: false, cooldown: 50, tier, health
          });
          setGameState(p => ({ ...p, enemiesRemaining: p.enemiesRemaining - 1 }));
          spawnTimer.current = 0;
          // Spawn flash effect
          explosionsRef.current.push({id: Math.random().toString(), x: pos.x, y: pos.y, frame: 0, maxFrames: 10, type: 'SMALL'});
        }
      }
    }

    // --- Enemy AI ---
    enemiesRef.current.forEach(enemy => {
      const dirs = DIRECTIONS[enemy.direction];
      const nextX = enemy.x + dirs.x * enemy.speed;
      const nextY = enemy.y + dirs.y * enemy.speed;
      let blocked = false;
      if (checkWallCollision(enemy, mapRef.current, nextX, nextY)) blocked = true;
      if (checkTankCollision(enemy.id, nextX, nextY, enemy.width, enemy.height, [player as Tank, ...enemiesRef.current])) blocked = true;
      if (Math.random() < 0.01) blocked = true;

      if (!blocked) {
        enemy.x = nextX;
        enemy.y = nextY;
        enemy.isMoving = true;
      } else {
        enemy.isMoving = false;
        const rand = Math.floor(Math.random() * 4);
        enemy.direction = rand;
        if (enemy.direction === Direction.UP || enemy.direction === Direction.DOWN) enemy.x = alignToGrid(enemy.x);
        else enemy.y = alignToGrid(enemy.y);
      }

      if (enemy.cooldown > 0) enemy.cooldown--;
      else if (Math.random() < 0.03) { 
         bulletsRef.current.push(createBullet(enemy));
         enemy.cooldown = 60 + Math.random() * 60;
      }
    });

    // --- Bullets & Collisions ---
    bulletsRef.current.forEach(b => {
      const dirs = DIRECTIONS[b.direction];
      b.x += dirs.x * b.speed;
      b.y += dirs.y * b.speed;

      // Map Hit
      const hitMap = processBulletMapCollision(b, mapRef.current, (x, y, t) => {
          explosionsRef.current.push({id: Math.random().toString(), x, y, frame: 0, maxFrames: 10, type: t});
          if (t === 'SMALL') {
              soundManager.playBrickHit();
              createParticles(x, y, COLORS.BRICK, 4);
          } else {
              soundManager.playSteelHit();
          }
      });
      if (hitMap) b.markedForDeletion = true;

      // Player Hit
      if (player && !player.markedForDeletion && b.ownerType !== EntityType.PLAYER) {
         if (rectIntersect(b, player)) {
           player.markedForDeletion = true;
           b.markedForDeletion = true;
           explosionsRef.current.push({id: Math.random().toString(), x: player.x, y: player.y, frame: 0, maxFrames: 30, type: 'BIG'});
           createParticles(player.x, player.y, COLORS.PLAYER, 12);
           soundManager.playExplosion();
           setGameState(p => ({...p, lives: p.lives - 1}));
         }
      }

      // Enemy Hit
      if (b.ownerType === EntityType.PLAYER) {
        enemiesRef.current.forEach(e => {
          if (rectIntersect(b, e)) {
             b.markedForDeletion = true;
             e.health--;
             if (e.health <= 0) {
               e.markedForDeletion = true;
               explosionsRef.current.push({id: Math.random().toString(), x: e.x, y: e.y, frame: 0, maxFrames: 30, type: 'BIG'});
               createParticles(e.x, e.y, '#ffffff', 10);
               soundManager.playExplosion();
               
               let scoreAdd = 100;
               if (e.type === EntityType.ENEMY_FAST) scoreAdd = 200;
               if (e.type === EntityType.ENEMY_POWER) scoreAdd = 300;
               if (e.type === EntityType.ENEMY_ARMOR) scoreAdd = 400;
               setGameState(p => ({...p, score: p.score + scoreAdd}));
             } else {
               explosionsRef.current.push({id: Math.random().toString(), x: b.x, y: b.y, frame: 0, maxFrames: 8, type: 'SMALL'});
               soundManager.playSteelHit(); // Armor hit sound
             }
          }
        });
      }
    });

    // --- Particles Physics ---
    particlesRef.current.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.life--;
        p.size *= 0.95;
    });
    particlesRef.current = particlesRef.current.filter(p => p.life > 0);

    // --- Cleanup & Respawn ---
    bulletsRef.current = bulletsRef.current.filter(b => !b.markedForDeletion);
    enemiesRef.current = enemiesRef.current.filter(e => !e.markedForDeletion);
    if (player && player.markedForDeletion) {
       if (gameState.lives > 0) {
           playerRef.current = null; 
           setTimeout(() => {
             if (gameState.lives > 0 && !gameState.gameOver) {
                playerRef.current = {
                  id: 'player', x: 9 * 16, y: 24 * 16, width: TANK_SIZE, height: TANK_SIZE,
                  type: EntityType.PLAYER, direction: Direction.UP, speed: PLAYER_SPEED,
                  isMoving: false, markedForDeletion: false, cooldown: 0, tier: 1, health: 1
                };
             }
           }, 2000);
       } else {
           if (!gameState.gameOver) {
               setGameState(p => ({...p, gameOver: true}));
               soundManager.stopMusic();
               soundManager.playGameOver();
           }
       }
    }

    // Base Destruction
    if (mapRef.current[24][12] === 0 || mapRef.current[24][13] === 0) {
        if (!gameState.gameOver) {
            setGameState(p => ({...p, gameOver: true}));
            soundManager.stopMusic();
            soundManager.playExplosion();
            soundManager.playGameOver();
        }
    }
  }, [gameState.paused, gameState.gameOver, gameState.lives, gameState.enemiesRemaining, audioEnabled]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#222'; 
    ctx.fillRect(0, 0, SCREEN_WIDTH, SCREEN_HEIGHT);

    drawMap(ctx, mapRef.current, globalAnimFrame.current);
    enemiesRef.current.forEach(e => drawTank(ctx, e, globalAnimFrame.current));
    if (playerRef.current && !playerRef.current.markedForDeletion) {
      drawTank(ctx, playerRef.current, globalAnimFrame.current);
    }
    bulletsRef.current.forEach(b => drawBullet(ctx, b));
    drawTrees(ctx, mapRef.current);
    
    // Draw Particles
    drawParticles(ctx, particlesRef.current);

    // Draw Explosions
    explosionsRef.current.forEach((exp, i) => {
       drawExplosion(ctx, exp);
       exp.frame++;
       if (exp.frame > exp.maxFrames) explosionsRef.current.splice(i, 1);
    });
  }, []);

  useEffect(() => {
    const loop = () => {
      update();
      draw();
      requestRef.current = requestAnimationFrame(loop);
    };
    requestRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(requestRef.current!);
  }, [update, draw]);

  const handleButtonClick = (action: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.currentTarget.blur();
    action();
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-neutral-900 text-white font-mono select-none">
      <div className="flex flex-col md:flex-row gap-8 p-6 bg-gray-800 rounded-xl shadow-[0_0_40px_rgba(0,0,0,0.5)] border-4 border-gray-700">
        
        {/* Game Area */}
        <div className="relative group">
          <canvas
            ref={canvasRef}
            width={SCREEN_WIDTH}
            height={SCREEN_HEIGHT}
            className="bg-black shadow-2xl border-4 border-black"
            style={{ width: SCREEN_WIDTH * 1.6, height: SCREEN_HEIGHT * 1.6, imageRendering: 'pixelated' }} 
          />
          
          {gameState.gameOver && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-20">
              <h1 className="text-red-600 text-5xl font-black mb-4 tracking-widest drop-shadow-[4px_4px_0_#fff]">GAME OVER</h1>
              <div className="text-white mb-8 text-2xl font-bold">SCORE: {gameState.score}</div>
              <button onClick={handleButtonClick(initGame)} className="px-8 py-3 bg-white text-black font-black hover:bg-yellow-400 hover:scale-105 transition-transform">TRY AGAIN</button>
            </div>
          )}
          
          {gameState.paused && !gameState.gameOver && (
             <div className="absolute inset-0 flex items-center justify-center bg-black/40 backdrop-blur-sm z-20 animate-pulse">
               <h2 className="text-4xl font-black text-white bg-red-600 px-8 py-4 border-4 border-white tracking-widest -rotate-2">PAUSED</h2>
             </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="w-full md:w-60 flex flex-col justify-between bg-gray-700 p-5 border-2 border-gray-600 rounded shadow-inner">
           <div>
             <div className="bg-black text-white p-3 text-center font-black text-xl mb-6 border-2 border-gray-500 rounded tracking-widest">
               STAGE <span className="text-yellow-400 block text-2xl mt-1">{gameState.stage}</span>
             </div>
             
             <div className="mb-6 bg-gray-800 p-4 rounded border-l-4 border-red-500 shadow-md">
               <p className="text-red-400 text-xs mb-3 font-bold tracking-wider">ENEMIES</p>
               <div className="grid grid-cols-5 gap-1.5">
                 {Array.from({length: Math.min(20, gameState.enemiesRemaining)}).map((_, i) => (
                   <div key={i} className="w-4 h-4 rounded-sm bg-gradient-to-br from-red-500 to-red-800 border border-red-900 shadow-sm"></div>
                 ))}
               </div>
             </div>

             <div className="mb-6 bg-gray-800 p-4 rounded border-l-4 border-yellow-500 shadow-md">
               <div className="flex justify-between items-center mb-2">
                 <p className="text-yellow-500 text-xs font-bold">LIVES</p>
                 <div className="flex gap-1">
                    {Array.from({length: Math.max(0, gameState.lives)}).map((_, i) => (
                         <div key={i} className="w-4 h-4 bg-yellow-500 rounded-sm"></div>
                    ))}
                 </div>
               </div>
               <div className="text-right border-t border-gray-700 pt-2">
                 <p className="text-orange-400 text-xs mb-1 font-bold">SCORE</p>
                 <div className="text-2xl font-black text-white tracking-wider">{gameState.score}</div>
               </div>
             </div>
           </div>

           <div className="space-y-3">
             {!playerRef.current ? (
               <button onClick={handleButtonClick(initGame)} className="flex items-center justify-center gap-2 w-full py-3 bg-green-600 hover:bg-green-500 text-white font-bold rounded shadow-[0_4px_0_#1a501a] active:shadow-none active:translate-y-1 transition-all">
                 <Play size={20} fill="currentColor" /> START GAME
               </button>
             ) : (
                <button onClick={handleButtonClick(togglePause)} className="flex items-center justify-center gap-2 w-full py-3 bg-yellow-600 hover:bg-yellow-500 text-white font-bold rounded shadow-[0_4px_0_#854d0e] active:shadow-none active:translate-y-1 transition-all">
                  {gameState.paused ? <Play size={20} fill="currentColor"/> : <Pause size={20} fill="currentColor"/>} 
                  {gameState.paused ? "RESUME" : "PAUSE"}
                </button>
             )}
             <button onClick={handleButtonClick(resetGame)} className="flex items-center justify-center gap-2 w-full py-3 bg-gray-600 hover:bg-gray-500 text-white font-bold rounded shadow-[0_4px_0_#374151] active:shadow-none active:translate-y-1 transition-all">
               <RotateCcw size={20} /> RESET
             </button>
           </div>
        </div>
      </div>
    </div>
  );
};

export default GameCanvas;