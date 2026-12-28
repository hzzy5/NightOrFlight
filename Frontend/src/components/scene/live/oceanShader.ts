import { SKY_GLSL } from './atmosphere'
import { FLEET } from './boats'
import { CAMERA_HEIGHT, COAST_ASPECT, HALF_FOV_TAN, HORIZON } from './view'

const f = (value: number) => value.toFixed(5)

/** Ray-traced water: hit the waves, mirror the skyline, look down to the reef. */
export const OCEAN_FRAGMENT = `
uniform vec2 uResolution;
uniform float uDepth;      // height of the canvas in image-plane units
uniform float uTime;
uniform float uNight;
uniform vec3 uSun;
uniform vec4 uShadow;      // plane: across, distance, wingspan in metres, strength
uniform vec4 uBoats[${FLEET.length}];   // across, distance, signed hull length, speed
uniform sampler2D uWaves;  // height, slope x, slope y, foam
uniform sampler2D uCoast;
out vec4 outColor;
${SKY_GLSL}
const float T = ${f(HALF_FOV_TAN)};
const vec3 EYE = vec3(0.0, 0.0, ${f(CAMERA_HEIGHT)});
const mat2 TURN = mat2(0.80, 0.60, -0.60, 0.80);

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), u = fract(p); u = u * u * (3.0 - 2.0 * u);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * noise(p); p = TURN * p * 2.03; a *= 0.5; } return s; }

float shore(float x) { return 1320.0 + max(0.0, -150.0 - x) * 3.0 + 26.0 * sin(x / 95.0) + 9.0 * sin(x / 31.0); }

/** Two layers of the same patch at different scales hide the repetition. */
vec3 waves(vec2 p, float calm) {
  vec4 a = texture(uWaves, p / 512.0);
  vec4 b = texture(uWaves, TURN * p / 151.0 + 0.37);
  vec2 slopeB = b.yz * TURN;
  return vec3(a.x + b.x * 0.16, a.yz + slopeB * 0.54) * calm;
}

/** Colour of the coast picture (premultiplied) or the sky behind it. */
vec3 mirror(vec3 from, vec3 dir, float blur) {
  dir.z = max(dir.z, 0.002);
  dir.y = max(dir.y, 0.05);
  float wall = min(shore(from.x) + 120.0, 2700.0);
  vec3 hit = from + dir * max(0.0, wall - from.y) / dir.y;
  vec2 p = vec2(hit.x, hit.z - EYE.z) / (hit.y * T);
  vec2 uv = vec2(p.x * 0.5 + 0.5, p.y / ${f(2 * COAST_ASPECT)} + ${f(HORIZON)});
  vec4 coast = uv.y < 1.0 && abs(p.x) < 1.0 ? textureLod(uCoast, vec2(uv.x, 1.0 - uv.y), blur) : vec4(0.0);
  vec3 sky = skyColor(vec2(dir.x, dir.z) / (dir.y * T));
  return coast.rgb + sky * (1.0 - coast.a);
}

/** Sand, coral heads and light nets on the sea floor. */
vec3 reef(vec2 p, float depth) {
  float patches = smoothstep(0.46, 0.62, fbm(p / 46.0));
  float heads = fbm(p / 7.0 + 11.0);
  vec3 sand = mix(vec3(0.80, 0.72, 0.54), vec3(0.93, 0.87, 0.70), noise(p / 5.0));
  vec3 coral = mix(vec3(0.16, 0.22, 0.17), vec3(0.62, 0.30, 0.24), smoothstep(0.38, 0.68, heads));
  coral = mix(coral, vec3(0.72, 0.58, 0.22), smoothstep(0.62, 0.78, noise(p / 3.1 + 4.0)));
  vec2 q = p / 5.5;
  float c = abs(noise(q + uTime * 0.55) - noise(TURN * q * 1.2 - uTime * 0.48));
  float caustics = pow(1.0 - min(1.0, c * 2.6), 7.0) * exp(-depth * 0.10);
  return mix(sand, coral, patches) * (0.72 + 1.0 * caustics);
}

float capsule(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - mix(ra, rb, h);
}

/** Soft silhouette of the plane from above, nose to the right; 1 = fully shaded. */
float planeShadow(vec2 p, vec2 slope) {
  // Every wave shifts the edge a little, as on real water
  vec2 q = (p - uShadow.xy + slope * vec2(5.0, 9.0)) / uShadow.z;
  // Stretched in depth: seen this flat, the true outline would be a mere line
  q.y *= 0.34;
  q.y = abs(q.y);
  float d = capsule(q, vec2(-0.44, 0.0), vec2(0.48, 0.0), 0.028, 0.052);
  d = min(d, capsule(q, vec2(0.10, 0.0), vec2(-0.12, 0.50), 0.075, 0.018));
  d = min(d, capsule(q, vec2(-0.40, 0.0), vec2(-0.49, 0.17), 0.038, 0.014));
  return uShadow.w * smoothstep(0.045, -0.03, d);
}

/** Foam (x) and shade (y) that the boats leave on the water. */
vec2 wakes(vec2 p) {
  float foam = 0.0, shade = 0.0;
  for (int i = 0; i < ${FLEET.length}; i++) {
    vec4 b = uBoats[i];
    float size = abs(b.z);
    vec2 q = vec2((b.x - p.x) * sign(b.z), (p.y - b.y) * 0.34) / size;   // x counts backwards from the middle
    float reach = 1.2 + b.w * 0.55;
    if (q.x < -0.8 || q.x > reach + 0.6 || abs(q.y) > 1.6) continue;
    float a = max(q.x + 0.42, 0.0);
    float fade = exp(-a * 1.9 / reach) * smoothstep(0.0, 0.10, q.x + 0.50);
    float arm = 0.05 + a * 0.24;
    float wave = exp(-pow((abs(q.y) - arm) / (0.035 + a * 0.035), 2.0));
    float churn = exp(-pow(q.y / (0.07 + a * 0.05), 2.0)) * smoothstep(0.38, 0.52, q.x);
    float broken = 0.35 + 0.9 * noise(p * vec2(0.35, 0.9) + float(i) * 9.0);
    foam += (wave * 0.55 + churn * 0.95) * fade * broken * min(1.0, 0.45 + b.w * 0.09);
    shade += smoothstep(0.62, 0.42, abs(q.x)) * exp(-pow((q.y + 0.10) / 0.16, 2.0));
  }
  return vec2(foam, min(shade, 1.0));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = vec2(uv.x * 2.0 - 1.0, (uv.y - 1.0) * uDepth);
  vec3 ray = normalize(vec3(p.x * T, 1.0, min(p.y, -0.0006) * T));

  // March through the layer that contains the waves, then refine the crossing
  const float TOP = 6.5;
  float near = (EYE.z - TOP) / -ray.z, far = min((EYE.z + TOP) / -ray.z, 30000.0), t = near, before = near;
  bool found = false;
  for (int i = 0; i < 26; i++) {
    t = mix(near, far, (float(i) + 0.5) / 26.0);
    vec3 q = EYE + ray * t;
    if (q.z < waves(q.xy, exp(-t / 5200.0)).x) { found = true; break; }
    before = t;
  }
  if (!found) before = t = (EYE.z) / -ray.z;
  for (int i = 0; i < 5 && found; i++) {
    float mid = 0.5 * (before + t);
    vec3 q = EYE + ray * mid;
    if (q.z < waves(q.xy, exp(-mid / 5200.0)).x) t = mid; else before = mid;
  }

  vec3 hit = EYE + ray * t;
  float beach = shore(hit.x) - hit.y;
  float calm = exp(-t / 5200.0) * smoothstep(-10.0, 170.0, beach);
  vec3 w = waves(hit.xy, calm);
  vec2 ripple = (vec2(noise(hit.xy * 0.42 + uTime * 0.9), noise(hit.yx * 0.40 - uTime * 0.8)) - 0.5) * 0.22 * exp(-t / 900.0);
  vec3 n = normalize(vec3(-w.yz * 1.25 - ripple, 1.0));
  // Far away one pixel covers many waves: flatten them and blur the mirror image instead
  n = normalize(mix(n, vec3(0.0, 0.0, 1.0), smoothstep(600.0, 5200.0, t) * 0.82));

  float facing = clamp(dot(n, -ray), 0.0, 1.0);
  float fresnel = 0.03 + 0.84 * pow(1.0 - facing, mix(4.2, 2.6, uNight));
  // Planar reflection: small waves smear the mirror image into upright streaks
  vec3 smoothNormal = normalize(vec3(n.xy * mix(vec2(0.55, 0.30), vec2(0.30, 0.13), uNight), 1.0));
  vec3 reflected = reflect(ray, smoothNormal);
  float blur = 0.6 + 1.4 * smoothstep(300.0, 2600.0, t);
  vec3 image = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float weight = exp(-k * 0.34);
    float wobble = (noise(hit.xy * vec2(0.09, 0.035) + k * 7.0 + uTime * 0.35) - 0.5) * 0.030;
    image += weight * mirror(hit, normalize(reflected + vec3(wobble, 0.0, 0.026 * k)), blur + 0.25 * k);
    total += weight;
  }
  image *= mix(0.96, 1.25, uNight) / total;
  // Neon and lit windows bloom on the water
  image += uNight * max(image - 0.20, 0.0) * vec3(1.5, 1.1, 1.3);

  // Refraction down to the reef; water swallows red first, then green
  vec3 down = refract(ray, n, 0.752);
  float bank = smoothstep(0.40, 0.66, fbm(hit.xy / 230.0 + 2.7));
  float depth = min(max(beach, 0.0) * 0.035 + 0.3, mix(24.0, 4.5, bank)) + w.x * 0.5;
  float path = depth / max(-down.z, 0.25);
  vec3 seabed = reef(hit.xy + down.xy * path, depth);
  vec3 absorb = exp(-vec3(0.260, 0.052, 0.034) * path);
  vec3 daySea = seabed * absorb + vec3(0.010, 0.230, 0.330) * (1.0 - absorb.g) * 1.25;
  daySea += vec3(0.02, 0.26, 0.24) * clamp(w.x * 0.16, 0.0, 0.5);              // light through the crests
  vec3 nightSea = seabed * absorb * vec3(0.05, 0.13, 0.17) + vec3(0.008, 0.030, 0.075) + vec3(0.0, 0.03, 0.05) * clamp(w.x * 0.2, 0.0, 0.6);
  // Shade falls on the water itself, less on what it mirrors
  // Mostly placed on the calm sea level, or crests would tear the outline apart
  vec2 level = EYE.xy + ray.xy * (EYE.z / -ray.z);
  float shaded = planeShadow(mix(level, hit.xy, 0.22), w.yz);
  vec2 wake = wakes(hit.xy);
  // What is left is light from the sky, so shade on the sea looks blue rather than black
  vec3 light = mix(vec3(1.0), mix(vec3(0.34, 0.50, 0.60), vec3(0.24, 0.27, 0.38), uNight), shaded);
  float shade = wake.y * 0.45;
  vec3 color = mix(mix(daySea, nightSea, uNight) * (1.0 - shade), image * (1.0 - shade * 0.7), fresnel) * light;

  // Glitter path under the sun or moon, with a soft bloom around it
  vec3 halfway = normalize(uSun - ray);
  float spread = mix(420.0, 60.0, smoothstep(300.0, 5000.0, t));
  float glint = pow(max(dot(n, halfway), 0.0), spread);
  float sparkle = 0.55 + 0.9 * step(0.72, hash(floor(hit.xy / (t * 0.004)) + floor(uTime * 5.0)));
  float lane = exp(-pow((p.x - uSun.x / (uSun.y * T)) / 0.34, 2.0));
  color += mix(vec3(1.0, 0.93, 0.74), vec3(0.66, 0.78, 1.0) * 0.55, uNight) * (glint * sparkle * 0.85 + lane * 0.05) * (1.0 - shaded * 0.9);

  // Whitecaps, and breakers that roll onto the beach
  float foam = smoothstep(0.30, 1.05, texture(uWaves, hit.xy / 512.0).w * calm) * smoothstep(0.42, 0.70, fbm(hit.xy / 6.0 + uTime * 0.12)) * exp(-t / 2600.0);
  float roll = sin((beach + 15.0 * noise(vec2(hit.x / 30.0, 2.0)) + uTime * 5.5) / 13.0);
  foam += smoothstep(0.72, 1.0, roll) * smoothstep(95.0, 18.0, beach) * smoothstep(-6.0, 3.0, beach) * (0.45 + 0.75 * noise(hit.xy / 5.0));
  foam = (foam + wake.x) * (1.0 - shaded * 0.35);
  color = mix(color, mix(vec3(0.97, 0.99, 1.0), vec3(0.42, 0.52, 0.72), uNight), clamp(foam, 0.0, 1.0) * 0.85);

  // Haze: the sea takes on the colour of the sky towards the horizon
  float haze = 1.0 - exp(-t / mix(9000.0, 6500.0, uNight));
  color = mix(color, skyColor(vec2(p.x, 0.012)) * mix(0.94, 0.80, uNight), haze * 0.92);
  color += (hash(gl_FragCoord.xy) - 0.5) / 255.0;
  outColor = vec4(color, 1.0);
}
`
