import { inflateRawSync } from 'node:zlib';

function entradas(buf: Buffer): Map<string, Buffer> {
  const salida = new Map<string, Buffer>();
  let fin = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { fin = i; break; }
  }
  if (fin < 0) return salida;
  const total = buf.readUInt16LE(fin + 10);
  let p = buf.readUInt32LE(fin + 16);
  for (let k = 0; k < total && p + 46 <= buf.length; k++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) break;
    const metodo = buf.readUInt16LE(p + 10);
    const comprimido = buf.readUInt32LE(p + 20);
    const largoNombre = buf.readUInt16LE(p + 28);
    const largoExtra = buf.readUInt16LE(p + 30);
    const largoComentario = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nombre = buf.slice(p + 46, p + 46 + largoNombre).toString('utf8').replace(/\\/g, '/');
    const inicio = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const datos = buf.slice(inicio, inicio + comprimido);
    try {
      salida.set(nombre, metodo === 8 ? inflateRawSync(datos) : datos);
    } catch {}
    p += 46 + largoNombre + largoExtra + largoComentario;
  }
  return salida;
}

function entidades(t: string): string {
  return t
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');
}

export function esDocx(buf: Buffer): boolean {
  return buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b;
}

export function textoDocx(buf: Buffer): string {
  const doc = entradas(buf).get('word/document.xml');
  if (!doc) return '';
  let x = doc.toString('utf8');
  x = x.replace(/<w14:checkbox>[\s\S]*?<\/w14:checkbox>/g, m => (/w14:checked w14:val="1"/.test(m) ? ' [X] ' : ' [ ] '));
  x = x.replace(/<w:checkBox>[\s\S]*?<\/w:checkBox>/g, m => {
    const marcado = /<w:(?:checked|default)(?: w:val="(?:1|true)")?\/>/.test(m) && !/<w:(?:checked|default) w:val="(?:0|false)"\/>/.test(m);
    return marcado ? ' [X] ' : ' [ ] ';
  });
  x = x.replace(/<w:tab\/>/g, '\t').replace(/<\/w:tc>/g, ' | ').replace(/<\/w:tr>/g, '\n').replace(/<\/w:p>/g, '\n');
  return entidades(x.replace(/<[^>]+>/g, '')).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
}
