import * as T from 'three'

const { sin, cos, abs, PI, exp, sqrt } = Math
const { smoothstep, lerp } = T.MathUtils

// The same height field supports the scenery, actors' feet, and their contact shadows.
export function ground(x: number, z: number) {
  const valley = smoothstep(-z, 2.4, 10.6)
  const hill = 2.9 * exp(-((x + 2.7) ** 2 / 68 + (z + 21) ** 2 / 23))
  const edge = smoothstep(abs(x), 4, 16)
  const fold = .43 * sin(.46 * x + .26 * z) + .54 * cos(.53 * z - .13 * x)
  return -3.45 * valley + hill + edge * (fold - 1.1) - 1.3 * smoothstep(z, 5, 13)
    + .045 * sin(x * .77 + z * .24) + .055 * (cos(z * .95) - 1)
    + smoothstep(-z, 13, 25) * (2 + 2 * sin(.22 * x + .4 * z) + .8 * sin(.41 * x - .21 * z))
}

function skyDome() {
  const clouds = { value: 0 }, late = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { clouds, late },
    side: T.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww;
      }`,
    fragmentShader: `
      varying vec3 vRay;
      uniform float clouds, late;
      void main() {
        vec3 d = normalize(vRay);
        vec3 zenith = mix(vec3(.052,.365,.805),vec3(.065,.156,.31),clouds);
        vec3 horizon = mix(vec3(1.35,1.48,1.14),vec3(.57,.75,.79),clouds);
        horizon = mix(horizon,vec3(1.62,.75,.38),late);
        zenith = mix(zenith,vec3(.19,.165,.41),late);
        float h = clamp(d.y + .03, .0, 1.);
        vec3 c = mix(horizon, zenith, 1.-exp(-6.9*h));
        vec3 sun = normalize(vec3(-.85,.34-.22*late,-1.));
        float r = length(sun-d);
        c += vec3(1.65,1.14,.54)*(.72*exp(-5.5*r)+2.*exp(-17.*r)+4.*(1.-smoothstep(.046,.05,r)))*(1.-.94*clouds);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 18), material)
  mesh.frustumCulled = false
  mesh.renderOrder = -10
  return { mesh, clouds, late }
}

// A single hand-painted map keeps the path, planting beds, and tree shadows
// attached to the hill, including when seen from the farm at the bottom.
function paintMeadow(random: () => number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')!
  ctx.scale(46, 46)
  ctx.translate(22, 28)
  ctx.fillStyle = '#8eb951'
  ctx.fillRect(-23, -29, 46, 46)
  function pool(x: number, z: number, rx: number, rz: number, color: string, alpha: number) {
    ctx.save()
    ctx.translate(x, z)
    ctx.scale(rx, rz)
    ctx.globalAlpha = alpha
    const gradient = ctx.createRadialGradient(0, 0, .17, 0, 0, 1)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color + '00')
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  for (let i = 0; i < 580; i++) {
    pool(random() * 46 - 23, random() * 46 - 29, .4 + random() * 5, .4 + random() * 3,
      ['#fff47a', '#4c9950', '#3f8a39', '#bfdc4b'][i % 4]!, .15 + random() * .31)
  }
  pool(6, -4, 7, 6, '#286847', .67)
  pool(-.65, 1, 6, 5, '#e5d675', .39)
  pool(-2, -21, 10, 7, '#bad048', .46)
  const colors = ['#d6a74f', '#d1bc51', '#7a9846', '#a16d3c', '#d9a646']
  for (const [x, z, width, depth, index] of [
    [-17.5, -15.9, 5, 5.7, 0], [-12.1, -16.3, 3.7, 6.2, 3], [-15.7, -9.9, 6.2, 3.3, 2],
    [-5.9, -14.1, 6.8, 2.1, 4], [-4.9, -11.7, 7.4, 3.1, 3], [3.1, -15.9, 5.6, 6.1, 1],
    [-21, -22.2, 9.1, 4.5, 1], [8.9, -14, 7.7, 3.5, 0],
  ] as const) {
    ctx.save()
    ctx.translate(x, z)
    ctx.transform(1, -.052, .16, 1, 0, 0)
    ctx.beginPath()
    ctx.roundRect(0, 0, width, depth, .23)
    ctx.fillStyle = colors[index]!
    ctx.fill()
    ctx.clip()
    for (let k = 0; k < depth + .4; k += .38) {
      ctx.beginPath()
      ctx.moveTo(-.2, k)
      ctx.bezierCurveTo(width * .45, k - .21, width * .8, k + .24, width, k)
      ctx.strokeStyle = 'rgba(92,48,19,.38)'
      ctx.lineWidth = .16
      ctx.stroke()
      ctx.translate(0, .072)
      ctx.strokeStyle = 'rgba(247,222,133,.44)'
      ctx.lineWidth = .094
      ctx.stroke()
      ctx.translate(0, -.072)
    }
    ctx.restore()
  }
  const path = new Path2D()
  path.moveTo(-11, -27)
  path.bezierCurveTo(-11, -19, -5, -19, -7, -12)
  path.bezierCurveTo(-7.36, -9.25, -4.62, -7.46, -3.99, -6.01)
  path.bezierCurveTo(-2.72, -3.17, -4.04, -2.04, -2, 0)
  path.bezierCurveTo(-1.36, .63, -.83, .96, -.38, 1.12)
  const spur = new Path2D()
  spur.moveTo(-6.2, -16.5)
  spur.bezierCurveTo(-2.9, -15.9, .17, -15.48, -.2, -20)
  for (const track of [path, spur]) {
    const weight = track === path ? 1 : .55
    ctx.lineCap = 'round'
    for (let j = 0; j < 12; j++) {
      ctx.strokeStyle = j < 4 ? 'rgba(169,148,74,.15)' : 'rgba(229,188,113,.32)'
      ctx.lineWidth = weight * (2.28 - j * .115)
      ctx.stroke(track)
    }
    for (const dx of [-.35, .35]) {
      ctx.save()
      ctx.translate(dx * weight, 0)
      ctx.strokeStyle = 'rgba(255,224,151,.36)'
      ctx.lineWidth = weight * .22
      ctx.stroke(track)
      ctx.restore()
    }
  }
  pool(-.3, 1.21, 2.7, 2.5, '#adbe53', .83)
  for (let i = 0; i < 24000; i++) {
    const x = random() * 44 - 22, z = random() * 42 - 27
    ctx.fillStyle = i % 2 ? 'rgba(90,94,27,.12)' : 'rgba(255,244,145,.16)'
    ctx.fillRect(x, z, .03 + random() * .134, .026 + random() * .053)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return { texture, pool }
}

export function createLandscape() {
  let seed = 793
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const root = new T.Group()
  const sky = skyDome()
  root.add(sky.mesh)
  const { texture, pool } = paintMeadow(rand)
  const terrain = new T.PlaneGeometry(73, 65, 255, 238)
  const p = terrain.getAttribute('position')
  const uv = terrain.getAttribute('uv')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = -p.getY(i) - 5.5
    p.setXYZ(i, x, ground(x, z), z)
    uv.setXY(i, (x + 22) * 46 / 2048, 1 - (z + 28) * 46 / 2048)
  }
  terrain.computeVertexNormals()
  root.add(new T.Mesh(terrain, new T.MeshLambertMaterial({ map: texture })))

  // Layered silhouettes are real terrain rings, so the horizon continues
  // naturally around the camera when it looks back up from the lower fields.
  const mountainMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  for (let layer = 0; layer < 3; layer++) {
    const vertices: number[] = [], colors: number[] = [], faces: number[] = []
    const cold = new T.Color([0x4d9474, 0x377b80, 0x376c8b][layer])
    const warm = new T.Color([0x82af66, 0x619784, 0x859eaa][layer])
    const steps = 288
    for (let j = 0; j <= steps; j++) {
      const a = j / steps * PI * 2
      const u = a + layer * 2.18
      const shape = .52 * sin(8 * u) + .21 * sin(15 * u + 4) + .24 * sin(5 * u + .72)
        + .11 * sin(19 * u + 1.9) + .04 * sin(39 * u)
      const top = (4.9 + 1.85 * layer) * (1.08 + .67 * shape)
      for (let k = 0; k < 5; k++) {
        const r = 19 + 15 * layer + k * 4 + 1.7 * cos(8 * u - k * .3)
        const h = -6.3 + (top + 6.3) * sin(k * PI / 8)
        vertices.push(sin(a) * r, h, -cos(a) * r)
        const color = cold.clone().lerp(warm, (k / 4) * (.55 + .31 * sin(7 * u)))
        colors.push(color.r, color.g, color.b)
        const n = j * 5 + k
        if (j < steps && k < 4) faces.push(n, n + 5, n + 1, n + 1, n + 5, n + 6)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    root.add(new T.Mesh(geo, mountainMat))
  }

  const fieldMaterial = new T.MeshLambertMaterial({ vertexColors: true })
  const cube = new T.BoxGeometry()
  const round = new T.SphereGeometry(1, 9, 6)
  const cone = new T.ConeGeometry(1, 1, 12)
  const pole = new T.CylinderGeometry(.83, 1, 1, 8)
  const rock = new T.IcosahedronGeometry(1, 0)
  const foliage = new T.SphereGeometry(1, 10, 7)
  const pine = new T.LatheGeometry([
    new T.Vector2(.001, -.42), new T.Vector2(.92, -.49), new T.Vector2(1, -.435),
    new T.Vector2(.67, -.24), new T.Vector2(.36, .04), new T.Vector2(.03, .5),
  ], 12)
  for (const shape of [cube, round, cone, pole, rock, foliage, pine]) {
    const pos = shape.getAttribute('position'), color: number[] = []
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
      let light = .94 + .1 * y
      if (shape === foliage) {
        const d = 1 + sin(3 * x + 5 * z + y) * .075 + .04 * cos(x * 7 - 8 * y + z)
        pos.setXYZ(i, x * d, y * d, z * d)
        light = .83 + y * .39 + sin(5 * y - z + x) * .09
      }
      if (shape === pine) {
        const angle = Math.atan2(x, z)
        pos.setY(i, y + (.09 * sin(5 * angle) + .055 * cos(3 * angle)) * (.5 - y))
        light = .86 + .55 * y
      }
      color.push(light, light, Math.min(1.04, .19 + light * .8))
    }
    shape.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  }
  const items = new Map<T.Group, Map<T.BufferGeometry, { matrix: T.Matrix4, color: T.Color }[]>>()
  const frame = new T.Matrix4()
  const temp = new T.Object3D()
  let group = root
  function part(geo: T.BufferGeometry, color: number, x: number, y: number, z: number,
    sx: number, sy: number, sz: number, roll = 0, yaw = 0, tilt = 0) {
    if (!items.has(group)) items.set(group, new Map())
    const shapes = items.get(group)!
    if (!shapes.has(geo)) shapes.set(geo, [])
    temp.position.set(x, y, z)
    temp.rotation.set(tilt, yaw, roll)
    temp.scale.set(sx, sy, sz)
    temp.updateMatrix()
    shapes.get(geo)!.push({ matrix: temp.matrix.clone().premultiply(frame), color: new T.Color(color) })
  }
  function place(x: number, y: number, z: number, yaw = 0, scale = 1) {
    frame.makeRotationY(yaw).scale(new T.Vector3(scale, scale, scale)).setPosition(x, y, z)
  }
  function shadow(x: number, z: number, w: number, d: number) {
    pool(x + .22 * w, z + .15 * d, w * 1.28, d * 1.32, '#254932', .45)
    pool(x, z, w * .64, d * .66, '#253921', .51)
  }
  function tree(x: number, z: number, h: number, fir = false) {
    const bark = rand() < .5 ? 0x694125 : 0x744324
    place(x, ground(x, z), z, rand() * PI, h)
    shadow(x, z, h * .42, h * .37)
    part(pole, bark, 0, .235, 0, .044, .65, .044)
    if (fir) {
      for (let i = 0; i < 4; i++) {
        const w = .265 - .042 * i
        part(pine, [0x14564a, 0x1f6f55, 0x288159, 0x459a59][i]!, 0, .415 + i * .143,
          0, w, .435 - .024 * i, w, 0, i * 1.81)
      }
      return
    }
    const palette = rand() < .47 ? [0x357f42, 0x569531, 0x77a832, 0x94ba3e]
      : [0x246542, 0x428841, 0x619d36, 0x88b53d]
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4
      const r = .2 + rand() * .065
      const level = .53 + i * .054
      part(pole, bark, .108 * cos(a), level - .125, .105 * sin(a), .024, .34, .024, -.83, -a)
      part(foliage, palette[i % 3]!, .21 * cos(a), level, .21 * sin(a),
        r, r * (.91 + rand() * .22), r, -.21 + rand() * .42, a)
    }
    part(foliage, palette[3]!, .015, .81, .016, .269, .245, .254, .08)
  }
  for (const [x, z, height] of [
    [6.7, -1.2, 5.85], [-6.9, -2.63, 5.4], [-7.92, -3.72, 4.05],
    [1.81, -14.58, 3.4], [-11.2, -7.3, 3.9], [-13.74, -9.46, 3.6],
    [-9.5, -16.09, 3.8], [-5.0, -19.25, 3.28], [3.4, -18.5, 4.5],
  ] as const) tree(x, z, height)
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 8; i++) {
      const x = 3.32 + i * 1.67 + j * .54, z = -5.84 - j * 2.2 + rand() * .74
      tree(x, z, 4.5 + rand() * 2.36 + j * .46, true)
    }
  }
  for (const x of [-1, 1]) {
    for (let i = 0; i < 12; i++) tree(x * (9 + rand() * 7), 11.5 - i * 1.49, 3.3 + rand() * 4, rand() > .5)
    for (let i = 0; i < 16; i++) tree(x * (4.7 + rand() * 19), -21 - rand() * 5, 2.1 + rand() * 3, rand() > .68)
  }

  // Cottages have overhanging tile roofs, little chimneys, shutters, and exposed beams.
  function cottage(x: number, z: number, yaw: number, s: number, roof: number) {
    place(x, ground(x, z), z, yaw, s)
    shadow(x, z, 2.56 * s, 1.8 * s)
    const wood = 0x784228
    part(cube, 0xffe4ae, 0, .43, 0, 2.85, 2.45, 1.96)
    part(cube, 0xf7d7a1, 0, 1.33, 0, 1.96, 1.96, 1.94, PI / 4)
    part(cube, wood, 0, 1.59, 0, 2.92, .11, 2.035)
    for (const d of [-1, 1]) {
      part(cube, wood, d * 1.38, .68, .981, .094, 1.83, .085)
      part(cube, roof, d * .87, 2.08, 0, 2.25, .18, 2.57, -.64 * d)
      part(cube, 0x713421, d * .87, 2.015, 1.306, 2.27, .125, .106, -.64 * d)
      part(cube, 0x384946, d * .865, .97, .999, .526, .64, .067)
      for (const sign of [-1, 1])
        part(cube, 0x346f68, d * .865 + sign * .383, .97, 1.013, .208, .67, .064)
      part(cube, 0xffc57b, d * .865, .97, 1.042, .043, .65, .023)
      part(cube, 0xffcf8d, d * .865, .92, 1.043, .531, .042, .023)
      part(cube, wood, d * .865, .614, 1.047, .63, .071, .141)
    }
    part(pole, wood, 0, 2.04, .989, .181, .067, .181, 0, 0, PI / 2)
    part(cube, 0x875439, 0, .48, 1.009, .63, 1.42, .095)
    part(cube, 0xffcf81, .195, .62, 1.08, .072, .072, .069)
    part(cube, 0xa35736, -.946, 2.345, -.355, .36, 1.47, .403)
    part(cube, 0x85412d, -.946, 3.08, -.355, .48, .168, .528)
  }
  cottage(-10.1, -18.1, .16, 1.27, 0xbd4f25)
  cottage(-14.3, -16.92, .71, .91, 0xd37c30)
  cottage(-16.1, -20, .21, 1.14, 0x974330)
  cottage(-20, -21.6, -.29, 1.48, 0xd88733)
  cottage(5.62, -18.6, -.4, .98, 0xc14c2a)
  cottage(8.4, -16.7, -.8, .81, 0xe88537)

  const millX = -2.2, millZ = -19.12, millY = ground(millX, millZ)
  const mill = new T.Group(), blades = new T.Group()
  mill.position.set(millX, millY, millZ)
  mill.rotation.y = .19
  root.add(mill)
  group = mill
  frame.identity()
  shadow(millX, millZ, 2.84, 2.5)
  part(pole, 0xffefc4, 0, 1.67, 0, 1.5, 4.64, 1.5)
  part(pole, 0xad7745, 0, .052, 0, 1.57, .47, 1.57)
  part(pole, 0x854c2c, 0, 3.954, 0, 1.37, .235, 1.37)
  part(cone, 0xbe4223, 0, 4.897, 0, 1.68, 1.78, 1.68)
  part(round, 0xffb342, 0, 5.844, 0, .159, .204, .159)
  part(cube, 0x663920, 0, .73, 1.4, .69, 1.49, .11)
  for (const sign of [-1, 1]) {
    part(cube, 0x35545b, sign * .72, 2.41, 1.12, .394, .683, .147, 0, sign * .54)
    part(cube, 0x875231, sign * .708, 2.05, 1.14, .57, .116, .24, 0, sign * .54)
  }
  part(pole, 0x653922, 0, 3.93, 1.58, .188, 1.13, .188, 0, 0, PI / 2)
  blades.position.set(0, 3.93, 2.145)
  mill.add(blades)
  group = blades
  part(round, 0xd78d39, 0, 0, .071, .295, .295, .206)
  for (let i = 0; i < 4; i++) {
    frame.makeRotationZ(i * PI / 2)
    part(cube, 0x7e472a, 0, 1.542, 0, .123, 3.11, .128)
    part(cube, 0xfff0c6, .345, 2.022, -.029, .636, 2.06, .064)
    part(cube, 0xa8643b, .656, 2.012, 0, .042, 2.11, .091)
    for (let j = 0; j < 5; j++)
      part(cube, 0xb27a43, .341, 1.01 + j * .51, .033, .692, .039, .054)
  }
  group = root

  // Offset board ends on the rails follow the ground instead of intersecting it.
  function fence(ax: number, az: number, bx: number, bz: number, count: number) {
    const step = Math.hypot(bx - ax, bz - az) / count
    const yaw = Math.atan2(az - bz, bx - ax)
    for (let i = 0; i <= count; i++) {
      const x = lerp(ax, bx, i / count), z = lerp(az, bz, i / count)
      const y = ground(x, z)
      shadow(x, z, .33, .28)
      place(x, y, z, yaw)
      const lean = (rand() - .5) * .12
      const cap = .889 + rand() * .134
      part(cube, 0x996136, 0, cap / 2 - .05, 0, .134, cap + .16, .149, lean)
      part(cube, 0xc39757, -.5 * cap * lean, cap + .039, 0, .151, .045, .166, lean)
      if (i === count) continue
      const rise = ground(x + (bx - ax) / count, z + (bz - az) / count) - y
      for (const level of [.345, .704]) {
        part(cube, 0xad733e, step * .5, level + rise * .5, -.08, Math.hypot(step, rise) + .05,
          .113, .072, Math.atan2(rise, step))
        part(round, 0x593926, 0, level, .082, .02, .022, .015)
      }
    }
  }
  fence(-6.8, 2.34, -6.55, -2.16, 3)
  fence(-6.58, -2.24, -4.62, -3.91, 2)
  fence(.39, -3.88, 3.16, -4.47, 2)
  fence(7.3, 3.08, 6.37, -.85, 3)
  fence(-12.55, -8.49, -8.01, -8.1, 3)
  fence(-4.81, -14.35, -.19, -14.45, 3)

  function bush(x: number, z: number, size: number) {
    place(x, ground(x, z), z, rand() * PI, size)
    shadow(x, z, size * 1.04, size * .68)
    for (let j = 0; j < 5; j++) {
      const w = .25 + rand() * .28
      part(foliage, [0x347844, 0x43873e, 0x75a33a, 0x5b9331][j % 4]!,
        .57 * cos(j * 2.4), .24 * w, .394 * sin(j * 2.4), w, w * (.8 + rand() * .83), w)
    }
  }
  for (let i = 0; i < 82; i++) {
    const x = i < 22 ? 2.85 + rand() * 10 : (6.08 + rand() * 11) * (rand() < .5 ? 1 : -1)
    const z = i < 22 ? -5.85 - rand() * .9 : -7.4 + rand() * 14
    bush(x, z, .36 + rand() * .955)
  }
  for (let i = 0; i < 32; i++) bush(rand() * 24 - 16, -17 - rand() * 2.55, .56 + rand() * 1.38)
  for (let i = 0; i < 135; i++) {
    const z = -12 + rand() * 12
    const x = -2 + .41 * z + (rand() < .5 ? 1 : -1) * (.733 + rand() * .48)
    const s = .033 + rand() * .097
    place(x, ground(x, z), z)
    part(rock, [0xbca477, 0xa28967, 0xddc58c][i % 3]!, 0, .012, 0, s, s * .39, s * .68, 0, rand() * PI)
  }
  for (let row = 0; row < 8; row++) {
    for (let i = 0; i < 27; i++) {
      const x = -4.7 + i * .24 + row * .055
      const z = -11.63 + row * .39 - i * .012
      if (rand() < .12) continue
      place(x, ground(x, z), z, rand() * PI, .69 + rand() * .55)
      part(round, 0x599731, 0, .118, 0, .109, .112, .11)
      part(round, 0x9ebc43, .077, .109, 0, .052, .137, .067, -.826)
      part(round, 0x78ac36, -.07, .124, 0, .051, .13, .059, .71)
    }
  }

  // Tufts and tiny flowers are one flexible surface. Only the tips move.
  const grassPositions: number[] = [], grassColors: number[] = [], bend: number[] = []
  function vertex(x: number, y: number, z: number, color: T.Color, weight: number) {
    grassPositions.push(x, y, z)
    grassColors.push(color.r, color.g, color.b)
    bend.push(weight)
  }
  const petalColors = [0xfff7d2, 0xffcb35, 0xffeeac, 0xffa552, 0xf3c5cd].map(c => new T.Color(c))
  const greens = [0x4b9a39, 0x83ac37, 0xbacc53, 0x8aba35, 0xc7cd49].map(c => new T.Color(c))
  const deep = new T.Color(0x397632)
  const yellow = new T.Color(0xffb51a)
  function tuft(x: number, z: number, h: number, flower: boolean) {
    const y = ground(x, z) - .014
    const tip = greens[Math.floor(rand() * greens.length)]!
    const count = 3 + Math.floor(rand() * 3)
    for (let j = 0; j < count; j++) {
      const a = j * 2.4 + x
      const xx = x + .32 * h * cos(a), zz = z + .32 * h * sin(a)
      const w = h * (.076 + rand() * .119), l = h * (.74 + rand() * .6)
      vertex(xx + w, y, zz + w * sin(a), deep, 0)
      vertex(xx - w, y, zz - w * sin(a), deep, 0)
      vertex(xx + .55 * l * cos(a), y + l, zz + .55 * l * sin(a), tip, l)
    }
    if (!flower) return
    const r = h * (.286 + rand() * .17), top = y + h * 1.27
    const c = petalColors[Math.floor(rand() * petalColors.length)]!
    const a = rand() * PI, slope = .22 + rand() * .62
    vertex(x - .01, y, z, deep, 0)
    vertex(x + .01, y, z, deep, 0)
    vertex(x, top, z, tip, h)
    for (let i = 0; i < 10; i++) {
      const u = i * .2 * PI + a, v = u + .2 * PI
      const r1 = i % 2 ? r : r * .64, r2 = i % 2 ? r * .64 : r
      vertex(x, top, z, yellow, h)
      vertex(x + r1 * cos(u), top + .016 + slope * r1 * sin(u), z - r1 * sin(u), c, h)
      vertex(x + r2 * cos(v), top + .016 + slope * r2 * sin(v), z - r2 * sin(v), c, h)
    }
  }
  for (let patch = 0; patch < 420; patch++) {
    const px = rand() * 19 - 9.5, pz = rand() * 13 - 6.5
    const bloom = rand() < .28
    const density = 4 + rand() * 10
    for (let i = 0; i < density; i++) {
      const x = px + (rand() - .5) * 1.52, z = pz + (rand() - .5) * .87
      if (z < .97 && abs(x + 2 - z * .42) < 1) continue
      const central = smoothstep(Math.hypot(x, z), .79, 4.51)
      tuft(x, z, (.05 + rand() * .115) * (.64 + .59 * central), bloom && rand() < .6)
    }
  }
  const grassGeo = new T.BufferGeometry()
  grassGeo.setAttribute('position', new T.Float32BufferAttribute(grassPositions, 3))
  grassGeo.setAttribute('color', new T.Float32BufferAttribute(grassColors, 3))
  grassGeo.setAttribute('bend', new T.Float32BufferAttribute(bend, 1))
  const breeze = { value: 0 }, strength = { value: 0 }
  const grassMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  const grassNormals = new Float32Array(grassPositions.length)
  for (let i = 1; i < grassNormals.length; i += 3) grassNormals[i] = 1
  grassGeo.setAttribute('normal', new T.BufferAttribute(grassNormals, 3))
  grassMat.onBeforeCompile = program => {
    program.uniforms.meadowTime = breeze
    program.uniforms.meadowWind = strength
    program.vertexShader = 'attribute float bend; uniform float meadowTime, meadowWind;\n' +
      program.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float wave = sin(position.x * 1.8 + position.z * .7 - meadowTime * 1.9);
        transformed.x += bend * (.15 + .16 * wave + meadowWind * (.23 + .17 * wave));`)
  }
  root.add(new T.Mesh(grassGeo, grassMat))

  const clouds = new T.Group()
  root.add(clouds)
  group = clouds
  for (let j = 0; j < 15; j++) {
    const a = j / 15 * 2 * PI + .13
    const distance = 39 + rand() * 14
    place(sin(a) * distance, 7.05 + rand() * 7.64, -cos(a) * distance, -a, .62 + rand() * .77)
    for (let k = -3; k <= 3; k++) {
      const size = 1.7 - abs(k) * .29 + rand() * .41
      part(round, 0xfffcf3, 1.48 * k, size * .42 + rand() * .65, rand() - .5,
        size * 1.55, size * .87, size * 1.16)
    }
    part(round, 0xfff9e2, 0, .145, 0, 6.7, .56, 2.03)
  }
  const cloudMat = new T.MeshBasicMaterial({ color: 0xfffced, vertexColors: true, fog: false })
  for (const [parent, batches] of items) {
    for (const [geo, parts] of batches) {
      const mesh = new T.InstancedMesh(geo, parent === clouds ? cloudMat : fieldMaterial, parts.length)
      parts.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, color)
      })
      parent.add(mesh)
    }
  }

  function update(t: number, danger: number, dusk: number) {
    breeze.value = t
    strength.value = danger
    sky.clouds.value = danger
    sky.late.value = dusk
    clouds.rotation.y = t * .0028
    cloudMat.color.setRGB(1.38 - .96 * danger, 1.42 - .91 * danger - .45 * dusk, 1.32 - .74 * danger - .61 * dusk)
    blades.rotation.z = .735 - .33 * t
  }
  return { root, update }
}
