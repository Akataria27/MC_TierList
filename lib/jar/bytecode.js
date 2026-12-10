'use strict';
// Tolerant bytecode scanner. Unlike the model interpreter in classvm.js it never runs code: it walks every
// instruction of a method and reports the constants, fields and calls it uses, in order. It works on the
// obfuscated class files of older Minecraft versions because registry names ("bat_spawn_egg", "speed")
// stay readable strings even when class and field names are scrambled.
const { parseClass } = require('./classvm');

// operand byte counts for every JVM opcode (tableswitch / lookupswitch / wide are handled separately)
const LEN = new Uint8Array(256);
for (const o of [0x10, 0x12, 0x15, 0x16, 0x17, 0x18, 0x19, 0x36, 0x37, 0x38, 0x39, 0x3a, 0xa9, 0xbc]) LEN[o] = 1;
for (const o of [0x11, 0x13, 0x14, 0x84, 0xb2, 0xb3, 0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xbb, 0xbd, 0xc0, 0xc1, 0xc6, 0xc7]) LEN[o] = 2;
for (let o = 0x99; o <= 0xa8; o++) LEN[o] = 2;
LEN[0xc5] = 3; LEN[0xb9] = 4; LEN[0xba] = 4; LEN[0xc8] = 4; LEN[0xc9] = 4;

// Class attributes are skipped by parseClass; read BootstrapMethods here (needed to follow lambdas).
function bootstrapMethods(buf, cls) {
  let p = 8; const n = buf.readUInt16BE(p); p += 2;
  for (let i = 1; i < n; i++) {
    const t = buf[p++];
    if (t === 1) p += 2 + buf.readUInt16BE(p); else if (t === 5 || t === 6) { p += 8; i++; }
    else if (t === 7 || t === 8 || t === 16 || t === 19 || t === 20) p += 2; else if (t === 15) p += 3; else p += 4;
  }
  cls.thisIndex = buf.readUInt16BE(p + 2);
  p += 6; p += 2 + buf.readUInt16BE(p) * 2;
  const skip = () => { const c = buf.readUInt16BE(p); p += 2; for (let i = 0; i < c; i++) { p += 2; p += 4 + buf.readUInt32BE(p); } };
  for (let k = 0; k < 2; k++) { const c = buf.readUInt16BE(p); p += 2; for (let i = 0; i < c; i++) { p += 6; skip(); } }
  const ac = buf.readUInt16BE(p); p += 2; const out = [];
  for (let i = 0; i < ac; i++) {
    const name = cls.cp[buf.readUInt16BE(p)].s, len = buf.readUInt32BE(p + 2); p += 6;
    if (name === 'BootstrapMethods') {
      let q = p; const nb = buf.readUInt16BE(q); q += 2;
      for (let j = 0; j < nb; j++) { const mh = buf.readUInt16BE(q), na = buf.readUInt16BE(q + 2); q += 4; const args = []; for (let a = 0; a < na; a++) { args.push(buf.readUInt16BE(q)); q += 2; } out.push({ mh, args }); }
    }
    p += len;
  }
  return out;
}
const memberRef = (cls, i) => { const e = cls.cp[i], nt = cls.cp[e.b]; return { owner: cls.cp[cls.cp[e.a].a].s, name: cls.cp[nt.a].s, desc: cls.cp[nt.b].s }; };
// The method a lambda (invokedynamic) points at, when it lives in the same class.
function lambdaTarget(cls, bsms, cpIndex) {
  const e = cls.cp[cpIndex]; const b = bsms[e.a]; if (!b) return null;
  const self = cls.cp[cls.cp[cls.thisIndex].a].s;
  for (const a of b.args) { const h = cls.cp[a]; if (h && h.t === 15) { const r = memberRef(cls, h.a); if (r.owner === self) return r; } } // obfuscated jars rename lambda$ methods
  return null;
}

// -> [{op:'str'|'int'|'num'|'getstatic'|'putstatic'|'invoke'|'new'|'indy', v, ...}]
function scan(cls, code) {
  const out = []; let p = 0;
  while (p < code.length) {
    const off = p, o = code[p++];
    if (o >= 0x02 && o <= 0x08) out.push({ op: 'int', v: o - 3 });
    else if (o === 0x10) out.push({ op: 'int', v: (code[p] << 24) >> 24 });
    else if (o === 0x11) out.push({ op: 'int', v: code.readInt16BE(p) });
    else if (o === 0x12 || o === 0x13 || o === 0x14) {
      const e = cls.cp[o === 0x12 ? code[p] : code.readUInt16BE(p)];
      if (e && e.t === 8) out.push({ op: 'str', v: cls.cp[e.a].s }); else if (e && e.t === 3) out.push({ op: 'int', v: e.v }); else if (e && 'v' in e) out.push({ op: 'num', v: e.v });
    } else if (o === 0xb2 || o === 0xb3) out.push(Object.assign({ op: o === 0xb2 ? 'getstatic' : 'putstatic' }, memberRef(cls, code.readUInt16BE(p))));
    else if (o >= 0xb6 && o <= 0xb9) out.push(Object.assign({ op: 'invoke', static: o === 0xb8 }, memberRef(cls, code.readUInt16BE(p))));
    else if (o === 0xbb) out.push({ op: 'new', v: cls.cp[cls.cp[code.readUInt16BE(p)].a].s });
    else if (o === 0xba) out.push({ op: 'indy', cp: code.readUInt16BE(p) });
    if (o === 0xaa) { p = off + 1 + ((4 - ((off + 1) % 4)) % 4); const lo = code.readInt32BE(p + 4), hi = code.readInt32BE(p + 8); p += 12 + (hi - lo + 1) * 4; }
    else if (o === 0xab) { p = off + 1 + ((4 - ((off + 1) % 4)) % 4); const n = code.readInt32BE(p + 4); p += 8 + n * 8; }
    else if (o === 0xc4) p += code[p] === 0x84 ? 5 : 3;
    else p += LEN[o];
  }
  return out;
}

class ClassScanner {
  constructor(jar) { this.jar = jar; this.parsed = new Map(); }
  classFiles() { return this.jar.list('').filter((k) => k.endsWith('.class') && (!k.includes('/') || k.startsWith('net/minecraft/'))); }
  // class files whose bytes contain every one of the given strings
  find(...needles) {
    const bs = needles.map((s) => Buffer.from(s)), out = [];
    for (const k of this.classFiles()) { const b = this.jar.read(k); if (bs.every((n) => b.indexOf(n) >= 0)) out.push(k); }
    return out;
  }
  cls(file) {
    if (!this.parsed.has(file)) { const buf = this.jar.read(file), c = parseClass(buf); c.bsms = bootstrapMethods(buf, c); c.file = file; this.parsed.set(file, c); }
    return this.parsed.get(file);
  }
  ops(file, name = '<clinit>') { const c = this.cls(file), m = c.methods.find((x) => x.name === name && x.code); return m ? scan(c, m.code) : []; }
  lambdaOps(file, indyCp) { const c = this.cls(file), t = lambdaTarget(c, c.bsms, indyCp); if (!t || t.owner + '.class' !== file) return []; const m = c.methods.find((x) => x.name === t.name && x.desc === t.desc && x.code); return m ? scan(c, m.code) : []; }
}

module.exports = { ClassScanner, scan };
