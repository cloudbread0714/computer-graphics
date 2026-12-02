// 구 메시와 궤도선(원) 생성

// 위도 latBands, 경도 lonBands 등분한 반지름 1의 구
// 정점마다 위치, 법선, 텍스처 좌표를 만들고 gl.TRIANGLES 로 그릴 수 있게 삼각형 단위로 나열한다.
function createSphere(latBands, lonBands) {
    var grid = [];
    for (var i = 0; i <= latBands; ++i) {
        // 남극(-90°)에서 북극(+90°)까지
        var lat = radians(-90 + 180 * i / latBands);
        var row = [];
        for (var j = 0; j <= lonBands; ++j) {
            // 경도 -180° ~ 180°, 마지막 열은 첫 열과 위치가 같지만 텍스처 좌표 s 가 1 이다
            var lon = radians(-180 + 360 * j / lonBands);
            row.push({
                position: vec3(
                    Math.cos(lat) * Math.sin(lon),
                    Math.sin(lat),
                    Math.cos(lat) * Math.cos(lon)
                ),
                texCoord: vec2(j / lonBands, i / latBands)
            });
        }
        grid.push(row);
    }

    var sphere = { positions: [], normals: [], texCoords: [] };
    function addVertex(v) {
        sphere.positions.push(v.position);
        // 단위 구이므로 중심에서 정점으로 향하는 벡터가 곧 법선
        sphere.normals.push(v.position);
        sphere.texCoords.push(v.texCoord);
    }

    // 바깥에서 볼 때 반시계 방향이 되도록 사각형 하나를 삼각형 두 개로 나눈다
    for (var i = 0; i < latBands; ++i) {
        for (var j = 0; j < lonBands; ++j) {
            var a = grid[i][j];
            var b = grid[i][j + 1];
            var c = grid[i + 1][j + 1];
            var d = grid[i + 1][j];
            addVertex(a); addVertex(b); addVertex(d);
            addVertex(b); addVertex(c); addVertex(d);
        }
    }
    return sphere;
}

// xz 평면 위의 납작한 고리(원환), 반지름은 inner ~ outer
// 텍스처 좌표 s 에 안쪽(0) ~ 바깥쪽(1) 위치를 넣어 단편 셰이더가 줄무늬를 만들게 한다.
function createRing(inner, outer, segments) {
    var ring = { positions: [], normals: [], texCoords: [] };
    function point(angle, radius, s) {
        ring.positions.push(vec3(radius * Math.cos(angle), 0, -radius * Math.sin(angle)));
        ring.normals.push(vec3(0, 1, 0));
        ring.texCoords.push(vec2(s, 0));
    }
    for (var i = 0; i < segments; ++i) {
        var a0 = 2 * Math.PI * i / segments;
        var a1 = 2 * Math.PI * (i + 1) / segments;
        point(a0, inner, 0); point(a0, outer, 1); point(a1, inner, 0);
        point(a1, inner, 0); point(a0, outer, 1); point(a1, outer, 1);
    }
    return ring;
}

// xz 평면 위의 반지름 1 원, gl.LINE_LOOP 로 그린다.
// 행성마다 궤도 반지름만큼 scalem 으로 늘려 재사용한다.
function createCircle(segments) {
    var points = [];
    for (var i = 0; i < segments; ++i) {
        var angle = 2 * Math.PI * i / segments;
        points.push(vec3(Math.cos(angle), 0, -Math.sin(angle)));
    }
    return points;
}
