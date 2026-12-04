import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkPoetryEssay } from './check-poetry-essays.js';
const source = name => readFileSync(new URL('../'+name, import.meta.url), 'utf8');
const data = key => JSON.parse(source(`src/poetry-anthology/london-ozymandias-response-${key}.11tydata.json`)).modelEssay;
const layout = source('src/_includes/comparison-essay.njk');
const cases=[['a',5,27,6,20],['b',9,34,7,21]];
for(const [key,paragraphs,sentences,grade,mark] of cases){
 test(`response ${key.toUpperCase()} has complete phrase annotations and a distinct assessment`,()=>{
  const d=data(key);const all=d.paragraphs.flatMap(p=>p.segments);
  assert.equal(d.paragraphs.length,paragraphs);assert.equal(all.length,sentences);
  const ids=all.map(s=>s.id);assert.equal(new Set(ids).size,ids.length);
  for(const s of all){
   assert(s.note.length>100);assert(s.title);assert.equal(s.highlights.map(h=>h.text).join(''),s.text);
   for(const h of s.highlights.filter(h=>h.role)){
    assert(['point','evidence','analysis','context'].includes(h.role));
    assert(h.aos.length&&h.aos.every(ao=>['ao1','ao2','ao3'].includes(ao)));
   }
   for(const quote of s.text.match(/“[^”]+”/g)||[])assert(s.highlights.some(h=>h.role==='evidence'&&h.text.includes(quote)),s.id+': '+quote);
  }
  const html=source(`src/poetry-anthology/london-ozymandias-response-${key}.html`);
  assert.match(html,new RegExp(`Indicative grade ${grade}`));assert.match(html,new RegExp(`${mark}/30`));
  assert.match(html,/AI assessment/);
  assert.match(html,/^layout: comparison-essay\.njk$/m);
  assert.match(layout,/data-essay-origin="human"/);
  assert.match(html,new RegExp(`london-ozymandias-response-${key==='a'?'b':'a'}`));
  assert.match(html,/no separate SPaG mark/);
 });

 test(`response ${key.toUpperCase()} connects both poems, the essay passage and its reading questions`,()=>{
  const model = data(key);
  const segmentIds = new Set(model.paragraphs.flatMap(paragraph => paragraph.segments.map(segment => segment.id)));
  const comparedPassages = new Set();
  const comparisonIds = new Set();
  for (const comparison of model.comparisons) {
   assert(!comparisonIds.has(comparison.id), comparison.id);
   comparisonIds.add(comparison.id);
   assert.deepEqual(comparison.evidence.map(item => item.poem).sort(), ['London', 'Ozymandias']);
   for (const id of new Set([comparison.target, ...comparison.evidence.map(item => item.target)])) {
    assert(segmentIds.has(id), id);
    assert(!comparedPassages.has(id), id);
    comparedPassages.add(id);
   }
  }
  assert.deepEqual(new Set(model.questions.map(question => question.comparison)), comparisonIds);
  for (const question of model.questions) assert(question.options[question.correct] && question.explanation);
  assert.match(layout, /data-view-choice="plain" aria-pressed="true"/);
  assert.match(layout, /data-view-choice="comparison" aria-pressed="false"/);
 });
}
test('the mismatched quotation marks in response B do not swallow or lose its evidence',()=>{
 const all=data('b').paragraphs.flatMap(p=>p.segments);const sentence=all.find(s=>s.id==='london-ozy-b-7-3');
 assert(sentence.highlights.some(h=>h.role==='evidence'&&h.text==='“the lone and level sands stretch far away’.'));
 const fragment=all.find(s=>s.id==='london-ozy-b-3-2');assert(fragment.highlights.some(h=>h.role==='evidence'&&h.text.includes('“king of kings’”')));
});
test('student words and original teaching comments remain distinct',()=>{
 const d=data('b');assert(!d.paragraphs.some(p=>p.segments.some(s=>s.text.includes('but your point is still correct'))));
 const html=source('src/poetry-anthology/london-ozymandias-response-b.html');
 assert.match(html,/Original indicative assessment: grade 8–9/);assert.match(html,/Original inline teaching comment/);assert.match(html,/but your point is still correct/);
 assert.match(html,/Why the current judgement differs/);
});
test('the collection links both responses and retains the existing AI example',()=>{
 const html=source('src/poetry-anthology/essays.html');
 for(const key of ['a','b'])assert(html.includes(`href="/poetry-anthology/london-ozymandias-response-${key}"`));
 assert.match(html,/id="comparison-example"/);assert.match(html,/Shelley makes us arrive after an empire has fallen/);
});
test('the missing-essay guard also covers the new comparison pages',()=>{
 for(const key of ['a','b'])assert.throws(()=>checkPoetryEssay('<section id="model-essay"></section>',`./src/poetry-anthology/london-ozymandias-response-${key}.html`),/annotation data is missing or invalid/);
});
