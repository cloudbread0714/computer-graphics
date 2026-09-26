function vec2(x, y) {
    var out = new Float32Array(2);
    out[0] = x;
    out[1] = y;
    return out;
}

function mix(u, v, s) {
    return vec2(
        (1 - s) * u[0] + s * v[0],
        (1 - s) * u[1] + s * v[1]
    );
}

function flatten(v) {
    var n = v.length * v[0].length;
    var floats = new Float32Array(n);
    var index = 0;
    for (var i = 0; i < v.length; ++i) {
        for (var j = 0; j < v[i].length; ++j) {
            floats[index++] = v[i][j];
        }
    }
    return floats;
}
