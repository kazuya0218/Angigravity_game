/**
 * GameEngine - Neon Breakout Prime Engine
 */
class NeonBreakout {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        
        // Canvas dimensions
        this.width = this.canvas.width;
        this.height = this.canvas.height;

        // UI Elements
        this.scoreValEl = document.getElementById('scoreVal');
        this.highScoreValEl = document.getElementById('highScoreVal');
        this.levelValEl = document.getElementById('levelVal');
        this.livesValEl = document.getElementById('livesVal');
        this.powerupBarEl = document.getElementById('powerupBar');

        this.startScreen = document.getElementById('startScreen');
        this.pauseScreen = document.getElementById('pauseScreen');
        this.gameOverScreen = document.getElementById('gameOverScreen');
        this.levelClearScreen = document.getElementById('levelClearScreen');

        this.startBtn = document.getElementById('startBtn');
        this.resumeBtn = document.getElementById('resumeBtn');
        this.restartBtn = document.getElementById('restartBtn');
        this.nextLevelBtn = document.getElementById('nextLevelBtn');

        // State Variables
        this.state = 'START'; // 'START', 'PLAYING', 'PAUSED', 'GAMEOVER', 'LEVELCLEAR'
        this.score = 0;
        this.highScore = parseInt(localStorage.getItem('neon_breakout_highscore') || '0', 10);
        this.level = 1;
        this.lives = 3;
        this.combo = 0;

        // Paddle Configuration
        this.defaultPaddleWidth = 110;
        this.paddle = {
            x: (this.width - 110) / 2,
            y: this.height - 30,
            width: this.defaultPaddleWidth,
            height: 14,
            speed: 9,
            dx: 0,
            hasLaser: false,
            color: '#00f3ff'
        };

        // Entities
        this.balls = [];
        this.bricks = [];
        this.powerups = [];
        this.lasers = [];

        // Active Powerup Timers
        this.activeBuffs = {
            expand: 0,
            laser: 0,
            slow: 0,
            fireball: 0
        };

        // Inputs
        this.keys = { left: false, right: false, space: false };
        this.mousePos = null;

        // Brick Constants
        this.brickRows = 5;
        this.brickCols = 9;
        this.brickPadding = 8;
        this.brickOffsetTop = 50;
        this.brickOffsetLeft = 35;
        this.brickWidth = (this.width - (this.brickOffsetLeft * 2) - (this.brickPadding * (this.brickCols - 1))) / this.brickCols;
        this.brickHeight = 22;

        this.highScoreValEl.textContent = this.highScore;

        this.bindEvents();
        this.gameLoop = this.gameLoop.bind(this);
        requestAnimationFrame(this.gameLoop);
    }

    bindEvents() {
        // Keyboard controls
        window.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = true;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = true;
            if (e.key === ' ') {
                this.keys.space = true;
                if (this.state === 'PLAYING' && this.paddle.hasLaser) {
                    this.shootLaser();
                }
            }
            if (e.key === 'p' || e.key === 'P') {
                this.togglePause();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
            if (e.key === ' ') this.keys.space = false;
        });

        // Mouse controls
        this.canvas.addEventListener('mousemove', (e) => {
            const rect = this.canvas.getBoundingClientRect();
            this.mousePos = e.clientX - rect.left;
        });

        this.canvas.addEventListener('click', () => {
            if (this.state === 'PLAYING' && this.paddle.hasLaser) {
                this.shootLaser();
            }
        });

        // Touch controls
        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                const rect = this.canvas.getBoundingClientRect();
                this.mousePos = e.touches[0].clientX - rect.left;
            }
        }, { passive: true });

        // Buttons
        this.startBtn.addEventListener('click', () => this.startGame());
        this.resumeBtn.addEventListener('click', () => this.togglePause());
        this.restartBtn.addEventListener('click', () => this.startGame());
        this.nextLevelBtn.addEventListener('click', () => this.nextLevel());
    }

    startGame() {
        window.soundEngine.init();
        this.score = 0;
        this.level = 1;
        this.lives = 3;
        this.resetStage();
        this.updateHUD();
        this.setState('PLAYING');
    }

    nextLevel() {
        this.level++;
        this.resetStage();
        this.updateHUD();
        this.setState('PLAYING');
    }

    resetStage() {
        this.paddle.width = this.defaultPaddleWidth;
        this.paddle.x = (this.width - this.paddle.width) / 2;
        this.paddle.hasLaser = false;
        this.activeBuffs = { expand: 0, laser: 0, slow: 0, fireball: 0 };
        this.powerups = [];
        this.lasers = [];
        this.combo = 0;

        window.particleManager.clear();
        this.createBricks();
        this.resetBall();
        this.updatePowerupBadges();
    }

    resetBall() {
        this.balls = [{
            x: this.paddle.x + this.paddle.width / 2,
            y: this.paddle.y - 12,
            dx: (Math.random() > 0.5 ? 1 : -1) * (4 + Math.min(this.level * 0.5, 3)),
            dy: -(4 + Math.min(this.level * 0.5, 3)),
            radius: 8,
            isFireball: false,
            color: '#00f3ff',
            trail: []
        }];
    }

    setState(newState) {
        this.state = newState;
        this.startScreen.classList.add('hidden');
        this.pauseScreen.classList.add('hidden');
        this.gameOverScreen.classList.add('hidden');
        this.levelClearScreen.classList.add('hidden');

        if (newState === 'START') this.startScreen.classList.remove('hidden');
        if (newState === 'PAUSED') this.pauseScreen.classList.remove('hidden');
        if (newState === 'GAMEOVER') {
            document.getElementById('finalScoreVal').textContent = this.score;
            document.getElementById('finalLevelVal').textContent = this.level;
            this.gameOverScreen.classList.remove('hidden');
            window.soundEngine.playGameOver();
        }
        if (newState === 'LEVELCLEAR') {
            this.levelClearScreen.classList.remove('hidden');
            window.soundEngine.playLevelClear();
        }
    }

    togglePause() {
        if (this.state === 'PLAYING') {
            this.setState('PAUSED');
        } else if (this.state === 'PAUSED') {
            this.setState('PLAYING');
        }
    }

    createBricks() {
        this.bricks = [];
        const rows = Math.min(4 + Math.floor(this.level / 2), 8);
        const palette = ['#ff007f', '#00f3ff', '#ffb700', '#9d00ff', '#00ff66'];

        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < this.brickCols; c++) {
                // Procedural variation based on level
                const color = palette[(r + this.level) % palette.length];
                let hp = 1;
                let type = 'normal';

                const rand = Math.random();
                if (rand < 0.1) {
                    type = 'bomb'; // Explosive
                } else if (rand < 0.25 && r > 0) {
                    type = 'hard'; // Requires 2 hits
                    hp = 2;
                } else if (rand < 0.35) {
                    type = 'powerup';
                }

                this.bricks.push({
                    x: this.brickOffsetLeft + c * (this.brickWidth + this.brickPadding),
                    y: this.brickOffsetTop + r * (this.brickHeight + this.brickPadding),
                    width: this.brickWidth,
                    height: this.brickHeight,
                    hp: hp,
                    maxHp: hp,
                    color: color,
                    type: type,
                    alive: true
                });
            }
        }
    }

    shootLaser() {
        if (this.lasers.length >= 6) return;
        window.soundEngine.playLaser();
        this.lasers.push({ x: this.paddle.x + 10, y: this.paddle.y, width: 4, height: 14, dy: -12 });
        this.lasers.push({ x: this.paddle.x + this.paddle.width - 14, y: this.paddle.y, width: 4, height: 14, dy: -12 });
    }

    spawnPowerup(x, y) {
        const types = ['MULTIBALL', 'EXPAND', 'LASER', 'SLOW', 'FIREBALL', 'HEART'];
        const type = types[Math.floor(Math.random() * types.length)];
        const colors = {
            MULTIBALL: '#00f3ff',
            EXPAND: '#00ff66',
            LASER: '#ff007f',
            SLOW: '#ffb700',
            FIREBALL: '#ff3300',
            HEART: '#ff0055'
        };

        this.powerups.push({
            x: x,
            y: y,
            width: 24,
            height: 24,
            type: type,
            color: colors[type],
            dy: 2.2
        });
    }

    applyPowerup(type) {
        window.soundEngine.playPowerup();
        const duration = 400; // frames (~7-8 seconds)

        if (type === 'MULTIBALL') {
            const baseBall = this.balls[0] || { x: this.paddle.x + this.paddle.width / 2, y: this.paddle.y - 12 };
            for (let i = 0; i < 2; i++) {
                const angle = (Math.random() * Math.PI / 2) - Math.PI / 4;
                const speed = 5;
                this.balls.push({
                    x: baseBall.x,
                    y: baseBall.y,
                    dx: Math.sin(angle) * speed * (i === 0 ? 1 : -1),
                    dy: -Math.cos(angle) * speed,
                    radius: 8,
                    isFireball: this.activeBuffs.fireball > 0,
                    color: this.activeBuffs.fireball > 0 ? '#ff3300' : '#00f3ff',
                    trail: []
                });
            }
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'MULTI BALL!', '#00f3ff', 20);
        } else if (type === 'EXPAND') {
            this.paddle.width = 170;
            this.activeBuffs.expand = duration;
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'PADDLE EXPAND!', '#00ff66', 20);
        } else if (type === 'LASER') {
            this.paddle.hasLaser = true;
            this.activeBuffs.laser = duration;
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'LASER CANNON!', '#ff007f', 20);
        } else if (type === 'SLOW') {
            this.activeBuffs.slow = duration;
            this.balls.forEach(b => {
                b.dx *= 0.7;
                b.dy *= 0.7;
            });
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'TIME SLOW!', '#ffb700', 20);
        } else if (type === 'FIREBALL') {
            this.activeBuffs.fireball = duration;
            this.balls.forEach(b => {
                b.isFireball = true;
                b.color = '#ff3300';
            });
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'FIREBALL!', '#ff3300', 20);
        } else if (type === 'HEART') {
            this.lives++;
            this.updateHUD();
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, '+1 LIFE!', '#ff0055', 20);
        }

        this.updatePowerupBadges();
    }

    updatePowerupBadges() {
        this.powerupBarEl.innerHTML = '';
        const buffNames = {
            expand: 'EXPAND',
            laser: 'LASER',
            slow: 'SLOW',
            fireball: 'FIREBALL'
        };

        for (const [key, time] of Object.entries(this.activeBuffs)) {
            if (time > 0) {
                const badge = document.createElement('div');
                badge.className = 'powerup-badge';
                badge.innerHTML = `<span>${buffNames[key]}</span> <small>${Math.ceil(time / 60)}s</small>`;
                this.powerupBarEl.appendChild(badge);
            }
        }
    }

    update() {
        if (this.state !== 'PLAYING') return;

        // Buff Timers
        for (const key in this.activeBuffs) {
            if (this.activeBuffs[key] > 0) {
                this.activeBuffs[key]--;
                if (this.activeBuffs[key] <= 0) {
                    if (key === 'expand') this.paddle.width = this.defaultPaddleWidth;
                    if (key === 'laser') this.paddle.hasLaser = false;
                    if (key === 'fireball') {
                        this.balls.forEach(b => { b.isFireball = false; b.color = '#00f3ff'; });
                    }
                    this.updatePowerupBadges();
                }
            }
        }
        if (Math.random() < 0.05) this.updatePowerupBadges();

        // Paddle Movement
        if (this.mousePos !== null) {
            this.paddle.x = this.mousePos - this.paddle.width / 2;
        } else {
            if (this.keys.left) this.paddle.x -= this.paddle.speed;
            if (this.keys.right) this.paddle.x += this.paddle.speed;
        }

        // Keep paddle inside canvas
        if (this.paddle.x < 0) this.paddle.x = 0;
        if (this.paddle.x + this.paddle.width > this.width) this.paddle.x = this.width - this.paddle.width;

        // Lasers Movement
        for (let i = this.lasers.length - 1; i >= 0; i--) {
            const l = this.lasers[i];
            l.y += l.dy;

            // Check hit brick
            for (let b of this.bricks) {
                if (b.alive && l.x > b.x && l.x < b.x + b.width && l.y > b.y && l.y < b.y + b.height) {
                    this.damageBrick(b, l.x, l.y);
                    this.lasers.splice(i, 1);
                    break;
                }
            }

            if (l.y < 0) this.lasers.splice(i, 1);
        }

        // Powerups Falling
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const p = this.powerups[i];
            p.y += p.dy;

            // Check paddle catch
            if (p.y + p.height >= this.paddle.y &&
                p.x + p.width >= this.paddle.x &&
                p.x <= this.paddle.x + this.paddle.width) {
                this.applyPowerup(p.type);
                this.powerups.splice(i, 1);
                continue;
            }

            if (p.y > this.height) this.powerups.splice(i, 1);
        }

        // Balls Movement & Collision
        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];

            // Trail
            ball.trail.push({ x: ball.x, y: ball.y });
            if (ball.trail.length > 8) ball.trail.shift();

            ball.x += ball.dx;
            ball.y += ball.dy;

            // Wall Collisions
            if (ball.x - ball.radius < 0) {
                ball.x = ball.radius;
                ball.dx = -ball.dx;
                window.soundEngine.playBounce();
            } else if (ball.x + ball.radius > this.width) {
                ball.x = this.width - ball.radius;
                ball.dx = -ball.dx;
                window.soundEngine.playBounce();
            }

            if (ball.y - ball.radius < 0) {
                ball.y = ball.radius;
                ball.dy = -ball.dy;
                window.soundEngine.playBounce();
            }

            // Paddle Collision
            if (ball.dy > 0 &&
                ball.y + ball.radius >= this.paddle.y &&
                ball.y - ball.radius <= this.paddle.y + this.paddle.height &&
                ball.x >= this.paddle.x &&
                ball.x <= this.paddle.x + this.paddle.width) {
                
                // Calculate hit position (-1 to 1)
                const hitPos = (ball.x - (this.paddle.x + this.paddle.width / 2)) / (this.paddle.width / 2);
                const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
                const angle = hitPos * (Math.PI / 3); // Max 60 deg angle

                ball.dx = speed * Math.sin(angle);
                ball.dy = -speed * Math.cos(angle);
                ball.y = this.paddle.y - ball.radius;

                window.soundEngine.playPaddleHit();
                window.particleManager.createSparks(ball.x, ball.y, '#00f3ff', 6);
                this.combo = 0; // Reset combo multiplier
            }

            // Brick Collisions
            for (let b of this.bricks) {
                if (!b.alive) continue;

                if (ball.x + ball.radius > b.x &&
                    ball.x - ball.radius < b.x + b.width &&
                    ball.y + ball.radius > b.y &&
                    ball.y - ball.radius < b.y + b.height) {
                    
                    this.damageBrick(b, ball.x, ball.y);

                    // Rebound ball unless fireball
                    if (!ball.isFireball) {
                        const prevX = ball.x - ball.dx;
                        const prevY = ball.y - ball.dy;

                        if (prevX + ball.radius <= b.x || prevX - ball.radius >= b.x + b.width) {
                            ball.dx = -ball.dx;
                        } else {
                            ball.dy = -ball.dy;
                        }
                    }
                    break;
                }
            }

            // Ball Out of Bottom
            if (ball.y - ball.radius > this.height) {
                this.balls.splice(i, 1);
            }
        }

        // Check if all balls lost
        if (this.balls.length === 0) {
            this.lives--;
            window.soundEngine.playLifeLost();
            this.updateHUD();

            if (this.lives <= 0) {
                this.setState('GAMEOVER');
            } else {
                this.resetBall();
            }
        }

        // Check level clear
        const remainingBricks = this.bricks.filter(b => b.alive);
        if (remainingBricks.length === 0) {
            this.setState('LEVELCLEAR');
        }

        window.particleManager.update();
    }

    damageBrick(b, hitX, hitY) {
        b.hp--;
        this.combo++;
        const points = 100 * this.combo;
        this.score += points;

        window.particleManager.addFloatingText(hitX, hitY, `+${points}`, b.color, 16 + Math.min(this.combo, 10));

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('neon_breakout_highscore', this.highScore);
        }
        this.updateHUD();

        if (b.hp <= 0) {
            b.alive = false;
            window.soundEngine.playBrickBreak(this.combo);
            window.particleManager.createExplosion(b.x + b.width / 2, b.y + b.height / 2, b.color, 15);

            if (b.type === 'bomb') {
                window.soundEngine.playExplosion();
                this.explodeBricksAround(b);
            } else if (b.type === 'powerup' || Math.random() < 0.2) {
                this.spawnPowerup(b.x + b.width / 2, b.y + b.height / 2);
            }
        } else {
            window.soundEngine.playBounce();
            window.particleManager.createSparks(hitX, hitY, b.color, 8);
        }
    }

    explodeBricksAround(centerBrick) {
        const radius = 90;
        const cx = centerBrick.x + centerBrick.width / 2;
        const cy = centerBrick.y + centerBrick.height / 2;

        window.particleManager.createExplosion(cx, cy, '#ff007f', 35, 1.8);

        for (let b of this.bricks) {
            if (!b.alive) continue;
            const bx = b.x + b.width / 2;
            const by = b.y + b.height / 2;
            const dist = Math.hypot(cx - bx, cy - by);

            if (dist <= radius) {
                b.alive = false;
                this.score += 150;
                window.particleManager.createExplosion(bx, by, b.color, 12);
            }
        }
    }

    updateHUD() {
        this.scoreValEl.textContent = this.score;
        this.highScoreValEl.textContent = this.highScore;
        this.levelValEl.textContent = this.level;
        this.livesValEl.textContent = '♥'.repeat(Math.max(0, this.lives));
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        // Grid Background Lines
        this.ctx.strokeStyle = 'rgba(0, 243, 255, 0.04)';
        this.ctx.lineWidth = 1;
        for (let x = 0; x < this.width; x += 40) {
            this.ctx.beginPath();
            this.ctx.moveTo(x, 0);
            this.ctx.lineTo(x, this.height);
            this.ctx.stroke();
        }
        for (let y = 0; y < this.height; y += 40) {
            this.ctx.beginPath();
            this.ctx.moveTo(0, y);
            this.ctx.lineTo(this.width, y);
            this.ctx.stroke();
        }

        // Draw Bricks
        for (let b of this.bricks) {
            if (!b.alive) continue;

            this.ctx.save();
            this.ctx.shadowColor = b.color;
            this.ctx.shadowBlur = 10;
            this.ctx.fillStyle = b.color;

            if (b.type === 'hard' && b.hp === 1) {
                this.ctx.globalAlpha = 0.5; // Damaged state
            }

            this.ctx.beginPath();
            this.ctx.roundRect(b.x, b.y, b.width, b.height, 4);
            this.ctx.fill();

            // Inner highlight border
            this.ctx.strokeStyle = '#ffffff';
            this.ctx.lineWidth = 1;
            this.ctx.globalAlpha = 0.4;
            this.ctx.stroke();

            // Icons for special bricks
            if (b.type === 'bomb') {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.font = '10px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('💣', b.x + b.width / 2, b.y + b.height / 2 + 3);
            } else if (b.type === 'powerup') {
                this.ctx.fillStyle = '#ffffff';
                this.ctx.font = '10px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.fillText('★', b.x + b.width / 2, b.y + b.height / 2 + 3);
            }

            this.ctx.restore();
        }

        // Draw Paddle
        this.ctx.save();
        this.ctx.shadowColor = this.paddle.color;
        this.ctx.shadowBlur = 15;
        this.ctx.fillStyle = this.paddle.color;
        this.ctx.beginPath();
        this.ctx.roundRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height, 7);
        this.ctx.fill();

        // Laser Guns on paddle
        if (this.paddle.hasLaser) {
            this.ctx.fillStyle = '#ff007f';
            this.ctx.fillRect(this.paddle.x + 6, this.paddle.y - 6, 8, 8);
            this.ctx.fillRect(this.paddle.x + this.paddle.width - 14, this.paddle.y - 6, 8, 8);
        }
        this.ctx.restore();

        // Draw Lasers
        this.lasers.forEach(l => {
            this.ctx.save();
            this.ctx.shadowColor = '#ff007f';
            this.ctx.shadowBlur = 12;
            this.ctx.fillStyle = '#ff007f';
            this.ctx.fillRect(l.x, l.y, l.width, l.height);
            this.ctx.restore();
        });

        // Draw Powerup Items
        this.powerups.forEach(p => {
            this.ctx.save();
            this.ctx.shadowColor = p.color;
            this.ctx.shadowBlur = 12;
            this.ctx.fillStyle = p.color;
            this.ctx.beginPath();
            this.ctx.arc(p.x, p.y, p.width / 2, 0, Math.PI * 2);
            this.ctx.fill();

            this.ctx.fillStyle = '#000000';
            this.ctx.font = 'bold 9px Orbitron, sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.fillText(p.type[0], p.x, p.y + 3);
            this.ctx.restore();
        });

        // Draw Balls & Trails
        this.balls.forEach(ball => {
            // Ball Trails
            ball.trail.forEach((t, idx) => {
                this.ctx.save();
                this.ctx.globalAlpha = (idx / ball.trail.length) * 0.4;
                this.ctx.fillStyle = ball.color;
                this.ctx.beginPath();
                this.ctx.arc(t.x, t.y, ball.radius * (idx / ball.trail.length), 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.restore();
            });

            // Main Ball
            this.ctx.save();
            this.ctx.shadowColor = ball.color;
            this.ctx.shadowBlur = 18;
            this.ctx.fillStyle = ball.color;
            this.ctx.beginPath();
            this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        });

        // Particles
        window.particleManager.draw(this.ctx);
    }

    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(this.gameLoop);
    }
}

// Initialize on page load
window.addEventListener('load', () => {
    new NeonBreakout();
});
