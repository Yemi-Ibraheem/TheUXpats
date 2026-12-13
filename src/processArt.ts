// The orbit sits behind the booking workflow. Positive z is towards the viewer.
type Context = CanvasRenderingContext2D
type Point = [number, number, number]
const { cos, sin, PI } = Math
const tau = 2 * PI

function camera(yaw: number, pitch: number) {
  const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch)
  return (x: number, y: number, z: number): Point => {
    const depth = z * a - x * b
    return [x * a + z * b, y * c + depth * d, depth * c - y * d]
  }
}

function stroke(ctx: Context, color: string, width: number, alpha = 1) {
  ctx.lineWidth = width
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.stroke()
  ctx.globalAlpha = 1
}

function glow(ctx: Context, x: number, y: number, radius: number, color: string) {
  const light = ctx.createRadialGradient(x, y, 0, x, y, radius)
  light.addColorStop(0, color)
  light.addColorStop(1, 'transparent')
  ctx.fillStyle = light
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
}

function spark(ctx: Context, [x, y]: Point, r: number) {
  glow(ctx, x, y, r * 7, '#00ff83ae')
  ctx.fillStyle = '#e3fff1'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, tau)
  ctx.fill()
}

const sphere: Point[] = []
for (let j = 1; j < 64; j++) {
  const lat = j * PI / 64
  const count = Math.round(120 * sin(lat))
  for (let i = 0; i < count; i++) {
    const u = tau * i / count
    sphere.push([cos(u)*sin(lat), cos(lat), sin(u)*sin(lat)])
  }
}

// Automate — rotating point cloud and satellites in inclined orbits.
function globe(ctx: Context, t: number, pan: number, tilt: number, hover: number) {
  const project = camera(t * .19 + pan, -.34 + tilt + .12 * sin(.6 * t))
  const r = 105 + 7 * hover
  ctx.rotate(.35)
  glow(ctx, 0, 0, r * 1.3, '#00d87a48')
  ctx.fillStyle = '#6dffb1'
  for (const p of sphere) {
    const [x,y,z] = project(...p)
    const size = 1.3 + (1 - z * z) * .8
    ctx.globalAlpha = z < 0 ? .05 : .13 + .26 * (1 - z * z)
    ctx.fillRect(r*x - size/2,r*y - size/2,size,size)
  }
  ctx.globalAlpha = 1
  for (let i = 0; i < 3; i++) {
    const radius = 133 + hover * 8 + 6 * sin(t * .6 + i)
    const angle = -.92 + i * 1.06 + .11 * sin(t * .35) + pan
    const minor = radius * (.32 + .12 * cos(t * .4 + i) + tilt * .5)
    ctx.save()
    ctx.rotate(angle)
    for (const side of [1, 0]) {
      ctx.beginPath()
      ctx.ellipse(0,0,radius,minor,0,PI*side,PI*(1+side))
      stroke(ctx, '#76ffaf', 1, side ? .2 : .42)
    }
    for (let j = 0; j < 2; j++) {
      const a = t * (.68 + i * .12) + 2.05 * i + j * PI
      spark(ctx, [radius * cos(a), minor * sin(a), 0], j ? 1.6 : 2.4)
    }
    ctx.restore()
  }
}

// Light travels along the same curves as the connecting threads.
function stream(ctx: Context, width: number, t: number, spacing: number) {
  const length = width / spacing
  ctx.save()
  ctx.scale(spacing, spacing)
  const wave = (x: number, i: number) =>
    (.037 * sin(7 * x - t * .7) + .072 * sin(6 * x + i * .072 + t * .35)
      + .022 * cos(10 * x - t * .6 + i * .19)) * (.61 - .39 * cos(x * tau))
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 14; i++) {
    ctx.beginPath()
    for (let j = -100; j <= 100; j++) {
      const x = j * length / 200
      ctx.lineTo(x, wave(x,i))
    }
    stroke(ctx, '#38ed86', .82/spacing, i % 9 === 0 ? .36 : .08)
    const x = ((i * 1.377 + t * .22) % length) - length/2
    spark(ctx,[x,wave(x,i),0],(i % 4 === 0 ? 2 : .9)/Math.max(spacing,210))
  }
  // Scatter a few flecks of light around the moving threads.
  ctx.fillStyle = '#87ffb3'
  const dot = 1.35 / Math.max(spacing,240)
  for (let i = 1; i < 310; i++) {
    const x = ((i * .75488 + t * .032) % length) - length/2
    const y = .17 * sin(i * 73) * sin(i * 89) + .04 * cos(9 * x + t)
    ctx.globalAlpha = .23 + .19 * sin(i + t)
    ctx.fillRect(x, y, dot, dot)
  }
  ctx.restore()
}

export function drawProcess(ctx: Context, width: number, height: number, spacing: number,
  t: number, pan: number, tilt: number, hover: number, single: boolean) {
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  ctx.translate(width/2, height/2)
  if (!single) {
    stream(ctx, width, t, spacing)
    ctx.translate(spacing, 0)
  }
  const size = Math.min(height, spacing * .78) / 316
  ctx.scale(size, size)
  glow(ctx, 0, 0, 170, '#041c10f5')
  glow(ctx, 0, 0, 165, '#00bd5c42')
  globe(ctx, t, pan, tilt, hover)
  ctx.restore()
}
