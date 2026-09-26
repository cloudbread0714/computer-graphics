var WebGLUtils = {
    setupWebGL: function(canvas) {
        var names = ["webgl", "experimental-webgl"];
        var context = null;
        for (var i = 0; i < names.length; ++i) {
            try {
                context = canvas.getContext(names[i]);
            } catch (e) {}
            if (context) {
                break;
            }
        }
        return context;
    }
};
