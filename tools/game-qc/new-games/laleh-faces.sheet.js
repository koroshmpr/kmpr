/**
 * All faces of «معماهای خاله ریزبین» on sheets, to look at with your own eyes: out/laleh-faces-{bare,traits,small,cast}.png
 *   NODE_PATH=../../korosh-qc/node_modules node laleh-faces.sheet.js [another mug.js to compare, saved as …-old]
 */
const T = require('./_lib'), path = require('path');
const { THEME } = require('../dev-build');
const dir = THEME + '/javascript/games/engines/laleh', old = process.argv[2];
const js = require(THEME + '/node_modules/esbuild').buildSync({ stdin: { contents: `export { mug } from '${old ? path.resolve(old) : './mug.js'}'; export { witness, ROLE_KEYS } from './cast.js'; export * as K from './khaleh.js';`, resolveDir: dir }, bundle: true, format: 'iife', globalName: 'M', write: false, logLevel: 'error', external: ['./engines/*'] }).outputFiles[0].text;
(async () => {
	const b = await T.launch(), p = await b.newPage();
	p.on('pageerror', (e) => console.log('ERROR', e.message));
	await p.setViewport({ width: 1240, height: 900, deviceScaleFactor: 2 });
	await p.setContent('<body style="margin:0;background:#1b1626"></body>');
	await p.addScriptTag({ content: js });
	const names = ['فرخ', 'جهانگیر', 'ایرج', 'منوچهر', 'هوشنگ', 'خسرو', 'بهمن', 'سیروس', 'کیومرث', 'داریوش', 'مهین', 'توران', 'پروین', 'اختر', 'شهلا', 'نیره', 'فروغ', 'ملیحه', 'عفت', 'زری'];
	const sheet = async (name, make) => { await p.evaluate(`document.body.innerHTML='';{const NAMES=${JSON.stringify(names)};(${make})()}`); await (await p.$('body')).screenshot({ path: path.join(__dirname, 'out', `laleh-faces-${name}${old ? '-old' : ''}.png`) }); };
	const help = `const COL={red:'#d94848',blue:'#3b7ddd',green:'#2f9e6b',brown:'#9a6a43'},HC=['#46516e','#7a4a6a','#5d7a4a','#c08a3e'];const cell=(size,draw,t)=>{const c=document.createElement('canvas');c.width=c.height=size*2;c.style.cssText='width:'+size+'px;height:'+size+'px;margin:4px;background:#525a70';const g=c.getContext('2d');g.scale(size/50,size/50);draw(g);document.body.append(c)};const br=()=>{const d=document.createElement('div');d.style.height='4px';document.body.append(d)};const man=(n,i,o)=>({name:n,woman:i>9,long:i>9,hat:'none',glasses:false,stache:false,coat:Object.values(COL)[i%4],item:'none',skin:'#e8b48a',hair:'#2b1d18',hatC:HC[i%4],...o});`;
	await sheet('bare', `()=>{${help} NAMES.forEach((n,i)=>{cell(114,g=>M.mug(g,man(n,i,{})))})}`);
	await sheet('traits', `()=>{${help} NAMES.forEach((n,i)=>{const w=i>9;cell(114,g=>M.mug(g,man(n,i,{hat:w?['scarf','brim','none'][i%3]:['cap','brim','none'][i%3],glasses:i%2===0,stache:!w,item:['bag','flower','umbrella'][i%3]})))});NAMES.slice(0,10).forEach((n,i)=>cell(114,g=>M.mug(g,man(n,i,{stache:true,glasses:i%2===1,hat:['none','cap','brim'][(i+1)%3]}))))}`);
	await sheet('small', `()=>{${help} for(let k=0;k<6;k++){NAMES.forEach((n,i)=>{const w=i>9,j=i+k;cell(52,g=>M.mug(g,man(n,i,{hat:w?['scarf','brim','none'][j%3]:['cap','brim','none'][j%3],glasses:(i*3+k)%2===0,stache:!w&&(j%4<2),coat:Object.values(COL)[(j+k)%4],hatC:HC[(i+k*3)%4],item:['bag','flower','umbrella','none'][(i+k*2)%4],})))});br()}}`);
	if (!old) await sheet('cast', `()=>{${help} const tall=(d,w=112,h=180)=>{const c=document.createElement('canvas');c.width=w*2;c.height=h*2;c.style.cssText='width:'+w+'px;height:'+h+'px;margin:4px;background:#2a2140';d(c.getContext('2d'));document.body.append(c)};M.ROLE_KEYS.forEach(r=>tall(g=>{g.scale(2,2);M.witness(g,r,56,176,170,{look:.4})}));br();['think','look','glad','no'].forEach(m=>tall(g=>{g.scale(2.24,2.24);g.translate(0,3);M.K.khaleh(g,{mood:m,whole:true})}));['think','look','glad','no'].forEach(m=>{cell(150,g=>{g.translate(2,6);g.scale(.9,.9);M.K.khaleh(g,{mood:m})})});br();['think','look','glad','no'].forEach(m=>{cell(54,g=>{g.translate(4,5);g.scale(.9,.9);M.K.khaleh(g,{mood:m})})})}`);
	b.process().kill('SIGKILL');
	process.exit();
})().catch((e) => { console.error(e); process.exit(1); });
