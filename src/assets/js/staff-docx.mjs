const STYLES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="en-GB"/></w:rPr></w:rPrDefault>' +
  '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
  '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:uiPriority w:val="99"/><w:semiHidden/><w:unhideWhenUsed/><w:tblPr><w:tblInd w:w="0" w:type="dxa"/>' +
  '<w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="108" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="108" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>';
function docx(documentXML, bodyFont = 'Arial'){
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  return zip([
    {name: '[Content_Types].xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
      '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>'},
    {name: '_rels/.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
      '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>'},
    {name: 'word/_rels/document.xml.rels', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name: 'word/document.xml', text: documentXML},
    {name: 'word/styles.xml', text: STYLES.replaceAll('"Arial"', '"' + X(bodyFont) + '"')},
    {name: 'docProps/core.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>Handout</dc:title><dc:creator>AQA English Revision</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>'},
    {name: 'docProps/app.xml', text: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>AQA English Revision</Application></Properties>'}
  ]);
}
// ---------- a zip file (stored, not compressed: Word reads it the same) ----------
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(files){
  const enc = new TextEncoder(), parts = [], central = [], d = new Date();
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  let off = 0;
  files.forEach(f => {
    const name = enc.encode(f.name), data = enc.encode(f.text), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
    h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
    parts.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
    c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, off, true);
    central.push(new Uint8Array(c.buffer), name);
    off += 30 + name.length + data.length;
  });
  const size = central.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, new Uint8Array(e.buffer)], {type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}

function download(blob, name){
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
const X = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const WIDTH = 9866, cmT = v => Math.round(v * 567);
const GREY = '555555', ANS = '1F5FBF';
function run(text, o){ o = o || {};
  const pr = (o.font ? '<w:rFonts w:ascii="' + X(o.font) + '" w:hAnsi="' + X(o.font) + '" w:cs="' + X(o.font) + '"/>' : '') + (o.b ? '<w:b/>' : '') + (o.i ? '<w:i/>' : '') +
    (o.color ? '<w:color w:val="' + o.color + '"/>' : '') + (o.spacing ? '<w:spacing w:val="' + o.spacing + '"/>' : '') +
    (o.sz ? '<w:sz w:val="' + Math.round(o.sz * 2) + '"/><w:szCs w:val="' + Math.round(o.sz * 2) + '"/>' : '') + (o.u ? '<w:u w:val="single"/>' : '');
  return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + X(text) + '</w:t></w:r>';
}
function para(runs, o){ o = o || {};
  const pr = (o.keepNext ? '<w:keepNext/>' : '') + (o.pageBreak ? '<w:pageBreakBefore/>' : '') +
    '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '"' + (o.line ? ' w:line="' + o.line + '" w:lineRule="' + (o.exact ? 'exact' : 'auto') + '"' : '') + '/>' +
    (o.ind ? '<w:ind w:left="' + o.ind + '"/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '');
  return '<w:p><w:pPr>' + pr + '</w:pPr>' + (Array.isArray(runs) ? runs.join('') : (runs || '')) + '</w:p>';
}
const LINE = '<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="single" w:sz="6" w:space="0" w:color="888888"/><w:right w:val="nil"/></w:tcBorders>';
const BOX = '<w:tcBorders>' + ['top', 'left', 'bottom', 'right'].map(s => '<w:' + s + ' w:val="single" w:sz="8" w:space="0" w:color="333333"/>').join('') + '</w:tcBorders>';   // a crossword square
// rows: [{h, exact, header, cells: [{x (paragraphs), w, shade, va, line}]}]
function table(widths, rows, o){ o = o || {};
  const W = widths.reduce((a, b) => a + b, 0), side = s => '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="' + (o.color || '999999') + '"/>';
  const borders = o.borders === false ? '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>'
    : '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(side).join('') + '</w:tblBorders>';
  const pad = o.pad == null ? 80 : o.pad, padV = o.padV == null ? 30 : o.padV;
  return '<w:tbl><w:tblPr><w:tblW w:w="' + W + '" w:type="dxa"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '') + borders + '<w:tblLayout w:type="fixed"/>' +
    '<w:tblCellMar><w:top w:w="' + padV + '" w:type="dxa"/><w:left w:w="' + pad + '" w:type="dxa"/><w:bottom w:w="' + padV + '" w:type="dxa"/><w:right w:w="' + pad + '" w:type="dxa"/></w:tblCellMar>' +
    '<w:tblLook w:val="0000" w:firstRow="0" w:lastRow="0" w:firstColumn="0" w:lastColumn="0" w:noHBand="1" w:noVBand="1"/></w:tblPr>' +
    '<w:tblGrid>' + widths.map(w => '<w:gridCol w:w="' + w + '"/>').join('') + '</w:tblGrid>' +
    rows.map(r => '<w:tr><w:trPr><w:cantSplit/>' + (r.h ? '<w:trHeight w:val="' + r.h + '" w:hRule="' + (r.exact ? 'exact' : 'atLeast') + '"/>' : '') + (r.header ? '<w:tblHeader/>' : '') + '</w:trPr>' +
      r.cells.map((c, i) => '<w:tc><w:tcPr><w:tcW w:w="' + (c.w || widths[i]) + '" w:type="dxa"/>' + (c.box ? BOX : c.line ? LINE : '') +
        (c.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + c.shade + '"/>' : '') + '<w:vAlign w:val="' + (c.va || 'center') + '"/></w:tcPr>' + (c.x || para('')) + '</w:tc>').join('') + '</w:tr>').join('') +
    '</w:tbl>';
}
function wsXML(a, ans, gridFont = 'Arial'){
  const cell = 340, on = new Set(ans ? a.words.flatMap(x => x.cells) : []);
  const grid = table(Array(a.size).fill(cell), Array.from({length: a.size}, (_, r) => ({h: cell, exact: true,
    cells: a.b[r].split('').map((ch, c) => ({x: para(run(ch, {b: true, sz: 11, font: gridFont}), {jc: 'center'}), shade: on.has(r * a.size + c) ? 'FFE766' : ''}))})), {pad: 0, padV: 0, color: 'BBBBBB'});
  const left = a.size * cell + 200, clues = a.words.map((x, i) => para([run(ans ? '☑ ' : '☐ ', {sz: 11}), run(x.zh, {sz: 11}), run('  (' + x.n + ')', {sz: 9, color: GREY}),
    ans ? run('   ' + x.w, {b: true, color: ANS, sz: 10.5}) : ''], {after: 70})).join('');
  return table([left, WIDTH - left], [{cells: [{x: grid + para(''), va: 'top'}, {x: clues, va: 'top'}]}], {borders: false, pad: 0});
}
function xwXML(a, ans, heads){
  heads = heads || ['Across 横向', 'Down 纵向'];
  // The grid: a square for each letter (its number small in the corner; the answers in blue on the answer sheet), nothing elsewhere
  const cell = 340, grid = table(Array(a.w).fill(cell), Array.from({length: a.h}, (_, r) => ({h: cell, exact: true, cells: Array.from({length: a.w}, (_, c) => {
    const k = r * a.w + c, ch = a.cells[k]; if (!ch) return {x: para('')};
    return {box: true, va: 'top', x: para(a.nums[k] ? run(String(a.nums[k]), {sz: 5.5, color: '333333'}) : '', {line: 120, exact: true, ind: 30}) +
      para(ans ? run(ch, {b: true, sz: 10.5, color: ANS}) : '', {jc: 'center', line: 210, exact: true})}; })})), {borders: false, pad: 0, padV: 0});
  const list = (h, l) => para(run(h, {b: true, sz: 10.5}), {before: 40, after: 50}) + l.map(x => para([run(x.num + '  ', {b: true, sz: 10.5}), run(x.zh, {sz: 11}), run('  ' + x.en, {sz: 9, color: GREY}),
    ans ? run('   ' + x.w, {b: true, color: ANS, sz: 10.5}) : ''], {after: 60, ind: 0})).join('');
  const left = a.w * cell + 260;
  return table([left, WIDTH - left], [{cells: [{x: grid + para(''), va: 'top'}, {x: list(heads[0], a.across) + list(heads[1], a.down), va: 'top'}]}], {borders: false, pad: 0});

}

export { run, para, table, docx, download, X, WIDTH, cmT, GREY, ANS, wsXML, xwXML };
