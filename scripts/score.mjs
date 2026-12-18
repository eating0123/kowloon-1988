import { writeFileSync } from 'node:fs'
import { score } from '../src/fx/HarbourScore.js'
import { duration, flyby } from '../src/core/TourDirector.js'
import { flightLength, passage } from '../src/core/ContinuousFlight.js'
const flight = process.argv.includes('--flight')
const rate = 48000
const [l, r] = score(flight ? flightLength : duration, flight ? passage : flyby, rate)
const wav = Buffer.alloc(44 + l.length * 4)
wav.write('RIFF', 0)
wav.writeUInt32LE(wav.length - 8, 4)
wav.write('WAVEfmt ', 8)
wav.writeUInt32LE(16, 16)
wav.writeUInt16LE(1, 20)
wav.writeUInt16LE(2, 22)
wav.writeUInt32LE(rate, 24)
wav.writeUInt32LE(rate * 4, 28)
wav.writeUInt16LE(4, 32)
wav.writeUInt16LE(16, 34)
wav.write('data', 36)
wav.writeUInt32LE(wav.length - 44, 40)
for (let i = 0; i < l.length; i++) {
  wav.writeInt16LE(Math.round(l[i] * 32767), 44 + i * 4)
  wav.writeInt16LE(Math.round(r[i] * 32767), 46 + i * 4)
}
writeFileSync(process.argv[2] || 'tour.wav', wav)
