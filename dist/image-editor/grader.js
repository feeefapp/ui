/** Runs a `Grade` over the photo: on the GPU, or pixel by pixel where there is none. Twin: `shaders/photo_grade.frag`. */
import { gradePixels, isPlain, sharpenStep } from './grade.js';
export const pictureSize = (picture) => picture instanceof HTMLImageElement ? { width: picture.naturalWidth, height: picture.naturalHeight } : { width: picture.width, height: picture.height };
const VERTEX = `#version 300 es
in vec2 p; out vec2 uv;
void main() { uv = vec2(p.x, 1.0 - p.y); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 uv; out vec4 color;
uniform sampler2D photo; uniform vec4 r, g, b; uniform vec4 curves; uniform vec2 reach;
void main() {
  vec4 at = texture(photo, uv);
  vec3 c = at.rgb;
  if (curves.z > 0.0) {
    vec3 near = texture(photo, uv + vec2(reach.x, 0.0)).rgb + texture(photo, uv - vec2(reach.x, 0.0)).rgb
      + texture(photo, uv + vec2(0.0, reach.y)).rgb + texture(photo, uv - vec2(0.0, reach.y)).rgb;
    c += (c - near * 0.25) * 1.2 * curves.z;
  }
  vec4 one = vec4(c, 1.0);
  c = vec3(dot(r, one), dot(g, one), dot(b, one));
  float luma = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  c *= (1.0 + 0.9 * curves.x * (1.0 - luma) * (1.0 - luma)) * (1.0 + 0.3 * curves.y * luma * luma);
  color = vec4(clamp(c, 0.0, 1.0) * at.a, at.a);
}`;
function openGpu() {
    const gl = document.createElement('canvas').getContext('webgl2', { premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
    if (!gl)
        return null;
    const program = gl.createProgram();
    for (const [kind, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
        const shader = gl.createShader(kind);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
        return null;
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    return { gl, uniform: (name) => gl.getUniformLocation(program, name) };
}
/** Grades pictures, one at a time. It keeps the last one on the GPU, so moving a slider only redraws. */
export class Grader {
    gpu;
    loaded = null;
    /** The picture in its new colours at `width` × `height`, on `into` or a new canvas. */
    grade(picture, grade, width, height, into = document.createElement('canvas')) {
        into.width = Math.max(1, Math.round(width));
        into.height = Math.max(1, Math.round(height));
        const ctx = into.getContext('2d');
        ctx.imageSmoothingQuality = 'high';
        const draw = (from) => ctx.drawImage(from, 0, 0, into.width, into.height);
        if (isPlain(grade)) {
            draw(picture);
            return into;
        }
        const size = pictureSize(picture);
        if (this.gpu === undefined || this.gpu?.gl.isContextLost()) {
            this.gpu = openGpu();
            this.loaded = null;
        }
        const gpu = this.gpu;
        if (gpu && Math.max(size.width, size.height) <= gpu.gl.getParameter(gpu.gl.MAX_TEXTURE_SIZE)) {
            const { gl, uniform } = gpu;
            if (this.loaded !== picture) {
                gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);
                this.loaded = picture;
            }
            // Graded at the photo's own size when it is near, so sharpening sees real pixels; scaled by the canvas after.
            gl.canvas.width = Math.min(size.width, into.width * 2);
            gl.canvas.height = Math.min(size.height, into.height * 2);
            gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
            const m = grade.matrix;
            for (const [i, name] of ['r', 'g', 'b'].entries())
                gl.uniform4f(uniform(name), m[i * 4], m[i * 4 + 1], m[i * 4 + 2], m[i * 4 + 3]);
            gl.uniform4f(uniform('curves'), grade.shadows, grade.highlights, grade.sharpness, 0);
            const step = sharpenStep(size.width, size.height);
            gl.uniform2f(uniform('reach'), step / size.width, step / size.height);
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            if (!gl.isContextLost()) {
                draw(gl.canvas);
                return into;
            }
        }
        draw(picture);
        const pixels = ctx.getImageData(0, 0, into.width, into.height);
        gradePixels(pixels.data, into.width, into.height, grade, (sharpenStep(size.width, size.height) * into.width) / size.width);
        ctx.putImageData(pixels, 0, 0);
        return into;
    }
    dispose() {
        this.gpu?.gl.getExtension('WEBGL_lose_context')?.loseContext();
        this.gpu = null;
        this.loaded = null;
    }
}
//# sourceMappingURL=grader.js.map