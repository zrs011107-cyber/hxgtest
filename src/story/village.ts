import * as T from 'three'

type Tint = T.ColorRepresentation
const pi = Math.PI

// Paint the repeating materials locally. The stone pattern and the snowdrifts share
// a UV space, so cart tracks continue across the joints between rows of cobbles.
function makeTexture(
  width: number, height: number,
  paint: (context: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d')!)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function stoneMap(road: boolean, random: () => number) {
  const size = 1024
  const map = makeTexture(size, size, ctx => {
    ctx.fillStyle = road ? '#52617d' : '#746775'
    ctx.fillRect(0, 0, size, size)
    const rowHeight = road ? 32 : 64
    const brickWidth = road ? 64 : 128
    for (let y = 0; y < size; y += rowHeight) {
      for (let x = -(y / rowHeight % 2) * brickWidth * .5; x < size; x += brickWidth) {
        const light = random()
        const tone = road ? 50 + light * 16 : 49 + light * 18
        const hue = road ? 222 + 10 * random() : 2 + random() * 20
        ctx.fillStyle = 'hsl(' + hue + ', ' + (road ? 14 : 17) + '%, ' + tone + '%)'
        ctx.beginPath()
        ctx.roundRect(x + 1.5, y + 1.5, brickWidth - 3, rowHeight - 3, 3 + random() * 5)
        ctx.fill()
        ctx.strokeStyle = 'rgba(35, 32, 52, 0.36)'
        ctx.lineWidth = 2.5
        ctx.stroke()
        ctx.fillStyle = 'rgba(249,243,229,.18)'
        ctx.fillRect(x + 7, y + 3, brickWidth - 14, 2 + random() * 3)
      }
    }
    if (road) {
      // Windblown snow interrupted by paired ruts in the middle of the street.
      const snow = ctx.getImageData(0, 0, size, size)
      const pixels = snow.data
      for (let y = 0; y < size; y++) {
        const t = y / size * 2 * pi
        const offset = 10 * Math.sin(t) + 4 * Math.sin(t * 3)
        for (let x = 0; x < size; x++) {
          const i = (size * y + x) * 4
          const lane = Math.abs(x - 512 - offset)
          const grain = (random() - .5) * 18
          const wind = 9 * Math.sin(x * .035 + Math.cos(t * 3) * 3)
            + 10 * Math.sin(x * .074 + t * 7) + 6 * Math.cos(x * .14 - t * 17)
          const rut = Math.min(Math.abs(lane - 100), Math.abs(lane - 169 + offset))
          const coverage = Math.min(1, Math.max(.08, (rut + wind + grain) / 62))
          const a = lane < 260 ? .12 + coverage * .71 : .82 + .15 * Math.cos(x * .04 + t * 2)
          const n = grain * .56 + wind * .55 - Math.max(0, lane - 297) * .26
          pixels[i] = pixels[i]! * (1 - a) + 204 * a + n
          pixels[i + 1] = pixels[i + 1]! * (1 - a) + 217 * a + n
          pixels[i + 2] = pixels[i + 2]! * (1 - a) + 239 * a + n
        }
      }
      ctx.putImageData(snow, 0, 0)
    } else {
      for (let i = 0; i < 32000; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(46,37,50,.10)' : 'rgba(241,216,192,.09)'
        ctx.fillRect(random() * size, random() * size, 1 + random() * 6, 1 + random() * 3)
      }
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return map
}

// Glowing panes with blurred curtain folds, fern leaves, and frost around the edges.
function glassMap(random: () => number) {
  return makeTexture(256, 320, ctx => {
    const light = ctx.createRadialGradient(120, 170, 15, 130, 165, 207)
    light.addColorStop(0, '#fff4be')
    light.addColorStop(.6, '#ffc15d')
    light.addColorStop(1, '#c65726')
    ctx.fillStyle = light
    ctx.fillRect(0, 0, 256, 320)
    for (const s of [1, -1]) {
      ctx.save()
      ctx.translate(s === 1 ? 0 : 256, 0)
      ctx.scale(s, 1)
      for (let i = 0; i < 5; i++) {
        ctx.fillStyle = 'rgba(143,44,22,.13)'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(34 + i * 13, 0)
        ctx.bezierCurveTo(64, 105, 22, 156, 15, 206)
        ctx.lineTo(i * 9 + 5, 320)
        ctx.lineTo(0, 320)
        ctx.fill()
      }
      ctx.restore()
    }
    ctx.fillStyle = 'rgba(84,31,27,.45)'
    for (let i = 0; i < 18; i++) {
      ctx.beginPath()
      const x = 160 + random() * 77
      ctx.ellipse(x, 314 - random() * 56, 5, 8 + random() * 21, (x - 188) * .032, 0, 2 * pi)
      ctx.fill()
    }
    ctx.fillStyle = 'rgba(255,249,220,.33)'
    for (let i = 0; i < 520; i++) {
      const x = random() * 256
      ctx.fillRect(x, 320 - (6 + random() ** 3 * 43), random() * 3, random() * 5)
    }
  })
}

export function createVillage() {
  const root = new T.Group()
  root.name = '雪夜街巷'
  let seed = 27389
  const rand = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  const snow = 0xe1efff, timber = 0x412f38, iron = 0x1f2837, brass = 0xb78547
  const paint = new T.MeshLambertMaterial()
  const metal = new T.MeshStandardMaterial({ metalness: .24, roughness: .43 })
  const brick = new T.MeshLambertMaterial({ map: stoneMap(false, rand) })
  brick.map!.repeat.set(1.25, 1.9)
  const windowLight = new T.MeshBasicMaterial({ map: glassMap(rand), toneMapped: false })
  const fire = new T.MeshBasicMaterial({ toneMapped: false })
  const roadMap = stoneMap(true, rand)
  roadMap.repeat.set(1, 7)
  const lane = new T.Mesh(new T.PlaneGeometry(10.5, 84), new T.MeshLambertMaterial({ map: roadMap, color: 0xc6cee5 }))
  lane.rotation.x = -pi / 2
  lane.position.set(0, -.012, -27)
  lane.receiveShadow = true
  root.add(lane)

  // Keep the entire village in a small set of instanced draws. Author each
  // shop's detail in local coordinates with the front of its facade on z = 0.
  const cube = new T.BoxGeometry()
  const ball = new T.SphereGeometry(.5, 8, 5)
  const lump = new T.IcosahedronGeometry(.5, 0)
  const pole = new T.CylinderGeometry(.5, .5, 1, 12)
  const taper = new T.CylinderGeometry(.3, .5, 1, 12)
  const cone = new T.ConeGeometry(.5, 1, 9)
  const hoop = new T.TorusGeometry(.5, .066, 6, 24)
  const sheet = new T.PlaneGeometry()
  const triangle = new T.Shape()
  triangle.moveTo(-.5, 0)
  triangle.lineTo(.5, 0)
  triangle.lineTo(0, 1)
  triangle.closePath()
  const gable = new T.ExtrudeGeometry(triangle, { depth: 1, bevelEnabled: false })
  gable.translate(0, 0, -.5)
  const batches = new Map<string, { geo: T.BufferGeometry, mat: T.Material, matrices: T.Matrix4[], colors: T.Color[] }>()
  const frame = new T.Matrix4()
  const at = new T.Vector3()
  const rot = new T.Quaternion()
  const size = new T.Vector3()
  const euler = new T.Euler()
  function add(geo: T.BufferGeometry, tint: Tint, x: number, y: number, z: number,
    w: number, h: number, d: number, roll = 0, mat: T.Material = paint, tilt = 0, yaw = 0) {
    const id = geo.id + ':' + mat.id
    let batch = batches.get(id)
    if (!batch) {
      batch = { geo, mat, matrices: [], colors: [] }
      batches.set(id, batch)
    }
    rot.setFromEuler(euler.set(tilt, yaw, roll))
    const matrix = new T.Matrix4().compose(at.set(x, y, z), rot, size.set(w, h, d)).premultiply(frame)
    batch.matrices.push(matrix)
    batch.colors.push(new T.Color(tint))
  }
  function box(color: Tint, x: number, y: number, z: number, w: number, h: number, d: number, roll = 0) {
    add(cube, color, x, y, z, w, h, d, roll)
  }
  function drift(x: number, y: number, z: number, w: number, h: number, d: number) {
    add(frame.elements[14]! < -18 ? lump : ball, snow, x, y, z, w, h, d)
  }

  const haze = makeTexture(128, 128, ctx => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (const [stop, opacity] of [[0,1],[.1,.7],[.24,.32],[.47,.115],[.73,.033],[1,0]] as const) {
      g.addColorStop(stop, 'rgba(255,255,255,' + opacity + ')')
    }
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  })
  const halos: [T.SpriteMaterial, number, number][] = []
  function glow(x: number, y: number, z: number, diameter: number, strength: number, tint = 0xffa536) {
    const m = new T.SpriteMaterial({
      map: haze, color: tint, opacity: strength, transparent: true, blending: T.AdditiveBlending,
      depthWrite: false, toneMapped: false, fog: false,
    })
    const halo = new T.Sprite(m)
    halo.position.set(x, y, z).applyMatrix4(frame)
    halo.scale.setScalar(diameter)
    halos.push([m, strength, rand() * 2 * pi])
    root.add(halo)
  }
  const pools = new T.MeshBasicMaterial({
    depthWrite: false, transparent: true, opacity: .53, map: haze, fog: false,
    blending: T.AdditiveBlending, toneMapped: false,
  })
  const shadows = new T.MeshBasicMaterial({
    depthWrite: false, transparent: true, opacity: .96, map: haze, color: 0x101226,
  })
  function spot(x: number, z: number, w: number, d: number, lit = false) {
    add(sheet, lit ? 0xff9235 : 0xffffff, x, lit ? -.001 : -.005, z, w, d, 1, 0, lit ? pools : shadows, -pi / 2)
  }

  function bow(x: number, y: number, z: number, s: number) {
    for (const side of [-1, 1]) {
      add(lump, 0xaf1d28, x + side * s * .32, y, z, .78*s, .64*s, .35*s, side * .24)
      box(0x9a1724, x + side * s * .21, y - s * .4, z - s * .08, .23*s, .85*s, .08*s, side * .32)
    }
    add(ball, 0xe64230, x, y, z+.03, .36*s, .38*s, .38*s)
  }

  function wreath(x: number, y: number, z: number, radius: number) {
    add(hoop, 0x153a38, x, y, z, radius * 2, radius * 2, radius)
    for (let i = 0; i < 21; i++) {
      const a = i * 2 * pi / 21
      const dx = x + radius * Math.cos(a)
      const dy = y + radius * Math.sin(a)
      add(lump, i % 2 ? 0x2c6249 : 0x174339, dx, dy, z, .63 * radius, .57 * radius, .51 * radius, a)
      if (i % 3 === 1) add(ball, i % 2 ? 0xed4034 : 0xeeb44f, dx, dy, z + .22 * radius, .065, .065, .065)
      if (Math.sin(a) > .4) drift(dx, dy + radius * .18, z, .16, .066, .13)
    }
    bow(x, y - radius * .84, z + .085, radius * .84)
  }

  function pane(x: number, y: number, w: number, h: number, lit: boolean, shop: boolean, near: boolean) {
    const mullion = shop ? 0x58332a : 0x47343c
    box(0x2b2130, x, y, .055, w + .23, h + .23, .12)
    if (lit) {
      add(sheet, rand() > .56 ? 0xffcdab : 0xffffff, x, y, .133, w, h, 1, 0, windowLight)
      if (near && shop) {
        glow(x, y, .38, 6.5, .36, 0xff8b2f)
        spot(x, .87, 4.9, 7.9, true)
      }
    } else box(0x43556e, x, y, .13, w, h, .025)
    const sections = shop ? 4 : 2
    for (let j = 0; j <= sections; j++) {
      box(mullion, x - w / 2 + w * j / sections, y, .18, shop ? .08 : .054, h + .04, .096)
    }
    for (let j = 1; j <= 2; j++) box(mullion, x, y + (j / 3 - .5) * h, .178, w, .052, .085)
    for (const s of [-1, 1]) {
      box(near ? 0xb6a28d : 0x987a68, x, y + s * (h / 2 + .105), .125, w + .38, .13, .32)
      drift(x, y + s * (h / 2 + .105) + .086, .235, w + .36, .112, .27)
      if (near && !shop) {
        box(0x34474c, x+s*(w/2+.29), y, .064, .34,h+.07,.1)
        for (let j=0; j<3; j++) box(0x4b605b, x+s*(w/2+.29), y + (j-1)*h*.39, .122, .37,.08,.06)
      }
    }
    if (near && shop) {
      const top = y + h / 2 + .4
      add(cube, 0x6e282b, x, top, .36, w+.56,.11,.88, 0, paint, .35)
      add(cube, snow, x, top+.068,.38,w+.64,.1,.9,0,paint,.35)
      for (let i = 0; i < 26; i++) {
        const a = i / 25
        const u = x + (a - .5) * (w+.5)
        const v = top - .18 - .215 * Math.abs(Math.sin(a * pi * 2))
        add(lump, i%2 ? 0x175037 : 0x266347,u,v,.74,.31,.2,.22,i*.2)
        if (i%2 === 0) {
          add(ball, i%3 ? 0xffdf92 : 0xffad48,u,v-.055,.84,.082,.082,.082,0,fire)
          add(sheet, 0xffb23c, u, v-.05, .877, .64, .66, 1, 0, pools)
        }
      }
      bow(x, top - .22, .84, .34)
    }
  }

  function house(side: number, center: number, width: number, index: number) {
    const corner = index === 0 && side === 1
    const near = center > -17
    const wall = corner ? 4.82 : 4.63 + rand() * .25
    frame.makeRotationY(-side * pi / 2).setPosition(side * wall, 0, center)
    const h = corner ? 6.25 : 4.95 + 1.9 * rand()
    const peak = 2 + rand() * 1.85
    const palette = [0x96544a, 0x647385, 0xc98b5b, 0xac6053, 0xbba88b, 0x788e8e]
    const color = palette[(index + (side > 0 ? 1 : 3)) % palette.length]!
    const half = width / 2
    const brickWall = corner || (near && index%3 === 2)
    if (brickWall) add(cube, corner ? 0xb1b5cb : 0xddb9a6,0,h/2,-2.8,width,h,5.6,0,brick)
    else box(color,0,h/2,-2.8,width,h,5.6)
    box(0x302e3c,0,h*.46,-.65,width+1,h*.92,.57)
    if (near) {
      for (let i=0; i<6; i++) spot((i / 5 - .5) * width, .24, 3.5, 2.58)
    }
    box(0x584f56,0,.24,.04,width,.48,.1)
    box(0x877d78,0,.49,.09,width+.03,.12,.18)
    box(timber,0,3.2,.045,width+.12,.19,.19)
    box(timber,0,h-.055,.05,width+.13,.21,.21)
    for (const s of [-1,1]) {
      const edge = s * (half - .13)
      box(timber,edge,h/2,.055,.2,h,.18)
      if (near) {
        const count = corner ? 16 : 9
        for (let j=0; j<count; j++) {
          const span = (j%2 ? .4 : .62) * (corner ? 1.2 : 1)
          box(j%3 ? 0x81787c : 0x958685, s*(half-span/2),j*.349+.172,.118,span,.331,.28)
        }
      }
    }
    if (corner) {
      // The stone return leaves a recessed, sheltered nook behind the girl.
      const dx = -half + .24
      box(0x524854,dx,1.68,.29,.47,3.36,.52)
      for (let j=0; j<10; j++) {
        const height = .334
        box(j%3 ? 0x716771 : 0x887d80,dx,j*height+.165,.33,j%2 ? .54 : .64,height-.014,.497)
      }
      for (let i=0;i<12;i++) {
        const x = (rand()-.5) * width
        drift(x,.032,.18,.66+rand()*.74,.10+rand()*.29,.29+rand()*.29)
      }
      pane(.85, 2.77, 1.67,1.02,true,false,true)
      glow(.85,2.58,.42,4.12,.36,0xff9635)
    } else {
      const door = index%2 ? -1 : 1
      const dx = door*(half-1.1)
      box(0x302534,dx,1.39,.09,1.57,2.8,.2)
      box(index%2 ? 0x2d4947 : 0x6c3834,dx,1.29,.192,1.28,2.54,.1)
      if (near) {
        for(const s of [-1,1]) {
          box(0x392b30,dx+.3*s,.75,.25,.5,1.02,.06)
          box(0x594344,dx+.3*s,.75,.29,.42,.92,.05)
        }
        wreath(dx,1.99,.32,.34)
        add(ball,brass,dx+.5,1.23,.36,.12,.12,.16)
        box(0x665f62,dx,.083,.31,1.79,.166,.71)
        drift(dx,.16,.51,1.82,.1,.32)
      }
      pane(-door * .89,1.65,width - 2.94,1.84,true,true,near)
    }
    const windows = width > 6.8 ? 3 : 2
    for (let i=0;i<windows;i++) {
      const dx = ((i+.5)/windows-.5) * width
      pane(dx, (h+3.19)/2, 1.05,Math.min(1.57,h-3.9),rand()>.31,false,near)
    }
    add(gable, color,0,h,-2.75,width,peak,5.45)
    box(timber,0,h+peak*.45,.02,.16,peak*.9,.18)
    const slope = Math.atan2(peak,half)
    const len = Math.hypot(half,peak)+.48
    for(const s of [-1,1]) {
      const x = s*(half/2+.12)
      const y = h+peak/2-.1
      box(0x443541,x,y,-2.64,len,.29,6.22,-s*slope)
      box(snow,x,y+.21,-2.59,len+.1,.26,6.34,-s*slope)
      if (near) for(let i=0; i<9; i++) {
        const t = i/8
        drift(s*t*(half+.25),h + peak*(1-t)+.22-t*.2,.57,.62,.22+rand()*.22,.28)
      }
    }
    pane(0,h+peak*.34,.79,.94,rand()>.4,false,false)
    const cx = (rand()>.5 ? -.56 : .56)*half
    box(0x754f47,cx,h+peak*.65,-1.35,.62,peak*1.02,.65)
    box(0x503c3b,cx,h+peak*1.16,-1.35,.78,.19,.79)
    drift(cx,h+peak*1.16+.12,-1.35,.86,.21,.8)
    if (!corner) {
      for(let i=0; i<(near?11:4);i++) {
        const x = (rand()-.5)*width
        drift(x,.016,.26,1.24+rand()*.93,.23+rand()*.53,.47+rand()*.86)
      }
    }
  }

  for (const side of [-1, 1]) {
    let start = side === 1 ? 6.62 : 7.25
    for (let i = 0; i < 10; i++) {
      const width = i === 0 ? (side === 1 ? 4.76 : 6.6) : 5.8 + rand() * 1.82
      house(side, start - width/2, width, i)
      start -= width + .15 + rand() * .45
    }
  }

  // Cast-iron gas lamps. A lathed stepped foot and cast collars catch the
  // moonlight along the silhouette. Light cones are made with hexagonal glass.
  const base = new T.LatheGeometry([
    [.236,0],[.24,.11],[.2,.145],[.175,.16],[.174,.24],[.146,.29],
    [.138,.54],[.116,.63],[.14,.675],[.14,.724],[.10,.763],[.065,.84],
    [.057,2.28],[.083,2.36],[.086,2.42],[.115,2.47],[.107,2.53],
    [.085,2.55],[.143,2.64],[.228,2.69],[.231,2.74],[.05,2.74],
  ].map(([x,y]) => new T.Vector2(x,y)), 18)
  const glass = new T.CylinderGeometry(.291,.194,.64,6)
  const cap = new T.CylinderGeometry(.095,.389,.26,6)
  const brim = new T.CylinderGeometry(.381,.362,.066,6)
  function lamp(x: number, z: number) {
    frame.makeTranslation(x,0,z)
    const near = z > -13
    add(base,iron,0,0,0,1,1,1,0,metal)
    for(const [y,w] of [[.16,.385],[.673,.282],[.82,.19],[2.38,.188],[2.63,.309],[2.74,.446]] as const) {
      add(pole,brass,0,y,0,w,.036,w,0,metal)
    }
    add(glass,0xffeda1,0,3.064,0,1,1,1,0,fire)
    for(let i=0;i<6;i++) {
      const theta = i*pi/3
      add(pole,iron,Math.sin(theta)*.245,3.064,Math.cos(theta)*.245,.032,.67,.032,
        -.15 * Math.sin(theta),metal,.15 * Math.cos(theta))
    }
    add(brim,iron,0,3.405,0,1,1,1,0,metal)
    add(cap,iron,0,3.55,0,1,1,1,0,metal)
    add(cap,snow,0,3.61,0,.995,1,.995)
    add(ball,brass,0,3.77,0,.144,.18,.144,0,metal)
    add(cone,iron,0,3.886,0,.094,.2,.094)
    if (near) {
      for(let i=0;i<6;i++) {
        const t=i*pi/3
        drift(Math.sin(t)*.27,3.505,Math.cos(t)*.27,.206,.098,.186)
      }
      for(const s of [-1,1]) {
        add(hoop,iron,s*.158,2.38,0,.21,.32,.17,0,metal)
        box(iron,s*.202,2.529,0,.39,.053,.056)
        add(ball,brass,s*.421,2.529,0,.083,.083,.083,0,metal)
        drift(s*.24,2.565,0,.42,.061,.085)
      }
      for(let i=0; i<7; i++) {
        const t=i*pi*2/7
        drift(Math.sin(t)*.24,.03,Math.cos(t)*.24,.39+rand()*.32,.19+rand()*.2,.46)
      }
    }
    // Bias the sprite a little towards the street and viewer to avoid occlusion
    // by the opaque glass while retaining normal depth testing against actors.
    glow(-Math.sign(x)*.146,3.06,.333,near ? 4.2 : 3.2,near ? .69 : .31)
    if (near) glow(-Math.sign(x)*.146,3.085,.342,1.36,.64,0xffc85c)
    spot(0,0,3.2,2.58)
    spot(0,-.24,6.15,6.3,true)
  }

  for (const [x,z] of [[3.24,-3.75],[-3.24,-5.6],[3.45,-12.6],[-3.29,-16.3],
    [3.13,-23.1],[-3.39,-27.2],[3.4,-34.5],[-3.24,-39.5]] as const) lamp(x,z)

  function fence(x:number, z:number, span:number) {
    frame.makeRotationY(-Math.sign(x)*pi/2).setPosition(x,0,z)
    for(const h of [.29,.93]) {
      box(iron,0,h,0,span,.074,.075)
      if(h>.7) {
        box(snow,0,h+.052,0,span,.052,.091)
        for(let i=0;i<12;i++) drift((i/11-.5)*span,h+.076,0,.45+rand()*.34,.08+rand()*.056,.135)
      }
    }
    const count = Math.round(span/.241)
    for(let i=0;i<=count;i++) {
      const offset = span*(i/count-.5)
      const end = i===0 || i===count || i===Math.floor(count/2)
      const w = end ? .11 : .038
      add(pole,iron,offset,.558,0,w,1.11,w)
      add(ball,end ? brass:iron,offset,1.107,0,w*1.45,w*1.46,w*1.45)
      if(end) drift(offset,1.175,0,.155,.098,.155)
      else add(cone,iron,offset,1.17,0,.11,.18,.11)
      drift(offset,.025,.12,.66+rand()*.46,.25+rand()*.37,.52+rand()*.39)
      if (i % 3 === 1) spot(offset,.16,3.2,2.47)
    }
  }
  fence(3.51,-5.79,4.3)
  fence(-3.55,-8.79,5.16)
  fence(3.56,-19.09,5.83)

  // Irregular skirts of branches sag under the snow. A single indexed mesh
  // supplies both the green lower layer and the white cap of every tier.
  const branch = new T.BufferGeometry()
  const vertices: number[] = []
  const faces: number[] = []
  const spokes = 18
  for (let i=0; i<spokes; i++) {
    const angle = i * pi * 2 / spokes
    const height = i % 2 ? .16 : .032 * Math.sin(i * 7)
    const radius = i % 2 ? .347 : .506 + .026 * Math.cos(i * 11)
    for (const [r,y] of [[radius*.77,height-.51],[radius,height-.46],[radius*.57,height*.23-.18],[.008,.5]] as const) {
      vertices.push(Math.sin(angle)*r, y, Math.cos(angle)*r)
    }
    for (let j=0;j<3;j++) {
      const a=i*4+j, b=((i+1)%spokes)*4+j
      faces.push(a,b,a+1,b,b+1,a+1)
    }
  }
  branch.setAttribute('position', new T.Float32BufferAttribute(vertices,3))
  branch.setIndex(faces)
  branch.computeVertexNormals()

  function fir(x:number,z:number,h:number) {
    frame.makeTranslation(x,0,z)
    add(taper,0x362f31,0,h*.25,0,.108*h,.5*h,.108*h)
    spot(0,0,h*.6,h*.59)
    for(let i=0;i<5;i++) {
      const w = (.53-.075*i)*h
      const y = (.35+i*.125)*h
      const gh = (.42-i*.027)*h
      add(branch,i%2?0x234a46:0x1b3e3d,0,y,0,w,gh,w,0,paint,0,i*1.73)
      add(branch,snow,0,y+h*.035,0,w*.94,gh*.943,w*.94,0,paint,0,i*1.73)
    }
    drift(0,.02,0,h*.59,h*.122,h*.54)
  }
  for (const [x,z,h] of [[3.96,-5.58,2.38],[-4.14,-10.4,3.06],[-3.61,-11.62,1.68],
    [3.98,-17.08,3.88],[3.35,-17.85,1.82],[-3.68,-23.5,3.38],[3.91,-30,4.58],
    [-3.57,-36,3.28],[3.56,-47.4,5.42],[-3.48,-50,5.07]] as const) fir(x,z,h)

  // A gilded pretzel hangs over the bakery on a pair of iron chains.
  frame.makeTranslation(3.49, 2.79, -6.41)
  box(iron,.4,.86,0,1.93,.069,.083)
  box(iron,.92,.63,0,.91,.067,.074,-.57)
  drift(.47,.91,0,1.83,.096,.17)
  for(const s of [-1,1]) {
    add(pole,iron,.31*s,.586,0,.028,.53,.027)
    add(hoop,brass,.31*s,.408,0,.136,.146,.16)
  }
  add(pole,0x162f38,0,0,0,1.07,.128,.85,0,paint,pi/2)
  add(hoop,brass,0,0,.068,1.01,.806,.62,0,metal)
  const pretzel = new T.CatmullRomCurve3([
    [-.233,-.13],[.17,.192],[.354,.052],[.245,-.156],[0,-.204],
    [-.245,-.156],[-.354,.052],[-.17,.192],[.233,-.13],
  ].map(([x,y]) => new T.Vector3(x,y,.105)))
  add(new T.TubeGeometry(pretzel,38,.035,5),0xffba53,0,0,0,1,1,1,0,fire)
  drift(-.068,.394,0,.68,.127,.213)

  // The church closes the vanishing point beyond a bend in the lane.
  frame.makeScale(.78,.78,.78).setPosition(1.75,0,-38.4)
  box(0x6d6473,0,3.32,-2.1,10.54,6.64,5.9)
  add(gable,0x907568,0,6.62,-2.1,10.64,3.64,5.96)
  box(0x806c6f,0,6.45,1.94,3.4,12.9,3.78)
  for (const s of [-1,1]) {
    box(0xbeb3a6,s*1.54,6.57,3.87,.23,12.95,.28)
    box(snow,s*2.62,8.55,-2.1,6.83,.32,6.64,-s*.603)
  }
  for (const h of [8.15,12.29,12.88]) box(0xbbab98,0,h,1.94,3.89,.32,4.1)
  const clockLight = new T.MeshBasicMaterial({ fog:false, toneMapped:false })
  add(pole,0xffdfa1,0,10.315,3.86,2.31,.125,2.31,0,clockLight,pi/2)
  glow(0,10.315,4.14,6.9,.39,0xffbd5e)
  for(const x of [-.72,0,.72]) {
    add(cube,0xbc8d60,x,6.28,3.88,.28,1.42,.05,0,clockLight)
    add(cube,0xab7e5f,x,14.85,3.08,.23,.84,.07,0,clockLight)
  }
  add(hoop,timber,0,10.315,3.93,2.26,2.26,1)
  for(let i=0;i<12;i++) {
    const a = i*pi/6
    box(timber,Math.sin(a)*.88,10.315+.88*Math.cos(a),3.954,.078,.18,.026,-a)
  }
  box(timber,-.206,10.68,3.978,.079,.88,.04,.52)
  box(timber,-.015,10.64,3.99,.095,.72,.04,.046)
  add(taper,0x384354,0,13.7,1.94,5.2,1.45,5.2)
  add(pole,0x92807c,0,14.9,1.94,2.75,1.61,2.75)
  add(cone,0x40566a,0,18.63,1.94,3.7,6.32,3.7)
  add(ball,brass,0,21.69,1.94,.45,.56,.45)
  box(brass,0,22.35,1.94,.1,1.26,.1)
  box(brass,0,22.5,1.94,.69,.1,.1)

  // Return facades continue past the wall in reverse angles and wide views.
  house(1, 10.08, 6.74, 11)
  house(1, 16.97, 6.94, 12)
  for (const {geo,mat,matrices,colors} of batches.values()) {
    const mesh = new T.InstancedMesh(geo,mat,matrices.length)
    matrices.forEach((transform,i) => {
      mesh.setMatrixAt(i,transform)
      mesh.setColorAt(i,colors[i]!)
    })
    root.add(mesh)
  }

  function update(time:number,dawn:number) {
    const gas = 1 - .81*dawn
    for (const [m,intensity,phase] of halos) {
      m.opacity = intensity * gas * (1+.036*Math.sin(phase+time*4.8)+.02*Math.cos(phase+time*7.9))
    }
    pools.opacity = gas * .53
    windowLight.color.setRGB(1-.56*dawn,1-.39*dawn,1-.2*dawn)
    fire.color.setScalar(1-.25*dawn)
  }
  return {root,update}
}
