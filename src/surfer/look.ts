import * as T from 'three'

// Wet skin, neoprene and hair mirror a little sky above and sea below. This
// stands in for an environment map, which the rest of the scene doesn't need.
const sheen = `
  vec3 eye = normalize(vViewPosition);
  vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
  float graze = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
  vec3 around = mix(vec3(.07, .27, .31), vec3(.62, .79, .94),
    smoothstep(-.25, .35, dot(reflect(-eye, normal), up)));
  float open = 1.;
  #if defined(USE_COLOR) || defined(USE_COLOR_ALPHA)
    open = vColor.r;
  #endif
  outgoingLight += around * (.009 + .3 * graze) * wet * open;
`
// Tilt the normal by a height in metres.
const relief = `
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
  vec3 r1 = cross(py, normal), r2 = cross(normal, px);
  float area = dot(px, r1);
  vec3 slope = sign(area) * (dFdx(height) * r1 + dFdy(height) * r2);
  normal = normalize(abs(area) * normal - slope);
`

function dress(m: T.MeshStandardMaterial, wet: number, paint = '', bump = '', finish = '') {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 pattern;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n pattern = position;',
      )
    shader.fragmentShader =
      'varying vec3 pattern;\n' +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + paint)
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n' + (bump && bump + relief),
        )
        .replace(
          '#include <opaque_fragment>',
          `float wet = ${wet.toFixed(2)};\n${finish}${sheen}#include <opaque_fragment>`,
        )
  }
  m.customProgramCacheKey = () => m.name + wet + !!m.userData.cold
  return m
}

// The panels are drawn in the rest pose, so they flex with the skeleton and
// stay sharp at any distance. The suit is a full one, down to the wrists and
// ankles, so most of it is painted on the arms and legs of the body itself.
const cloth = `
  vec3 p = vec3(abs(pattern.x), pattern.yz);
  float px1 = fwidth(p.x) + fwidth(p.y) + fwidth(p.z);
  // Metres past the elbow, where the forearm runs out to the wrist.
  float wrist = dot(p - vec3(.355, .39, .019), vec3(.507, -.483, .716)) - .172;
  float ankle = -.69 - p.y;
`
const neoprene = `
  float yoke = p.y + .55 * p.x - .565 - .16 * p.z;
  float flank = abs(p.z - .012 - .05 * p.y) - .036 - .02 * p.y;
  vec3 fabric = vec3(.0085, .0115, .0185);
  // Heavier, duller panels where the knees meet the board.
  fabric = mix(fabric, vec3(.016, .018, .022),
    smoothstep(.0, .012, .105 - length((p - vec3(.15, -.3, .1)) * vec3(1., .62, 1.))));
  fabric = mix(fabric, vec3(.014, .048, .135), smoothstep(-px1, px1, yoke) * step(p.x, .235));
  float piping = (1. - smoothstep(.0016, .0016 + px1, abs(yoke))) * step(p.x, .235);
  fabric = mix(fabric, vec3(.21, .25, .29), piping * .8);
  // A zip down the spine.
  float zip = step(p.z, -.02) * step(.12, p.y) * step(p.x, .1);
  fabric = mix(fabric, vec3(.03, .036, .044), zip * (1. - smoothstep(.0035, .0035 + px1, p.x)));
  // Salt and use wear the black down unevenly.
  fabric *= .86 + .3 * sin(pattern.y * 19. + 2. * sin(pattern.x * 23.)) * sin(pattern.z * 31. + pattern.y * 7.);
`
// Creases where the suit bunches at the waist, hips, armpits, elbows and knees.
const creases = `
  float near = clamp(1.6 - px1 * 260., 0., 1.);
  float bunch = exp(-pow((p.y - .13) / .085, 2.)) * step(p.x, .2) + .5 * exp(-pow((p.y - .01) / .07, 2.))
    + .9 * exp(-pow(length(p - vec3(.17, .48, .02)) / .085, 2.))
    + .9 * exp(-pow(length(p - vec3(.355, .39, .02)) / .075, 2.))
    + .9 * exp(-pow(length(p - vec3(.155, -.31, .0)) / .1, 2.))
    + .6 * exp(-pow((p.y + .63) / .06, 2.));
  vec3 q = pattern * 38. + 1.7 * sin(pattern.zxy * 23. + 1.3 * sin(pattern.yzx * 41.));
  float fold = sin(q.y * 2.2 + q.x * .9) * (.55 + .45 * sin(q.x * 1.3 - q.z * 1.1));
  float crease = .0021 * bunch * fold * smoothstep(-.2, .7, sin(q.z * 1.9 + q.x));
`

export const looks: Record<string, (m: T.MeshStandardMaterial) => void> = {
  Skin(m) {
    m.roughness = 0.6
    dress(
      m,
      0.42,
      `// Eyes share the sheet with the skin and stay glossy.
      bool iris = abs(vMapUv.x - .375) < .094 && abs(vMapUv.y - .5625) < .094;
      diffuseColor.rgb *= iris ? vec3(1.) : mix(vec3(.86, .68, .62), vec3(1.), vColor.r);
      // Sun and salt leave skin duller than the scan it was painted from.
      if (!iris) diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), diffuseColor.rgb, .8);
      ${cloth}
      float covered = 0.;
      ${m.userData.cold ? '// Gloves and boots for near-freezing water.\n if ((p.x > .2 && p.y > .1) || p.y < 0.) covered = 1.; else' : ''}
      if (p.x > .2 && p.y > .1) covered = 1. - smoothstep(-px1, px1, wrist);
      else if (p.y < 0.) covered = 1. - smoothstep(-px1, px1, ankle);
      if (covered > 0.) {
        ${neoprene}
        // A hem, a shade lighter where it folds back.
        float edge = p.y < 0. ? ankle : wrist;
        fabric = mix(fabric, vec3(.03, .036, .044), smoothstep(-.012 - px1, -.012, edge) * (1. - smoothstep(.0, px1, edge)));
        diffuseColor.rgb = mix(diffuseColor.rgb, fabric * mix(.5, 1., vColor.r), covered);
      }`,
      `${creases} float height = crease * covered; roughnessFactor = mix(roughnessFactor, .62, covered);`,
      `if (!iris) outgoingLight += diffuseColor.rgb * vec3(.2, .07, .035) * (1. - covered)
        * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.);
      else wet = 1.1;
      wet = mix(wet, .62, covered);`,
    )
  },
  Suit(m) {
    m.roughness = 0.62
    dress(
      m,
      0.62,
      cloth + neoprene + 'diffuseColor.rgb = fabric * mix(.5, 1., vColor.r);',
      `${creases}
      float line = min(abs(yoke), abs(flank));
      float height = crease - .0009 * near * (1. - smoothstep(0., .004 + 2. * px1, line));
      height += .0007 * near * zip * (1. - smoothstep(.003, .009 + px1, p.x));`,
    )
  },
  Hair(m) {
    m.roughness = 0.62
    m.alphaTest = 0.36
    // Darker gaps between the strands catch no light.
    dress(
      m,
      0.24,
      'float strand = dot(sampledDiffuseColor.rgb, vec3(3.));',
      'float height = .0022 * strand;',
      'wet *= min(1.6, 2.2 * strand);',
    )
  },
}

// A glassed foam board: resin tint dipped at the nose and tail, a wooden
// stringer, worn wax where the feet go and a grooved pad over the fins.
// Pattern runs x across, y from tail to nose and z down through the board.
export function glass(m: T.MeshStandardMaterial) {
  m.roughness = 0.34
  m.name = 'Glass'
  return dress(
    m,
    0.7,
    `
    float px1 = fwidth(pattern.x) + fwidth(pattern.y);
    float len = pattern.y, across = abs(pattern.x);
    float top = step(pattern.z, -.045 * len * len);
    vec3 foam = vec3(.70, .72, .70);
    float dip = len + .10 * sin(pattern.x * 9. + 1.) + .035 * sin(pattern.x * 31. + len * 5.);
    vec3 tint = vec3(.012, .075, .16);
    foam = mix(foam, tint, .92 * smoothstep(.50 - px1, .50 + px1, dip));
    foam = mix(foam, vec3(.55, .30, .10), smoothstep(.022, .022 - px1, abs(dip - .465)) * .85);
    foam = mix(foam, vec3(.23, .14, .07), .8 * (1. - smoothstep(.0028, .0028 + px1, across)) * step(dip, .5));
    // Wax holds a little sand and goes grey under the feet.
    float grain = fract(sin(dot(floor(pattern.xy * 190.), vec2(12.98, 78.23))) * 43758.5);
    float wax = top * smoothstep(.24, .1, across) * smoothstep(-.62, -.4, len) * smoothstep(.45, .25, len);
    foam *= 1. - wax * (.07 + .12 * mix(.5, grain, clamp(1.5 - px1 * 700., 0., 1.)));
    float pad = top * step(across, .165 - .10 * smoothstep(-.7, -.93, len)) * step(len, -.56) * step(-.9, len);
    float groove = smoothstep(.25, .75, .5 + .5 * sin(len * 260.)) * clamp(1.4 - px1 * 120., 0., 1.);
    foam = mix(foam, vec3(.018, .021, .026) * (1. - .45 * groove), pad);
    diffuseColor.rgb = foam;`,
    '',
    'wet *= 1. - .75 * max(pad, wax);',
  )
}
