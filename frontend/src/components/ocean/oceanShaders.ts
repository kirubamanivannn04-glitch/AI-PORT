export const oceanVertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uWaveHeight;
  uniform float uWindSpeed;
  uniform vec2 uWindDir;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vElevation;
  varying float vFoamFactor;

  vec3 gerstnerWave(
    vec2 pos,
    vec2 dir,
    float steepness,
    float wavelength,
    float speed,
    float time,
    inout vec3 tangent,
    inout vec3 binormal
  ) {
    float k = 6.2831853 / wavelength;
    float c = sqrt(9.8 / k) * speed;
    vec2 d = normalize(dir);
    float f = k * (dot(d, pos) - c * time);
    float a = steepness / k;

    tangent += vec3(
      -d.x * d.x * (steepness * sin(f)),
      d.x * (steepness * cos(f)),
      -d.x * d.y * (steepness * sin(f))
    );
    binormal += vec3(
      -d.x * d.y * (steepness * sin(f)),
      d.y * (steepness * cos(f)),
      -d.y * d.y * (steepness * sin(f))
    );

    return vec3(
      d.x * (a * cos(f)),
      a * sin(f),
      d.y * (a * cos(f))
    );
  }

  void main() {
    vec3 p = position;
    vec3 tangent = vec3(1.0, 0.0, 0.0);
    vec3 binormal = vec3(0.0, 0.0, 1.0);

    float ampScale = clamp(uWaveHeight * 0.42, 0.20, 1.40);
    float speedScale = clamp(0.65 + uWindSpeed * 0.024, 0.65, 1.65);

    vec2 d0 = normalize(uWindDir);
    vec2 d1 = normalize(vec2(d0.x * 0.86 - d0.y * 0.50, d0.x * 0.50 + d0.y * 0.86));
    vec2 d2 = normalize(vec2(d0.x * 0.64 + d0.y * 0.76, -d0.x * 0.76 + d0.y * 0.64));
    vec2 d3 = normalize(vec2(-d0.y, d0.x));
    vec2 d4 = normalize(vec2(d0.x * 0.92 + d0.y * 0.38, -d0.x * 0.38 + d0.y * 0.92));
    vec2 d5 = normalize(vec2(-d0.x * 0.45 + d0.y * 0.89, -d0.x * 0.89 - d0.y * 0.45));

    // Non-harmonic 6-wave Gerstner spectrum to eliminate repetitive patterns
    p += gerstnerWave(position.xz, d0, 0.21 * ampScale, 41.0, speedScale, uTime, tangent, binormal);
    p += gerstnerWave(position.xz, d1, 0.16 * ampScale, 27.3, speedScale * 1.06, uTime, tangent, binormal);
    p += gerstnerWave(position.xz, d2, 0.12 * ampScale, 17.8, speedScale * 1.14, uTime, tangent, binormal);
    p += gerstnerWave(position.xz, d3, 0.09 * ampScale, 11.4, speedScale * 1.22, uTime, tangent, binormal);
    p += gerstnerWave(position.xz, d4, 0.06 * ampScale, 6.7, speedScale * 1.32, uTime, tangent, binormal);
    p += gerstnerWave(position.xz, d5, 0.04 * ampScale, 3.9, speedScale * 1.44, uTime, tangent, binormal);

    // Dampen swell slightly inside sheltered harbour basin (z < -40)
    float shelter = smoothstep(-58.0, -28.0, position.z);
    p.y *= mix(0.32, 1.0, shelter);

    vec3 normal = normalize(cross(binormal, tangent));
    vec4 worldPosition = modelMatrix * vec4(p, 1.0);

    vWorldPos = worldPosition.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vElevation = p.y;
    vFoamFactor = clamp((p.y / (0.65 * ampScale)) * 0.52 + (1.0 - normal.y) * 2.6, 0.0, 1.0);

    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`;

export const oceanFragmentShader = /* glsl */ `
  uniform float uTime;
  uniform float uWindSpeed;
  uniform vec3 uSunDirection;
  uniform vec3 uDeepColor;
  uniform vec3 uCoastalColor;
  uniform vec3 uShallowColor;
  uniform vec3 uSkyColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform vec3 uShipPos[18];
  uniform vec2 uShipDir[18];
  uniform float uShipSpeed[18];
  uniform int uShipCount;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying float vElevation;
  varying float vFoamFactor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.03;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float windChop = clamp(0.6 + uWindSpeed * 0.035, 0.6, 1.8);

    // Multi-scale capillary ripples (far + near normal detail)
    vec2 uv1 = vWorldPos.xz * 0.32 + vec2(uTime * 0.24, uTime * 0.16);
    vec2 uv2 = vWorldPos.xz * 1.15 - vec2(uTime * 0.31, -uTime * 0.27);
    vec2 uv3 = vWorldPos.xz * 2.85 + vec2(-uTime * 0.42, uTime * 0.35);

    float h1 = fbm(uv1);
    float h2 = fbm(uv2);
    float h3 = noise(uv3);

    vec3 ripplePerturb = vec3(
      (h1 - 0.5) * 0.14 + (h2 - 0.5) * 0.11 + (h3 - 0.5) * 0.06,
      0.0,
      (h2 - 0.5) * 0.14 + (h1 - 0.5) * 0.11 - (h3 - 0.5) * 0.06
    ) * windChop;

    vec3 N = normalize(vNormal + ripplePerturb);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uSunDirection);

    // Schlick Fresnel reflection (F0 = 0.02 for seawater)
    float NdotV = max(dot(N, V), 0.001);
    float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 5.0);
    fresnel = clamp(fresnel * 1.05, 0.02, 0.96);

    // Depth-driven natural seawater coloration:
    // Deep offshore dark blue -> Coastal blue-green -> Shallow harbour greenish-turquoise
    float shelfFactor = smoothstep(55.0, -25.0, vWorldPos.z);
    float harbourFactor = smoothstep(-20.0, -56.0, vWorldPos.z);

    vec3 waterBody = mix(uDeepColor, uCoastalColor, shelfFactor * 0.78);
    waterBody = mix(waterBody, uShallowColor, harbourFactor * 0.72);

    // Subsurface scattering in thin wave crests
    float sss = pow(max(dot(V, -L + N * 0.5), 0.0), 3.4);
    float crestHeight = clamp(vElevation * 0.55 + 0.35, 0.0, 1.0);
    waterBody = mix(waterBody, uShallowColor * 1.25, clamp(sss * 0.45 * crestHeight, 0.0, 0.55));

    // Sky reflection with horizon silver-blue gradient
    float viewSlope = pow(1.0 - NdotV, 2.2);
    vec3 reflectedSky = mix(uSkyColor, uHorizonColor, viewSlope * 0.75);
    vec3 color = mix(waterBody, reflectedSky, fresnel);

    // Physically inspired solar specular glints
    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0);
    float tightSpec = pow(NdotH, 320.0) * 2.2;
    float midSpec = pow(NdotH, 64.0) * 0.28;
    float broadSheen = pow(NdotH, 14.0) * 0.06;
    color += uSunColor * (tightSpec + midSpec + broadSheen);

    // Natural fBm-masked breaking crest foam
    float foamPattern = fbm(vWorldPos.xz * 0.65 + vec2(uTime * 0.25, -uTime * 0.18));
    float crestFoam = smoothstep(0.62, 0.95, vFoamFactor * 0.72 + foamPattern * 0.45) * 0.55;

    // Coastal surf foam along shoreline (z around -55)
    float shoreDist = abs(vWorldPos.z + 52.0);
    float shoreFoam = smoothstep(4.2, 0.3, shoreDist) * smoothstep(0.35, 0.85, foamPattern + 0.2 * sin(uTime * 1.8 + vWorldPos.x * 0.2));

    // Speed-dependent Kelvin V-wakes & turbulent stern wash
    float wakeFoam = 0.0;
    for (int i = 0; i < 18; i++) {
      if (i >= uShipCount) break;
      vec2 rel = vWorldPos.xz - uShipPos[i].xz;
      vec2 fwd = normalize(uShipDir[i]);
      vec2 right = vec2(-fwd.y, fwd.x);
      float along = dot(rel, -fwd);
      float across = abs(dot(rel, right));
      float spd = clamp(uShipSpeed[i] / 17.0, 0.35, 1.45);
      float maxLen = 30.0 * spd;
      if (along > -3.5 && along < maxLen) {
        float cone = 0.95 + along * 0.32;
        float kelvinEdge = exp(-pow((across - cone) * 1.35, 2.0));
        float sternWash = exp(-pow(across * 0.95, 2.0)) * exp(-along * 0.13);
        float fade = smoothstep(maxLen, 1.5, along) * smoothstep(-3.5, 0.8, along);
        wakeFoam += (kelvinEdge * 0.58 + sternWash * 0.82) * fade * spd * (0.55 + 0.45 * foamPattern);
      }
    }

    float totalFoam = clamp(crestFoam + shoreFoam * 0.52 + wakeFoam, 0.0, 0.92);
    color = mix(color, vec3(0.93, 0.96, 0.98), totalFoam);

    // Smooth atmospheric horizon haze (hides distant plane boundary seamlessly)
    float dist = length(cameraPosition - vWorldPos);
    float fog = smoothstep(95.0, 260.0, dist);
    color = mix(color, uHorizonColor, fog * 0.88);

    gl_FragColor = vec4(color, 1.0);
  }
`;
