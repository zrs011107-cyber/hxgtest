import * as T from 'three'

// A shallow focus lens. Keep the snow and the actors on the focal plane sharp,
// and soften the far lamps into small pools of light.
export function createLens(renderer: T.WebGLRenderer) {
  const highRange = renderer.extensions.has('EXT_color_buffer_float')
  const frame = new T.WebGLRenderTarget(1, 1, {
    type: highRange ? T.HalfFloatType : T.UnsignedByteType,
    depthTexture: new T.DepthTexture(1, 1),
    samples: highRange ? 2 : 0,
  })
  const uniforms = {
    frame: { value: frame.texture }, depth: { value: frame.depthTexture },
    pixel: { value: new T.Vector2() }, focus: { value: 4 }, blur: { value: 1.8 },
    veil: { value: 0 }, white: { value: 0 },
  }
  const screen = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms, depthWrite: false, depthTest: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        st = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform sampler2D frame,depth;
      uniform float focus, blur, veil, white;
      uniform vec2 pixel;
      void main(){
        float z = .08 * 120. / (120. - texture2D(depth,st).r * (120. - .08));
        float radius = blur * smoothstep(.045,.68,1.-focus/z);
        vec3 c = texture2D(frame, st).rgb;
        if (radius > .35) {
          vec2 offset = vec2(1.,0.);
          for (int i=0;i<12;i++) {
            offset = mat2(-.737,.675,-.675,-.737) * offset;
            c += texture2D(frame,st+offset*sqrt((float(i)+1.)/12.)*radius*pixel).rgb;
          }
          c /= 13.;
        }
        vec2 dc = st-.5;
        c *= 1.07 - dot(dc, dc)*.75;
        c = mix(c,vec3(2.9,1.76,.82), white);
        c = mix(c, vec3(.003,.005,.018),veil);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        gl_FragColor.rgb += .019*(grain-.5);
      }`,
  }))
  screen.frustumCulled = false
  const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const post = new T.Scene()
  post.add(screen)
  return {
    depth: frame.depthTexture!,
    resize(width: number, height: number) {
      frame.setSize(width, height)
      uniforms.pixel.value.set(1 / width, 1 / height)
    },
    render(scene: T.Scene, weather: T.Scene, camera: T.Camera, focus: number, blur: number, veil: number, white: number) {
      uniforms.focus.value = focus
      uniforms.blur.value = blur * frame.height / 800
      uniforms.veil.value = veil
      uniforms.white.value = white
      renderer.setRenderTarget(frame)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(post, cam)
      // Snowflakes have their own focus falloff and test against the filmed depth.
      renderer.autoClear = false
      renderer.render(weather, camera)
      renderer.autoClear = true
    },
    dispose() {
      frame.dispose()
      screen.geometry.dispose()
      screen.material.dispose()
    },
  }
}
