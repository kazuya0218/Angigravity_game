/**
 * ParticleSystem - Pop Confetti, Sparkles, Shockwaves & Floating Text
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
        this.gravity = 0.08;
        this.friction = 0.97;
        this.rotation = Math.random() * Math.PI * 2;
        this.rotSpeed = (Math.random() - 0.5) * 0.25;
    }

    update() {
        this.vx *= this.friction;
        this.vy *= this.friction;
        this.vy += this.gravity;
        this.x += this.vx;
        this.y += this.vy;
        this.rotation += this.rotSpeed;
        this.life--;
        this.alpha = Math.max(0, this.life / this.maxLife);
        this.size = this.maxSize * (0.4 + 0.6 * (this.life / this.maxLife));
    }

    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.translate(this.x, this.y);
        ctx.rotate(this.rotation);
        ctx.fillStyle = this.color;
        ctx.strokeStyle = '#2b2d42';
        ctx.lineWidth = 1.2;

        if (this.shape === 'rect') {
            const w = this.size * 1.4;
            const h = this.size * 0.9;
            ctx.fillRect(-w / 2, -h / 2, w, h);
            ctx.strokeRect(-w / 2, -h / 2, w, h);
        } else if (this.shape === 'star') {
            const r = Math.max(1.5, this.size);
            ctx.beginPath();
            for (let i = 0; i < 5; i++) {
                const outerAngle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
                const innerAngle = outerAngle + Math.PI / 5;
                if (i === 0) ctx.moveTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
                else ctx.lineTo(Math.cos(outerAngle) * r, Math.sin(outerAngle) * r);
                ctx.lineTo(Math.cos(innerAngle) * (r * 0.48), Math.sin(innerAngle) * (r * 0.48));
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
        } else {
            ctx.beginPath();
            ctx.arc(0, 0, Math.max(1, this.size), 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }
}

class FloatingText {
    constructor(x, y, text, color = '#ff5c8a', fontSize = 18) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.color = color;
        this.fontSize = fontSize;
        this.life = 45;
        this.maxLife = 45;
        this.vy = -1.3;
    }

    update() {
        this.y += this.vy;
        this.life--;
    }

    draw(ctx) {
        ctx.save();
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.globalAlpha = alpha;
        ctx.font = `700 ${this.fontSize}px 'Fredoka', 'M PLUS Rounded 1c', sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillStyle = this.color;
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

class Shockwave {
    /**
     * Expanding pop ring effect for explosions and impacts.
     */
    constructor(x, y, color = '#ff5c8a', maxRadius = 110, life = 24) {
        this.x = x;
        this.y = y;
        this.color = color;
        this.radius = 8;
        this.maxRadius = maxRadius;
        this.life = life;
        this.maxLife = life;
    }

    update() {
        this.life--;
        const progress = 1 - Math.max(0, this.life / this.maxLife);
        this.radius = 8 + (this.maxRadius - 8) * (1 - Math.pow(1 - progress, 2));
    }

    draw(ctx) {
        const alpha = Math.max(0, this.life / this.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha * 0.9;
        ctx.strokeStyle = this.color;
        ctx.lineWidth = Math.max(2, 6 * alpha);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = Math.max(1, 2.5 * alpha);
        ctx.beginPath();
        ctx.arc(this.x, this.y, Math.max(4, this.radius * 0.78), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}

class ParticleManager {
    constructor() {
        this.particles = [];
        this.floatingTexts = [];
        this.shockwaves = [];
    }

    createExplosion(x, y, color, count = 20, speedMult = 1) {
        const shapes = ['circle', 'rect', 'star'];
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2;
            const speed = (Math.random() * 4 + 1.5) * speedMult;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 4 + 3;
            const life = Math.random() * 25 + 20;
            const shape = shapes[Math.floor(Math.random() * shapes.length)];

            this.particles.push(new Particle(x, y, color, vx, vy, size, life, shape));
        }
    }

    createSparks(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            const angle = (Math.PI * 2 / count) * i + Math.random() * 0.5;
            const speed = Math.random() * 2.2 + 1.2;
            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed;
            const size = Math.random() * 2.5 + 2;
            const life = Math.random() * 15 + 10;

            this.particles.push(new Particle(x, y, color, vx, vy, size, life, 'star'));
        }
    }

    addFloatingText(x, y, text, color, fontSize) {
        this.floatingTexts.push(new FloatingText(x, y, text, color, fontSize));
    }

    createShockwave(x, y, color = '#ff5c8a', maxRadius = 110) {
        this.shockwaves.push(new Shockwave(x, y, color, maxRadius));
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

        for (let i = this.shockwaves.length - 1; i >= 0; i--) {
            this.shockwaves[i].update();
            if (this.shockwaves[i].life <= 0) {
                this.shockwaves.splice(i, 1);
            }
        }
    }

    draw(ctx) {
        this.shockwaves.forEach(sw => sw.draw(ctx));
        this.particles.forEach(p => p.draw(ctx));
        this.floatingTexts.forEach(ft => ft.draw(ctx));
    }

    clear() {
        this.particles = [];
        this.floatingTexts = [];
        this.shockwaves = [];
    }
}

window.particleManager = new ParticleManager();
