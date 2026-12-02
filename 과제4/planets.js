// 천체 데이터, 공전·자전 각도 갱신, 계층적 모델 행렬 계산
//
// 실제 비율로는 행성이 보이지 않으므로 크기·거리·속도는 관찰하기 좋은 값으로 조정했다.
// 크기 순서와 "안쪽 행성일수록 빠르게 공전한다"는 순서만 실제와 같다.
//   radius   : 반지름
//   distance : 공전 반지름 (태양 또는 부모 천체 중심으로부터)
//   orbitSpeed, spinSpeed : 배속 1일 때 초당 각도(°), 음수는 역방향(금성, 천왕성의 역자전)
//   orbit, spin : 현재 공전 각도와 자전 각도(°), 시작 각도는 행성이 한 줄로 서지 않도록 흩어 놓음
//   ks       : 정반사 계수 (바다가 있는 지구는 크게, 가스 행성은 작게)

var SUN = {
    name: "태양", radius: 4.0, color: vec3(1.0, 0.78, 0.32),
    spinSpeed: 4, spin: 0, emissive: true
};

var PLANETS = [
    { name: "수성", radius: 0.30, distance: 7.0, orbitSpeed: 20.4, spinSpeed: 8, orbit: 30, ks: 0.10,
      color: vec3(0.62, 0.59, 0.56), texture: "textures/mercury.jpg" },
    { name: "금성", radius: 0.57, distance: 10.0, orbitSpeed: 12.7, spinSpeed: -4, orbit: 140, ks: 0.15,
      color: vec3(0.90, 0.76, 0.48) },
    { name: "지구", radius: 0.60, distance: 13.5, orbitSpeed: 10.0, spinSpeed: 60, orbit: 250, ks: 0.45,
      color: vec3(0.22, 0.45, 0.90), texture: "textures/earth.jpg" },
    { name: "화성", radius: 0.40, distance: 17.0, orbitSpeed: 7.3, spinSpeed: 58, orbit: 320, ks: 0.10,
      color: vec3(0.82, 0.36, 0.20), texture: "textures/mars.jpg" },
    { name: "목성", radius: 1.80, distance: 25.0, orbitSpeed: 2.9, spinSpeed: 140, orbit: 80, ks: 0.08,
      color: vec3(0.84, 0.70, 0.52), texture: "textures/jupiter.jpg" },
    { name: "토성", radius: 1.50, distance: 33.0, orbitSpeed: 1.84, spinSpeed: 130, orbit: 200, ks: 0.08,
      color: vec3(0.89, 0.80, 0.56), tilt: 26.7,
      // 고리: 행성 반지름 대비 안쪽·바깥쪽 반지름
      ring: { inner: 1.25, outer: 2.3, color: vec3(0.86, 0.78, 0.62) } },
    { name: "천왕성", radius: 1.00, distance: 41.0, orbitSpeed: 1.09, spinSpeed: -90, orbit: 10, ks: 0.12,
      color: vec3(0.56, 0.84, 0.90) },
    { name: "해왕성", radius: 0.95, distance: 48.0, orbitSpeed: 0.78, spinSpeed: 95, orbit: 290, ks: 0.12,
      color: vec3(0.30, 0.45, 0.95) }
];

// 달은 지구를 부모로 하는 자식 천체
// 자전 각도를 0 으로 두면 공전 좌표계에 고정되어 항상 같은 면이 지구를 향한다(동주기 자전).
var MOON = {
    name: "달", radius: 0.17, distance: 1.3, orbitSpeed: 45, spinSpeed: 0, orbit: 0, spin: 0, ks: 0.05,
    color: vec3(0.70, 0.70, 0.68), parent: PLANETS[2], texture: "textures/moon.jpg"
};
PLANETS[2].moon = MOON;

var BODIES = [SUN].concat(PLANETS, [MOON]);
BODIES.forEach(function(body) {
    body.spin = body.spin || 0;
});

// ① 시간 갱신: 경과 시간(초) × 배속만큼 각도를 증가시킨다
function updateBodies(dt) {
    BODIES.forEach(function(body) {
        if (body.orbitSpeed) {
            body.orbit = (body.orbit + body.orbitSpeed * dt) % 360;
        }
        body.spin = (body.spin + body.spinSpeed * dt) % 360;
    });
}

// 자전축 기울기: 공전 회전을 되돌린 뒤 기울여서, 공전하는 동안 축이 우주 공간에서 같은 방향을 유지한다
// (기울기가 없는 천체는 단위 행렬)
function axisTransform(body) {
    if (!body.tilt) {
        return mat4();
    }
    return mult(rotateY(-body.orbit), rotateZ(body.tilt));
}

// 자전과 크기 조절: 천체 자신의 좌표계에서 적용하는 변환
function bodyInstance(body) {
    return mult(axisTransform(body),
        mult(rotateY(body.spin), scalem(body.radius, body.radius, body.radius)));
}

// 공전 회전 → 궤도 반지름만큼 이동: 부모 좌표계에서 자식 좌표계로 가는 변환
function orbitTransform(body) {
    return mult(rotateY(body.orbit), translate(body.distance, 0, 0));
}

// 행렬의 이동 성분 = 좌표계 원점(천체 중심)의 월드 좌표
function originOf(m) {
    return vec3(m[0][3], m[1][3], m[2][3]);
}

// 모든 천체의 월드 모델 행렬을 계산한다.
//   body.frame    : 자전·크기를 적용하기 전의 좌표계 (궤도선, 자식 천체의 부모가 됨)
//   body.model    : frame × 자전 × 크기, 실제로 구를 그릴 때 쓰는 행렬
//   body.position : 천체 중심의 월드 좌표 (추적 시점에서 사용)
// 수업의 계층 모델처럼 행렬 스택에 부모 행렬을 push 하고, 자식을 그린 뒤 pop 으로 복원한다.
function computeModelMatrices() {
    var stack = [];
    var modelMatrix = mat4(); // 루트: 태양이 있는 월드 좌표계

    SUN.frame = modelMatrix;
    SUN.model = mult(modelMatrix, bodyInstance(SUN));
    SUN.position = originOf(modelMatrix);

    PLANETS.forEach(function(planet) {
        stack.push(modelMatrix);
        modelMatrix = mult(modelMatrix, orbitTransform(planet));
        planet.frame = modelMatrix;
        planet.position = originOf(modelMatrix);

        if (planet.moon) {
            // 지구의 좌표계(공전·이동)를 이어받은 상태에서 달의 공전을 곱한다.
            // 지구의 자전·크기는 달에 전달되지 않도록 그 전에 push 한다.
            var moon = planet.moon;
            stack.push(modelMatrix);
            modelMatrix = mult(modelMatrix, orbitTransform(moon));
            moon.frame = modelMatrix;
            moon.position = originOf(modelMatrix);
            moon.model = mult(modelMatrix, bodyInstance(moon));
            modelMatrix = stack.pop();
        }

        planet.model = mult(modelMatrix, bodyInstance(planet));
        if (planet.ring) {
            // 고리는 적도면에 놓이므로 자전축 기울기는 따르고, 자전은 따르지 않는다
            planet.ringModel = mult(modelMatrix, mult(axisTransform(planet),
                scalem(planet.radius, planet.radius, planet.radius)));
        }
        modelMatrix = stack.pop();
    });
}
