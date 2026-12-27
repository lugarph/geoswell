import * as T from 'three'

// Geometry is batched in local metres. Project scans in that space so the
// strata run continuously across separate outcrops and the adjoining ground.
export class CoastMaterials {
  private loader = new T.TextureLoader()
  private textures = new Map<string, Promise<T.Texture>>()
  private texture(name: string) {
    let texture = this.textures.get(name)
    if (!texture) {
      texture = this.loader.loadAsync('/' + name + '.jpg').then((map) => {
        map.wrapS = map.wrapT = T.RepeatWrapping
        map.anisotropy = 4
        return map
      })
      this.textures.set(name, texture)
    }
    return texture
  }

  async surface(kind: 'terrain' | 'cliff' | 'wood' | 'plaster', snow = false) {
    const layers =
      kind === 'terrain' ? ['ground', 'sand', 'cliff'] : [kind === 'plaster' ? 'sand' : kind]
    const uniforms: Record<string, T.IUniform> = {}
    await Promise.all(
      layers.map(async (layer) => {
        const [color, normal] = await Promise.all([
          this.texture(layer),
          this.texture(layer + '-normal'),
        ])
        uniforms[layer + 'Scan'] = { value: color }
        uniforms[layer + 'Relief'] = { value: normal }
      }),
    )
    const material = new T.MeshLambertMaterial({
      vertexColors: true,
      side: kind === 'terrain' ? T.FrontSide : T.DoubleSide,
    })
    material.customProgramCacheKey = () => kind + snow
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      const varyings = 'varying vec3 site,axis;\n'
      shader.vertexShader =
        varyings +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsite=position; axis=normal;',
        )
      const layer = kind === 'wood' ? 'wood' : kind === 'plaster' ? 'sand' : 'cliff'
      const size = { wood: 2.8, plaster: 4, cliff: 12, terrain: 16 }[kind]
      shader.fragmentShader =
        varyings +
        Object.keys(uniforms)
          .map((key) => 'uniform sampler2D ' + key + ';')
          .join('\n') +
        `
// Blend three projections on rounded surfaces. Sample tangent slopes along
// each projection's axes, then remove the component along the mesh normal.
vec4 finishLayer(sampler2D pigment,sampler2D relief,vec3 p,vec3 w,float mean){
  vec3 a=texture2D(pigment,p.zy).rgb*w.x+texture2D(pigment,p.xz).rgb*w.y+texture2D(pigment,p.xy).rgb*w.z;
  vec2 u=texture2D(relief,p.zy).rg*2.-1.;
  vec2 v=texture2D(relief,p.xz).rg*2.-1.;
  vec2 t=texture2D(relief,p.xy).rg*2.-1.;
  vec3 slopes=vec3(0.,u.y,u.x)*w.x+vec3(v.x,0.,v.y)*w.y+vec3(t,0.)*w.z;
  return vec4(slopes,dot(a,vec3(.29,.58,.13))/mean);
}
` +
        shader.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
#include <color_fragment>
vec3 faceNormal=normalize(axis);
vec3 w=pow(abs(faceNormal),vec3(5.));
w/=max(.001,w.x+w.y+w.z);
vec4 scan=finishLayer(${layer}Scan,${layer}Relief,site/${size.toFixed(1)},w,${{ wood: '.32', plaster: '.5', cliff: '.39', terrain: '.39' }[kind]});
${
  kind === 'terrain'
    ? `
float sandWeight=smoothstep(.17,.41,diffuseColor.r)*(1.-smoothstep(3.,8.,site.y));
float grassWeight=smoothstep(-.04,.055,diffuseColor.g-diffuseColor.r)*(1.-sandWeight);
vec4 beach=finishLayer(sandScan,sandRelief,site/6.,w,.5);
vec4 meadow=finishLayer(groundScan,groundRelief,site/26.,w,.39);
scan=mix(mix(scan,beach,sandWeight),meadow,grassWeight);
${
  snow
    ? `// Snow fills in the small shapes of the ground under it.
float drift=smoothstep(.3,.6,diffuseColor.b);
scan.xyz*=1.-.72*drift;
scan.w=mix(scan.w,1.,.7*drift);
`
    : 'float drift=0.;'
}
vec2 forest=site.xz+site.y*vec2(.77,.32);
float patches=texture2D(groundScan,forest*.0061).g*.56+texture2D(groundScan,forest.yx*.00151).g*.44;
diffuseColor.rgb*=mix(1.,.26+1.72*patches,grassWeight);
float highland=smoothstep(24.,86.,site.y);
vec3 facets=texture2D(cliffRelief,forest*.0022).xyz*2.-1.;
scan.xyz+=facets*highland*.67*(1.-.6*drift);
diffuseColor.rgb*=mix(vec3(1.),vec3(.75,.86,1.05)*(.76+.63*facets.z),highland);
diffuseColor.rgb*=mix(.58,1.,smoothstep(.06,.95,site.y+beach.w*.17));
`
    : ''
}
// Dry the paint out. Real rock, scrub and render are quieter than their maps.
diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,${kind === 'cliff' ? '.62' : '.74'});
float contrast=${{ wood: '1.4', plaster: '.53', cliff: '1.8', terrain: '1.45' }[kind]};
diffuseColor.rgb*=clamp(1.+(scan.w-1.)*contrast,.12,1.95);
${
  kind === 'cliff'
    ? `
diffuseColor.rgb*=mix(.32,.89,smoothstep(.1,2.4,site.y+scan.w*.69));
diffuseColor.rgb*=.87+.2*faceNormal.y+.12*sin(site.y*5.+site.x*.08+scan.w*2.);
`
    : ''
}
`,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `#include <normal_fragment_begin>
vec3 detailNormal=scan.xyz-faceNormal*dot(faceNormal,scan.xyz);
normal=normalize(normal+mat3(viewMatrix)*detailNormal*${kind === 'plaster' ? '.36' : '1.18'});
`,
          )
    }
    return material
  }
  dispose() {
    for (const map of this.textures.values())
      void map.then(
        (t) => t.dispose(),
        () => {},
      )
  }
}
