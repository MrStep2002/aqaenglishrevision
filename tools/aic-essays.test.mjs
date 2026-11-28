import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import vm from 'node:vm';
import {createDocument} from './theme-revision-test-dom.mjs';

const source = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const slugs=['sheila-change-essay','significance-of-the-ending-essay','responsibility-response-a','responsibility-response-b'];
const expected=[{paragraphs:8,comments:6,marks:[23,3,5,7]},{paragraphs:9,comments:7,marks:[26,3,6,8]},{paragraphs:4,comments:6,marks:[16,2,4,5]},{paragraphs:5,comments:6,marks:[22,3,5,7]}];
function reader(path) {
  const page=source(path);
  const document=createDocument(page);
  const data=JSON.parse(document.getElementById('reader-data').textContent);
  return {page,document,data};
}

test('the Inspector Calls landing page links the four selected essays and excludes the preserved backup',()=>{
  const page=source('src/an-inspector-calls/essays.html');
  const document=createDocument(page);
  assert.match(page,/essayLanding: true/);
  assert.match(page,/seoTitle: "An Inspector Calls Essays \| AQA GCSE Literature"/);
  const links=document.body.querySelectorAll('.essay-link');
  assert.equal(links.length,4);
  assert.deepEqual(links.map(node=>node.getAttribute('href')),slugs.map(slug=>'/an-inspector-calls/'+slug+'.html'));
  for (const slug of slugs) assert(existsSync(new URL('../src/an-inspector-calls/'+slug+'.html',import.meta.url)));
  assert.match(source('.eleventyignore'),/^src\/an-inspector-calls\/essays-copy.html$/m);
  assert.equal(document.body.querySelectorAll('[data-legacy-game-targets] button').length,7);
});

for (const [index,slug] of slugs.entries()) test(`${slug} has readable prose and valid annotations, questions, marks and feedback targets`,()=>{
  const {page,document,data}=reader('src/an-inspector-calls/'+slug+'.html');
  assert(!page.includes('noindex'));
  assert.equal(data.author,'Priestley');
  assert.equal(data.textNoun,'play');
  assert.equal(Object.keys(data.extractNotes).length,0);
  assert.equal(document.body.querySelectorAll('a[href="#the-extract"]').length,0,'Modern-text readers should not offer a nonexistent extract');
  const ids=document.body.querySelectorAll('[id]').map(node=>node.id);
  assert.equal(new Set(ids).size,ids.length);
  const chunks=document.body.querySelectorAll('.essay-chunk');
  const segments=data.paragraphs.flatMap(p=>p.segments);
  assert.equal(chunks.length,segments.length);
  assert.equal(data.paragraphs.length,expected[index].paragraphs);
  for (const seg of segments) {
    const node=document.getElementById(seg.id);
    assert.equal(node.textContent,seg.text);
    assert(seg.note.length>80);
    assert.equal(node.dataset.aos,seg.aos.join(' '));
    assert(seg.aos.every(ao=>['ao1','ao2','ao3'].includes(ao)));
    assert(!node.hidden);
  }
  assert.equal(data.wordCount,segments.reduce((n,s)=>n+s.text.split(/\s+/).length,0));
  assert.equal(document.body.querySelectorAll('[data-view-choice]').length,3);
  for (const node of document.body.querySelectorAll('[data-show-segment]')) assert(document.getElementById(node.dataset.showSegment));
  for (const q of data.questions) {
    assert(document.getElementById(q.target));
    assert(q.correct>=0&&q.correct<q.options.length);
    assert.equal(q.optionFeedback.length,q.options.length);
  }
  assert.equal(data.comments.length,expected[index].comments);
  const feedback=document.getElementById('examiner-comments').textContent;
  assert.match(feedback,/not official AQA/);
  assert.match(feedback,/whole qualification/);
  assert.match(feedback,new RegExp(`Grade ${data.grade} · ${data.mark+data.spag}/34`));
  assert.deepEqual([data.mark,data.spag,data.level,data.grade],expected[index].marks);
});

test('shared reading guidance uses Priestley and the modern-text mark scheme while retaining Dickens defaults',()=>{
  const script=source('src/assets/js/essay-reader-mockup.js');
  const initial=script.slice(script.indexOf("'use strict';"),script.indexOf("  const panel ="));
  function guides(data) {
    const context={document:{documentElement:{},getElementById(){return {textContent:JSON.stringify(data)};}}};
    vm.runInNewContext(initial+'\nglobalThis.result = {readingGuides,markScheme};',context);
    return JSON.parse(JSON.stringify(context.result));
  }
  const modern=guides(reader('src/an-inspector-calls/sheila-change-essay.html').data);
  const carol=guides(reader('src/a-christmas-carol/loneliness-and-isolation-essay.html').data);
  assert.match(modern.readingGuides.aos.ao2.title,/Priestley/);
  assert.match(modern.readingGuides.aos.ao2.paragraphs[1],/telephone call/);
  assert.match(modern.readingGuides.aos.ao1.paragraphs[0],/the play/);
  assert.match(modern.markScheme.url,/87022/);
  assert(!JSON.stringify(modern).includes('Dickens'));
  assert(!JSON.stringify(modern).includes('Scrooge'));
  assert.match(carol.readingGuides.aos.ao2.title,/Dickens/);
  assert.match(carol.readingGuides.aos.ao2.paragraphs[1],/Scrooge/);
  assert.match(carol.markScheme.url,/87021/);
});


test('responsibility responses cross-link the same question and keep critical guidance visible',()=>{
  for (const [slug,peer] of [['responsibility-response-a','responsibility-response-b'],['responsibility-response-b','responsibility-response-a']]) {
    const {document,data}=reader('src/an-inspector-calls/'+slug+'.html');
    assert.equal(data.question,'How does Priestley explore responsibility in An Inspector Calls?');
    assert(document.body.querySelector('a[href="/an-inspector-calls/'+peer+'.html"]'));
    assert.equal(data.questions.length,3);
  }
  const a=reader('src/an-inspector-calls/responsibility-response-a.html');
  assert.match(a.document.getElementById('model-essay').textContent,/some claims are unsupported/);
  assert.match(a.document.getElementById('examiner-comments').textContent,/does not tell us he was kept poor/);
  const b=reader('src/an-inspector-calls/responsibility-response-b.html');
  assert.match(b.document.getElementById('examiner-comments').textContent,/wrong to describe this as having little AO1/);
  assert.match(b.document.getElementById('essay-text').textContent,/indefinite pronoun “anybody”/);
  assert.match(b.document.getElementById('essay-text').textContent,/1 Corinthians 12/);
});
