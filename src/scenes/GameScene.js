import Phaser from 'phaser';

export default class GameScene extends Phaser.Scene {
    constructor() {
        super('GameScene');
    }

    preload() {
        // Load assets here
        this.load.setBaseURL('https://labs.phaser.io');
        this.load.image('sky', 'assets/skies/space3.png');
        this.load.image('ship', 'assets/sprites/thrust_ship2.png');
        this.load.image('blue', 'assets/particles/blue.png');
        this.load.image('star', 'assets/demoscene/star.png');
        this.load.image('bomb', 'assets/sprites/mine.png');
        this.load.image('shieldItem', 'assets/sprites/orb-blue.png'); // Power-up Escudo
        this.load.spritesheet('explosion', 'assets/sprites/explosion.png', { frameWidth: 64, frameHeight: 64, endFrame: 23 });
        
        // Audio
        this.load.audio('pickup', 'assets/audio/SoundEffects/key.wav');
        this.load.audio('boom', 'assets/audio/SoundEffects/explosion.mp3');
        this.load.audio('laser', 'assets/audio/SoundEffects/lazer.wav');
        this.load.audio('powerup', 'assets/audio/SoundEffects/p-ping.mp3');
    }

    create() {
        try {
            // Fondo con efecto de desplazamiento (TileSprite)
            this.background = this.add.tileSprite(400, 300, 800, 600, 'sky');

            // Obtener nombre del jugador
            const playerName = this.registry.get('playerName') || 'Jugador';

            // Crear el jugador (Nave Espacial)
            this.player = this.physics.add.image(400, 300, 'ship');
            this.player.setCollideWorldBounds(true);
            this.player.setDrag(100); 
            this.player.setAngularVelocity(0);

            // Etiqueta con el nombre del jugador
            this.nameTag = this.add.text(this.player.x, this.player.y - 40, playerName, {
                fontSize: '16px',
                fill: '#00ffff',
                fontFamily: 'Arial',
                stroke: '#000000',
                strokeThickness: 3
            }).setOrigin(0.5);

            // Partículas del motor (Modernas)
            this.particles = this.add.particles(0, 0, 'blue', {
                speed: 100,
                scale: { start: 0.5, end: 0 },
                blendMode: 'ADD',
                lifespan: 300
            });
            this.particles.startFollow(this.player);

            // Partículas de recolección (Estrellas)
            this.starParticles = this.add.particles(0, 0, 'blue', {
                speed: { min: 50, max: 150 },
                scale: { start: 0.4, end: 0 },
                blendMode: 'ADD',
                lifespan: 500,
                gravityY: 300,
                quantity: 10,
                on: false,
                tint: 0xffff00 // Amarillo brillante configurado aquí
            });
            // this.starParticles.setTint(0xffff00); // Eliminado porque puede causar error en algunas versiones

            // Controles
            this.cursors = this.input.keyboard.createCursorKeys();
            this.dashKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

            // Estrellas para recolectar
            this.stars = this.physics.add.group({
                key: 'star',
                repeat: 11,
                setXY: { x: 12, y: 50, stepX: 70 }
            });

            this.stars.children.iterate((child) => {
                child.setBounceY(Phaser.Math.FloatBetween(0.4, 0.8));
                child.setCollideWorldBounds(true);
                child.setVelocity(Phaser.Math.Between(-50, 50), 20);
                child.setAngularVelocity(60); // Las estrellas giran ahora
            });

            // Bombas (enemigos)
            this.bombs = this.physics.add.group();

            // Power-ups (Escudos)
            this.shields = this.physics.add.group();

            // Power-ups (Disparo Rápido)
            this.rapidFires = this.physics.add.group();

            // Enemigos Perseguidores
            this.chasers = this.physics.add.group();

            // Disparos (Láseres)
            var graphics = this.make.graphics({ x: 0, y: 0, add: false });
            graphics.fillStyle(0xffff00, 1);
            graphics.fillRect(0, 0, 5, 20);
            graphics.generateTexture('laser', 5, 20);

            this.bullets = this.physics.add.group({
                defaultKey: 'laser',
                maxSize: 20
            });

            // Animación de explosión
            this.anims.create({
                key: 'explode',
                frames: this.anims.generateFrameNumbers('explosion', { start: 0, end: 23, first: 23 }),
                frameRate: 20
            });

            // Puntuación y Vidas
            this.score = 0;
            this.lives = 3;
            this.highScore = parseInt(localStorage.getItem('highScore')) || 0; // Cargar récord
            
            this.scoreText = this.add.text(16, 16, 'Score: 0', { fontSize: '32px', fill: '#fff' });
            this.highScoreText = this.add.text(16, 50, 'Best: ' + this.highScore, { fontSize: '20px', fill: '#ffff00' });
            this.livesText = this.add.text(600, 16, 'Lives: 3', { fontSize: '32px', fill: '#ff0000' });

            // Instrucciones
            this.add.text(16, 80, 'SPACE to Dash | CLICK to Shoot', { fontSize: '14px', fill: '#aaa' });

            // Colisiones y superposiciones
            this.physics.add.overlap(this.player, this.stars, this.collectStar, null, this);
            this.physics.add.collider(this.player, this.bombs, this.hitBomb, null, this);
            this.physics.add.collider(this.player, this.chasers, this.hitBomb, null, this); // Chasers hacen daño igual que bombas
            this.physics.add.overlap(this.bullets, this.bombs, this.destroyBomb, null, this);
            this.physics.add.overlap(this.bullets, this.chasers, this.destroyBomb, null, this);
            this.physics.add.overlap(this.player, this.shields, this.collectShield, null, this);
            this.physics.add.overlap(this.player, this.rapidFires, this.collectRapidFire, null, this);

            // Input disparo
            this.input.on('pointerdown', this.shoot, this);
        } catch (error) {
            console.error(error);
            // Mostrar error en pantalla si algo falla en create
            this.add.text(100, 300, 'Error en Create: ' + error.message, { fill: '#ff0000', backgroundColor: '#000000' });
        }
    }

    update() {
        if (this.gameOver || !this.player || !this.cursors || !this.bullets) {
            return;
        }

        // IA de Perseguidores (Chasers)
        this.chasers.children.iterate((chaser) => {
            if (chaser && chaser.active) {
                this.physics.moveToObject(chaser, this.player, 100); // Mover hacia el jugador
                chaser.rotation += 0.1; // Girar mientras persiguen
            }
        });

        // Efecto visual del escudo (círculo alrededor del jugador)
        if (this.player.isInvincible) {
            if (!this.shieldGraphics) {
                this.shieldGraphics = this.add.graphics();
            }
            this.shieldGraphics.clear();
            this.shieldGraphics.lineStyle(2, 0x00ffff, 1);
            this.shieldGraphics.strokeCircle(this.player.x, this.player.y, 30);
        } else if (this.shieldGraphics) {
            this.shieldGraphics.clear();
        }

        // Limpiar balas fuera de pantalla
        this.bullets.children.iterate((bullet) => {
            if (bullet && bullet.y < -50) {
                bullet.disableBody(true, true);
            }
        });

        // Efecto de desplazamiento del fondo (Parallax simple)
        this.background.tilePositionY -= 0.5;

        // Actualizar posición de la etiqueta del nombre
        this.nameTag.x = this.player.x;
        this.nameTag.y = this.player.y - 40;

        // Movimiento normal
        if (this.cursors.left.isDown) {
            this.player.setVelocityX(-300);
            this.player.setRotation(-0.2);
        } else if (this.cursors.right.isDown) {
            this.player.setVelocityX(300);
            this.player.setRotation(0.2);
        } else {
            this.player.setVelocityX(0);
            this.player.setRotation(0);
        }

        if (this.cursors.up.isDown) {
            this.player.setVelocityY(-300);
        } else if (this.cursors.down.isDown) {
            this.player.setVelocityY(300);
        } else {
            this.player.setVelocityY(0);
        }

        // Habilidad: DASH (Impulso rápido)
        if (Phaser.Input.Keyboard.JustDown(this.dashKey)) {
            const dashSpeed = 800;
            if (this.cursors.left.isDown) this.player.setVelocityX(-dashSpeed);
            else if (this.cursors.right.isDown) this.player.setVelocityX(dashSpeed);
            
            if (this.cursors.up.isDown) this.player.setVelocityY(-dashSpeed);
            else if (this.cursors.down.isDown) this.player.setVelocityY(dashSpeed);

            // Efecto visual del dash
            this.tweens.add({
                targets: this.player,
                alpha: 0.2,
                duration: 100,
                yoyo: true,
                repeat: 1
            });
        }
    }

    collectStar(player, star) {
        // Efecto de partículas (usando explode para mayor compatibilidad)
        if (this.starParticles) {
            this.starParticles.explode(10, star.x, star.y);
        }

        star.disableBody(true, true); // Ocultar estrella
        
        // Efecto de sonido
        this.sound.play('pickup');

        // Texto flotante (+10)
        let popup = this.add.text(star.x, star.y - 20, '+10', { fontSize: '20px', fill: '#ffff00', fontStyle: 'bold' }).setOrigin(0.5);
        this.tweens.add({
            targets: popup,
            y: popup.y - 50,
            alpha: 0,
            duration: 800,
            onComplete: () => popup.destroy()
        });

        // Animación de la puntuación (Juice)
        this.tweens.add({
            targets: this.scoreText,
            scale: 1.3,
            duration: 100,
            yoyo: true
        });

        this.score += 10;
        this.scoreText.setText('Score: ' + this.score);

        // Probabilidad de spawnear un escudo (5%)
        if (Phaser.Math.Between(1, 20) === 1) {
            var shield = this.shields.create(Phaser.Math.Between(50, 750), 0, 'shieldItem');
            shield.setBounce(0.5);
            shield.setCollideWorldBounds(true);
            shield.setVelocity(Phaser.Math.Between(-50, 50), 100);
        }

        // Probabilidad de spawnear Disparo Rápido (5%)
        if (Phaser.Math.Between(1, 20) === 1) {
            var rapid = this.rapidFires.create(Phaser.Math.Between(50, 750), 0, 'shieldItem');
            rapid.setTint(0xff00ff); // Morado para diferenciarlo
            rapid.setBounce(0.5);
            rapid.setCollideWorldBounds(true);
            rapid.setVelocity(Phaser.Math.Between(-50, 50), 100);
        }

        // Reaparecer estrellas y agregar enemigos
        if (this.stars.countActive(true) === 0) {
            this.stars.children.iterate((child) => {
                child.enableBody(true, child.x, 0, true, true);
                child.setVelocity(Phaser.Math.Between(-50, 50), 20);
            });

            var x = (player.x < 400) ? Phaser.Math.Between(400, 800) : Phaser.Math.Between(0, 400);

            // Dificultad progresiva
            var speedMultiplier = 1 + (this.score / 1000);

            // 70% Bomba normal, 30% Perseguidor
            if (Phaser.Math.Between(1, 10) > 3) {
                var bomb = this.bombs.create(x, 16, 'bomb');
                bomb.setBounce(1);
                bomb.setCollideWorldBounds(true);
                bomb.setVelocity(Phaser.Math.Between(-200, 200) * speedMultiplier, 20);
            } else {
                var chaser = this.chasers.create(x, 16, 'bomb');
                chaser.setTint(0x00ff00); // Verde para diferenciarlo
                chaser.setCollideWorldBounds(true);
                chaser.setBounce(1);
            }
        }
    }

    collectShield(player, shield) {
        shield.disableBody(true, true);
        this.sound.play('powerup'); 
        
        player.isInvincible = true;
        player.setTint(0x00ffff); // Tinte azul cian

        // Duración del escudo: 5 segundos
        this.time.delayedCall(5000, () => {
            player.isInvincible = false;
            player.clearTint();
        });
    }

    collectRapidFire(player, rapid) {
        rapid.disableBody(true, true);
        this.sound.play('powerup');
        
        player.hasRapidFire = true;
        
        // Texto flotante
        let popup = this.add.text(player.x, player.y - 50, 'RAPID FIRE!', { fontSize: '20px', fill: '#ff00ff', fontStyle: 'bold' }).setOrigin(0.5);
        this.tweens.add({ targets: popup, y: popup.y - 50, alpha: 0, duration: 1000, onComplete: () => popup.destroy() });

        // Duración: 5 segundos
        this.time.delayedCall(5000, () => {
            player.hasRapidFire = false;
        });
    }

    shoot(pointer) {
        if (this.gameOver) return;

        // Lógica de disparo rápido
        const fireRate = this.player.hasRapidFire ? 100 : 400; // ms entre disparos
        const time = new Date().getTime();
        
        if (time > (this.lastFired || 0)) {
            var bullet = this.bullets.get(this.player.x, this.player.y - 20);
            if (bullet) {
                bullet.enableBody(true, this.player.x, this.player.y - 20, true, true);
                bullet.setVelocityY(-500);
                bullet.setActive(true);
                bullet.setVisible(true);
                this.sound.play('laser', { volume: 0.5 });
                
                this.cameras.main.shake(50, 0.002);
                this.lastFired = time + fireRate;
            }
        }
    }

    destroyBomb(bullet, bomb) {
        // Guardar coordenadas antes de destruir el objeto
        const bombX = bomb.x;
        const bombY = bomb.y;

        bullet.disableBody(true, true);
        bomb.destroy();

        // Efecto explosión usando las coordenadas guardadas
        var explosion = this.add.sprite(bombX, bombY, 'explosion');
        explosion.play('explode');
        explosion.once('animationcomplete', () => {
            explosion.destroy();
        });

        this.sound.play('boom', { volume: 0.5 });
        
        // Efectos visuales de impacto
        this.cameras.main.shake(200, 0.01);
        this.cameras.main.flash(100, 255, 200, 0); // Flash amarillo/verdoso

        this.score += 50; // Bonus por destruir bombas
        this.scoreText.setText('Score: ' + this.score);
        
        // Animación de texto de puntuación
        this.tweens.add({
            targets: this.scoreText,
            scale: 1.5,
            duration: 100,
            yoyo: true
        });
    }

    hitBomb(player, bomb) {
        if (this.gameOver || player.isInvincible) {
            return;
        }

        this.lives--;
        this.livesText.setText('Lives: ' + this.lives);
        
        this.sound.play('boom', { volume: 0.5 });
        this.cameras.main.shake(200, 0.01);

        // Destruir la bomba que nos golpeó
        bomb.destroy();

        if (this.lives > 0) {
            // Invulnerabilidad temporal
            player.isInvincible = true;
            player.setAlpha(0.5);
            
            this.time.delayedCall(2000, () => {
                player.isInvincible = false;
                player.setAlpha(1);
            });
        } else {
            this.physics.pause();
            player.setTint(0xff0000);
            this.particles.stop();
            this.gameOver = true;

            this.add.text(400, 300, 'GAME OVER', { fontSize: '64px', fill: '#ff0000', fontStyle: 'bold' }).setOrigin(0.5);
            this.add.text(400, 380, 'Click to Restart', { fontSize: '32px', fill: '#ffffff' }).setOrigin(0.5);
            
            // Guardar High Score
            if (this.score > this.highScore) {
                localStorage.setItem('highScore', this.score);
                this.add.text(400, 450, 'NEW HIGH SCORE!', { fontSize: '40px', fill: '#ffff00' }).setOrigin(0.5);
            }

            this.input.once('pointerdown', () => {
                this.gameOver = false;
                this.scene.restart();
            });
        }
    }
}