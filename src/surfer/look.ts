import * as T from 'three'

// Wet skin, neoprene and hair mirror a little sky above and sea below. This
// stands in for an environment map, which the rest of the scene doesn't need.
const sheen = `
  vec3 eye = normalize(vViewPosition);
  vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz;
  float graze = pow(1. - clamp(dot(normal, eye), 0., 1.), 4.);
  vec3 around = mix(vec3(.07, .27, .31), vec3(.62, .79, .94),
    smoothstep(-.25, .35, dot(reflect(-eye, normal), up)));
  outgoingLight += around * (.009 + .3 * graze) * wet * vColor.r;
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
  m.customProgramCacheKey = () => m.name + wet
  return m
}

// The panels are drawn in the rest pose, so they flex with the skeleton and
// stay sharp at any distance.
const panels = `
  vec3 p = vec3(abs(pattern.x), pattern.yz);
  float px1 = fwidth(p.x) + fwidth(p.y) + fwidth(p.z);
  // Metres down the sleeve from the shoulder, and up the thigh from the hem.
  float sleeve = dot(p - vec3(.188, .582, .021), vec3(.657, -.754, -.009));
  float thigh = p.y + .205 - .12 * (p.z - .02);
  float yoke = p.y + .55 * p.x - .565 - .16 * p.z;
  float flank = abs(p.z - .012 - .05 * p.y) - .036 - .02 * p.y;
  vec3 fabric = vec3(.003, .006, .0125);
  if (p.x < .2 || sleeve < .0)
    fabric = mix(fabric, vec3(.007, .02, .034), step(.06, p.x) * (1. - smoothstep(0., px1, flank)));
  fabric = mix(fabric, vec3(.002, .125, .17), smoothstep(-px1, px1, yoke));
  float pipe = 1. - smoothstep(.0028, .0028 + px1, abs(yoke));
  float cuff = 1. - smoothstep(.0085, .0085 + px1, abs(sleeve - .135));
  if (p.x > .2) pipe = max(pipe, cuff);
  if (p.y < 0.) pipe = max(pipe, 1. - smoothstep(.0085, .0085 + px1, abs(thigh - .04)));
  fabric = mix(fabric, vec3(1., .105, .008), pipe);
  // A zip down the spine.
  float zip = step(p.z, -.02) * step(.12, p.y);
  fabric = mix(fabric, vec3(.022, .028, .034), zip * (1. - smoothstep(.0035, .0035 + px1, p.x)));
  diffuseColor.rgb = fabric * mix(.5, 1., vColor.r);
`
const seams = `
  float near = clamp(1.6 - px1 * 260., 0., 1.);
  float line = min(min(abs(yoke), abs(flank)), min(abs(thigh - .012), p.x > .2 ? abs(sleeve - .16) : 1.));
  float height = -.0009 * near * (1. - smoothstep(0., .004 + 2. * px1, line));
  height += .0007 * near * zip * (1. - smoothstep(.003, .009 + px1, p.x));
  // Creases where the suit bunches at the waist, hips and armpits.
  float bunch = exp(-pow((p.y - .13) / .075, 2.)) + .35 * exp(-pow((p.y - .01) / .06, 2.))
    + .9 * exp(-pow(length(p - vec3(.17, .48, .02)) / .075, 2.));
  vec3 q = pattern * 38. + 1.7 * sin(pattern.zxy * 23. + 1.3 * sin(pattern.yzx * 41.));
  float fold = sin(q.y * 2.6 + q.x * .9) * (.55 + .45 * sin(q.x * 1.3 - q.z * 1.1));
  height += .0016 * bunch * fold * smoothstep(-.2, .7, sin(q.z * 1.9 + q.x));
`

export const looks: Record<string, (m: T.MeshStandardMaterial) => void> = {
  Skin(m) {
    m.roughness = 0.54
    dress(
      m,
      0.5,
      `// Eyes share the sheet with the skin and stay glossy.
      bool iris = abs(vMapUv.x - .375) < .094 && abs(vMapUv.y - .5625) < .094;
      diffuseColor.rgb *= iris ? vec3(1.) : mix(vec3(.86, .68, .62), vec3(1.), vColor.r);`,
      '',
      `if (!iris) outgoingLight += diffuseColor.rgb * vec3(.2, .07, .035)
        * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.);
      else wet = 1.1;`,
    )
  },
  Suit(m) {
    m.roughness = 0.4
    dress(m, 1, panels, seams)
  },
  Hair(m) {
    m.roughness = 0.5
    m.alphaTest = 0.36
    // Darker gaps between the strands catch no light.
    dress(
      m,
      0.3,
      'float strand = dot(sampledDiffuseColor.rgb, vec3(3.));',
      'float height = .0022 * strand;',
      'wet *= min(1.6, 2.2 * strand);',
    )
  },
}
