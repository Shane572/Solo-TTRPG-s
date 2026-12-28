'use strict';
// What every asset does while you play. The wording people read is the official text in data.js; each line here turns one
// part of an ability into a tick box, so its bonus and its rewards are never forgotten. A line is: moves | what is true | effects.
//   moves    short names below, or: * any roll, any (not suffer moves), out (outside a fight), fight (while a fight is on), ritual, self (this asset's own roll)
//   +2       added to the roll            u=edge   the stat you roll        b=1   your harm is 1     rr  reroll any dice, once
//   c:       paid before rolling          h: s: w: x: a:  on a hit, strong hit, weak hit, miss, or always     1:  a 1 on the action die
//   burn:    after burning momentum       oh:      may be chosen on a hit   om:   may be chosen on a strong hit with a match
//   wm sw    a weak hit counts as a miss, a strong hit as a weak one        once=f once=1  once in a fight, once ever
//   act=x    only while x is in effect    use=x    uses it up               auto  ticked already       ~  only one of these    ?x  see COND
// Effects: m momentum, h health, s spirit, u supply, H harm, X experience, N add to your next move, ct the asset's own track, >move:amount. "/" is a choice, "," is all of them.
const CODE = { fd: 'face_danger', sa: 'secure_an_advantage', gi: 'gather_information', he: 'heal', rs: 'resupply', mc: 'make_camp', uj: 'undertake_a_journey', rd: 'reach_your_destination', cp: 'compel', so: 'sojourn', dc: 'draw_the_circle', fb: 'forge_a_bond', tb: 'test_your_bond', ay: 'aid_your_ally', ef: 'enter_the_fray', st: 'strike', cl: 'clash', tt: 'turn_the_tide', end: 'end_the_fight', ba: 'battle', eh: 'endure_harm', fde: 'face_death', ceh: 'companion_endure_harm', es: 'endure_stress', fds: 'face_desolation', out0: 'out_of_supply', sv: 'swear_an_iron_vow', rm: 'reach_a_milestone', fv: 'fulfill_your_vow', pay: 'pay_the_price' };
const AID = {
  // ---------- combat talents ----------
  archer: [['sa|You take a moment to aim, and trust your instincts|+1 u=wits s:m2 ~', 'sa|You take a moment to aim, and line up your shot|+1 u=edge h:m1 ~'], ['st,cl|You take extra shots|once=f c:u-1 rr h:H2,m1'], ['rs|You are hunting|+1 h:m1']],
  berserker: [['sa,cp|You embody your wild nature|+1 h:m1'], ['st,cl|You unleash your rage|h:H1 a:>eh:1/>es:1'], ['eh|You let the pain inflame your wildness|?f ?hp rage wm']],
  brawler: [['sa|You brawl up close: punching, tripping, grappling|+1 u=iron oh:H1'], ['st|You strike with deadly intent, unarmed or with a simple weapon|+2 b=2 w:m-1 x:m-1'], ['fd,cl|You are up against a brawling attack|+1 h:m1']],
  cutthroat: [['st|Your foe suspects nothing, and you make sure of the hit|+2 h:m1 ~', 'st|Your foe suspects nothing, and you go for more harm|h:H2 ~'], ['cp|You have them at the point of your blade|+1', 'fd|You rely on your blade|+1'], ['sa|You use a feint or misdirection|once=f u=shadow rr h:m1']],
  duelist: [['st,cl|You go all in|+2 s:H1 wm'], ['sa|You make a bold display of your combat prowess|once=f u=edge rr'], ['dc|Duelist: add to the roll|+2 ~', 'dc|Duelist: take momentum instead|h:m2 ~']],
  fletcher: [['sa|You craft arrows of fine quality|+1 h:u1/m1'], ['rs|You recover or gather arrows after a battle|+2'], ['st,cl|You use the seeker arrow on the foe it was made for|act=seeker use=seeker rr', 'st,cl|You use the ravager arrow on the foe it was made for|act=ravager use=ravager h:Hd6']],
  ironclad: [['eh|You are lightly armored|?f act=light +1 h:m1 auto', 'eh|You are geared for war|?f act=war +2 h:m1 auto'], ['cl|You are geared for war|act=war +1 auto'], ['cp|Strength of arms matters here|+2']],
  long_arm: [['st,cl|You use your staff as a simple weapon|u=edge +1 b=1 h:m1'], ['sa|You use your staff to disarm, trip, shove or stun|u=edge +1 h:m1'], ['uj|Your staff supports you|s:m1 auto']],
  shield_bearer: [['fd|You use your shield as cover|+1 no=broken', 'cl|You fight in close quarters with your shield|s:m1 no=broken'], ['es|You face a fearsome foe with your painted shield|+1 h:m1 no=broken'], ['eh|You may sacrifice your shield and ignore all the harm|?f shield no=broken info']],
  skirmisher: [['fd|You hold a foe at bay with your spear, by strength|u=iron oh:SC ~', 'fd|You hold a foe at bay with your spear, by speed|u=edge oh:m1 ~'], ['st|You try to drive your spear home|+1 h:H2,>fd'], ['sa|You brace your spear against a charging foe|+1 h:m1']],
  slinger: [['ef|You barrage your foe with sling-bullets|s:H2', 'st,cl|A stone from your sling is a deadly weapon (2 harm)|info'], ['st|You launch stones to hold them back|b=1 w:I ~', 'st|You launch stones to hit them hard|c:m-1 h:H1 ~'], ['sa|You prepare special stones|+1 h:m1/u1']],
  sunderer: [['st,cl|You put everything into it, in close quarters|c:m-1 h:H1'], ['cp,sa|You have your axe in hand and promise violence|+1 h:m1'], ['st,cl|You call on the rune you carved|act=rune use=rune h:Hd6']],
  swordmaster: [['st,cl|You fight with your sword|burn:H2,N1 auto'], ['cl|You fight with your sword|s:N1@st auto'], ['sv|You kneel and grasp your sword’s blade|+1 h:m1', 'sv|You let the edge draw blood from your hands too|h:m1 a:>eh:1 with=2']],
  thunder_bringer: [['fd,sa,cp|You hit or break something|+1 h:m1'], ['st|You strike to knock back, stun or unbalance|b=1 h:m2 s:N1'], ['st|You strike with all the fury you can muster|?tide rr s:H2 wm']],
  // ---------- companions ----------
  cave_lion: [['rs|{n} chases down big game|u=edge s:u1/m1'], ['ef,st|You send {n} to attack|u=edge h:m2'], ['mc|{n} is alert to trouble|camp=relax:spirit camp=focus:momentum auto']],
  giant_spider: [['sa|You send {n} to scout a place|+1 h:m1'], ['fd|You send {n} to secretly study someone|u=shadow h:on=fears', 'gi|You use the fears {n} showed you|act=fears use=fears rr'], ['ef|{n} sets a trap|u=shadow +1 s:H2']],
  hawk: [['uj|{n} travels with you|+1 auto', 'rs|You hunt for small game with {n}|+1'], ['sa|{n} harasses and distracts your foes|u=edge +1 h:m1'], ['fd|{n} helps you detect an approaching threat|u=wits +2', 'ef|{n} helps you against an ambush|u=wits +2']],
  horse: [['fd|You use {n}’s speed and grace|u=edge +1', 'uj|You ride {n}|+1 auto'], ['ef,sa|You charge into combat on {n}|u=heart +1 h:m1'], ['st,cl|You fight at close range while mounted on {n}|+1 h:H1']],
  hound: [['gi|{n} uses keen senses to track or search|+1 h:m1'], ['st,cl|You fight alongside {n}|h:H1/m1'], ['es|{n} is with you|+1']],
  kindred: [['out|{n} helps you, using {e}|+1'], ['cl,ba|You fight alongside {n}|+1', 'fd|You and {n} stand together against an attack|+1'], ['fds|{n} is with you, and you share a bond|?comp +1']],
  mammoth: [['uj|{n} travels with you and you push on|+2 c:m-1'], ['mc|You use {n}’s health instead of supply|u=hp'], ['st,cl|You ride {n} against a pack of foes|+1 h:H1']],
  owl: [['rs|You send {n} to hunt at night|h:m2', 'ef|{n} helps against an ambush in darkness|u=wits +1 h:m1'], ['ritual|{n}’s secret knowledge: add to the roll|+1 ~', 'ritual|{n}’s secret knowledge: take momentum|h:m1 ~'], ['fde|{n}’s health becomes momentum before you roll|c:mhp auto']],
  raven: [['sa,fd|{n} performs trickery for you|u=shadow +1 h:m1'], ['fde|{n} is with you|+2 h:m1 auto'], ['sa,gi,cp|{n} can carry messages, so you may do this from a distance|info']],
  young_wyvern: [['uj|{n} travels with you|oh:u-1&m2 auto'], ['ceh|This is for {n}|?self +2 h:m1 auto'], ['st|You command {n} to attack|u=heart b=3']],
  // ---------- paths ----------
  alchemist: [['fd|You drink your elixir and see if it takes|act=dose use=dose u=iron h:on=elixir', '*|Your elixir is working, and this roll uses its stat|act=elixir ?well +1'], ['self|You may choose two effects for one dose, or make two doses|info'], ['self|You are practised at this|+1 h:m1 auto']],
  animal_kin: [['any|You pacify, calm, control, aid or fend off an animal|+1 h:m1'], ['fb|An animal or beast companion with every ability marked: use the button on its card|info'], ['any|Your animal or beast companion helps you in the fight|once=f ?beast rr h:m1']],
  banner_sworn: [['sv|This vow serves your leader or faction|rr', 'fv|This vow served your leader or faction|h:X1'], ['so,mc|You are with your banner-kin|+1 h:m1'], ['ef|You bear your banner|+1 h:m1', 'fight|You carry your banner|burn:m1 auto']],
  battle_scarred: [[], ['es|You rely on your heart|u=heart s:m1'], ['eh|You have stared down death before|?zero u=wits,heart h:m1']],
  blade_bound: [['ef,dc|You wield your kin-blade|+1 h:m1'], ['gi|You listen to the whispers of your kin-blade|+1 h:m2 a:>es:2'], ['st|You strike with your kin-blade to do savage harm|+1 h:H2 a:>es:2']],
  bonded: [['gi,so,dc,cp,sv,uj|You share a bond here|?bond +1 auto'], [], ['any|You cling to thoughts of your bond-kin|late=miss rr x:D']],
  commander: [['fd,sa,cp,ba|You command your warband|?ct u=strength', 'mc,so|Your warband rests too|h:ct1 auto', 'pay|Losing 1 strength from your warband can be the price. Change it on the Commander card|?ct info'], ['gi,rs|You send out scouts from your warband|?ct u=strength'], ['fd,sa,cp,ba,gi,rs|You share a bond with your warband and use it here|?ct h:m1']],
  dancer: [['sa|You dance for an audience|u=edge +1 h:m2 s:on=crowd', 'any|You deal with someone from your audience|act=crowd use=crowd +2'], ['fd|You nimbly avoid your foe’s attacks|?f u=edge +1 h:m1'], ['rd,end,fv|On a hit, you may dance to mark the moment. Roll it from your Dancer card|info']],
  devotant: [['sa|You say your daily prayers and ask for a blessing|u=god h:m2'], ['sv|This vow serves your god on a divine quest|u=god rr', 'fv|This vow served your god|h:X1'], ['so|You share the word of your god|u=god h:m1']],
  empowered: [['so|You claim the hospitality your title is owed|late=bad again'], ['cp|You exert your title or lineage|+1 h:m1'], ['fb|You set your title aside and meet as equals|+1 h:m1/s1', 'sv|You serve someone of a lower station|+1 h:m1/s1']],
  fated: [['fde,fds|It is not yet your time: you may take an automatic strong hit|?fate pass info'], ['rm|This is your background vow|?bg a:m2/s1 auto'], ['fv|This is your background vow, and your fate is at hand|?bg rr auto']],
  fortune_hunter: [['sv|They promise you payment|+1 a:mark=paid', 'fv|They pay you what they promised|?paid h:ctR auto', 'any|Resources matter here, and you use your wealth|?ct +ct a:ct-1'], [], ['rs|You scavenge or loot|om:u-1&ct1']],
  herbalist: [['he|You use herbal remedies, for a better roll|?sup +2 ~', 'he|You use herbal remedies, for more healing|?sup heal ~'], ['he|You are healing someone other than yourself|h:s1/m1'], ['mc|You can cook a restorative meal if you partake|camp=partake:health auto']],
  honorbound: [['any|Your vows give you strength as you turn the tide|?tide +1 h:m1 auto'], ['sa,cp|You tell a hard truth|+1 h:m1'], ['fv|You are Honorbound: reroll one ten-sided die|late=miss rr1 x:on=grief', 'fv|You may recover your lost spirit|act=grief s:off=grief auto']],
  improviser: [[], ['sa,fd|You cobble together a makeshift tool|+1 h:m1 after:u-1 more1'], ['any|You throw caution to the wind and act on impulse|+2 s:m1 wm']],
  infiltrator: [['any|You breach, cross or hide inside an area held by an enemy|+1 h:m1'], ['gi,sa|You are observing inside an enemy area|u=shadow h:m1'], ['rs|You scavenge or loot inside an enemy area|u=shadow h:m1/u1']],
  lorekeeper: [['sa,gi|You use lore recalled from your studies|+1 h:m1 ~', 'sa,gi|You have a few hours to search your archive|+2 h:m1 ~'], ['sv|This vow is to recover lost knowledge for the archive|rr', 'fv|You recovered lost knowledge for the archive|h:X1'], []],
  loyalist: [['ay|You are loyal: add 1, and take 1 momentum on a hit|info'], ['es|When an ally with you endures stress, they add 1 and you take 1 momentum on a hit|info'], ['rd,end,fv|This helps an ally’s progress move, not your own|info']],
  masked: [['*|You wear your mask|?mask u=mask +1 1:K-1 ~', '*|You wear your mask and give in to it|?mask ?ab1 u=mask +2 1:K-2 ~'], [], ['fde,fds|You wear your mask|?mat u=mask']],
  oathbreaker: [['sv|This is the vow that will redeem you|once=1 ?big a:mark=oath', 'rm|This is the vow that will redeem you|?oath a:m2 auto'], ['sa,cp|You reaffirm your commitment to your marked vow|+1 h:m1'], []],
  outcast: [[], ['so|You need little and keep to yourself|rr sw'], ['rd|You recall something helpful about this place|s:m2 auto']],
  pretender: [['any|You use your false identity to deceive or influence|act=mask2 +2 1:T ~|Someone doubts you. Reassure them, or stop them telling', 'any|You use your shaky false identity to deceive or influence|act=mask1 +1 1:T ~|Someone doubts you. Reassure them, or stop them telling'], ['so|You stay here under your false identity|?false u=shadow h:m1'], ['sa|You reveal who you really are, at a dramatic moment|rr']],
  revenant: [['eh,fde|You are at 0 health, and something binds you to this world|?zero +1 burn:m2 auto'], ['any|You investigate, oppose or deal with a horror, spirit or undead|+1'], ['end|If this kills your foe, you may burn momentum to cancel one of the dice|cancel info']],
  rider: [['he|You are healing your horse|+1 h:m1', 'fd|You calm or encourage your horse|+1 h:m1'], ['uj|You push your horse harder|post after:>ceh:1 more1'], ['sa|You size things up from the saddle|u=wits +1 h:m1']],
  ritualist: [['sa|You ready yourself for a ritual|+1 h:m1'], ['ritual|You use more materials|c:u-1 +1'], []],
  shadow_kin: [[], ['ritual|You are attuned to the realms of shadow|+1 auto'], ['fde|You know the sly ways of death|u=shadow', 'sv|This is your deathbound quest|?deathbound u=shadow rr auto', 'fv|This is your deathbound quest|?deathbound h:X2 auto']],
  sighted: [['fd,gi|You identify or detect mystic forces|+1 h:m1'], ['cp,fb,tb|They are a mystic, or a mystical being|+1 h:m1'], ['sa|You study someone or something in a charged situation|+1 h:m1', 'sa|You also pierce the veil, to look deeper|with=2 rr wm']],
  slayer: [['gi|You track a beast or horror|+1 h:m1', 'sa|You ready yourself to fight a beast or horror|+1 h:m1'], ['sv|This vow is to slay a beast or horror|rr', 'fv|You swore to slay a beast or horror|h:X1'], ['ritual|You use your trophy to power this|act=power use=power rr', 'so|You use your trophy to prove your worth|act=worth use=worth rr']],
  spirit_bound: [['sa,gi|You consult with the spirit that haunts you|+1 h:m2 w:>es:1', 'sa,gi|Your connection with the spirit is deeper now|act=deep with=0 +1 auto'], ['fde|The spirit guides you|+1 s:X1', 'fde|Your connection with the spirit is deeper now|act=deep +1 auto'], ['fv|This vow was in service to the spirit|once=1 ?form h:on=deep/free']],
  storyweaver: [['sa,cp,fb|You share an inspiring song, poem or tale|+1 h:m1'], ['mc|If you relax, you share or compose a story: spirit|camp=relax:spirit ~', 'mc|If you relax, you share or compose a story: momentum|camp=relax:momentum ~'], ['so|You share a bond with this community|?bond +1 auto']],
  trickster: [['fd,sa,cp|You lie, bluff, steal or cheat|+1'], ['gi|You investigate a devious scheme|u=shadow h:m2'], ['fb|It is founded on a lie, and you keep your secret|u=shadow ~', 'fb|It is founded on a lie, and you reveal the truth|u=heart wm s:bond,X1 ~']],
  veteran: [['fight|Your hard-won fighting experience|burn:m1,N1,V auto'], ['sv,fb|They fought beside you|+2 h:m2'], ['rs|You loot the dead on a field of battle|+1 h:m1']],
  waterborn: [['fd,gi,sa|It is about water, boats, or what lives there|+1 h:m1'], ['uj|You travel by boat or ship|+1 s:mk1/>mc!/>rs!'], ['ef|You are aboard a boat or ship|rr']],
  wayfinder: [['uj|You know how to find the way|s:m1 burn:m1 auto'], ['sa,gi|You survey the land or scout ahead|+1 h:m1'], ['sv|This vow is to guide someone safely on a perilous journey|rr', 'fv|You guided someone safely on a perilous journey|h:X1']],
  weaponmaster: [['sa|You size up your foe in a fight, or before one|+1 h:m1'], [], ['st|You suddenly change weapon or technique|?tide +1 s:H2']],
  wildblood: [['fd,sa,gi|You use your knowledge of tracking and the woods|+1'], ['fd,sa|You hide or sneak in the woodlands|+1 h:m1'], ['mc|You camp in the woodlands|u=wits more']],
  wright: [['sa|You craft a useful item with your specialty|+1 h:m1', 'fd|You create or repair an item in a perilous situation|+1 h:m1'], ['sa,fd|You put more materials into it|post with=0 after:u-1 more1'], ['cp,fb,tb|You gave them something you made, for an important moment|rr']],
  // ---------- rituals ----------
  augur: [['self||s:m2 w:m1'], ['self|The crows also show you the path|h:on=guide auto', 'uj|The crows guide you|act=guide use=guide +1 auto'], ['self|You are practised at this|+1 h:m1 auto']],
  awakening: [['self||h:hpmax s:on=sim w:on=sim1', 'any|Your simulacrum helps you overcome something through strength|act=sim ?alive +2', 'any|Your restless simulacrum helps you overcome something through strength|act=sim1 ?alive +2 1:>fd'], [], ['self|You are practised at this|+1 h:m1 auto']],
  bind: [['self||h:on=pelt w:>es:2', '*|You wear the pelt, and roll its stat|act=pelt +1 1:off=pelt ~'], ['*|You wear the pelt of a beast, and roll its stat|act=pelt +2 1:off=pelt ~'], ['self|You are practised at this|+1 h:m1 auto']],
  communion: [['self||h:on=ghost w:>es:1', 'self|You shared a bond with them|+1', 'any|You are speaking with the spirit|act=ghost +1'], ['self|You may also commune with the long-dead|info'], ['self|You are practised at this|+1 h:m1 auto']],
  divination: [['self||h:on=runes w:m-2', 'gi,cp,fb|You use what the runes told you|act=runes +1'], ['self|You may also learn about their future|info'], ['self|You are practised at this|+1 h:m1 auto']],
  invoke: [['self||h:ctA w:>es:2', 'sa,fd|You create minor mystical effects or illusions|?ct u=essence a:ct-1 h:m1'], ['cp|You make a show of power|?ct u=essence a:ct-1'], ['self|You are practised at this|+1 h:ct1 auto']],
  keen: [['self||h:on=keen w:>es:2', 'st,cl|The weapon you sang over|act=keen h:H1 1:off=keen auto'], ['self|The keen will also help you begin a fight|h:on=dirge auto', 'dc,ef,ba|The weapon you sang over|act=dirge use=dirge +1 h:m2'], ['self|You are practised at this|+1 h:m1 auto']],
  leech: [['self||h:on=blood w:on=thirst', 'st,cl|The blood rune thirsts|act=blood use=blood rr h:H2 leech a:off=thirst'], ['self|You may let an ally or companion you touch take what is left|info'], ['self|You are practised at this|+1 h:m1 auto']],
  lightbearer: [['self||s:ct=6 w:ct=3', 'any|You use your light to overcome or navigate darkness|?ct +2 a:ct-1'], [1, 2, 3, 4, 5, 6].map(n => `st,cl|You unleash ${n} light against a dark-dwelling foe|?ct${n} u=${n}light b=${n + 1} a:ct-${n} ~`), ['self|You are practised at this|+1 h:m1 auto']],
  scry: [['self||h:on=flames w:>eh:2/>es:2/u-2', 'gi|You observe them through the flames|act=flames use=flames u=shadow,wits'], ['self|You may study a past event instead|info'], ['self|You are practised at this|+1 h:m1 auto']],
  shadow_walk: [['self||h:m1,on=veil w:>fd', 'any|You ambush, hide or sneak under the veil|act=veil use=veil rr'], ['self|You may also travel the hidden paths|h:on=paths auto', 'uj|You travel along the hidden paths of the shadow realms|act=paths u=shadow a:>es:1 s:mk1'], ['self|You are practised at this|+1 h:m1 auto']],
  sway: [['self||h:on=need w:>es:1', 'cp|You use what the wind told you about them|act=need use=need rr'], ['cp|The wind may tell you more|act=need s:on=more auto', 'gi|You ask the person you swayed|act=more use=more rr'], ['self|You are practised at this|+1 h:m1 auto']],
  talisman: [['self||s:on=charm w:on=weak', 'any|The charm protects you against this target|act=charm +2 1:off=charm', 'any|The weaker charm protects you against this target|act=weak +1 1:off=weak'], ['self|You may make a charm against all supernatural threats instead|info'], ['self|You are practised at this|+1 h:m1 auto']],
  tether: [['self||h:on=tether w:>es:2', 'self|You share a bond with someone there|+1', 'uj|You are returning to the tethered place|act=tether u=spirit,heart h:m1', 'rd|You are returning to the tethered place|act=tether s:m2'], ['so|This is the tethered place|act=tether rr'], ['self|You are practised at this|+1 h:m1 auto']],
  totem: [['self||h:on=totem w:>es:1', '*|You are bound to your companion, and use their ability|act=totem ?helped +1 h:m1 1:off=totem auto'], ['self|You may also see through their senses|info'], ['self|You are practised at this|+1 h:m1 auto']],
  visage: [['self||h:on=visage w:>eh:2', 'sa,cp|You use fear, painted in blood and ash|act=visage +2 h:m1 1:off=visage'], ['st,cl,ba|You are painted in blood and ash|act=visage +1 1:off=visage auto'], ['self|You are practised at this|+1 h:m1 auto']],
  ward: [['self||s:ward2 w:ward1', 'st,cl|Your first harm to a foe inside your ward|act=wharm use=wharm h:Hw'], ['self|Your ward is stronger|info'], ['self|You are practised at this|+1 h:m1 auto']]
};
// Things an asset has going on, as shown on its card.
const LASTS = { seeker: 'A seeker arrow is ready', ravager: 'A ravager arrow is ready', rune: 'Your tribute rune is ready', fears: 'You know their deepest fears', dose: 'You carry a dose of elixir', elixir: 'Your elixir is working', crowd: 'Your audience is won over', mask2: 'You have a false identity (add 2)', mask1: 'You have a shaky false identity (add 1)', power: 'A trophy to power a ritual', worth: 'A trophy to prove your worth', deep: 'Your connection is deeper', grief: 'You have lost 1 of your highest spirit', guide: 'The crows guide your next segment', sim: 'Your simulacrum is alive', sim1: 'Your simulacrum is alive, and restless', pelt: 'The pelt holds its magic', ghost: 'The spirit is here', runes: 'You have read the runes', keen: 'The weapon carries your keen', dirge: 'The keen will help you begin a fight', blood: 'The blood rune is ready', thirst: 'The rune thirsts: this counts as a debility', flames: 'You are watching through the flames', veil: 'The veil of shadow is on you', paths: 'The hidden paths are open', need: 'You know what they need', more: 'They will tell you more', charm: 'The charm is ready (add 2)', weak: 'A weaker charm is ready (add 1)', tether: 'You are tethered to a place', totem: 'You are bound to your companion', visage: 'You are painted in blood and ash', wharm: 'Ward: more harm to the first foe inside', cross: 'Ward: momentum when a foe first crosses it', trap: 'Ward: it may trap a foe', spent: 'Your protection is used up, and counts as a debility, until a milestone on your background vow' };
const MODES = { ironclad: [['', 'No armor on'], ['light', 'Lightly armored'], ['war', 'Geared for war']], shield_bearer: [['', 'I have my shield'], ['broken', 'My shield is destroyed']] };
const MASK = { thunderwood: ['edge', 'health'], bloodwood: ['iron', 'health'], ghostwood: ['shadow', 'spirit'], whisperwood: ['wits', 'spirit'] };
// Abilities that change your character once, when you first get them.
const SETUP = { 'battle_scarred.0': 'stats', 'shadow_kin.0': 'stats', 'battle_scarred.1': 'The app now stops your health at 4, and maimed no longer counts against your momentum.', 'awakening.1': 'The app now gives your simulacrum 6 health.', 'commander.0': 'Your warband has 4 strength. The app keeps count of it.' };

const own = id => W().assets.find(a => a.id === id), has = (id, j) => !!own(id)?.on[j];
const isComp = a => asset(a.id)?.c === 'Companion', petName = a => a.name?.trim() || `your ${asset(a.id).n.toLowerCase()}`;
const maxHp = a => a.id === 'awakening' && a.on[1] ? 6 : asset(a.id).hp;
const topOf = k => 5 - (k === 'health' && has('battle_scarred', 1) ? 1 : 0) - (k === 'spirit' && own('honorbound')?.st?.grief ? 1 : 0);
const bondWith = a => W().friends.some(f => f.a === a.k || (a.name?.trim() && f.n.trim().toLowerCase() === a.name.trim().toLowerCase()));
const isBg = t => !!t && (!!t.old || t.note === 'Background vow');
const godStat = () => { const s = (own('devotant')?.f1 || '').toLowerCase().trim(); return s in STATS ? s : ''; }, mask = () => MASK[(own('masked')?.name || '').toLowerCase()];
// Extra debilities that come from assets.
const oddDebs = () => { const w = W(); return (own('oathbreaker') ? 1 : 0) + (own('fated')?.st?.spent ? 1 : 0) + (own('leech')?.st?.thirst ? 1 : 0) + (own('commander') && !own('commander').ct[0] ? 1 : 0) - (w.deb.maimed && has('battle_scarred', 1) ? 1 : 0); };
const COND = {
  f: () => !!live('fight').length, hp: () => W().health > 0, zero: () => W().health === 0, sup: () => W().supply > 0, tide: t => t.next && !!W().next?.tide, ct: (t, a) => (a.ct[0] || 0) > 0,
  bond: t => !!t.mods[0], bg: t => isBg(trackOf(t.track)), oath: t => trackOf(t.track)?.mark === 'oath', paid: t => trackOf(t.track)?.mark === 'paid', big: t => trackOf(t.track)?.rank >= 4, form: t => trackOf(t.track)?.rank >= 3, deathbound: t => trackOf(t.track)?.clears === 'cursed',
  comp: (t, a) => bondWith(a), self: (t, a) => W().assets[t.comp] === a, beast: () => W().assets.some(a => isComp(a) && a.id !== 'kindred' && a.hp > 0), alive: (t, a) => a.hp > 0, well: () => Math.min(W().health, W().spirit, W().momentum) > 0,
  mat: () => !!mask(), mask: t => !!mask() && mv(t.id).opts.some(o => o.u.includes(mask()[0])), ab1: (t, a) => a.on[1], false: () => !!(own('pretender')?.st?.mask1 || own('pretender')?.st?.mask2), fate: (t, a) => !a.st?.spent && live('vow').some(isBg), helped: t => aidsFor(t, true).some(x => x.id !== 'totem' && ticked(t, x) && isComp(x.a))
};
for (let n = 1; n < 7; n++) COND['ct' + n] = (t, a) => (a.ct[0] || 0) >= n;

// ---------- reading the lines above ----------
const atoms = s => s.split(',').map(g => g.split('/').map(o => o.split('&')));
function readAid(id, ab, i, line) {
  const [m, l, fx, say] = line.split('|'), x = { key: `${id}.${ab}.${i}`, id, ab, m: m.split(','), l, say, add: 0, cond: [], camp: [] };
  for (const w of fx.split(' ')) {
    const e = w.match(/^(c|h|s|w|x|a|1|burn|oh|om|after):(.+)$/), q = w.match(/^(\w+)=(.+)$/);
    if (/^\+\d$/.test(w)) x.add = +w; else if (w === '+ct') x.addCt = true; else if (w[0] === '?') x.cond.push(w.slice(1)); else if (w === '~') x.alt = true;
    else if (e) x[{ c: 'cost', 1: 'one' }[e[1]] || 'on_' + e[1]] = atoms(e[2]); else if (q?.[1] === 'camp') x.camp.push(q[2].split(':')); else if (q) x[q[1]] = q[1] === 'u' ? q[2].split(',') : q[1] === 'b' ? +q[2] : q[2]; else if (/^more\d$/.test(w)) x.plus = +w.slice(4); else x[w] = true;
  }
  return x;
}
const AIDS = Object.fromEntries(Object.entries(AID).flatMap(([id, l]) => l.flatMap((ab, j) => ab.map((s, i) => { const x = readAid(id, j, i, s); return [x.key, x]; }))));
function fits(x, t) {
  const m = mv(t.id), roll = m.type === 'action_roll', suf = m.g === 'Suffer Moves';
  return x.m.some(k => k === '*' ? roll : k === 'any' ? roll && !suf : k === 'out' ? roll && !suf && m.g !== 'Combat Moves' && !live('fight').length : k === 'fight' ? roll && !!live('fight').length : k === 'ritual' ? !!m.ritual : k === 'self' ? m.asset === x.id && m.ab === (m.ritual || x.id === 'alchemist' ? 0 : x.ab) : CODE[k] === t.id);
}
const word = (x, a) => x.l.replace('{n}', () => esc(petName(a))).replace('{e}', () => a.f1?.trim() ? `their expertise (${esc(a.f1.trim())})` : 'their expertise').replace(/^./, c => c.toUpperCase());
// Every part of your assets that could matter for this move right now. The totem asks about the others, so it can leave itself out.
function aidsFor(t, noTotem) {
  const l = []; for (const a of W().assets) for (const [j, ab] of (AID[a.id] || []).entries()) if (a.on[j]) ab.forEach((_, i) => {
    const x = AIDS[`${a.id}.${j}.${i}`]; if (!x.l || (noTotem && a.id === 'totem') || !fits(x, t) || (isComp(a) && a.hp < 1 && t.id !== 'companion_endure_harm')) return;
    if (x.act && !a.st?.[x.act] || x.no && a.st?.[x.no] || x.once === '1' && a.once?.[x.key]) return; if (x.once === 'f' && !live('fight').length) return; if (x.with && !AID[a.id][+x.with].some((_, n) => { const y = AIDS[`${a.id}.${x.with}.${n}`]; return y !== AIDS[x.key] && fits(y, t) && ticked(t, y); })) return;
    if (!x.cond.every(c => COND[c](t, a))) return; l.push({ ...x, a, gone: x.once === 'f' && !!live('fight')[0].once?.[x.key] });
  }); return l;
}
const ticked = (t, x) => !!x && !x.gone && !x.info && !x.late && !x.post && (t.res?.on ? t.res.on.includes(x.key) : t.aids?.[x.key] ?? !!x.auto);
// The ones that count for this roll. After the dice are down this never changes.
const aidsOn = t => !t ? [] : t.res?.on ? t.res.on.map(k => AIDS[k]).filter(x => x && own(x.id)).map(x => ({ ...x, a: own(x.id) })) : aidsFor(t).filter(x => ticked(t, x));
const aidAdd = (t, u) => aidsOn(t).reduce((n, x) => n + (x.cond.includes('bond') && t.id === 'compel' && u !== 'heart' ? 0 : x.add) + (x.addCt ? x.a.ct[0] || 0 : 0), 0);
const aidIs = (t, k) => aidsOn(t).find(x => x[k]);

// ---------- effects ----------
const FX = { m: 'momentum', h: 'health', s: 'spirit', u: 'supply' }, WARDS = { ward1: 1, ward2: 2 };
function atomSay(s, x) {
  let m; if ((m = s.match(/^([mhsu])(-?\d+)$/))) return `${signed(+m[2])} ${FX[m[1]]}`; if ((m = s.match(/^H(\d)$/))) return `${m[1]} more harm`; if (s === 'Hd6') return 'Roll one six-sided die for more harm'; if (s === 'Hw') return `${has('ward', 1) ? 2 : 1} more harm`;
  if (s === 'mhp') return `+${x.a.hp} momentum`; if ((m = s.match(/^X(\d)$/))) return `${m[1]} experience`; if ((m = s.match(/^N(\d)(@st)?$/))) return `+${m[1]} on your next move${m[2] ? ', if it is a Strike' : ''}`; if (s === 'I' || s === 'V') return 'you have the initiative';
  if ((m = s.match(/^ct(-?\d)$/))) return `${signed(+m[1])} ${asset(x.id).ct[0].l}`; if (s === 'ctR') return `+${xpFor(T())} wealth`; if (s === 'ctA') return `+${T()?.res?.a ?? 'your action die in'} essence`; if ((m = s.match(/^ct=(\d)$/))) return `your ${asset(x.id).ct[0].l} is now ${m[1]}`;
  if ((m = s.match(/^>(\w+)(?::(\d))?(!)?$/))) return `${mv(CODE[m[1]]).n}${m[2] ? ` (${m[2]})` : ''}${m[3] ? ' now, and you may reroll any dice' : ''}`; if ((m = s.match(/^on=(\w+)$/))) return LASTS[m[1]].replace(/^./, c => c.toLowerCase()); if ((m = s.match(/^off=(\w+)$/))) return { grief: 'your lost spirit comes back', thirst: 'the rune’s thirst is quenched' }[m[1]] || 'the magic is spent';
  if (s === 'mk1') return 'mark progress once more'; if (s === 'bond') return 'mark the bond twice'; if (s === 'hpmax') return `it has ${maxHp(x.a)} health`; if (s === 'T') return x.say; if (s === 'unprep') return 'you are Out of Supply: mark unprepared'; if (s === 'mark=paid') return 'this vow pays'; if (s === 'mark=oath') return 'this vow is marked as your redemption';
  if ((m = s.match(/^K-(\d)$/))) return `−${m[1]} ${mask()?.[1] || 'health'}`; if (s === 'free') return `let them go: ${2 * x.a.on.filter(Boolean).length} experience, and Spirit-Bound is gone`; if (s === 'SC') return `${trackOf(T()?.fight)?.init ? 'Strike' : 'Clash'} now, and add +1`; return s;
}
// Turns one choice into something the move can carry out.
function toOpt(parts, x) {
  const o = { l: cap(`${parts.map(p => atomSay(p, x)).join(', ')} (${asset(x.id).n})`), fx: [], run: 'aid', v: [], key: x.key };
  for (const p of parts) { let m; if ((m = p.match(/^([mhsu])(-?\d+)$/))) o.fx.push([FX[m[1]], +m[2]]); else if (p === 'mhp') o.fx.push(['momentum', x.a.hp]); else if ((m = p.match(/^K-(\d)$/))) o.fx.push([mask()?.[1] || 'health', -m[1]]); else if (p === 'SC') { o.go = trackOf(T()?.fight)?.init ? 'strike' : 'clash'; o.add = 1; } else if ((m = p.match(/^>(\w+)(?::(\d))?(!)?$/))) { o.go = CODE[m[1]]; o.amt = +m[2] || 0; if (m[3]) o.rr = 1; } else if (p === 'Hd6') o.d6 = 1; else o.v.push(p); }
  return o;
}
function groupsFrom(list, x, opt) {
  return (list || []).map(alts => alts.filter(p => !(p.some(a => a[0] === 'H') && !trackOf(T()?.fight || T()?.track)?.kind?.startsWith('fight')) && !(p.includes('V') && !(T()?.res?.was === 0 && T().res.tier === 1 && !trackOf(T().fight)?.once?.vet)))).filter(a => a.length)
    .map(alts => { const n = WARDS[alts[0][0]]; if (n) return { n, t: `Ward: choose ${n === 2 ? 'two' : 'one'}`, o: Object.entries(DUTY).map(([s, d]) => ({ l: d, run: 'aid', v: ['on=' + s], key: 'ward.0.0' })) }; const o = alts.map(p => toOpt(p, x)); return o.length === 1 && !opt && !o[0].d6 ? { must: true, n: 1, t: '', o } : { n: 1, opt: opt ? 1 : 0, t: `${asset(x.id).n}: ${opt ? 'you may' : o.length > 1 ? 'choose one' : 'roll for harm'}`, o }; });
}
const DUTY = { cross: 'When a foe first crosses it, take momentum', wharm: 'More harm the first time you hurt a foe inside', trap: 'It may trap a foe inside' };
// Everything your assets add once the dice are down.
function aidGroups(t) {
  const r = t.res, k = r.tier, l = []; if (!r.on && !mv(t.id).asset) return l; const add = (x, list, opt) => l.push(...groupsFrom(list, x, opt)), m = mv(t.id);
  const all = aidsOn(t).filter(x => !x.late || t.rrUsed); if (m.asset && own(m.asset)) { const s = AIDS[`${m.asset}.0.0`]; all.unshift(m.ritual ? { ...s, a: own(m.asset) } : { ...ROLL[m.asset], key: m.asset, id: m.asset, a: own(m.asset) }); if (m.asset !== 'outcast' && k === 0) l.push(PAY()); }
  // A Fulfill Your Vow that marks no experience gives no extra experience either.
  for (const x of all) {
    add(x, x.on_a); if (r.kind === 'none') continue; if (k >= 1 && !(t.id === 'fulfill_your_vow' && k === 1 && xpFor(t) < 2 && x.on_h?.[0][0][0][0] === 'X')) add(x, x.on_h); if (k === 2) add(x, x.on_s); if (k === 1) add(x, x.on_w); if (k === 0) { if (x.on_x?.[0][0][0] === 'D') l.push(clingPrice()); else add(x, x.on_x); }
    if (r.a === 1 && x.one) add(x, x.one); if (r.burned != null && x.on_burn) add(x, k ? x.on_burn : x.on_burn.filter(g => g[0][0][0] !== 'H')); if (k >= 1 && x.on_oh) add(x, x.on_oh, true); if (k === 2 && r.match && x.on_om) add(x, x.on_om, true);
    if (x.leech && k >= 1) l.push(t.harm ? { n: t.harm + 2, rep: 1, t: `Leech: share out ${t.harm + 2}, one for each harm`, o: [f('+1 health', '+1 health'), f('+1 momentum', '+1 momentum')].map((o, i) => ({ ...o, off: !i && (W().health >= topOf('health') || W().deb.wounded) && W().momentum < maxMom() ? 'Your health cannot go up' : '' })) } : { must: true, n: 0, t: '', o: [] });
  }
  if (trackOf(t.track)?.mark === 'oath' && t.id === 'fulfill_your_vow' && k >= 1 && own('oathbreaker')) l.push({ must: true, n: 1, t: '', o: [{ l: 'You are redeemed: improve one stat by 1, and Oathbreaker is gone', run: 'aid', v: ['redeem'], key: 'oathbreaker.2.0' }] });
  return l;
}
const clingPrice = () => { const d = W().deb, both = d.shaken && d.corrupted; return both ? { must: true, n: 1, t: '', o: [{ l: 'Face Desolation (Bonded)', go: 'face_desolation' }] } : { n: 1, t: 'Bonded: you missed again, so mark one', o: ['shaken', 'corrupted'].map(v => ({ l: `Mark ${v}`, run: 'deb', v, off: d[v] ? 'Already marked' : '' })) }; };
// Rolls that belong to an asset but are not rituals.
const ROLL = {
  fletcher: readAid('fletcher', 2, 9, 'self||s:on=seeker,on=ravager w:on=seeker/on=ravager'), sunderer: readAid('sunderer', 2, 9, 'self||h:on=rune w:>es:2'), alchemist: readAid('alchemist', 0, 9, 'self||c:u-1 h:on=dose w:u-1'),
  dancer: readAid('dancer', 2, 9, 'self||s:m2,s1 w:m1/s1'), outcast: readAid('outcast', 0, 9, 'self||s:u1 w:u1&m-2/unprep x:unprep'), pretender: readAid('pretender', 0, 9, 'self||s:on=mask2 w:on=mask1')
};
Object.assign(DO, {
  aid(o) {
    const t = T(), [id] = o.key.split('.'), a = own(id), x = trackOf(t.fight) || trackOf(t.track), w = W(), out = []; if (!a) return '';
    for (const p of o.v) {
      let m; if ((m = p.match(/^H(\w)$/))) { const n = p === 'Hw' ? (has('ward', 1) ? 2 : 1) : +m[1]; if (x) { markBy(x, n); t.harm = (t.harm || 0) + n; out.push(`${x.name} has ${boxes(x)} of 10 boxes filled`); } }
      else if ((m = p.match(/^X(\d)$/))) w.xp += +m[1]; else if ((m = p.match(/^N(\d)(@st)?$/))) addNext(+m[1], asset(id).n, m[2] && 'strike'); else if (p === 'I') { if (x) x.init = true; } else if (p === 'V') { if (x) { x.init = true; (x.once ||= {}).vet = 1; } }
      else if ((m = p.match(/^ct(-?\d)$/))) a.ct[0] = clamp((a.ct[0] || 0) + +m[1], 0, asset(id).ct[0].max); else if (p === 'ctR') a.ct[0] = clamp((a.ct[0] || 0) + xpFor(t), 0, 5); else if (p === 'ctA') a.ct[0] = clamp((a.ct[0] || 0) + t.res.a, 0, 6); else if ((m = p.match(/^ct=(\d)$/))) a.ct[0] = +m[1];
      else if (p === 'unprep') w.deb.unprepared = true; else if ((m = p.match(/^on=(\w+)$/))) { const s = a.st ||= {}; for (const two of [['mask1', 'mask2'], ['charm', 'weak']]) if (two.includes(m[1])) for (const k of two) delete s[k]; s[m[1]] = 1; } else if ((m = p.match(/^off=(\w+)$/))) delete a.st?.[m[1]]; else if (p === 'mk1') { const j = trackOf(t.track); if (j) markBy(j, 1); } else if (p === 'bond') bondMark(t.who || ''); else if (p === 'hpmax') { a.hp = maxHp(a); delete a.st?.sim; delete a.st?.sim1; }
      else if ((m = p.match(/^mark=(\w+)$/))) { const v = trackOf(t.track); if (v) v.mark = m[1]; } else if (p === 'free') { w.xp += 2 * a.on.filter(Boolean).length; w.assets = w.assets.filter(y => y !== a); } else if (p === 'redeem') { w.assets = w.assets.filter(y => y !== a); w.raise = true; }
    }
    w.momentum = Math.min(w.momentum, maxMom()); return out.join('. ');
  }
});
// Marks a bond. A full box teaches a Bonded character something.
function bondMark(n, a) { const w = W(); w.friends.push({ id: uid(), n, ...(a ? { a } : {}) }); if (w.friends.length % 4 === 0 && has('bonded', 1)) { w.xp += 1; change('momentum', 2); return 'A box of bonds is full: 1 experience and +2 momentum (Bonded)'; } }
function addNext(n, from, only) { const w = W(), x = w.next || { n: 0, from: '' }; w.next = { ...x, from: x.from ? `${x.from} and ${from}` : from }; if (only) w.next.only = { id: only, n }; else w.next.n += n; }
const nextN = id => { const x = W()?.next; return x ? x.n + (x.only && x.only.id === id ? x.only.n : 0) : 0; };

// ---------- the tick boxes on a move ----------
const hint = x => { const p = [x.add ? `+${x.add}` : '', x.addCt ? `+${x.a.ct[0]}, then −1 wealth` : '', x.u ? `roll +${x.u.map(nice).join(' or +')}` : '', x.cost ? x.cost.map(g => atomSay(g[0][0], x)).join(', ') + ' first' : '', x.b ? `your harm is ${x.b}` : '', x.rr ? 'you may reroll any dice' : '', x.rage ? 'embracing the pain gives momentum equal to your health' : '', x.heal ? '1 more health on a hit' : '', x.more ? 'choose one more on a hit' : '', ...x.camp.map(c => `+1 ${c[1]} if you ${c[0]}`)];
  for (const [k, w] of [['on_h', 'on a hit'], ['on_oh', 'on a hit, if you like'], ['on_s', 'on a strong hit'], ['on_om', 'on a strong hit with a match, if you like'], ['on_w', 'on a weak hit'], ['on_x', 'on a miss'], ['on_a', 'whatever you roll'], ['on_burn', 'if you burn momentum'], ['one', 'if you roll a 1 on the action die']]) if (x[k]) p.push(`${x[k].map(g => g.map(o => o.filter(a => a !== 'V').map(a => atomSay(a, x)).join(' and ')).filter(Boolean).join(' or ')).filter(Boolean).join(', ')} ${w}`);
  if (x.wm) p.push('a weak hit counts as a miss'); if (x.sw) p.push('a strong hit counts as a weak hit'); return cap(p.filter(Boolean).join('. ')); };
function aidBox(t) {
  const all = aidsFor(t), l = all.filter(x => !x.info && !x.late && !x.post), notes = all.filter(x => x.info), down = mv(t.id).type !== 'action_roll' || t.id === 'companion_endure_harm' ? [] : W().assets.filter(a => isComp(a) && a.hp < 1);
  const cards = [...new Set(all.map(x => x.id + '.' + x.ab))].map(k => { const [id, j] = k.split('.'); return `<li><b>${esc(asset(id).n)}:</b> ${flat(asset(id).ab[j].t)}</li>`; });
  return `${l.length ? `<div class="aids"><h3>Do your assets help?</h3><p class="hint">Tick only what is true in your story right now.</p>${l.map(x => x.gone ? `<p class="hint">${word(x, x.a)}: already used in this fight.</p>` : chkRow(ticked(t, x), 'tAid', { k: x.key }, word(x, x.a), `${esc(asset(x.id).n)}. ${esc(hint(x))}`)).join('')}</div>` : ''}
  ${notes.map(x => `<p class="note-rule"><b>${esc(asset(x.id).n)}:</b> ${word(x, x.a)}.</p>`).join('')}${down.map(a => `<p class="note-rule">${cap(esc(petName(a)))} is at 0 health, and cannot help until they have at least 1.</p>`).join('')}
  ${cards.length ? `<details class="sect"><summary>What the cards say</summary><ul>${cards.join('')}</ul></details>` : ''}`;
}
A.tAid = d => {
  const t = T(), x = AIDS[d.k], on = !ticked(t, x); t.aids ||= {}; t.aids[d.k] = on;
  if (on) for (const y of aidsFor(t)) if (y.key !== x.key && ticked(t, y) && ((y.alt && x.alt && y.id === x.id) || (y.u && x.u && !y.u.some(u => x.u.includes(u))) || (y.b && x.b))) t.aids[y.key] = false;
  showMove();
};
// The stats you can roll, after what you ticked.
const optsOf = t => { const m = mv(t.id), x = aidsOn(t).filter(x => x.u); if (!x.length) return m.opts; let us = x[0].u; for (const y of x.slice(1)) us = us.filter(u => y.u.includes(u)); return us.map(u => ({ m: 'player_choice', u: [u], t: m.opts.find(o => o.u.length === 1 && o.u[0] === u)?.t || '' })); };
// Pays the costs and uses up what is used up, at the moment of rolling.
function payAids(t, on) {
  const out = [], fi = live('fight')[0]; for (const x of on) {
    for (const g of x.cost || []) { const o = toOpt(g[0], x); for (const [k, n] of o.fx) { const m = change(k, n); out.push(`${signed(n)} ${k} (${asset(x.id).n})${m ? '. ' + m : ''}`); } }
    if (x.once === 'f' && fi) (fi.once ||= {})[x.key] = 1; if (x.once === '1') (x.a.once ||= {})[x.key] = 1; if (x.use) delete x.a.st?.[x.use];
  } return out;
}

// ---------- after the roll ----------
const rrLeft = t => aidsOn(t).filter(x => x.rr || x.rr1).length + (t.rr ? 1 : 0) - (t.rrUsed || 0);
function afterBox(t) {
  const r = t.res, w = W(); if (r.kind === 'none') return ''; const go = !started(t) && r.burned == null, out = [];
  if (go && rrLeft(t) > 0) { const only = aidIs(t, 'rr1') && !aidIs(t, 'rr'), who = [...new Set(aidsOn(t).filter(x => x.rr || x.rr1).map(x => asset(x.id).n))].join(' and ') || 'This move', p = t.pick ||= {}, l = [...(r.a && !only ? [['a', 'Action die', r.a]] : []), ['x', 'First ten-sided die', r.x], ['y', 'Second ten-sided die', r.y]];
    out.push(`<div class="card inset"><h3>${only ? 'You may reroll one ten-sided die' : 'You may reroll any dice'}</h3><p class="hint">${esc(who)} lets you do this once, before anything else. Pick which.</p>${l.map(([k, n, v]) => chkRow(!!p[k], 'mvPick', { k, one: only ? 1 : '' }, `${n}: ${v}`)).join('')}<div class="row">${btn(icon('dice') + ' Reroll', 'mvReroll', {}, 'main')}</div></div>`); }
  if (go) for (const x of aidsFor({ ...t, res: null, aids: Object.fromEntries((r.on || []).map(k => [k, true])) })) {
    if (x.on_after && !t.late?.[x.key] && (x.post || r.on?.includes(x.key))) out.push(`<div class="row">${btn(`${x.post ? word(x, x.a) : 'Put more into it'}: +${x.plus} now, for ${atomSay(x.on_after[0][0][0], x)}`, 'mvAfter', { k: x.key })}</div>`);
    if (x.late && !t.late?.[x.key] && (x.late === 'miss' ? r.tier === 0 : r.tier < 2)) out.push(`<div class="card inset"><p><b>${esc(asset(x.id).n)}:</b> ${flat(asset(x.id).ab[x.ab].t)}</p><div class="row">${btn(x.again ? `${icon('dice')} Roll again, and add 1` : word(x, x.a), 'mvLate', { k: x.key })}</div></div>`);
  }
  if (t.id === 'end_the_fight' && has('revenant', 2) && !started(t) && r.tier < 2 && !r.cancelled) for (const k of ['x', 'y']) if (r[k] >= r.score && w.momentum > r[k]) out.push(`<div class="row">${btn(`Revenant: burn momentum to cancel the ${r[k]}, then Endure Stress (2)`, 'mvCancel', { k })}</div>`);
  if (r.a === 1 && r.tier < 2) for (const n of [...new Set(aidsOn(t).filter(x => isComp(x.a)).map(x => petName(x.a)))]) out.push(`<p class="note-rule">You rolled a 1 on the action die while ${esc(n)} was helping, so anything bad that comes of this move should involve ${esc(n)}.</p>`);
  return out.join('');
}
A.mvPick = d => { const p = T().pick ||= {}, v = !p[d.k]; if (d.one) p.x = p.y = false; p[d.k] = v; showResult(); };
A.mvReroll = async () => {
  const t = T(), r = t.res, ks = ['a', 'x', 'y'].filter(k => t.pick?.[k] && r[k]); if (!ks.length) return toast('Pick at least one die first.'); if (rrLeft(t) < 1 || started(t)) return;
  const l = await dice(ks.map(k => k === 'a' ? { s: 6, l: 'action' } : { s: 10, l: 'challenge' }), 'Reroll'); if (T() !== t) return; ks.forEach((k, i) => r[k] = l[i]); t.rrUsed = (t.rrUsed || 0) + 1; t.pick = {}; say(t, `Rerolled ${ks.length === 1 ? 'one die' : ks.length + ' dice'}`); settleRoll(t); save(); draw(); showResult();
};
A.mvAfter = d => { const t = T(), x = { ...AIDS[d.k], a: own(AIDS[d.k].id) }; (t.late ||= {})[d.k] = 1; for (const g of x.on_after) { const o = toOpt(g[0], x); for (const [k, n] of o.fx) { const m = change(k, n); say(t, `${signed(n)} ${k}${m ? '. ' + m : ''}`); } if (o.go) addDue({ id: o.go, amt: o.amt }); } t.res.add += x.plus; settleRoll(t); save(); draw(); showResult(); };
A.mvLate = async d => {
  const t = T(), x = AIDS[d.k], r = t.res; (t.late ||= {})[d.k] = 1;
  if (x.again) { const l = await dice([{ s: 6, l: 'action' }, { s: 10, l: 'challenge' }, { s: 10, l: 'challenge' }], 'Roll all the dice again'); if (T() !== t) return; [r.a, r.x, r.y] = l; r.add += 1; say(t, 'Claimed hospitality and rolled again'); settleRoll(t); } else (r.on ||= []).push(d.k);
  save(); draw(); showResult();
};
A.mvCancel = d => { const t = T(), w = W(); t.res.cancelled = d.k; w.momentum = resetMom(); addDue({ id: 'endure_stress', amt: 2 }); say(t, 'Burned momentum to cancel a die'); settleRoll(t); save(); draw(); showResult(); };
A.mvPass = () => { const t = T(), a = own('fated'); (a.st ||= {}).spent = 1; settle(t.id); W().momentum = Math.min(W().momentum, maxMom()); note(mv(t.id).n, 'It is not yet your time: an automatic strong hit (Fated)'); W().turn = null; P = null; endTurn(); };
A.mvShield = () => { const t = T(), a = own('shield_bearer'), x = live('fight')[0]; (a.st ||= {}).broken = 1; let s = 'Your shield is destroyed, and you take no harm'; if (x && !x.once?.shield) { (x.once ||= {}).shield = 1; x.init = true; s += '. You take the initiative'; } settle(t.id); note('Shield-Bearer', s); toast(s + '.'); W().turn = null; P = null; endTurn(); };

// ---------- the cards on the character screen ----------
// Experience: some paths make some cards cheaper.
const price = (id, n) => { const c = asset(id).c, cut = (c === 'Companion' && id !== 'kindred' && has('animal_kin', 1)) || (c === 'Ritual' && has('ritualist', 2)) || (c === 'Combat Talent' && has('weaponmaster', 1)); return n - (cut ? 1 : 0); };
const states = a => [...new Set([...(AID[a.id] || []).flat(), ...(a.id === 'ward' ? ['on=cross on=trap'] : a.id === 'slayer' ? ['on=power on=worth'] : a.id === 'fated' ? ['on=spent'] : a.id === 'sunderer' ? ['on=rune'] : [])].flatMap(s => [...s.matchAll(/(?:on|act)=(\w+)/g)].map(m => m[1])))].filter(k => LASTS[k]);
const field = (a, i, f, j) => { const k = j ? 'f' + j : 'name', v = a[k] || '', data = `data-m="iw.assets.${i}.${k}"`, pickOf = l => `<select ${data}><option value="">Choose…</option>${l.map(x => `<option ${x === v.toLowerCase() ? 'selected' : ''} value="${x}">${cap(x)}</option>`).join('')}</select>`;
  return `<label>${cap(esc(f))}${f === 'stat' ? pickOf(Object.keys(STATS)) : f === 'material' ? pickOf(Object.keys(MASK)) : `<input ${data} value="${esc(v)}" ${f === 'expertise' ? 'placeholder="What are they good at? Tracking, healing, sailing…"' : ''}>`}</label>`; };
function cardLive(a, i) {
  const x = asset(a.id), st = a.st || {}, b = []; if (!W().made) return '';
  if (MODES[a.id]) b.push(`<div class="row">${MODES[a.id].map(([k, l]) => btn(l, 'aMode', { i, k }, (Object.keys(st).find(s => MODES[a.id].some(m => m[0] === s)) || '') === k ? 'on' : '')).join('')}</div>`);
  x.ab.forEach((p, j) => { if (p.mv && a.on[j] && a.id !== 'outcast') b.push(`<div class="row">${btn(`${icon('dice')} ${x.c === 'Ritual' ? 'Perform this ritual' : p.mv.n}`, 'move', { id: `asset/${a.id}/${j}` }, 'main')}</div>`); });
  if (a.id === 'fortune_hunter' && a.on[1] && a.ct[0]) b.push(`<div class="row">${btn('In a community or trading: −1 wealth, +2 supply', 'aAct', { i, k: 'buy' })}</div>`);
  if (a.id === 'slayer' && a.on[2]) b.push(`<p class="hint">Slain a beast or horror, at least formidable? Take a trophy:</p><div class="row">${btn('To power a ritual', 'aAct', { i, k: 'power' })}${btn('To prove your worth', 'aAct', { i, k: 'worth' })}</div>`);
  if (a.id === 'lorekeeper' && a.on[2] && !a.once?.depths) b.push(`<div class="row">${btn('Browse the forbidden depths (one time only)', 'aAct', { i, k: 'depths' })}</div>`);
  if (st.cross) b.push(`<div class="row">${btn(`A foe crosses your ward: +${a.on[1] ? 2 : 1} momentum`, 'aAct', { i, k: 'cross' })}</div>`);
  if (x.c === 'Companion') b.push(petTools(a, i));
  const l = states(a).filter(k => !MODES[a.id]?.some(m => m[0] === k)); if (l.some(k => st[k])) b.push(`<div class="did">${l.filter(k => st[k]).map(k => `<p>${icon('check')} ${LASTS[k]}</p>`).join('')}</div>`);
  if (l.length) b.push(`<details class="sect fix"><summary>Fix a mistake</summary>${l.map(k => chkRow(!!st[k], 'aState', { i, k }, LASTS[k])).join('')}</details>`);
  return b.join('');
}
A.aState = d => { const s = W().assets[d.i].st ||= {}; if (s[d.k]) delete s[d.k]; else s[d.k] = 1; W().momentum = Math.min(W().momentum, maxMom()); save(); draw(); };
A.aMode = d => { const w = W(), a = w.assets[d.i], s = a.st ||= {}; if (s.war && d.k !== 'war') w.deb.encumbered = false; for (const [k] of MODES[a.id]) delete s[k]; if (d.k) s[d.k] = 1; if (d.k === 'war') { w.deb.encumbered = true; toast('Geared for war, so you are encumbered.'); } w.momentum = Math.min(w.momentum, maxMom()); save(); draw(); };
A.aAct = async d => {
  const w = W(), a = w.assets[d.i];
  if (d.k === 'buy') { a.ct[0]--; const m = change('supply', 2); note('Fortune Hunter', '−1 wealth, +2 supply'); toast(m || '+2 supply.'); }
  if (d.k === 'cross') { delete a.st.cross; const n = a.on[1] ? 2 : 1; change('momentum', n); note('Ward', `+${n} momentum`); }
  if (d.k === 'power' || d.k === 'worth') { (a.st ||= {})[d.k] = 1; note('Slayer', LASTS[d.k]); }
  if (d.k === 'depths') return confirmBox('Browse the forbidden depths?', 'Your wits go up by 1. Then you roll the action die. On a 1 to 3, you must also mark corrupted or Face Desolation.', 'Browse', async () => { const [v] = await dice([{ s: 6, l: 'action' }], 'The forbidden depths'); w.stats.wits++; (a.once ||= {}).depths = 1; note('The forbidden depths', `Wits is now ${w.stats.wits}. You rolled ${v}`); save(); draw(); sheet('The forbidden depths', `${diceRow([{ s: 6, v }])}<p>Your wits is now ${w.stats.wits}. ${v > 3 ? 'You come away unharmed.' : 'What you saw has a price. Choose one.'}</p><div class="row end">${v > 3 ? btn('Done', 'closeSheet', {}, 'main') : btn('Mark corrupted', 'depths', {}, 'main') + btn('Face Desolation', 'move', { id: 'face_desolation' })}</div>`); });
  save(); draw();
};
A.depths = () => { const w = W(); w.deb.corrupted = true; w.momentum = Math.min(w.momentum, maxMom()); save(); closeSheet(); draw(); };

// ---------- companions ----------
const petTools = (a, i) => {
  const n = esc(petName(a)), full = a.id !== 'kindred' && has('animal_kin', 1) && a.on.every(Boolean);
  return `${a.hp < 1 ? `<p class="note-rule">${cap(n)} is at 0 health, and cannot help you until they have at least 1. If they are badly hurt, get them aid soon.</p>` : ''}<div class="row">${btn(`${icon('pen')} Edit details`, 'petSetup', { i })}${btn(`${cap(n)} is hurt`, 'move', { id: 'companion_endure_harm', comp: i, amt: live('fight')[0]?.rank || '' })}${a.hp < maxHp(a) ? btn(`Heal ${n}`, 'move', { id: 'heal' }) : ''}${bondWith(a) ? '' : full ? btn(`Forge a Bond with ${n}: automatic strong hit`, 'petBond', { i }) : btn(`Forge a Bond with ${n}`, 'move', { id: 'forge_a_bond', comp: i, who: a.name || '' })}</div>${bondWith(a) ? `<p class="hint">${icon('check')} You share a bond with ${n}.</p>` : ''}`;
};
A.petBond = d => { const w = W(), a = w.assets[d.i]; bondMark(a.name || asset(a.id).n, a.k); bondMark(`${a.name || asset(a.id).n} (marked twice)`, a.k); w.xp += 1; save(); draw(); sheet('Forge a Bond', `<p>An automatic strong hit. The bond is marked twice, and you take 1 experience.</p><p>Choose one:</p><div class="row">${btn('+1 spirit', 'petGain', { k: 'spirit', n: 1 })}${btn('+2 momentum', 'petGain', { k: 'momentum', n: 2 })}</div>`); note('Forge a Bond', `${petName(a)}, twice (Animal Kin)`); };
A.petGain = d => { change(d.k, +d.n); save(); closeSheet(); draw(); };
const SAYS = { kindred: 'Your kindred is a person, with a mind of their own. You play them too: decide what they would do, and ask the oracle when you are not sure.' };
// What a companion still needs. Until it is filled in, the Now screen asks for it.
const petNeeds = a => [...(a.name?.trim() ? [] : ['a name']), ...(asset(a.id).f.includes('expertise') && !a.f1?.trim() ? ['an expertise'] : [])];
const petCard = () => W().assets.map((a, i) => {
  if (!isComp(a)) return ''; const x = asset(a.id), need = petNeeds(a), n = esc(cap(petName(a)));
  if (need.length) return `<section class="card todo"><h3>Set up your ${esc(x.n)}</h3><p>${cap(need.join(' and '))} ${need.length > 1 ? 'are' : 'is'} still missing. ${a.id === 'kindred' ? 'The expertise matters: when it helps you outside a fight, you add 1.' : 'Then the app can remind you when they help.'}</p><div class="row">${btn(`Set up your ${esc(x.n)}`, 'petSetup', { i }, 'main')}</div></section>`;
  return `<section class="card pet"><header><small>${esc(x.n)}${bondWith(a) ? ', bonded' : ''}</small><h3>${n}</h3></header>${a.f1 ? `<p class="hint">Good at: ${esc(a.f1)}</p>` : ''}${a.look?.trim() ? `<p class="look">${esc(a.look.trim())}</p>` : ''}${step('Health', `${a.hp}<small>/${maxHp(a)}</small>`, 'aHp', `data-i="${i}"`)}${a.hp < 1 ? `<p class="note-rule">${n} cannot help until they have at least 1 health.</p>` : ''}<div class="row">${btn(`${n} is hurt`, 'move', { id: 'companion_endure_harm', comp: i, amt: live('fight')[0]?.rank || '' })}${btn(`${icon('pen')} Edit details`, 'petSetup', { i })}${a.id === 'kindred' ? btn('What do they do?', 'petAsk', { i }) : ''}</div></section>`;
}).join('');
A.petSetup = d => {
  const i = +d.i, a = W().assets[i], x = asset(a.id), n = esc(petName(a)), at = $('#sheet').dataset.name === 'pet' ? $('#sheet .body')?.scrollTop : 0;
  for (const f of W().friends) if (!f.a && a.name?.trim() && f.n.trim().toLowerCase() === a.name.trim().toLowerCase()) f.a = a.k; // so that a new name keeps the bond
  sheet(petNeeds(a).length ? `Your ${x.n}` : `Edit ${petName(a)}`, `<p>${SAYS[a.id] || 'Give them a name, and picture what they look like and how they behave.'}</p>
  <label>Name<div class="with"><input data-m="iw.assets.${i}.name" value="${esc(a.name || '')}">${btn(icon('dice') + ' Pick a name', 'petRoll', { i, k: 'name' })}</div></label>
  ${x.f.includes('expertise') ? `<label>Expertise<input data-m="iw.assets.${i}.f1" value="${esc(a.f1 || '')}" placeholder="Tracking, healing, sailing, old stories…"></label><p class="hint">One thing they are really good at. Pick something that will come up often, but not everything.</p>` : ''}
  <label>What are they like?<textarea data-m="iw.assets.${i}.look" rows="3" placeholder="How they look, what they want, and how you met">${esc(a.look || '')}</textarea></label>
  ${a.id === 'kindred' ? `<div class="row">${btn(icon('dice') + ' Give me ideas', 'petRoll', { i, k: 'look' })}</div>` : ''}
  ${step('Health', `${a.hp}<small>/${maxHp(a)}</small>`, 'petHp', `data-i="${i}"`)}
  <div class="rule"><h3>What ${n} does for you</h3><ul>${x.ab.map((b, j) => `<li class="${a.on[j] ? 'on' : ''}">${b.n ? `<b>${esc(b.n)}</b>` : `<b>Ability ${j + 1}</b>`}${a.on[j] ? '' : ` (not yet, ${price(a.id, 2)} experience)`}: ${flat(b.t)}</li>`).join('')}</ul></div>
  <details class="sect" ${a.name ? '' : 'open'}><summary>How companions work</summary><ul><li>When they help with a move, the app asks. Tick it, and the bonus is added.</li><li>If you roll a 1 on the action die while they help, anything bad should involve them. The app reminds you.</li><li>When they are hurt, make ${link('companion_endure_harm')}. They have ${maxHp(a)} health of their own.</li><li>At 0 health they cannot help you. ${link('heal')}, ${link('make_camp')} and ${link('sojourn')} bring them back.</li><li>If they are at 0 and you miss with a 1 on the action die when they are hurt, they die.</li></ul></details>
  ${W().made ? `<div class="row">${bondWith(a) ? `<span>${icon('check')} You share a bond.</span>` : btn('We already share a bond from before the story', 'petOld', { i }) + btn('Forge a Bond', 'move', { id: 'forge_a_bond', comp: i, who: a.name || '' })}</div>
  <details class="sect" data-k="petfix" ${ui.open.has('petfix') ? 'open' : ''}><summary>Fix a mistake</summary><p class="hint">Wrong ability? Change it here. This costs no experience, and gives none back. To earn a new one, tap it on the Character screen.</p>${x.ab.map((b, j) => chkRow(a.on[j], 'petAb', { i, j }, b.n ? esc(b.n) : `Ability ${j + 1}`, flat(b.t).replace(/<button[^>]*>|<\/button>/g, ''))).join('')}<div class="row">${bondWith(a) ? btn('Take the bond away', 'petUnbond', { i }) : ''}${btn(`Remove ${n} from the game`, 'dropAsset', { i })}</div></details>` : ''}<div class="row end">${btn('Done', 'petDone', {}, 'main big-btn')}</div>`, { name: 'pet' });
  if (at) $('#sheet .body').scrollTop = at;
};
A.petHp = d => { const a = W().assets[d.i]; a.hp = clamp(a.hp + +d.n, 0, maxHp(a)); save(); A.petSetup(d); };
A.petAb = d => { const a = W().assets[d.i]; if (a.on[d.j] && a.on.filter(Boolean).length === 1) return toast('They need at least one. Tick the right one first.'); a.on[d.j] = !a.on[d.j]; a.hp = Math.min(a.hp, maxHp(a)); save(); A.petSetup(d); };
A.petUnbond = d => { const w = W(), a = w.assets[d.i]; confirmBox(`Take the bond with ${esc(petName(a))} away?`, 'Only for putting a mistake right. Undo brings it back.', 'Take it away', () => { w.friends = w.friends.filter(f => f.a !== a.k); save(); draw(); A.petSetup(d); }); };
// A bond carries their name, so it follows a new one.
const petKeep = () => { for (const a of W()?.assets || []) if (isComp(a) && a.name?.trim()) for (const f of W().friends) if (f.a === a.k) f.n = a.name.trim() + (f.n.endsWith(' (marked twice)') ? ' (marked twice)' : ''); };
A.petDone = () => { save(); closeSheet(); draw(); };
A.petOld = d => { const w = W(), a = w.assets[d.i]; if (!a.name?.trim()) return toast('Give them a name first.'); if (w.friends.length >= 3) return toast('A character starts with up to three bonds, and you have them. Forge this one in play.'); bondMark(a.name.trim(), a.k); note('Bond', a.name.trim()); save(); draw(); A.petSetup(d); };
A.petRoll = async d => { const a = W().assets[d.i]; if (d.k === 'name') a.name = (await rollTable('name/ironlander/' + pick(['a', 'b']))).text; else { const t = async id => (await rollTable(id)).text; a.look = `${await t('character/descriptor')}. ${await t('character/role')}. Wants to ${(await t('character/goal')).toLowerCase()}.${a.look ? '\n' + a.look : ''}`; } save(); draw(); A.petSetup(d); };
A.petAsk = async d => { const a = W().assets[d.i], x = await rollTable('action_and_theme/action'), y = await rollTable('action_and_theme/theme'); note(petName(a), `${x.text} ${y.text.toLowerCase()}`); save(); draw(); sheet(`What does ${petName(a)} do?`, `<p>First ask yourself what they would do. If it is clear, do that. If not, here are two words for an idea:</p><div class="big"><p>${esc(x.text)} ${esc(y.text.toLowerCase())}</p></div><p class="hint">Or ask a yes or no question, such as “Does ${esc(petName(a))} agree?”</p><div class="row end">${btn('Two more words', 'petAsk', { i: d.i })}${btn('Ask yes or no', 'petOracle', { i: d.i })}${btn('Done', 'closeSheet', {}, 'main')}</div>`); };
A.petOracle = d => { C.askq = `Does ${petName(W().assets[d.i])} agree?`; closeSheet(); setTab('tables'); };
