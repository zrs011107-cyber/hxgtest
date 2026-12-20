import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Role = 'boy' | 'farmer' | 'woman' | 'elder'
export type PersonPose = Partial<Record<'walk' | 'run' | 'idle' | 'bored' | 'idea' | 'call'
  | 'laugh' | 'fear' | 'cry' | 'work' | 'angry' | 'shake' | 'talk' | 'shrug' | 'look', number>>
type Point = [number, number, number]
type Tint = (c: T.Color, x: number, y: number, z: number) => void

const { sin, cos, PI, sqrt, abs, exp, max, min } = Math
const { lerp, clamp, smoothstep } = T.MathUtils
const vector = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const fabric = new T.MeshStandardMaterial({ roughness: 0.88, vertexColors: true })
const glint = new T.MeshBasicMaterial({ vertexColors: true })
const ink = 0x392127, brass = 0xf2ae45, red = 0xe53928, cream = 0xffe4a9
const up = vector(0, 1, 0)

const wardrobe = {
  boy:    { skin: 0xffbb85, hair: 0x462129, shirt: 0xffb21f, pants: 0x255889, trim: 0xd67b1c },
  farmer: { skin: 0xe89e6d, hair: 0x472523, shirt: 0x2c9387, pants: 0x434665, trim: 0xc8e3bb },
  woman:  { skin: 0xffba8c, hair: 0x48262c, shirt: 0xf8bd77, pants: 0x167874, trim: 0xffe4b4 },
  elder:  { skin: 0xe7a274, hair: 0xe6d7b5, shirt: 0x47689b, pants: 0x403850, trim: 0x91b8ce },
}

function joint(parent: T.Group, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

function piece(g: T.Group, color: number, geo: T.BufferGeometry, tint?: Tint, highlight = false) {
  const p = geo.getAttribute('position')
  const colors = new Float32Array(p.count * 3)
  const c = new T.Color()
  for (let i = 0; i < p.count; i++) {
    c.setHex(color)
    tint?.(c, p.getX(i), p.getY(i), p.getZ(i))
    c.toArray(colors, i * 3)
  }
  geo.deleteAttribute('uv')
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  const mesh = new T.Mesh(geo, highlight ? glint : fabric)
  g.add(mesh)
  return mesh
}

// Keep independently moving joints separate, merging the sewn and sculpted details on each.
function finish(group: T.Group) {
  for (const child of group.children) if (child instanceof T.Group) finish(child)
  for (const mat of [fabric, glint]) {
    const raw = group.children.filter((m): m is T.Mesh => m instanceof T.Mesh && m.material === mat)
    if (!raw.length) continue
    const geometries = raw.map(m => {
      m.updateMatrix()
      m.removeFromParent()
      return m.geometry.applyMatrix4(m.matrix)
    })
    const mesh = new T.Mesh(mergeGeometries(geometries), mat)
    mesh.castShadow = mesh.receiveShadow = mat === fabric
    group.add(mesh)
    for (const geo of geometries) geo.dispose()
  }
}

function oval(g: T.Group, color: number, x: number, y: number, z: number,
  rx: number, ry: number, rz: number, n = 12, tint?: Tint, highlight = false) {
  const shape = piece(g, color, new T.SphereGeometry(1, n, max(6, Math.round(n * 0.68))), tint, highlight)
  shape.position.set(x, y, z)
  shape.scale.set(rx, ry, rz)
  return shape
}

function cord(g: T.Group, color: number, points: Point[], thickness: number | number[], sides = 7) {
  const path = new T.CatmullRomCurve3(points.map(p => vector(...p)))
  const steps = points.length === 2 ? 1 : (points.length - 1) * 4
  const geo = new T.TubeGeometry(path, steps, 1, sides)
  const p = geo.getAttribute('position')
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const c = path.getPointAt(u)
    let r: number
    if (typeof thickness === 'number') r = thickness
    else {
      const t = u * (thickness.length - 1)
      const j = min(Math.floor(t), thickness.length - 2)
      r = lerp(thickness[j]!, thickness[j + 1]!, t - j)
    }
    for (let j = i * (sides + 1); j < (i + 1) * (sides + 1); j++) {
      p.setXYZ(j, lerp(c.x, p.getX(j), r), lerp(c.y, p.getY(j), r), lerp(c.z, p.getZ(j), r))
    }
  }
  return piece(g, color, geo)
}

// Rings are specified from hem to collar, as [height, width, depth].
function tailor(g: T.Group, color: number, rows: Point[], flutes = 0, sides = 26) {
  const coords: number[] = [], idx: number[] = []
  rows.forEach(([h, w, d], i) => {
    for (let k = 0; k < sides; k++) {
      const a = 2 * PI * k / sides
      const s = 1 + flutes * (cos(9 * a) + 0.45 * sin(4 * a)) * (1 - i / rows.length)
      coords.push(w * s * sin(a), h, d * s * cos(a))
      const v = i * sides + k, u = i * sides + (k + 1) % sides
      if (i) idx.push(v - sides, u - sides, v, u - sides, u, v)
    }
  })
  const geo = new T.BufferGeometry()
  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.computeVertexNormals()
  return piece(g, color, geo)
}

function hoop(g: T.Group, color: number, y: number, r: number, tube: number, depth = 1) {
  const ring = piece(g, color, new T.TorusGeometry(r, tube, 6, 38))
  ring.rotation.x = PI / 2
  ring.position.y = y
  ring.scale.y = depth
  return ring
}

function strawHat(g: T.Group, scale: number, ribbon: number) {
  const hat = joint(g)
  hat.scale.setScalar(scale)
  tailor(hat, 0xd89438, [[-0.039, 0, 0], [-0.037, 0.42, 0.4], [-0.044, 0.555, 0.523],
    [-0.019, 0.555, 0.523], [0.025, 0.351, 0.333], [0.029, 0, 0]], 0.011, 40)
  hoop(hat, 0xf7c35d, -0.03, 0.552, 0.015, 0.94)
  for (let i = 0; i < 5; i++) {
    const r = 0.36 + 0.034 * i
    hoop(hat, i % 2 ? 0xe7aa42 : 0xf7c963, 0.026 - 0.0075 * i, r, 0.007, 0.945)
  }
  tailor(hat, 0xf5bd56, [[0.006, 0.37, 0.342], [0.08, 0.354, 0.327], [0.174, 0.315, 0.292],
    [0.209, 0.264, 0.239], [0.233, 0.185, 0.162], [0.255, 0.05, 0.041], [0.255, 0, 0]])
  tailor(hat, ribbon, [[0.026, 0.373, 0.35], [0.05, 0.371, 0.345], [0.094, 0.358, 0.335]])
  hoop(hat, 0xffcf72, 0.097, 0.352, 0.007, 0.93)
  for (let i = 0; i < 52; i++) {
    const a = i * 2 * PI / 52
    cord(hat, 0xc78632, [[.38 * sin(a), .024, .36 * cos(a)],
      [.53 * sin(a), -.013, .5 * cos(a)]], .003, 4)
  }
  return hat
}

function hairstyle(head: T.Group, role: Role) {
  const { hair } = wardrobe[role]
  const boy = role === 'boy', old = role === 'elder', woman = role === 'woman'
  const mid = old ? 0xc9b79f : boy ? 0x592826 : 0x532d2b
  const light = old ? 0xffedcf : 0x874332
  oval(head, hair, 0, .068, -.074, .383, .362, .361, 28)
  oval(head, hair, 0, -.05, -.111, .355, .278, .303, 20)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const z = .121 - .104 * i
      cord(head, i === 0 ? mid : hair,
        [[s * .249, .219, z + .045], [s * .34, .118, z], [s * .349, .038, z - .01],
          [s * (.324 + .015 * i), -.044 - .06 * i, z + .01]], [.055, .066, .049, .004], 9)
    }
  }
  if (old) {
    oval(head, hair, 0, .31, -.274, .196, .181, .185, 16)
    oval(head, 0x567990, 0, .296, -.238, .204, .051, .172, 16)
  }
  if (woman) {
    const kerchief = joint(head, 0, .067, -.055)
    oval(kerchief, 0xc34232, 0, .105, -.013, .417, .327, .395, 26)
    for (const s of [-1, 1]) {
      cord(kerchief, 0xfaac62, [[0, .34, .248], [s * .197, .281, .262],
        [s * .332, .164, .195], [s * .387, .042, .097]], .016)
      for (let i = 0; i < 3; i++) {
        const x = .083 + .093 * i
        oval(kerchief, 0xffce83, s * x, .391 - x * x * 1.26, .166 - i * .008, .018, .018, .019)
      }
    }
    oval(kerchief, 0xa73223, -.316, .046, -.249, .093, .081, .088)
    for (let i = 0; i < 2; i++) cord(kerchief, i ? 0xc8442e : 0xe85534, [
      [-.328, .046, -.242], [-.413, .006, -.229 - i * .079], [-.49 + i * .084, -.092 - i * .067, -.233]
    ], [.036, .062, .004])
  }
  // Swept, tapered locks leave the brows free to move.
  for (const s of [-1, 1]) {
    const count = boy ? 5 : 3
    for (let i = 0; i < count; i++) {
      const u = i / count
      const x = (boy ? -.096 : -.018) + s * .068 * u
      const tipX = s * (.102 + .308 * u)
      const tipY = (boy ? .096 : .15) + .079 * sin(PI * u) + (s < 0 ? .043 : 0)
      const z = .345 - .21 * u * u
      const lock: Point[] = [[x, .33, .102], [lerp(x, tipX, .34), .324 + .037 * u, z * .65],
        [lerp(x, tipX, .8), tipY + .092, z * .93], [tipX, tipY, z]]
      cord(head, i % 2 ? hair : mid, lock, [.051, .111, .076, .001], 11)
      cord(head, light, lock.map(([a,b,c], j) =>
        [a, b + .032, c + [.046,.095,.063,.002][j]!] as Point), [.001, .005, .003, .001])
    }
  }
  if (boy) {
    const peaks: Point[][] = [
      [[-.206,.259,.083],[-.15,.39,.057],[-.22,.463,.023],[-.286,.461,.01]],
      [[-.146,.277,.005],[-.071,.41,.024],[.007,.452,.016],[.085,.425,.048]],
      [[.072,.296,-.03],[.193,.376,-.021],[.253,.363,-.015],[.327,.351,.008]],
    ]
    peaks.forEach((path, i) => cord(head, i === 1 ? mid : hair, path, [.069,.064,.039,.002], 9))
    for (let i = 0; i < 6; i++) {
      const a = PI + .46 * (i - 2.5)
      oval(head, i % 2 ? hair : mid, .271 * sin(a), .026, .305 * cos(a) - .068,
        .139,.207,.109,14).rotation.z = .4 * sin(a)
    }
  }
  if (role === 'farmer') {
    const hat = strawHat(head, 1.06, 0x9b4a2b)
    hat.position.set(0, .243, -.017)
    hat.rotation.set(-.084, -.1, -.045)
  }
}

// A curved mouth patch follows the round cheeks. Its edges move independently
// for an open shout, a crooked smile, a laugh with teeth, or a trembling lip.
function makeMouth(head: T.Group) {
  const n = 22, rows = 7
  const pos = new T.BufferAttribute(new Float32Array((n + 1) * rows * 3), 3)
  const colors = new T.BufferAttribute(new Float32Array(pos.array.length), 3)
  const triangles: number[] = []
  for (let j = 0; j < rows; j++) for (let i = 0; i <= n; i++) {
    const k = (n + 1) * j + i
    if (i && j) triangles.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', pos)
  geo.setAttribute('color', colors)
  geo.setIndex(triangles)
  const fill = new T.MeshBasicMaterial({ vertexColors: true })
  const mesh = new T.Mesh(geo, fill)
  mesh.frustumCulled = false
  head.add(mesh)
  const palate = new T.Color(0x5c2027), tongue = new T.Color(0xf8877a), teeth = new T.Color(0xfff4dc)
  const color = new T.Color()
  return (width: number, h: number, curve: number, smile: number) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n * 2 - 1
      const x = u * width
      const aperture = h * sqrt(max(0, 1 - u*u))
      for (let j = 0; j < rows; j++) {
        const f = j / (rows - 1)
        const y = -.18 + curve * u*u + (2*f - 1) * aperture
        const z = .325 * sqrt(max(0, 1 - (x/.349) ** 2 - (y/.35) ** 2)) + .0038
        const k = j * (n + 1) + i
        pos.setXYZ(k, x, y, z)
        const open = smoothstep(h, .012, .036)
        color.copy(palate).lerp(tongue, open * (1 - smoothstep(f + u*u*.43, .13, .42)))
        color.lerp(teeth, open * smile * smoothstep(f, .68, .82))
        colors.setXYZ(k, color.r, color.g, color.b)
      }
    }
    pos.needsUpdate = colors.needsUpdate = true
  }
}

function face(head: T.Group, role: Role) {
  const { hair, skin } = wardrobe[role]
  const boy = role === 'boy', old = role === 'elder', woman = role === 'woman'
  const cheek = new T.Color(0xfb6340)
  const shade = new T.Color(0xc16746)
  oval(head, skin, 0, 0, 0, .349, .35, .325, boy ? 62 : 42, (c,x,y,z) => {
    const spot = ((abs(x)-.58)/.245)**2 + ((y+.315)/.18)**2
    c.lerp(shade, .05 + .24 * max(0,-y)).lerp(cheek, z > 0 ? .74 * exp(-spot) : 0)
  })
  const eyes = [-1, 1].map(s => {
    oval(head, skin, s*.337, -.055, .023, .066, .085, .059)
    oval(head, 0xe68157, s*.352, -.054, .068, .037, .051, .017)
    if (woman) oval(head, brass, s*.359, -.128, .054, .021, .026, .023)
    const eye = joint(head, s*.132, -.037, .297)
    eye.rotation.y = s*.37
    const size = boy ? 1 : woman ? .89 : .8
    const wide = .071*size, high = .079*size
    oval(eye, 0xfff5e1, 0,0,0, wide, high, .028, 22)
    const iris = joint(eye, -s*.005, 0,.016)
    oval(iris, ink, 0,.002,.003, wide*.806, high*.954,.023,18)
    oval(iris, 0xa65827, 0,-.003,.009, wide*.734, high*.839,.021,18,
      (c,_,y) => c.multiplyScalar(.64 - .51*y))
    oval(iris, 0x2a1823, 0,.006,.016,wide*.605, high*.704,.019,18)
    oval(iris, 0xfffcde, -.016,.027,.034,.015,.015,.004,12,undefined,true)
    oval(iris, 0xffdca6, .02,-.021,.032,.006,.006,.004,8,undefined,true)
    cord(eye, ink, [[-s*wide,.003,.007],[-s*wide*.67,high*.8,.015],[0,high,.019],
      [s*wide*.69,high*.74,.015],[s*wide*1.11,high*(woman?.61:.21),.009]],
      [.001,.007,.011,.009,.001])
    const lid = joint(head,s*.132,-.043,.306)
    lid.rotation.y = s*.37
    cord(lid, ink, [[-s*wide,0,0],[0,.021,.006],[s*wide,.002,0]],
      [.002,.011,.009,.002])
    const brow = joint(head,s*.133,.063,.299)
    brow.rotation.y = s*.386
    cord(brow, old ? 0xb6a68f : hair, [[-s*.066,.001,.003],[-s*.032,.015,.003],
      [s*.03,.012,.003],[s*.076,-.004,-.011]], [.005,.013,.011,.002],8)
    if (boy) {
      for (const [x,y] of [[.172,-.124],[.192,-.143],[.209,-.115]] as const) {
        const z = .325 * sqrt(1-(x/.349)**2-(y/.35)**2)
        oval(head, 0xb86242, s*x,y,z, .005,.005,.004,7)
      }
    }
    if (old || role === 'farmer') {
      cord(head, hair, [[s*.002,-.135,.31],[s*.057,-.136,.303],[s*.093,-.15,.291],
        [s*.134,-.143,.27]], [.021,.03,.023,.003], 9)
      if (old) {
        cord(head, hair, [[s*.24,-.19,.157],[s*.19,-.25,.187],[s*.074,-.3,.167],[0,-.33,.124]],
          [.006,.025,.047,.033], 10)
      }
    }
    const tear = joint(head)
    if (boy) {
      oval(tear, 0x82d3f1, 0,0,0,.017,.027,.014,12)
      oval(tear, 0xe4ffff, -.004,.008,.012,.005,.011,.004,8,undefined,true)
      cord(tear, 0xafe5f8, [[0,.009,0],[0,.04,0],[0,.08,0]],[.014,.009,.001])
    }
    return { s,eye,iris,lid,brow,tear }
  })
  oval(head, role === 'farmer' ? 0xe48356 : 0xf4976a, 0,-.105,.317,
    boy || woman ? .036 : .049, old ? .042 : .031, .037,18)
  if (old) {
    cord(head, hair, [[0,-.255,.223],[0,-.311,.203],[0,-.37,.167],[0,-.415,.135]],
      [.061,.09,.053,.002],12)
  }
  const mouth = makeMouth(head)
  return (t:number, pose: Required<PersonPose>) => {
    const { bored, laugh, idea, fear, cry, angry, call, talk, look, shrug } = pose
    const blink = smoothstep(.113 - abs((t % 3.71) - 1.5), 0, .102)
    const squint = max(laugh,cry*(.82+.18*cos(7*t)))
    const wide = max(idea, fear)
    for (const { s,eye,iris,lid,brow,tear } of eyes) {
      eye.visible = max(blink,squint) < .86
      eye.scale.y = (1-max(blink,squint)) * (1 + .19*wide - .41*bored - .18*angry - .14*shrug)
      iris.position.x = -s*.005 + look*.013
      iris.position.y = -.009*bored + .009*idea - .009*cry
      iris.scale.setScalar(1-.24*fear-.07*idea)
      lid.visible = !eye.visible
      lid.scale.y = laugh > .5 ? 1.05 : cry > .5 ? .62 : -.53
      brow.position.y = .065 + .027*wide + .009*call - .012*angry - .023*bored
        + s*(.016*shrug + .014*idea)
      brow.rotation.z = s*(.47*angry - .35*fear - .38*cry - .14*bored + .11*call - .025)
      tear.visible = boy && cry > .08
      if (tear.visible) {
        const phase = (t*1.36 + (s+1)*.31) % 1
        const x = .154 + .02*phase
        const y = -.089 - .249*phase
        const z = .325 * sqrt(max(0,1-(x/.349)**2-(y/.35)**2))
        const drop = min(1, phase*10, (1-phase)*4) * cry
        tear.scale.setScalar(drop)
        tear.position.set(x*s,y,max(.18,z+.012))
        tear.rotation.x = -.48 - .52*phase
      }
    }
    const speech = talk*(.56+.27*sin(19*t)+.17*cos(26*t))
    const breath = .81 + .13*cos(13.2*t) + .06*sin(21*t)
    const motion = max(laugh,call,cry,fear,angry,bored,speech)
    const corner = (boy ? .015 : .007) * (1-motion) + idea*.019 + laugh*.042
      - .024*cry - .017*angry - .011*bored - .012*fear
    const width = .062+.048*laugh+.012*call+.017*cry-.014*fear+.01*idea-.026*bored
    const opening = .007 + max(.053*call*breath,.054*laugh*(.88+.12*sin(18*t)),
      .037*fear,.034*cry*(.85+.15*cos(14*t)),.037*speech,.006*bored)
    mouth(width,opening,corner,laugh)
  }
}

function clothing(torso: T.Group, role: Role) {
  const { shirt, skin, pants, trim } = wardrobe[role]
  const boy = role === 'boy', woman = role === 'woman'
  // The upper body uses the child's dimensions; adult proportions stretch the torso alone.
  tailor(torso,shirt,[[-.032,.04,.08],[-.027,.193,.142],[.067,.188,.142],[.16,.177,.134],
    [.296,.183,.148],[.348,.203,.135],[.381,.163,.114],[.412,.115,.093],[.41,0,0]],.011)
  oval(torso,skin,0,.413,0,.087,.084,.081)
  oval(torso,pants,0,.001,0,.191,.105,.153,18)
  const knot = joint(torso)
  if (boy) {
    tailor(torso,pants,[[-.028,.192,.145],[.04,.195,.154],[.108,.185,.147],[.12,.18,.138]])
    oval(torso,pants,0,.168,.133,.145,.136,.034,18)
    for (const s of [-1,1]) {
      cord(torso,pants,[[s*.118,.19,.137],[s*.114,.305,.117],[s*.131,.376,.082],
        [s*.122,.374,-.074],[s*.097,.097,-.142]],.033)
      cord(torso,0x81a8be,[[s*.094,.203,.159],[s*.095,.302,.145],[s*.114,.363,.111]],.003)
      oval(torso,0x8b4d22,s*.109,.252,.153,.027,.027,.012)
      oval(torso,brass,s*.109,.256,.161,.021,.021,.009)
    }
    oval(torso,0x346e9d,0,.139,.167,.072,.059,.009)
    cord(torso,0x99bed2,[[-.066,.15,.172],[0,.149,.179],[.066,.15,.172]],.004)
    const hat = strawHat(torso,.603,0xb23c20)
    hat.position.set(-.036,.2,-.185)
    hat.rotation.set(-1.54,.14,.13)
    oval(torso,0xb52625,0,.381,.024,.22,.059,.16,22).rotation.z = .095
    oval(torso,red,0,.394,.047,.218,.069,.159,24).rotation.z = -.093
    cord(torso,0xff6741,[[-.167,.362,.134],[-.079,.349,.19],[.006,.357,.199],[.13,.386,.163]],.006)
    knot.position.set(-.098,.347,.179)
    oval(knot,red,0,0,0,.048,.047,.046)
    for(let i=0;i<2;i++) {
      cord(knot,i ? 0xc82520 : red, [[0,-.003,0],[-.031-i*.024,-.06,.016],
        [-.024-i*.094,-.129+i*.034,.018],[.005-i*.145,-.171+i*.061,.021]],
        [.021,.034,.029,.002],9)
    }
  } else {
    const collar = woman ? 0x167567 : trim
    for (const s of [-1,1]) {
      cord(torso,collar,[[s*.093,.396,.052],[s*.064,.353,.129],[0,.318,.147]],
        [.026,.022,.011])
    }
    if (woman) {
      tailor(torso, pants, [[-.24,0,0],[-.233,.31,.222],[-.18,.307,.216],[-.062,.263,.19],
        [.092,.197,.152],[.154,.183,.145]],.05,54)
      tailor(torso,0x78b8a0,[[-.214,.318,.225],[-.193,.313,.222]],.039,54)
      for (const s of [-1,1]) cord(torso,cream,[[s*.109,.09,.148],[s*.113,.244,.127],[s*.123,.368,.093]],.021)
      oval(torso,cream,0,.179,.131,.127,.113,.035,18)
      oval(torso,0xf4d9a8,0,-.033,.174,.181,.183,.059,18)
      oval(torso,0xea8e4b,0,.103,.122,.19,.027,.074)
      for (const s of [-1,1]) for(let i=0;i<3;i++)
        oval(torso,0xc56f43,s*(.045+.03*i),-.125+.013*i,.222-.006*i,.007,.009,.004,6)
    } else {
      tailor(torso,0x76412b,[[.028,.195,.155],[.082,.195,.154]])
      oval(torso,brass,0,.055,.155,.044,.027,.011)
      cord(torso,trim,[[0,.33,.146],[.001,.21,.14],[0,.084,.144]],.006)
      for (let i=0;i<3;i++) {
        const y=.117+.082*i
        cord(torso,cream,[[-.038,y,.142],[0,y,.149],[.038,y,.142]],.006)
        oval(torso,brass,.03,y,.145,.011,.011,.009)
      }
    }
  }
  return knot
}

function gear(rig: T.Group, role: Role) {
  const item = joint(rig)
  if (role === 'boy') {
    const bark = 0x804127
    cord(item,bark,[[0,-.696,0],[.01,-.467,.001],[0,0,0],[.027,.445,0],
      [.034,.573,0],[.073,.65,0],[.161,.651,0],[.192,.592,.006],[.162,.524,.006]],
      [.018,.021,.022,.022,.024,.026,.023,.022,.016],10)
    oval(item,bark,.162,.524,.006,.016,.016,.016)
    for(let i=0;i<7;i++) hoop(item,i%2?0xffca79:0xeaa355,.217+.014*i,.025,.008).position.x=.013
    cord(item,0xc9773f,[[.014,-.409,.018],[.003,-.189,.019],[.005,.01,.02],[.027,.409,.021]],.003)
    oval(item,0x653723,0,-.695,0,.022,.024,.022)
  } else if (role === 'farmer') {
    cord(item,0xa9632c,[[0,-.901,0],[0,.441,0]],.024,10)
    oval(item,0xe1a668,0,.44,0,.024,.015,.024)
    for (const y of [-.834,-.86,-.883]) hoop(item,0x534a49,y,.025,.01)
    const blade=joint(item,0,-.855,.04)
    blade.rotation.x=-1.36
    tailor(blade,0x535962,[[-.23,.137,.017],[-.187,.132,.02],[-.031,.081,.018],[0,.04,.019],
      [.052,.049,0]],0,16)
    tailor(blade,0x8c9799,[[-.247,.134,0],[-.239,.139,.008],[-.222,.137,.019]],0,16)
  } else if (role === 'woman') {
    const basket=joint(item,0,-.216,0)
    tailor(basket,0xbe722f,[[-.168,0,0],[-.157,.161,.126],[-.018,.218,.167],[0,.22,.168],
      [0,.192,.151],[-.14,.142,.115],[-.14,0,0]],0,22)
    for(let i=0;i<6;i++)
      hoop(basket,i%2 ? 0xe1a049 : 0xfbc365,-.143+.027*i,.174+.009*i,.009,.76)
    for (let i=0;i<22;i++) {
      const a=2*PI*i/22
      cord(basket,0x95592b,[[.168*cos(a),-.152,.127*sin(a)],[.223*cos(a),0,.17*sin(a)]],.006,5)
    }
    hoop(basket,0xf2b45f,0,.221,.015,.76)
    cord(basket,0xcf863e,[[0,0,-.165],[0,.161,-.12],[0,.216,0],[0,.161,.12],[0,0,.165]],.017)
    for (let i=-2;i<=2;i++) {
      const leaf=oval(basket,i%2 ? 0x658b32 : 0x9ea838,i*.057,.012,.027*cos(i*3),.047,.107,.04)
      leaf.rotation.z=-.37*i
    }
  } else {
    cord(item,0xbd7736,[[0,-.151,-.94],[0,.015,-.47],[0,0,0],[0,-.135,.51],[0,-.21,.69]],
      [.021,.037,.031,.026,.021],10)
    for (const z of [-.865,.602]) {
      const cap=joint(item,0,z<0?-.12:-.176,z)
      cap.rotation.x=PI/2 + (z<0?-.35:.33)
      for (let i=-2;i<=2;i++) hoop(cap,0x81502c,i*.014,.026,.008)
    }
  }
  return item
}

function limb(rig: T.Group, torso: T.Group, role: Role, s: number) {
  const { shirt, trim, pants, skin } = wardrobe[role]
  const boy=role==='boy'
  const upper=joint(torso), lower=joint(torso), palm=joint(torso)
  const thigh=joint(rig), calf=joint(rig), foot=joint(rig)
  const shoulder=vector(s*.174,.329,0)
  // Upper and lower links have unit length on Y. Place the endpoints using the joint solver.
  oval(upper,shirt,0,.446,0,.082,.779,.083)
  tailor(upper,trim,[[.612,.083,.083],[.652,.091,.091],[.89,.088,.089],[.946,.076,.075]],0,16)
  oval(lower,skin,0,.47,0,.056,.736,.06)
  if (!boy) {
    oval(lower,shirt,0,.28,0,.067,.636,.067)
    tailor(lower,trim,[[.52,.069,.069],[.718,.072,.072],[.77,.059,.059]],0,14)
  }
  oval(palm,skin,0,0,0,.065,.069,.06)
  const index=joint(palm,-s*.019,.021,.026)
  oval(index,skin,0,.036,.011,.021,.053,.024)
  for(let i=0;i<3;i++) oval(palm,skin,-s*.009,.022-i*.027,.04,.055,.021,.029,10)
  oval(palm,skin,-s*.048,.01,.039,.028,.047,.026,12).rotation.z=.48*s
  const r = boy ? .085 : .108
  oval(thigh,pants,0,.45,0,r,.785,r*1.07)
  tailor(thigh,boy ? 0x4e86a6 : pants,[[.724,r*1.027,r*1.09],[.769,r*1.074,r*1.117],
    [.954,r*1.072,r*1.105],[1.016,r*.8,r*.854]],0,14)
  const calfColor = boy ? skin : pants
  oval(calf,calfColor,0,.49,0,r*.77,.767,r*.815)
  tailor(calf,boy?0xffe1a4:0x564759,[[.461,r*.79,r*.85],[.483,r*.856,r*.88],[.608,r*.827,r*.861]])
  if (boy) tailor(calf,cream,[[.575,r*.829,r*.862],[1,r*.68,r*.637]])
  if (boy && s<0) {
    oval(thigh,0x9f6c47,0,.446,r*.972,.044,.197,.014).rotation.z=.067
    for(let i=-1;i<=1;i++) cord(thigh,cream,[[i*.019,.362,r*1.095],[i*.019+.003,.416,r*1.13]],.0025)
  }
  oval(foot,0x4d2d26,0,-.028,.039,.094,.034,.144)
  oval(foot,0x8c4928,0,.008,.04,.092,.067,.143,16)
  oval(foot,0x884326,0,.053,-.009,.082,.082,.08)
  hoop(foot,0x633521,.091,.079,.012).position.z=-.008
  for(let i=0;i<2;i++) cord(foot,0xe79e51,[[-.042,.062+i*.015,.095-.027*i],
    [0,.077+i*.014,.101-.027*i],[.042,.062+i*.015,.095-.027*i]],.005)
  if (!boy) foot.scale.setScalar(1.22)
  return { s,shoulder,upper,lower,palm,index,thigh,calf,foot,knee:vector(),hip:vector(),elbow:vector() }
}

const direction=vector()
function stretch(g:T.Group,a:T.Vector3,b:T.Vector3) {
  direction.subVectors(b,a)
  g.position.copy(a)
  g.scale.y=max(.001,direction.length())
  g.quaternion.setFromUnitVectors(up,direction.normalize())
}

const rest: Required<PersonPose> = {
  walk:0,run:0,idle:0,bored:0,idea:0,call:0,laugh:0,fear:0,cry:0,
  work:0,angry:0,shake:0,talk:0,shrug:0,look:0,
}

export function createPerson(role: Role) {
  const boy=role==='boy', farmer=role==='farmer', woman=role==='woman', old=role==='elder'
  const root=new T.Group()
  root.name=role
  const torso=joint(root)
  torso.scale.setScalar(boy?1:woman?1.175:1.225)
  const head=joint(torso)
  head.scale.setScalar(boy?1:woman?.793:.77)
  const show=face(head,role)
  hairstyle(head,role)
  const scarf=clothing(torso,role)
  const item=gear(root,role)
  const arms=[limb(root,torso,role,-1),limb(root,torso,role,1)]
  finish(root)
  const target=vector(), normal=vector(), projected=vector()
  const offset=boy?0:farmer?1.13:woman?2.31:3.68
  function pose(t:number, state:PersonPose={}) {
    const p={ ...rest,...state }
    const {walk,run,bored,idea,call,laugh,fear,cry,work,angry,shake,talk,shrug,look}=p
    const a=t+offset
    const moving=max(walk,run)
    const gait=lerp(sin((boy?7.55:5.73)*a),sin((boy?11.83:9.49)*a),run)
    const stride=gait*moving
    const phase=lerp(cos((boy?7.55:5.73)*a),cos((boy?11.83:9.49)*a),run)
    const labor=(.53+.45*sin(3.4*a-.46))*work
    const shiver=(.004*fear+.002*cry)*sin(t*34)
    const chuckle=sin(14.8*t)*laugh
    const breath=(.006+.003*p.idle)*sin(2.94*a)+.003*cos(5.16*a)
    const bob=moving*(.041+.047*run)*(abs(phase)-.46)
    const hips=(boy?.466:.678)+bob-.051*labor-.029*fear-.021*laugh+.014*chuckle
    torso.position.set(.025*stride+shiver,hips+breath,-.018*labor)
    torso.rotation.set(.061*walk+.205*run+.148*bored-.089*idea-.079*call+.257*laugh+
      .092*chuckle-.129*fear+.116*cry+.039*angry+labor*(farmer?.64:.411),
      .089*stride+.057*sin(a*1.1)+.064*look+.066*labor,
      .03*stride-.031*bored+.043*shrug+.018*sin(1.38*a)+shiver)
    head.position.set(0,(boy?.739:.696)+.006*sin(a*2.94)+.009*chuckle+.019*idea,
      .028+.026*bored+.014*cry)
    head.rotation.set(.03*sin(1.47*a)+.185*bored-.117*idea-.173*call-.221*laugh
      -.07*chuckle+.065*angry+.143*cry+.052*stride+.063*work-.102*run-.138*labor
      +.022*shrug+.044*talk*cos(11*t),
      .06*sin(1.06*a)+.403*look-.064*stride+.349*shake*sin(8.4*a)+.09*shrug,
      .033*cos(1.92*a)+.131*bored-.156*idea-.037*stride+.122*shrug+.037*cry*cos(8.2*t))
    show(a,p)
    scarf.rotation.set(-.06-.19*run-.041*sin(4.7*t),.12*sin(a*4.03),.096*sin(t*3.75)-.16*stride)
    for (const l of arms) {
      const {s,shoulder,upper,lower,palm,index,thigh,calf,foot,knee,hip,elbow}=l
      const progress=s*stride
      const lift=max(0,s*phase)*moving
      const reach=(boy?.171:.238)+run*(boy?.105:.143)
      const footY=(boy?.062:.076) + lift*((boy?.09:.126)+.092*run)
      hip.set(s*(boy?.095:.112)+torso.position.x,hips-.008,0)
      foot.position.set(s*((boy?.102:.124)+.034*fear+.042*work),footY,reach*progress+.106*s*work)
      foot.rotation.set(-.161*progress+.31*lift*run,.131*s,0)
      knee.lerpVectors(hip,foot.position,.487)
      knee.z+=(boy?.033:.046)+(.075+.096*run)*lift+.048*fear+.053*labor
      knee.y+=lift*(.041+.043*run)
      stretch(thigh,hip,knee)
      stretch(calf,knee,foot.position)
      shoulder.y=.33+.052*shrug+.025*fear+.016*chuckle
      const hand=palm.position
      const gesture=s<0?max(idea,angry):0
      index.scale.y=1+gesture*.94
      if(s===1){
        // The crook and the farming tools share an actual hand grip in rig space.
        hand.set(.344+.049*run+.033*fear,.191+.027*stride+.055*run,.164-.058*stride)
        if (farmer) hand.set(.323,.113+.091*work-.069*labor,.167+.256*work-.056*stride)
        if (woman) hand.set(.41,.041+.034*lift+.011*sin(3*a),.06-.074*stride)
        if (old) hand.set(.258,.403+.023*stride,.259)
        palm.rotation.set(-.1,-.162,.04)
        item.position.copy(hand).multiply(torso.scale).applyQuaternion(torso.quaternion).add(torso.position)
        if (boy) {
          item.rotation.set(-.152+.159*stride-.23*run,.09*cos(a*1.63),-.16-.093*run-.04*call)
        } else if(farmer) {
          item.rotation.set(-.584-.58*work+.633*labor-.119*stride,.19,-.123)
        } else if (woman) {
          item.rotation.set(.148*stride+.036*sin(a*1.67),.03*sin(a),.08*stride)
        } else item.rotation.set(-.035+.042*stride,.078,.047)
      } else {
        hand.set(-.25-.045*moving,-.067+.081*abs(stride)+.163*run,.067-.183*progress+.092*run)
        const place=(x:number,y:number,z:number,weight:number) => hand.lerp(target.set(x,y,z),weight)
        const nearFace=(x:number,y:number,z:number,weight:number) => {
          target.set(x,y,z).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position)
          hand.lerp(target,weight)
        }
        place(-.192,.135,.233,work)
        place(-.177,.215+.052*labor,.326,work*(farmer?1:.17))
        nearFace(-.11,-.277,.218,bored)
        place(-.455,.52+.021*sin(a*4.2),.182,idea)
        place(-.392,.341+.026*cos(a*4),.206,shrug)
        place(-.127,.126,.197,laugh)
        place(-.337,.274+.034*sin(9*t),.269,fear)
        place(-.158,.326+.056*cos(a*8),.376,angry)
        nearFace(-.139,-.148,.331,call)
        nearFace(-.192+.022*sin(t*4.1),-.101+.036*sin(t*7.3),.297,cry*(1-.59*run))
        palm.rotation.set(.122+.859*angry-.139*idea-.167*call,.155+.46*call,-.39*call+.081*idea+.385*shrug)
      }
      // Bend towards an outward and downward elbow pole, keeping both links near equal length.
      direction.subVectors(hand,shoulder)
      const d=max(direction.length(),.001)
      direction.divideScalar(d)
      normal.set(s*(.45+.28*call),-1,-.48-.17*run)
      projected.copy(normal).addScaledVector(direction,-normal.dot(direction)).normalize()
      const bend=sqrt(max(.00065,.213**2-.25*d*d))
      elbow.lerpVectors(shoulder,hand,.5).addScaledVector(projected,bend)
      stretch(upper,shoulder,elbow)
      stretch(lower,elbow,hand)
    }
  }
  pose(0)
  return {root,pose}
}
