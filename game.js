/**
 * GameEngine - Pop Breakout Engine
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
        this.soundToggleBtn = document.getElementById('soundToggleBtn');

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
            height: 16,
            speed: 9,
            hasLaser: false,
            color: '#38bdf8'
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

        // Screen Shake State
        this.shakeTime = 0;
        this.shakeIntensity = 0;

        // Inputs
        this.keys = { left: false, right: false, space: false };
        this.mousePos = null;

        // Brick Constants
        this.brickCols = 9;
        this.brickPadding = 8;
        this.brickOffsetTop = 50;
        this.brickOffsetLeft = 35;
        this.brickWidth = (this.width - (this.brickOffsetLeft * 2) - (this.brickPadding * (this.brickCols - 1))) / this.brickCols;
        this.brickHeight = 22;

        this.highScoreValEl.textContent = this.highScore;

        const savedSound = localStorage.getItem('neon_breakout_sound');
        if (savedSound !== null) {
            window.soundEngine.enabled = savedSound === 'true';
        }
        this.updateSoundButton();

        this.bindEvents();
        this.gameLoop = this.gameLoop.bind(this);
        requestAnimationFrame(this.gameLoop);
    }

    getScaledCanvasX(clientX) {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width <= 0) return this.paddle.x + this.paddle.width / 2;
        return (clientX - rect.left) * (this.width / rect.width);
    }

    bindEvents() {
        // Keyboard controls
        window.addEventListener('keydown', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
                this.keys.left = true;
                this.mousePos = null;
            }
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
                this.keys.right = true;
                this.mousePos = null;
            }
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                if (e.key === ' ') this.keys.space = true;

                if (e.repeat) return;

                if (this.state === 'START' || this.state === 'GAMEOVER') {
                    this.startGame();
                } else if (this.state === 'LEVELCLEAR') {
                    this.nextLevel();
                } else if (this.state === 'PAUSED') {
                    this.togglePause();
                } else if (this.state === 'PLAYING' && e.key === ' ') {
                    if (this.hasWaitingBalls()) {
                        this.launchWaitingBalls();
                    } else if (this.paddle.hasLaser) {
                        this.shootLaser();
                    }
                }
            }
            if (!e.repeat && (e.key === 'p' || e.key === 'P' || e.key === 'Escape')) {
                this.togglePause();
            }
            if (!e.repeat && (e.key === 'm' || e.key === 'M')) {
                this.toggleSound();
            }
        });

        window.addEventListener('keyup', (e) => {
            if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.keys.left = false;
            if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.keys.right = false;
            if (e.key === ' ') this.keys.space = false;
        });

        // Mouse controls
        this.canvas.addEventListener('mousemove', (e) => {
            this.mousePos = this.getScaledCanvasX(e.clientX);
        });

        this.canvas.addEventListener('click', () => {
            if (this.state !== 'PLAYING') return;
            if (this.hasWaitingBalls()) {
                this.launchWaitingBalls();
            } else if (this.paddle.hasLaser) {
                this.shootLaser();
            }
        });

        // Touch controls
        this.canvas.addEventListener('touchmove', (e) => {
            if (e.touches.length > 0) {
                this.mousePos = this.getScaledCanvasX(e.touches[0].clientX);
            }
        }, { passive: true });

        // Auto-pause when tab/window loses focus
        const handleInactive = () => {
            this.keys.left = false;
            this.keys.right = false;
            this.keys.space = false;
            if (this.state === 'PLAYING') {
                this.setState('PAUSED');
            }
        };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) handleInactive();
        });
        window.addEventListener('blur', handleInactive);

        // Buttons (blur after click so Space/Enter does not re-trigger them)
        this.startBtn.addEventListener('click', () => { this.startBtn.blur(); this.startGame(); });
        this.resumeBtn.addEventListener('click', () => { this.resumeBtn.blur(); this.togglePause(); });
        this.restartBtn.addEventListener('click', () => { this.restartBtn.blur(); this.startGame(); });
        this.nextLevelBtn.addEventListener('click', () => { this.nextLevelBtn.blur(); this.nextLevel(); });
        if (this.soundToggleBtn) {
            this.soundToggleBtn.addEventListener('click', () => {
                this.soundToggleBtn.blur();
                this.toggleSound();
            });
        }
    }

    toggleSound() {
        window.soundEngine.enabled = !window.soundEngine.enabled;
        if (window.soundEngine.enabled) {
            window.soundEngine.init();
        }
        localStorage.setItem('neon_breakout_sound', String(window.soundEngine.enabled));
        this.updateSoundButton();
    }

    updateSoundButton() {
        if (!this.soundToggleBtn) return;
        const enabled = window.soundEngine.enabled;
        this.soundToggleBtn.textContent = enabled ? '🔊 ON' : '🔇 OFF';
        this.soundToggleBtn.classList.toggle('muted', !enabled);
    }

    triggerShake(intensity, duration) {
        this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
        this.shakeTime = Math.max(this.shakeTime, duration);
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
        this.shakeTime = 0;
        this.shakeIntensity = 0;
        this.powerups = [];
        this.lasers = [];
        this.combo = 0;

        window.particleManager.clear();
        this.createBricks();
        this.resetBall();
        this.updatePowerupBadges();
    }

    resetBall() {
        const isFire = this.activeBuffs.fireball > 0;
        this.balls = [{
            x: this.paddle.x + this.paddle.width / 2,
            y: this.paddle.y - 10,
            dx: 0,
            dy: 0,
            radius: 8,
            isFireball: isFire,
            color: isFire ? '#ff6d00' : '#ff4d6d',
            trail: [],
            waitingForLaunch: true
        }];
    }

    hasWaitingBalls() {
        return this.balls.some(b => b.waitingForLaunch);
    }

    launchWaitingBalls() {
        const baseSpeed = 4 + Math.min(this.level * 0.5, 3);
        const speedFactor = this.activeBuffs.slow > 0 ? 0.7 : 1;
        const launchSpeed = baseSpeed * speedFactor;

        this.balls.forEach(ball => {
            if (!ball.waitingForLaunch) return;
            ball.waitingForLaunch = false;
            let dirX = Math.random() > 0.5 ? 1 : -1;
            if (this.keys.left && !this.keys.right) dirX = -1;
            else if (this.keys.right && !this.keys.left) dirX = 1;

            ball.dx = dirX * launchSpeed;
            ball.dy = -launchSpeed;
        });
        window.soundEngine.playPaddleHit();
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
        const palette = ['#ff5c8a', '#ff9f1c', '#ffd166', '#06d6a0', '#38bdf8', '#9b5de5'];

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
            MULTIBALL: '#0284c7',
            EXPAND: '#059669',
            LASER: '#e11d48',
            SLOW: '#d97706',
            FIREBALL: '#ea580c',
            HEART: '#ff4d6d'
        };
        const labels = {
            MULTIBALL: 'MULTI',
            EXPAND: 'WIDE',
            LASER: 'LASER',
            SLOW: 'SLOW',
            FIREBALL: 'FIRE',
            HEART: '♥ +1'
        };

        const capsuleWidth = 60;
        const capsuleHeight = 24;
        const clampedX = Math.max(capsuleWidth / 2 + 6, Math.min(this.width - capsuleWidth / 2 - 6, x));

        this.powerups.push({
            x: clampedX,
            y: y,
            width: capsuleWidth,
            height: capsuleHeight,
            type: type,
            label: labels[type],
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
                    color: this.activeBuffs.fireball > 0 ? '#ff6d00' : '#ff4d6d',
                    trail: []
                });
            }
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'MULTI BALL!', '#0284c7', 20);
        } else if (type === 'EXPAND') {
            this.paddle.width = 170;
            this.activeBuffs.expand = duration;
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'WIDE PADDLE!', '#059669', 20);
        } else if (type === 'LASER') {
            this.paddle.hasLaser = true;
            this.activeBuffs.laser = duration;
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'LASER CANNON!', '#e11d48', 20);
        } else if (type === 'SLOW') {
            this.activeBuffs.slow = duration;
            this.balls.forEach(b => {
                b.dx *= 0.7;
                b.dy *= 0.7;
            });
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'SLOW MOTION!', '#d97706', 20);
        } else if (type === 'FIREBALL') {
            this.activeBuffs.fireball = duration;
            this.balls.forEach(b => {
                b.isFireball = true;
                b.color = '#ff6d00';
            });
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, 'FIREBALL!', '#ea580c', 20);
        } else if (type === 'HEART') {
            this.lives++;
            this.updateHUD();
            window.particleManager.addFloatingText(this.paddle.x + this.paddle.width / 2, this.paddle.y - 20, '+1 LIFE ♥', '#ff4d6d', 20);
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
                        this.balls.forEach(b => { b.isFireball = false; b.color = '#ff4d6d'; });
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

        // Screen Shake Decay
        if (this.shakeTime > 0) {
            this.shakeTime--;
            if (this.shakeTime === 0) this.shakeIntensity = 0;
        }

        // Powerups Falling
        for (let i = this.powerups.length - 1; i >= 0; i--) {
            const p = this.powerups[i];
            p.y += p.dy;

            // Check paddle catch (centered capsule coordinates)
            const halfW = p.width / 2;
            const halfH = p.height / 2;
            if (p.y + halfH >= this.paddle.y &&
                p.y - halfH <= this.paddle.y + this.paddle.height &&
                p.x + halfW >= this.paddle.x &&
                p.x - halfW <= this.paddle.x + this.paddle.width) {
                this.applyPowerup(p.type);
                this.powerups.splice(i, 1);
                continue;
            }

            if (p.y - halfH > this.height) this.powerups.splice(i, 1);
        }

        // Balls Movement & Collision
        for (let i = this.balls.length - 1; i >= 0; i--) {
            const ball = this.balls[i];

            if (ball.waitingForLaunch) {
                ball.x = this.paddle.x + this.paddle.width / 2;
                ball.y = this.paddle.y - ball.radius - 2;
                ball.trail = [];
                continue;
            }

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
                window.particleManager.createSparks(ball.x, ball.y, '#ffd166', 6);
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
            this.triggerShake(6, 12);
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

        this.triggerShake(8, 16);
        window.particleManager.createShockwave(cx, cy, '#ff5c8a', 120);
        window.particleManager.createExplosion(cx, cy, '#ffd166', 35, 1.8);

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

        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('neon_breakout_highscore', this.highScore);
        }
        this.updateHUD();
    }

    updateHUD() {
        this.scoreValEl.textContent = this.score;
        this.highScoreValEl.textContent = this.highScore;
        this.levelValEl.textContent = this.level;
        this.livesValEl.textContent = '♥'.repeat(Math.max(0, this.lives));
    }

    draw() {
        this.ctx.clearRect(0, 0, this.width, this.height);

        this.ctx.save();
        if (this.shakeTime > 0) {
            const ox = (Math.random() - 0.5) * this.shakeIntensity * 2;
            const oy = (Math.random() - 0.5) * this.shakeIntensity * 2;
            this.ctx.translate(ox, oy);
        }

        // Playful Pastel Polka-Dot Background
        const bgGrad = this.ctx.createLinearGradient(0, 0, 0, this.height);
        bgGrad.addColorStop(0, '#fffdf7');
        bgGrad.addColorStop(1, '#edf7ff');
        this.ctx.fillStyle = bgGrad;
        this.ctx.fillRect(-20, -20, this.width + 40, this.height + 40);

        for (let y = 20; y < this.height; y += 36) {
            for (let x = 20; x < this.width; x += 36) {
                const offsetX = (Math.floor(y / 36) % 2) * 18;
                this.ctx.fillStyle = ((x + y) % 72 === 0) ? 'rgba(255, 92, 138, 0.12)' : 'rgba(56, 189, 248, 0.14)';
                this.ctx.beginPath();
                this.ctx.arc(x + offsetX, y, 3, 0, Math.PI * 2);
                this.ctx.fill();
            }
        }

        // Draw Bricks (Candy Toy Blocks)
        for (let b of this.bricks) {
            if (!b.alive) continue;

            this.ctx.save();
            if (b.type === 'hard' && b.hp === 1) {
                this.ctx.globalAlpha = 0.72;
            }

            // Soft drop shadow under brick
            this.ctx.fillStyle = 'rgba(43, 45, 66, 0.18)';
            this.ctx.beginPath();
            this.ctx.roundRect(b.x, b.y + 3, b.width, b.height, 8);
            this.ctx.fill();

            // Main colorful brick body
            this.ctx.fillStyle = b.color;
            this.ctx.beginPath();
            this.ctx.roundRect(b.x, b.y, b.width, b.height, 8);
            this.ctx.fill();

            // Glossy top candy highlight
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
            this.ctx.beginPath();
            this.ctx.roundRect(b.x + 4, b.y + 3, b.width - 8, 5, 3);
            this.ctx.fill();

            // Crisp comic outline
            this.ctx.strokeStyle = '#2b2d42';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.roundRect(b.x, b.y, b.width, b.height, 8);
            this.ctx.stroke();

            // Crack pattern for damaged hard brick
            if (b.type === 'hard' && b.hp === 1) {
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 2;
                this.ctx.beginPath();
                this.ctx.moveTo(b.x + b.width * 0.35, b.y + 2);
                this.ctx.lineTo(b.x + b.width * 0.48, b.y + b.height * 0.52);
                this.ctx.lineTo(b.x + b.width * 0.4, b.y + b.height - 2);
                this.ctx.stroke();
            }

            // Icons for special bricks
            if (b.type === 'bomb') {
                this.ctx.fillStyle = '#2b2d42';
                this.ctx.font = '13px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.fillText('💣', b.x + b.width / 2, b.y + b.height / 2 + 1);
            } else if (b.type === 'powerup') {
                this.ctx.font = 'bold 13px sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.textBaseline = 'middle';
                this.ctx.strokeStyle = '#2b2d42';
                this.ctx.lineWidth = 2.5;
                this.ctx.strokeText('★', b.x + b.width / 2, b.y + b.height / 2 + 1);
                this.ctx.fillStyle = '#fff9c4';
                this.ctx.fillText('★', b.x + b.width / 2, b.y + b.height / 2 + 1);
            }

            this.ctx.restore();
        }

        // Draw Paddle (Playful Toy Pill Paddle)
        this.ctx.save();
        // Bottom shadow
        this.ctx.fillStyle = 'rgba(43, 45, 66, 0.22)';
        this.ctx.beginPath();
        this.ctx.roundRect(this.paddle.x, this.paddle.y + 4, this.paddle.width, this.paddle.height, 8);
        this.ctx.fill();

        // Main paddle fill
        this.ctx.fillStyle = this.paddle.color;
        this.ctx.beginPath();
        this.ctx.roundRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height, 8);
        this.ctx.fill();

        // Top gloss
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        this.ctx.beginPath();
        this.ctx.roundRect(this.paddle.x + 6, this.paddle.y + 3, this.paddle.width - 12, 4, 2);
        this.ctx.fill();

        // Comic outline
        this.ctx.strokeStyle = '#2b2d42';
        this.ctx.lineWidth = 2.5;
        this.ctx.beginPath();
        this.ctx.roundRect(this.paddle.x, this.paddle.y, this.paddle.width, this.paddle.height, 8);
        this.ctx.stroke();

        // Laser Guns on paddle
        if (this.paddle.hasLaser) {
            this.ctx.fillStyle = '#ff5c8a';
            this.ctx.strokeStyle = '#2b2d42';
            this.ctx.lineWidth = 2;
            this.ctx.fillRect(this.paddle.x + 7, this.paddle.y - 7, 9, 9);
            this.ctx.strokeRect(this.paddle.x + 7, this.paddle.y - 7, 9, 9);
            this.ctx.fillRect(this.paddle.x + this.paddle.width - 16, this.paddle.y - 7, 9, 9);
            this.ctx.strokeRect(this.paddle.x + this.paddle.width - 16, this.paddle.y - 7, 9, 9);
        }
        this.ctx.restore();

        // Draw Lasers
        this.lasers.forEach(l => {
            this.ctx.save();
            this.ctx.fillStyle = '#ff5c8a';
            this.ctx.strokeStyle = '#2b2d42';
            this.ctx.lineWidth = 1.5;
            this.ctx.beginPath();
            this.ctx.roundRect(l.x, l.y, l.width + 1, l.height, 3);
            this.ctx.fill();
            this.ctx.stroke();
            this.ctx.restore();
        });

        // Draw Powerup Items (Pop Candy Capsules)
        this.powerups.forEach(p => {
            this.ctx.save();
            const left = p.x - p.width / 2;
            const top = p.y - p.height / 2;

            // Shadow
            this.ctx.fillStyle = 'rgba(43, 45, 66, 0.2)';
            this.ctx.beginPath();
            this.ctx.roundRect(left, top + 3, p.width, p.height, p.height / 2);
            this.ctx.fill();

            // White pill body + colorful border
            this.ctx.fillStyle = '#ffffff';
            this.ctx.strokeStyle = p.color;
            this.ctx.lineWidth = 3;
            this.ctx.beginPath();
            this.ctx.roundRect(left, top, p.width, p.height, p.height / 2);
            this.ctx.fill();
            this.ctx.stroke();

            this.ctx.fillStyle = p.color;
            this.ctx.font = '700 10.5px Fredoka, M PLUS Rounded 1c, sans-serif';
            this.ctx.textAlign = 'center';
            this.ctx.textBaseline = 'middle';
            this.ctx.fillText(p.label, p.x, p.y + 0.5);
            this.ctx.restore();
        });

        // Draw Launch Aim Guide & Prompt when waiting for serve
        if (this.state === 'PLAYING' && this.hasWaitingBalls()) {
            const waitingBall = this.balls.find(b => b.waitingForLaunch);
            if (waitingBall) {
                this.ctx.save();
                this.ctx.strokeStyle = 'rgba(255, 77, 109, 0.55)';
                this.ctx.lineWidth = 2;
                this.ctx.setLineDash([6, 5]);
                this.ctx.beginPath();
                this.ctx.moveTo(waitingBall.x, waitingBall.y - waitingBall.radius);
                this.ctx.lineTo(waitingBall.x, waitingBall.y - 70);
                this.ctx.stroke();

                const pulseAlpha = 0.65 + 0.35 * Math.sin(Date.now() * 0.006);
                this.ctx.setLineDash([]);
                this.ctx.globalAlpha = pulseAlpha;
                this.ctx.font = '700 13px Fredoka, M PLUS Rounded 1c, sans-serif';
                this.ctx.textAlign = 'center';
                this.ctx.lineJoin = 'round';
                this.ctx.strokeStyle = '#ffffff';
                this.ctx.lineWidth = 4;
                this.ctx.strokeText('SPACE / CLICK TO LAUNCH!', this.width / 2, this.paddle.y - 46);
                this.ctx.fillStyle = '#2b2d42';
                this.ctx.fillText('SPACE / CLICK TO LAUNCH!', this.width / 2, this.paddle.y - 46);
                this.ctx.restore();
            }
        }

        // Draw Balls & Trails
        this.balls.forEach(ball => {
            // Ball Trails
            ball.trail.forEach((t, idx) => {
                this.ctx.save();
                this.ctx.globalAlpha = (idx / ball.trail.length) * 0.35;
                this.ctx.fillStyle = ball.color;
                this.ctx.beginPath();
                this.ctx.arc(t.x, t.y, ball.radius * (idx / ball.trail.length), 0, Math.PI * 2);
                this.ctx.fill();
                this.ctx.restore();
            });

            // Main Ball
            this.ctx.save();
            this.ctx.fillStyle = ball.color;
            this.ctx.strokeStyle = '#2b2d42';
            this.ctx.lineWidth = 2;
            this.ctx.beginPath();
            this.ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.stroke();

            // Specular highlight dot
            this.ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
            this.ctx.beginPath();
            this.ctx.arc(ball.x - ball.radius * 0.32, ball.y - ball.radius * 0.32, ball.radius * 0.28, 0, Math.PI * 2);
            this.ctx.fill();
            this.ctx.restore();
        });

        // Particles
        window.particleManager.draw(this.ctx);

        this.ctx.restore();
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
