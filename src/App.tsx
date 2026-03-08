/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  Play, 
  Pause, 
  RotateCcw, 
  Gamepad2, 
  ChevronUp, 
  ChevronDown, 
  ChevronLeft, 
  ChevronRight
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useInterval } from './hooks/useInterval';
import { 
  Point, 
  Direction, 
  GameStatus, 
  FoodType, 
  Food, 
  GRID_SIZE, 
  INITIAL_SPEED, 
  MIN_SPEED, 
  SPEED_INCREMENT 
} from './types';

export default function App() {
  // Game State
  const [snake, setSnake] = useState<Point[]>([{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }]);
  const [food, setFood] = useState<Food | null>(null);
  const [direction, setDirection] = useState<Direction>(Direction.UP);
  const [nextDirection, setNextDirection] = useState<Direction>(Direction.UP);
  const [status, setStatus] = useState<GameStatus>(GameStatus.IDLE);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('neon-snake-highscore');
    return saved ? parseInt(saved, 10) : 0;
  });
  const [speed, setSpeed] = useState(INITIAL_SPEED);
  const [level, setLevel] = useState(1);

  // Refs for canvas and audio
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtx = useRef<AudioContext | null>(null);

  // Sound generator
  const playSound = (freq: number, type: OscillatorType = 'sine', duration: number = 0.1) => {
    try {
      if (!audioCtx.current) {
        audioCtx.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      if (audioCtx.current.state === 'suspended') {
        audioCtx.current.resume();
      }
      const osc = audioCtx.current.createOscillator();
      const gain = audioCtx.current.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.current.currentTime);
      gain.gain.setValueAtTime(0.05, audioCtx.current.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.current.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.current.destination);
      osc.start();
      osc.stop(audioCtx.current.currentTime + duration);
    } catch (e) {
      console.warn('Audio context failed to start', e);
    }
  };

  // Generate food
  const generateFood = useCallback((currentSnake: Point[]): Food => {
    let newFood: Point;
    while (true) {
      newFood = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE),
      };
      if (!currentSnake.some(segment => segment.x === newFood.x && segment.y === newFood.y)) {
        break;
      }
    }

    const rand = Math.random();
    let type = FoodType.NORMAL;
    if (rand > 0.95) type = FoodType.SPEED;
    else if (rand > 0.9) type = FoodType.GOLDEN;
    else if (rand > 0.85) type = FoodType.SLOW;

    return { position: newFood, type };
  }, []);

  // Initialize game
  const startGame = () => {
    setSnake([{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }]);
    setDirection(Direction.UP);
    setNextDirection(Direction.UP);
    setScore(0);
    setSpeed(INITIAL_SPEED);
    setLevel(1);
    setFood(generateFood([{ x: 10, y: 10 }, { x: 10, y: 11 }, { x: 10, y: 12 }]));
    setStatus(GameStatus.PLAYING);
    playSound(440, 'sine', 0.2);
  };

  // Game Loop
  const moveSnake = useCallback(() => {
    if (status !== GameStatus.PLAYING) return;

    setSnake(prevSnake => {
      const head = prevSnake[0];
      const newHead = { ...head };
      setDirection(nextDirection);

      switch (nextDirection) {
        case Direction.UP: newHead.y -= 1; break;
        case Direction.DOWN: newHead.y += 1; break;
        case Direction.LEFT: newHead.x -= 1; break;
        case Direction.RIGHT: newHead.x += 1; break;
      }

      // Check collisions
      if (
        newHead.x < 0 || newHead.x >= GRID_SIZE ||
        newHead.y < 0 || newHead.y >= GRID_SIZE ||
        prevSnake.some(segment => segment.x === newHead.x && segment.y === newHead.y)
      ) {
        setStatus(GameStatus.GAME_OVER);
        playSound(110, 'sawtooth', 0.5);
        if (score > highScore) {
          setHighScore(score);
          localStorage.setItem('neon-snake-highscore', score.toString());
          confetti({
            particleCount: 150,
            spread: 70,
            origin: { y: 0.6 },
            colors: ['#00ff9d', '#ff007f', '#00d4ff']
          });
        }
        return prevSnake;
      }

      const newSnake = [newHead, ...prevSnake];

      // Check food
      if (food && newHead.x === food.position.x && newHead.y === food.position.y) {
        let points = 10;
        let speedChange = SPEED_INCREMENT;

        switch (food.type) {
          case FoodType.GOLDEN:
            points = 50;
            playSound(880, 'sine', 0.2);
            break;
          case FoodType.SPEED:
            speedChange = SPEED_INCREMENT * 4;
            playSound(660, 'square', 0.1);
            break;
          case FoodType.SLOW:
            speedChange = -SPEED_INCREMENT * 2;
            playSound(330, 'sine', 0.3);
            break;
          default:
            playSound(523.25, 'sine', 0.1);
        }

        setScore(s => s + points);
        setSpeed(s => Math.max(MIN_SPEED, s - speedChange));
        setFood(generateFood(newSnake));
        
        // Level up every 100 points
        if (Math.floor((score + points) / 100) > Math.floor(score / 100)) {
          setLevel(l => l + 1);
          playSound(1046.5, 'sine', 0.4);
        }
      } else {
        newSnake.pop();
      }

      return newSnake;
    });
  }, [status, nextDirection, food, generateFood, score, highScore]);

  useInterval(moveSnake, status === GameStatus.PLAYING ? speed : null);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowUp': 
        case 'w':
        case 'W':
          if (direction !== Direction.DOWN) setNextDirection(Direction.UP); 
          break;
        case 'ArrowDown': 
        case 's':
        case 'S':
          if (direction !== Direction.UP) setNextDirection(Direction.DOWN); 
          break;
        case 'ArrowLeft': 
        case 'a':
        case 'A':
          if (direction !== Direction.RIGHT) setNextDirection(Direction.LEFT); 
          break;
        case 'ArrowRight': 
        case 'd':
        case 'D':
          if (direction !== Direction.LEFT) setNextDirection(Direction.RIGHT); 
          break;
        case ' ': 
          if (status === GameStatus.PLAYING) setStatus(GameStatus.PAUSED);
          else if (status === GameStatus.PAUSED) setStatus(GameStatus.PLAYING);
          else if (status === GameStatus.IDLE || status === GameStatus.GAME_OVER) startGame();
          break;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [direction, status]);

  // Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cellSize = canvas.width / GRID_SIZE;

    // Clear
    ctx.fillStyle = '#0a0a0c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines (subtle)
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID_SIZE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cellSize, 0);
      ctx.lineTo(i * cellSize, canvas.height);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * cellSize);
      ctx.lineTo(canvas.width, i * cellSize);
      ctx.stroke();
    }

    // Food
    if (food) {
      let color = '#00ff9d'; // Normal
      let glow = 'rgba(0, 255, 157, 0.6)';

      if (food.type === FoodType.GOLDEN) {
        color = '#f0ff00';
        glow = 'rgba(240, 255, 0, 0.8)';
      } else if (food.type === FoodType.SPEED) {
        color = '#ff007f';
        glow = 'rgba(255, 0, 127, 0.8)';
      } else if (food.type === FoodType.SLOW) {
        color = '#00d4ff';
        glow = 'rgba(0, 212, 255, 0.8)';
      }

      ctx.shadowBlur = 15;
      ctx.shadowColor = glow;
      ctx.fillStyle = color;
      
      // Draw rounded food
      const r = cellSize / 2.5;
      const x = food.position.x * cellSize + cellSize / 2;
      const y = food.position.y * cellSize + cellSize / 2;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    // Snake
    snake.forEach((segment, index) => {
      const isHead = index === 0;
      ctx.shadowBlur = isHead ? 20 : 10;
      ctx.shadowColor = 'rgba(0, 255, 157, 0.5)';
      ctx.fillStyle = isHead ? '#00ff9d' : `rgba(0, 255, 157, ${Math.max(0.3, 1 - index / snake.length)})`;
      
      const padding = 2;
      const x = segment.x * cellSize + padding;
      const y = segment.y * cellSize + padding;
      const size = cellSize - padding * 2;
      
      // Rounded rectangles for snake body
      const radius = isHead ? 6 : 4;
      ctx.beginPath();
      ctx.roundRect(x, y, size, size, radius);
      ctx.fill();

      // Eyes for the head
      if (isHead) {
        ctx.fillStyle = '#000';
        ctx.shadowBlur = 0;
        const eyeSize = 3;
        const eyeOffset = 5;
        
        if (direction === Direction.UP || direction === Direction.DOWN) {
          ctx.fillRect(x + eyeOffset, y + (direction === Direction.UP ? 4 : size - 7), eyeSize, eyeSize);
          ctx.fillRect(x + size - eyeOffset - eyeSize, y + (direction === Direction.UP ? 4 : size - 7), eyeSize, eyeSize);
        } else {
          ctx.fillRect(x + (direction === Direction.LEFT ? 4 : size - 7), y + eyeOffset, eyeSize, eyeSize);
          ctx.fillRect(x + (direction === Direction.LEFT ? 4 : size - 7), y + size - eyeOffset - eyeSize, eyeSize, eyeSize);
        }
      }
    });

    // Game Over Overlay
    if (status === GameStatus.GAME_OVER) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }, [snake, food, status, direction]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 font-sans select-none overflow-hidden bg-[#0a0a0c]">
      {/* Header Stats */}
      <div className="w-full max-w-[400px] flex justify-between items-end mb-6">
        <div className="flex flex-col">
          <h1 className="text-3xl font-bold tracking-tighter text-[#00d4ff] flex items-center gap-2">
            <Gamepad2 className="w-8 h-8" />
            NEON SNAKE <span className="text-xs bg-[#00d4ff]/20 text-[#00d4ff] px-2 py-0.5 rounded-full">PRO</span>
          </h1>
          <div className="flex gap-4 mt-1">
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-widest text-white/40 font-mono">Score</span>
              <span className="text-2xl font-mono font-bold text-[#00ff9d]">{score.toString().padStart(4, '0')}</span>
            </div>
            <div className="flex flex-col">
              <span className="text-[10px] uppercase tracking-widest text-white/40 font-mono">Level</span>
              <span className="text-2xl font-mono font-bold text-[#ff007f]">{level}</span>
            </div>
          </div>
        </div>
        
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-2 text-white/60 mb-1">
            <Trophy className="w-4 h-4 text-[#f0ff00]" />
            <span className="text-[10px] uppercase tracking-widest font-mono">Best</span>
          </div>
          <span className="text-2xl font-mono font-bold text-[#f0ff00]">{highScore.toString().padStart(4, '0')}</span>
        </div>
      </div>

      {/* Main Game Area */}
      <div className="relative group">
        <div className="absolute -inset-1 bg-gradient-to-r from-[#00ff9d] via-[#00d4ff] to-[#ff007f] rounded-xl blur opacity-20 group-hover:opacity-40 transition duration-1000"></div>
        <div className="relative bg-[#151619] rounded-xl p-2 border border-white/10 shadow-2xl">
          <canvas
            ref={canvasRef}
            width={400}
            height={400}
            className="rounded-lg touch-none"
            style={{ width: 'min(90vw, 400px)', height: 'min(90vw, 400px)' }}
          />

          {/* Overlays */}
          <AnimatePresence>
            {status === GameStatus.IDLE && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm rounded-lg"
              >
                <motion.div
                  animate={{ scale: [1, 1.05, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                >
                  <Play className="w-16 h-16 text-[#00ff9d] mb-4 cursor-pointer" onClick={startGame} />
                </motion.div>
                <p className="text-white/60 text-sm font-mono uppercase tracking-widest">Press Space to Start</p>
              </motion.div>
            )}

            {status === GameStatus.PAUSED && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-sm rounded-lg"
              >
                <Pause className="w-16 h-16 text-[#00d4ff] mb-4 cursor-pointer" onClick={() => setStatus(GameStatus.PLAYING)} />
                <p className="text-white/60 text-sm font-mono uppercase tracking-widest">Paused</p>
              </motion.div>
            )}

            {status === GameStatus.GAME_OVER && (
              <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur-md rounded-lg p-8 text-center"
              >
                <h2 className="text-4xl font-black text-[#ff007f] mb-2 tracking-tighter">GAME OVER</h2>
                <p className="text-white/60 mb-6 font-mono">Final Score: {score}</p>
                <button 
                  onClick={startGame}
                  className="flex items-center gap-2 bg-[#ff007f] hover:bg-[#ff007f]/80 text-white px-6 py-3 rounded-full font-bold transition-all active:scale-95 shadow-lg shadow-[#ff007f]/20"
                >
                  <RotateCcw className="w-5 h-5" />
                  TRY AGAIN
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Controls */}
      <div className="mt-8 grid grid-cols-3 gap-2 md:hidden">
        <div />
        <button 
          className="w-14 h-14 bg-white/5 rounded-xl flex items-center justify-center active:bg-white/20 border border-white/10"
          onPointerDown={() => direction !== Direction.DOWN && setNextDirection(Direction.UP)}
        >
          <ChevronUp className="w-8 h-8 text-white/60" />
        </button>
        <div />
        <button 
          className="w-14 h-14 bg-white/5 rounded-xl flex items-center justify-center active:bg-white/20 border border-white/10"
          onPointerDown={() => direction !== Direction.RIGHT && setNextDirection(Direction.LEFT)}
        >
          <ChevronLeft className="w-8 h-8 text-white/60" />
        </button>
        <button 
          className="w-14 h-14 bg-white/5 rounded-xl flex items-center justify-center active:bg-white/20 border border-white/10"
          onPointerDown={() => {
            if (status === GameStatus.PLAYING) setStatus(GameStatus.PAUSED);
            else if (status === GameStatus.PAUSED) setStatus(GameStatus.PLAYING);
            else startGame();
          }}
        >
          {status === GameStatus.PLAYING ? <Pause className="w-6 h-6 text-white/60" /> : <Play className="w-6 h-6 text-white/60" />}
        </button>
        <button 
          className="w-14 h-14 bg-white/5 rounded-xl flex items-center justify-center active:bg-white/20 border border-white/10"
          onPointerDown={() => direction !== Direction.LEFT && setNextDirection(Direction.RIGHT)}
        >
          <ChevronRight className="w-8 h-8 text-white/60" />
        </button>
        <div />
        <button 
          className="w-14 h-14 bg-white/5 rounded-xl flex items-center justify-center active:bg-white/20 border border-white/10"
          onPointerDown={() => direction !== Direction.UP && setNextDirection(Direction.DOWN)}
        >
          <ChevronDown className="w-8 h-8 text-white/60" />
        </button>
        <div />
      </div>

      {/* Legend / Powerups */}
      <div className="mt-8 flex flex-wrap justify-center gap-6 text-[10px] font-mono uppercase tracking-widest text-white/40">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#00ff9d] shadow-[0_0_8px_rgba(0,255,157,0.5)]" />
          <span>Normal +10</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#f0ff00] shadow-[0_0_8px_rgba(240,255,0,0.5)]" />
          <span>Star +50</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#ff007f] shadow-[0_0_8px_rgba(255,0,127,0.5)]" />
          <span>Speed Boost</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-[#00d4ff] shadow-[0_0_8px_rgba(0,212,255,0.5)]" />
          <span>Slow Down</span>
        </div>
      </div>

      {/* Footer Info */}
      <div className="mt-auto pt-8 text-white/20 text-[10px] font-mono uppercase tracking-[0.2em] flex items-center gap-4">
        <span>Use Arrows or WASD to move</span>
        <span className="w-1 h-1 bg-white/20 rounded-full" />
        <span>Space to Pause</span>
      </div>
    </div>
  );
}
