const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game logical dimensions
const gameWidth = 800;
const gameHeight = 600;
canvas.width = gameWidth;
canvas.height = gameHeight;

// DOM Elements
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const hud = document.getElementById('hud');
const scoreDisplay = document.getElementById('scoreDisplay');
const passengerDisplay = document.getElementById('passengerDisplay');
const finalScoreDisplay = document.getElementById('finalScoreDisplay');
const finalPassengerDisplay = document.getElementById('finalPassengerDisplay');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');

// Audio Context for synthetic sounds
let audioCtx;
function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playSound(type) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();
    osc.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    if (type === 'pickup') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1200, audioCtx.currentTime + 0.1);
        gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'crash') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(100, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(10, audioCtx.currentTime + 0.4);
        gainNode.gain.setValueAtTime(0.5, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.4);
    }
}

// Game State
let gameState = 'START'; // START, PLAYING, GAMEOVER
let score = 0;
let passengers = 0;
let baseSpeed = 5;
let speedMultiplier = 1;
let roadY = 0;
let lastTime = 0;
let frameCount = 0;

// Game Entities
const road = {
    x: 150,
    width: 500,
    laneWidth: 500 / 3
};

const bus = {
    x: gameWidth / 2,
    y: gameHeight - 120,
    width: 60,
    height: 130,
    speedX: 0,
    maxSpeedX: 8,
    color: '#FFCC00' // Yellow Bus
};

let obstacles = [];
let passengerItems = [];

// Input handling
const keys = {
    ArrowLeft: false,
    ArrowRight: false,
    a: false,
    A: false,
    d: false,
    D: false
};
let isTouching = false;
let touchDirection = 0; // -1 for left, 1 for right

// Controls
window.addEventListener('keydown', (e) => {
    if (keys.hasOwnProperty(e.key) || keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key] = true;
    }
});
window.addEventListener('keyup', (e) => {
    if (keys.hasOwnProperty(e.key) || keys.hasOwnProperty(e.key.toLowerCase())) {
        keys[e.key] = false;
    }
});

// Touch controls base logic
canvas.addEventListener('touchstart', handleTouch, {passive: false});
canvas.addEventListener('touchmove', handleTouch, {passive: false});
canvas.addEventListener('touchend', (e) => {
    e.preventDefault();
    isTouching = false;
    touchDirection = 0;
}, {passive: false});

function handleTouch(e) {
    if(e.cancelable) e.preventDefault();
    if(gameState !== 'PLAYING') return;
    isTouching = true;
    const rect = canvas.getBoundingClientRect();
    const touchX = e.touches[0].clientX - rect.left;
    const canvasCenterX = rect.width / 2;

    if (touchX < canvasCenterX) {
        touchDirection = -1;
    } else {
        touchDirection = 1;
    }
}

// Scale canvas to fit window without distorted aspect ratio
function resizeCanvas() {
    const windowRatio = window.innerWidth / window.innerHeight;
    const gameRatio = gameWidth / gameHeight;
    
    if (windowRatio < gameRatio) {
        canvas.style.width = window.innerWidth + 'px';
        canvas.style.height = (window.innerWidth / gameRatio) + 'px';
    } else {
        canvas.style.width = (window.innerHeight * gameRatio) + 'px';
        canvas.style.height = window.innerHeight + 'px';
    }
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function resetGame() {
    score = 0;
    passengers = 0;
    baseSpeed = 6;
    speedMultiplier = 1;
    obstacles = [];
    passengerItems = [];
    bus.x = gameWidth / 2;
    bus.speedX = 0;
    updateHUD();
}

function startGame() {
    initAudio();
    resetGame();
    gameState = 'PLAYING';
    startScreen.classList.add('hidden');
    gameOverScreen.classList.add('hidden');
    hud.classList.remove('hidden');
    if(audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
}

function gameOver() {
    gameState = 'GAMEOVER';
    playSound('crash');
    hud.classList.add('hidden');
    gameOverScreen.classList.remove('hidden');
    finalScoreDisplay.innerText = Math.floor(score);
    finalPassengerDisplay.innerText = passengers;
}

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

function spawnEntity() {
    // 30% chance for passenger, otherwise obstacle
    const isPassenger = Math.random() < 0.3;
    const lane = Math.floor(Math.random() * 3);
    const xPositions = [road.x + road.laneWidth/2, road.x + road.laneWidth * 1.5, road.x + road.laneWidth * 2.5];
    const xPos = xPositions[lane];

    if (isPassenger) {
        passengerItems.push({
            x: xPos - 15,
            y: -50,
            width: 30,
            height: 30,
            color: '#00FF00',
            active: true
        });
    } else {
        // Obstacle widths and heights can vary slightly
        const isTruck = Math.random() < 0.3;
        obstacles.push({
            x: isTruck ? xPos - 30 : xPos - 25,
            y: -150,
            width: isTruck ? 60 : 50,
            height: isTruck ? 140 : 100,
            color: Math.random() < 0.5 ? '#F44336' : (isTruck ? '#2196F3' : '#9C27B0'),
            isTruck: isTruck
        });
    }
}

function update(deltaTime) {
    if (gameState !== 'PLAYING') return;

    // Time scaling (normalize to 60fps)
    const timeScale = deltaTime / (1000 / 60);

    // Movement
    if (keys.ArrowLeft || keys.a || keys.A || touchDirection === -1) {
        bus.speedX = -bus.maxSpeedX;
    } else if (keys.ArrowRight || keys.d || keys.D || touchDirection === 1) {
        bus.speedX = bus.maxSpeedX;
    } else {
        // Simple friction
        bus.speedX *= 0.8;
    }

    bus.x += bus.speedX * timeScale;

    // Boundary check
    if (bus.x < road.x + bus.width / 2) {
        bus.x = road.x + bus.width / 2;
        bus.speedX = 0;
    }
    if (bus.x > road.x + road.width - bus.width / 2) {
        bus.x = road.x + road.width - bus.width / 2;
        bus.speedX = 0;
    }

    // Road animation
    let currentSpeed = baseSpeed * speedMultiplier;
    roadY += currentSpeed * timeScale;
    if (roadY > 80) roadY = 0;

    // Spawning logic (increases with speed)
    frameCount += timeScale;
    let spawnRate = Math.max(40, 100 - Math.floor(speedMultiplier * 20));
    if (frameCount > spawnRate) {
        spawnEntity();
        frameCount = 0;
    }

    // Update Entities
    for (let i = 0; i < obstacles.length; i++) {
        let obs = obstacles[i];
        // Cars move down slightly slower than road to simulate they are driving forward
        obs.y += currentSpeed * (obs.isTruck ? 0.6 : 0.7) * timeScale; 

        // Collision logic (AABB with slightly forgiving hitbox)
        const hitboxShrink = 5;
        if (
            bus.x - bus.width/2 + hitboxShrink < obs.x + obs.width - hitboxShrink &&
            bus.x + bus.width/2 - hitboxShrink > obs.x + hitboxShrink &&
            bus.y - bus.height/2 + hitboxShrink < obs.y + obs.height - hitboxShrink &&
            bus.y + bus.height/2 - hitboxShrink > obs.y + hitboxShrink
        ) {
            gameOver();
        }
    }
    obstacles = obstacles.filter(obs => obs.y < gameHeight + 200);

    for (let i = 0; i < passengerItems.length; i++) {
        let pass = passengerItems[i];
        if(!pass.active) continue;
        pass.y += currentSpeed * timeScale;

        // Collision Logic
        if (
            bus.x - bus.width/2 < pass.x + pass.width &&
            bus.x + bus.width/2 > pass.x &&
            bus.y - bus.height/2 < pass.y + pass.height &&
            bus.y + bus.height/2 > pass.y
        ) {
            pass.active = false;
            passengers++;
            score += 50;
            playSound('pickup');
            updateHUD();
        }
    }
    passengerItems = passengerItems.filter(pass => pass.y < gameHeight + 100 && pass.active);

    // Scoring and difficulty progression
    score += currentSpeed * 0.05 * timeScale;
    speedMultiplier += 0.0002 * timeScale;

    // Cap maximum speed
    if (speedMultiplier > 4) speedMultiplier = 4;

    updateHUD();
}

function updateHUD() {
    scoreDisplay.innerText = Math.floor(score);
    passengerDisplay.innerText = passengers;
}

function draw() {
    // Clear screen (Grass background)
    ctx.fillStyle = '#4CAF50';
    ctx.fillRect(0, 0, gameWidth, gameHeight);

    // Draw Road Background
    ctx.fillStyle = '#444';
    ctx.fillRect(road.x, 0, road.width, gameHeight);

    // Draw Road Markings
    ctx.fillStyle = '#FFF';
    for (let i = 1; i < 3; i++) { // 2 dashed lines for 3 lanes
        const lineX = road.x + road.laneWidth * i;
        for (let y = roadY - 80; y < gameHeight; y += 80) {
            ctx.fillRect(lineX - 5, y, 10, 40);
        }
    }
    
    // Draw Curbs / Shoulders
    ctx.fillStyle = '#E0E0E0';
    ctx.fillRect(road.x - 15, 0, 15, gameHeight); // Left curb
    ctx.fillRect(road.x + road.width, 0, 15, gameHeight); // Right curb
    ctx.fillStyle = '#D32F2F'; // Red alternating stripe
    for (let y = roadY - 80; y < gameHeight; y += 80) {
        ctx.fillRect(road.x - 15, y + 40, 15, 40);
        ctx.fillRect(road.x + road.width, y + 40, 15, 40);
    }

    // Draw Bus (Player)
    drawVehicle(bus.x, bus.y, bus.width, bus.height, bus.color, false);
    
    // Bus details (School bus sign + lights)
    ctx.fillStyle = '#000';
    ctx.font = 'bold 12px Roboto';
    ctx.textAlign = 'center';
    ctx.fillText("SCHOOL", bus.x, bus.y - bus.height/2 + 30);
    // Headlights
    ctx.fillStyle = '#FFFF99';
    ctx.fillRect(bus.x - bus.width/2 + 5, bus.y - bus.height/2 - 5, 10, 10);
    ctx.fillRect(bus.x + bus.width/2 - 15, bus.y - bus.height/2 - 5, 10, 10);

    // Draw Obstacles
    for (const obs of obstacles) {
        drawVehicle(obs.x + obs.width/2, obs.y + obs.height/2, obs.width, obs.height, obs.color, obs.isTruck);
        // Brake lights for cars ahead
        ctx.fillStyle = '#FF0000';
        ctx.fillRect(obs.x + 5, obs.y + obs.height - 5, 12, 6);
        ctx.fillRect(obs.x + obs.width - 17, obs.y + obs.height - 5, 12, 6);
    }

    // Draw Passengers (Glowing green orbs)
    for (const pass of passengerItems) {
        if(!pass.active) continue;
        
        ctx.shadowBlur = 15;
        ctx.shadowColor = '#00FF00';
        
        ctx.fillStyle = pass.color;
        ctx.beginPath();
        ctx.arc(pass.x + pass.width/2, pass.y + pass.height/2, pass.width/2, 0, Math.PI * 2);
        ctx.fill();
        
        ctx.shadowBlur = 0; // Reset shadow
        
        // Inner circle for detail
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(pass.x + pass.width/2, pass.y + pass.height/2, pass.width/4, 0, Math.PI * 2);
        ctx.fill();
        
        // Happy face or person icon (simplified)
        ctx.fillStyle = '#000';
        ctx.fillRect(pass.x + pass.width/2 - 4, pass.y + pass.height/2 - 2, 2, 2);
        ctx.fillRect(pass.x + pass.width/2 + 2, pass.y + pass.height/2 - 2, 2, 2);
    }
}

// Helper to draw standard top-down vehicles
function drawVehicle(cx, cy, w, h, color, isTruck) {
    // Base body
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - w/2, cy - h/2, w, h, 8);
    ctx.fill();
    
    // Windows
    ctx.fillStyle = '#87CEEB'; // Light blue glass
    // Front Windshield
    ctx.fillRect(cx - w/2 + 5, cy - h/2 + 10, w - 10, 15);
    // Rear Window
    if (!isTruck) {
        ctx.fillRect(cx - w/2 + 5, cy + h/2 - 20, w - 10, 10);
    }
    
    // Roof / Central detail
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(cx - w/2 + 8, cy - h/2 + 30, w - 16, h - (isTruck ? 40 : 55));
    
    // Wheels (4)
    ctx.fillStyle = '#111';
    ctx.fillRect(cx - w/2 - 3, cy - h/2 + 15, 3, 20);
    ctx.fillRect(cx + w/2, cy - h/2 + 15, 3, 20);
    ctx.fillRect(cx - w/2 - 3, cy + h/2 - 30, 3, 20);
    ctx.fillRect(cx + w/2, cy + h/2 - 30, 3, 20);
}

function gameLoop(timestamp) {
    if (gameState === 'PLAYING') {
        let deltaTime = timestamp - lastTime;
        // Cap deltaTime to prevent huge jumps if tab was inactive
        if (deltaTime > 100) deltaTime = 100;
        
        lastTime = timestamp;
        update(deltaTime);
        draw();
        requestAnimationFrame(gameLoop);
    }
}

// Initial Draw for background
draw();
