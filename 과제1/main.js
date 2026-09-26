var gl;
var program;
var points = [];
var vBuffer;
var colorLoc;

window.onload = function init() {
    var canvas = document.getElementById("gl-canvas");
    gl = WebGLUtils.setupWebGL(canvas);
    if (!gl) {
        alert("WebGL isn't available");
        return;
    }

    resizeCanvas(canvas);

    program = initShaders(gl, "vertex-shader", "fragment-shader");
    gl.useProgram(program);

    // 정점 버퍼. vPosition이 x, y를 읽음
    vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);

    var vPosition = gl.getAttribLocation(program, "vPosition");
    gl.vertexAttribPointer(vPosition, 2, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    colorLoc = gl.getUniformLocation(program, "color");

    // 분할 변경 시 점 재계산, 색 변경 시 다시 그리기만
    document.getElementById("depth").oninput = function(event) {
        document.getElementById("depth-value").textContent = event.target.value;
        buildCarpet(Number(event.target.value));
        render();
    };
    document.getElementById("color").oninput = function() {
        render();
    };
    document.getElementById("bg-color").oninput = function() {
        render();
    };

    window.onresize = function() {
        resizeCanvas(canvas);
        buildCarpet(Number(document.getElementById("depth").value));
        render();
    };

    buildCarpet(Number(document.getElementById("depth").value));
    render();
};

function resizeCanvas(canvas) {
    var dpr = window.devicePixelRatio || 1;
    var size = Math.floor(canvas.clientWidth * dpr);
    if (canvas.width !== size || canvas.height !== size) {
        canvas.width = size;
        canvas.height = size;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
}

function buildCarpet(count) {
    points = [];
    // 좌하, 우하, 우상, 좌상
    divideSquare(
        vec2(-1, -1),
        vec2(1, -1),
        vec2(1, 1),
        vec2(-1, 1),
        count
    );

    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(points), gl.STATIC_DRAW);
}

function divideSquare(a, b, c, d, count) {
    if (count === 0) {
        // 사각형 = 삼각형 2개, 경계 반 픽셀 겹침
        var bleed = 1 / gl.canvas.width;
        var cx = (a[0] + c[0]) * 0.5;
        var cy = (a[1] + c[1]) * 0.5;
        a = outward(a, cx, cy, bleed);
        b = outward(b, cx, cy, bleed);
        c = outward(c, cx, cy, bleed);
        d = outward(d, cx, cy, bleed);
        points.push(a, b, c);
        points.push(a, c, d);
        return;
    }

    var grid = [];
    for (var row = 0; row <= 3; ++row) {
        grid[row] = [];
        for (var col = 0; col <= 3; ++col) {
            var bottom = mix(a, b, col / 3);
            var top = mix(d, c, col / 3);
            grid[row][col] = mix(bottom, top, row / 3);
        }
    }

    for (var i = 0; i < 3; ++i) {
        for (var j = 0; j < 3; ++j) {
            // 가운데 칸 제외
            if (i === 1 && j === 1) {
                continue;
            }
            divideSquare(
                grid[i][j],
                grid[i][j + 1],
                grid[i + 1][j + 1],
                grid[i + 1][j],
                count - 1
            );
        }
    }
}

function outward(p, cx, cy, bleed) {
    return vec2(
        p[0] + (p[0] < cx ? -bleed : bleed),
        p[1] + (p[1] < cy ? -bleed : bleed)
    );
}

function render() {
    // #RRGGBB -> 0~1
    var background = hexToRgb(document.getElementById("bg-color").value);
    var fill = hexToRgb(document.getElementById("color").value);

    gl.clearColor(background[0], background[1], background[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform4f(colorLoc, fill[0], fill[1], fill[2], 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, points.length);
}

function hexToRgb(hex) {
    var value = parseInt(hex.slice(1), 16);
    return [
        ((value >> 16) & 255) / 255,
        ((value >> 8) & 255) / 255,
        (value & 255) / 255
    ];
}
