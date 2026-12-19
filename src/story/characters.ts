import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Role = 'girl' | 'grandma' | 'boy' | 'man' | 'woman'
type Pose = Partial<Record<'walk' | 'sit' | 'strike' | 'reach' | 'hug' | 'sleep' | 'smile'
  | 'lookUp' | 'cold' | 'bundle' | 'burned' | 'warmFeet' | 'swipe' | 'pickup', number>>
type XYZ = [number, number, number]
type Shade = (c: T.Color, x: number, y: number, z: number) => void

const { PI, sin, cos, sqrt, exp, abs } = Math
const mix = T.MathUtils.lerp
const v = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const wool = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
const gleam = new T.MeshBasicMaterial({ vertexColors: true })
const ivory = 0xffedce
const skin = 0xffc399
const lashes = 0x341c24
const gold = 0xe3a550
const scarf = 0xb32032

function joint(p: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  p.add(g)
  return g
}

function add(p: T.Object3D, geo: T.BufferGeometry, color: number, shade?: Shade, mat: T.Material = wool) {
  const a = geo.getAttribute('position')
  const cols = new Float32Array(a.count * 3)
  const ink = new T.Color()
  for (let i = 0; i < a.count; ++i) {
    ink.setHex(color)
    shade?.(ink, a.getX(i), a.getY(i), a.getZ(i))
    ink.toArray(cols, 3 * i)
  }
  geo.setAttribute('color', new T.BufferAttribute(cols, 3))
  geo.deleteAttribute('uv')
  const m = new T.Mesh(geo, mat)
  p.add(m)
  return m
}

// Combine the sculpted pieces of each rigid body part into one draw call.
function bake(p: T.Group) {
  for (const child of [...p.children]) if (child instanceof T.Group) bake(child)
  for (const mat of [wool, gleam]) {
    const parts = p.children.filter((x): x is T.Mesh => x instanceof T.Mesh && x.material === mat)
    if (!parts.length) continue
    const shapes = parts.map(m => {
      m.updateMatrix()
      m.removeFromParent()
      return m.geometry.applyMatrix4(m.matrix)
    })
    const merged = new T.Mesh(mergeGeometries(shapes), mat)
    merged.castShadow = mat === wool
    merged.receiveShadow = true
    p.add(merged)
  }
}

function oval(p: T.Object3D, col: number, x: number, y: number, z: number, w: number, h: number,
  d: number, n = 12, shade?: Shade, mat?: T.Material) {
  const m = add(p, new T.SphereGeometry(1, n, Math.max(6, n * 0.7)), col, shade, mat)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}

// A tapered spline is used for curls, embroidered hems and fine facial linework.
function curl(p: T.Object3D, col: number, r: number | number[], points: XYZ[], sides = 6) {
  const path = new T.CatmullRomCurve3(points.map(a => v(...a)))
  const n = Math.max(3, (points.length - 1) * (sides > 7 ? 5 : 3))
  const geo = new T.TubeGeometry(path, n, 1, sides, false)
  const a = geo.getAttribute('position')
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const c = path.getPointAt(u)
    let rad = r as number
    if (Array.isArray(r)) {
      const t = u * (r.length - 1)
      const j = Math.min(Math.floor(t), r.length - 2)
      rad = mix(r[j]!, r[j + 1]!, t - j)
    }
    for (let j = i * (sides + 1); j < (i + 1) * (sides + 1); j++) {
      a.setXYZ(j, mix(c.x, a.getX(j), rad), mix(c.y, a.getY(j), rad), mix(c.z, a.getZ(j), rad))
    }
  }
  return add(p, geo, col)
}

// Tailored cross sections. Each row gives height, width and front-to-back radius.
function drape(p: T.Group, col: number, rows: XYZ[], folds = 0, count = 24) {
  const vertices: number[] = [], indices: number[] = []
  rows.forEach(([y, w, d], i) => {
    for (let j = 0; j < count; j++) {
      const a = 2 * PI * j / count
      const f = 1 + folds * (cos(9 * a) + 0.45 * sin(5 * a)) * (1 - i / rows.length)
      vertices.push(w * sin(a) * f, y, d * cos(a) * f)
      if (!i) continue
      const b = i * count + j, c = i * count + (j + 1) % count
      indices.push(b - count, c - count, b, c - count, c, b)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return add(p, geo, col)
}

function face(head: T.Group, role: Role) {
  const girl = role === 'girl', old = role === 'grandma', hero = girl || old
  const blush = new T.Color(old ? 0xe77f74 : 0xf14a42)
  const shade = new T.Color(0xcb765f)
  const geo = new T.SphereGeometry(1, hero ? 64 : 20, hero ? 44 : 14)
  const a = geo.getAttribute('position')
  for (let j = 0; j < a.count; ++j) {
    const y = a.getY(j)
    const cheeks = Math.max(-y, 0)
    const taper = 1 + 0.09 * sin(cheeks * PI * 2) - 0.2 * cheeks
    a.setX(j, a.getX(j) * taper)
    a.setZ(j, a.getZ(j) * (1 + cheeks * 0.06))
  }
  geo.computeVertexNormals()
  const model = add(head, geo, old ? 0xffcca5 : skin, (ink, x, y, z) => {
    const spot = ((abs(x) - 0.57) / 0.246) ** 2 + ((y + 0.33) / 0.19) ** 2
    ink.lerp(shade, Math.max(0, 0.17 - 0.3 * y)).lerp(blush, z > 0 ? 0.85 * exp(-spot) : 0)
  })
  model.scale.set(0.394, 0.401, 0.37)
  const open: T.Group[] = [], shut: T.Group[] = [], brows: T.Group[] = []
  for (const s of [-1, 1]) {
    oval(head, 0xf4a581, s * 0.38, -0.074, 0, 0.064, 0.091, 0.055)
    const eye = joint(head, s * 0.148, -0.051, 0.342)
    eye.rotation.y = s * 0.35
    open.push(eye)
    const size = girl ? 1 : old ? 0.76 : 0.79
    const rim = 0.077 * size, h = 0.085 * size
    if (hero) {
      oval(eye, 0xffecde, 0, 0, 0, rim, h, 0.027, 22)
      oval(eye, 0x311824, -s * 0.006, 0.003, 0.014, rim * 0.82, h * 0.95, 0.025, 20)
      oval(eye, 0x9a5831, -s * 0.006, -0.003, 0.021, rim * 0.74, h * 0.85, 0.023, 20,
        (col, _, y) => col.multiplyScalar(0.58 - 0.48 * y))
      oval(eye, 0x251622, -s * 0.007, 0.006, 0.029, rim * 0.62, h * 0.72, 0.021, 18)
      oval(eye, 0xfffcf4, -0.018, 0.033, 0.048, 0.016, 0.017, 0.006, 10, undefined, gleam)
      oval(eye, 0xffdfb8, 0.024, -0.025, 0.043, 0.006, 0.007, 0.004, 8, undefined, gleam)
      curl(eye, lashes, [0.001, 0.008, 0.011, 0.009, 0.001],
        [[-s * rim, 0, 0.006], [-s * rim * 0.65, h * 0.8, 0.014], [0, h, 0.018],
          [s * rim * 0.8, h * 0.6, 0.013], [s * rim * 1.24, h * 0.58, 0.011]])
      curl(eye, lashes, [0.007, 0.005, 0.001],
        [[s * rim * 0.82, h * 0.63, 0.012], [s * rim * 0.96, h * 0.76, 0.01], [s * rim, h * 0.913, 0.009]])
    } else oval(eye, 0x291924, 0, 0, 0, 0.042, 0.067, 0.021)
    const lid = joint(head, s * 0.148, -0.057, 0.345)
    lid.rotation.y = s * 0.35
    curl(lid, lashes, [0.001, 0.008, 0.009, 0.001],
      [[-s * rim, 0.006, -0.005], [0, -0.018, 0.003], [s * rim * 0.69, -0.01, 0.003], [s * rim * 1.14, 0.013, -0.004]])
    shut.push(lid)
    const brow = joint(head, s * 0.145, 0.071, 0.339)
    brow.rotation.y = s * 0.38
    curl(brow, old ? 0x9a7559 : 0x522b22, [0.002, 0.013, 0.011, 0.001],
      [[-s * 0.078, 0.006, 0], [-s * 0.042, 0.015, 0.003], [s * 0.029, 0.015, 0], [s * 0.086, -0.009, -0.01]])
    brows.push(brow)
    if (girl) {
      for (const [x, y, z] of [[0.227, -0.136, 0.283], [0.252, -0.151, 0.255], [0.209, -0.159, 0.29]] as XYZ[])
        oval(head, 0xb65e44, x * s, y, z, 0.005, 0.005, 0.006, 6)
    }
    if (old) {
      const rim = add(head, new T.TorusGeometry(0.105, 0.006, 6, 32), 0xb6783b)
      rim.position.set(0.147 * s, -0.081, 0.386)
      rim.rotation.y = 0.22 * s
      curl(head, 0xb6783b, 0.006, [[0.249 * s, -0.079, 0.366], [0.32 * s, -0.054, 0.28], [0.386 * s, -0.049, 0.052]])
      oval(head, ivory, s * 0.39, -0.134, 0.027, 0.024, 0.027, 0.022)
    }
  }
  if (old) curl(head, 0xb6783b, 0.006, [[-0.053, -0.064, 0.404], [0, -0.044, 0.407], [0.053, -0.064, 0.404]])
  oval(head, old ? 0xf1a881 : 0xfb9577, 0, -0.128, 0.352, 0.046, 0.034, 0.043, 18)
  const mouth = joint(head, 0, -0.216, 0.321)
  const smile = joint(mouth), sad = joint(mouth)
  curl(smile, 0x8e4238, [0.002, 0.009, 0.009, 0.002],
    [[-0.084, 0.022, 0.002], [-0.032, 0, 0.001], [0.032, 0, 0.001], [0.084, 0.022, 0.002]])
  oval(sad, 0x783533, 0, 0, 0, 0.036, 0.014, 0.007)
  oval(sad, 0xcc6e64, 0, -0.009, -0.002, 0.025, 0.008, 0.007)
  return (time: number, asleep: number, happy: number, cold: number) => {
    const phase = ((time + (old ? 1.4 : 0.5)) % 4.45) - 2.2
    const blink = Math.max(asleep, T.MathUtils.smoothstep(0.119 - abs(phase), 0, 0.097))
    open.forEach((eye, i) => {
      eye.visible = blink < 0.9
      eye.scale.y = (1 - blink) * (1 - 0.15 * cold)
      shut[i]!.visible = !eye.visible
      brows[i]!.rotation.z = (i ? 1 : -1) * (0.19 * happy - 0.32 * cold - 0.1)
    })
    smile.visible = happy > 0.24
    smile.scale.y = 0.46 + 0.77 * happy
    sad.visible = !smile.visible
    sad.scale.y = 1 - 0.48 * cold
  }
}

function hair(head: T.Group, role: Role) {
  const old = role === 'grandma', girl = role === 'girl'
  const color = old ? 0xddd2c1 : girl ? 0x5a281b : 0x492c29
  const dark = old ? 0xbcaea1 : 0x44211b
  const light = old ? 0xefe4d2 : 0x894125
  oval(head, color, 0, 0.085, -0.08, 0.452, 0.418, 0.408, 32)
  oval(head, dark, 0, -0.063, -0.164, 0.431, 0.357, 0.309, 24)
  if (old) {
    oval(head, color, 0, 0.36, -0.32, 0.279, 0.231, 0.253, 22)
    for (let i = -3; i <= 3; i++)
      oval(head, i % 2 ? 0xe4daca : 0xd8cbbb, i * 0.062, 0.402 - i * i * 0.007, -0.328, 0.088, 0.224 - i * i * 0.007, 0.235, 14).rotation.z = i * -0.08
  }
  if (girl || old) {
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const off = i * 0.101
        const x = s * (0.381 - i * i * 0.012)
        curl(head, [color, dark, color, light][i]!, [0.064, 0.1, 0.104, 0.084, 0.001], [
          [x * 0.72, 0.338, 0.143 - off], [x, 0.149, 0.142 - off],
          [x * 1.063, -0.039, 0.121 - off], [x, -0.21, 0.06 - off],
          [s * 0.28, old ? -0.27 : -0.404, 0.04 - off],
        ], 10)
      }
      if (girl) {
        // Two locks twist together and open into little curls below their ties.
        for (let j = 0; j < 2; j++) {
          const plait: XYZ[] = []
          for (let k = 0; k < 9; k++) {
            const theta = PI * (k / 2 + j)
            plait.push([s * (0.33 + 0.042 * sin(theta) + 0.045 * cos(k * 0.68)), -0.21 - k * 0.053,
              0.082 + k * 0.026 + 0.035 * cos(theta)])
          }
          curl(head, j ? 0x6f321e : 0x4a211c, [0.082, 0.072, 0.064, 0.05, 0.04], plait, 9)
        }
        oval(head, 0x9c2330, s * 0.361, -0.62, 0.279, 0.071, 0.037, 0.072, 12).rotation.z = 0.21 * s
        curl(head, color, [0.036, 0.054, 0.035, 0.001],
          [[s * 0.36, -0.628, 0.28], [s * 0.376, -0.686, 0.302], [s * 0.344, -0.754, 0.319], [s * 0.393, -0.786, 0.313]], 9)
        curl(head, 0x70321c, [0.047, 0.042, 0.028, 0.015, 0.002],
          [[s * 0.361, 0.223, 0.183], [s * 0.355, 0.088, 0.22], [s * 0.384, -0.026, 0.193],
            [s * 0.351, -0.174, 0.197], [s * 0.408, -0.201, 0.196]], 9)
        curl(head, 0x8a4828, [0.01, 0.009, 0.002],
          [[s * 0.36, 0.15, 0.248], [s * 0.325, 0.066, 0.249], [s * 0.356, -0.06, 0.23]])
      }
    }
    // Off-centre part with individually modelled swept bangs.
    const partX = old ? 0 : 0.134
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const h = 0.059 * i
        const a = partX * (s < 0 ? 1 : 0.74)
        const below = old ? 0.063 : 0
        const points: XYZ[] = [
          [a, 0.31 + h * 0.44, 0.211 - h * 0.64],
          [mix(a, 0.32 * s, 0.33), 0.24 + h + below, 0.303 - h * 0.73],
          [mix(a, 0.32 * s, 0.7), 0.168 + h * 1.28 + below, 0.307 - h * 0.94],
          [0.326 * s, 0.141 + h * 1.15, 0.205 - h * 0.65],
          [0.418 * s, -0.038 + h, 0.143 - h * 0.71],
        ]
        curl(head, [color, old ? light : 0x75341f, color, old ? color : 0x672e1d][i]!,
          [0.027, 0.075, 0.081, 0.062, 0.002], points, 12)
        if (i < 3) curl(head, light, [0.001, 0.0045, 0.006, 0.003, 0.001],
          points.map(([x, y, z], j) => [x, y + 0.013, z + [0.024, 0.074, 0.082, 0.06, 0][j]!]))
      }
    }
    if (girl) {
      curl(head, 0x693221, [0.023, 0.031, 0.013, 0.002],
        [[0.098, 0.294, 0.297], [0.032, 0.179, 0.351], [-0.097, 0.12, 0.344], [-0.128, 0.076, 0.343]], 8)
      curl(head, 0x673320, [0.013, 0.008, 0.003, 0.001],
        [[0.116, 0.417, 0.128], [-0.07, 0.508, 0.128], [-0.204, 0.481, 0.076], [-0.297, 0.405, 0.063]])
      for (let j = 0; j < 24; j++) {
        const x = 0.36 * sin(12.23 * j), z = 0.203 * cos(j * 17.06)
        const y = 0.084 + 0.418 * sqrt(Math.max(0, 1 - x * x / 0.204 - (z + 0.08) ** 2 / 0.166))
        const r = 0.007 + 0.009 * (0.5 + 0.5 * sin(12.3 * j))
        oval(head, 0xe6ecfa, x, y, z, r, r * 0.75, r, 6)
      }
    }
  } else {
    const hat = role === 'boy' ? 0x436059 : role === 'woman' ? 0x643750 : 0x293044
    oval(head, color, 0.073, 0.237, 0.229, 0.327, 0.15, 0.131).rotation.z = 0.25
    oval(head, hat, 0, 0.224, 0.05, 0.529, 0.053, 0.463, 20)
    if (role === 'man') {
      drape(head, hat, [[0.2, 0.42, 0.38], [0.58, 0.4, 0.36], [0.61, 0.39, 0.348], [0.615, 0, 0]])
      drape(head, 0x80423c, [[0.235, 0.426, 0.386], [0.33, 0.419, 0.379]])
      for (const s of [-1, 1]) oval(head, dark, 0.067 * s, -0.187, 0.327, 0.103, 0.039, 0.041).rotation.z = -s * 0.24
    } else oval(head, hat, 0, 0.304, 0, 0.491, 0.255, 0.444, 18)
  }
}

function apron(skirt: T.Group) {
  const cloth = 0xd8b693
  // Follow the flared silhouette. The checkerboard of darns sits just above the fabric.
  const at = (u: number, t: number, lift = 0): XYZ => {
    const theta = u * (0.77 - t * 0.15)
    const wave = 1 + 0.02 * sin(9 * theta) * (1 - t)
    return [sin(theta) * mix(0.402, 0.234, t) * wave,
      mix(-0.334 + 0.009 * cos(u * PI * 2), 0.097, t),
      cos(theta) * mix(0.352, 0.219, t) * wave + lift]
  }
  function patch(u0: number, u1: number, t0: number, t1: number, col: number, lift: number) {
    const xyz: number[] = [], idx: number[] = []
    const n = 24, m = t1 - t0 > 0.4 ? 14 : 4
    for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
      xyz.push(...at(mix(u0, u1, j / n), mix(t0, t1, i / m), lift))
      const k = i * (n + 1) + j
      if (i && j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    add(skirt, geo, col)
  }
  patch(-1, 1, 0, 1, cloth, 0.005)
  patch(-1, 1, 0.046, 0.069, 0xa5725b, 0.009)
  patch(0.19, 0.69, 0.19, 0.433, 0x9f7267, 0.014)
  for (let i = 0; i < 5; ++i) {
    for (const t of [0.19, 0.433]) {
      const u = 0.23 + 0.1 * i
      curl(skirt, ivory, 0.0026, [at(u, t - 0.013, 0.02), at(u + 0.022, t + 0.014, 0.02)])
    }
  }
}

function costume(body: T.Group, skirt: T.Group, role: Role, coat: number) {
  const girl = role === 'girl', old = role === 'grandma'
  drape(body, coat, [[-0.014, 0.249, 0.205], [0.124, 0.229, 0.18], [0.319, 0.25, 0.202],
    [0.46, 0.263, 0.191], [0.546, 0.183, 0.161], [0.56, 0, 0]])
  oval(body, skin, 0, 0.556, 0, 0.128, 0.157, 0.123)
  if (girl) {
    drape(skirt, 0x76504c, [[-0.388, 0, 0], [-0.392, 0.357, 0.321], [-0.34, 0.37, 0.309], [-0.164, 0.29, 0.253], [0.062, 0.244, 0.201]], 0.065, 54)
    drape(skirt, coat, [[-0.374, 0.377, 0.322], [-0.362, 0.395, 0.326], [-0.309, 0.375, 0.308], [-0.254, 0.356, 0.292], [-0.164, 0.323, 0.263],
      [-0.065, 0.284, 0.232], [0.098, 0.232, 0.19]], 0.044, 54)
    drape(skirt, 0xb6745c, [[-0.359, 0.395, 0.328], [-0.344, 0.393, 0.327]], 0.045, 54)
    apron(skirt)
    drape(body, 0xbaa07e, [[0.059, 0.249, 0.21], [0.104, 0.242, 0.209]])
    for (const s of [-1, 1])
      curl(body, 0xba9273, 0.027, [[s * 0.162, 0.471, 0.136], [s * 0.144, 0.253, 0.176], [s * 0.137, 0.09, 0.164]])
    oval(body, 0xdbba93, 0, 0.237, 0.164, 0.166, 0.212, 0.052, 18)
  } else {
    const long = old || role === 'woman'
    drape(skirt, coat, [[long ? -0.661 : -0.179, 0, 0], [long ? -0.66 : -0.18, long ? 0.432 : 0.291, long ? 0.375 : 0.215],
      [-0.034, 0.267, 0.221], [0.132, 0.234, 0.185]], 0.027, 36)
    for (let j = 0; j < 3; j++) oval(body, gold, 0, 0.328 - 0.118 * j, 0.199, 0.021, 0.023, 0.015)
  }
  if (old) {
    drape(body, 0xeee1c6, [[0.326, 0.364, 0.254], [0.396, 0.361, 0.252], [0.508, 0.307, 0.213],
      [0.565, 0.2, 0.18], [0.577, 0.124, 0.14]], 0.021, 48)
    for (let i = -10; i <= 10; ++i) {
      const a = i * 0.155
      oval(body, 0xf2e4ca, 0.351 * sin(a), 0.325, 0.246 * cos(a), 0.033, 0.026, 0.026, 8)
    }
    oval(body, gold, 0, 0.39, 0.255, 0.059, 0.069, 0.025)
    oval(body, 0x418476, 0, 0.391, 0.269, 0.045, 0.052, 0.025)
  } else {
    const red = girl ? scarf : role === 'boy' ? 0xba813e : 0x8e4842
    oval(body, red, 0, 0.497, 0.018, 0.301, 0.103, 0.241, 24).rotation.z = 0.15
    oval(body, girl ? 0x941a2c : red, 0, 0.55, 0.007, 0.326, 0.116, 0.244, 24).rotation.z = -0.05
    if (girl) {
      oval(body, 0xc92534, 0, 0.566, 0.048, 0.316, 0.109, 0.227, 24).rotation.z = -0.132
      oval(body, 0xbe2737, 0.262, 0.474, 0.068, 0.101, 0.102, 0.108)
      curl(body, 0xe44c40, 0.006, [[-0.255, 0.562, 0.178], [-0.13, 0.521, 0.239],
        [0.047, 0.5, 0.237], [0.205, 0.506, 0.217]])
    }
  }
}

// Flowing scarf ends pivot separately with the wind.
function scarfTail(body: T.Group, second: boolean) {
  const tail = joint(body, 0.246, 0.499, -0.069)
  const points: XYZ[] = [[0, 0, 0], [0.167, -0.043, -0.032], [0.332, 0.001, -0.081],
    [0.508, 0.032, -0.222], [0.709, -0.059, -0.32]]
  const edge = new T.CatmullRomCurve3(points.map(a => v(...a)))
  const n = 28
  const geo = new T.TubeGeometry(edge, n, 1, 12)
  const p = geo.getAttribute('position')
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = edge.getPointAt(t)
    for (let j = i * 13; j < (i + 1) * 13; ++j) {
      const y = p.getY(j) - a.y
      p.setXYZ(j, a.x + 0.022 * (p.getX(j) - a.x), a.y + 0.085 * y, a.z + 0.027 * (p.getZ(j) - a.z) + 0.036 * y * sin(7 * t))
    }
  }
  geo.computeVertexNormals()
  add(tail, geo, second ? 0x891629 : scarf, (col, x) => {
    if (abs(x - 0.61) < 0.018 || abs(x - 0.669) < 0.015) col.setHex(0xf29c70)
  })
  for (let i = -4; i <= 4; i++) {
    const y = i * 0.018 - 0.059, z = -0.32 + i * 0.005
    curl(tail, second ? 0x891629 : 0xb0232d, [0.009, 0.008, 0.002],
      [[0.697, y, z], [0.738, y - 0.016, z - 0.018], [0.773 + 0.008 * cos(i), y - 0.031 + 0.006 * sin(i), z - 0.029]])
  }
  if (second) tail.scale.setScalar(0.79)
  return tail
}

function matches(p: T.Group, n: number, burned: boolean) {
  const bundle = joint(p)
  for (let i = 0; i < n; ++i) {
    const a = i * 2.4
    const r = sqrt(i) * 0.012
    const x = r * cos(a), z = r * sin(a), h = 0.212 + 0.025 * sin(4 * a) - (burned ? 0.06 : 0)
    const tip: XYZ = [x * 1.54, h, z * 1.47]
    curl(bundle, burned ? 0x8f6a45 : 0xf6c67c, n > 1 ? 0.009 : 0.011,
      [[x * 0.48, -0.08, z * 0.48], tip])
    oval(bundle, burned ? 0x251f20 : 0xaa2228, ...tip, 0.013, 0.021, 0.014, 8)
    if (burned) curl(bundle, 0x2e2725, 0.011, [[x * 1.39, h - 0.058, z * 1.36], tip])
  }
  return bundle
}

const axis = v(0, 1, 0)
const delta = v()
function link(g: T.Group, a: T.Vector3, b: T.Vector3) {
  g.position.copy(a)
  delta.subVectors(b, a)
  g.scale.y = delta.length()
  g.quaternion.setFromUnitVectors(axis, delta.normalize())
}

function limbs(body: T.Group, root: T.Group, s: number, role: Role, coat: number) {
  const girl = role === 'girl', old = role === 'grandma'
  const shoulder = v(0.234 * s, 0.421, 0)
  const upper = joint(body), lower = joint(body), hand = joint(body)
  const thigh = joint(root), shin = joint(root), foot = joint(root)
  const pants = girl ? 0xe6a188 : 0x413442
  oval(upper, coat, 0, 0.49, 0, 0.108, 0.76, 0.108)
  oval(lower, coat, 0, 0.405, 0, 0.099, 0.698, 0.099)
  drape(lower, girl ? 0x9a5553 : old ? 0xf2e1bb : coat,
    [[0.715, 0.082, 0.082], [0.737, 0.092, 0.092], [0.91, 0.09, 0.09], [0.94, 0.069, 0.069]], 0, 14)
  oval(hand, 0xfaad89, 0, 0, 0, 0.075, 0.085, 0.075, 14)
  if (girl || old) {
    oval(hand, skin, -s * 0.051, 0.035, 0.023, 0.037, 0.056, 0.039).rotation.z = s * 0.44
    for (let i = 0; i < 4; ++i) oval(hand, 0xffb492, -s * 0.007, 0.038 - 0.029 * i, 0.048,
      0.063 - 0.004 * i, 0.023, 0.032, 8).rotation.z = s * 0.07
  }
  oval(thigh, pants, 0, 0.5, 0, 0.095, 0.699, 0.095)
  oval(shin, pants, 0, 0.49, 0, 0.078, 0.713, 0.078)
  if (girl) {
    oval(foot, 0xe99179, 0, 0.013, 0.04, 0.077, 0.061, 0.127)
    oval(foot, 0xce6b62, 0, -0.006, 0.116, 0.082, 0.046, 0.077)
    for (let j = 0; j < 5; ++j) {
      const r = 0.024 - 0.002 * j
      oval(foot, 0xde7c75, s * (-0.059 + 0.03 * j), -0.019, 0.183 - j * j * 0.002, r, r, r * 1.4, 8)
    }
  } else {
    oval(foot, 0x372832, 0, 0.017, 0.051, 0.096, 0.083, 0.172)
    oval(foot, 0x291f23, 0, -0.035, 0.056, 0.103, 0.029, 0.179)
    oval(foot, 0x3d2b30, 0, 0.097, 0, 0.093, 0.14, 0.102)
  }
  return { s, shoulder, upper, lower, hand, thigh, shin, foot, elbow: v(), hip: v(), knee: v() }
}

// Keep the hem wrapped over the knees while sitting. All the apron stitches
// share the same deformation as the skirt, including during the transition.
function lap(skirt: T.Group) {
  const fabric = skirt.children[0] as T.Mesh
  const geo = fabric.geometry
  const seated = geo.clone()
  const p = seated.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const t = T.MathUtils.clamp((0.095 - y) / 0.49, 0, 1)
    const front = z / (0.195 + t * 0.137)
    const arch = T.MathUtils.smoothstep(front, -0.52, 0.68)
    const height = -0.13 + 0.225 * (1 - t) ** 2 + arch * (0.245 * t + 0.34 * sin(PI * t))
    p.setXYZ(i, x, height + front * 0.04, 0.343 * t + z * (1 - 0.59 * t))
  }
  seated.computeVertexNormals()
  geo.morphAttributes.position = [p]
  geo.morphAttributes.normal = [seated.getAttribute('normal')]
  fabric.updateMorphTargets()
  return (amount: number) => { fabric.morphTargetInfluences![0] = amount }
}

export function createCharacter(role: Role) {
  const girl = role === 'girl', old = role === 'grandma', child = girl || role === 'boy'
  const root = new T.Group()
  root.name = role
  const rig = joint(root)
  if (!child) rig.scale.set(old ? 1.37 : 1.29, old ? 1.2 : 1.27, 1.3)
  if (role === 'boy') rig.scale.setScalar(0.96)
  const body = joint(rig), head = joint(body), skirt = joint(body)
  const coat = { girl: 0x7f3741, grandma: 0x5d6b88, boy: 0x4d6366, man: 0x37384b, woman: 0x67445a }[role]
  if (!child) head.scale.set(0.8, 0.9, 0.8)
  const expression = face(head, role)
  hair(head, role)
  costume(body, skirt, role, coat)
  const tails = girl ? [scarfTail(body, false), scarfTail(body, true)] : []
  const arms = [-1, 1].map(s => limbs(body, rig, s, role, coat))
  const right = arms[0]!.hand, left = arms[1]!.hand
  const matchTip = joint(right, 0, 0.231, 0)
  const single = girl ? matches(right, 1, false) : null
  const stock = girl ? matches(left, 12, false) : null
  const spent = girl ? matches(left, 10, true) : null
  bake(root)
  const bend = girl ? lap(skirt) : null

  function pose(time: number, options: Pose = {}) {
    const { walk = 0, sit = 0, strike = 0, reach = 0, hug = 0, sleep = 0,
      smile = old ? 1 : 0, lookUp = 0, cold = 0, bundle = 0, burned = 0, warmFeet = 0,
      swipe = 0, pickup = 0 } = options
    const t = time * (1 - sleep)
    const phase = time * (child ? 7.8 : 5.65)
    const step = sin(phase) * walk
    const tremble = cold * 0.006 * sin(t * 24) * cos(t * 6.2)
    const breath = 0.007 * sin(2.58 * t) + 0.002 * sin(5.16 * t)
    const hipY = mix(0.746, 0.175, sit) + (abs(cos(phase)) * 0.032 - 0.019) * walk - 0.403 * pickup
    body.position.set(0.025 * step + tremble, hipY + breath, 0)
    body.rotation.set(0.052 * walk + 0.126 * sit + 0.077 * cold - 0.105 * hug + 0.62 * pickup,
      step * 0.086 + 0.15 * swipe, 0.032 * step + tremble)
    head.position.set(0, (child ? 0.91 : 0.88) - 0.063 * sit - 0.041 * sleep + breath, 0.032 + 0.026 * sit)
    head.rotation.set(0.045 + 0.043 * cold + 0.034 * sin(t * 1.281) - 0.403 * lookUp + 0.25 * sleep + 0.042 * step,
      0.061 * sin(t * 1.09) - strike * 0.172 - 0.064 * step + (old ? 0.32 : -0.37) * hug,
      -0.042 * cos(t * 1.33) + 0.151 * sleep + 0.025 * step + (old ? 0.1 : -0.16) * hug)
    expression(t, sleep, smile, cold)
    bend?.(sit)
    skirt.rotation.x = -body.rotation.x * sit + 0.045 * walk * cos(phase * 2)
    skirt.rotation.z = 0.041 * step
    tails.forEach((tail, i) => {
      tail.rotation.set(0.093 * sin(2.9 * t + i), 0.033 + 0.083 * cos(3.4 * t + i),
        -i * 0.28 + 0.065 * sin(3.65 * t + i) + 0.043 * cos(6.179 * t) - 0.47 * sleep)
    })

    for (const { s, shoulder, upper, lower, hand, thigh, shin, foot, hip, knee, elbow } of arms) {
      const longSkirt = old || role === 'woman'
      const zStep = s * step * (longSkirt ? 0.52 : 1)
      const lift = Math.max(0, s * cos(phase)) * walk * (longSkirt ? 0.24 : 1)
      const stretch = warmFeet * sit * (s < 0 ? 1 : 0.38)
      hip.set(s * 0.134, hipY, 0)
      foot.position.set(s * (0.142 + 0.012 * walk + stretch * 0.031),
        0.061 + 0.097 * lift + 0.052 * stretch, 0.24 * zStep + sit * 0.529 + 0.322 * stretch)
      foot.rotation.set(-0.16 * zStep - 0.4 * sit - 0.28 * stretch, s * 0.113, 0)
      knee.set(s * 0.142, (hipY + foot.position.y) * 0.5 + 0.262 * sit + 0.06 * lift - 0.174 * stretch,
        0.065 + 0.12 * zStep + 0.231 * sit + 0.108 * lift + 0.145 * stretch + 0.24 * pickup)
      link(thigh, hip, knee)
      link(shin, knee, foot.position)
      const take = s < 0 ? strike : 0
      const extend = s > 0 ? reach : 0
      const swing = -zStep * (girl ? 0.05 : 0.223)
      if (girl) {
        hand.position.set(s * (0.131 + 0.061 * walk + 0.252 * take + 0.167 * extend - 0.038 * sit),
          0.258 + 0.038 * cold + 0.052 * sit + 0.231 * take + 0.341 * extend + tremble,
          0.352 + 0.111 * sit + 0.117 * take + 0.168 * extend + swing)
        hand.rotation.set(-0.067 + 0.053 * take, s * 0.16, -s * 0.109 - 0.019 * take)
        if (s < 0) {
          hand.position.x += 0.32 * swipe
          hand.position.y -= 0.21 * swipe
          hand.rotation.z -= 0.77 * swipe
        }
        if (s > 0) hand.position.lerp(v(-0.157, 0.457, 0.542), bundle)
        if (s < 0) hand.position.lerp(v(-0.274, 0.459, 0.525), bundle)
        hand.position.lerp(v(s * 0.117, 0.192, 0.471), sleep)
      } else {
        const greet = old ? reach : extend
        hand.position.set(s * (0.331 + 0.097 * greet), -0.105 + 0.371 * greet + 0.079 * abs(zStep),
          0.057 + swing + 0.43 * greet)
        if (s < 0) hand.position.lerp(v(-0.21, 0.014, 0.424), pickup)
      }
      hand.position.lerp(v(s * (old ? 0.248 : 0.291), old ? 0.267 : 0.493, old ? 0.607 : 0.603), hug)
      elbow.lerpVectors(shoulder, hand.position, 0.51)
      elbow.x += s * (girl ? 0.129 : 0.058)
      elbow.y -= (girl ? 0.177 : 0.022) + 0.092 * hug
      elbow.z -= girl ? 0.069 : 0.097
      link(upper, shoulder, elbow)
      link(lower, elbow, hand.position)
    }
    if (single && stock && spent) {
      single.visible = burned < 0.5 && hug < 0.6
      stock.visible = burned < 0.5 && hug < 0.6
      spent.visible = burned >= 0.5
      matchTip.position.x = bundle * 0.056
    }
  }
  pose(0)
  return { root, matchTip, pose, feet: arms.map(a => a.foot), hands: arms.map(a => a.hand) }
}
