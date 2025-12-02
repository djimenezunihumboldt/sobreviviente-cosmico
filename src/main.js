import Phaser from 'phaser';
import GameScene from './scenes/GameScene.js';

const startGame = (playerName) => {
    const config = {
        type: Phaser.AUTO,
        width: 800,
        height: 600,
        parent: 'game-container',
        physics: {
            default: 'arcade',
            arcade: {
                gravity: { y: 0 },
                debug: false
            }
        },
        scene: [GameScene]
    };

    const game = new Phaser.Game(config);
    
    // Pasar el nombre a la escena a través del registro del juego
    game.registry.set('playerName', playerName);
};

document.getElementById('start-btn').addEventListener('click', () => {
    const nameInput = document.getElementById('player-name');
    const name = nameInput.value.trim() || 'Jugador';
    
    document.getElementById('login-screen').style.display = 'none';
    startGame(name);
});