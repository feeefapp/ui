// The photo's colours in the image editor: a colour matrix, shadows and highlights, sharpening. The
// same numbers as the web kit's WebGL shader (src/image-editor/grader.ts).
#version 460 core
precision highp float;

#include <flutter/runtime_effect.glsl>

uniform vec2 uSize;
// Rows of the matrix; the last column is added.
uniform vec4 uRed, uGreen, uBlue;
// Shadows, highlights, sharpness.
uniform vec3 uCurves;
// How far the sharpening looks, as a share of the picture.
uniform vec2 uReach;

uniform sampler2D uPhoto;

out vec4 fragColor;

vec3 colorAt(vec2 uv) {
  vec4 c = texture(uPhoto, clamp(uv, vec2(0.0), vec2(1.0)));
  return c.a > 0.0 ? c.rgb / c.a : vec3(0.0);
}

void main() {
  vec2 uv = FlutterFragCoord().xy / uSize;
  float alpha = texture(uPhoto, uv).a;
  vec3 c = colorAt(uv);
  if (uCurves.z > 0.0) {
    vec3 near = colorAt(uv + vec2(uReach.x, 0.0)) + colorAt(uv - vec2(uReach.x, 0.0)) +
                colorAt(uv + vec2(0.0, uReach.y)) + colorAt(uv - vec2(0.0, uReach.y));
    c += (c - near * 0.25) * 1.2 * uCurves.z;
  }
  vec4 one = vec4(c, 1.0);
  c = vec3(dot(uRed, one), dot(uGreen, one), dot(uBlue, one));
  float luma = clamp(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0, 1.0);
  c *= (1.0 + 0.9 * uCurves.x * (1.0 - luma) * (1.0 - luma)) * (1.0 + 0.3 * uCurves.y * luma * luma);
  fragColor = vec4(clamp(c, 0.0, 1.0) * alpha, alpha);
}
