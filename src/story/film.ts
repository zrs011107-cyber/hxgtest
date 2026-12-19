import * as T from 'three'
import { createCharacter } from './characters'
import { createCarriage, createFeast, createStove, createTree } from './dreams'
import { createVillage } from './village'
import { contact, dreamDust, halo, lightMatch, snowField, softTexture, winterSky } from './effects'
import { createLens } from './lens'

const { sin, cos, PI } = Math
const { lerp, smoothstep, clamp } = T.MathUtils
const vector = () => new T.Vector3()
type Point = [number, number, number]
type Actor = ReturnType<typeof createCharacter>
type Pose = Parameters<Actor['pose']>[1]

function slipper() {
  const shoe = new T.Group()
  const shape = new T.SphereGeometry(1, 20, 12)
  function patch(color: number, pos: Point, scale: Point) {
    const part = new T.Mesh(shape, new T.MeshStandardMaterial({ color }))
    part.position.set(...pos)
    part.scale.set(...scale)
    shoe.add(part)
  }
  patch(0x3a2125, [0, -0.036, 0.05], [0.13, 0.038, 0.265])
  patch(0x976039, [0, -0.017, 0.05], [0.128, 0.031, 0.266])
  patch(0x75372b, [0, 0.028, 0.165], [0.132, 0.09, 0.158])
  patch(0xe8c496, [0, 0.04, 0.074], [0.13, 0.093, 0.042])
  return shoe
}

export function createFilm(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance', alpha: false })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(35, 1, 0.08, 120)
  const lens = createLens(renderer)
  const fog = new T.FogExp2(0x324976, 0.048)
  scene.fog = fog
  const skyLight = new T.HemisphereLight(0xbad5ff, 0x655d88, 1.18)
  const moon = new T.DirectionalLight(0xaccdff, 1.86)
  moon.position.set(-5, 9, -4)
  const lamp = new T.PointLight(0xffb35a, 9, 6, 1.75)
  lamp.position.set(3.08, 3.12, -3.49)
  const key = new T.PointLight(0xffd7b1, 4, 6, 1.65)
  const rim = new T.PointLight(0xffbb5b, 8, 5, 1.7)
  scene.add(skyLight, moon, lamp, key, rim)
  const village = createVillage()
  scene.add(village.root)
  const map = softTexture()
  const sky = winterSky(scene, map)
  const weather = new T.Scene()
  const snow = snowField(weather, lens.depth)
  const match = lightMatch(scene, map)
  const dust = dreamDust(map)
  const aura = halo(map, 0xffae45, 4.8)
  const shoes = [slipper(), slipper()]
  scene.add(...shoes, dust.particles, aura)

  function actor(role: Parameters<typeof createCharacter>[0]) {
    const figure = createCharacter(role)
    const shadow = contact(map, 1.88, 1.43)
    figure.root.add(shadow)
    scene.add(figure.root)
    return { ...figure, shadow }
  }
  const girl = actor('girl')
  const grandmother = actor('grandma')
  const boy = actor('boy')
  const man = actor('man')
  const woman = actor('woman')
  const cast = [girl, grandmother, boy, man, woman]
  const haloMaterials = new Map<T.Material, T.Material>()
  grandmother.root.traverse(part => {
    if (!(part instanceof T.Mesh) || part === grandmother.shadow) return
    const original = part.material as T.Material
    if (!haloMaterials.has(original)) {
      const mat = original.clone()
      mat.transparent = true
      haloMaterials.set(original, mat)
    }
    part.material = haloMaterials.get(original)
  })
  const carriages = [createCarriage(), createCarriage()]
  const stove = createStove(), feast = createFeast(), tree = createTree()
  const props = [...carriages, stove, feast, tree]
  for (const item of props) scene.add(item.root)

  let aspect = 1
  let height = 1
  let maxPixels = 2100000
  function resize() {
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight)
    aspect = w / h
    const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPixels / w / h))
    height = Math.round(h * density)
    renderer.setSize(Math.round(w * density), height, false)
    lens.resize(renderer.domElement.width, height)
    camera.aspect = aspect
    camera.updateProjectionMatrix()
  }
  resize()

  const target = vector()
  const tip = vector()
  const sunrise = new T.Color(0xffd9bb)
  const night = fog.color.clone()
  const ambient = skyLight.color.clone()
  const moonlight = moon.color.clone()
  // The wall set has its own coordinate frame, with the camera looking across the street.
  const corner = (x: number, y: number, z: number): Point => [3.94 - z, y, 4.06 + x]
  function shot(from: Point, to: Point, fov: number, minAspect = 1.31) {
    camera.position.set(...from)
    target.set(...to)
    // Widen the lens in portrait mode without retreating into the opposite houses.
    camera.fov = 360 / PI * Math.atan(Math.tan(fov * PI / 360) * Math.max(1, minAspect / aspect))
    camera.lookAt(target)
    camera.updateProjectionMatrix()
  }
  function atWall(from: Point, to: Point, fov: number, minAspect?: number) {
    shot(corner(...from), corner(...to), fov, minAspect)
  }
  function show(person: Actor, time: number, pos: Point, angle: number, pose: Pose) {
    person.root.visible = true
    person.root.position.set(...pos)
    person.root.rotation.set(0, angle, 0)
    person.pose(time, pose)
  }
  function imagine(prop: typeof stove, amount: number, position: Point, angle: number, t: number, progress: number) {
    if (amount < 0.001) return
    prop.root.visible = true
    prop.root.position.set(...corner(...position))
    prop.root.rotation.y = -PI / 2 + angle
    prop.root.scale.setScalar(amount)
    prop.update(t, progress)
  }

  function draw(t: number, cover: boolean, pointerX = 0, pointerY = 0) {
    const e = (a: number, b: number) => smoothstep(t, a, b)
    const between = (a: number, b: number, c: number, d: number) => e(a, b) - e(c, d)
    const flash = (at: number, length: number) => between(at, at + 0.16, at + 0.17, at + length)
    let flame = 0, handful = 0, magic = 0, white = 0, veil = 0, blur = 2.5
    const dawn = !cover && t >= 136 ? 1 : 0
    const heaven = cover ? 0 : between(123, 131, 135.95, 136)
    fog.color.copy(night).lerp(sunrise, dawn || heaven)
    fog.density = 0.048 - 0.019 * heaven
    skyLight.color.copy(ambient).lerp(sunrise, dawn || heaven)
    skyLight.intensity = 1.18 + dawn * 0.7 + heaven
    moon.color.copy(moonlight).lerp(sunrise, dawn || heaven)
    moon.intensity = 1.86 + 0.52 * dawn
    lamp.intensity = dawn ? 0 : 9
    rim.intensity = 0
    key.intensity = 4
    girl.shadow.visible = true
    for (const person of cast) person.root.visible = false
    for (const prop of props) prop.root.visible = false
    for (const shoe of shoes) shoe.visible = false
    aura.visible = false
    village.root.visible = !heaven || t < 131
    village.update(t, dawn)

    if (cover) {
      const portrait = aspect < 0.88
      const offset = portrait ? -0.04 : 0.596 * Math.min(2.27, aspect)
      const look = portrait ? 1.49 : 1.19
      const range = portrait ? 5.96 : 4.54
      shot([0.064 * sin(t * 0.28) + 0.12 * pointerX, look + 0.21 + pointerY * 0.065, range + 0.045 * cos(t * 0.31)],
        [0, look, 0], portrait ? 40 : 35.5, 0)
      show(girl, t, [offset, 0, 0], -0.39, { strike: 1, cold: 0.34, lookUp: 0.11 + 0.09 * sin(t * 0.65) })
      key.position.set(offset - 1.34, 2.3, 1.48)
      key.intensity = 3.1
      rim.position.set(offset + 0.88, 2.7, -0.83)
      rim.intensity = 8
      flame = 1
      blur = 4.5
    } else if (t < 24) {
      const alarm = e(6.7, 8.25)
      const gx = -0.58 + 1.09 * alarm + 0.38 * e(14, 22)
      const gz = -5.9 + Math.min(t, 7) * 0.69 + alarm * 1.08 + Math.max(0, t - 12.2) * 0.5
      const walking = 1 - between(7.9, 8.5, 12, 12.7)
      show(girl, t + 0.54 * alarm, [gx, 0, gz], 0.04 + 0.65 * between(6.2, 7.3, 8.1, 8.9)
        - 0.49 * between(9, 10.5, 12.5, 14), { walk: walking, cold: 0.83 })
      key.position.set(gx - 1.3, 2.45, gz + 1.02)
      if (t < 6.65) {
        const p = e(0, 7.4)
        shot([2.72 - 2.66 * p, 3.3 - 2.28 * p, gz + 8.75 - 4.48 * p], [gx - 0.2, 1.25 - p * 0.24, gz], 39)
      } else if (t < 14.8) {
        const p = e(7, 14.8)
        shot([-1.15 + 2.2 * p, 1.43 - 0.45 * p, 6.44 - 1.76 * p], [0, 0.99, gz], 38, 1.52)
      } else if (t < 18.85) {
        const p = e(14.8, 18.85)
        shot([gx - 0.68, 0.36 + p * 1.46, gz + 2.09 + p * 0.67], [gx, 0.29 + p * 1.12, gz], 33, 0.97)
      } else {
        const p = e(19, 24)
        shot([gx + 1.73 - 1.94 * p, 1.43, gz + 4.55], [gx, 1.13, gz], 36)
      }
      for (const [i, cart] of carriages.entries()) {
        const z = i ? -1.86 : 1.47
        const sign = i ? -1 : 1
        const x = (t - (i ? 9.41 : 7.78)) * 4.08 * sign
        if (Math.abs(x) < 7.4) {
          cart.root.visible = true
          cart.root.rotation.y = i ? PI : 0
          cart.root.position.set(x, 0, z)
          cart.update(t, 0)
        }
      }
      const pick = e(11.45, 12.17)
      const run = e(12.06, 15.3)
      if (t > 8.7 && t < 15.3) {
        const bx = lerp(-3.77, -0.74, e(8.7, 11.35)) - run * 4.7
        show(boy, t * 1.64, [bx, 0, 0.36 + 0.92 * run], 1.36 - 2.76 * e(11.74, 12.7), {
          walk: 1 - between(10.94, 11.32, 12.06, 12.26), pickup: between(11, 11.64, 11.7, 12.34),
        })
      }
      shoes.forEach((shoe, i) => {
        if (t > 15.2) return
        shoe.visible = true
        const loss = e(6.98 + i * 0.29, 8.25 + i * 0.3)
        girl.feet[i]!.getWorldPosition(shoe.position)
        shoe.position.lerp(target.set(i ? -0.39 : 2.84, 0.07, i ? 0.38 : -1.84), loss)
        shoe.position.y += sin(loss * PI) * 0.65
        if (i && pick) shoe.position.lerp(boy.hands[0]!.getWorldPosition(target), pick)
        shoe.rotation.set(loss * PI * 2, loss * (i ? -1.5 : 2.34), pick * -1.5)
      })
      show(man, t, [2.32, 0, -11.6 + t * 0.83], 0, { walk: 1 })
      show(woman, t + 1, [-2.27, 0, -1.72 - t * 0.72], PI, { walk: 1 })
    } else {
      const sit = e(27.55, 29.8)
      const stoveLight = between(36.25, 38.23, 49.6, 50.36)
      const dinner = between(55.57, 57.22, 71.63, 72.28)
      const christmas = between(78.13, 80.12, 93.7, 95)
      const gran = between(108.28, 110.7, 135.97, 136)
      magic = stoveLight + dinner + christmas + gran
      const hug = between(124, 126.6, 135.98, 136)
      const fly = between(126.1, 135.95, 135.97, 136)
      const lift = 17.5 * fly
      const strike = between(33.82, 35.88, 50.07, 51.58)
        + between(53.34, 55.1, 71.86, 73.46)
        + between(76.13, 77.74, 89.76, 91.47)
        + between(105.71, 107.64, 123.1, 125.37)
      flame = between(35.9, 36.11, 49.66, 50.05) + between(55.1, 55.3, 71.62, 72.01)
        + between(77.7, 77.9, 89.72, 90.14) + between(107.7, 107.91, 123.9, 125.62)
      handful = between(120.89, 122.32, 124.18, 125.3)
      const gx = -0.98 - 1.15 * (1 - e(24, 27.34)) + 0.62 * hug
      const gy = lift + hug * 0.55
      const gz = 0.19 + 1.49 * (1 - e(24, 27.6)) + 0.22 * hug
      const facing = -PI / 2 + 0.58 + (1 - e(26, 27.72)) * 1.42 + hug * 0.42 - 0.34 * dawn
      const swipe = (cue: number) => between(cue - 0.69, cue - 0.23, cue - 0.2, cue + 0.07)
      show(girl, t, corner(gx, gy, gz), facing, {
        walk: 1 - e(26.66, 27.45), cold: (1 - magic) * (1 - dawn), sit: sit - 0.29 * hug,
        strike, hug, reach: between(85, 87.35, 89.98, 91.8) + between(113, 115.17, 119.24, 121.6),
        lookUp: 0.55 * stoveLight + 0.41 * dinner + 0.98 * between(78.5, 81, 103, 104.9) + gran * 0.87 - 0.55 * hug,
        smile: magic * 0.92 + dawn * 0.56, sleep: dawn, burned: dawn, bundle: handful,
        warmFeet: between(45.34, 48.7, 49.7, 51.3),
        swipe: swipe(35.9) + swipe(55.1) + swipe(77.7) + swipe(107.7),
      })
      girl.shadow.visible = hug < 0.2
      key.position.set(...corner(-0.48, gy + 2.27, 2.03))
      key.intensity = 2.47 + 3.75 * magic + 2 * dawn
      rim.position.set(...corner(1.13, lift + 1.59, 0.69))
      rim.intensity = 5.9 * magic + 3 * dawn
      imagine(stove, stoveLight, [0.79, 0, 0.53], -0.57, t, e(38, 50))
      imagine(feast, dinner, [1.13, 0, 0.57], -0.03, t, e(65.28, 71.7))
      imagine(tree, christmas, [0.87, 0, 0.47], -0.14, t, e(89.6, 95))
      if (gran > 0) {
        show(grandmother, t, corner(0.67 - 0.31 * hug, lift, 0.08), -PI / 2 - 0.7 - 0.3 * hug, {
          reach: e(109, 112.55) * (1 - hug), smile: 1, hug, sit: between(122.6, 124.92, 125.08, 127.63) * 0.68,
        })
        for (const mat of haloMaterials.values()) mat.opacity = gran
        grandmother.shadow.visible = gran > 0.8 && fly === 0
        aura.visible = true
        aura.position.set(...corner(0.53 - hug * 0.5, lift + 1.54, -0.28))
        aura.scale.setScalar(4.3 + 1.55 * hug)
        aura.material.opacity = 0.86 * gran
      }
      dust.particles.position.set(...corner(0.65 - 0.65 * hug, lift, 0.4))
      if (t < 32) {
        const p = e(24, 32)
        atWall([1.81 - 2.18 * p, 1.61 - p * 0.32, 7.2 - 3.3 * p], [gx, 1.12 - sit * 0.34, gz], 35, 1)
      } else if (t < 37.02 || (t >= 50.4 && t < 56.27) || (t >= 72.3 && t < 78.56) || (t >= 105 && t < 109.04)) {
        const push = strike * 0.48
        atWall([0.68 - push, 1.13, 2.61 - push * 0.3], [-0.86, 0.91, 0.43], 35, 0.91)
      } else if (t < 50.4) {
        const p = e(37, 49.6)
        atWall([1.21 - 2.06 * p, 1.27 - 0.34 * p, 5.35 - 0.54 * p], [0.02, 0.91, 0.6], 34, 1.39)
      } else if (t < 72.3) {
        const wide = 1 - between(58.7, 60.79, 64.43, 66.28)
        const approach = e(65.28, 71.78)
        atWall([0.95 - 1.67 * approach, 2.33 - 1.25 * approach, 3.92 + 2.34 * wide - approach],
          [1.08 - wide * 0.69 - approach * 0.59, 1.32 - wide * 0.36 - approach * 0.23, 0.79 + approach * 0.36], 32, 1.53)
      } else if (t < 105) {
        const rise = e(89.62, 95.42)
        const treePan = e(78.56, 89.58)
        const p = e(93.79, 96.22)
        atWall([-1.7 + treePan * 1.92, 1.66 - treePan * 0.57, 7.68 - treePan * 0.38],
          [0.16, 2.07 + 5.7 * rise, 0.33], 40, 1)
        if (p) {
          camera.position.lerp(target.set(0, 2, 5), p)
          camera.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(0.63 + 0.15 * e(96, 105), 0.07, 0)), p)
        }
      } else if (t < 136) {
        const close = between(112.1, 115.45, 121.55, 124.34)
        atWall([0.48 - close * 0.92 - sin(fly * 3) * 1.62, 1.55 + lift - fly, 5.89 - close * 1.37 + 2.3 * fly],
          [-0.07 - close * 0.24, 1.35 + lift + 0.14 * close, 0.3], 35 + fly * 6, 1.16)
      } else {
        const p = e(136, 148)
        const pull = e(148.1, 156)
        show(man, t, corner(1.12, 0, 0.79), -PI / 2 - 1.36, { cold: 0.52 })
        show(woman, t, corner(0.36, 0, 1.17), -PI / 2 - 1.94, { cold: 0.46 })
        atWall([0.54 - 1.21 * p - 2.45 * pull, 2.18 - p * 1.23 + pull * 2.55, 6.41 - 3.39 * p + 5.15 * pull],
          [-0.1 - p * 0.81, 1.18 - p * 0.44 + pull * 0.3, 0.34], 35, 1.08)
      }
      white = 0.12 * (flash(35.9, 1.44) + flash(55.1, 1.27) + flash(77.7, 1.45) + flash(107.7, 1.64))
        + 0.3 * flash(122.3, 2.14) + between(133.7, 136, 136, 137.62)
    }
    if (!cover) {
      for (const cut of [24, 32, 50.4, 72.3, 105]) {
        veil += (1 - smoothstep(Math.abs(t - cut), 0, 0.52)) * 0.83
      }
      veil += e(154.2, 156)
    }
    dust.update(t, magic * 0.89)
    girl.matchTip.getWorldPosition(tip)
    match(t, tip, flame, handful)
    sky(camera, cover ? t % 90 : t, dawn, heaven)
    snow(t, height, (1 - dawn * 0.83) * (1 - heaven * 0.8) * (1 - magic * 0.4) * (1 - white) * (1 - veil))
    const focus = camera.position.distanceTo(girl.root.position) - (cover ? 0.27 : 0.4)
    lens.render(scene, weather, camera, focus, blur, clamp(veil, 0, 1), clamp(white, 0, 1))
  }

  return {
    draw, resize,
    setResolution(limit: number) {
      if (maxPixels === limit) return
      maxPixels = limit
      resize()
    },
    dispose() {
      const materials = new Set<T.Material>()
      const textures = new Set<T.Texture>()
      for (const layer of [scene, weather]) layer.traverse(item => {
        if (item instanceof T.Mesh || item instanceof T.Points || item instanceof T.Sprite) {
          if (item instanceof T.InstancedMesh) item.dispose()
          item.geometry.dispose()
          const list = Array.isArray(item.material) ? item.material : [item.material]
          list.forEach(mat => materials.add(mat))
        }
      })
      for (const material of materials) {
        for (const entry of Object.values(material)) if (entry instanceof T.Texture) textures.add(entry)
        material.dispose()
      }
      textures.forEach(texture => texture.dispose())
      lens.dispose()
      renderer.dispose()
    },
  }
}
