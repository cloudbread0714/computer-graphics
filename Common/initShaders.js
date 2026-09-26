function initShaders(gl, vertexShaderId, fragmentShaderId) {
    var vertElem = document.getElementById(vertexShaderId);
    var fragElem = document.getElementById(fragmentShaderId);

    if (!vertElem || !fragElem) {
        alert("셰이더를 찾지 못했습니다.");
        return null;
    }

    var vertShdr = loadShader(gl, gl.VERTEX_SHADER, vertElem.text);
    var fragShdr = loadShader(gl, gl.FRAGMENT_SHADER, fragElem.text);
    if (!vertShdr || !fragShdr) {
        return null;
    }

    var program = gl.createProgram();
    gl.attachShader(program, vertShdr);
    gl.attachShader(program, fragShdr);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        alert("Shader program failed to link: " + gl.getProgramInfoLog(program));
        return null;
    }

    return program;
}

function loadShader(gl, type, source) {
    var shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        alert("Shader failed to compile: " + gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    return shader;
}
