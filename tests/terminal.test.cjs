const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const names = ['ledger','agents','portfolio','markets'];
const sources = names.map(n => read('public/js/' + n + '.js'));

test('terminal source files compile and load in dependency order', () => {
  for (let i=0; i<names.length; i++) new vm.Script(sources[i], { filename: names[i]+'.js' });
  new vm.Script(sources.join('\n'), {filename:'combined-terminal.js'});
  const html = read('index.html');
  const tags = [...html.matchAll(/<script src="\/js\/([^"]+)\.js"><\/script>/g)].map(m=>m[1]);
  assert.deepEqual(tags, names);
  assert.match(html, /href="\/css\/terminal\.css"/);
  assert.doesNotMatch(html, /<script>\s*['"]use strict/);
});
function runtime(){
  // Lightweight DOM stand-ins for local rule checks only; not a browser test.
  const elements = new Map();
  const node = () => ({value:'', textContent:'',style:{},options:[],classList:{toggle(){}},replaceChildren(){this.options=[]},append(v){this.options.push(v)},addEventListener(){},setAttribute(){}});
  const document={getElementById(id){if(!elements.has(id))elements.set(id,node());return elements.get(id)},createElement:node,querySelectorAll(){return []}};
  const context=vm.createContext({document,localStorage:{getItem(){return null},setItem(){}},window:{},confirm(){return false},alert(){},fetch(){throw Error('Network forbidden in offline test')},console});
  // Initialize the original ledger code, including DOM event wiring.
  vm.runInContext(sources[0],context);
  // Load the agent projection from its actual source, without starting browser actions.
  const projection=sources[1].match(/function privacyProjection\([^\n]+/);
  assert.ok(projection);
  vm.runInContext(projection[0],context);
  return code=>vm.runInContext(code,context);
}
test('USDC precision and amount validation',()=>{
  const run=runtime();
  assert.equal(run("parse('1.000001')"),1000001n);
  assert.equal(run("fmt(1000001n)"),'1.000001');
  assert.throws(()=>run("parse('0.0000001')"));
  assert.throws(()=>run("parse('-1')"));
});
test('local ledger enforces per-action and lifetime disclosure limits',()=>{
  const run=runtime();
  assert.match(run("evaluate('release',101n*unit,'')"),/Per-action/);
  assert.equal(run("execute('release',100n*unit,'')"),'');
  assert.equal(run("execute('return',100n*unit,'')"),'');
  assert.equal(run('s.reserve'),500n*1000000n);
  assert.equal(run('s.life'),100n*1000000n);
  assert.match(run("evaluate('release',100n*unit,'')"),/Lifetime disclosure/);
});
test('pool policy and privacy projection stay separate from on-chain execution',()=>{
  const run=runtime();
  assert.equal(run("execute('release',50n*unit,'')"),'');
  assert.match(run("evaluate('deploy',10n*unit,'unknown')"),/Pool is not allowed/);
  assert.equal(run("execute('deploy',25n*unit,'demo-sol-usdc')"),'');
  assert.equal(run('total()'),25000000n);
  assert.equal(run("privacyProjection('return',10n,50n,100n).life"),100n);
  assert.equal(run("privacyProjection('return',10n,50n,100n).current"),40n);
});
