var gl;
var canvas;
var earth;
var positionBuffer, normalBuffer;
var locations = {};

var terrainChanged = true;
var spin = -100; // 처음에 아시아가 보이도록
var sunAngle = 50;
var lastTime = null;
var camera = { yaw: 0, pitch: 15, distance: 3.6 };

var FOVY = 40;
var RANGE_UNITS = {
    "exaggeration": "배",
    "spin-speed": "°/초",
    "tilt": "°",
    "sun-speed": "°/초",
    "sun-angle": "°",
    "intensity": "",
    "ambient": ""
};

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");
    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }
    // 정점이 65536개를 넘으므로 32비트 인덱스 필요
    if (!gl.getExtension("OES_element_index_uint")) {
        alert("32비트 인덱스를 지원하지 않는 브라우저입니다.");
        return;
    }

    var program = initShaders(gl, "vertex-shader", "fragment-shader");
    if (!program || program === -1) {
        return;
    }
    gl.useProgram(program);
    [
        "modelViewMatrix", "projectionMatrix", "normalMatrix",
        "lightDirection", "lightAmbient", "lightDiffuse", "lightSpecular"
    ].forEach(function(name) {
        locations[name] = gl.getUniformLocation(program, name);
    });

    gl.clearColor(0.02, 0.027, 0.05, 1.0);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    earth = createEarth(ELEVATION);
    positionBuffer = createAttribute(program, "vPosition", 3);
    normalBuffer = createAttribute(program, "vNormal", 3);
    createAttribute(program, "vHeight", 1);
    // 마지막에 bind된 버퍼가 고도 버퍼, 값이 바뀌지 않으므로 한 번만 전송
    gl.bufferData(gl.ARRAY_BUFFER, earth.heights, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, earth.indices, gl.STATIC_DRAW);

    addControls();
    addCameraControls();
    requestAnimFrame(render);
};

function createAttribute(program, name, size) {
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    var location = gl.getAttribLocation(program, name);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(location);
    return buffer;
}

function degrees(value) {
    return value * 180 / Math.PI;
}

function inputNumber(id) {
    return Number(document.getElementById(id).value);
}

function isChecked(id) {
    return document.getElementById(id).checked;
}

function showValue(id) {
    document.getElementById(id + "-value").textContent =
        document.getElementById(id).value + RANGE_UNITS[id];
}

function addControls() {
    Object.keys(RANGE_UNITS).forEach(function(id) {
        showValue(id);
        document.getElementById(id).oninput = function() {
            showValue(id);
            if (id === "exaggeration") {
                terrainChanged = true;
            } else if (id === "sun-angle") {
                setSun(inputNumber(id));
            }
        };
    });

    document.getElementById("seafloor").onchange = function() {
        terrainChanged = true;
    };

    document.querySelectorAll("[data-angle]").forEach(function(button) {
        button.onclick = function() {
            setSun(Number(button.dataset.angle));
        };
    });
}

// 직접 위치를 정하면 자동 이동은 멈춤
function setSun(angle) {
    sunAngle = angle;
    document.getElementById("sun-on").checked = false;
    document.getElementById("sun-angle").value = angle;
    showValue("sun-angle");
}

function addCameraControls() {
    var previous = null;

    canvas.onpointerdown = function(event) {
        previous = [event.clientX, event.clientY];
        canvas.setPointerCapture(event.pointerId);
    };
    canvas.onpointermove = function(event) {
        if (!previous) {
            return;
        }
        // 확대했을 때는 천천히 이동
        var rate = 0.12 * (camera.distance - 1);
        camera.yaw -= (event.clientX - previous[0]) * rate;
        camera.pitch += (event.clientY - previous[1]) * rate;
        camera.pitch = Math.max(-89, Math.min(89, camera.pitch));
        previous = [event.clientX, event.clientY];
    };
    canvas.onpointerup = canvas.onpointercancel = function() {
        previous = null;
    };
    canvas.addEventListener("wheel", function(event) {
        event.preventDefault();
        camera.distance *= Math.exp(event.deltaY * 0.001);
        camera.distance = Math.max(1.4, Math.min(8, camera.distance));
    }, { passive: false });
}

function render() {
    var time = performance.now();
    // 프레임 수와 관계없이 같은 속도로 움직이도록 시간 간격 사용
    var dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, 0.1);
    lastTime = time;

    animate(dt);
    if (terrainChanged) {
        uploadTerrain();
        terrainChanged = false;
    }
    resizeCanvas();
    draw();
    requestAnimFrame(render);
}

function animate(dt) {
    if (isChecked("spin-on")) {
        spin = (spin + inputNumber("spin-speed") * dt) % 360;
    }
    if (isChecked("sun-on")) {
        sunAngle = (sunAngle + inputNumber("sun-speed") * dt) % 360;
        document.getElementById("sun-angle").value = sunAngle;
        showValue("sun-angle");
    }
}

function uploadTerrain() {
    updateTerrain(earth, inputNumber("exaggeration"), isChecked("seafloor"));

    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, earth.positions, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, earth.normals, gl.DYNAMIC_DRAW);
}

function resizeCanvas() {
    var dpr = window.devicePixelRatio || 1;
    var width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    var height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
}

function getProjection() {
    var aspect = canvas.width / canvas.height;
    var fovy = FOVY;
    // 세로로 긴 화면에서는 가로 시야각을 유지
    if (aspect < 1) {
        fovy = 2 * degrees(Math.atan(Math.tan(radians(FOVY) / 2) / aspect));
    }
    return perspective(fovy, aspect, 0.1, 12);
}

function getView() {
    var yaw = radians(camera.yaw);
    var pitch = radians(camera.pitch);
    var eye = vec3(
        camera.distance * Math.cos(pitch) * Math.sin(yaw),
        camera.distance * Math.sin(pitch),
        camera.distance * Math.cos(pitch) * Math.cos(yaw)
    );
    return lookAt(eye, vec3(0, 0, 0), vec3(0, 1, 0));
}

function draw() {
    var tilt = inputNumber("tilt");
    var view = getView();
    // 먼저 자전, 그 다음 자전축 기울이기
    var model = mult(rotateZ(-tilt), rotateY(spin));
    var modelView = mult(view, model);

    // 태양은 월드 좌표계의 평행 광원(w = 0)
    var sun = vec3(Math.sin(radians(sunAngle)), 0, Math.cos(radians(sunAngle)));
    var intensity = inputNumber("intensity");
    var ambient = inputNumber("ambient");

    gl.uniformMatrix4fv(locations.projectionMatrix, false, flatten(getProjection()));
    gl.uniformMatrix4fv(locations.modelViewMatrix, false, flatten(modelView));
    gl.uniformMatrix3fv(locations.normalMatrix, false, flatten(normalMatrix(modelView, true)));

    gl.uniform3fv(locations.lightDirection, flatten(vec3(mult(view, vec4(sun, 0.0)))));
    gl.uniform3f(locations.lightAmbient, ambient, ambient, ambient);
    gl.uniform3f(locations.lightDiffuse, intensity, intensity, intensity);
    gl.uniform3f(locations.lightSpecular, intensity, intensity, intensity);

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, earth.indices.length, gl.UNSIGNED_INT, 0);

    var point = getSubsolarPoint(tilt, sun);
    document.getElementById("subsolar").textContent =
        formatAngle(point.lat, "N", "S") + ", " + formatAngle(point.lon, "E", "W");
}

// 태양 방향을 지구 좌표계로 되돌리면 태양이 수직으로 비추는 위/경도
function getSubsolarPoint(tilt, sun) {
    var local = mult(mult(rotateY(-spin), rotateZ(tilt)), vec4(sun, 0.0));
    return {
        lat: degrees(Math.asin(Math.max(-1, Math.min(1, local[1])))),
        lon: degrees(Math.atan2(local[0], local[2]))
    };
}

function formatAngle(value, positive, negative) {
    return Math.abs(value).toFixed(1) + "°" + (value < 0 ? negative : positive);
}
