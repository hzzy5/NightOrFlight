import { SKY_GLSL } from './atmosphere'
import { NOISE_SIZE } from './noise3d'
import { HALF_FOV_TAN } from './view'

const T = HALF_FOV_TAN.toFixed(5)
/** Drift of the clouds in metres per second */
const WIND = 'vec2(9.0, 3.0)'

/**
 * Ray-marched cumulus layer: density from tiling 3D noise, light marched towards the sun.
 * One picture is computed strip by strip over many frames, see `Clouds`.
 */
export const CLOUD_FRAGMENT = `
uniform vec2 uResolution;
uniform vec2 uX;           // left edge and width of the canvas in image-plane units
uniform vec2 uY;           // lower edge and height
uniform float uTime;
uniform float uNight;
uniform vec3 uSun;
uniform sampler3D uNoise;  // r: billows, g: detail
out vec4 outColor;
${SKY_GLSL}
const float BASE = 1300.0, TOP = 2650.0;

/** Rounds off the linear steps between the texels of the small noise volume. */
vec4 smoothNoise(vec3 p) {
  const float N = ${NOISE_SIZE}.0;
  vec3 q = p * N + 0.5, i = floor(q), f = q - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return texture(uNoise, (i + f - 0.5) / N);
}

float density(vec3 p, bool fine) {
  float h = (p.z - BASE) / (TOP - BASE);
  if (h < 0.0 || h > 1.0) return 0.0;
  vec3 q = p + vec3(uTime * ${WIND}, 0.0);
  float cover = smoothNoise(vec3(q.xy / 21000.0, 0.31)).r;
  float shape = smoothNoise(q / vec3(6200.0, 6200.0, 4600.0)).r;
  // Flat base, rounded top
  float profile = smoothstep(0.0, 0.10, h) * smoothstep(1.0, 0.35, h);
  float d = (shape * 0.72 + cover * 0.55) * profile - mix(0.712, 0.685, uNight);
  if (fine && d > -0.02 && d < 0.30) {
    // Cauliflower edges: billows in three sizes eat into the soft shape
    float puffs = smoothNoise(q / 1500.0).g * 0.55 + smoothNoise(q / 610.0 + 0.37).g * 0.30 + smoothNoise(q / 260.0 + 0.71).g * 0.15;
    d -= (1.0 - puffs) * mix(0.25, 0.19, uNight) * (1.0 - smoothstep(0.10, 0.30, d));
  } else if (!fine) d -= 0.075 * (1.0 - uNight);
  return clamp(d * mix(8.5, 3.4, uNight), 0.0, 1.0);
}

void main() {
  vec2 p = vec2(uX.x + gl_FragCoord.x / uResolution.x * uX.y, uY.x + gl_FragCoord.y / uResolution.y * uY.y);
  if (p.y < 0.012) { outColor = vec4(0.0); return; }
  vec3 ray = normalize(vec3(p.x * ${T}, 1.0, p.y * ${T}));
  float t0 = BASE / ray.z, t1 = min(TOP / ray.z, 46000.0);
  if (t0 > 44000.0) { outColor = vec4(0.0); return; }
  const int STEPS = 88;
  float dt = (t1 - t0) / float(STEPS);
  float jitter = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  float mu = dot(ray, uSun);
  // Forward scattering makes the silver lining, a weaker backward lobe fills the rest
  float phase = 0.62 * (1.0 - 0.42) / pow(1.42 - 1.18 * mu, 1.5) + mix(0.42, 0.30, uNight);
  vec3 sunLight = mix(vec3(1.0, 0.95, 0.86) * 1.30, vec3(0.42, 0.52, 0.84) * 0.46, uNight);
  vec3 skyLight = mix(vec3(0.80, 0.87, 0.97), vec3(0.055, 0.080, 0.180), uNight);
  vec3 cityLight = vec3(0.30, 0.14, 0.22) * uNight * smoothstep(-0.8, 0.5, p.x);

  float through = 1.0;
  vec3 light = vec3(0.0);
  float mean = 0.0;
  for (int i = 0; i < STEPS && through > 0.02; i++) {
    float t = t0 + (float(i) + jitter) * dt;
    vec3 q = ray * t;
    float d = density(q, true);
    if (d < 0.01) continue;
    float shade = 0.0;
    for (int j = 1; j <= 5; j++) shade += density(q + uSun * float(j * j) * 38.0, false) * float(2 * j - 1);
    float direct = exp(-shade * mix(0.34, 0.50, uNight)) + mix(0.34, 0.22, uNight) * exp(-shade * mix(0.08, 0.12, uNight));
    float powder = 1.0 - mix(0.45, 0.60, uNight) * exp(-d * 5.0);
    float h = (q.z - BASE) / (TOP - BASE);
    vec3 c = sunLight * direct * phase * powder + skyLight * (mix(0.70, 0.50, uNight) + mix(0.36, 0.62, uNight) * h) + cityLight * (1.0 - h) * 0.55;
    float a = 1.0 - exp(-d * min(dt, 420.0) * mix(0.0068, 0.0052, uNight));
    light += through * a * c;
    mean += through * a * t;
    through *= 1.0 - a;
  }
  float alpha = 1.0 - through;
  if (alpha > 0.001) {
    // Far clouds dissolve into the haze
    float haze = 1.0 - exp(-(mean / alpha) / mix(24000.0, 19000.0, uNight));
    light = mix(light, skyColor(p) * alpha, haze);
    float fade = smoothstep(0.012, 0.10, p.y);
    light *= fade; alpha *= fade;
  }
  outColor = vec4(min(light, vec3(alpha)), alpha);
}
`

/**
 * Shows the state between two finished pictures. Both are moved along with the wind first, so the
 * sky drifts evenly although a new picture arrives only every few seconds. Adds volumetric light:
 * shafts where the sun or moon shines past the clouds, and bloom around it.
 */
export const SKY_LIGHT_FRAGMENT = `
uniform vec2 uResolution;
uniform vec2 uX;
uniform vec2 uY;
uniform vec2 uSunPoint;
uniform float uNight;
uniform float uMix;        // 0 = first picture, 1 = second
uniform float uInterval;   // seconds between them
uniform vec2 uTexel;
uniform sampler2D uFirst;
uniform sampler2D uSecond;
out vec4 outColor;

/** Where the cloud seen at p was, or will be, dt seconds away. */
vec2 drift(vec2 uv, float dt) {
  vec2 p = vec2(uX.x, uY.x) + uv * vec2(uX.y, uY.y);
  if (p.y < 0.02) return uv;
  vec3 q = vec3(p.x * ${T}, 1.0, p.y * ${T});
  q *= 1800.0 / q.z;
  q.xy -= ${WIND} * dt;
  vec2 moved = vec2(q.x, q.z) / (q.y * ${T});
  return (moved - vec2(uX.x, uY.x)) / vec2(uX.y, uY.y);
}
/** Four taps blur away the grain of the ray marcher. */
vec4 soft(sampler2D image, vec2 uv) {
  vec2 d = uTexel * 0.75;
  return 0.25 * (texture(image, uv + d * vec2(1.0, 0.4)) + texture(image, uv + d * vec2(-0.4, 1.0))
    + texture(image, uv + d * vec2(-1.0, -0.4)) + texture(image, uv + d * vec2(0.4, -1.0)));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec4 clouds = mix(soft(uFirst, drift(uv, uMix * uInterval)), soft(uSecond, drift(uv, (uMix - 1.0) * uInterval)), uMix);
  vec2 sun = (uSunPoint - vec2(uX.x, uY.x)) / vec2(uX.y, uY.y);
  float d = length((uv - sun) * vec2(uX.y, uY.y));
  float reach = exp(-d * mix(2.6, 3.4, uNight));
  float shafts = 0.0;
  if (reach > 0.02) {
    float open = 0.0, weight = 0.0, w = 1.0;
    for (int i = 0; i < 14; i++) {
      vec2 q = clamp(mix(uv, sun, (float(i) + 0.5) / 14.0), 0.0, 1.0);
      open += w * (1.0 - mix(textureLod(uFirst, q, 3.5).a, textureLod(uSecond, q, 3.5).a, uMix));
      weight += w; w *= 0.93;
    }
    shafts = pow(open / weight, 2.2) * reach * mix(0.15, 0.10, uNight);
  }
  float bloom = exp(-d * 17.0) * mix(0.42, 0.20, uNight) * (1.0 - clouds.a * 0.7);
  vec3 tint = mix(vec3(1.0, 0.92, 0.72), vec3(0.62, 0.74, 1.0), uNight);
  vec3 add = tint * (shafts + bloom);
  // Breaks up colour steps in the smooth parts of the sky
  add += (fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584)))) - 0.5) / 255.0 * step(0.004, shafts + bloom);
  float a = clouds.a + max(max(add.r, add.g), add.b) * 0.35 * (1.0 - clouds.a);
  outColor = vec4(clamp(clouds.rgb + add * (1.0 - clouds.a * 0.55), 0.0, 1.0), min(1.0, a));
}
`
