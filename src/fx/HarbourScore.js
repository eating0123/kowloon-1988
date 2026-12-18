// "灯火在下" · 36 measures, 80 bpm. Rendered once for film and offline playback.
// Each note has its own phase, hammer noise, tuning and decay. The string
// section is built from individual bowed voices, not a looping chord sample.
export function score(duration, flyby, rate = 48000) {
  const { PI, sin, cos, abs, min, max, sqrt, exp, tanh, round, floor } = Math
  const long = duration > 80,
    n = round(duration * rate),
    tau = 2 * PI
  const channels = () => [new Float32Array(n), new Float32Array(n)]
  const [left, right] = channels(),
    [returnL, returnR] = channels()
  let seed = 19880314
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1
  const clip = (t) => max(0, min(1, t))
  const swell = (t) => clip(t) ** 2 * (3 - 2 * clip(t))
  const hz = (k) => 440 * 2 ** ((k - 69) / 12)
  const mask = 65535,
    wav = new Float32Array(65536)
  for (let i = 0; i <= mask; i++) wav[i] = sin((tau * i) / 65536)
  const tone = (p) => wav[(p * 65536) & mask]
  const bright = new Float32Array(65536)
  for (let k = 1; k <= 18; k++) {
    const g = (sin(k * 1.28) / k ** 1.3) * (0.92 + 0.33 * sin(k * 2.9))
    for (let i = 0; i < 65536; i++) bright[i] += g * tone((k * i) / 65536)
  }
  function source(start, length, pan, level, room, fn) {
    const base = round(start * rate),
      count = min(n - base, round(length * rate))
    const l = level * sqrt(1 - pan),
      r = level * sqrt(1 + pan)
    for (let i = 0; i < count; i++) {
      const v = fn(i / rate, i) * min(1, (count - i) / (rate * 0.021)),
        j = i + base
      left[j] += v * l
      right[j] += v * r
      returnL[j] += v * l * room
      returnR[j] += v * r * room
    }
  }

  // Felt hammer, slightly detuned duplex strings and a darker body resonance.
  function keys(t, k, v, pan = rand() * 0.42, ring = 3.1) {
    const f = hz(k) * (1 + rand() * 0.00048),
      dl = 0.97 + rand() * 0.1
    let noise = 0
    source(t, ring, pan, v, 0.48, (u) => {
      const a = f * u,
        h = u * (0.66 + f * 0.00143) * dl
      noise += 0.28 * (rand() - noise)
      const pair = (tone(a) + 0.63 * tone(a * 1.00165 + 0.005)) * 0.64
      const core = pair + 0.42 * tone(a * 2.0007) * exp(-h * 0.49)
      const hammer =
        (0.245 * tone(a * 3.0026) + 0.109 * tone(a * 4.0084) + 0.073 * tone(a * 6.023)) *
        exp(-h * 2.9)
      return ((core + hammer) * exp(-h) + 0.143 * noise * exp(-59 * u)) * swell(u / 0.009)
    })
  }
  // Short plucked response with pick chatter, slide and a bent harmonic.
  function silk(t, k, v, pan, slide = 0) {
    const f = hz(k)
    let p = 0,
      pluck = 0
    source(t, 2.54, pan, v, 0.56, (u) => {
      pluck += 0.64 * (rand() - pluck)
      p += (f / rate) * (1 - 0.034 * slide * exp(-u * 19) + 0.0023 * sin(u * 32) * swell(u * 3))
      return (
        (tone(p) +
          0.47 * tone(2.002 * p) +
          (0.24 * tone(p * 3.01) + 0.24 * tone(5 * p)) * exp(-u * 6) +
          0.4 * pluck * exp(-u * 114)) *
        exp(-u * 3.1) *
        swell(u / 0.003)
      )
    })
  }
  function section(t, k, len, v, pan, attack = 0.85) {
    for (let h = 0; h < 3; h++) {
      const f = hz(k) * (1 + (h - 1) * 0.0037 + 0.0016 * rand()),
        w = 4.65 + rand() * 0.9,
        phase = rand()
      let p = rand() + 1,
        friction = 0
      source(t + (rand() + 1) * 0.056, len, pan + 0.185 * (h - 1), v * 0.44, 0.76, (u) => {
        const pressure = swell(u / attack) * swell((len - u) / min(len * 0.4, 1.23))
        p +=
          (f / rate) *
          (1 + 0.003 * tone(w * u + phase) * pressure + 0.0014 * tone(0.45 * u + phase))
        friction += 0.15 * (rand() - friction)
        const reed =
          bright[(p * 65536) & mask] + 0.16 * tone(2 * p + 0.13) + 0.095 * tone(3 * p + 0.08)
        return (
          (reed + 0.046 * friction) *
          pressure *
          (0.84 + 0.11 * tone(0.34 * u + phase) + 0.053 * friction)
        )
      })
    }
  }
  function bass(t, k, len, v) {
    const f = hz(k)
    source(t, len, 0, v, 0.12, (u) => {
      const a = f * (u + 0.0016 * (1 - exp(-27 * u)))
      return (
        (tone(a) + 0.42 * tone(2 * a) + 0.19 * tone(3 * a) * exp(-u * 3)) *
        swell(u / 0.024) *
        swell((len - u) / 0.27) *
        exp(-0.63 * u)
      )
    })
  }
  function drum(t, kind, v, pan) {
    let l = 0,
      b = 0,
      last = 0
    source(t, kind === 0 ? 1.7 : 0.53, pan, v, kind === 0 ? 0.32 : 0.27, (u) => {
      const a = rand()
      l += 0.098 * (a - l)
      b += 0.31 * (a - b)
      let out
      if (kind === 0) {
        const p = 48 * u + 1.61 * (1 - exp(-25 * u))
        out = (tone(p) + 0.36 * tone(1.47 * p) + 0.54 * l * exp(-8 * u)) * exp(-4.4 * u)
      } else if (kind === 1) {
        out = ((a - b) * 0.26 + (b - l) * 1.3 + 0.36 * tone(172 * u) * exp(-22 * u)) * exp(-12 * u)
      } else out = (a - last) * exp(-47 * u)
      last = a
      return out * swell(u / 0.004)
    })
  }
  // D minor. Smooth inner voice leading through Bbmaj7, Fadd9 and Gm9.
  const voicings = {
    d: [38, 50, 57, 60, 65, 69],
    b: [34, 50, 53, 57, 62, 65],
    f: [29, 48, 53, 57, 60, 67],
    c: [36, 48, 55, 58, 64, 67],
    g: [31, 46, 53, 57, 62, 65],
    a: [33, 48, 53, 57, 62, 69],
    e: [33, 49, 55, 58, 64, 69],
    h: [31, 50, 53, 58, 62, 69],
    s: [36, 48, 55, 60, 62, 67],
  }
  const harmony = 'dbfcgahedbscgahedbfchasebgasedbfcgbad'.slice(0, 36)
  // Bind the final cadence and the beat immediately under the flyover.
  const form = long
    ? [...harmony]
    : [...'dbfcgah edbgadbgasedbfcgd'.replaceAll(' ', '')].slice(0, 24)
  form.splice(-8, 8, ...'bfscgabd')
  const bar = duration / form.length,
    beat = bar / 4
  for (let i = 0; i < form.length; i++) {
    const t = i * bar,
      [root, ...ch] = voicings[form[i]]
    if (t >= duration) break
    const scale = (t * 108) / duration
    const lane = scale >= 29 && scale < 45
    const lift = scale >= 54 && scale < 76
    const refrain = scale >= 84 && scale < 102
    const drive = lift || refrain
    const dark = Math.abs(t + bar * 0.5 - flyby) < 3.16
    const light = lane || dark
    const intro = scale < 12
    const v = dark ? 0.19 : lane ? 0.53 : drive ? 1.12 : intro ? 0.81 : 0.91
    const last = i === form.length - 1
    // Harmony rings across the bar line. Open the voicing on the rise.
    for (let j = 0; j < 4; j++) {
      keys(t + 0.018 * j, ch[j], (0.048 - j * 0.005) * v, (j - 2) * 0.16)
      if (j < 3 || drive)
        section(
          t,
          ch[j] + (drive && j >= 2 ? 12 : 0),
          bar + 1.06,
          0.049 * v,
          [-0.58, -0.1, 0.41, 0.56][j],
          drive ? 0.71 : 1.21,
        )
    }
    if (!light) {
      bass(t, root, bar * 0.97, 0.133 * v)
      if (!last) bass(t + beat * (drive ? 2.54 : 2.96), root + 12, 0.79, 0.047 * v)
    }
    const pattern = drive ? [0, 1, 3, 2, 4, 1, 3, 2] : i % 2 ? [1, 3, 2, 4] : [1, 2, 4, 3]
    if (!last && !dark)
      pattern.forEach((degree, k) => {
        const p = t + ((k + 0.43) * bar) / pattern.length + 0.014 * rand()
        const note = ch[degree] + (k % 3 === 1 ? 12 : 0)
        if (lane || k % 3 === 2) silk(p, note, 0.038 * v, 0.46, k % 2)
        else keys(p, note, 0.041 * v, -0.31, 1.92)
      })
    if (((scale >= 12 && scale < 30) || drive) && !last) {
      drum(t, 0, 0.123 * v, 0)
      drum(t + beat * (drive ? 2.5 : 2), 0, 0.069 * v, 0.09)
      drum(t + beat * 2 + 0.022, 1, 0.073 * v, -0.12)
      for (let k = 0; k < 8; k++)
        drum(
          t + beat * 0.5 * k + 0.009 * rand(),
          2,
          (k % 2 ? 0.018 : 0.009) * v,
          k % 2 ? 0.38 : -0.49,
        )
    }
    if (i > 0 && drive && i % 2 === 0) drum(t + 0.035, 1, 0.041, 0.38)
  }
  // A recurring, syncopated five-note phrase. Its last statement is played
  // an octave higher over the returning low strings.
  const motifs = [
    [
      [0.5, 69],
      [1.47, 72],
      [2, 74],
      [4.5, 77],
      [5.49, 76],
      [6, 74],
    ],
    [
      [0.45, 72],
      [1, 69],
      [2.48, 67],
      [3.5, 69],
      [5, 67],
      [6.5, 64],
    ],
    [
      [0.52, 65],
      [1.51, 69],
      [2, 70],
      [3.5, 74],
      [4.56, 72],
      [6, 69],
    ],
    [
      [0.05, 67],
      [1.5, 65],
      [2.5, 62],
      [4.5, 64],
      [5.5, 61],
      [6.95, 64],
    ],
  ]
  for (let i = 0; i < form.length - 1; i += 2) {
    const scale = (i * bar * 108) / duration
    if (Math.abs(i * bar + bar - flyby) < 2.1) continue
    const lane = scale >= 30 && scale < 45,
      high = (scale >= 54 && scale < 76) || (scale >= 84 && scale < 99)
    const phrase = motifs[(i >> 1) % 4]
    phrase.forEach(([a, key], j) => {
      const t = i * bar + a * beat + 0.015 * rand()
      if (t > duration - 4.9 || Math.abs(t - flyby) < 1.67 || (lane && j % 2)) return
      const ch = voicings[form[i + Number(a >= 4)]].slice(1)
      const chord = ch
        .map((q) => q + 12 * round((key - q) / 12))
        .sort((a, b) => abs(a - key) - abs(b - key))
      const k = j % 2 === 0 || abs(chord[0] - key) === 1 ? chord[0] : key
      const vol = lane ? 0.052 : high ? 0.093 : 0.078
      if ((scale >= 42 && scale < 54) || lane) silk(t, k, vol, -0.21, j === 0 ? 1 : 0)
      else keys(t, k, vol, 0.03, 3.8)
      if (high && j % 2 === 0) {
        section(t - 0.06, k, 1.88, 0.072, 0.12, 0.32)
        silk(t + 0.032, k + 12, 0.027, 0.53, 0.4)
      }
      if (!lane) keys(t + 0.5625, k, 0.019, -0.61, 1.46)
    })
  }
  keys(duration - 4.44, 69, 0.065, 0.05)
  keys(duration - 3.52, 74, 0.078, 0.13)

  // Four-line damped feedback delay network with orthogonal scattering.
  const lines = [0.0473, 0.0597, 0.0721, 0.0901].map((x) => new Float32Array(round(x * rate)))
  let f0 = 0,
    f1 = 0,
    f2 = 0,
    f3 = 0
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = lines
    const l = i % a.length,
      r = i % b.length,
      p = i % c.length,
      q = i % d.length
    f0 += 0.39 * (a[l] - f0)
    f1 += 0.41 * (b[r] - f1)
    f2 += 0.36 * (c[p] - f2)
    f3 += 0.44 * (d[q] - f3)
    const mid = (f0 + f1 + f2 + f3) * 0.5
    a[l] = returnL[i] + 0.773 * (mid - f0)
    b[r] = returnR[i] + 0.781 * (mid - f1)
    c[p] = 0.82 * (mid - f2)
    d[q] = 0.81 * (mid - f3)
    left[i] += 0.39 * (f0 + f2)
    right[i] += 0.39 * (f1 + f3)
  }
  // Stereo drizzle, drain drips and four jet fans with Doppler, low air
  // pressure and a long reflected tail. The plane ducks the score by 5 dB.
  let rainL = 0,
    rainR = 0,
    wind = 0,
    boom = 0,
    roar = 0,
    fan = 0
  for (let i = 0; i < n; i++) {
    const t = i / rate,
      dt = t - flyby,
      d = dt / 1.81
    const lane = swell((t / duration - 0.24) * 23) * swell((0.43 - t / duration) * 26)
    const jets = 1 / (1 + d * d),
      pan = tanh(dt * 0.97)
    rainL += 0.47 * (rand() - rainL)
    rainR += 0.47 * (rand() - rainR)
    wind += 0.024 * (rand() - wind)
    boom += 0.012 * (rand() - boom)
    roar += 0.142 * (rand() - roar)
    fan += (154 - 43 * pan) / rate
    const pressure =
      (1.94 * boom +
        0.34 * roar +
        0.086 * tone(fan) +
        0.045 * tone(1.015 * fan) +
        0.039 * tone(fan * 2.97)) *
      jets
    const air = 0.024 + 0.016 * lane + 0.004 * sin(0.4 * t)
    const gain = 1 - 0.46 * jets
    const low = (0.09 + 0.13 * jets) * wind + 0.008 * lane * tone(100 * t)
    left[i] = left[i] * gain + rainL * air + pressure * (1 - pan * 0.6) + low
    right[i] = right[i] * gain + rainR * air + pressure * (1 + pan * 0.6) + low
  }
  for (let t = 0.5; t < duration; t += 0.16 + (rand() + 1) * 0.49) {
    const f = 560 + (rand() + 1) * 467,
      amp = 0.015 + 0.011 * (rand() + 1)
    source(
      t,
      0.23,
      rand() * 0.83,
      amp,
      0,
      (u) => tone(f * u * (1 + 0.25 * exp(-u * 70))) * exp(-u * 38),
    )
  }
  for (const c of [left, right]) {
    let low = 0,
      body = 0,
      soft = 0
    for (let i = 0; i < n; i++) {
      low += 0.0018 * (c[i] - low)
      body += 0.024 * (c[i] - body)
      soft += 0.15 * (c[i] - soft)
      const balanced = c[i] - low - 0.14 * (body - low) + 0.41 * (c[i] - soft)
      c[i] =
        0.872 * tanh(balanced * 1.52) * swell(i / (rate * 0.88)) * swell((n - i) / (rate * 3.2))
    }
  }
  return [left, right]
}
