import * as T from 'three'

const { sin, cos } = Math
const ease = T.MathUtils.smoothstep

// The same falloff is used for candle halos, airborne sparks and soft contact shadows.
export function softTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [position, opacity] of [[0, 1], [0.12, 0.87], [0.33, 0.46], [0.63, 0.12], [1, 0]] as const)
    light.addColorStop(position, 'rgba(255,255,255,' + opacity + ')')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, size, size)
  return new T.CanvasTexture(canvas)
}

export function contact(map: T.Texture, width: number, depth: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, depth),
    new T.MeshBasicMaterial({ map, color: 0x121126, transparent: true, depthWrite: false, opacity: 0.8 }))
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.022
  return mesh
}

export function halo(map: T.Texture, color: number, size: number) {
  const s = new T.Sprite(new T.SpriteMaterial({
    map, color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
  }))
  s.scale.setScalar(size)
  s.renderOrder = 5
  return s
}

export function lightMatch(scene: T.Scene, map: T.Texture) {
  const fire = new T.Group()
  scene.add(fire)
  const light = new T.PointLight(0xff9236, 0, 3.8, 1.6)
  light.position.y = 0.075
  fire.add(light)
  const red = halo(map, 0xff6822, 1.12)
  const gold = halo(map, 0xffb524, 0.54)
  red.position.y = gold.position.y = 0.075
  fire.add(red, gold)
  const flames = [0xff6b0e, 0xffce31, 0xfff7be].map((color, i) => {
    const geo = new T.LatheGeometry(
      [[0, 0], [0.029, 0.018], [0.036, 0.048], [0.031, 0.075], [0.013, 0.114], [0, 0.16]]
        .map(([x, y]) => new T.Vector2(x!, y!)), 16)
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(1.8), transparent: true, opacity: i ? 0.87 : 0.75,
      blending: T.AdditiveBlending, depthWrite: false, fog: false,
    }))
    mesh.renderOrder = 6
    fire.add(mesh)
    return mesh
  })
  const embers = makeParticles(54, map, 0xffae53)
  fire.add(embers)
  return (t: number, position: T.Vector3, brightness: number, handful: number) => {
    fire.position.copy(position)
    const f = 1 + 0.09 * sin(t * 16) + 0.025 * sin(t * 39)
    light.intensity = brightness * (0.64 + handful * 2.1) * f
    gold.visible = red.visible = embers.visible = brightness > 0.001
    gold.material.opacity = brightness * (0.94 + 0.15 * sin(14 * t))
    red.material.opacity = brightness * 0.4 * f
    red.scale.setScalar(1.15 * f + handful)
    flames.forEach((mesh, i) => {
      mesh.visible = brightness > 0.001
      mesh.rotation.z = 0.14 * sin(t * (8 + i)) + 0.07
      const s = brightness * (1 - i * 0.21) * (1 + handful * 1.3)
      mesh.scale.set(s, s * f * (1.2 + 0.14 * sin(11 * t + i)), s)
    })
    embers.material.opacity = 0.89 * brightness
    setPoints(embers, (i, target) => {
      const u = (i * 0.619 + t * (0.41 + 0.13 * sin(i * 31))) % 1
      const w = (0.03 + u * 0.29) * (1 + handful * 2)
      target.set((sin(i * 7 + u * 4) + 0.25) * w, u * (0.52 + 0.27 * cos(i)) + 0.035, w * cos(i * 17))
    })
  }
}

function makeParticles(n: number, map: T.Texture, color: number) {
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3))
  const points = new T.Points(geo, new T.PointsMaterial({
    color: new T.Color(color).multiplyScalar(2.2), map, size: 0.032, depthWrite: false,
    transparent: true, blending: T.AdditiveBlending,
  }))
  points.frustumCulled = false
  points.renderOrder = 7
  return points
}

const v = new T.Vector3()
function setPoints(points: T.Points, update: (i: number, target: T.Vector3) => void) {
  const a = points.geometry.getAttribute('position')
  for (let i = 0; i < a.count; i++) {
    update(i, v)
    a.setXYZ(i, v.x, v.y, v.z)
  }
  a.needsUpdate = true
}

export function dreamDust(map: T.Texture) {
  const particles = makeParticles(530, map, 0xffcd71)
  particles.material.size = 0.064
  return {
    particles,
    update(t: number, amount: number) {
      particles.visible = amount > 0
      if (!particles.visible) return
      particles.material.opacity = amount
      setPoints(particles, (i, point) => {
        const p = (0.618 * i + t * (0.08 + 0.044 * cos(i))) % 1
        const r = 0.14 + 1.57 * (0.5 + 0.5 * cos(i * 517))
        const a = p * 3.7 + i * 2.399
        point.set(cos(a) * r, (p - 0.2) * 5.4, sin(a) * r)
      })
    },
  }
}

export function winterSky(scene: T.Scene, map: T.Texture) {
  const sky = new T.Mesh(new T.SphereGeometry(96, 40, 20), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false,
    uniforms: { dawn: { value: 0 }, light: { value: 0 } },
    vertexShader: `
      varying vec3 ray;
      void main() {
        ray = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform float dawn, light;
      void main() {
        vec3 d = normalize(ray);
        float h = smoothstep(-0.1,0.52,d.y);
        vec3 sky = mix(vec3(.075,.15,.34), vec3(.006,.012,.056), h);
        vec3 day = mix(vec3(1.45,.81,.54), vec3(.22,.51,.96), h);
        float moon = distance(d,normalize(vec3(-.062,.206,-1.0)));
        sky += vec3(.62,.78,1.) * (.15*exp(-6.*moon) + .28*exp(-24.*moon)
             + 1.9*(1.-smoothstep(.039,.040,moon)));
        sky = mix(sky,day,dawn);
        sky = mix(sky, mix(vec3(2.5,1.37,.58),vec3(.25,.16,.37),h),light);
        gl_FragColor = vec4(sky,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  sky.renderOrder = -100
  const stars = makeParticles(3600, map, 0xd5e6ff)
  stars.material.fog = false
  stars.material.size = 0.64
  stars.material.depthTest = true
  setPoints(stars, (i, point) => {
    const y = Math.abs(sin(i * 642.87))
    const a = i * 2.39996
    const r = Math.sqrt(1 - y * y)
    point.set(r * sin(a), y, r * cos(a)).multiplyScalar(52 + 19 * sin(i))
  })
  scene.add(sky, stars)

  const falling = new T.Group()
  scene.add(falling)
  const head = halo(map, 0xffedbb, 1)
  const tail = makeParticles(160, map, 0xff472a)
  tail.material.fog = false
  tail.material.size = 0.25
  falling.add(head, tail)
  return (camera: T.Camera, t: number, dawn: number, heaven: number) => {
    sky.position.copy(camera.position)
    stars.position.copy(camera.position)
    sky.material.uniforms.dawn!.value = dawn
    sky.material.uniforms.light!.value = heaven
    stars.material.opacity = (1 - dawn) * (0.85 + 0.13 * sin(t * 2))
    falling.visible = t >= 95 && t <= 101
    if (falling.visible) {
      const f = ease(t, 95, 99.6)
      const fade = ease(t, 95, 95.4) - ease(t, 98.7, 100.4)
      falling.position.copy(camera.position)
      falling.quaternion.copy(camera.quaternion)
      head.material.opacity = fade
      tail.material.opacity = fade * 0.31
      function path(p: number, point: T.Vector3) {
        point.set(5 - p * 10, 3.2 - p * 5.9 + Math.sin(p * 3) * 0.53, -17)
      }
      path(f, head.position)
      setPoints(tail, (i, point) => path(Math.max(0, f - i * 0.002), point))
    }
  }
}

export function snowField(scene: T.Scene, depth: T.DepthTexture) {
  const data = new Float32Array(21000 * 3)
  for (let i = 0; i < data.length; i++) data[i] = Math.random()
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(data, 3))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, height: { value: 900 }, fade: { value: 1 }, filmedDepth: { value: depth } },
    vertexShader: `
      uniform float time,height;
      varying float alpha, softness;
      void main(){
        vec3 p = position * vec3(30.,14.,30.);
        p.x += .28*time + .32*sin(1.7*time+p.z) + .17*sin(time*.4+p.y);
        p.y -= time*(.48+.68*fract(position.z*158.71));
        p.z += .11*time + .25*sin(time+position.y*23.);
        p = mod(p-cameraPosition, vec3(30.,14.,30.))-vec3(15.,7.,15.)+cameraPosition;
        vec4 mv = modelViewMatrix*vec4(p,1.);
        float z = -mv.z;
        float size = (.012+.039*fract(position.y*741.78))*height/max(.45,z);
        softness = smoothstep(10.,35.,size);
        alpha = (.43+.57*fract(position.y*523.8))*smoothstep(.22,1.48,z)
              * (1.-smoothstep(8.,14.,z))*(1.-.62*softness)*smoothstep(.0,.24,p.y);
        gl_PointSize = clamp(size,1.5,52.);
        gl_Position = projectionMatrix*mv;
      }`,
    fragmentShader: `
      uniform float fade;
      uniform sampler2D filmedDepth;
      varying float alpha, softness;
      void main(){
        if(gl_FragCoord.z > texelFetch(filmedDepth, ivec2(gl_FragCoord.xy), 0).x) discard;
        float d = length(gl_PointCoord-.5)*2.;
        float a = (1.-smoothstep(.44-.44*softness,1.,d))*alpha;
        gl_FragColor = vec4(.84,.94,1.,a*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, depthTest: false,
  })
  const flakes = new T.Points(geo, material)
  flakes.frustumCulled = false
  flakes.renderOrder = 10
  scene.add(flakes)
  return (time: number, height: number, fade: number) => {
    material.uniforms.time!.value = time
    material.uniforms.height!.value = height
    material.uniforms.fade!.value = fade
  }
}
