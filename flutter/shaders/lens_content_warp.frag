// The content warp of the selection lens, ported from liquid_glass_widgets'
// shaders/lens_content_warp.frag (without its jelly transform).
// Copyright (c) Sebastian Degenaar. See licenses/liquid_glass_widgets.txt.
//
// Applied with ImageFilter.shader to the selected-colour copy of a selection track's options
// (primitives/selection_track.dart), as UIKit's `liftedContentWarpWrapper` bends the tab items: a
// sample d px in from the lens's rim reads the content at
//   p + n * displacement * profile,  t = clamp(1 - d / bevel, 0, 1),
//   profile = (1.0198039 - sqrt(1.04 - t^2)) / 0.8198039
// where n is the outward rim normal bent toward the inscribed ellipse's normal (ovalization). With a
// negative displacement the rim band shows a mirrored, compressed copy of what lies further in. Red
// and blue then split across the outer band of that warped image (five taps), over the lens's own
// colour on a light lens. The shader masks to the lens itself (glass/refraction.dart LensOptics).
#version 460 core
precision highp float;

#include <flutter/runtime_effect.glsl>

// The filtered texture's size (physical px, set by the engine) and the logical size it covers.
uniform vec2 uSize;
uniform vec2 uLogicalSize;
// The lens: centre (xy) and half size (zw), logical px.
uniform vec4 uLens;
// x: corner radius, y: displacement at the rim (negative = inward, × lift), z: bevel, w: ovalization.
uniform vec4 uWarp;
// x: the red/blue split at the rim (× lift), y: its band.
uniform vec2 uAberration;
// The colour the lens shows behind the content.
uniform vec3 uBackdrop;

uniform sampler2D uTexture;

out vec4 fragColor;

float lensSd(vec2 local) {
  vec2 p = local - uLens.xy;
  vec2 halfSize = max(uLens.zw, vec2(0.5));
  float radius = min(uWarp.x, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - halfSize + vec2(radius);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - radius;
}

float lensDistance(vec2 local, out vec2 normal) {
  vec2 p = local - uLens.xy;
  vec2 halfSize = max(uLens.zw, vec2(0.5));
  float radius = min(uWarp.x, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - halfSize + vec2(radius);
  float sd = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - radius;
  vec2 s = vec2(p.x >= 0.0 ? 1.0 : -1.0, p.y >= 0.0 ? 1.0 : -1.0);
  vec2 rimNormal;
  if (q.x > 0.0 && q.y > 0.0) {
    rimNormal = normalize(q) * s;
  } else if (q.x > q.y) {
    rimNormal = vec2(s.x, 0.0);
  } else {
    rimNormal = vec2(0.0, s.y);
  }
  vec2 ellipseNormal = p / (halfSize * halfSize);
  float ellipseLength = length(ellipseNormal);
  ellipseNormal = ellipseLength > 1e-6 ? ellipseNormal / ellipseLength : rimNormal;
  vec2 n = mix(rimNormal, ellipseNormal, uWarp.w);
  float nLength = length(n);
  normal = nLength > 1e-6 ? n / nLength : rimNormal;
  return sd;
}

// The content at a lens-space point, masked to the lens.
vec4 sampleLens(vec2 source, vec2 uvScale, float aaScale) {
  float mask = clamp(0.5 - lensSd(source) * aaScale, 0.0, 1.0);
  if (mask <= 0.0) return vec4(0.0);
  return texture(uTexture, clamp(source * uvScale, vec2(0.0), vec2(1.0))) * mask;
}

void main() {
  vec2 scale = uSize / max(uLogicalSize, vec2(1.0));
  vec2 uvScale = scale / max(uSize, vec2(1.0));
  float aaScale = 0.5 * (scale.x + scale.y);
  vec2 local = FlutterFragCoord().xy / scale;
  vec2 normal;
  float sd = lensDistance(local, normal);
  float coverage = clamp(0.5 - sd * aaScale, 0.0, 1.0);
  float d = max(-sd, 0.0);
  // The rim's outer 0.65 → 2 px stay clear for the rim light, eased in with the lift.
  coverage *= mix(1.0, smoothstep(0.65, 2.0, d), clamp(abs(uWarp.y) / 4.0, 0.0, 1.0));
  fragColor = vec4(0.0);
  // One exit only: several `return;` beside a texture sampler break Windows shader compilation
  // (flutter/flutter#190809).
  if (coverage > 0.0) {
    float t = clamp(1.0 - d / max(uWarp.z, 1e-3), 0.0, 1.0);
    float profile = (1.0198039 - sqrt(1.04 - t * t)) / 0.8198039;
    vec2 source = local + normal * (uWarp.y * profile);
    vec4 centre = sampleLens(source, uvScale, aaScale);
    vec4 colour = centre;
    float amount = uAberration.x * clamp(1.0 - d / max(uAberration.y, 1e-3), 0.0, 1.0);
    if (amount > 0.001) {
      vec2 rel = (local - uLens.xy) / max(uLens.zw, vec2(0.5));
      vec2 dir = vec2(rel.y, rel.x);
      float dirLength = length(dir);
      dir = dirLength > 1e-4 ? dir / dirLength : vec2(0.0);
      vec2 step = dir * (amount * 0.85);
      vec3 premultiplied = vec3(0.0);
      vec3 coverage3 = vec3(0.0);
      for (int i = 0; i < 5; i++) {
        float st = float(i) * 0.5 - 1.0;
        vec3 w = max(vec3(0.0), vec3(1.0) - abs(vec3(st) - vec3(1.0, 0.0, -1.0)) / 1.2);
        vec4 tap = i == 2 ? centre : sampleLens(source + step * st, uvScale, aaScale);
        premultiplied += tap.rgb * w;
        coverage3 += vec3(tap.a) * w;
      }
      const vec3 inverseWeights = vec3(0.57142857, 0.4, 0.57142857);
      premultiplied *= inverseWeights;
      coverage3 *= inverseWeights;
      // A light lens fills the missing channels with its own colour (a dark glyph fringes cyan and
      // orange, not grey); a dark one keeps them translucent over the glass.
      float fill = smoothstep(0.25, 0.65, dot(uBackdrop, vec3(0.2126, 0.7152, 0.0722)));
      float most = max(coverage3.r, max(coverage3.g, coverage3.b));
      float mean = (coverage3.r + coverage3.g + coverage3.b) / 3.0;
      colour = vec4(min(premultiplied + (vec3(most) - coverage3) * uBackdrop * fill, vec3(1.0)), mix(mean, most, fill));
    }
    fragColor = colour * coverage;
  }
}
