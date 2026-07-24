/**
 * ParticleSystem - Neon Sparkles, Explosions & Floating Text for Neon Breakout
 */
class Particle {
    constructor(x, y, color, vx, vy, size, life, shape = 'circle') {
        this.x = x;
        this.y = y;
        this.color = color;
        this.vx = vx;
        this.vy = vy;
        this.size = size;
        this.maxSize = size;
        this.life = life;
        this.maxLife = life;
        this.shape = shape;
        this.alpha = 1;
        this.gravity = 0.05;
        this.friction = 0.98;
    }

    update() {
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity;
        this.x += this.vx;
        this.y += this.vy;
        this.life--;
        this.alpha = Math.max(0, this.life / this.maxLife);
        this.size = this.maxSize * (this.life / this.maxLife);
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 10;
        ctx.fillStyle = this.color;

        if (this.shape === 'rect') {
            ctx.fillRect(this.x - this.size / 2, this.y - this.size / 2, this.size, this.size);
        } else {
            ctx.beginPath();
            ctx.arc(this.x, this.y, Math.max(0.5, this.size), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }
}

class FloatingText {
    constructor(x, y, text, color = '#00f3ff', fontSize = 18) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.fontSize = fontSize;
        this.life = 45;
        this.maxLife = 45;
        this.vy = -1.2;
    }

    update() {
        this.y += this.vy;
        this.life--;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.globalAlpha = alpha;
        ctx.font = `900 ${this.fontSize}px 'Outfit', sans-serif`;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 12;
        ctx.textAlign = 'center';
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

class ParticleManager {
    constructor() {
        this.particles = [];
        this.floatingTexts = [];
    }

    createExplosion(x, y, color, count = 20, speedMult = 1) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (Math.random() * 4 + 1.5) * speedMult;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 4 + 2;
            const life = Math.random() * 25 + 20;
            const shape = Math.random() > 0.5 ? 'circle' : 'rect';

            this.particles.push(new Particle(x, y, color, vx, vy, size, life, shape));
        }
    }

    createSparks(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed = Math.random() * 2 + 1;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 2 + 1;
            const life = Math.random() * 15 + 10;

            this.particles.push(new Particle(x, y, color, vx, vy, size, life));
        }
    }

    addFloatingText(x, y, text, color, fontSize) {
        this.floatingTexts.push(new FloatingText(x, y, text, color, fontSize));
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            this.particles[i].update();
            if (this.particles[i].life <= 0) {
                this.particles.splice(i, 1);
            }
        }

        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            this.floatingTexts[i].update();
            if (this.floatingTexts[i].life <= 0) {
                this.floatingTexts.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.particles.forEach(p => p.draw(ctx));
        this.floatingTexts.forEach(ft => ft.draw(ctx));
    }

    clear() {
        this.particles = [];
        this.floatingTexts = [];
    }
}

window.particleManager = new ParticleManager();
