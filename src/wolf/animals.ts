import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Action = Partial<Record<'walk' | 'run' | 'graze' | 'alarm' | 'fallen' | 'leap' | 'look', number>>
type Point = [x: number, y: number, z: number]
type Pigment = number | ((color: T.Color, x: number, y: number, z: number) => void)

const { PI, sin, cos, max, min, sqrt, abs, atan2, acos } = Math
const { lerp, clamp, smoothstep } = T.MathUtils
const felt = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
const ink = 0x211d29
const glint: Pigment = c => c.setRGB(2.5, 2.4, 2.25)
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z)

function joint(parent: T.Group, x = 0, y = 0, z = 0) {
  const part = new T.Group()
  part.position.set(x, y, z)
  parent.add(part)
  return part
}

// All colour is baked into the geometry. Pack rigid pieces into a single mesh
// per joint so the entire flock can graze together even on smaller screens.
function part(parent: T.Group, geometry: T.BufferGeometry, pigment: Pigment) {
  const p = geometry.getAttribute('position')
  const colors = new Float32Array(p.count * 3)
  const c = new T.Color()
  for (let i = 0; i < p.count; i++) {
    if (typeof pigment === 'number') c.setHex(pigment)
    else pigment(c, p.getX(i), p.getY(i), p.getZ(i))
    c.toArray(colors, i * 3)
  }
  geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
  geometry.deleteAttribute('uv')
  const m = new T.Mesh(geometry, felt)
  parent.add(m)
  return m
}

function pack(parent: T.Group) {
  const pieces: T.BufferGeometry[] = []
  for (const child of [...parent.children]) {
    if (child instanceof T.Group) pack(child)
    if (!(child instanceof T.Mesh)) continue
    child.updateMatrix()
    pieces.push(child.geometry.applyMatrix4(child.matrix))
    parent.remove(child)
  }
  if (!pieces.length) return
  const mesh = new T.Mesh(mergeGeometries(pieces), felt)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  for (const piece of pieces) piece.dispose()
}

function oval(parent: T.Group, pigment: Pigment, x: number, y: number, z: number,
  w: number, h: number, d: number, n = 12) {
  const m = part(parent, new T.SphereGeometry(1, n, max(6, Math.floor(n * 0.68))), pigment)
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  return m
}

function sweep(parent: T.Group, pigment: Pigment, radius: number, ...points: Point[]) {
  const path = new T.CatmullRomCurve3(points.map(p => v(...p)))
  const tube = new T.TubeGeometry(path, points.length * 3, radius, 6)
  return part(parent, tube, pigment)
}

// Each station is an elliptical cross-section along the animal's spine or up
// a leg/ear. Receding fur tips and the muzzle have gently asymmetric profiles.
type Station = [x: number, y: number, z: number, width: number, depth: number]
function profile(parent: T.Group, pigment: Pigment, axis: 'y' | 'z', rings: Station[], count = 14) {
  const points: number[] = [], indices: number[] = []
  rings.forEach(([x, y, z, width, depth], i) => {
    for (let j = 0; j < count; j++) {
      const a = j * 2 * PI / count
      const r = depth * cos(a)
      if (axis === 'y') points.push(x + width * sin(a), y, z + r)
      else points.push(x + width * sin(a), y - r, z)
      if (i) {
        const b = i * count + j
        const c = i * count + (j + 1) % count
        indices.push(b - count, c - count, b, c - count, c, b)
      }
    }
  })
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return part(parent, shape, pigment)
}

function shade(top: number, bottom: number): Pigment {
  const dark = new T.Color(bottom)
  return (col, _, y) => col.setHex(top).lerp(dark, clamp(0.42 - y * 0.52, 0, 1))
}

// Sculpt one continuous puffy fleece. A soft maximum of overlapping tufts
// gives rounded ridges without leaving gaps between individual curls.
function fleece(parent: T.Group, color: number, center: Point, radii: Point,
  curls: number, seed: number, resolution: number) {
  const geo = new T.SphereGeometry(1, resolution, Math.floor(resolution * 0.7))
  const p = geo.getAttribute('position')
  const wisps: T.Vector3[] = []
  for (let i = 0; i < curls; i++) {
    const y = 1 - (2 * i + 1) / curls
    const a = i * 2.39996 + seed + 0.076 * sin(i * 8.26 + seed)
    const r = sqrt(1 - y * y)
    wisps.push(v(r * sin(a), y, r * cos(a)))
  }
  const valley = new T.Color(0xc5a58a)
  const buffer = new Float32Array(p.count * 3)
  const c = new T.Color()
  const u = new T.Vector3()
  for (let j = 0; j < p.count; j++) {
    u.fromBufferAttribute(p, j)
    let sum = 0
    for (const w of wisps) {
      const distance = 1 - u.dot(w)
      if (distance < 6 / curls) sum += Math.exp(-distance * curls * 2.65)
    }
    const fluff = clamp(1 + Math.log(sum + 0.0001) / 5.8, 0, 1)
    const r = 0.895 + 0.144 * fluff
    p.setXYZ(j, r * u.x, r * u.y, r * u.z)
    c.setHex(color).lerp(valley, (1 - fluff) * 0.21 + max(0, -u.y) * 0.45)
    c.toArray(buffer, j * 3)
  }
  geo.computeVertexNormals()
  // Average the duplicate normals at the seam of the UV sphere.
  const normals = geo.getAttribute('normal')
  for (let i = 0; i < p.count; i += resolution + 1) {
    const last = i + resolution
    u.fromBufferAttribute(normals, i).add(new T.Vector3().fromBufferAttribute(normals, last)).normalize()
    normals.setXYZ(i, u.x, u.y, u.z)
    normals.setXYZ(last, u.x, u.y, u.z)
  }
  geo.deleteAttribute('uv')
  geo.setAttribute('color', new T.BufferAttribute(buffer, 3))
  const m = new T.Mesh(geo, felt)
  m.position.set(...center)
  m.scale.set(...radii)
  parent.add(m)
}

// A two-link leg solved from the desired sole position. The front elbows fold
// backward and the hind knees forward. The paw remains level through stance.
function makeLeg(body: T.Group, side: number, end: number, wolf: boolean, coat: number) {
  const fore = end > 0
  const x = side * (wolf ? 0.14 : 0.144)
  const z = end * (wolf ? 0.326 : 0.261)
  const hipY = wolf ? -0.004 : -0.042
  const upper = joint(body, x, hipY, z)
  const a = wolf ? 0.323 : 0.217
  const b = wolf ? 0.327 : 0.226
  const lower = joint(upper, 0, -a)
  const foot = joint(lower, 0, -b)
  const pad = wolf ? 0.058 : 0.052
  if (wolf) {
    const pale = 0xa4a9b3, boot = 0x596071
    const thickness = fore ? 0.092 : 0.12
    profile(upper, shade(coat, 0x49546a), 'y', [
      [0, -a - 0.042, 0, 0, 0], [0, -a - 0.02, 0, 0.048, 0.052],
      [0, -a + 0.02, 0, 0.061, 0.077], [0, -a * 0.41, 0, thickness, thickness * 1.33],
      [0, 0, 0, thickness, thickness * 1.43], [0, 0.13, 0, 0.05, 0.065],
      [0, 0.17, 0, 0, 0],
    ])
    profile(lower, (c, _, y) => c.setHex(pale).lerp(new T.Color(boot), smoothstep(y, -b, -0.15)), 'y', [
      [0, -b - 0.014, 0, 0.01, 0.02], [0, -b, 0, 0.046, 0.045],
      [0, -b * 0.74, -0.013, 0.043, 0.047], [0, -b * 0.47, fore ? 0 : -0.037, 0.05, 0.057],
      [0, -0.07, fore ? 0 : -0.02, 0.052, 0.058], [0, 0, 0, 0.058, 0.054],
      [0, 0.04, 0, 0, 0],
    ])
    oval(foot, pale, 0, 0, 0.019, 0.069, pad, 0.098)
    for (const t of [-1, 0, 1]) oval(foot, 0xbcc0c5, t * 0.038, -0.02, 0.084 - 0.01 * abs(t), 0.032, 0.035, 0.044, 8)
  } else {
    oval(upper, coat, 0, -0.12, 0, 0.046, 0.143, 0.053)
    oval(upper, shade(0xfff5e1, 0xd6bda0), 0, -0.078, 0, 0.088, 0.121, 0.1)
    oval(lower, coat, 0, -0.103, 0, 0.04, 0.143, 0.041)
    oval(foot, ink, 0, 0, 0.008, 0.051, pad, 0.063, 10)
    for (const t of [-1, 1]) oval(foot, 0x382b31, t * 0.024, -0.015, 0.037, 0.03, 0.036, 0.043, 8)
  }

  function step(time: number, height: number, pitch: number, walk: number, run: number, jump: number, fall: number) {
    const phase = time * (wolf ? 7.1 : 8.1) + (side * end > 0 ? PI : 0)
    const gallop = time * (wolf ? 14.1 : 15.8) + (fore ? 0 : PI * 0.83) + side * 0.39
    const stride = wolf ? 0.215 : 0.155
    let reach = end * 0.018 + stride * (cos(phase) * walk + 1.59 * cos(gallop) * run)
    let lift = stride * (0.46 * max(0, sin(phase)) * walk + 0.94 * max(0, sin(gallop)) * run)
    reach = lerp(reach, end * (a + b) * 0.78, jump)
    lift = lerp(lift, (fore ? 0.36 : 0.26) * (wolf ? 1 : 0.75), jump)
    const h = lerp(height + hipY * cos(pitch) - z * sin(pitch) - pad - lift, 0.36, fall)
    const len = clamp(Math.hypot(reach, h), 0.1, a + b - 0.001)
    const angle = atan2(-reach, h)
    const bend = end * acos(clamp((a * a + len * len - b * b) / (2 * a * len), -1, 1))
    upper.rotation.x = angle + bend - pitch
    lower.rotation.x = -end * acos(clamp((len * len - a * a - b * b) / (2 * a * b), -1, 1))
    foot.rotation.x = -upper.rotation.x - lower.rotation.x - pitch + (lift - jump * end) * 0.36
    upper.rotation.z = side * (0.022 + fall * 0.125)
  }
  return step
}

function makeLegs(body: T.Group, wolf: boolean, coat: number) {
  const legs = []
  for (const side of [-1, 1]) for (const end of [-1, 1]) legs.push(makeLeg(body, side, end, wolf, coat))
  return legs
}

function makeEye(head: T.Group, side: number, wolf: boolean) {
  const mount = joint(head, side * (wolf ? 0.12 : 0.092), wolf ? 0.027 : 0.018, wolf ? 0.179 : 0.21)
  mount.rotation.y = side * (wolf ? 0.52 : 0.44)
  mount.rotation.z = wolf ? side * 0.23 : 0
  const eye = joint(mount)
  const shut = joint(mount)
  const width = wolf ? 0.053 : 0.045
  const height = wolf ? 0.042 : 0.053
  oval(eye, ink, 0, 0, 0, width + 0.004, height + 0.006, 0.019, 16)
  oval(eye, wolf ? 0xffdfa3 : 0xfff3da, 0, -0.002, 0.005, width, height, 0.019, 16)
  oval(eye, wolf ? 0xdb7827 : 0x754532, -side * 0.004, 0, 0.011, width * 0.85, height * 0.92, 0.019, 16)
  oval(eye, 0x1c1421, -side * 0.005, 0.003, 0.019, width * 0.61, height * 0.78, 0.016)
  oval(eye, glint, -0.012, 0.016, 0.034, 0.009, 0.01, 0.005, 9)
  oval(eye, glint, 0.012, -0.012, 0.033, 0.004, 0.004, 0.003, 7)
  sweep(shut, ink, 0.005, [-width, 0.003, 0.003], [0, -0.011, 0.011], [width, 0.003, 0.003])
  return (blink: number, alarm: number) => {
    eye.visible = blink < 0.89
    eye.scale.y = (1 - blink) * (1 + alarm * 0.13)
    shut.visible = !eye.visible
  }
}

export function createSheep(variant: number) {
  const root = new T.Group()
  const body = joint(root)
  const neck = joint(body, 0, 0.039, 0.272)
  const head = joint(neck, 0, 0.172, 0.219)
  const tail = joint(body, 0, 0.065, -0.428)
  const seed = variant * 1.797
  const coat = [0x543a33, 0x4a3737, 0x7b5540, 0x443138][variant % 4]!
  const wool = [0xfff5df, 0xf7eadc, 0xfff8e9][variant % 3]!
  const legs = makeLegs(body, false, coat)
  fleece(body, wool, [0, 0.02, -0.013], [0.344, 0.312, 0.52], 47, seed, 46)
  fleece(tail, wool, [0, 0, -0.103], [0.097, 0.109, 0.117], 9, seed, 16)
  oval(neck, shade(wool, 0xd2b697), 0, 0.063, 0.109, 0.176, 0.162, 0.212).rotation.x = -0.49
  if (variant % 3 === 0) {
    const band = variant % 2 ? 0x307d74 : 0xba4427
    const collar = new T.CylinderGeometry(0.178, 0.187, 0.056, 22).rotateX(0.68).translate(0, 0.084, 0.136)
    part(neck, collar, band)
    part(neck, new T.TorusGeometry(0.031, 0.01, 6, 14).translate(0, -0.044, 0.279), 0xab6121)
    profile(neck, shade(0xffca49, 0xc76f1d), 'y', [
      [0, -0.15, 0.282, 0.049, 0.05], [0, -0.136, 0.282, 0.057, 0.052],
      [0, -0.115, 0.282, 0.042, 0.042], [0, -0.085, 0.282, 0.033, 0.034],
      [0, -0.063, 0.282, 0, 0],
    ])
    oval(neck, 0x573324, 0, -0.152, 0.282, 0.017, 0.017, 0.017, 8)
  }
  oval(head, shade(coat, 0x372327), 0, -0.012, 0.044, 0.205, 0.218, 0.188, 22)
  oval(head, shade(0x98685c, 0x69443c), 0, -0.108, 0.194, 0.116, 0.085, 0.079, 18)
  const ears = [], eyes = []
  for (const s of [-1, 1]) {
    const ear = joint(head, s * 0.155, 0.064, 0.022)
    oval(ear, coat, s * 0.1, 0, 0, 0.13, 0.063, 0.044, 14)
    oval(ear, shade(0xedaa94, 0xae625e), s * 0.113, -0.002, 0.024, 0.093, 0.039, 0.024)
    ears.push(ear)
    eyes.push(makeEye(head, s, false))
    oval(head, 0x38202a, s * 0.027, -0.087, 0.266, 0.022, 0.012, 0.009).rotation.z = s * 0.34
    oval(head, 0xc17a70, s * 0.136, -0.059, 0.181, 0.031, 0.012, 0.01).rotation.y = s * 0.66
    sweep(head, 0x362026, 0.004, [0, -0.118, 0.273], [s * 0.019, -0.13, 0.268], [s * 0.04, -0.117, 0.266])
  }
  sweep(head, 0x362026, 0.0035, [0, -0.101, 0.272], [0, -0.118, 0.273])
  fleece(head, wool, [0, 0.147, 0.029], [0.221, 0.122, 0.2], 17, seed, 28)
  for (const s of [-1, 0, 1]) {
    oval(head, shade(wool, 0xead4be), s * 0.09, 0.136 + 0.014 * cos(seed + s), 0.165 - 0.027 * abs(s),
      0.079, 0.064, 0.067, 12)
  }
  pack(root)

  function pose(t: number, state: Action) {
    const fall = state.fallen ?? 0
    const live = 1 - fall
    const walk = (state.walk ?? 0) * live
    const run = (state.run ?? 0) * live
    const graze = (state.graze ?? 0) * live
    const alarm = (state.alarm ?? 0) * live
    const jump = (state.leap ?? 0) * live
    const time = t + seed
    const bob = 0.013 * sin(time * 16.2) * walk + 0.046 * sin(time * 15.8) * run
    const h = 0.507 + bob + 0.003 * cos(time * 3.3)
    const tilt = 0.025 * sin(time * 8.1) * walk + 0.088 * cos(time * 15.8) * run
    body.position.y = lerp(h, 0.319, fall)
    body.rotation.set(tilt, 0, (variant % 2 ? -1 : 1) * (fall * 1.49 + 0.018 * walk * cos(time * 8.1)))
    for (const leg of legs) leg(time, h, tilt, walk, run, jump, fall)
    const chew = cos(7.4 * time)
    neck.rotation.x = graze * (1.6 + 0.024 * chew) - alarm * 0.23 + fall * 0.45
    neck.position.z = 0.272 + graze * 0.123
    head.rotation.set(0.045 + 0.037 * live * sin(time * 2.9) - 0.768 * graze + alarm * 0.085,
      (state.look ?? 0) * 0.66 * live + 0.063 * live * sin(1.45 * time) + fall * (variant % 2 ? 0.165 : -0.165),
      live * 0.06 * cos(1.95 * time) + graze * 0.042 * chew)
    tail.rotation.set(-0.38 + live * (0.17 * sin(time * 3) + run * 0.42),
      0.28 * live * sin(time * 6.5), 0)
    const blink = max(fall, 1 - smoothstep(abs((time % 4.13) - 2.06), 0.018, 0.119))
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const ear = ears[i]!
      ear.rotation.set(0, s * (0.26 + 0.42 * run),
        s * (-0.37 + alarm * 0.68 + 0.047 * live * sin(time * 7 + s) + bob * 3.2 - fall * 0.48))
      eyes[i]!(blink, alarm)
    }
  }
  pose(0, {})
  return { root, pose }
}
