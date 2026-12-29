const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const inline = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>')
/** Small Markdown subset for authored content. Everything is escaped first. */
export function md(src: string): string {
  const out: string[] = [], lines = src.trim().split('\n')
  for (let i = 0; i < lines.length;) {
    const l = lines[i]
    if (!l.trim()) { i++; continue }
    if (l.startsWith('```')) { const lang = l.slice(3).trim(), b: string[] = []; i++; while (i < lines.length && !lines[i].startsWith('```')) b.push(lines[i++]); i++; out.push(`<pre data-lang="${esc(lang)}" tabindex="0"><code>${esc(b.join('\n'))}</code></pre>`); continue }
    if (l.startsWith('### ')) { out.push(`<h3>${inline(l.slice(4))}</h3>`); i++; continue }
    if (/^- /.test(l)) { const b: string[] = []; while (i < lines.length && /^- /.test(lines[i])) b.push(`<li>${inline(lines[i++].slice(2))}</li>`); out.push(`<ul>${b.join('')}</ul>`); continue }
    if (l.startsWith('|')) {
      const rows: string[][] = []; while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++].split('|').slice(1, -1).map(c => c.trim()))
      const [h, , ...b] = rows
      out.push(`<div class="scroll" tabindex="0"><table><thead><tr>${h.map(c => `<th scope="col">${inline(c)}</th>`).join('')}</tr></thead><tbody>${b.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`); continue
    }
    const b: string[] = []; while (i < lines.length && lines[i].trim() && !/^(```|- |\||### )/.test(lines[i])) b.push(lines[i++])
    out.push(`<p>${inline(b.join(' '))}</p>`)
  }
  return out.join('')
}
