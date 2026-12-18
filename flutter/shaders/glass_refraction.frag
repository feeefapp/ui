// Regular material adapted from liquid_glass_renderer 1.0.0-dev.2.
// Copyright 2025 Tim Lehmann for whynotmake.it. See licenses/liquid_glass_renderer.txt.
// The selection pill's lens (pillLens) ported from liquid_glass_widgets' native lens.
// Copyright (c) Sebastian Degenaar. See licenses/liquid_glass_widgets.txt.
#version 460 core
#include <flutter/runtime_effect.glsl>

precision highp float;

// Set by the engine: the size of the filter input (physical px).
uniform vec2 uSize;
// Where the glass's local (0, 0) lies in the input, physical px, and the device pixel ratio.
uniform vec2 uOrigin;
uniform float uDpr;
// Bend: bezel width and largest shift (logical px, already scaled to the cluster's size).
uniform float uBezel;
uniform float uShift;
uniform float uCount;
// Up to six shapes: x, y, width, height (logical px), corner radius, blend width against the
// shapes before it (glass/geometry.dart mergeWidth).
uniform vec4 uRect0;
uniform vec4 uRect1;
uniform vec4 uRect2;
uniform vec4 uRect3;
uniform vec4 uRect4;
uniform vec4 uRect5;
uniform vec4 uRadiusA;
uniform vec4 uRadiusB;
uniform vec4 uBlendA;
uniform vec4 uBlendB;
// Toward the light (unit, y down) and the edge terms k1, k3.
uniform vec2 uLight;
uniform vec2 uEdge;
// 0: container glass (the bezel profile above). 1, 2 or 3: a control lens over the first shape, a
// pill (segmented control, tab bar), a slider thumb or a switch thumb; uBezel and the edge terms are
// unused. A pill bends by UIKit's lens (uPillLens, uPillSplit: glass/refraction.dart LensOptics). A
// thumb by glass/refraction.dart lensBend eased in by uShift (0 … 1); the slider thumb also softens
// its band (lensSoftBlur, lensSoftWeight) and the switch thumb zooms its middle out
// (lensSwitchZoomX/Y).
uniform float uLens;
// Nonzero transmission selects the regular face. Emission is premultiplied.
uniform vec3 uFace; // transmission, luminance lift, chroma gain
uniform vec3 uEmission;
uniform float uRegularity;
uniform vec2 uGlint; // strength, width in logical px
// A pill lens's backdrop warp (logical px, glass/refraction.dart lensBackdropInset): the band, the
// ring's depth, how far inside the rim the ring reads, the lift; its split: how far the spectrum's
// ends sit (px, × lift), the band it covers; and how far inside the rim the band reads at the rim
// and at its inner edge.
uniform vec4 uPillLens;
uniform vec2 uPillSplit;
uniform vec2 uPillInsets;

uniform sampler2D uTexture;

out vec4 fragColor;

// Distance, outward unit normal and half the shorter side. Straight edges and
// circles take no powers. Blending these samples gives the optical normal and
// the local control size in the same pass as the distance.
vec4 boxField(vec2 p, vec4 rect, float radius) {
  vec2 hs = rect.zw * 0.5;
  float halfSide = min(hs.x, hs.y);
  float r = clamp(radius, 0.0, max(halfSide, 0.0));
  vec2 delta = p - (rect.xy + hs);
  vec2 q = abs(delta) - hs + r;
  float hi = max(q.x, q.y);
  float lo = min(q.x, q.y);
  vec2 n = q.x > q.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  if (lo <= 0.0) return vec4(hi - r, sign(delta) * n, halfSide);
  float smoothing = 1.0 - smoothstep(0.75, 1.0, r / max(halfSide, 1e-5));
  if (smoothing == 0.0) return vec4(length(q) - r, sign(delta) * normalize(q), halfSide);
  float exponent = exp2(1.0 + smoothing * 0.5);
  float ratio = lo / hi;
  float power = pow(ratio, exponent);
  float norm = hi * pow(1.0 + power, 1.0 / exponent);
  vec2 direction = n + (1.0 - n) * (power / ratio);
  return vec4(norm - r, sign(delta) * normalize(direction), halfSide);
}

float boxDistance(vec2 p, vec4 rect, float radius) {
  return boxField(p, rect, radius).x;
}

vec4 shapeAt(int i, vec2 p) {
  if (i == 0) return boxField(p, uRect0, uRadiusA.x);
  if (i == 1) return boxField(p, uRect1, uRadiusA.y);
  if (i == 2) return boxField(p, uRect2, uRadiusA.z);
  if (i == 3) return boxField(p, uRect3, uRadiusA.w);
  if (i == 4) return boxField(p, uRect4, uRadiusB.x);
  return boxField(p, uRect5, uRadiusB.y);
}

float blendAt(int i) {
  if (i == 1) return uBlendA.y;
  if (i == 2) return uBlendA.z;
  if (i == 3) return uBlendA.w;
  if (i == 4) return uBlendB.x;
  if (i == 5) return uBlendB.y;
  return 0.0;
}

vec4 unionField(vec2 p) {
  vec4 field = shapeAt(0, p);
  for (int i = 1; i < 6; i++) {
    if (float(i) >= uCount) break;
    vec4 next = shapeAt(i, p);
    float k = blendAt(i);
    if (k <= 0.0) {
      if (next.x < field.x) field = next;
    } else {
      float share = clamp(0.5 + 0.5 * (field.x - next.x) / k, 0.0, 1.0);
      field = mix(field, next, share);
      field.x -= k * share * (1.0 - share);
    }
  }
  return field;
}

// A thumb's bend (px, positive inward) at depth d px: glass/refraction.dart lensBend. The slider
// thumb's measured profile; the switch thumb's measured lip at 0.67.
float lensBend(float kind, float d) {
  if (kind > 1.5 && kind < 2.5) {
    if (d <= 1.0) return 7.1;
    float t = 1.0 - (d - 1.0) / 6.5;
    return t > 0.0 ? 7.1 * pow(t, 2.2) : 0.0;
  }
  const float scale = 0.67;
  if (d < 0.6) return scale * 6.0 * (1.0 - d / 0.6);
  if (d < 5.0) return -scale * 4.3 * min(1.0, (d - 0.6) / (5.0 - 1.0 - 0.6));
  return -scale * 4.3 * exp(-(d - 5.0) / 10.5);
}

// The colour split along the rim at depth d px of a lens whose shorter side is `minor` px:
// glass/refraction.dart lensSplit.
float lensSplit(float d, float minor) {
  float f = minor / 43.3;
  float x = d / (4.0 * f);
  return 1.9 * f * exp(-x * x);
}

vec4 sampleAt(vec2 frag) {
  // No per-backend flip. A flip under IMPELLER_TARGET_OPENGLES mirrored the screen into bars near
  // an edge on Android's GLES path (Android emulator, Flutter 3.50); upright there and on Metal.
  // Vulkan is not checked on a device yet.
  vec2 uv = frag / uSize;
  return texture(uTexture, clamp(uv, vec2(0.0), vec2(1.0)));
}

// The backdrop blurred (standard deviation `sigma`, physical px) around `frag`: 13 taps on a
// diamond (|i| + |j| <= 2) spaced 1.2 sigma apart, weights exp(-(i² + j²) / 2) — about a Gaussian
// of `sigma`.
vec4 blurredAt(vec2 frag, float sigma) {
  float s = 1.2 * sigma;
  vec4 sum = sampleAt(frag);
  float total = 1.0;
  const float w1 = 0.60653066; // exp(-0.5)
  const float wd = 0.36787944; // exp(-1)
  const float w2 = 0.13533528; // exp(-2)
  sum += w1 * (sampleAt(frag + vec2(s, 0.0)) + sampleAt(frag - vec2(s, 0.0)) +
    sampleAt(frag + vec2(0.0, s)) + sampleAt(frag - vec2(0.0, s)));
  sum += wd * (sampleAt(frag + vec2(s, s)) + sampleAt(frag + vec2(-s, s)) +
    sampleAt(frag + vec2(s, -s)) + sampleAt(frag - vec2(s, s)));
  sum += w2 * (sampleAt(frag + vec2(2.0 * s, 0.0)) + sampleAt(frag - vec2(2.0 * s, 0.0)) +
    sampleAt(frag + vec2(0.0, 2.0 * s)) + sampleAt(frag - vec2(0.0, 2.0 * s)));
  total += 4.0 * (w1 + wd + w2);
  return sum / total;
}

// A point `c` (from the pill's centre) pulled back inside its capsule, 1 px in.
vec2 pillInside(vec2 c, vec2 seg, float inner) {
  vec2 spine = clamp(c, -seg, seg);
  vec2 delta = c - spine;
  float far = length(delta);
  return far > inner ? spine + delta * (inner / far) : c;
}

// The backdrop warp's raw shift at `c` (from the pill's centre): along the capsule's normal by the
// pull (glass/refraction.dart lensBackdropPull: the band reads uPillLens.z px inside the rim at
// uPillLens.y px in, deeper along a parabola to uPillInsets.x at the rim and uPillInsets.y at the
// band's inner edge uPillLens.x px in, then fading evenly to nothing at the centre line: one
// surface from rim to middle, its middle evenly zoomed out, no seam), the sample kept inside the capsule grown by
// pillReach. `w` is 0 outside the pill.
vec2 pillShift(vec2 c, vec2 hs, float r, vec2 seg, float inner, out float w) {
  vec2 q = abs(c) - hs + r;
  float sd = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  w = sd < 0.0 ? 1.0 : 0.0;
  vec2 s = vec2(c.x >= 0.0 ? 1.0 : -1.0, c.y >= 0.0 ? 1.0 : -1.0);
  vec2 rim = q.x > 0.0 && q.y > 0.0 ? normalize(q) * s : (q.x > q.y ? vec2(s.x, 0.0) : vec2(0.0, s.y));
  float d = max(-sd, 0.0);
  float ring = uPillLens.y;
  float band = max(uPillLens.x, ring + 1e-3);
  float t = d < ring ? (ring - d) / max(ring, 1e-3) : (d - ring) / (band - ring);
  float inset = uPillLens.z + ((d < ring ? uPillInsets.x : uPillInsets.y) - uPillLens.z) * t * t;
  float mid = max(min(hs.x, hs.y), band + 1.0);
  float u = clamp((d - band) / (mid - band), 0.0, 1.0);
  float pull = d < band ? d - inset : (band - uPillInsets.y) * (1.0 - u);
  return pillInside(c + rim * (pull * uPillLens.w), seg, inner) - c;
}

// How much (px) the backdrop warp's field is smoothed across the lens (the web kit's
// LENS_BACKDROP_SMOOTH): the page pulled into the rim band runs out at the corners in a long curve
// instead of a hard step.
const float pillSmooth = 0.3;

// How far (px) past its edge the lens reads the backdrop (the web kit's LENS_BACKDROP_REACH): the rim
// band mirrors the page around the lens.
const float pillReach = 4.0;

// The rim band blurred (the web kit's LENS_BAND_SOFT): by pillBandBlur px at the rim, fading to
// sharp pillBandDepth px in, so the band reads soft and milky.
const float pillBandBlur = 0.3;
const float pillBandDepth = 5.0;

// The selection pill's lens, UIKit's (glass/refraction.dart LensOptics): the backdrop warp
// (pillShift), smoothed by pillSmooth over the pill (13 taps, as blurredAt) and kept inside the
// capsule again; across the rim band a pastel spectrum along the position's normalised (y, x), red
// uPillSplit.x px one way through yellow and cyan to blue as far the other (lensBackdropSpectrum,
// five taps), none past the band's inner contour. No colour change: the lens's material is painted over it.
vec4 pillLens(vec2 frag, vec2 p) {
  vec2 hs = max(uRect0.zw * 0.5, vec2(0.5));
  float r = clamp(uRadiusA.x, 0.0, min(hs.x, hs.y));
  vec2 c = p - (uRect0.xy + hs);
  vec2 q = abs(c) - hs + r;
  float sd = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  if (sd >= 0.0) return sampleAt(frag);
  float d = -sd;
  vec2 seg = hs - r;
  float inner = max(r - 1.0, 0.5) + pillReach;
  vec2 centre = uRect0.xy + hs;
  vec2 shift = vec2(0.0);
  float total = 0.0;
  float inPill;
  float s1 = pillSmooth;
  for (int k = 0; k < 13; k++) {
    vec2 o = k == 0 ? vec2(0.0)
      : k < 5 ? vec2(k == 1 ? s1 : k == 2 ? -s1 : 0.0, k == 3 ? s1 : k == 4 ? -s1 : 0.0)
      : k < 9 ? vec2(k == 5 || k == 7 ? s1 : -s1, k < 7 ? s1 : -s1)
      : vec2(k == 9 ? 2.0 * s1 : k == 10 ? -2.0 * s1 : 0.0, k == 11 ? 2.0 * s1 : k == 12 ? -2.0 * s1 : 0.0);
    float g = k == 0 ? 1.0 : k < 5 ? 0.60653066 : k < 9 ? 0.36787944 : 0.13533528;
    vec2 at = pillShift(c + o, hs, r, seg, inner, inPill);
    shift += at * g * inPill;
    total += g * inPill;
  }
  vec2 point = pillInside(c + shift / max(total, 1e-6), seg, inner);
  float amount = uPillSplit.x * (1.0 - smoothstep(uPillSplit.y - 0.5, uPillSplit.y + 0.5, d));
  vec2 rel = c / hs;
  vec2 dir = vec2(rel.y, rel.x);
  float dl = length(dir);
  dir = dl > 1e-4 ? dir / dl : vec2(0.0);
  vec2 step = dir * amount;
  float band = 1.0 - smoothstep(0.0, pillBandDepth, d);
  vec3 sum = vec3(0.0);
  float alpha = 0.0;
  // Five taps (lensBackdropSpectrum): red at -1, yellow at -0.6, the whole stripe at 0, cyan at
  // 0.6, blue at 1.
  for (int i = 0; i < 5; i++) {
    float at = i == 0 ? -1.0 : i == 1 ? -0.6 : i == 2 ? 0.0 : i == 3 ? 0.6 : 1.0;
    if (amount <= 0.01 && i != 2) continue;
    vec2 tap = pillInside(point + step * at, seg, inner);
    vec2 at2 = (centre + tap) * uDpr + uOrigin;
    vec4 colour = band > 0.01 ? mix(sampleAt(at2), blurredAt(at2, pillBandBlur * uDpr), band) : sampleAt(at2);
    if (amount <= 0.01) return colour;
    sum += colour.rgb * (i == 0 ? vec3(0.35, 0.05, 0.0) : i == 1 ? vec3(0.15, 0.15, 0.0)
      : i == 2 ? vec3(0.5, 0.6, 0.5) : i == 3 ? vec3(0.0, 0.15, 0.15) : vec3(0.0, 0.05, 0.35));
    if (i == 2) alpha = colour.a;
  }
  return vec4(sum, alpha);
}

// A thumb lens: the bend along the outline's normal (the switch's leaning away from the centre, its
// middle zoomed out, red and blue split along its rim (lensSplit) as a continuous spectrum). The
// slider thumb's band mixes in the backdrop blurred, then bent (blurring after the bend would soften
// nothing: the band magnifies). No colour change: the lens's material is painted over it.
vec4 lens(vec2 frag, vec2 p) {
  float d = boxDistance(p, uRect0, uRadiusA.x);
  if (d >= 0.0 || uShift <= 0.0) return sampleAt(frag);
  bool thumb = uLens < 2.5;
  bool switchThumb = uLens > 2.5;
  vec2 hs = uRect0.zw * 0.5;
  vec2 fromCentre = p - (uRect0.xy + hs);
  // The switch shows the backdrop further out the further from its centre (lensSwitchZoomX/Y).
  vec2 shift = switchThumb ? fromCentre * vec2(0.04, 0.0) : vec2(0.0);
  vec2 e = vec2(0.5, 0.0);
  vec2 n = vec2(
    boxDistance(p + e.xy, uRect0, uRadiusA.x) - boxDistance(p - e.xy, uRect0, uRadiusA.x),
    boxDistance(p + e.yx, uRect0, uRadiusA.x) - boxDistance(p - e.yx, uRect0, uRadiusA.x)
  );
  float len = length(n);
  vec2 along = vec2(0.0);
  float split = 0.0;
  // A small lens can't bend further than half its shorter side.
  float limit = min(hs.x, hs.y);
  if (len > 1e-5) {
    vec2 normal = n / len;
    vec2 dir = normal;
    if (!thumb) dir += 1.5 * fromCentre / max(hs, vec2(1e-5));
    float dirLen = length(dir);
    if (dirLen > 1e-5) {
      float bend = clamp(lensBend(uLens, -d), -limit, limit);
      shift += -dir / dirLen * bend;
    }
    if (!thumb) {
      // The outline's normal turned a quarter: along the top, red samples to the left.
      along = vec2(normal.y, -normal.x);
      split = lensSplit(-d, 2.0 * limit);
    }
  }
  vec2 offset = shift * uShift * uDpr;
  vec4 sharp = sampleAt(frag + offset);
  vec4 bent = sharp;
  if (split > 0.01) {
    // A continuous spectrum, as iOS shows (orange, yellow, cyan between): five samples from the
    // red end (+split) to the blue end (-split) along the rim, each channel weighting its own end.
    vec2 s = along * split * uShift * uDpr;
    vec4 a = sampleAt(frag + offset + s);
    vec4 b = sampleAt(frag + offset + 0.5 * s);
    vec4 c = sampleAt(frag + offset - 0.5 * s);
    vec4 e = sampleAt(frag + offset - s);
    float red = 0.5 * a.r + 0.35 * b.r + 0.15 * sharp.r;
    float green = 0.25 * b.g + 0.5 * sharp.g + 0.25 * c.g;
    float blue = 0.15 * sharp.b + 0.35 * c.b + 0.5 * e.b;
    bent = vec4(red, green, blue, sharp.a);
  } else if (thumb) {
    // lensSoftWeight: 1 at the rim to 0 at lensThumbSoft (5 px) deep; blur lensSoftBlur (2 px).
    float soft = max(0.0, 1.0 + d / 5.0);
    if (soft > 0.0) bent = mix(sharp, blurredAt(frag + offset, 2.0 * uDpr), soft);
  }
  return bent;
}

vec4 containerGlass(vec2 frag, vec2 p) {
  vec4 field = unionField(p);
  float d = field.x;
  float bevel = uBezel, shift = uShift;
  if (uFace.x > 0.0) {
    float clearScale = min(1.0, field.w / 20.0);
    bevel = mix(20.0 * clearScale, min(20.0, field.w / 2.0), uRegularity);
    shift *= mix(50.0 * clearScale, min(60.0, field.w), uRegularity);
  }
  vec2 offset = vec2(0.0);
  float edge = 0.0;
  float glint = 0.0;
  float shade = 0.0;
  if (d < 0.0 && -d < max(max(bevel, 1.0), uFace.x > 0.0 ? max(22.0, 4.0 * uGlint.y) : 0.0)) {
    vec2 n = field.yz;
    float len = length(n);
    if (len > 1e-5) {
      float t = min(1.0, -d / max(bevel, 1e-5));
      float shoulder = 1.0 - t;
      float bend = (1.0 - sqrt(1.0 - shoulder * shoulder)) * shift * sqrt(min(len, 1.0));
      offset = -n / len * bend * uDpr;
      // Edge mask: 1 px wide, (1 - depth^3), 0.2 + 0.8 |cos a| against the light axis.
      float depth = -d;
      if (uFace.x > 0.0 && uGlint.y > 0.0 && depth < 4.0 * uGlint.y) {
        float tangency = abs(dot(n / len, vec2(-uLight.y, uLight.x)));
        float z = depth / uGlint.y;
        float profile = max(0.0, 1.0 - z) + 0.21 * max(0.0, 1.0 - z * 0.25);
        glint = clamp(0.1512 * uGlint.x * (1.0 - tangency) * profile, 0.0, 1.0);
      }
      if (uFace.x > 0.0 && uRegularity > 0.0) {
        float facing = dot(n / len, uLight);
        float castOffset = 6.0 * facing;
        float lead = castOffset > 0.0 ? smoothstep(0.0, 2.0 * castOffset, depth) : 1.0;
        shade = 0.036 * uRegularity * lead * (1.0 - smoothstep(0.0, 16.0, depth - castOffset))
            * (0.5 + 0.5 * smoothstep(-1.0, 1.0, facing));
      }
      if (uFace.x <= 0.0 && depth < 1.0) {
        float c = abs(dot(n / len, uLight));
        edge = (1.0 - depth * depth * depth) * (0.2 + 0.8 * min(c, 1.0));
      }
    }
  }
  vec4 colour = sampleAt(frag + offset);
  if (uFace.x > 0.0) {
    const vec3 luma = vec3(0.2126, 0.7152, 0.0722);
    vec3 rgb = colour.rgb / max(colour.a, 1e-5);
    float y = dot(rgb, luma);
    vec3 transmitted = uFace.x * y * (1.0 + uFace.y * (1.0 - y)) + uFace.z * (rgb - y);
    vec3 face = max(vec3(0.0), clamp(uEmission + transmitted, 0.0, 1.0) - shade * transmitted);
    vec3 target = vec3(mix(2.34, 1.6, uRegularity)) + 3.58 * (1.0 - uRegularity) * face
        + mix(0.78, 2.85, uRegularity) * (face - dot(face, luma));
    return vec4(clamp(mix(face, target, glint), 0.0, 1.0) * colour.a, colour.a);
  }
  // Premultiplied: the backdrop is opaque inside the glass, so treat rgb as straight colour.
  vec3 x = colour.rgb;
  colour.rgb = clamp(x + uEdge.x * x * edge + uEdge.y * edge * colour.a, vec3(0.0), vec3(colour.a));
  return colour;
}

void main() {
  vec2 frag = FlutterFragCoord().xy;
  vec2 p = (frag - uOrigin) / uDpr;
  if (uLens > 0.5 && uLens < 1.5) {
    fragColor = pillLens(frag, p);
  } else if (uLens > 0.5) {
    fragColor = lens(frag, p);
  } else {
    fragColor = containerGlass(frag, p);
  }
}
