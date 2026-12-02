// WebGL 초기화, 렌더링 루프, 전체 흐름

var gl;
var canvas;
var program;
var locations = {};

var sphereBuffers = {};
var sphereVertexCount;
var circleBuffer;
var circleVertexCount;
var ringBuffers = {};
var ringVertexCount;

var FOVY = 45;
var NEAR = 0.1;
var FAR = 500;
var ORBIT_COLOR = vec3(0.32, 0.36, 0.46);

// 단편 셰이더의 색 계산 방식 (셰이더의 shading 값과 같아야 함)
var SHADING_LIT = 0;   // 퐁 조명
var SHADING_SUN = 1;   // 스스로 빛남
var SHADING_FLAT = 2;  // 단색 (궤도선)
var SHADING_RING = 3;  // 반투명 줄무늬 고리

var lastTime = null;

window.onload = function init() {
    canvas = document.getElementById("gl-canvas");
    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    program = initShaders(gl, "vertex-shader", "fragment-shader");
    if (!program || program === -1) {
        return;
    }
    gl.useProgram(program);

    ["vPosition", "vNormal", "vTexCoord"].forEach(function(name) {
        locations[name] = gl.getAttribLocation(program, name);
    });
    [
        "modelViewMatrix", "projectionMatrix", "normalMatrix",
        "lightPosition", "color", "ks", "shininess",
        "shading", "useTexture", "texture"
    ].forEach(function(name) {
        locations[name] = gl.getUniformLocation(program, name);
    });

    gl.clearColor(0.0, 0.0, 0.02, 1.0);
    gl.enable(gl.DEPTH_TEST); // 앞의 천체가 뒤의 천체를 가리도록
    gl.enable(gl.CULL_FACE);  // 구의 뒷면은 그리지 않음
    gl.uniform1i(locations.texture, 0);

    // 구 메시는 한 번만 만들어 버퍼에 저장하고 모든 천체가 재사용
    var sphere = createSphere(30, 60);
    sphereVertexCount = sphere.positions.length;
    sphereBuffers.position = createBuffer(sphere.positions);
    sphereBuffers.normal = createBuffer(sphere.normals);
    sphereBuffers.texCoord = createBuffer(sphere.texCoords);

    var circle = createCircle(180);
    circleVertexCount = circle.length;
    circleBuffer = createBuffer(circle);

    // 토성 고리, 반지름은 행성 반지름 1 기준 (ringModel 의 크기 조절로 맞춤)
    var saturnRing = PLANETS[5].ring;
    var ring = createRing(saturnRing.inner, saturnRing.outer, 120);
    ringVertexCount = ring.positions.length;
    ringBuffers.position = createBuffer(ring.positions);
    ringBuffers.normal = createBuffer(ring.normals);
    ringBuffers.texCoord = createBuffer(ring.texCoords);

    BODIES.forEach(loadTexture);
    addMouseControls(canvas);
    addKeyboardControls();
    updateStatus();
    requestAnimFrame(render);
};

function createBuffer(data) {
    var buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(data), gl.STATIC_DRAW);
    return buffer;
}

function bindAttribute(name, buffer, size) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.vertexAttribPointer(locations[name], size, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(locations[name]);
}

function isPowerOf2(n) {
    return (n & (n - 1)) === 0;
}

// 행성 표면 이미지를 텍스처로 올린다. 이미지가 없거나 읽지 못하면 단색 그대로 둔다.
function loadTexture(body) {
    if (!body.texture) {
        return;
    }
    var image = new Image();
    image.onload = function() {
        // WebGL 1 은 2의 거듭제곱 크기에서만 밉맵과 REPEAT 를 쓸 수 있으므로 필요하면 크기 조정
        var source = image;
        if (!isPowerOf2(image.width) || !isPowerOf2(image.height)) {
            source = document.createElement("canvas");
            source.width = 1024;
            source.height = 512;
            source.getContext("2d").drawImage(image, 0, 0, source.width, source.height);
        }

        var texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        // 이미지는 위쪽이 t = 1(북극)이 되도록 뒤집는다
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        try {
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
        } catch (error) {
            // file:// 로 열면 보안 정책 때문에 이미지를 텍스처로 쓸 수 없다 (로컬 웹 서버 필요)
            console.warn(body.name + " 텍스처를 사용할 수 없어 단색으로 표시합니다.", error);
            gl.deleteTexture(texture);
            return;
        }
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        body.textureObject = texture;
    };
    image.onerror = function() {
        console.warn(body.texture + " 을(를) 찾지 못해 " + body.name + "을(를) 단색으로 표시합니다.");
    };
    image.src = body.texture;
}

function render() {
    var time = performance.now();
    var realDt = lastTime === null ? 0 : (time - lastTime) / 1000;
    lastTime = time;
    countFrame(realDt);

    // 프레임 간 경과 시간을 반영해 컴퓨터 성능과 관계없이 같은 속도로 움직인다
    // (탭을 오래 비웠다 돌아오면 한 번에 크게 움직이지 않도록 0.1초로 제한)
    if (!simulation.paused) {
        updateBodies(Math.min(realDt, 0.1) * simulation.speed);
    }
    computeModelMatrices();

    resizeCanvas();
    draw();
    requestAnimFrame(render);
}

// 창 크기가 바뀌면 캔버스 해상도와 뷰포트를 다시 맞춘다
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

// ③ 투영 행렬: 종횡비를 매 프레임 캔버스 크기에서 구해 찌그러지지 않게 한다
function getProjectionMatrix() {
    return perspective(FOVY, canvas.width / canvas.height, NEAR, FAR);
}

function draw() {
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    var view = getViewMatrix();
    gl.uniformMatrix4fv(locations.projectionMatrix, false, flatten(getProjectionMatrix()));
    // 점광원은 태양 중심(월드 원점), 조명은 눈 좌표계에서 계산하므로 뷰 행렬로 옮긴다
    gl.uniform4fv(locations.lightPosition, flatten(mult(view, vec4(0, 0, 0, 1))));

    if (simulation.showOrbits) {
        drawOrbits(view);
    }

    // ④ 천체 그리기
    bindAttribute("vPosition", sphereBuffers.position, 3);
    bindAttribute("vNormal", sphereBuffers.normal, 3);
    bindAttribute("vTexCoord", sphereBuffers.texCoord, 2);
    BODIES.forEach(function(body) {
        drawBody(body, view);
    });

    // 반투명한 고리는 불투명한 천체를 모두 그린 뒤에 그린다
    PLANETS.forEach(function(planet) {
        if (planet.ring) {
            drawRing(planet, view);
        }
    });
}

// 행성 고리: 알파 블렌딩으로 뒤가 비쳐 보이게, 위아래 양면 모두 그린다
function drawRing(planet, view) {
    bindAttribute("vPosition", ringBuffers.position, 3);
    bindAttribute("vNormal", ringBuffers.normal, 3);
    bindAttribute("vTexCoord", ringBuffers.texCoord, 2);

    var modelView = mult(view, planet.ringModel);
    gl.uniformMatrix4fv(locations.modelViewMatrix, false, flatten(modelView));
    gl.uniformMatrix3fv(locations.normalMatrix, false, flatten(normalMatrix(modelView, true)));
    gl.uniform3fv(locations.color, flatten(planet.ring.color));
    gl.uniform1i(locations.shading, SHADING_RING);
    gl.uniform1i(locations.useTexture, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);      // 고리끼리 서로 가리지 않도록 깊이는 검사만 하고 기록하지 않음
    gl.disable(gl.CULL_FACE); // 아래쪽에서 봐도 보이도록
    gl.drawArrays(gl.TRIANGLES, 0, ringVertexCount);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
}

function drawBody(body, view) {
    var modelView = mult(view, body.model);
    gl.uniformMatrix4fv(locations.modelViewMatrix, false, flatten(modelView));
    gl.uniformMatrix3fv(locations.normalMatrix, false, flatten(normalMatrix(modelView, true)));

    gl.uniform3fv(locations.color, flatten(body.color));
    gl.uniform1f(locations.ks, body.ks || 0);
    gl.uniform1f(locations.shininess, 30);
    // 태양은 조명 계산 없이 스스로 빛나는 색으로
    gl.uniform1i(locations.shading, body.emissive ? SHADING_SUN : SHADING_LIT);

    if (body.textureObject) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, body.textureObject);
        gl.uniform1i(locations.useTexture, 1);
    } else {
        gl.uniform1i(locations.useTexture, 0);
    }

    gl.drawArrays(gl.TRIANGLES, 0, sphereVertexCount);
}

// 공전 궤도선: 반지름 1 원을 궤도 반지름만큼 늘려 부모 좌표계에 그린다
function drawOrbits(view) {
    bindAttribute("vPosition", circleBuffer, 3);
    // 원에는 법선·텍스처 좌표가 없으므로 배열을 끄고 상수 값을 쓴다
    gl.disableVertexAttribArray(locations.vNormal);
    gl.disableVertexAttribArray(locations.vTexCoord);
    gl.vertexAttrib3f(locations.vNormal, 0, 1, 0);
    gl.vertexAttrib2f(locations.vTexCoord, 0, 0);

    gl.uniform3fv(locations.color, flatten(ORBIT_COLOR));
    gl.uniform1i(locations.shading, SHADING_FLAT);
    gl.uniform1i(locations.useTexture, 0);

    PLANETS.forEach(function(planet) {
        drawOrbit(view, SUN.frame, planet.distance);
        if (planet.moon) {
            drawOrbit(view, planet.frame, planet.moon.distance);
        }
    });
}

function drawOrbit(view, parentFrame, distance) {
    var modelView = mult(view, mult(parentFrame, scalem(distance, 1, distance)));
    gl.uniformMatrix4fv(locations.modelViewMatrix, false, flatten(modelView));
    gl.drawArrays(gl.LINE_LOOP, 0, circleVertexCount);
}
