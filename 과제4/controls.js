// 키보드 입력: 배속, 일시정지, 시점 초기화, 행성 추적, 궤도선

var MIN_SPEED = 1 / 8;
var MAX_SPEED = 64;

var simulation = {
    speed: 1,         // 배속
    paused: false,
    showOrbits: true
};

function addKeyboardControls() {
    window.addEventListener("keydown", function(event) {
        var key = event.key;
        if (key === "ArrowUp") {
            simulation.speed = Math.min(MAX_SPEED, simulation.speed * 2);
        } else if (key === "ArrowDown") {
            simulation.speed = Math.max(MIN_SPEED, simulation.speed / 2);
        } else if (key === " ") {
            simulation.paused = !simulation.paused;
        } else if (key === "r" || key === "R") {
            resetCamera();
        } else if (key === "o" || key === "O") {
            simulation.showOrbits = !simulation.showOrbits;
        } else if (key >= "1" && key <= "8") {
            setCameraTarget(PLANETS[Number(key) - 1]);
        } else if (key === "0") {
            setCameraTarget(SUN);
        } else {
            return;
        }
        // 화살표·스페이스로 페이지가 스크롤되지 않도록
        event.preventDefault();
        updateStatus();
    });
}

function formatSpeed(speed) {
    return speed < 1 ? "1/" + (1 / speed) : String(speed);
}

// 화면 구석의 상태 표시
function updateStatus() {
    document.getElementById("speed").textContent =
        "×" + formatSpeed(simulation.speed) + (simulation.paused ? " (일시정지)" : "");
    document.getElementById("target").textContent =
        camera.target === SUN ? "태양 중심" : camera.target.name;
    document.getElementById("orbits").textContent = simulation.showOrbits ? "켜짐" : "꺼짐";
}

// 1초마다 평균 FPS 표시 (성능 기준 30 FPS 확인용)
var fpsCounter = { frames: 0, elapsed: 0 };

function countFrame(realDt) {
    fpsCounter.frames += 1;
    fpsCounter.elapsed += realDt;
    if (fpsCounter.elapsed >= 1) {
        document.getElementById("fps").textContent =
            Math.round(fpsCounter.frames / fpsCounter.elapsed);
        fpsCounter.frames = 0;
        fpsCounter.elapsed = 0;
    }
}
