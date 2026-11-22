// Common/MV.js에 없는 3D 벡터, 행렬 함수
// 행렬은 WebGL에 바로 넘기도록 열 우선 16개 배열

function radians(degrees) {
    return degrees * Math.PI / 180;
}

function degrees(value) {
    return value * 180 / Math.PI;
}

function vec3(x, y, z) {
    return new Float32Array([x, y, z]);
}

function subtract(u, v) {
    return vec3(u[0] - v[0], u[1] - v[1], u[2] - v[2]);
}

function dot(u, v) {
    return u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
}

function cross(u, v) {
    return vec3(
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0]
    );
}

function normalize(v) {
    var length = Math.sqrt(dot(v, v));
    return vec3(v[0] / length, v[1] / length, v[2] / length);
}

// a * b: b가 먼저 적용됨
function mult(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; ++col) {
        for (var row = 0; row < 4; ++row) {
            for (var k = 0; k < 4; ++k) {
                out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
            }
        }
    }
    return out;
}

// 방향 벡터(w = 0) 변환
function transformDirection(m, v) {
    return vec3(
        m[0] * v[0] + m[4] * v[1] + m[8] * v[2],
        m[1] * v[0] + m[5] * v[1] + m[9] * v[2],
        m[2] * v[0] + m[6] * v[1] + m[10] * v[2]
    );
}

function rotateY(theta) {
    var c = Math.cos(radians(theta));
    var s = Math.sin(radians(theta));
    return new Float32Array([
        c, 0, -s, 0,
        0, 1, 0, 0,
        s, 0, c, 0,
        0, 0, 0, 1
    ]);
}

function rotateZ(theta) {
    var c = Math.cos(radians(theta));
    var s = Math.sin(radians(theta));
    return new Float32Array([
        c, s, 0, 0,
        -s, c, 0, 0,
        0, 0, 1, 0,
        0, 0, 0, 1
    ]);
}

// 회전만 있는 행렬의 위쪽 3x3
function upperLeft3(m) {
    return new Float32Array([m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]);
}

function lookAt(eye, at, up) {
    var n = normalize(subtract(eye, at));
    var u = normalize(cross(up, n));
    var v = cross(n, u);
    return new Float32Array([
        u[0], v[0], n[0], 0,
        u[1], v[1], n[1], 0,
        u[2], v[2], n[2], 0,
        -dot(u, eye), -dot(v, eye), -dot(n, eye), 1
    ]);
}

function perspective(fovy, aspect, near, far) {
    var f = 1 / Math.tan(radians(fovy) / 2);
    var d = near - far;
    return new Float32Array([
        f / aspect, 0, 0, 0,
        0, f, 0, 0,
        0, 0, (far + near) / d, -1,
        0, 0, 2 * far * near / d, 0
    ]);
}
