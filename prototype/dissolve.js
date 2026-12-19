// Watercolor dissolve: pigment lifts from the paper in order of contrast.
// The faintest washes go first and the darkest strokes last. A rank lookup
// table keeps the pace even, whatever the painting's tonal distribution.
// The page's paper colour, from palette.css, so painted paper reads as blank.
const PAPER = (getComputedStyle(document.documentElement).getPropertyValue('--paper').trim().match(/[0-9a-f]{2}/gi) ?? ['ff', 'f3', 'e3']).map(hex => parseInt(hex, 16))

function contrast(r, g, b) {
  const dr = (PAPER[0] - r) / 255, dg = (PAPER[1] - g) / 255, db = (PAPER[2] - b) / 255
  return Math.min(1, Math.sqrt(dr * dr * .8 + dg * dg + db * db * .7) / 1.25)
}

// Map each contrast value (0–255) to its pace in the dissolve. About half of a
// painting is painted paper, which barely shows against the page, so it takes
// only the first moment and the pigment shares the rest of the time. Each pixel
// is weighted by how much it shows, so dark areas such as the door get more
// time and the painting changes at an even rate.
const FLOOR = .06, PAPER_SHARE = .08
function rankTable(image) {
  const small = document.createElement('canvas')
  small.width = 240
  small.height = Math.round(240 * image.height / image.width)
  const context = small.getContext('2d', {willReadFrequently: true})
  context.drawImage(image, 0, 0, small.width, small.height)
  const pixels = context.getImageData(0, 0, small.width, small.height).data
  const counts = new Float64Array(256)
  let total = 0
  for (let i = 0; i < pixels.length; i += 4) {
    const c = contrast(pixels[i], pixels[i + 1], pixels[i + 2])
    if (c >= FLOOR) {
      const weight = c ** 1.45
      counts[Math.round(c * 255)] += weight
      total += weight
    }
  }
  const table = new Uint8Array(256 * 4)
  let sum = 0
  for (let i = 0; i < 256; i++) {
    sum += counts[i]
    const c = i / 255
    const rank = c < FLOOR ? PAPER_SHARE * c / FLOOR
      : PAPER_SHARE + (1 - PAPER_SHARE) * (sum - counts[i] / 2) / Math.max(total, 1)
    table.fill(Math.round(255 * rank), i * 4, i * 4 + 4)
  }
  return table
}

const vertex = `#version 300 es
in vec2 corner;
out vec2 uv;
void main() {
  uv = corner * .5 + .5;
  uv.y = 1. - uv.y;
  gl_Position = vec4(corner, 0, 1);
}`

const fragment = `#version 300 es
precision highp float;
uniform sampler2D art;
uniform sampler2D ranks;
uniform float fade;
uniform float painting;
uniform vec2 size;
in vec2 uv;
out vec4 color;
const vec3 paper = vec3(${PAPER.join(", ")}) / 255.;
float contrast(vec3 c) {
  vec3 d = paper - c;
  return min(1., sqrt(dot(d * d, vec3(.8, 1, .7))) / 1.25);
}
float hash(vec2 p) {return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
void main() {
  // The texture is the painting at exactly the canvas size, read one texel per
  // pixel, so the first frame is as sharp as the plain image it replaces.
  vec4 pigment = texelFetch(art, ivec2(uv * size), 0);
  vec2 p = uv * size;
  // Large blooms decide where a wash breaks up; fine grain roughens its edge
  // like pigment caught in the paper's tooth.
  float bloom = noise(p / 70.) * .65 + noise(p / 23.) * .35;
  float tooth = noise(p / 3.) - .5;

  // Colour: a blurred sample makes whole washes lift together.
  float c = mix(contrast(pigment.rgb), contrast(textureLod(art, uv, 2.).rgb), .45);
  float rank = texture(ranks, vec2(c, .5)).r * .82 + bloom * .18 + tooth * .05;
  // Lifting takes the faintest washes first. Painting is the other way round
  // from the same ranks: the faintest washes go down first, the darks last,
  // as a watercolourist works from light to dark.
  float lift = smoothstep(fade - .16, fade, rank);
  float wash = mix(lift, 1. - lift, painting) * pigment.a;

  color = vec4(pigment.rgb * wash, wash);
}`

function compile(gl, type, source) {
  const shader = gl.createShader(type)
  gl.shaderSource(shader, source)
  gl.compileShader(shader)
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader))
  return shader
}

function texture(gl, unit, source, width, height) {
  const handle = gl.createTexture()
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D, handle)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  if (width) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  } else {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  }
}

// Let the browser scale the painting to the canvas size, with the same quality
// as the plain image, before the GPU sees it.
function fitted(image, width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  context.imageSmoothingQuality = 'high'
  context.drawImage(image, 0, 0, width, height)
  return canvas
}

async function loadImage(url) {
  const image = new Image()
  image.src = url
  await image.decode()
  return image
}

// Nearly linear, softened only at the ends, so no part of the motif hurries.
const ease = t => .7 * t + .3 * (1 - Math.cos(Math.PI * t)) / 2
export const timeline = t => ease(t)
const clamp = x => Math.min(1, Math.max(0, x))

// Owns one canvas and keeps it ready, so a tap starts the dissolve at once.
// Loading, ranking and compiling happen once per painting; `fit()` redoes
// only the size-dependent part when the layout changes.
export class Dissolve {
  constructor(canvas) {
    this.canvas = canvas
    const gl = this.gl = canvas.getContext('webgl2', {premultipliedAlpha: true})
    if (!gl) throw new Error('WebGL2 saknas')
    const program = gl.createProgram()
    gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertex))
    gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragment))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const corner = gl.getAttribLocation(program, 'corner')
    gl.enableVertexAttribArray(corner)
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
    gl.uniform1i(gl.getUniformLocation(program, 'art'), 0)
    gl.uniform1i(gl.getUniformLocation(program, 'ranks'), 1)
    this.uniforms = Object.fromEntries(['size', 'fade', 'painting'].map(name => [name, gl.getUniformLocation(program, name)]))
  }

  // Load a painting and the layers painted over it (the lettering), unless
  // they are already the current ones, then fit them. The layers are joined
  // into one picture, so the names lift with the paint around them.
  async prepare(urls) {
    const key = urls.join(' ')
    if (key !== this.url) {
      const [art, ...layers] = await Promise.all(urls.map(loadImage))
      const image = document.createElement('canvas')
      image.width = art.naturalWidth
      image.height = art.naturalHeight
      const context = image.getContext('2d')
      context.imageSmoothingQuality = 'high'
      for (const layer of [art, ...layers]) context.drawImage(layer, 0, 0, image.width, image.height)
      this.url = key
      this.image = image
      this.fittedTo = null
      texture(this.gl, 1, rankTable(image), 256, 1)
    }
    return this.fit()
  }

  // Match the canvas to its box in device pixels and rescale the painting if
  // the size changed. Returns false while the painting is hidden.
  fit() {
    const box = this.canvas.getBoundingClientRect()
    if (!this.image || !box.width) return false
    const scale = Math.min(devicePixelRatio || 1, 2)
    const width = Math.round(box.width * scale), height = Math.round(box.height * scale)
    const key = width + 'x' + height
    if (this.fittedTo !== key) {
      const {gl, canvas} = this
      canvas.width = width
      canvas.height = height
      texture(gl, 0, fitted(this.image, width, height))
      gl.uniform2f(this.uniforms.size, width, height)
      gl.viewport(0, 0, width, height)
      this.fittedTo = key
    }
    return true
  }

  // p runs from 0 to 1: the painting lifting off the paper, or with paint
  // set, being painted onto it.
  draw(p, paint = false) {
    const {gl, uniforms} = this
    // Runs past 1 so the soft edge of the threshold clears everything.
    gl.uniform1f(uniforms.painting, paint ? 1 : 0)
    gl.uniform1f(uniforms.fade, paint ? clamp(p) * 1.2 : .08 + clamp(p) * 1.12)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  // Dissolve over `duration` ms. `onFrame(progress)` lets the caller fade
  // text in step with the painting.
  play({duration = 2600, onFrame, paint = false} = {}) {
    this.fit()
    this.draw(0, paint)
    return new Promise(resolve => {
      const start = performance.now()
      const step = now => {
        const t = Math.min(1, (now - start) / duration)
        const p = timeline(t)
        this.draw(p, paint)
        onFrame?.(p)
        t < 1 ? requestAnimationFrame(step) : resolve()
      }
      requestAnimationFrame(step)
    })
  }
}
