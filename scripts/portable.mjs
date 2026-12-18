import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

// Pages loads each soundtrack on demand. Resolve Vite's hashed asset URLs
// against the entry module only when packaging a self-contained file:// copy.
const source = readFileSync('dist/index.html', 'utf8')
const asset = (path) => readFileSync(join('dist', path), 'utf8')
function inlineEntry(path) {
  return asset(path)
    .replace(/new URL\("([\w-]+\.m4a)",import\.meta\.url\)\.href/g, (_, name) => {
      const audio = readFileSync(join('dist', dirname(path), name), 'base64')
      return JSON.stringify('data:audio/mp4;base64,' + audio)
    })
    .replace(/<\/script/gi, '<\\/script')
}
const html = source
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">\n' + inlineEntry(path) + '\n</script>',
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, path) => '<style>\n' + asset(path) + '\n</style>',
  )
if (html === source || html.includes('crossorigin src=') || html.includes('crossorigin href=')) {
  throw new Error('Vite entry format changed. Refusing to write an incomplete offline file.')
}
for (const marker of [
  '穿行放映',
  '一镜到底',
  '分镜版',
  '檐下孤灯',
  '呼叫进近航班',
  '生活剖面',
  '雨夜暗巷',
  '纯净画廊模式',
  '自动电影漫游',
  '双束着陆灯',
]) {
  if (!html.includes(marker)) throw new Error('离线包缺少功能标识 ' + marker)
}
if ((html.match(/data:audio\/[^,]+;base64,/g) ?? []).length !== 2) {
  throw new Error('请将两条放映声轨嵌入离线文件')
}
mkdirSync('portable', { recursive: true })
writeFileSync('portable/九龙城寨1988.html', html)
