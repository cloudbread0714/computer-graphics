// 궤도(orbit) 카메라: 바라보는 점(at)을 중심으로 구 표면 위를 움직이며 항상 그 점을 바라본다.

var CAMERA_DEFAULT = { azimuth: 20, elevation: 30, distance: 112 };
var MAX_ELEVATION = 85;   // 수직 각도 제한(°), 90°가 되면 up 벡터와 시선이 겹쳐 화면이 뒤집힌다
var MAX_DISTANCE = 250;

var camera = {
    azimuth: CAMERA_DEFAULT.azimuth,     // 수평 각도(°)
    elevation: CAMERA_DEFAULT.elevation, // 수직 각도(°)
    distance: CAMERA_DEFAULT.distance,   // at 과의 거리
    target: SUN                          // 추적 중인 천체, 태양이면 원점 중심 시점
};

function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
}

// 천체가 화면에 적당한 크기로 보이는 거리
function viewDistanceFor(body) {
    if (body === SUN) {
        return CAMERA_DEFAULT.distance;
    }
    // 지구는 달 궤도까지 보이도록 조금 더 멀리
    var extent = body.moon ? body.moon.distance + body.radius : body.radius;
    return Math.max(body.radius * 7, extent * 3);
}

// 천체 표면 안으로 들어가지 않는 최소 거리
function minDistanceFor(body) {
    return body.radius * 1.6;
}

// 추적할 천체를 바꾸고 그 천체에 맞는 거리로 이동
function setCameraTarget(body) {
    camera.target = body;
    camera.distance = viewDistanceFor(body);
}

// R 키: 처음 시점으로
function resetCamera() {
    camera.azimuth = CAMERA_DEFAULT.azimuth;
    camera.elevation = CAMERA_DEFAULT.elevation;
    setCameraTarget(SUN);
}

// ② 카메라 계산: 구면 좌표 (거리, 수평각, 수직각) -> eye, lookAt 으로 뷰 행렬
function getViewMatrix() {
    var at = camera.target.position;
    var az = radians(camera.azimuth);
    var el = radians(camera.elevation);
    var eye = add(at, vec3(
        camera.distance * Math.cos(el) * Math.sin(az),
        camera.distance * Math.sin(el),
        camera.distance * Math.cos(el) * Math.cos(az)
    ));
    return lookAt(eye, at, vec3(0, 1, 0));
}

// 마우스 드래그: 각도 변경, 휠: 거리 변경
function addMouseControls(canvas) {
    var previous = null;

    canvas.onpointerdown = function(event) {
        previous = [event.clientX, event.clientY];
        canvas.setPointerCapture(event.pointerId);
        canvas.classList.add("dragging");
    };
    canvas.onpointermove = function(event) {
        if (!previous) {
            return;
        }
        camera.azimuth -= (event.clientX - previous[0]) * 0.3;
        camera.elevation += (event.clientY - previous[1]) * 0.3;
        camera.elevation = clamp(camera.elevation, -MAX_ELEVATION, MAX_ELEVATION);
        previous = [event.clientX, event.clientY];
    };
    canvas.onpointerup = canvas.onpointercancel = function() {
        previous = null;
        canvas.classList.remove("dragging");
    };
    canvas.addEventListener("wheel", function(event) {
        event.preventDefault();
        // 곱셈으로 바꾸면 가까이서는 천천히, 멀리서는 빠르게 확대·축소된다
        camera.distance *= Math.exp(event.deltaY * 0.001);
        camera.distance = clamp(camera.distance, minDistanceFor(camera.target), MAX_DISTANCE);
    }, { passive: false });
}
