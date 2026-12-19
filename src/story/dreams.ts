import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type XYZ = [number, number, number]
type Paint = number | { color: number, finish: 'metal' | 'light' }
const metal = (color: number): Paint => ({ color, finish: 'metal' })
const lit = (color: number): Paint => ({ color, finish: 'light' })
const brass = metal(0xefaa48)
const gilt = metal(0xffdb83)
const copper = metal(0xb35f29)
const iron = metal(0x25354a)
const ebony = 0x121521
const cream = 0xffefcd
const pi = Math.PI
const tau = pi * 2
const { sin, cos } = Math
const ease = (x: number) => THREE.MathUtils.smoothstep(x, 0, 1)
const up = new THREE.Vector3(0, 1, 0)

// Only independently animated parts need separate draw calls. Everything else
// is coloured at the vertex level and baked into the local coordinate system.
class Model {
  private pieces = {
    paint: [] as THREE.BufferGeometry[],
    metal: [] as THREE.BufferGeometry[],
    light: [] as THREE.BufferGeometry[],
  }

  add(geometry: THREE.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0, r?: XYZ) {
    if (r) geometry.rotateX(r[0]).rotateY(r[1]).rotateZ(r[2])
    geometry.translate(x, y, z)
    const plain = typeof paint === 'number'
    const tint = new THREE.Color(plain ? paint : paint.color)
    if (!plain && paint.finish === 'light') tint.multiplyScalar(1.9)
    const count = geometry.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) tint.toArray(colors, i * 3)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.deleteAttribute('uv')
    if (!geometry.index) geometry.setIndex(Array.from({length: count}, (_, i) => i))
    this.pieces[plain ? 'paint' : paint.finish].push(geometry)
  }

  box(paint: Paint, x: number, y: number, z: number, w: number, h: number, d: number, bevel = 0, r?: XYZ) {
    const shape = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new THREE.BoxGeometry(w, h, d)
    this.add(shape, paint, x, y, z, r)
  }

  oval(paint: Paint, x: number, y: number, z: number, w: number, h = w, d = w, r?: XYZ) {
    const n = Math.max(w, h, d) > 0.12 ? 20 : 10
    this.add(new THREE.SphereGeometry(1, n, n / 2).scale(w, h, d), paint, x, y, z, r)
  }

  drum(paint: Paint, x: number, y: number, z: number, top: number, bottom: number, h: number, n = 24) {
    this.add(new THREE.CylinderGeometry(top, bottom, h, n), paint, x, y, z)
  }

  rod(paint: Paint, a: XYZ, b: XYZ, radius: number, end = radius, n = 9) {
    const start = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(start)
    const center = start.addScaledVector(dir, 0.5)
    const pipe = new THREE.CylinderGeometry(end, radius, dir.length(), n)
    pipe.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()))
    this.add(pipe, paint, center.x, center.y, center.z)
  }

  curve(paint: Paint, points: XYZ[], radius: number, closed = false) {
    const path = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed)
    this.add(new THREE.TubeGeometry(path, Math.max(12, points.length * 2), radius, 6, closed), paint)
  }

  ring(paint: Paint, x: number, y: number, z: number, radius: number, wire: number, depth = 1) {
    this.add(new THREE.TorusGeometry(radius, wire, 7, 36).rotateX(pi / 2).scale(1, 1, depth), paint, x, y, z)
  }

  turn(paint: Paint, x: number, y: number, z: number, profile: [number, number][], depth = 1) {
    const geo = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 32)
    this.add(geo.scale(1, 1, depth), paint, x, y, z)
  }

  build(parent: THREE.Group, x = 0, y = 0, z = 0) {
    const part = new THREE.Group()
    parent.add(part)
    part.position.set(x, y, z)
    for (const finish of ['paint', 'metal', 'light'] as const) {
      const shapes = this.pieces[finish]
      if (!shapes.length) continue
      const shiny = finish === 'metal'
      const material = finish === 'light'
        ? new THREE.MeshBasicMaterial({ vertexColors: true })
        : new THREE.MeshStandardMaterial({
            vertexColors: true, metalness: shiny ? 0.46 : 0.03, roughness: shiny ? 0.26 : 0.59,
            side: THREE.DoubleSide,
          })
      const geo = mergeGeometries(shapes)
      part.add(new THREE.Mesh(geo, material))
      for (const shape of shapes) shape.dispose()
      shapes.length = 0
    }
    return part
  }
}

function pointLight(group: THREE.Group, color: number, intensity: number, range: number, x: number, y: number, z: number) {
  const light = new THREE.PointLight(color, intensity, range)
  light.position.set(x, y, z)
  group.add(light)
  return light
}

function shadow(parent: THREE.Group, w: number, d: number, x = 0, z = 0, y = 0.014) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#ffffff')
  gradient.addColorStop(0.46, '#ffffffb0')
  gradient.addColorStop(1, '#ffffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 64, 64)
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({
    color: 0x160e21, map: new THREE.CanvasTexture(canvas), transparent: true, opacity: 0.65, depthWrite: false,
  }))
  mesh.rotation.x = -pi / 2
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

// A single point cloud for soft, camera-facing candle halos and drifting sparks.
function sparks(parent: THREE.Group, count: number, tint = 0xff922c) {
  const geo = new THREE.BufferGeometry()
  const positions = new THREE.BufferAttribute(new Float32Array(3 * count), 3)
  const sizes = new THREE.BufferAttribute(new Float32Array(count), 1)
  geo.setAttribute('position', positions)
  geo.setAttribute('size', sizes)
  const height = { value: 900 }
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { height, tint: { value: new THREE.Color(tint) } },
    vertexShader: `
      uniform float height;
      attribute float size;
      void main() {
        vec4 pos = modelViewMatrix * vec4(position, 1.);
        gl_Position = projectionMatrix * pos;
        float scale = length(modelViewMatrix[0].xyz);
        gl_PointSize = size * scale * height * projectionMatrix[1][1] * .5 / max(.01, -pos.z);
      }`,
    fragmentShader: `
      uniform vec3 tint;
      void main() {
        vec2 delta = 2. * gl_PointCoord - 1.;
        float r2 = dot(delta, delta);
        float halo = exp(-r2 * 5.) * .4 + exp(-r2 * 25.) * .65;
        float core = 1. - smoothstep(0., .013, r2);
        gl_FragColor = vec4(tint * halo + vec3(1., .78, .42) * core, 1.);
      }`,
  })
  const cloud = new THREE.Points(geo, material)
  const bufferSize = new THREE.Vector2()
  cloud.onBeforeRender = renderer => { height.value = renderer.getDrawingBufferSize(bufferSize).y }
  cloud.frustumCulled = false
  parent.add(cloud)
  return (index: number, x: number, y: number, z: number, size: number) => {
    positions.setXYZ(index, x, y, z)
    sizes.setX(index, size)
    if (index === count - 1) positions.needsUpdate = sizes.needsUpdate = true
  }
}

function hearthDoor(m: Model, x: number, y: number, z: number, half: number, rise: number, fill: Paint) {
  const shape = new THREE.Shape()
  shape.moveTo(-half, 0)
  shape.lineTo(half, 0)
  shape.lineTo(half, rise)
  shape.absellipse(0, rise, half, half * 0.8, 0, pi, false, 0)
  shape.closePath()
  m.add(new THREE.ExtrudeGeometry(shape, {
    depth: 0.026, bevelThickness: 0.013, bevelSize: 0.015, bevelSegments: 3,
  }), fill, x, y, z)
}

export function createStove() {
  const root = new THREE.Group()
  const body = new Model()
  const enamel = metal(0x1c3041)
  shadow(root, 2.3, 1.6)
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) {
      const z = side * 0.31
      body.curve(copper, [[s*.39,.38,z],[s*.5,.29,z],[s*.47,.16,z],[s*.53,.072,z]],.069)
      body.oval(brass, s*.54,.068,z,.105,.063,.085)
      body.oval(gilt, s*.495,.282,z,.084,.036,.08)
    }
    body.curve(brass, [[s*.53,1.4,0],[s*.76,1.36,0],[s*.73,1.21,0],[s*.54,1.13,0]],.038)
    for (const h of [1.4,1.13]) body.oval(gilt,s*.56,h,0,.075)
  }
  body.turn(enamel,0,0,0,[[0,.3],[.55,.3],[.62,.36],[.58,.45],[.55,.51],[.565,1.5],
    [.6,1.56],[.61,1.64],[.47,1.69],[.4,1.81],[.19,1.86],[0,1.86]],.85)
  for (let i=0;i<44;i++) {
    const a = i*tau/44
    body.rod(iron,[.553*sin(a),.45,.47*cos(a)],[.566*sin(a),1.55,.48*cos(a)],.016)
  }
  for (const [y,r,w] of [[.32,.56,.038],[.39,.612,.024],[.46,.582,.018],[1.51,.58,.018],
    [1.57,.61,.038],[1.65,.59,.02],[1.81,.395,.019],[1.857,.18,.025]] as const) {
    body.ring(brass,0,y,0,r,w,.85)
  }
  body.turn(brass,0,1.85,0,[[.165,0],[.12,.035],[.058,.044],[.04,.075],[.079,.113],[.05,.165],[0,.19]])
  body.box(iron,0,.955,.277,1.07,1.085,.42,.15)
  hearthDoor(body,0,.482,.474,.49,.62,brass)
  hearthDoor(body,0,.514,.507,.45,.585,iron)
  hearthDoor(body,0,.56,.535,.402,.52,copper)
  hearthDoor(body,0,.582,.56,.373,.49,lit(0x461108))
  for (let i=0;i<=10;i++) {
    const a = pi*i/10
    body.oval(gilt,.472*cos(a),1.097+.377*sin(a),.523,.017)
  }
  for (const s of [-1,1]) {
    for (let i=0;i<4;i++) body.oval(gilt,s*.474,.57+.14*i,.526,.015)
    body.rod(brass,[s*.46,.98,.55],[s*.46,.98,.67],.034)
    body.oval(copper,s*.46,.98,.685,.062)
    body.oval(gilt,s*.46,.98,.719,.04)
  }
  for (let i=-3;i<=3;i++) {
    body.oval(lit(0xff660e),.098*i,.669,.615,.067,.048,.037)
    body.rod(iron,[.11*i,.56,.727],[.11*i,.745,.71],.016)
    body.oval(brass,.11*i,.753,.71,.02)
  }
  body.box(iron,0,.553,.67,.92,.094,.21,.032)
  body.box(brass,0,.586,.766,.92,.018,.026,.007)
  body.rod(0x4d2017,[-.302,.655,.65],[.275,.738,.682],.047,.058)
  body.rod(0x91351a,[-.21,.73,.683],[.31,.657,.676],.053,.046)
  body.rod(lit(0xff4211),[-.23,.747,.733],[.26,.68,.722],.008)
  body.build(root)

  const flames: THREE.Group[] = []
  for (let i=-2;i<=2;i++) {
    const fire = new Model()
    for (let j=0;j<3;j++) {
      const h = (1 - Math.abs(i)*.177) * (1 - .25 * j)
      const geo = new THREE.LatheGeometry([[0,0],[.06,.016],[.104,.13],[.09,.245],[.038,.393],
        [.027,.49],[0,.62]].map(([r,y])=>new THREE.Vector2(r!*(1-.22*j),y!*h)), 12)
      const v = geo.getAttribute('position')
      for (let k=0;k<v.count;k++) v.setX(k, v.getX(k) + sin(i*3+v.getY(k)*12)*.038)
      fire.add(geo.scale(1,1,.23),lit([0xfd3a05,0xff9405,0xffe45e][j]!),0,0,.023*j)
    }
    flames.push(fire.build(root,i*.125,.68,.621))
  }
  const light = pointLight(root,0xff8633,2.2,4.2,0,1.01,.937)
  const put = sparks(root,31)
  return {
    root,
    update(time: number, _progress: number) {
      light.intensity = 2.35 + .16*sin(time*11) + .2*sin(time*7.8)
      flames.forEach((fire,i)=>{
        fire.scale.y = .91 + .097*sin(9*time+i*17) + .064*cos(5*time+i)
        fire.rotation.z = .09*sin(time*7+i*15)
      })
      for (let i=0;i<30;i++) {
        const phase = (time * (.6 + (i%7)*.041) + 53.14 * (1 + sin(i*7.6))) % 1
        put(i,.28*sin(i*61)+.035*sin(8*phase+i),.695+.58*phase,.7,.1*sin(pi*phase))
      }
      put(30,0,.865,.613,1.37+.09*sin(10*time))
    },
  }
}

function tablecloth(m: Model) {
  const section = (a: number, h: number): XYZ => {
    const r = 1 + h * (.055 + .031 * sin(24*a) + .013 * sin(48*a)) + .018 * sin(h*pi)
    return [1.32 * sin(a) * r, 1.014 - h * (.367 + .058 * cos(a*12)) - .013 * sin(h*pi), .71 * cos(a) * r]
  }
  const vertices: number[] = []
  const indices: number[] = []
  const sections = 192
  for (let i=0;i<=sections;i++) {
    for (let j=0;j<=8;j++) {
      vertices.push(...section(i * tau / sections, j/8))
      if (i && j) {
        const k = i*9 + j
        indices.push(k-10,k-9,k,k,k-1,k-10)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  m.add(g,0xfffaf3)
  m.add(new THREE.CylinderGeometry(1.31,1.326,.038,80).scale(1,1,.54),0xfffdf6,0,1.003,0)
  for (const h of [.8,.89,1]) {
    const points = Array.from({length:sections},(_,i) => section(i*tau/sections,h))
    m.curve(h===1 ? cream : brass, points, h===1 ? .014 : .007,true)
  }
  for (let i = 0; i<48; i++) {
    const a = (i+.5)*tau/48
    const [x,y,z] = section(a,.642)
    m.oval(0xe5cfac,x,y,z,.018,.022,.018)
  }
}

function apple(m: Model, x: number, y: number, z: number, color: number, r: number) {
  m.oval(color,x,y,z,r,r*.95,r)
  m.rod(0x522a20,[x,y+r*.82,z],[x+r*.28,y+r*1.36,z],.009)
  m.oval(0x51742f,x+r*.34,y+r*1.1,z,r*.52,r*.18,r*.25,[0,0,.4])
  m.oval(0xffc697,x-r*.34,y+r*.48,z+r*.796,r*.12,r*.19,r*.065,[0,.02,-.3])
}

function platter(m: Model, x: number, y: number, z: number, r: number, depth: number, h: number) {
  m.turn(0xfff8dc,x,y,z,[[0,.005],[r*.63,.005],[r*.79,.02],[r,h],[r*.99,h+.015],
    [r*.79,.047],[r*.72,.035],[0,.035]],depth)
  m.ring(brass,x,y+h+.009,z,r*.99,.011,depth)
  m.ring(0x25436c,x,y+.051,z,r*.793,.009,depth)
}

function roastedGoose() {
  const roast = new Model()
  const caramel = metal(0xc9581c)
  roast.oval(metal(0xe2772e),0,.249,0,.376,.24,.267,[0,0,.1])
  roast.oval(0x8c3415,-.277,.226,0,.125,.121,.158)
  for (const s of [-1,1]) {
    roast.oval(metal(0xbe531e),.192,.198,s*.212,.189,.11,.094,[0,0,.21])
    roast.oval(caramel,-.127,.156,s*.209,.14,.13,.114)
    roast.rod(caramel,[-.164,.188,s*.213],[-.323,.313,s*.27],.101,.044,16)
    roast.rod(cream,[-.319,.309,s*.27],[-.386,.367,s*.30],.036,.024)
    for (const j of [-1,1]) roast.oval(cream,-.39+.018*j,.37+.018*j,s*.30,.036,.038,.033)
  }
  for (let i=0;i<6;i++) {
    const a = (i-2.5)*.22
    roast.oval(0xeeb565,.30*sin(a),.252+.213*cos(a)+.027*sin(a),.121,.013,.009,.009)
  }
  apple(roast,-.335,.21,.049,0xa62621,.068)
  roast.oval(0x5e2036,-.352,.181,-.05,.057)
  const silver = metal(0xeaf6ff)
  for (const s of [-1,1]) {
    const x = s*.23
    roast.rod(brass,[x,.714,0],[1.425*x,.936,0],.025,.035)
    roast.rod(0x61252a,[x*1.05,.737,0],[1.39*x,.927,0],.028,.03)
    roast.oval(brass,x*1.425,.936,0,.035)
    if (s===1) {
      roast.box(silver,.135,.551,0,.097,.362,.024,.012,[0,0,-.43])
      roast.rod(silver,[.22,.57,0],[.225,.715,0],.012,.011)
    } else {
      roast.rod(silver,[-.229,.723,0],[-.163,.58,0],.017,.018)
      roast.box(silver,-.158,.569,0,.126,.043,.025,.009,[0,0,.427])
      for (let i=0;i<4;i++) {
        roast.rod(silver,[-.205+i*.031,.56+i*.013,0],[-.136+i*.031,.398+i*.013,0],.01,.008)
      }
    }
  }
  return roast
}

export function createFeast() {
  const root = new THREE.Group()
  const table = new Model()
  const wood = 0x59231e
  shadow(root,3.68,1.97)
  for (const s of [-1,1]) {
    for (const z of [-.33,.33]) {
      shadow(root,.55,.39,s*.839,z)
      table.turn(wood,s*.839,0,z,[[.12,.003],[.13,.043],[.07,.095],[.049,.167],[.076,.25],[.081,.35],
        [.065,.405],[.123,.53],[.09,.613],[.086,.94]])
      for (const [y,r] of [[.08,.09],[.246,.076],[.42,.074],[.592,.105]] as const) table.ring(brass,s*.839,y,z,r,.013)
    }
  }
  tablecloth(table)
  platter(table,0,1.022,.044,.608,.675,.104)
  shadow(root,1.46,.984,0,.044,1.026)
  for (let i=0;i<27;i++) {
    const a = i*tau/27
    const x = sin(a)*.485
    const z = .044+cos(a)*.297
    table.oval(0x53752a,x,1.092,z,.086,.037,.045,[0,a+.61,0])
    if (i%3===0) apple(table,x,1.147,z,i%2 ? 0xb51d0e : 0xf3a51c,.068)
    else if (i%2===0) table.oval(0x6a2149,x,1.139,z,.048,.06,.05)
  }
  for (const s of [-1,1]) {
    const x = s*.86
    platter(table,x,1.021,.148,.272,.81,.072)
    platter(table,x,1.089,.148,.195,.826,.121)
    for (let i=0;i<6;i++) {
      const a=i*tau/6
      table.oval(i%2 ? 0x37253c : 0xae2920,x+.09*sin(a),1.195,.15+.072*cos(a),.059)
    }
    apple(table,x,1.258,.148,s===1 ? 0xdb4928 : 0xf3a42e,.081)
    table.turn(gilt,s*.516,1.026,-.305,[[.089,.0],[.08,.021],[.022,.05],[.016,.18],[.06,.202],[.094,.263],
      [.111,.387],[.101,.387],[.091,.301],[0,.22]])
    const cx=s*.936
    table.turn(brass,cx,1.025,-.174,[[.127,0],[.123,.031],[.084,.054],[.043,.113],[.028,.301],[.06,.343],
      [.031,.387],[.091,.426],[.095,.459],[.047,.468]])
    table.drum(cream,cx,1.656,-.174,.044,.048,.349)
    table.rod(ebony,[cx,1.825,-.174],[cx,1.867,-.174],.008)
    table.oval(lit(0xffbc4e),cx,1.896,-.174,.033,.075,.031)
    table.oval(lit(0xfff1b6),cx,1.875,-.149,.021,.045,.016)
  }
  table.build(root)
  const light = pointLight(root,0xffb34e,3.3,4.6,0,2.47,.76)
  const glow = sparks(root,2)
  const goose = roastedGoose().build(root)
  const feet: THREE.Group[] = []
  for (const s of [-1,1]) {
    const leg = new Model()
    leg.rod(0xc0691e,[0,.019,0],[.013,-.123,0],.024,.018)
    for (let i=-1;i<=1;i++) leg.rod(0xe69721,[.013,-.123,0],[-.088,-.127,.047*i],.024,.012)
    feet.push(leg.build(goose,0,.09,s*.129))
  }
  const groundShadow = shadow(root,1.3,.8)
  const steam = new THREE.Group()
  goose.add(steam)
  for (let i=-1;i<=1;i++) {
    const points = Array.from({length:14},(_,k)=>new THREE.Vector3(.04*sin(k*.63+i),k*.024,0))
    const curl = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),20,.01,5),
      new THREE.MeshBasicMaterial({ color:0xfff2da,transparent:true,opacity:.37,depthWrite:false }))
    steam.add(curl)
  }
  return {
    root,
    update(time: number, progress: number) {
      light.intensity = 3.29 + .12 * sin(16*time)
      for (let i=0;i<2;i++) glow(i,i ? .936 : -.936,1.899,-.156,.696+.054*cos(time*13+i*8))
      const jump = Math.min(1,progress/.37)
      const walk = Math.max(0,(progress-.37)/.63)
      const stride = walk * tau * 4
      const lift = sin(jump*pi)
      const up = .955*lift
      const x = -.303*jump - 1.047*walk
      const z = .044 + .915*(1-(1-jump)**2) + .041*walk
      const y = 1.085 - 1.031 * jump + up + .038 * Math.abs(sin(stride))
      goose.position.set(x,y,z)
      goose.rotation.set(.104*sin(stride),.31 + .34*lift + .192*sin(stride),-.17*sin(tau*jump)+.056*cos(stride))
      groundShadow.position.set(x,.027,z)
      groundShadow.material.opacity = .62 * (1-ease(y*.8))
      feet.forEach((leg,i) => {
        leg.visible = progress>.029
        leg.rotation.z = (i ? 1 : -1)*(.48*lift + .604*sin(stride))
      })
      steam.children.forEach((curl,i) => {
        const phase = (time*.65+i*.37)%1
        curl.position.set(.15*(i-1)+.038*sin(phase*6),.39+phase*.34,.04)
        curl.rotation.y = .646*sin(time*3+i)
        const material = (curl as THREE.Mesh<THREE.TubeGeometry,THREE.MeshBasicMaterial>).material
        material.opacity = .32*sin(pi*phase)
      })
    },
  }
}

function present(m: Model, x: number, z: number, w: number, h: number, d: number, paper: number, ribbon: Paint) {
  const y = h+.02
  m.box(paper,x,h*.5,z,w,h,d,.018)
  m.box(paper,x,h-.034,z,w+.029,.089,d+.025,.012)
  m.box(ribbon,x,h*.5,z,w+.032,h+.032,.069,.004)
  m.box(ribbon,x,h*.5,z,.083,h+.035,d+.032,.004)
  for (const s of [-1,1]) {
    m.curve(ribbon,[[x,y,z],[x+.116*s,y+.094,z-.033],[x+.163*s,y+.047,z],[x,y,z+.01]],.019)
    m.oval(ribbon,x,y+.017,z,.045,.034,.042)
  }
}

// Wrapped triangular facets give the finial ridges like a folded foil star.
function star(m: Model, x: number, y: number, z: number, r: number) {
  const corners: XYZ[] = []
  for (let i=0;i<10;i++) {
    const angle = i*pi/5
    const length = i%2 ? r*.455 : r
    corners.push([x+length*sin(angle),y+length*cos(angle),z])
  }
  for (let i=0;i<10;i++) {
    const points = [corners[i]!,corners[(i+1)%10]!]
    for (const sign of [-1,1]) {
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(...points[0]!),new THREE.Vector3(...points[1]!),new THREE.Vector3(x,y,z+sign*r*.391),
      ])
      g.computeVertexNormals()
      m.add(g,i%2 ? brass : gilt)
    }
    m.rod(lit(0xffc351),points[0]!,points[1]!,.012)
  }
}

function picture(m: Model, x: number, y: number, z: number, angle: number, snowman: boolean) {
  function cardBox(paint: Paint, dx: number, dy: number, dz: number, w: number, h: number, d: number, tilt=0) {
    const geo = new THREE.BoxGeometry(w,h,d).rotateZ(tilt).translate(dx,dy,dz).rotateY(angle)
    m.add(geo,paint,x,y,z)
  }
  function dot(paint: Paint, dx: number, dy: number, dz: number, size: number) {
    m.oval(paint,x+dx*cos(angle)+dz*sin(angle),y+dy,z+dz*cos(angle)-dx*sin(angle),size)
  }
  cardBox(gilt,0,0,0,.235,.288,.022)
  cardBox(cream,0,0,.011,.215,.265,.012)
  cardBox(snowman ? 0x39678b : 0x8f2944,0,.008,.02,.18,.218,.006)
  cardBox(cream,0,-.073,.03,.184,.059,.006)
  cardBox(cream,-.044,-.047,.03,.086,.026,.006,-.17)
  if (snowman) {
    dot(cream,0,-.033,.038,.056)
    dot(cream,0,.039,.039,.04)
    cardBox(0xb51e1c,0,.009,.078,.082,.023,.014)
    cardBox(ebony,0,.076,.062,.089,.012,.011)
    cardBox(ebony,0,.089,.053,.059,.035,.026)
    dot(ebony,-.014,.046,.077,.006)
    dot(ebony,.014,.046,.077,.006)
    dot(0xdf6826,0,.036,.079,.009)
  } else {
    cardBox(0xffb047,0,-.018,.042,.105,.074,.016)
    cardBox(cream,-.035,.038,.052,.102,.022,.019,.602)
    cardBox(cream,.035,.038,.052,.102,.022,.019,-.602)
    cardBox(0x814633,.02,-.03,.059,.028,.05,.005)
    cardBox(lit(0xffdf93),-.026,-.012,.058,.032,.028,.005)
  }
  dot(lit(0xffe8ab),-.065,.076,.031,.01)
  dot(lit(0xffe8ab),.068,.054,.031,.008)
  m.rod(gilt,[x,y+.137,z],[x-.079*sin(angle),y+.24,z-.079*cos(angle)],.008)
}

// Each skirt has overlapping scallops, folds and upturned branch tips.
function pineTier(m: Model, level: number, y: number, radius: number, h: number, lobes: number) {
  const vertices: number[] = []
  const indices: number[] = []
  const steps = lobes * 10
  const layers = 10
  const phase = level*1.385
  const edge: XYZ[] = []
  for (let i=0; i<=steps; i++) {
    const a = tau * i / steps
    const lobe = Math.pow((cos(lobes*a + phase)+1)*.5, .57)
    const fine = .026 * cos(3*lobes*a + phase*3)
    const dy = (.108*lobe + .012*cos(a*6+phase)) * Math.sqrt(radius)
    for (let j=0;j<=layers;j++) {
      const t = j/layers
      const flare = (.084*lobe+fine) * t*t
      const r = radius * (.026 + .625*t + .29*t**4 + flare)
      const pt: XYZ = [r*sin(a),y+h*(1-t)-dy*t*t,r*cos(a)]
      vertices.push(...pt)
      if (j===layers) edge.push(pt)
      if (i && j) {
        const k = i * (layers+1) + j
        indices.push(k-layers-2,k-layers-1,k,k-layers-2,k,k-1)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  m.add(geo,[0x0c4037,0x114e3e,0x105342,0x0f604b,0x14654b,0x187155][level]!)
  edge.pop()
  m.curve(0x23654c,edge,.015,true)
  for (let i=0;i<lobes;i++) {
    const a = (tau*i-phase) / lobes
    for (let j=-1;j<=1;j++) {
      const aa = a+.125*j
      const from = radius*.672
      const to = radius*(1.032-.063*Math.abs(j))
      const branch = new THREE.SphereGeometry(1,9,6)
        .scale(radius*.108,.071,radius*.204).rotateX(.499).rotateY(aa)
      m.add(branch,level%2 ? 0x18624e : 0x10533f,(from+to)*.5*sin(aa),y+.015+.035*Math.abs(j),(from+to)*.5*cos(aa))
    }
  }
}

export function createTree() {
  const root = new THREE.Group()
  const fir = new Model()
  shadow(root,4.35,3.98)
  fir.drum(0x693626,0,.419,0,.152,.194,.838)
  fir.drum(0x7b2322,0,.235,0,.374,.32,.449)
  fir.ring(brass,0,.441,0,.375,.027)
  const lights: XYZ[] = []
  const candles: XYZ[] = []
  const colors = [0xc82623,0xffb832,0xb7223e,0x3484bb,0xe9ac44,0xef4436,0x627cc6]
  for (let tier=0;tier<6;tier++) {
    const radius = 1.41 - .202*tier
    const height = .841 + .478*tier
    const lobes = 15 - tier*2
    pineTier(fir,tier,height,radius,tier===5 ? .817 : 1.253,lobes)
    const cord: XYZ[] = []
    const n = 18 * lobes
    for (let i=0;i<n;i++) {
      const angle = tau*i/n
      const wave = .5 + .5*cos((8-tier)*angle+tier*2.75)
      const r = radius*(.979-.184*wave)
      const y = height+.017+wave*.182
      const x = sin(angle)
      const z = cos(angle)
      cord.push([r*x,y,r*z])
      if (i%4===0) lights.push([(r+.02)*x,y,(r+.02)*z])
    }
    fir.curve(brass,cord,.009,true)
    const items = 2*lobes
    for (let i=0;i<items;i++) {
      const a = (i+.218*tier+.31)*tau/items
      const radiusOffset = (i%2 ? 1.005 : .992) * radius
      const x = radiusOffset * sin(a)
      const z = radiusOffset * cos(a)
      const y = height + Math.sin(i*19)*.046
      if (i%2===0) {
        fir.drum(brass,x,y+.016,z,.06,.035,.035,10)
        fir.drum(cream,x,y+.119,z,.025,.03,.169,9)
        fir.drum(ebony,x,y+.213,z,.005,.007,.03,6)
        candles.push([x,y+.256,z])
      } else if ((i+tier*2)%8===3 && tier<5) {
        picture(fir,x,y-.113,z,a,(tier+i)%3!==0)
      } else {
        const size = .084+.017*cos(i*713 + tier)
        const oy = y-.117
        fir.rod(gilt,[x,oy+size,z],[x*.875,y+.073,z*.875],.007)
        fir.drum(brass,x,oy+size,z,.029,.033,.037,9)
        fir.oval(metal(colors[(i+tier*3)%colors.length]!),x,oy,z,size)
        fir.oval(lit(0xffedbd),x-.032,oy+size*.436,z+size*.804,size*.116)
        if (i%4===1) fir.ring(gilt,x,oy,z,size*.997,.005)
      }
    }
  }
  star(fir,0,4.071,0,.34)
  const packages = [
    [-.88,.555,.45,.389,.454,0x9b1f31,gilt],[.787,.726,.404,.299,.385,0x3b80a2,gilt],
    [.504,1.083,.566,.351,.357,0xb72329,brass],[-.332,.973,.41,.441,.37,0xedd49b,0xa6272e],
    [-.873,1.047,.335,.231,.372,0x236b65,gilt],[1.168,.256,.348,.472,.413,0xa7303b,gilt],
    [-.032,1.287,.323,.255,.253,0x50829f,cream],
  ] as const
  for (const [x,z,w,h,d,c,ribbon] of packages) {
    present(fir,x,z,w,h,d,c,ribbon)
    shadow(root,w*2,d*1.8,x,z)
  }
  fir.build(root)
  const upper = pointLight(root,0xffb740,2.7,3.7,0,3.26,1.073)
  const lower = pointLight(root,0xffad43,3.8,4.3,-.67,1.278,1.616)
  const all = [...candles,...lights]
  const glow = sparks(root,all.length+1,0xffa339)
  const bulb = new THREE.SphereGeometry(1,8,6)
  const core = new THREE.InstancedMesh(bulb,new THREE.MeshBasicMaterial({color:0xffe89f}),all.length)
  core.frustumCulled=false
  root.add(core)
  const transform = new THREE.Object3D()
  function update(time: number, progress: number) {
    upper.intensity = 2.7 * (1 - progress)
    lower.intensity = 3.8 * (1 - progress)
    all.forEach(([x,y,z],i) => {
      const isCandle = i < candles.length
      const flicker = .94+.135*sin(8.3*time+i*52)+.064*sin(time*17.1+i*323)
      const t = ease((progress-(i%11)*.013)/.87)
      const s = (isCandle ? .023 : .016)*flicker
      const lift = t * (4.43 + 1.18*sin(i*9.74) + .22*y)
      const drift = t*(1.13+.4*sin(i*7+time))
      const xx = x+drift*x + .21*t*sin(i*17+time)
      const zz = z+drift*z + .27*t*cos(i*12+time)
      transform.position.set(xx,y+lift,zz)
      transform.scale.set(s,isCandle ? s*(2.16-1.16*t) : s,s)
      transform.rotation.z = .175*sin(9.16*time+i)
      transform.updateMatrix()
      core.setMatrixAt(i,transform.matrix)
      glow(i,xx,y+lift,zz,(isCandle ? .521 : .213)*flicker)
    })
    core.instanceMatrix.needsUpdate = true
    glow(all.length,0,4.075,.146,1.09+.105*sin(2.8*time))
  }
  update(0,0)
  return { root, update }
}

function wheel(parent: THREE.Group, x: number, z: number, radius: number) {
  const m = new Model()
  const r = radius-.035
  m.add(new THREE.TorusGeometry(r,.038,8,38),0x282231)
  m.add(new THREE.TorusGeometry(r-.032,.021,7,38),0x9d6438)
  for (let i=0;i<12;i++) {
    const a = i*pi/6
    m.rod(0x974e32,[0,0,0],[r*sin(a),r*cos(a),0],.022,.013,7)
    m.oval(0xd3a745,r*sin(a),r*cos(a),Math.sign(z)*.034,.012)
  }
  m.rod(0x4a2b25,[0,0,-.079],[0,0,.079],.094,.094,12)
  m.oval(0xf4bc53,0,0,Math.sign(z)*.081,.065,.065,.036)
  return { part:m.build(parent,x,radius,z), radius }
}

function coach(parent: THREE.Group) {
  const m = new Model()
  const burgundy = 0x802533
  const black = 0x141725
  const snow = 0xc9dff2
  m.box(black,-.992,.603,0,1.919,.151,.975,.058)
  m.box(burgundy,-1.197,.859,0,1.416,.498,.927,.157)
  m.box(burgundy,-1.197,1.392,0,1.432,.958,1.021,.119)
  m.box(brass,-1.197,1.088,0,1.448,.041,1.044,.018)
  m.box(black,-1.197,1.881,0,1.613,.173,1.181,.084)
  m.box(brass,-1.197,1.821,0,1.604,.035,1.176,.015)
  m.box(snow,-1.197,1.962,0,1.536,.136,1.143,.066)
  m.oval(snow,-1.198,2.009,0,.711,.088,.508)
  m.box(black,-.231,.942,0,.474,.148,.855,.061)
  m.box(black,-.33,1.059,0,.142,.294,.84,.063)
  m.box(black,-.078,.68,0,.289,.055,.871,.024)
  m.box(0x48221f,-1.976,.935,0,.216,.388,.827,.061)
  for (const s of [-1,1]) {
    const z = s*.514
    m.box(black,-1.195,1.454,z,1.313,.648,.038,.018)
    for (let i=-1;i<=1;i++) {
      const x = -1.199+i*.42
      m.box(brass,x,1.448,z+s*.023,.397,.582,.021,.009)
      m.box(lit(0xf29f4d),x,1.448,z+s*.034,.334,.521,.016,.007)
      m.box(0x6f222b,x,1.679,z+s*.046,.332,.07,.016,.006)
      for (const j of [-1,1]) {
        m.oval(0xa6312e,x+j*.12,1.543,z+s*.044,.038,.183,.011,[0,0,j*.274])
      }
      m.box(0x865231,x,1.399,z+s*.049,.019,.422,.015)
    }
    for (const dx of [-.214,.214]) m.box(copper,-1.197+dx,.978,z,.019,.348,.017)
    m.box(brass,-1.043,1.014,z+s*.027,.092,.03,.028,.011)
    m.oval(brass,-1.199,.936,z+s*.017,.066,.067,.018)
    m.oval(burgundy,-1.199,.936,z+s*.035,.041,.046,.017)
    m.curve(iron,[[-1.837,.977,z],[-1.599,1.015,z],[-1.417,.977,z]],.022)
    m.curve(iron,[[-1.807,.44,z*.82],[-1.261,.31,z*.82],[-.583,.376,z*.82],[-.257,.451,z*.82]],.029)
    const lx = -.405
    m.rod(brass,[lx,1.141,z*.8],[lx,1.141,z*1.146],.034)
    m.drum(iron,lx,1.146,z*1.14,.096,.062,.06,6)
    m.drum(lit(0xffd47b),lx,1.273,z*1.14,.092,.071,.199,6)
    m.drum(iron,lx,1.408,z*1.14,.032,.114,.081,6)
    m.oval(brass,lx,1.462,z*1.14,.028)
    m.rod(copper,[-.161,.646,s*.37],[1.318,1.003,s*.29],.032)
    // Driver's reins.
    m.curve(0x492e26,[[.151,1.315,s*.184],[.824,1.206,s*.34],[1.413,1.269,s*.285],[1.882,1.387,s*.14]],.013)
  }
  const coat = 0x203650
  const skin = 0xebaa7b
  m.oval(coat,-.159,1.231,0,.201,.294,.246,[0,0,-.091])
  m.oval(skin,-.112,1.617,0,.182,.203,.181)
  m.oval(0x643627,-.195,1.626,0,.141,.19,.187)
  m.oval(skin,.063,1.611,0,.04,.043,.04)
  m.oval(0x852731,-.124,1.456,0,.207,.078,.223)
  m.drum(black,-.125,1.76,0,.264,.264,.043)
  m.drum(black,-.125,1.904,0,.194,.172,.265)
  m.drum(0xa0472b,-.125,1.815,0,.181,.179,.053)
  m.drum(snow,-.125,2.033,0,.184,.193,.026)
  for (const s of [-1,1]) {
    m.oval(ebony,.04,1.658,s*.09,.016,.021,.017)
    m.oval(0x63341c,.056,1.565,s*.051,.024,.023,.064,[-s*.221,0,0])
    m.rod(coat,[-.153,1.333,s*.203],[.125,1.286,s*.199],.073,.059)
    m.oval(0x392b24,.145,1.287,s*.194,.064)
    m.rod(black,[-.149,1.077,s*.141],[.052,.993,s*.141],.109,.078)
    m.rod(black,[.054,.993,s*.141],[.066,.781,s*.141],.075,.062)
    m.oval(black,.112,.757,s*.141,.124,.062,.071)
  }
  return m.build(parent)
}

function horse(parent: THREE.Group) {
  const m = new Model()
  const chestnut = 0x844334
  const flank = 0x733528
  const mane = 0x31202a
  const hair = 0x4a2831
  m.oval(chestnut,1.054,1.044,0,.575,.329,.27)
  m.oval(chestnut,.704,1.056,0,.31,.334,.29)
  m.oval(chestnut,1.426,1.058,0,.266,.346,.26)
  m.rod(chestnut,[1.313,1.066,0],[1.646,1.672,0],.312,.165,18)
  m.oval(chestnut,1.566,1.452,0,.203,.322,.189,[0,0,-.511])
  for (let i=0;i<8;i++) {
    m.oval(i%2 ? mane : hair,1.504-.047*i,1.665-.047*i,0,.112,.191,.164,[0,0,-.74])
  }
  m.oval(chestnut,1.728,1.652,0,.243,.216,.184,[0,0,-.405])
  m.rod(chestnut,[1.735,1.646,0],[1.991,1.407,0],.16,.122,18)
  m.oval(0xd19776,1.989,1.393,0,.142,.117,.132,[0,0,-.618])
  m.oval(0xf0d4a6,1.954,1.57,0,.172,.043,.052,[0,0,-.774])
  m.oval(mane,1.739,1.831,0,.155,.082,.158,[0,0,-.266])
  m.oval(hair,1.839,1.808,0,.134,.043,.052,[0,0,-.677])
  for (const s of [-1,1]) {
    m.rod(chestnut,[1.627,1.792,s*.113],[1.593,2.013,s*.132],.067,.012)
    m.oval(0xc8886a,1.655,1.895,s*.134,.016,.077,.024,[0,0,.186])
    m.oval(ebony,1.825,1.672,s*.167,.034,.039,.018)
    m.oval(cream,1.841,1.69,s*.182,.009)
    m.oval(0x442332,2.055,1.408,s*.104,.025,.015,.018)
    m.rod(mane,[1.647,1.845,s*.153],[1.718,1.491,s*.172],.019)
    m.rod(mane,[1.714,1.514,s*.173],[1.983,1.38,s*.129],.018)
    m.rod(mane,[1.947,1.555,s*.12],[1.871,1.341,s*.119],.021)
    m.oval(brass,1.725,1.546,s*.187,.034)
    m.oval(brass,1.908,1.396,s*.147,.027)
    m.curve(mane,[[1.301,1.421,s*.077],[1.389,1.261,s*.25],[1.53,1.061,s*.288],[1.637,.979,s*.077]],.052)
    m.rod(brass,[1.309,1.355,s*.204],[1.46,1.167,s*.296],.017)
    m.oval(brass,1.512,1.093,s*.298,.044)
    m.rod(mane,[.643,1.147,s*.29],[1.439,1.064,s*.282],.025)
    m.rod(mane,[.846,1.331,s*.184],[.852,.786,s*.232],.045)
    m.oval(brass,.853,1.137,s*.298,.032)
  }
  const body = m.build(parent)
  const tail = new Model()
  for (let i=0;i<6;i++) {
    const z = (i-2.5)*.029
    const x = -.37+.043*cos(4*i)
    tail.curve(i%2 ? mane : hair,[[0,0,0],[-.201,-.095,z],[-.312,-.41,z],[x,-.68+.082*cos(i),z]],.037)
  }
  const plume = tail.build(body,.523,1.21,0)

  const limbs: { upper:THREE.Group, lower:THREE.Group, phase:number, hind:boolean }[] = []
  for (const s of [-1,1]) {
    for (const hind of [false,true]) {
      const upperDraw = new Model()
      const knee = hind ? -.082 : .041
      upperDraw.oval(hind ? flank : chestnut,0,.018,0,hind?.163:.136,.251,.116)
      upperDraw.rod(chestnut,[0,.012,0],[knee,-.424,0],.123,.058)
      upperDraw.oval(flank,knee,-.424,0,.073,.079,.064)
      const upper = upperDraw.build(body,hind?.706:1.444,.958,s*.161)
      const shin = new Model()
      shin.rod(flank,[0,0,0],[-knee,-.324,0],.056,.042)
      shin.rod(0xe7c7a2,[-knee,-.31,0],[-knee+.016,-.444,0],.047,.058)
      shin.oval(0xe7c7a2,-knee,-.374,0,.057,.061,.056)
      shin.drum(0x2d2126,-knee+.024,-.465,0,.065,.086,.099,10)
      const lower = shin.build(upper,knee,-.424,0)
      limbs.push({upper,lower,hind,phase:(s===1 ? pi : 0)+(hind ? pi+.213 : 0)})
    }
  }
  return (time: number) => {
    const phase = time*12
    plume.rotation.z = -.49 + .173*sin(phase)
    body.position.y = -.015 + .052*Math.abs(sin(phase))
    for (const {upper,lower,phase:offset,hind} of limbs) {
      const step = phase+offset
      const swing = sin(step)
      const flex = Math.max(0,cos(step))
      upper.rotation.z = .56*swing + (hind ? -.2 : .41)*flex
      lower.rotation.z = (hind ? .77 : -1.08)*flex
    }
  }
}

export function createCarriage() {
  const root = new THREE.Group()
  const cabin = coach(root)
  const trot = horse(root)
  shadow(root,2.82,1.72,-1.007)
  shadow(root,2.11,1.091,1.048)
  const wheels = [-.604,.604].flatMap(z=>[wheel(root,-1.596,z,.439),wheel(root,-.257,z,.347)])
  const glow = sparks(cabin,2)
  return {
    root,
    update(time: number, _progress: number) {
      cabin.position.y = .014*sin(15*time)
      cabin.rotation.z = .009*cos(12*time)
      trot(time)
      for (const {part,radius} of wheels) part.rotation.z = -4*time/radius
      glow(0,-.405,1.27,.687,.752)
      glow(1,-.405,1.27,-.687,.752)
    },
  }
}
