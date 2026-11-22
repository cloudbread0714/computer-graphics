// 위/경도 고도 격자 -> 지구 메시
var EARTH_RADIUS = 6371000; // m

function decodeElevation(source) {
    var binary = atob(source.data);
    var heights = new Float32Array(binary.length / 2);
    for (var i = 0; i < heights.length; ++i) {
        var value = binary.charCodeAt(2 * i) | (binary.charCodeAt(2 * i + 1) << 8);
        // 부호 있는 16비트로 변환
        heights[i] = (value << 16) >> 16;
    }
    return heights;
}

// 반지름, 과장과 관계없이 바뀌지 않는 값: 방향, 고도, 인덱스
function createEarth(source) {
    var cols = source.width;
    var rows = source.height;
    var grid = decodeElevation(source);
    var south = cols * rows;
    var north = south + 1;
    var count = south + 2;

    var directions = new Float32Array(count * 3);
    var heights = new Float32Array(count);
    heights.set(grid);

    for (var row = 0; row < rows; ++row) {
        // 자료가 칸의 중심 값이므로 0.5를 더함
        var lat = radians(-90 + (row + 0.5) * 180 / rows);
        for (var col = 0; col < cols; ++col) {
            var lon = radians(-180 + (col + 0.5) * 360 / cols);
            var k = 3 * (row * cols + col);
            directions[k] = Math.cos(lat) * Math.sin(lon);
            directions[k + 1] = Math.sin(lat);
            directions[k + 2] = Math.cos(lat) * Math.cos(lon);
        }
    }

    // 양 극점은 가장 가까운 위도 줄의 평균
    directions[3 * south + 1] = -1;
    directions[3 * north + 1] = 1;
    for (var i = 0; i < cols; ++i) {
        heights[south] += grid[i] / cols;
        heights[north] += grid[(rows - 1) * cols + i] / cols;
    }

    return {
        count: count,
        directions: directions,
        heights: heights,
        indices: createIndices(cols, rows, south, north),
        positions: new Float32Array(count * 3),
        normals: new Float32Array(count * 3)
    };
}

// 바깥에서 볼 때 반시계 방향
function createIndices(cols, rows, south, north) {
    var indices = new Uint32Array(6 * cols * rows);
    var n = 0;
    var top = (rows - 1) * cols;

    for (var col = 0; col < cols; ++col) {
        // 경도 180도와 -180도 연결
        var next = (col + 1) % cols;

        indices[n++] = south;
        indices[n++] = next;
        indices[n++] = col;

        for (var row = 0; row < rows - 1; ++row) {
            var a = row * cols + col;
            var b = row * cols + next;
            var c = b + cols;
            var d = a + cols;
            indices[n++] = a;
            indices[n++] = b;
            indices[n++] = c;
            indices[n++] = a;
            indices[n++] = c;
            indices[n++] = d;
        }

        indices[n++] = north;
        indices[n++] = top + col;
        indices[n++] = top + next;
    }
    return indices;
}

// p = (1 + 과장 * h / R) * 방향
function updateTerrain(earth, exaggeration, showSeafloor) {
    var p = earth.positions;
    var scale = exaggeration / EARTH_RADIUS;

    for (var i = 0; i < earth.count; ++i) {
        var h = earth.heights[i];
        if (!showSeafloor && h < 0) {
            h = 0; // 해수면
        }
        var r = 1 + scale * h;
        p[3 * i] = r * earth.directions[3 * i];
        p[3 * i + 1] = r * earth.directions[3 * i + 1];
        p[3 * i + 2] = r * earth.directions[3 * i + 2];
    }
    updateNormals(earth);
}

// 정점 주변 면 법선의 합을 정규화 (117만 면이라 vec3 객체 없이 계산)
function updateNormals(earth) {
    var p = earth.positions;
    var n = earth.normals;
    var indices = earth.indices;
    n.fill(0);

    for (var i = 0; i < indices.length; i += 3) {
        var a = 3 * indices[i];
        var b = 3 * indices[i + 1];
        var c = 3 * indices[i + 2];

        var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
        var vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
        var x = uy * vz - uz * vy;
        var y = uz * vx - ux * vz;
        var z = ux * vy - uy * vx;

        n[a] += x; n[a + 1] += y; n[a + 2] += z;
        n[b] += x; n[b + 1] += y; n[b + 2] += z;
        n[c] += x; n[c + 1] += y; n[c + 2] += z;
    }

    for (var j = 0; j < n.length; j += 3) {
        var length = Math.sqrt(n[j] * n[j] + n[j + 1] * n[j + 1] + n[j + 2] * n[j + 2]);
        n[j] /= length;
        n[j + 1] /= length;
        n[j + 2] /= length;
    }
}
