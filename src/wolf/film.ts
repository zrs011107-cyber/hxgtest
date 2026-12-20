import * as T from 'three'
import { createLandscape, ground } from './landscape'
import { createSheep, createWolf } from './animals'
import { createPerson, type PersonPose } from './people'

type Pair = [number, number]
const { sin, cos, PI, atan2 } = Math
const { lerp, smoothstep, clamp } = T.MathUtils
const rise = (t: number, a: number, b: number) => smoothstep(t, a, b)
const held = (t: number, a: number, b: number, fade = .5) =>
  rise(t, a, a + fade) * (1 - rise(t, b - fade, b))

const grazing: Pair[] = [
  [1.75, .85], [3.45, -.48], [2.35, -1.8], [3.9, -2.8],
  [-3.2, 1.05], [-1.85, -2.1], [.4, -3.15], [4.6, 1.32],
]
const fields: Pair[] = [[-5.4, -10.5], [-7.45, -11.1], [-4.2, -12.65]]
const summit: Pair[] = [[-1.15, -.15], [-2.05, -1.2], [-.47, -1.78]]

function hoofprint() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 64
  const ctx = tile.getContext('2d')!
  const shade = ctx.createRadialGradient(32, 32, 1, 32, 32, 31)
  shade.addColorStop(0, 'rgba(50,37,27,.53)')
  shade.addColorStop(.5, 'rgba(55,40,25,.30)')
  shade.addColorStop(1, 'rgba(55,40,25,0)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(tile)
}

export function createFilm(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  const scene = new T.Scene()
  const fog = new T.FogExp2(0xc9e6dc, .019)
  scene.fog = fog
  const camera = new T.PerspectiveCamera(36, 1, .07, 135)
  const ambient = new T.HemisphereLight(0xfff7de, 0xaab885, 1.62)
  const sun = new T.DirectionalLight(0xffe5ba, 2.05)
  sun.position.set(-5.2, 8.4, 3.5)
  const rim = new T.DirectionalLight(0xffe3ab, 1.08)
  rim.position.set(5, 4, -7)
  scene.add(ambient, sun, rim)
  const world = createLandscape()
  scene.add(world.root)
  const shadowTexture = hoofprint()
  const shadowMat = new T.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2 })
  const shadowPlane = new T.PlaneGeometry(1, 1)
  shadowPlane.rotateX(-PI / 2)
  function actor<A extends { root: T.Group }>(figure: A, width: number, depth: number) {
    const shade = new T.Mesh(shadowPlane, shadowMat)
    shade.scale.set(width, 1, depth)
    scene.add(figure.root, shade)
    return { ...figure, shade }
  }
  const boy = actor(createPerson('boy'), 1.18, .79)
  const adults = (['farmer', 'woman', 'elder'] as const).map(role => actor(createPerson(role), 1.35, .85))
  const sheep = grazing.map((_, i) => actor(createSheep(i), 1.15, 1.63))
  const wolf = actor(createWolf(), 1.22, 2.15)
  function place(figure: { root: T.Group; shade: T.Mesh }, x: number, z: number, yaw: number, lift = 0) {
    const y = ground(x, z)
    figure.root.position.set(x, y + lift, z)
    figure.root.rotation.y = yaw
    figure.shade.position.set(x, y + .019, z)
    const dx = (ground(x + .1, z) - ground(x - .1, z)) * 5
    const dz = (ground(x, z + .1) - ground(x, z - .1)) * 5
    figure.shade.rotation.set(Math.atan(-dz), yaw, Math.atan(dx), 'ZXY')
  }
  let aspect = 1
  let maxPixels = 1750000
  function resize() {
    const w = Math.max(canvas.clientWidth, 1), h = Math.max(canvas.clientHeight, 1)
    aspect = w / h
    const ratio = Math.min(devicePixelRatio || 1, 1.8, Math.sqrt(maxPixels / (w*h)))
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
    camera.aspect = aspect
  }
  resize()
  function view(x: number, y: number, z: number, dx: number, dy: number, dz: number, fov = 36, width = 1.05) {
    camera.position.set(x + dx, y + dy, z + dz)
    camera.lookAt(x, y, z)
    camera.fov = 360 / PI * Math.atan(Math.tan(fov * PI / 360) * Math.max(1, width / aspect))
    camera.updateProjectionMatrix()
  }
  function cover(t: number, panX: number, panY: number) {
    const vertical = aspect < .88
    const x = vertical ? .12 : .89
    place(boy, x, -.02, -.29)
    boy.pose(t, { idle: 1, look: -.24 + .19 * sin(.48*t) })
    sheep.forEach((lamb, i) => {
      let [sx, sz] = grazing[i]!
      if (i === 0) { sx = x - .86; sz = .42 }
      if (i === 1) { sx = x + 1.08; sz = .05 }
      place(lamb, sx, sz, i === 0 ? .34 : -1 + sin(i * 2.1))
      lamb.pose(t, { graze: i < 2 ? .3 + .24*sin(t*.56+i) : .89, look: sin(t*.45+i)*.5 })
    })
    const center = vertical ? .02 : x - .62 * aspect
    view(center, vertical ? 1.02 : .95, 0, .12*sin(t*.2)+panX*.13, .24+panY*.08, vertical ? 4.60 : 3.83, 35, 0)
  }
  function shepherd(t: number) {
    const walkIn = rise(t, 0, 5.61)
    const away = rise(t, 112.9, 119.7)
    const x = lerp(-1.9, .52, walkIn) - 4.99 * away
    const z = lerp(-2.8, .15, walkIn) - 7.07 * away
    const calling = held(t,20.2,25.6) + held(t,55.45,59.8) + held(t,90.1,97.1)
    const towardsFarm = held(t,20,25.8)+held(t,55.0,59.9)+held(t,90,97.3)
    const yaw = .58 * (1 - walkIn) - .38 - .8 * towardsFarm - 2.2*rise(t,112.6,113.75)
    place(boy,x,z,yaw)
    boy.pose(t, {
      walk: held(t,-1,5.7), bored: held(t,10.3,16.5,1.1)+held(t,51.9,54.8),
      idea: held(t,16.0,20.3), call: calling, laugh: held(t,42.16,47.95)+held(t,65.52,68.4),
      shrug: held(t,76.1,79.9), fear: held(t,84.9,109.8,1.2),
      cry: rise(t,109.5,111.5), run: held(t,112.9,119.9), look: .3*sin(t*.8),
    })
  }
  function villagers(t: number) {
    adults.forEach((adult,i) => {
      const lag = i*.33
      const ascent = rise(t,28.45+lag,35.05+lag)-rise(t,48.6+lag,52+lag)
        + rise(t,59.75+lag,64.38+lag)-rise(t,76.8+lag,80+lag)
      const [fx,fz] = fields[i]!, [tx,tz] = summit[i]!
      const x = lerp(fx,tx,ascent) - sin(PI*ascent)*.67
      const z = lerp(fz,tz,ascent)
      const descending = held(t,48.2,52.6)+held(t,76.65,80.8)
      const state: PersonPose = {
        work: (1-ascent)*(1-held(t,25.5,35)-held(t,58.8,65))*(t>96 ? (i===0?.02:.32) : 1),
        run: held(t,28.1+lag,35.35+lag)+held(t,59.45+lag,64.75+lag), walk: descending,
        angry: held(t,46.7,49)+held(t,68,76.25)*(i===0?1:.37),
        shake: held(t,47.9,50.2)+held(t,101.7,106.2)*(i===0?1:.18),
        talk: i===0?held(t,70.9,76.3)+held(t,102.3,105.7):0, look: .18*cos(t*.6+i),
      }
      const yaw = lerp(.33-i*.31,1.14,ascent)-descending*PI
      place(adult,x,z,yaw)
      adult.pose(t+i*.5,state)
    })
  }
  function flock(t: number) {
    sheep.forEach((lamb,i) => {
      const [homeX,homeZ] = grazing[i]!
      const settles = rise(t,0,5+i*.3)
      const scatter = rise(t,85.65+i*.13,91+i*.38)
      const fallen = i<3?rise(t,96+i*.83,97.4+i*.83):0
      const x = homeX - (1-settles)*1.62 + scatter * (i<3 ? -i*.33-.52 : -4.3-i*.34)
      const z = homeZ - (1-settles)*1.86 + scatter * (i<3 ? -.52+i*.33 : 2.15+i*.31)
      place(lamb,x,z,lerp(.62+sin(i*2.5)*1.7,-1.1+.32*i,scatter))
      lamb.pose(t+i*.37, { graze: settles*(1-scatter)*(.82+.17*sin(t*.75+i)),
        walk: 1-settles, run: held(t,85.6+i*.13,91+i*.38), alarm: rise(t,84.9,86.2)*(1-fallen),
        fallen,look: .52*sin(t*.45+i) })
    })
    const p = rise(t,82.4,87.6), jump = rise(t,86.1,87.48), retreat = rise(t,98,103)
    wolf.root.visible = wolf.shade.visible = t>=81.6 && t<103
    if (wolf.root.visible) {
      const x=lerp(5.05,1.75,p)+retreat*4.6, z=lerp(-4.42,.04,p)-retreat*5.4
      place(wolf,x,z,-.62+retreat*PI,.76*sin(PI*jump))
      wolf.pose(t,{run:held(t,83.1,87.9)+held(t,98,103),leap:sin(PI*jump),look:.3*sin(t*1.3)})
    }
  }
  function shot(t: number) {
    const b = boy.root.position, f = adults[0]!.root.position
    const orbit = .22*sin(t*.38)
    const nearBoy = (distance: number, angle = -.3, height = 1.12) =>
      view(b.x,b.y+height,b.z,angle+orbit,.13,distance,35,.75)
    const nearFarm = (distance: number) =>
      view(f.x-.5,f.y+1.08,f.z,.65+orbit,.65,distance,38,1.13)
    if (t<6.7) view(b.x+.3,b.y+.87,b.z,-1.25+rise(t,0,6)*1.45,2.35,8.9-1.85*rise(t,0,6),39)
    else if (t<10.65) nearFarm(5.6)
    else if (t<25.68) nearBoy(t<15?3.32:t<20.1?2.94:3.39,t>20.1?-2.25:-.39)
    else if (t<35.1) nearFarm(t<28.7?4.2:5)
    else if (t<38.3) view(-.54,1.04,-.5,.3,1.1,5.65,37,1.08)
    else if (t<42.49) view(2.25,.61,-.9,-1.45,.67,4.94,38,1)
    else if (t<47.99) nearBoy(2.86,-.85)
    else if (t<52) nearFarm(4.2)
    else if (t<59.58) nearBoy(t<55?3.65:3.08,-1.7)
    else if (t<65.7) nearFarm(5.3)
    else if (t<68.59) nearBoy(3.22)
    else if (t<76.1) view(f.x+.12,f.y+1.44,f.z,2.28+orbit,.10,2.72,37,.9)
    else if (t<80) nearBoy(2.93,-.9)
    else if (t<85.4) view(4.75,ground(4.75,-3.9)+.88,-3.9,-1.4,.61,4.65-.8*rise(t,80,85),35,.9)
    else if (t<88.65) view(2.4,.73,-.66,-2.45,1.06,5.33,38,1.12)
    else if (t<97) nearBoy(t<92?2.91:3.36,-1.45)
    else if (t<109.4) nearFarm(t<102?6.15:t<106.2?3.58:5.1)
    else if (t<113.1) view(1.79,.5,-.4,.6,1.65,5.35,36,1.08)
    else if (t<116.8) view(b.x,b.y+1.02,b.z,-2.85,.25,-1.55,36,.86)
    else {
      const p=rise(t,116.8,120)
      view(b.x,b.y+1.05,b.z,-3.2-p*1.7,1.15+p*1.35,-3.1-p,38,1)
    }
  }
  const cool = new T.Color(0xb0bfce), warm = new T.Color(0xefcaaf), day = new T.Color(0xc9e6dc)
  function draw(t: number, isCover: boolean, px=0, py=0) {
    const danger = isCover?0:held(t,79.75,111.4,3.3)*.89
    const dusk = isCover?0:rise(t,105.5,118)*.89
    fog.color.copy(day).lerp(cool,danger).lerp(warm,dusk)
    ambient.intensity=1.62-.27*danger-.2*dusk
    sun.intensity=2.05-1.08*danger-.63*dusk
    world.update(t,danger,dusk)
    if (isCover) {
      cover(t,px,py)
      wolf.root.visible=wolf.shade.visible=false
      villagers(0)
    } else { shepherd(t); villagers(t); flock(t); shot(t) }
    renderer.render(scene,camera)
  }
  return {
    draw, resize, setResolution(pixelCount:number) {maxPixels=pixelCount; resize()},
    dispose() {
      const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>(), textures=new Set<T.Texture>()
      scene.traverse(part=>{
        if (!(part instanceof T.Mesh)) return
        if (part instanceof T.InstancedMesh) part.dispose()
        geometries.add(part.geometry)
        for(const material of Array.isArray(part.material)?part.material:[part.material]) materials.add(material)
      })
      for(const material of materials) {
        for(const value of Object.values(material)) if(value instanceof T.Texture) textures.add(value)
        material.dispose()
      }
      textures.forEach(texture=>texture.dispose())
      geometries.forEach(geometry=>geometry.dispose())
      renderer.dispose()
    },
  }
}
