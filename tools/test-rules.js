// Plays every move with fixed dice and compares the numbers with what the rulebook says should happen. Run it from the project folder.
const fs=require('fs');let q=[],ok=0,bad=0;const src=['data','moves','assets'].map(f=>fs.readFileSync(`app/${f}.js`,'utf8')).join('\n');
const pre=`let C=null,ui={};const S={coach:true},A={},G={},TIER=['Miss','Weak hit','Strong hit'],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),cap=s=>s?s[0].toUpperCase()+s.slice(1):'',uid=()=>'u'+Math.random(),esc=s=>String(s??''),plain=esc,icon=()=>'',btn=()=>'',step=()=>'',diceRow=()=>'',meters=()=>'',log=e=>{e.id=uid();C.log.push(e);return e},save=()=>{},draw=()=>{},toast=t=>{A.last=t},closeSheet=()=>{},sheet=()=>{},setTab=()=>{},readable=()=>null,confirmBox=(a,b,c,f)=>f(),dice=async l=>l.map(()=>Q.shift());let Q=[];A.newTrack=d=>{A.nt=d};A.tbl=d=>{A.tb=d.id};`;
const X=new Function(pre+src+';return {A,T,W,setQ:l=>{Q=l},set:c=>{C=c;P=null},groupsOf,maxMom,resetMom}')();const {A}=X;
const base=(o={})=>{X.set({log:[],hero:{},iw:{stats:{edge:2,heart:2,iron:3,shadow:1,wits:1},health:3,spirit:3,supply:3,momentum:2,deb:{},xp:0,spent:0,assets:[],friends:[],tracks:[],due:[],turn:null,next:null,made:true,over:'',...o}});return X.W()};
const eq=(n,a,b)=>{a=JSON.stringify(a);b=JSON.stringify(b);if(a===b)ok++;else{bad++;console.log('FAIL',n,'got',a,'want',b)}};
const roll=async(id,u,dice,d={})=>{A.move({id,...d});const t=X.T();if(d.mod)t.mods[0]=true;X.setQ(dice);const w=X.W();await A.mvRoll({i:0,u,v:u==='health'||u==='spirit'||u==='supply'?w[u]:w.stats[u]});return X.T()};
const nums=w=>[w.health,w.spirit,w.supply,w.momentum];
const fight=(o={})=>[{id:'f',kind:'fight',name:'Foe',rank:2,ticks:0,init:true,...o}];
(async()=>{let w,t;
w=base();t=await roll('face_danger','iron',[4,6,6]);eq('4+3 vs 6,6 strong+match',[t.res.tier,t.res.match],[2,true]);A.mvDone();eq('fd strong',nums(w),[3,3,3,3]);
w=base();t=await roll('face_danger','iron',[3,6,2]);eq('tie is not a hit',t.res.tier,1);A.mvDone();eq('must choose',!!X.T(),true);await A.mvUse({g:0,i:3});await A.mvUse({g:0,i:0});A.mvDone();eq('fd weak supply only once',nums(w),[3,3,2,2]);
w=base();t=await roll('face_danger','iron',[3,6,2]);await A.mvUse({g:0,i:1});A.mvDone();eq('fd weak harm follow-up',[X.T().id,X.T().amt],['endure_harm',1]);A.mvHurt({n:1});eq('harm',nums(w),[2,3,3,2]);
w=base();t=await roll('face_danger','edge',[1,9,9]);A.mvDone();eq('fd miss',w.due.map(d=>d.id),['pay_the_price']);
w=base({momentum:-3});t=await roll('face_danger','iron',[3,3,4]);eq('neg momentum cancels',[t.res.score,t.res.tier],[3,0]);
w=base({stats:{edge:2,heart:2,iron:3,shadow:1,wits:1},momentum:9});t=await roll('face_danger','edge',[1,8,8]);A.mvBurn();eq('burn',[t.res.tier,w.momentum],[2,2]);
w=base({momentum:8,deb:{wounded:true,shaken:true}});t=await roll('face_danger','edge',[1,7,7]);A.mvBurn();eq('burn 2 debs resets 0',[t.res.tier,w.momentum,X.maxMom()],[2,0,8]);
w=base();t=await roll('face_danger','iron',[6,9,10],{add:4});eq('max 10',[t.res.score,t.res.tier],[10,1]);
w=base();t=await roll('secure_an_advantage','iron',[6,1,2]);await A.mvUse({g:0,i:0});A.mvDone();eq('take control',w.next.n,1);t=await roll('face_danger','edge',[1,3,3]);eq('+1 carried',[t.res.add,t.res.score,w.next],[1,4,null]);
w=base();t=await roll('gather_information','wits',[3,4,1],{mod:1});eq('bond +1 and strong',[t.res.score,t.res.tier],[5,2]);A.mvDone();eq('gi strong',w.momentum,4);
w=base({health:1,deb:{wounded:true}});t=await roll('heal','wits',[6,1,2]);await A.mvUse({g:0,i:0});A.mvDone();eq('heal clears then heals',[w.deb.wounded,w.health],[false,3]);
w=base();t=await roll('resupply','wits',[5,3,9]);await A.mvUse({g:0,i:1});A.mvDone();eq('resupply weak',nums(w),[3,3,5,0]);
w=base({deb:{unprepared:true},supply:0});t=await roll('resupply','wits',[5,1,2]);A.mvDone();eq('unprepared blocks',w.supply,0);
w=base();t=await roll('make_camp','supply',[6,1,2]);await A.mvUse({g:0,i:1});await A.mvUse({g:0,i:4});await A.mvUse({g:0,i:2});A.mvDone();eq('camp two',[...nums(w),w.camp],[4,3,2,2,true]);
const J=()=>[{id:'j',kind:'journey',name:'J',rank:2,ticks:0}];
w=base({tracks:J(),camp:true});t=await roll('undertake_a_journey','wits',[5,3,9]);eq('camp bonus',[t.res.score,w.camp],[7,false]);A.mvDone();eq('journey weak',[w.tracks[0].ticks,...nums(w)],[8,3,3,2,2]);
w=base({tracks:J()});t=await roll('undertake_a_journey','wits',[5,3,3]);await A.mvUse({g:0,i:1});A.mvDone();eq('journey speed',[w.tracks[0].ticks,...nums(w)],[8,3,3,2,3]);
w=base({tracks:[{id:'j',kind:'journey',name:'J',rank:2,ticks:22}]});A.move({id:'reach_your_destination'});X.setQ([9,9]);await A.mvProg({v:5});await A.mvUse({g:0,i:0});A.mvDone();eq('journey miss recommit',[w.tracks[0].ticks,w.tracks[0].rank],[4,3]);
w=base();t=await roll('compel','heart',[5,1,9]);await A.mvUse({g:1,i:0});A.mvDone();eq('compel->gather +1',[w.momentum,X.T().id,X.T().add],[3,'gather_information',1]);
w=base({health:4});t=await roll('sojourn','heart',[6,1,2],{mod:1});eq('sojourn bond +1',t.res.score,9);await A.mvUse({g:0,i:3});await A.mvUse({g:0,i:4});await A.mvUse({g:0,i:6});await A.mvUse({g:0,i:5});eq('three with bond',[w.health,w.spirit,w.momentum,w.supply],[5,5,4,3]);X.setQ([1,9,9]);await A.mvFocus({k:'health'});eq('focus miss loses only what was gained',w.health,4);A.mvDone();
w=base({momentum:0});t=await roll('sojourn','heart',[6,1,2]);await A.mvUse({g:0,i:6});await A.mvUse({g:0,i:5});X.setQ([6,1,1]);await A.mvFocus({k:'momentum'});eq('focus strong +2 more',w.momentum,4);
w=base();t=await roll('draw_the_circle','heart',[6,1,2]);await A.mvUse({g:1,i:0});await A.mvUse({g:1,i:1});await A.mvUse({g:1,i:2});A.mvDone();eq('boasts',[w.momentum,w.duel.init,A.nt.kind],[5,false,'fight']);
w=base();t=await roll('forge_a_bond','heart',[6,1,2]);await A.mvUse({g:1,i:0});A.mvDone();eq('bond',[w.friends.length,w.spirit],[1,4]);
w=base({friends:[{id:'a',n:'A'},{id:'b',n:'B'}]});t=await roll('test_your_bond','heart',[1,9,9]);A.mvDone();eq('bond cleared',[w.friends.map(x=>x.id),X.T()?.id],[['b'],'pay_the_price']);
w=base({tracks:fight({init:false})});t=await roll('enter_the_fray','heart',[6,1,2]);A.mvDone();eq('fray strong',[w.momentum,w.tracks[0].init,w.tracks[0].can],[4,true,false]);
w=base({tracks:fight()});t=await roll('strike','iron',[6,1,2]);await A.mvUse({g:0,i:1});A.mvDone();eq('strike strong deadly: 3 harm, 2 boxes each',[w.tracks[0].ticks,w.tracks[0].init,w.tracks[0].can],[24,true,true]);
w=base({tracks:fight()});t=await roll('strike','iron',[2,4,9]);await A.mvUse({g:0,i:0});A.mvDone();eq('strike weak',[w.tracks[0].ticks,w.tracks[0].init],[8,false]);
w=base({tracks:fight({init:false})});t=await roll('clash','iron',[2,4,9]);await A.mvUse({g:0,i:1});A.mvDone();eq('clash weak',[w.tracks[0].ticks,X.T()?.id],[16,'pay_the_price']);
w=base({tracks:fight({init:false})});t=await roll('clash','iron',[6,4,3]);await A.mvUse({g:0,i:1});await A.mvUse({g:1,i:1});A.mvDone();eq('clash strong opening',[w.tracks[0].ticks,w.tracks[0].init],[24,true]);
w=base({tracks:fight({init:false})});A.move({id:'turn_the_tide'});A.mvTide();t=await roll('strike','iron',[4,9,9]);eq('tide +1',t.res.score,8);w=base({tracks:fight({init:false})});A.move({id:'turn_the_tide'});A.mvTide();t=await roll('strike','iron',[4,7,9]);await A.mvUse({g:1,i:0});A.mvDone();eq('tide hit +1 momentum',[w.momentum,w.tracks[0].tide],[3,true]);
w=base({tracks:fight({can:true,ticks:30})});A.move({id:'end_the_fight'});X.setQ([5,9]);await A.mvProg({v:7});await A.mvUse({g:1,i:0});A.mvDone();eq('end weak harm=rank',[w.tracks[0].done,X.T().id,X.T().amt],['yes','endure_harm',2]);
w=base({health:1});A.move({id:'endure_harm',amt:3});A.mvHurt({n:3});eq('overflow to momentum',nums(w),[0,3,3,0]);X.setQ([1,9,9]);await A.mvRoll({u:'iron',v:3});await A.mvUse({g:1,i:0});A.mvDone();eq('miss at 0',[w.momentum,w.deb.wounded],[-1,true]);
w=base({spirit:2});A.move({id:'endure_stress',amt:1});A.mvHurt({n:1});X.setQ([6,1,2]);await A.mvRoll({u:'heart',v:2});await A.mvUse({g:0,i:0});A.mvDone();eq('shake off',nums(w),[3,2,3,1]);
w=base({momentum:-5,health:0});A.move({id:'endure_harm',amt:3});A.mvHurt({n:3});eq('setback queued',[w.momentum,w.due.map(d=>[d.id,d.amt])],[-6,[['face_a_setback',2]]]);
w=base({supply:0,deb:{unprepared:true}});A.lose({k:'supply'});eq('out of supply',[X.T().id,X.T().amt],['out_of_supply',1]);await A.mvUse({g:0,i:1});A.mvDone();eq('exchange',nums(w),[3,2,0,2]);
w=base({supply:1});A.lose({k:'supply'});eq('unprepared marked',[w.supply,w.deb.unprepared,X.maxMom()],[0,true,9]);
w=base({health:0});t=await roll('face_death','heart',[2,3,9]);await A.mvUse({g:0,i:1});A.mvDone();eq('cursed vow',[w.deb.cursed,A.nt.clears,A.nt.rank],[true,'cursed',3]);w.tracks.push({id:'v',kind:'vow',name:'V',rank:3,ticks:40,clears:'cursed'});t=await roll('swear_an_iron_vow','heart',[1,9,9],{track:'v'});A.mvDone();eq('miss = dead',w.over,'died');
w.over='';w.due=[];A.move({id:'fulfill_your_vow',track:'v'});X.setQ([1,2]);await A.mvProg({v:10});A.mvDone();eq('fulfil xp and curse gone',[w.xp,w.deb.cursed],[3,false]);
w=base({tracks:[{id:'v',kind:'vow',name:'V',rank:4,ticks:20}]});A.move({id:'fulfill_your_vow'});X.setQ([1,9]);await A.mvProg({v:5});A.mvDone();eq('weak xp',w.xp,3);
w=base({tracks:[{id:'v',kind:'vow',name:'V',rank:3,ticks:0}]});A.move({id:'reach_a_milestone'});A.mvMile();eq('milestone',w.tracks[0].ticks,4);A.move({id:'forsake_your_vow'});A.mvForsake();eq('forsake',[w.tracks[0].done,X.T().id,X.T().amt],['forsaken','endure_stress',3]);
for(const [r,n] of [[1,12],[2,8],[3,4],[4,2],[5,1]]){w=base({tracks:[{id:'v',kind:'vow',name:'V',rank:r,ticks:0}]});A.move({id:'reach_a_milestone'});A.mvMile();eq('rank '+r,w.tracks[0].ticks,n)}
w=base({assets:[{id:'hound',on:[true,true,false],hp:1}]});A.move({id:'companion_endure_harm',amt:2});A.mvHurt({n:2});eq('comp overflow',[w.assets[0].hp,w.momentum],[0,1]);X.setQ([1,9,9]);await A.mvRoll({u:'heart',v:2});A.mvDone();eq('companion dies',[w.assets.length,w.xp,w.momentum],[0,2,0]);
// every move, every tier: nothing crashes and Done always finishes
for(const m of new Function(fs.readFileSync('app/data.js','utf8')+';return IW')().moves)if(m.out)for(const tier of [[1,10,10],[3,2,10],[6,1,1]]){w=base({tracks:[{id:'a',kind:'vow',name:'a',rank:2,ticks:20},{id:'b',kind:'journey',name:'b',rank:2,ticks:20},{id:'f',kind:'fight',name:'f',rank:2,ticks:20,init:true}],assets:[{id:'hound',on:[true,false,false],hp:4}],friends:[{id:'x',n:'x'}]});
 A.move({id:m.id,track:{'Quest Moves':'a','Combat Moves':'f'}[m.g]||(m.id.includes('jour')||m.id.includes('dest')?'b':'')});X.setQ([...tier]);const tt=X.T();if(m.type==='action_roll')await A.mvRoll({u:'heart',v:2});else{X.setQ(tier.slice(1));await A.mvProg({v:5})}
 for(let i=0;i<9&&X.T()===tt;i++){A.mvDone();if(X.T()!==tt)break;const gs=X.groupsOf(tt);for(let g=0;g<gs.length;g++)if(!gs[g].must&&(tt.used[g]||[]).length<gs[g].n){const k=gs[g].o.findIndex((o,j)=>!o.off&&!(tt.used[g]||[]).includes(j));if(k>=0)await A.mvUse({g,i:k})}}eq(m.id+' '+tier,X.W().turn===tt,false)}
console.log(ok,'right,',bad,'wrong');process.exitCode=bad?1:0})().catch(e=>console.log('CRASH',e));
