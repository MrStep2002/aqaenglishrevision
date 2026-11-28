import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const script=readFileSync(new URL('../src/assets/js/earnings-game.js',import.meta.url),'utf8');

function calculator(){
  const events={};
  const node=(dataset={})=>{
    const attributes=new Map();
    return {dataset,textContent:'—',value:'',hidden:true,disabled:true,
      addEventListener(type,callback){this.events??={};this.events[type]=callback;},
      setAttribute(name,value){attributes.set(name,String(value));},
      getAttribute(name){return attributes.get(name)??null;},
      removeAttribute(name){attributes.delete(name);},
      hasAttribute(name){return attributes.has(name);},focus(){this.focused=true;}};
  };
  const launch=node(),feedback=node(),gallery=node();
  const inputs=[1,30,365].map(days=>node({days:String(days)}));
  const results=[1000000,1000000000,100000000000,1000000000000].map(target=>node({target:String(target)}));
  const options=[node(),node({cost:'50000'}),node({cost:'40000'})];
  options.forEach(option=>option.setAttribute('aria-pressed','false'));options[0].setAttribute('data-tax','');
  const form={addEventListener(type,callback){events[type]=callback;},querySelectorAll:()=>inputs};
  const game={querySelector:selector=>selector==='form'?form:gallery,querySelectorAll:()=>results};
  const dialog={showModal(){},querySelectorAll:()=>options};
  const document={querySelector:selector=>selector==='.earnings-dialog'?dialog:game,getElementById:id=>id==='play-earnings-game'?launch:feedback};
  vm.runInNewContext(script,{document,Intl});
  return {inputs,results,feedback,
    setPay(value,days=365){const input=inputs.find(i=>Number(i.dataset.days)===days);input.value=value;events.input({target:input});},
    calculate(){events.submit({preventDefault(){}});},
    toggle(index){options[index].events.click();}};
}

test('20% income tax makes a 100-year earning target take 125 years',()=>{
  const c=calculator();c.setPay('10000');c.calculate();
  assert.equal(c.results[0].textContent,'100 years');
  c.toggle(0);assert.equal(c.results[0].textContent,'125 years');
  c.toggle(0);assert.equal(c.results[0].textContent,'100 years');
});

test('30-day months, rent, food and tax use the remaining income',()=>{
  const c=calculator();c.setPay('36,500');c.calculate();
  assert.equal(c.inputs[0].value,'100');assert.equal(c.inputs[1].value,'3,000');
  c.toggle(1);c.toggle(2);c.toggle(0);
  assert.equal(c.results[0].textContent,'48 years');
});

test('costs exceeding income cannot reach a target',()=>{
  const c=calculator();c.setPay('10000');c.calculate();c.toggle(1);c.toggle(2);
  assert(c.results.every(result=>result.textContent==='Cannot reach'));
  assert.equal(c.feedback.hidden,false);
});

test('invalid and zero pay are rejected instead of dividing by zero',()=>{
  for(const pay of ['0','invalid','100.999']){
    const c=calculator();c.setPay(pay);c.calculate();
    assert(c.feedback.textContent.includes('above £0'));
    assert.equal(c.inputs[2].getAttribute('aria-invalid'),'true');
  }
});
