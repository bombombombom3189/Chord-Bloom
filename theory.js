// Chord engine. Everything the page knows about harmony lives here; it has no DOM code.
const Theory=(()=>{
const LET='CDEFGAB',LPC=[0,2,4,5,7,9,11],FLAT_FIRST={1:'D♭',3:'E♭',6:'F♯',8:'A♭',10:'B♭'};
const mod=(n,m=12)=>((n%m)+m)%m, sum=a=>a.reduce((x,y)=>x+y,0), uniq=a=>[...new Set(a)];
const pcsOf=ms=>uniq(ms.map(m=>mod(m))), maskOf=pcs=>pcs.reduce((m,p)=>m|1<<p,0);
const bits=m=>[...Array(12).keys()].filter(i=>m>>i&1), rot=(m,r)=>((m>>r)|(m<<(12-r)))&4095;

// --- scale degrees and spelling ------------------------------------------------------------
const dcache={};
function deg(t){ // '#11' -> letter step, semitones above the root
  if(dcache[t])return dcache[t];
  const [,a,n]=t.match(/^([b#]*)(\d+)$/),num=+n,acc=sum([...a].map(c=>c==='b'?-1:1)),step=(num-1)%7;
  const semi=LPC[step]+acc+12*Math.floor((num-1)/7);
  return dcache[t]={t,num,acc,step,semi,pc:mod(semi)};
}
const show=t=>t.replace(/b/g,'♭').replace(/#/g,'♯');
const ORD=n=>n+(n%10===1&&n!==11?'st':n%10===2&&n!==12?'nd':n%10===3&&n!==13?'rd':'th');
const WORD={1:'root','b3':'minor 3rd','3':'major 3rd','4':'perfect 4th','5':'perfect 5th','b5':'flat 5th','#5':'sharp 5th','bb7':'dim. 7th','b7':'minor 7th','7':'major 7th','2':'major 2nd','b2':'minor 2nd','#4':'sharp 4th','6':'major 6th','b6':'minor 6th','#1':'sharp root','11':'11th','9':'9th','13':'13th'};
const word=t=>WORD[t]||(deg(t).acc<0?'flat ':'sharp ')+ORD(deg(t).num);
const accStr=a=>a<0?'♭'.repeat(-a):a===2?'x':'♯'.repeat(a);
const nm=n=>LET[n.l]+accStr(n.a);
const pcOf=n=>mod(LPC[n.l]+n.a);
const parse=s=>({l:LET.indexOf(s[0]),a:sum([...s.slice(1)].map(c=>c==='♭'||c==='b'?-1:c==='x'?2:1))});
function noteAt(root,t){const d=deg(t),l=(root.l+d.step)%7;return{l,a:mod(pcOf(root)+d.semi-LPC[l]+6)-6}}
function spellCost(n){return Math.abs(n.a)+(Math.abs(n.a)>1?2:0)+(/^(E♯|B♯|F♭|C♭)$/.test(nm(n))?.5:0)}
// Roots musicians rarely write (G♯7, A♯m, D♭ minor...) lose to their everyday spelling unless the rest of the chord argues hard.
const shy=(pc,n,toks)=>!FLAT_FIRST[pc]?0:toks.includes('3')?(/^(G♯|D♯|A♯)$/.test(n)?3.2:n==='C♯'?1.6:n===FLAT_FIRST[pc]?0:.1):toks.includes('b3')&&!toks.includes('b5')?(/^(D♯|A♯)$/.test(n)?2:/^(D♭|G♭)$/.test(n)?1.5:n===FLAT_FIRST[pc]?0:.1):n===FLAT_FIRST[pc]?0:.1;
const rcache={},DEF=['1','b2','2','b3','3','4','#4','5','b6','6','b7','7'];
const ODD=/^(E♯|B♯|F♭|C♭)$/;
function rootFor(pc,toks,bass){ // the spelling of the root that needs the fewest accidentals
  const key=pc+':'+toks+':'+bass;if(rcache[key])return rcache[key];
  let best=null,bc=1e9;
  for(let l=0;l<7;l++){const a=mod(pc-LPC[l]+6)-6;if(Math.abs(a)>1)continue;const r={l,a};
    if(ODD.test(nm(r)))continue;
    const bn=bass==null?null:noteAt(r,toks.find(t=>deg(t).pc===mod(bass-pc))||DEF[mod(bass-pc)]),c=(bn&&ODD.test(nm(bn))?1.2:0)+(bn&&Math.abs(bn.a)>1?3:0)+sum(toks.map(t=>spellCost(noteAt(r,t))))+shy(pc,nm(r),toks);
    if(c<bc){bc=c;best=r}}
  return rcache[key]=best;
}
const plain=pc=>rootFor(pc,['1']);

// --- the chord library ----------------------------------------------------------------------
// symbol | name | formula, (optional tones) | how common (0 = everyday) | what it does
// A leading ! means the symbol is a title and not a suffix. v: is a fixed voicing in semitones.
const LIB=[
['Intervals','Two notes. Every chord is built out of these.',`
m2|minor second|1 b2|0|The tightest rub in the system: one half step. Two notes this close beat against each other.
M2|major second|1 2|0|A whole step. Gentle friction, and the sound of a scale moving.
m3|minor third|1 b3|0|Three half steps. The bottom of every minor chord.
M3|major third|1 3|0|Four half steps, close to the pure ratio 5:4. The bottom of every major chord.
P4|perfect fourth|1 4|0|A fifth turned upside down. Stable on its own, but it leans when it sits above a bass note.
TT|tritone|1 b5|0|Exactly half an octave. It sits inside every dominant 7th and is what makes that chord need to move.
P5|perfect fifth|1 5|0|Ratio 3:2, the calmest interval after the octave. Rock calls it a power chord.
m6|minor sixth|1 b6|0|A major third turned upside down. Wide and wistful.
M6|major sixth|1 6|0|A minor third turned upside down. Open and singable.
m7|minor seventh|1 b7|0|A major second turned upside down. Bluesy, unsettled, not harsh.
M7|major seventh|1 7|0|One half step short of the octave. Sharp when bare, glowing once a third and fifth sit inside it.`],
['Triads','Three notes stacked in thirds, plus the altered cousins.',`
|major|1 3 (5)|0|The brightest stable chord: a major third with a minor third on top. Its notes sit close to 4:5:6 in the harmonic series.
m|minor|1 b3 (5)|0|Same outer fifth as major, but the smaller third is at the bottom. That one half step changes the mood completely.
dim|diminished|1 b3 b5|1|Two minor thirds. The tritone on the outside makes it pull, usually up a half step.
aug|augmented|1 3 #5|1|Two major thirds. It divides the octave into three equal parts, so any of its notes could be the root.
5|power chord|1 5|0.5|Root and fifth, no third, so it is neither major nor minor. Survives heavy distortion because the ratio is so simple.
(♭5)|major flat five|1 3 b5|5|A major triad with its fifth squeezed down. A rare, tense triad, usually a dominant 7♭5 with the 7th missing.
m(♯5)|minor sharp five|1 b3 #5|9|Sounds exactly like the major triad a major third below, in first inversion. Seen when an inner line climbs from 5 to ♯5.`],
['Suspended','The third is held back, so the chord hovers.',`
sus4|suspended fourth|1 4 5|1.4|The 4th stands where the 3rd should be. It wants to fall a half step into major.
sus2|suspended second|1 2 5|1.4|The 2nd stands where the 3rd should be. Open and airy, with less urgency than sus4.
7sus4|seventh sus four|1 4 (5) b7|2|A dominant chord with its bite removed. Often comes right before the plain 7th on the same root.
9sus4|ninth sus four|1 4 (5) b7 9|2.6|The same sound as a major triad over a bass a whole step above its root, as in F over G. A soul and gospel favourite.
13sus4|thirteenth sus four|1 4 (5) b7 (9) 13|3|A wide, floating dominant. Heard all over modal jazz.
7sus♭9|seventh sus flat nine|1 4 (5) b7 b9|3.4|Dark and Spanish-tinged. It is the Phrygian mode packed into one chord.
7sus2|seventh sus two|1 2 5 b7|4.2|A dominant shape with the 2nd in place of the 3rd. Neutral and modern.
maj7sus4|major seventh sus four|1 4 5 7|4|A 4th and a major 7th a tritone apart: suspended, but with an edge.
maj7sus2|major seventh sus two|1 2 5 7|4.3|A major 7th without its 3rd. Glassy and undecided.
sus2sus4|suspended second and fourth|1 2 4 5|3.6|Both neighbours of the missing third at once. A soft cluster.
sus♭2|Phrygian suspension|1 b2 5|4.6|A half step grinding on the root. Dark and modal.
sus♯4|Lydian suspension|1 #4 5|4.6|The raised 4th presses against the 5th. Bright and strange.`],
['Sixths and added notes','A triad with one extra colour and no 7th.',`
6|major sixth|1 3 (5) 6|2|A sweet, settled ending in swing and early jazz. Turn it over and it is a minor 7th chord.
m6|minor sixth|1 b3 (5) 6|2.4|Minor with a bright 6th, so it holds a tritone. The same four notes as a half-diminished 7th.
6/9|six nine|1 3 (5) 6 9|2.6|All five notes of the major pentatonic scale. Restful and open, a classic last chord.
m6/9|minor six nine|1 b3 (5) 6 9|3|A minor home chord that can stay put without sounding unfinished.
6♯11|sixth sharp eleven|1 3 (5) 6 #11|4.2|A sixth chord with a Lydian raised 4th.
6/9♯11|six nine sharp eleven|1 3 (5) 6 9 #11|4.6|A 6/9 chord with a Lydian glow on top.
add9|added ninth|1 3 (5) 9|2|A triad with one splash of colour. With the 9th tucked beside the 3rd it is the mu chord of Steely Dan.
m(add9)|minor added ninth|1 b3 (5) 9|2.2|The 9th rubs a half step under the minor 3rd. Aching and cinematic.
aug(add9)|augmented added ninth|1 3 #5 9|3.4|An augmented triad with a 9th. Every note belongs to one whole-tone scale.
add11|added fourth|1 3 5 11|3.4|The 4th and the 3rd clash by a half step. Ringing guitar voicings do this a lot.
m(add11)|minor added fourth|1 b3 5 11|3.2|The 4th sits easily over minor. Folky and open.
add♯11|Lydian triad|1 3 5 #11|3.8|A major triad with a raised 4th. Sounds like wonder, and film scores know it.
add♭9|added flat ninth|1 3 5 b9|5|A plain triad with a note grinding on its root.
m(add♭9)|minor added flat ninth|1 b3 5 b9|5.4|A Phrygian shadow over a minor triad.
(♭6)|added flat sixth|1 3 5 b6|5|Major with a borrowed minor 6th. Bittersweet.
m(♭6)|minor flat sixth|1 b3 5 b6|5|Usually heard as the major 7th chord a major third lower, sitting on its 3rd.
(add♯9)|split third|1 3 5 #9|5|Major and minor third at the same time. Blues piano leans on this clash.`],
['Sevenths','Four notes in thirds: the everyday language of jazz.',`
maj7|major seventh|1 3 (5) 7|1|A major triad with a minor triad living inside it. Warm, at rest, slightly nostalgic.
7|dominant seventh|1 3 (5) b7|1|The engine of tonal music. The 3rd and 7th form a tritone, and it resolves by closing in on the home chord.
m7|minor seventh|1 b3 (5) b7|1|Softer than a plain minor triad. The ii chord of a major-key ii–V–I.
m(maj7)|minor major seventh|1 b3 (5) 7|2|Minor below, augmented above. Nicknamed the Hitchcock chord, after Bernard Herrmann’s score for Psycho.
m7♭5|half-diminished seventh|1 b3 b5 b7|1.5|Also written ø7. The ii chord in a minor key and the vii chord in a major one. The Tristan chord has the same sound.
dim7|diminished seventh|1 b3 b5 bb7|1.4|All minor thirds, so it splits the octave evenly. Only three different ones exist, and each can lead to four different keys, major or minor.
maj7♯5|augmented major seventh|1 3 #5 7|3|The chord on the third degree of harmonic and melodic minor. Bright to the point of unstable.
7♯5|augmented seventh|1 3 #5 b7|2.4|A dominant with a raised 5th. The pull home gets a whole-tone shimmer.
7♭5|seventh flat five|1 3 b5 b7|2.6|Two tritones locked together. It equals the 7♭5 chord a tritone away, and the French sixth.
maj7♭5|major seventh flat five|1 3 b5 7|4|Lydian colour without the natural 5th to soften it.
dim(maj7)|diminished major seventh|1 b3 b5 7|4|A diminished triad with a major 7th on top. Often passes into a diminished 7th.
m7♯5|minor seventh sharp five|1 b3 #5 b7|8|A respelled add9 chord on the note a major third below. Appears when an inner line climbs.`],
['Ninths','Five notes: the stack passes the octave.',`
maj9|major ninth|1 3 (5) 7 9|2|A major 7th with a soft 9th. Leave out the root and it becomes a minor 7th chord, which is how many jazz pianists voice it.
9|dominant ninth|1 3 (5) b7 9|2|A richer dominant with the same pull. Funk guitar lives here.
m9|minor ninth|1 b3 (5) b7 9|2|Velvet. The 9th sits a half step under the 3rd, and that rub is the whole charm.
m(maj9)|minor major ninth|1 b3 (5) 7 9|3|Elegant and dangerous. This is the final chord of the James Bond theme.
maj9♯5|major ninth sharp five|1 3 #5 7 9|4.4|An augmented major 7th with a 9th. Weightless, as if the floor has gone.
9♯5|ninth sharp five|1 3 #5 b7 9|3.6|Every note belongs to one whole-tone scale. Debussy country.
9♭5|ninth flat five|1 3 b5 b7 9|3.8|Also entirely whole-tone, so it floats more than it pulls.
m9♭5|half-diminished ninth|1 b3 b5 b7 9|3.4|A half-diminished chord with the natural 9th, lighter than the plain version.
m7♭5♭9|half-diminished flat nine|1 b3 b5 b7 b9|4.6|The stack of thirds on the seventh degree of a major scale. Dark and rarely used.
m7♭9|minor seventh flat nine|1 b3 (5) b7 b9|4|The Phrygian chord. The ♭9 grinds on the root.
dim7(9)|diminished ninth|1 b3 b5 bb7 9|4.4|A diminished 7th plus a note a whole step above one of its tones, the usual way jazz players dress it up.
maj7♭9|major seventh flat nine|1 3 (5) 7 b9|5.8|Two half-step clashes around the root. Very tense for a major chord.
maj7♯9|major seventh sharp nine|1 3 (5) 7 #9|5|A major 7th with a blue third on top.`],
['Elevenths','Six notes in theory, usually fewer in the hand.',`
11|dominant eleventh|1 3 (5) b7 (9) 11|4|The 3rd and 11th clash, so players often drop the 3rd and call it 9sus4.
m11|minor eleventh|1 b3 (5) b7 (9) 11|3|The 11th fits perfectly over minor. Spacious and modal.
maj11|major eleventh|1 3 (5) 7 (9) 11|5|The natural 11th fights the 3rd. Most writers raise it to ♯11.
maj7♯11|major seventh sharp eleven|1 3 (5) 7 #11|2.6|The Lydian sound. The raised 4th tucks in just under the 5th instead of fighting the 3rd.
maj9♯11|major ninth sharp eleven|1 3 (5) 7 9 #11|3|Two triads in one: in Cmaj9♯11, a B minor triad rests on top of C major. About as bright as harmony gets.
7♯11|seventh sharp eleven|1 3 (5) b7 #11|3|Lydian dominant. The usual colour for a tritone substitute.
9♯11|ninth sharp eleven|1 3 (5) b7 9 #11|3.2|Close to the harmonic series itself: harmonics 4, 5, 6, 7, 9 and 11 of one low note.
m11♭5|half-diminished eleventh|1 b3 b5 b7 (9) 11|3.8|A half-diminished chord opened out with a 4th on top.
m(maj11)|minor major eleventh|1 b3 (5) 7 (9) 11|5|Melodic minor stacked in thirds.
m7♯11|minor seventh sharp eleven|1 b3 5 b7 #11|5.4|The 5th and the blue note ♯11 side by side over minor.`],
['Thirteenths','The full stack. A complete one is a whole scale sounding at once.',`
13|dominant thirteenth|1 3 (5) b7 (9) 13;1 3 5 b7 9 11 13|2.4|The big-band dominant. In practice you play the root, 3rd, 7th and 13th. The natural 11th is left out because it clashes with the 3rd.
maj13|major thirteenth|1 3 (5) 7 (9) 13;1 3 5 7 9 11 13|3|A luxurious home chord: the major triad, its 7th, and the 6th on top.
m13|minor thirteenth|1 b3 (5) b7 (9) (11) 13|3.4|The whole Dorian mode as one chord when nothing is left out.
m(maj13)|minor major thirteenth|1 b3 (5) 7 (9) (11) 13|5|All of melodic minor at once.
13♯11|thirteenth sharp eleven|1 3 (5) b7 (9) #11 13|3.8|Lydian dominant in full: a major triad a whole step up, resting on a 7th chord.
maj13♯11|major thirteenth sharp eleven|1 3 (5) 7 (9) #11 13|3.8|All of the Lydian mode, stacked so that nothing clashes.`],
['Altered dominants','Dominant chords with bent 5ths and 9ths, tuned for maximum pull.',`
7♭9|seventh flat nine|1 3 (5) b7 b9|2.4|The dominant of a minor key. Its top four notes are a diminished 7th chord.
7♯9|seventh sharp nine|1 3 (5) b7 #9|2.4|Major 3rd below, minor 3rd on top. Known as the Hendrix chord, from Purple Haze.
7♭13|seventh flat thirteen|1 3 (5) b7 b13|3.6|A dominant borrowing its 13th from the minor key it leads to.
9♭13|ninth flat thirteen|1 3 (5) b7 9 b13|4.2|Natural 9 with a dark 13. Its notes come from the fifth mode of melodic minor.
7♭9♭13|seventh flat nine flat thirteen|1 3 (5) b7 b9 b13|3.8|The complete minor-key dominant, straight out of harmonic minor.
7♯9♭13|seventh sharp nine flat thirteen|1 3 (5) b7 #9 b13|4|Crunchy and dark, a staple left-hand shape in modern jazz.
7♭9♯9|seventh flat nine sharp nine|1 3 (5) b7 b9 #9|5|Both altered 9ths wrapped around the root.
7♭9♯11|seventh flat nine sharp eleven|1 3 (5) b7 b9 #11|4.4|Holds a full major triad a tritone away from the root.
7♯9♯11|seventh sharp nine sharp eleven|1 3 (5) b7 #9 #11|4.6|A dominant with a minor triad a minor third up sitting inside it.
7♭5♭9|seventh flat five flat nine|1 3 b5 b7 b9|4|Swap the bass a tritone away and the same notes become a 7♯11 chord, with a natural 5th.
7♭5♯9|seventh flat five sharp nine|1 3 b5 b7 #9|4.2|An altered shape with both the 5th and 9th bent.
7♯5♭9|seventh sharp five flat nine|1 3 #5 b7 b9|3.8|Its upper notes form a half-diminished chord. Smooth into minor.
7♯5♯9|seventh sharp five sharp nine|1 3 #5 b7 #9|3.8|What most players reach for when a chart just says “alt”.
13♭9|thirteenth flat nine|1 3 (5) b7 b9 13|3.6|A major triad a major sixth up, sitting over the dominant. Half bright, half dark.
13♯9|thirteenth sharp nine|1 3 (5) b7 #9 13|4.2|Bright 13 with a blue 9.
13♭9♯11|thirteenth flat nine sharp eleven|1 3 (5) b7 b9 #11 13|5|From the half-whole diminished scale, dense but symmetrical.
7alt|altered dominant|1 3 b7 b9 #9 b5 #5|4.4|Every possible alteration at once: the seventh mode of melodic minor.`],
['Fourths, fifths and clusters','Harmony that is not stacked in thirds.',`
!Quartal triad|three notes in fourths|1 4 b7|2|v:0 5 10|Two perfect fourths. No 3rd, so no major or minor.
!Quartal tetrad|four notes in fourths|1 4 b7 b3|2|v:0 5 10 15|Three fourths. The left-hand sound of McCoy Tyner.
!Quartal pentad|five notes in fourths|1 4 b7 b3 b6|2|v:0 5 10 15 20|Four fourths: a pentatonic scale spread out as one chord.
!Quintal triad|three notes in fifths|1 5 9|2|v:0 7 14|Two perfect fifths. Wide, bell-like, very consonant.
!Quintal tetrad|four notes in fifths|1 5 9 13|2|v:0 7 14 21|The open strings of a violin, stacked from the bottom.
!Quintal pentad|five notes in fifths|1 5 9 13 3|2|v:0 7 14 21 28|Five neighbours on the circle of fifths, sounding together.
!Chromatic cluster of 3|three neighbouring half steps|1 b2 2|1|v:0 1 2|Three neighbouring keys. Texture more than harmony.
!Chromatic cluster of 4|four neighbouring half steps|1 b2 2 b3|1|v:0 1 2 3|Four keys side by side. Henry Cowell made clusters famous in the 1910s, playing his widest ones with a whole forearm.
!Chromatic cluster of 5|five neighbouring half steps|1 b2 2 b3 3|1|v:0 1 2 3 4|Dense enough to work as coloured noise.
!Whole-tone cluster|three neighbouring whole steps|1 2 3|1.4|v:0 2 4|Softer than a chromatic cluster because nothing is a half step apart.
!Diatonic cluster|five notes of a major scale side by side|1 2 3 4 5|1.4|v:0 2 4 5 7|A five-finger position played all at once.
!Whole-tone chord|all six notes of a whole-tone scale|1 2 3 #4 #5 b7|3|v:0 4 8 14 18 22|Two augmented triads a whole step apart. No fifths anywhere, so no home.
!Diminished scale chord|all eight octatonic notes|1 b9 #9 3 #11 5 13 b7|3|v:0 4 7 10 13 15 18 21|Two diminished 7ths stacked. Only three versions exist.
!All twelve notes|the full chromatic aggregate|1 b2 2 b3 3 4 #4 5 b6 6 b7 7|0|v:0 7 14 21 28 35 6 13 20 27 34 41|Every pitch class at once. Spread out here as a stack of fifths.`],
['Famous chords','Chords known by a name, a piece or a composer.',`
!So What chord|modal jazz voicing|1 4 b7 b3 5|4.2|v:0 5 10 15 19|Three fourths and a major third, from Bill Evans’s part on So What by Miles Davis (1959).
!Kenny Barron voicing|minor eleventh in two hands|1 5 9 b3 b7 11|4.2|v:0 7 14 15 22 29|A stack of two fifths in each hand, with only a half step between the hands.
!Tristan chord|from Wagner’s Tristan und Isolde|1 #4 #6 #9|4.4|v:0 6 10 15|The opening of Tristan und Isolde. It sounds like a half-diminished 7th but refuses to resolve like one.
!Mystic chord|Scriabin’s Prometheus chord|1 #11 b7 3 13 9|3.4|v:0 6 10 16 21 26|Scriabin built Prometheus (1910) on this. He also wrote a part for coloured light into the score.
!Petrushka chord|C major against F♯ major, transposable|1 3 5 #1 #4 #6|4|v:0 4 7 13 18 22|Two major triads a tritone apart, from Stravinsky’s Petrushka (1911).
!Augurs chord|from The Rite of Spring|1 3 5 7 #9 #11 13|4|v:0 4 7 12 15 18 21 23|A dominant 7th stamped on top of the major triad a half step above its root. Stravinsky, 1913.
!Elektra chord|from Strauss’s Elektra|1 5 13 b9 3|4.2|v:0 7 9 13 16|Two keys at once, from Strauss’s Elektra (1909).
!Farben chord|Schoenberg’s “Colours” chord|1 #5 7 3 13|4.2|v:0 8 11 16 21|From Farben (“Colours”), Op. 16 No. 3, where the chord barely moves and the instruments change instead.
!Viennese trichord|tritone plus fourth|1 #4 7|3|v:0 6 11|A tritone with a perfect fourth on top. Named after Schoenberg, Berg and Webern, the Second Viennese School.
!Dream chord|La Monte Young|1 4 #4 5|3.6|v:0 5 6 7|Four tones that La Monte Young holds for very long spans, in Trio for Strings (1958) and The Four Dreams of China (1962).
!Hexatonic chord|Ode-to-Napoleon hexachord|1 b9 3 4 #5 13|4.4|v:0 4 8 13 17 21|Two augmented triads a half step apart. Schoenberg used it in Ode to Napoleon.
!Chopin chord|dominant with 13 in place of 5|1 b7 3 13|4.3|v:0 10 16 21|A dominant 7th whose 5th is replaced by the 13th. Chopin used it at cadences, with a major or a minor 13th.
!Italian sixth|augmented sixth, three notes|1 3 #6|4|v:0 4 10|The outer notes push apart into an octave on the dominant.
!French sixth|augmented sixth with a 2nd inside|1 3 #4 #6|4|v:0 4 6 10|An Italian sixth plus one note. The same keys as a 7♭5 chord.
!German sixth|augmented sixth with a fifth|1 3 5 #6|4|v:0 4 7 10|The same keys as a dominant 7th, but it resolves outward to the dominant. Composers use the double meaning to change key.
!Neapolitan sixth|♭II in first inversion|1 3 5|9|v:4 7 12|A major triad on the lowered second degree with its 3rd in the bass. It sets up the dominant, most often in minor keys.`]
];
const TYPES=[],FAM=LIB.map(([name,about,txt])=>{
  const items=txt.trim().split('\n').map(line=>{
    const p=line.split('|'),solo=p[0][0]==='!',v=p[4].startsWith('v:')?p[4].slice(2).split(' ').map(Number):null;
    const t={id:TYPES.length,fam:name,sym:p[0].replace('!',''),solo,name:p[1],alts:p[2].split(';').map(f=>f.split(' ').map(x=>({t:x.replace(/[()]/g,''),opt:x[0]==='('}))),rank:+p[3],v,blurb:p.slice(v?5:4).join('|')};
    TYPES.push(t);return t});
  return{name,about,items};
});
const byName=n=>TYPES.find(t=>t.name===n&&t.fam!=='Intervals'), bySym=(s,fam)=>TYPES.find(t=>t.sym===s&&!t.solo&&t.fam!=='Intervals'&&(!fam||t.fam===fam));
const toksOf=t=>t.alts[0].map(x=>x.t);

const MAP=new Map(); // root-relative pitch-class mask -> readings
for(const type of TYPES)for(const alt of type.alts){
  const req=alt.filter(x=>!x.opt),opt=alt.filter(x=>x.opt);
  for(let k=0;k<1<<opt.length;k++){
    const omit=opt.filter((_,i)=>k>>i&1).map(x=>x.t),toks=alt.filter(x=>!omit.includes(x.t)).map(x=>x.t);
    const m=maskOf(toks.map(t=>deg(t).pc));
    if(!MAP.has(m))MAP.set(m,[]);
    if(!MAP.get(m).some(e=>e.type===type&&e.omit.length<=omit.length))MAP.get(m).push({type,omit,toks});
  }
}

// --- scales -----------------------------------------------------------------------------------
const SCALES=`Major (Ionian)|1 2 3 4 5 6 7
Dorian|1 2 b3 4 5 6 b7
Mixolydian|1 2 3 4 5 6 b7
Lydian|1 2 3 #4 5 6 7
Natural minor (Aeolian)|1 2 b3 4 5 b6 b7
Phrygian|1 b2 b3 4 5 b6 b7
Locrian|1 b2 b3 4 b5 b6 b7
Melodic minor|1 2 b3 4 5 6 7
Harmonic minor|1 2 b3 4 5 b6 7
Lydian dominant|1 2 3 #4 5 6 b7
Altered|1 b2 #2 3 b5 #5 b7
Major pentatonic|1 2 3 5 6
Minor pentatonic|1 b3 4 5 b7
Blues|1 b3 4 b5 5 b7
Phrygian dominant|1 b2 3 4 5 b6 b7
Mixolydian ♭6|1 2 3 4 5 b6 b7
Locrian ♮2|1 2 b3 4 b5 b6 b7
Half-whole diminished|1 b2 #2 3 #4 5 6 b7
Whole-half diminished|1 2 b3 4 b5 b6 bb7 7
Whole tone|1 2 3 #4 #5 b7
Lydian augmented|1 2 3 #4 #5 6 7
Dorian ♭2|1 b2 b3 4 5 6 b7
Harmonic major|1 2 3 4 5 b6 7
Dorian ♯4|1 2 b3 #4 5 6 b7
Ionian ♯5|1 2 3 4 #5 6 7
Lydian ♯2|1 #2 3 #4 5 6 7
Locrian ♮6|1 b2 b3 4 b5 6 b7
Double harmonic|1 b2 3 4 5 b6 7
Augmented|1 #2 3 5 #5 7`.split('\n').map(l=>{const[n,f]=l.split('|'),toks=f.split(' ');return{name:n,toks,mask:maskOf(toks.map(t=>deg(t).pc))}});

// --- modes -------------------------------------------------------------------------------------
// The 72 melakarta are worked out from the system itself: six ways to choose the 2nd and 3rd, two 4ths, six ways to choose the 6th and 7th.
const MELA=()=>{const RG=['b2 bb3','b2 b3','b2 3','2 b3','2 3','#2 3'],DN=['b6 bb7','b6 b7','b6 7','6 b7','6 7','#6 7'],
  SAY={1:'The first of the 72, with every note as low as it can go.',8:'One of the great ragas of the south. It is not the same as the northern Todi.',15:'The scale beginners practise first.',22:'The southern match for Kafi.',26:'Major below, minor above.',29:'The southern match for the major scale.',45:'The southern match for Todi thaat.',56:'Named after the six-faced god Murugan.',57:'Borrowed into northern music too.',65:'Also called Kalyani, the southern match for Kalyan thaat.',72:'The last of the 72, with every note as high as it can go.'};
  return`Kanakangi,Ratnangi,Ganamurti,Vanaspati,Manavati,Tanarupi,Senavati,Hanumatodi,Dhenuka,Natakapriya,Kokilapriya,Rupavati,Gayakapriya,Vakulabharanam,Mayamalavagowla,Chakravakam,Suryakantam,Hatakambari,Jhankaradhvani,Natabhairavi,Kiravani,Kharaharapriya,Gourimanohari,Varunapriya,Mararanjani,Charukesi,Sarasangi,Harikambhoji,Shankarabharanam,Naganandini,Yagapriya,Ragavardhini,Gangeyabhushani,Vagadhishvari,Shulini,Chalanata,Salagam,Jalarnavam,Jhalavarali,Navanitam,Pavani,Raghupriya,Gavambhodi,Bhavapriya,Shubhapantuvarali,Shadvidhamargini,Suvarnangi,Divyamani,Dhavalambari,Namanarayani,Kamavardhini,Ramapriya,Gamanashrama,Vishvambari,Shamalangi,Shanmukhapriya,Simhendramadhyamam,Hemavati,Dharmavati,Nitimati,Kantamani,Rishabhapriya,Latangi,Vachaspati,Mechakalyani,Chitrambari,Sucharitra,Jyotisvarupini,Dhatuvardhani,Nasikabhushani,Kosalam,Rasikapriya`.split(',').map((n,i)=>{const rg=RG[(i%36)/6|0],dn=DN[i%6],f=`1 ${rg} ${i<36?'4':'#4'} 5 ${dn}`,t=f.split(' ').filter(x=>!/^\d$/.test(x)),rub=/bb|#2|#6/.test(rg+dn);
    return`${n}|${t.join(' ')}||Number ${i+1} of 72.${SAY[i+1]?' '+SAY[i+1]:''}${rub?' It contains a vivadi pair, two neighbouring notes that musicians handle with care.':''}|${f}`}).join('\n')};
// family | about | parent scale. Then one line per mode: name | notes that give it its colour | signature move, by degree | character
const MODAL=[
['Major','The seven modes of the major scale. From brightest to darkest: Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian, Locrian.','1 2 3 4 5 6 7',`
Ionian (major)||1 4 5 1|The major scale itself. Settled and bright, and the yardstick for every other mode.
Dorian|6|1 4 1|Minor with a bright 6th, so its IV chord is major. The sound of So What and a lot of funk.
Phrygian|b2|1 2 1|Minor with a half step sitting right above home. Dark and close, with a hint of flamenco.
Lydian|#4|1 2 1|Major with a raised 4th. The brightest of the seven, floating and wide-eyed. Film scores love it.
Mixolydian|b7|1 7 1|Major with a lowered 7th. Blues, rock and folk use it constantly. The verse of Norwegian Wood is a well-known example.
Aeolian (natural minor)|b6|1 6 7 1|The natural minor scale. The lowered 6th is what makes it sadder than Dorian.
Locrian|b2 b5|1 2 1|The only one of the seven whose home chord is diminished, so home never quite feels stable.`],
['Melodic minor','Minor with a major 6th and 7th, used the same way up and down. The main source of modern jazz colours.','1 2 b3 4 5 6 7',`
Melodic minor|6 7|1 4 5 1|Minor at the bottom, major at the top. Smooth and slightly mysterious.
Dorian ♭2|b2 6|1 2 1|Phrygian with a bright 6th. A natural fit for 7sus♭9 chords.
Lydian augmented|#4 #5|1 2 1|Lydian with the 5th raised too. The scale behind maj7♯5.
Lydian dominant|#4 b7|1 2 1|A dominant scale with a raised 4th. The Simpsons theme opens in it.
Mixolydian ♭6|b6|1 4 1|Major below, minor above. The major home chord with a minor iv is instantly bittersweet.
Locrian ♮2|2 b5|1 4 1|Locrian with a normal 2nd, which makes it much easier to use over half-diminished chords.
Altered|b2 b4 b5 b6|1 2 1|Every tension bent. Improvisers play it over a 7alt chord that is about to resolve down a fifth. Its ♭4 sounds as a major 3rd.`],
['Harmonic minor','Natural minor with a raised 7th, which leaves a dramatic gap of three half steps near the top.','1 2 b3 4 5 b6 7',`
Harmonic minor|b6 7|1 4 5 1|The raised 7th turns v into a real dominant. This is where classical minor-key harmony gets its pull.
Locrian ♮6|6 b5|1 2 1|Locrian softened by a major 6th. Mostly heard passing over the ii chord in a minor key.
Ionian ♯5|#5|1 4 1|A major scale whose 5th has been pushed up. Restless, always leaning toward its 6th.
Dorian ♯4|#4|1 2 1|Dorian with a raised 4th. Common in klezmer and Romanian folk music.
Phrygian dominant|b2 3|1 2 1|Phrygian with a major 3rd. The home chord and the ♭II a half step above it are the heart of flamenco.
Lydian ♯2|#2 #4|1 3 1|Lydian with a raised 2nd, so major and minor 3rd both seem to be present.
Ultralocrian|b4 bb7|1 2 1|The darkest of this family. Its 7th chord is fully diminished.`],
['Harmonic major','A major scale with a lowered 6th: a bright scale with one shadow in it.','1 2 3 4 5 b6 7',`
Harmonic major|b6|1 4 1|Major with a minor iv built in. A favourite borrowed colour of the Romantic composers.
Dorian ♭5|b5|1 4 1|Dorian with a lowered 5th, sitting between minor and diminished.
Phrygian ♭4|b4|1 6 1|Its ♭4 sounds as a major 3rd, so both kinds of 3rd are available over the root.
Lydian ♭3|b3 #4|1 2 1|Melodic minor with a raised 4th. Dark home, bright surroundings.
Mixolydian ♭2|b2|1 4 1|A dominant scale with a ♭9 and a natural 13, made for 13♭9 chords.
Lydian augmented ♯2|#2 #5|1 3 1|Raised 2nd, 4th and 5th. Very bright and hard to pin down.
Locrian ♭♭7|bb7|1 2 1|Locrian with its 7th lowered again, so the home chord becomes a diminished 7th.`],
['Double harmonic','Two gaps of three half steps. Found in music from the Balkans to India.','1 b2 3 4 5 b6 7',`
Double harmonic|b2 b6|1 2 1|Also called the Byzantine scale. The melody of Misirlou is usually played in it.
Lydian ♯2 ♯6|#2 #6|1 7 1|Three raised notes, each squeezed up against the note above it.
Ultraphrygian|b4 bb7|1 6 1|Phrygian with its 4th and 7th lowered further. Rare and very dark.
Hungarian minor|#4 7|1 5 1|Harmonic minor with a raised 4th. Liszt used it often in his Hungarian Rhapsodies, which borrow the sound of Romani bands.
Oriental|b2 b5|1 4 1|An older Western label for this mode. A dominant sound with both the 2nd and 5th lowered.
Ionian ♯2 ♯5|#2 #5|1 3 1|An augmented home chord with a raised 2nd leaning into its 3rd.
Locrian ♭♭3 ♭♭7|bb3 bb7|1 2 1|The rarest corner of the seven-note modes, with three notes crowded at the bottom.`],
['Symmetrical','Scales that repeat the same step pattern, so several notes can claim to be home.',null,`
Whole tone|#4 #5||Six equal whole steps. Only two different versions exist, and neither has a home. Debussy’s fog.|1 2 3 #4 #5 b7
Half-whole diminished|b2 #2||Half step, whole step, repeated. Used over dominant chords with a ♭9. Only three versions exist.|1 b2 #2 3 #4 5 6 b7
Whole-half diminished|b5 bb7||Whole step, half step, repeated. Used over diminished 7th chords.|1 2 b3 4 b5 b6 bb7 7
Augmented|#2 #5||Two augmented triads a half step apart. Contains three major and three minor triads.|1 #2 3 5 #5 7
Augmented, half step first|b2 #5||The same scale started one note later.|1 b2 3 4 #5 6`],
['Pentatonic and blues','Five notes with no half steps, so it is hard to play a wrong one, plus the blues scale.',null,`
Major pentatonic|||The major scale without its 4th and 7th. Found in folk music around the world.|1 2 3 5 6
Suspended pentatonic|2 4||Second mode of the major pentatonic. No 3rd, so it hovers.|1 2 4 5 b7
Man gong pentatonic|b3 b6||Third mode. The only one of the five without a perfect 5th above its root.|1 b3 4 b6 b7
Ritusen pentatonic|4 6||Fourth mode. No 3rd and no 7th. Open and folky.|1 2 4 5 6
Minor pentatonic|b3 b7||Fifth mode, and often the first scale a guitarist learns.|1 b3 4 5 b7
Blues|b5||The minor pentatonic plus the ♭5, the blue note.|1 b3 4 b5 5 b7`],
['Neapolitan minor','Harmonic minor with a lowered 2nd, plus the six modes that grow out of it.','1 b2 b3 4 5 b6 7',`
Neapolitan minor|b2 7|1 2 1|A half step above home and a half step below it, so the tonic is squeezed from both sides.
Lydian ♯6|#4 #6|1 2 1|Lydian with its 6th pushed up against the 7th.
Mixolydian ♯5|#5 b7|1 4 1|A dominant scale with a raised 5th.
Aeolian ♯4|#4 b6|1 2 1|Natural minor with a raised 4th. Many books list it as the “Gypsy” scale, a label often seen as offensive today.
Locrian dominant|3 b5|1 2 1|Locrian with a major 3rd.
Ionian ♯2|#2|1 4 1|A major scale whose 2nd has been raised.
Ultralocrian ♭♭3|bb3 bb7|1 2 1|Three notes crowd the root from above. Very rare.`],
['Neapolitan major','Melodic minor with a lowered 2nd: a whole-tone scale with one extra note.','1 b2 b3 4 5 6 7',`
Neapolitan major|b2 6|1 2 1|Dark at the bottom, bright at the top. Despite the name, its 3rd is minor.
Leading whole tone|#5 #6|1 2 1|A whole-tone scale plus a major 7th that leads home.
Lydian augmented dominant|#5 b7|1 2 1|Lydian dominant with a raised 5th.
Lydian dominant ♭6|#4 b6|1 2 1|Made for a 9♯11 chord with a ♭13. Also called Lydian minor.
Major Locrian|3 b5|1 4 1|Major below, Locrian above. The first four notes give no hint of what is coming.
Half-diminished ♭4|2 b4|1 4 1|The altered scale with a normal 2nd.
Altered ♭♭3|bb3|1 2 1|The altered scale with its 3rd lowered again.`],
['Composers’ scales','Unusual scales tied to a composer or invented on paper.',null,`
Hungarian major|#2 #4||The half-whole diminished scale with its ♭2 left out.|1 #2 3 #4 5 6 b7
Romanian major|b2 #4||The half-whole diminished scale with its ♯2 left out.|1 b2 3 #4 5 6 b7
Enigmatic|b2 #5 #6||Published as a puzzle in 1888. Verdi built an Ave Maria on it. Coming down, its 4th is natural instead of raised.|1 b2 3 #4 #5 #6 7
Prometheus|#4 b7||Scriabin’s mystic chord, laid out as a scale.|1 2 3 #4 6 b7
Petrushka|b2 #4||Two major triads a tritone apart, as in Stravinsky’s Petrushka. Also called the tritone scale.|1 b2 3 #4 5 b7
Tcherepnin|b3 3 6||A nine-note scale named after Alexander Tcherepnin. It has the same notes as Messiaen’s mode 3 from a different start.|1 b2 b3 3 4 5 b6 6 7
Chromatic|||All twelve notes.|1 b2 2 b3 3 4 #4 5 b6 6 b7 7`],
['Messiaen’s modes','Olivier Messiaen’s seven modes of limited transposition. Each one repeats inside the octave, so it runs out of new keys before twelve.',null,`
Messiaen mode 1|#4 #5||The whole-tone scale. Only 2 versions exist.|1 2 3 #4 #5 b7
Messiaen mode 2|b2 b3||Half step, whole step, repeated. Only 3 versions exist.|1 b2 b3 3 #4 5 6 b7
Messiaen mode 3|b3 3 #4||Whole step, half step, half step, three times over. Only 4 versions exist.|1 2 b3 3 #4 5 b6 b7 7
Messiaen mode 4|b2 #4||The same four-note cell on both sides of the octave. 6 versions exist.|1 b2 2 4 #4 5 b6 7
Messiaen mode 5|b2 #4||Mode 4 with two notes removed. 6 versions exist.|1 b2 4 #4 5 7
Messiaen mode 6|#4 #5 #6||Two whole steps, two half steps, repeated. 6 versions exist.|1 2 3 4 #4 #5 #6 7
Messiaen mode 7|b2 b3 #4||Ten of the twelve notes. 6 versions exist.|1 b2 2 b3 4 #4 5 b6 6 7`],
['Japanese','Five-note scales from Japanese music. Many are Western names for koto tunings, and books disagree on which note counts as home.',null,`
Hirajoshi|b3 b6||A koto tuning that rock and jazz guitarists took up as a scale. This is the most common version. Other books start the same five notes elsewhere, which gives Miyako-bushi, Iwato and Burrows’s version.|1 2 b3 5 b6
Miyako-bushi (In)|b2 b6||Dark and still, heard in koto and shamisen music. Often called the In scale. Sakura Sakura uses it.|1 b2 4 5 b6
Insen|b2 b7||Miyako-bushi with a ♭7 in place of the ♭6. No 3rd, so it hovers.|1 b2 4 5 b7
Iwato|b2 b5||Locrian without its 3rd and 6th. The most unsettled of the group.|1 b2 4 b5 b7
Kumoi|b3 6||A minor 3rd with a bright 6th. The name is also used for other tunings.|1 2 b3 5 6
Yo|4 6||The bright partner of the In scale, common in folk songs. No half steps.|1 2 4 5 6
Ryukyu|4 7||The sound of Okinawa: a major chord with a 4th and a 7th leaning into it.|1 3 4 5 7
Burrows’s Hirajoshi|#4 7||The version of Hirajoshi in some Western books, with a Lydian flavour.|1 3 #4 5 7
Yonanuki major|||The name means “without the 4th and 7th”. It has the notes of the major pentatonic.|1 2 3 5 6
Yonanuki minor|b3 b6||Natural minor without its 4th and 7th. It has the same notes as Hirajoshi.|1 2 b3 5 b6`],
['Chinese and Indonesian','The five Chinese modes fit a piano well. Gamelan does not: each set has its own tuning, so those three are only the nearest piano notes.',null,`
Gong|3||First of the five Chinese modes. It has the notes of the major pentatonic.|1 2 3 5 6
Shang|2 4||Second Chinese mode. No 3rd, so it is neither major nor minor.|1 2 4 5 b7
Jue|b3 b6||Third Chinese mode, and the only one without a perfect 5th above home.|1 b3 4 b6 b7
Zhi|4 6||Fourth Chinese mode. Open and bright without a 3rd.|1 2 4 5 6
Yu|b3 b7||Fifth Chinese mode. It has the notes of the minor pentatonic.|1 b3 4 5 b7
Pelog|b2 b3||Rough piano match for five notes of the seven-note pelog tuning of Java and Bali. Real pelog falls between the keys.|1 b2 b3 5 b6
Slendro|2 4||Rough piano match for slendro, which splits the octave into five nearly equal steps.|1 2 4 5 b7
Degung|4 7||Rough piano match for a West Javanese gamelan tuning. Close to the Ryukyu scale.|1 3 4 5 7`],
['Ethiopian','The four main qenet of the Ethiopian highlands, with major and minor forms. Traditional players tune them a little differently from a piano.',null,`
Tizita major|||Its name means memory or longing. It has the notes of the major pentatonic.|1 2 3 5 6
Tizita minor|b3 b6||The darker tizita, central to Ethio-jazz. It has the same notes as Hirajoshi.|1 2 b3 5 b6
Bati major|4 7||Two half steps leaning into a major chord.|1 3 4 5 7
Bati minor|b3 b7||The notes of the minor pentatonic.|1 b3 4 5 b7
Ambassel|b2 b6||Used for songs with historical themes. It has the same notes as Miyako-bushi.|1 b2 4 5 b6
Anchihoye|b2 #4 6||No 3rd and no perfect 5th. The least Western-sounding of the four.|1 b2 4 #4 6`],
['Middle East and Eastern Europe','Maqam names for scales that work on a piano, plus a few regional ones. Maqamat such as Rast, Bayati and Saba need notes between the keys, so they are not here.',null,`
Hijaz|b2 3||The gap between ♭2 and 3 is its signature. Singers and oud players narrow that gap slightly, which a piano cannot do.|1 b2 3 4 5 b6 b7
Hijaz Kar|b2 7||Hijaz at both ends of the octave.|1 b2 3 4 5 b6 7
Nikriz|#4||Minor with a raised 4th.|1 2 b3 #4 5 6 b7
Nawa Athar|#4 7||Nikriz below, Hijaz above.|1 2 b3 #4 5 b6 7
Athar Kurd|b2 #4||Kurd with a raised 4th and a major 7th.|1 b2 b3 #4 5 b6 7
Kurd|b2||The notes of Phrygian.|1 b2 b3 4 5 b6 b7
Nahawand|b6 7||The notes of harmonic minor. Players often lower the 7th as well.|1 2 b3 4 5 b6 7
Ajam|||The notes of the major scale.|1 2 3 4 5 6 7
Persian|b2 b5||A Western textbook name. It is not one of the dastgah systems of real Persian music.|1 b2 3 4 b5 b6 7
Algerian|#4 7||Harmonic minor with a raised 4th added beside the normal one.|1 2 b3 4 #4 5 b6 7
Istrian|b4 b5||Rough piano match for a folk scale from Istria, in the northern Adriatic. The six notes fit inside a 5th.|1 b2 b3 b4 b5 5`],
['North Indian thaats','The ten parent scales V. N. Bhatkhande used to sort Hindustani ragas. A thaat is only a set of notes for classifying. A raga adds its own phrases, order and ornaments.',null,`
Bilawal|||All natural notes, the same as the major scale.|1 2 3 4 5 6 7
Kalyan|#4||The same notes as Lydian. Home of Yaman, an evening raga many students learn early.|1 2 3 #4 5 6 7
Khamaj|b7||The same notes as Mixolydian. Common in light classical songs.|1 2 3 4 5 6 b7
Kafi|b3 b7||The same notes as Dorian.|1 2 b3 4 5 6 b7
Asavari|b3 b6 b7||The same notes as natural minor.|1 2 b3 4 5 b6 b7
Bhairavi|b2||The same notes as Phrygian. Concerts often end in raga Bhairavi.|1 b2 b3 4 5 b6 b7
Bhairav|b2 b6||The same notes as the double harmonic scale. Tied to the early morning.|1 b2 3 4 5 b6 7
Purvi|b2 #4 b6||Bhairav with a raised 4th. Tied to sunset.|1 b2 3 #4 5 b6 7
Marwa|b2 #4||Lydian with a lowered 2nd. Raga Marwa itself leaves out the 5th, so home feels far away.|1 b2 3 #4 5 6 7
Todi|b2 b3 #4||Lowered 2nd, 3rd and 6th against a raised 4th. Raga Todi is for the late morning.|1 b2 b3 #4 5 b6 7`],
['North Indian ragas','The notes of some well-known Hindustani ragas. A raga is more than its notes: it also has set phrases, ornaments, and often different ways up and down.',null,`
Bhupali|||Five notes, the same as the major pentatonic. Often one of the first ragas taught.|1 2 3 5 6
Durga|4 6||Bright and open, with no 3rd or 7th.|1 2 4 5 6
Megh|2 4||The raga of clouds and the rainy season.|1 2 4 5 b7
Malkauns|b3 b6||A deep late-night raga with no 2nd and no 5th.|1 b3 4 b6 b7
Shivaranjani|b3||Bhupali with a lowered 3rd. Plaintive, and popular in film songs.|1 2 b3 5 6
Kalavati|b7||A major chord with a 6th and a ♭7. It came from Carnatic music.|1 3 5 6 b7
Hindol|#4 7||No 2nd and no 5th, with a bright raised 4th.|1 3 #4 6 7
Gunakri|b2 b6||Dark and bare, from the Bhairav family.|1 b2 4 5 b6
Bairagi|b2 b7||Created by Ravi Shankar in 1949. It has the same notes as Insen.|1 b2 4 5 b7
Vibhas|b2 3 b6||A major chord with a half step above its root and another above its 5th. For the dawn.|1 b2 3 5 b6
Bhupali Todi|b2 b3 b6||Bhupali with its 2nd, 3rd and 6th all lowered.|1 b2 b3 5 b6
Chandrakauns|b6 7||Malkauns with a raised 7th that pulls hard towards home.|1 b3 4 b6 7
Jog|b3 3||Uses both 3rds: major going up, minor coming down.|1 b3 3 4 5 b7
Ahir Bhairav|b2 b7||Bhairav below, Kafi above. A morning raga.|1 b2 3 4 5 6 b7
Nat Bhairav|b6||The notes of harmonic major.|1 2 3 4 5 b6 7
Madhuvanti|b3 #4||Melodic minor with a raised 4th. Sweet and modern.|1 2 b3 #4 5 6 7
Lalit|b2 4 #4||Both 4ths side by side and no 5th. For the time just before dawn.|1 b2 3 4 #4 b6 7`],
['South Indian (Carnatic)','All 72 melakarta, the parent scales of Carnatic music. They cover every way to keep Sa and Pa and choose one of each other note. 1 to 36 have a natural 4th, 37 to 72 a raised one.',null,`
@MELA`],
['Bebop','A seven-note scale plus one passing note. With eight notes, a steady run of eighth notes keeps landing on the chord tones.',null,`
Bebop dominant|b7 7||Mixolydian with a major 7th added on the way back to the root. The most used of the family, for 7th chords and the ii chord before them.|1 2 3 4 5 6 b7 7
Bebop major|#5||The major scale with a passing note between the 5th and 6th. For maj7 and 6 chords.|1 2 3 4 5 #5 6 7
Bebop Dorian|b3 3||Dorian with a major 3rd slipped in. For m7 chords. It has the same notes as bebop dominant a 4th above.|1 2 b3 3 4 5 6 b7
Bebop Dorian ♮7|b7 7||The other minor bebop scale: Dorian with a major 7th added at the top.|1 2 b3 4 5 6 b7 7
Bebop melodic minor|b3 #5||Melodic minor with a passing note between the 5th and 6th. For m6 and m(maj7) chords.|1 2 b3 4 5 #5 6 7
Bebop harmonic minor|b7 7||Harmonic minor with the ♭7 kept as well. It has the same notes as bebop major a minor 3rd above.|1 2 b3 4 5 b6 b7 7
Bebop Locrian|b5 5||Locrian with a natural 5th as a passing note. For m7♭5 chords.|1 b2 b3 4 b5 5 b6 b7
Bebop Phrygian dominant|b2 3 7||Phrygian dominant with a major 7th added. For a 7♭9 chord that resolves to minor.|1 b2 3 4 5 b6 b7 7
Spanish Phrygian|b2 b3 3||Phrygian with the major 3rd added, so both 3rds are there. A flamenco sound that works like a bebop scale.|1 b2 b3 3 4 5 b6 b7`],
['Barry Harris','The four scales the pianist Barry Harris taught. In each one, every other note spells a home chord, and the notes in between spell a diminished 7th. Play them as chords and home and tension take turns.',null,`
Major sixth diminished|b6||A 6 chord and a diminished 7th a whole step above its root, taking turns. It has the same notes as bebop major.|1 2 3 4 5 b6 6 7
Minor sixth diminished|b3 b6||A m6 chord and the same diminished 7th, taking turns. It has the same notes as bebop melodic minor.|1 2 b3 4 5 b6 6 7
Seventh diminished|b6 b7||A 7th chord and a diminished 7th, taking turns.|1 2 3 4 5 b6 b7 7
Seventh flat five diminished|b5 b6 b7||A 7♭5 chord and a diminished 7th, taking turns. It has the same notes as Messiaen’s mode 6.|1 2 3 4 b5 b6 b7 7`],
['Blues','The blues scale and its relatives. On a real blues, singers and horn players also bend between these notes.',null,`
Minor blues|b3 b5||The minor pentatonic plus the ♭5. When people say “the blues scale”, they usually mean this one.|1 b3 4 b5 5 b7
Major blues|b3||The major pentatonic plus a ♭3. It has the same notes as the minor blues scale a minor 3rd lower.|1 2 b3 3 5 6
Mixed blues|b3 3 b5||Major and minor blues joined together. Nine notes for a 7th chord, bluesy and jazzy at once.|1 2 b3 3 4 b5 5 6 b7
Dorian blues|b5 6||Dorian plus the blue note. For minor blues tunes and m7 chords.|1 2 b3 4 b5 5 6 b7
Blues with a major 3rd|b3 3||The minor pentatonic plus a major 3rd, so the melody can slide from ♭3 to 3.|1 b3 3 4 5 b7
Blues with a major 7th|b5 7||The blues scale with its ♭7 raised. For m(maj7) chords.|1 b3 4 b5 5 7`],
['Jazz pentatonics','Five notes that outline a chord with wide gaps, which sounds more open than running a full scale. Many players move them to a different root to reach the tensions.',null,`
Dominant pentatonic|b7||The five notes of a 9th chord.|1 2 3 5 b7
Minor 6 pentatonic|6||The minor pentatonic with a 6th in place of the ♭7. For m6 chords. Over a 7alt chord, start it a half step above the root.|1 b3 4 5 6
Dorian pentatonic|b3 6||The major pentatonic with a ♭3. For m6 and m7 chords.|1 2 b3 5 6
Lydian pentatonic|#4 7||For maj7♯11 chords. Some books use 1 2 3 ♯4 6 instead.|1 3 #4 5 7
Ionian pentatonic|7||A maj7 chord with a 6th. Bright and settled.|1 3 5 6 7
Locrian pentatonic|b5 b7||For m7♭5 chords. Over a 7alt chord, start it on the ♭7.|1 b3 4 b5 b7
Minor major 7 pentatonic|b3 7||The minor pentatonic with a raised 7th. For m(maj7) chords.|1 b3 4 5 7
Phrygian pentatonic|b2 b7||For 7sus♭9 chords. It has the same notes as Insen.|1 b2 4 5 b7
Major ♭6 pentatonic|b6||The major pentatonic with a lowered 6th. Over a 7alt chord, start it on the ♭6.|1 2 3 5 b6
Major ♭2 pentatonic|b2||The major pentatonic with a lowered 2nd. For 13♭9 chords, with the ♭7 left to the pianist.|1 b2 3 5 6
Dominant ♭9 pentatonic|b2 b7||The five notes of a 7♭9 chord.|1 b2 3 5 b7
Dominant ♯11 pentatonic|#4 b7||For 7♯11 chords, such as a tritone substitute.|1 2 3 #4 b7
Dominant ♭13 pentatonic|b6 b7||Major 3rd below, dark ♭13 above. For 9♭13 chords.|1 2 3 b6 b7
Altered pentatonic|b2 b3 b5||The altered notes without the 3rd. For 7alt chords, with the 3rd left to the pianist.|1 b2 b3 b5 b7`],
['Triad pairs','Six notes made of two triads that share no note. Players jump between the two shapes, which gives angular modern lines. Two everyday six-note scales close the list.',null,`
Lydian triad pair|#4||Major triads on 1 and 2, such as C and D over C. For maj7♯11 or a 7♯11 chord.|1 2 3 #4 5 6
Mixolydian triad pair|b7||Major triads on 1 and ♭7, such as C and B♭ over C. For 9th and 13th chords and sus sounds.|1 2 3 4 5 b7
Dorian triad pair|b3 6||Major triads on ♭3 and 4, such as E♭ and F over C minor. For m7 chords.|1 b3 4 5 6 b7
Altered triad pair|b2 b5 b6||Major triads on ♭5 and ♭6, such as G♭ and A♭ over C7. All tension, for 7alt chords.|1 b2 b3 b5 b6 b7
Tritone triad pair|b2 #4||Major triads on 1 and ♯4, such as C and F♯. For 7♭9♯11 chords. Classical writers call it the Petrushka chord.|1 b2 3 #4 5 b7
Phrygian triad pair|b2 b6||Major triads on 1 and ♭2, such as C and D♭. For a dark 7♭9 or a flamenco sound.|1 b2 3 4 5 b6
Minor triad pair|#4 7||Minor triads on 6 and 7, such as A minor and B minor over C. A floating Lydian sound for maj7 chords.|1 2 3 #4 6 7
Augmented triad pair|#2 #5||Augmented triads on 1 and 7, a half step apart. The augmented scale, for maj7 and maj7♯5 chords.|1 #2 3 5 #5 7
Major hexatonic|||The major scale without its 7th.|1 2 3 4 5 6
Minor hexatonic|b3 b7||Natural minor without its 6th, so it fits both Dorian and Aeolian.|1 2 b3 4 5 b7`]
].map(([name,about,parent,txt])=>{const P=parent&&parent.split(' ').map(t=>deg(t).semi);
  return{name,about,modes:txt.replace('@MELA',MELA).trim().split('\n').map((l,i)=>{const[n,c,v,blurb,own]=l.split('|');
    const toks=own?own.split(' '):P.map((_,j)=>{const a=mod(mod(P[(i+j)%7]-P[i])-LPC[j]+6)-6;return(a<0?'b'.repeat(-a):'#'.repeat(a))+(j+1)});
    return{name:n,sig:c?c.split(' '):[],move:v?v.split(' ').map(x=>x-1):[],blurb,toks,parent:!own,seven:toks.map(t=>deg(t).step).join()==='0,1,2,3,4,5,6',mask:maskOf(toks.map(t=>deg(t).pc))}})}});
// The keyboard can name all of these too. twin: another entry already has these notes. rare: named when played, but left out of "Scales that fit over it".
MODAL.forEach((f,i)=>f.modes.forEach(m=>{f.group=/^(Bebop|Barry Harris|Blues|Jazz pent|Triad pairs)/.test(f.name)?1:i>10?2:0;const old=SCALES.findIndex(s=>s.mask===m.mask);
  if(i<7&&old>=0){m.sid=old;return}
  m.sid=SCALES.push({name:m.name.replace(/ \(In\)/,''),toks:m.toks,mask:m.mask,...(i>6&&{late:true}),...(f.name==='Triad pairs'&&{soft:true}),...((old>=0||m.toks.length>11)&&{twin:true}),...((/^South/.test(f.name)||m.toks.length>8)&&{rare:true})})-1}));
const AKA={'Mixolydian ♭6':'Aeolian dominant','Lydian dominant':'Acoustic scale, overtone scale','Altered':'Super Locrian, diminished whole tone','Lydian ♭3':'Lydian diminished','Dorian ♭5':'Locrian ♮2 ♮6','Mixed blues':'Composite blues, mixo-blues','Bebop Phrygian dominant':'Altered bebop','Seventh flat five diminished':'Bebop whole tone','Lydian triad pair':'Lydian hexatonic','Dorian triad pair':'Dorian hexatonic','Mixolydian triad pair':'Mixolydian hexatonic','Altered pentatonic':'Super Locrian pentatonic','Dorian pentatonic':'Kumoi','Phrygian pentatonic':'Dorian ♭2 pentatonic','Melodic minor':'Jazz minor','Locrian ♮2':'Half-diminished scale','Dorian ♯4':'Ukrainian Dorian, Mi Sheberach','Phrygian dominant':'Freygish','Hungarian minor':'Double harmonic minor','Suspended pentatonic':'Egyptian scale','Half-whole diminished':'Octatonic scale','Whole-half diminished':'Octatonic scale','Kiravani':'Keeravani, Kirwani','Kamavardhini':'Pantuvarali','Purvi':'Poorvi','Marwa':'Marva','Bilawal':'Bilaval','Bhupali':'Bhoopali. Mohanam in the south','Malkauns':'Hindolam in the south','Megh':'Madhyamavati is its southern match','Durga':'Shuddha Saveri is its southern match','Bairagi':'Revati in the south','Gunakri':'Gunkali','Tizita major':'Tezeta','Miyako-bushi (In)':'In scale, Sakura pentatonic','Hirajoshi':'Hira-choshi'};
for(const f of MODAL)for(const m of f.modes)m.aka=AKA[m.name]||'';

// --- naming -----------------------------------------------------------------------------------
const lower=n=>n.replace(/^(Major|Natural|Melodic|Harmonic|Altered|Minor|Blues|Half|Whole|Double|Augmented|Bebop|Dominant|Leading|Enigmatic|Chromatic|Mixed|Seventh|Tritone)\b/,x=>x.toLowerCase());
function build(h){ // hint -> reading. k: t type, s slash, p polychord, c scale, n complement, x worked out from its parts
  const r=h.root;
  if(h.k==='t'){const t=TYPES[h.id],omit=h.omit||[],toks=t.alts[h.alt||0].map(x=>x.t).filter(x=>!omit.includes(x));return mk(h,r,toks,t,t.solo?null:t.sym,t.name,omit)}
  if(h.k==='s'){const t=TYPES[h.id];const c=mk(h,r,toksOf(t),t,t.sym,t.name,[]);c.foreign=h.bass;if(!h.sp)c.root=rootFor(r,c.toks,h.bass);c.rname=nm(c.root);return c}
  if(h.k==='p'){const a=TYPES[h.up],b=TYPES[h.id],B=mk(h,r,toksOf(b),b,b.sym,b.name,[]),A=mk(h,h.r2,toksOf(a),a,a.sym,a.name,[]);B.over=A;return B}
  if(h.k==='c'){const s=SCALES[h.id],low=lower(s.name);const c=mk(h,r,s.toks,null,' '+low,low+' scale',[]);c.scale=s;return c}
  if(h.k==='i'){const c=mk(h,r,['1',h.t],TWINT,null,h.q,[]);c.twin=h.q;return c}
  if(h.k==='x'){return mk(h,r,h.toks,null,h.sym,h.name,h.omit||[])}
}
function mk(h,rootPc,toks,type,suffix,name,omit){
  const root=h.sp?parse(h.sp):rootFor(rootPc,toks); // sp keeps a spelling already on screen
  return{h,rootPc,root,toks,type,suffix,name,omit,rname:nm(root)};
}
function system(rel){ // name any set from its parts
  const H=i=>rel>>i&1,toks=['1'],ext=[],omit=[];let q='',s7='',fifth='',sus='',c=6.4,w='';
  const maj=H(4),min=!maj&&H(3);let used=1;const use=(i,t)=>{used|=1<<i;toks.push(t)};
  if(maj)use(4,'3');else if(min){use(3,'b3');q='m'}else if(H(5)){use(5,'4');sus='sus4'}else if(H(2)){use(2,'2');sus='sus2'}else{omit.push('3');c+=H(7)&&(H(10)||H(11))&&!(H(1)&&H(6))?-.2:2.2}
  if(H(7))use(7,'5');
  else if(maj&&H(8)&&!H(6)){use(8,'#5');fifth='♯5'}
  else if(H(6)){use(6,'b5');fifth='♭5'}
  else if(!maj&&!min&&H(8)){use(8,'#5');fifth='♯5'}
  else{omit.push('5');c+=.5}
  if(!H(7)&&!maj&&!min)c+=1.5; // without a 3rd or a true 5th there is little to hear as a root
  if(H(10)){use(10,'b7');s7='7'}
  if(H(11)){if(s7){ext.push('7');use(11,'7');c+=1.5}else{use(11,'7');s7='maj7'}}
  if(!s7&&H(9)){if(min&&fifth==='♭5'){use(9,'bb7');s7='dim7'}else{use(9,'6');s7='6'}}
  const R=[[1,'b9'],[2,'9'],[3,'#9'],[5,'11'],[6,'#11'],[8,'b13'],[9,'13']];
  for(const[i,t]of R)if(H(i)&&!(used>>i&1)){ext.push(t);use(i,t)}
  c+=.6*ext.length;
  let sym;
  if(s7==='dim7'){sym='dim7';fifth=''}
  else if(!s7&&min&&fifth==='♭5'){sym='dim';fifth=''}
  else if(!s7&&maj&&fifth==='♯5'){sym='aug';fifth=''}
  else sym=q+(q&&s7==='maj7'?'(maj7)':s7)+sus+(omit.includes('3')&&!s7&&!omit.includes('5')&&!fifth?'5':'');
  const par=[...(fifth?[fifth]:[]),...ext.map(t=>(s7?'':'add')+(t==='7'?'maj7':show(t))),...(omit.includes('3')&&sym!=='5'?['no3']:[])];
  const full=sym+(par.length?(par.length===1&&!q&&!fifth&&/^add\d/.test(par[0])&&!sus?par[0]:'('+par.join(',')+')'):'');
  const known=bySym(sym);w=(known?known.name:sym||'major')+(par.length?' with '+[...(fifth?[word(fifth==='♯5'?'#5':'b5')]:[]),...ext.map(word)].join(', '):'');
  return{toks,sym:full,name:w.replace(/ with $/,''),omit,cost:c};
}
const TWIN={1:['augmented unison','#1'],2:['diminished third','bb3'],3:['augmented second','#2'],4:['diminished fourth','b4'],5:['augmented third','#3'],6:['augmented fourth','#4'],7:['diminished sixth','bb6'],8:['augmented fifth','#5'],9:['diminished seventh','bb7'],10:['augmented sixth','#6'],11:['diminished octave','b8']};
const TWINT={fam:'Intervals',sym:'',alts:[],rank:1,blurb:''}; // the same two keys under their other spelling
const INVC={5:.8,9:.9,11:.9,3:3};
const POLYL=['major','minor','dominant seventh','major seventh','minor seventh'].map(byName),POLYU=['major','minor'].map(byName);
const EXACT=/Quart|Quint|cluster|So What|Barron/;
const DOMISH=/Sevenths|Ninths|Elevenths|Thirteenths|Altered/;
function candidates(midis){
  const ms=uniq(midis).sort((a,b)=>a-b),pcs=pcsOf(ms),n=pcs.length,mask=maskOf(pcs),bass=mod(ms[0]),out=[],span=ms[ms.length-1]-ms[0];
  const add=(h,cost,o)=>{const c=o||build(h);c.cost=cost;out.push(c)};
  if(!n)return[];
  if(n===2){const i=mod(pcs.find(p=>p!==bass)-bass),[q,t]=TWIN[i];add(0,1.2,Object.assign(build({k:'i',root:bass,t,q}),{}))}
  if(n===1){const c=mk({k:'x',root:bass,toks:['1'],sym:'',name:'single note'},bass,['1'],null,'','single note',[]);c.cost=0;return[c]}
  for(const r of pcs){
    const inv=r===bass?0:2;
    for(const e of MAP.get(rot(mask,r))||[]){
      const t=e.type;
      if(t.fam==='Intervals'){if(r===bass)add({k:'t',root:r,id:t.id},0);continue}
      if(t.solo){
        if(r!==bass||t.rank>8)continue;
        if(EXACT.test(t.sym)){if(ms.map(m=>m-ms[0]).join()!==t.v.join())continue}
        add({k:'t',root:r,id:t.id},t.rank);continue}
      const alt=t.alts.findIndex(a=>e.toks.concat(e.omit).every(x=>a.some(y=>y.t===x))&&a.length===e.toks.length+e.omit.length);
      add({k:'t',root:r,id:t.id,omit:e.omit,alt},t.rank+sum(e.omit.map(x=>INVC[x]||1))+inv);
    }
    if(n>2&&n<9){const s=system(rot(mask,r));add({k:'x',root:r,toks:s.toks,sym:s.sym,name:s.name,omit:s.omit},s.cost+inv)}
    if(n>4)SCALES.forEach((s,id)=>{if(!s.twin&&s.mask===rot(mask,r)&&(!s.late||span<12&&r===bass))add({k:'c',root:r,id},(span<=12&&n>5&&!s.soft?1:6.2)+(r===bass?0:1.5)+Math.min(id,60)*.01)}); // the rarer ones only when they are played as a scale
  }
  if(n>3&&n<7)for(let r=0;r<12;r++)if(!(mask>>r&1))for(const e of MAP.get(rot(mask,r)|1)||[]){ // the root is left to the bass player
    if(!DOMISH.test(e.type.fam)||!e.toks.some(t=>/^b?3$/.test(t))||!e.toks.some(t=>/^b?b?7$/.test(t))||e.omit.some(o=>o!=='5'))continue;
    const c=build({k:'t',root:r,id:e.type.id,omit:['1',...e.omit]});c.rootless=true;add(0,e.type.rank+4.6+.8*e.omit.length,c)}
  const lone=ms.filter(m=>mod(m)===bass).length===1;
  if(lone&&n>3&&n<6){const up=mask&~(1<<bass);for(const r of bits(up))for(const e of MAP.get(rot(up,r))||[])
    if(!e.omit.length&&/Triads|Sevenths/.test(e.type.fam)&&e.type.rank<=1.5)add({k:'s',root:r,id:e.type.id,bass},e.type.rank+4)}
  if(n>4&&n<8)for(const lo of POLYL)for(const up of POLYU)for(let u=0;u<12;u++){
    const L=toksOf(lo).map(t=>mod(bass+deg(t).pc)),U=toksOf(up).map(t=>mod(u+deg(t).pc));
    if(maskOf([...L,...U])===mask&&u!==bass)add({k:'p',root:bass,id:lo.id,up:up.id,r2:u},5.4+lo.rank*.5+up.rank+(new Set([...L,...U]).size<L.length+U.length?.6:0))}
  const gaps=ms.slice(1).map((m,i)=>m-ms[i]);
  if(n>2&&n<12&&gaps.every(g=>g<3)&&!out.some(c=>c.cost<=1.4&&c.type)){
    const kind=gaps.every(g=>g===1)?'Chromatic cluster':gaps.every(g=>g===2)?'Whole-tone cluster':'Tone cluster';
    add(0,2.3,Object.assign(mk({k:'x',root:bass,toks:pcs.map(p=>DEF[mod(p-bass)]).sort((a,b)=>deg(a).semi-deg(b).semi),sym:null,name:'neighbouring notes'},bass,pcs.map(p=>DEF[mod(p-bass)]),null,null,'neighbouring notes played together',[]),{title:kind}))}
  if(n>2&&n<8&&!gaps.every(g=>g<3)&&pcs.some(r=>rot(mask,r)===(1<<n)-1))
    add(0,4.5,Object.assign(mk({k:'x',root:bass},bass,pcs.map(p=>DEF[mod(p-bass)]).sort((a,b)=>deg(a).semi-deg(b).semi),null,null,'neighbouring half steps spread over a wider range',[]),{title:'Spread chromatic cluster'}));
  if(n>8&&n<12){const miss=bits(4095&~mask);
    add(0,3,Object.assign(mk({k:'x',root:bass},bass,pcs.map(p=>DEF[mod(p-bass)]),null,null,`${n} of the 12 notes`,[]),{title:'All but '+miss.map(p=>nm(plain(p))).join(' ')}))}
  out.sort((a,b)=>a.cost-b.cost);const f=out.findIndex(c=>!c.rootless);if(f>0)out.unshift(...out.splice(f,1)); // a missing root is never the first guess
  return out;
}
const symbol=c=>{
  if(c.title)return c.title+(/cluster/.test(c.title)?' on '+c.rname:'');
  if(c.type?.fam==='Intervals')return c.toks.map(t=>nm(noteAt(c.root,t))).join('–');
  if(c.type?.solo)return c.type.sym+(c.type.fam[0]==='F'&&c.toks.length<12?' on '+c.rname:'');
  let s=c.rname+(c.suffix||'');
  if(c.omit?.includes('3')&&c.type)s+='(no3)';
  if(c.over)return c.over.rname+(c.over.suffix||'')+' | '+s;
  if(c.bassName&&c.bassName!==c.rname&&!c.scale&&!c.rootless)s+='/'+(/♭♭|x/.test(c.bassName)?nm(plain(pcOf(parse(c.bassName)))):c.bassName);
  return s;
};
function finish(c,ms){ // spell every sounding note in the light of this reading
  const bass=mod(ms[0]),map={};
  if(c.over)for(const t of c.over.toks){const n=noteAt(c.over.root,t);map[pcOf(n)]={n,t:DEF[mod(pcOf(n)-c.rootPc)],up:t}}
  for(const t of c.toks){const n=noteAt(c.root,t);map[pcOf(n)]={n,t}}
  if(c.foreign!=null){const t=DEF[mod(c.foreign-c.rootPc)];let n=noteAt(c.root,t);if(Math.abs(n.a)>1||ODD.test(nm(n)))n=plain(c.foreign);map[c.foreign]={n,t,bass:true}}
  c.notes=ms.map(m=>{const e=map[mod(m)]||{n:plain(mod(m)),t:DEF[mod(m-c.rootPc)]};
    return{midi:m,pc:mod(m),l:e.n.l,a:e.n.a,name:nm(e.n),t:e.t,role:e.bass?'bass note':e.up?word(e.up)+' of '+c.over.rname:word(e.t),oct:Math.round((m-e.n.a-LPC[e.n.l])/12)-1}});
  c.bassTok=c.notes[0].t;c.bassName=c.foreign!=null||c.toks.length>1?c.notes[0].name:c.rname;
  if(c.type?.solo||c.over)c.bassName=c.rname;
  c.sym=symbol(c);return c;
}
const INV={3:'first',5:'second',7:'third'};
function identify(midis,hint){
  const ms=uniq(midis).sort((a,b)=>a-b);if(!ms.length)return null;
  let cs=candidates(ms);const mask=maskOf(pcsOf(ms));
  if(hint){const c=build(hint);let m=maskOf(c.toks.map(t=>mod(c.rootPc+deg(t).pc)));if(c.foreign!=null)m|=1<<c.foreign;if(c.over)m|=maskOf(c.over.toks.map(t=>mod(c.over.rootPc+deg(t).pc)));
    if(m===mask){c.cost=-1;c.rootless=(hint.omit||[]).includes('1');cs.unshift(c)}}
  const raw=cs[0].cost===-1?cs.slice(1):cs;
  finish(cs[0],ms);const names=new Map(cs[0].notes.map(n=>[n.pc,n.name]));
  cs=cs.map((c,i)=>{if(i&&!c.h?.sp){ // spell the other readings the way the first one is spelled, where that stays readable
      const want=names.get(c.rootPc);if(want&&want!==c.rname&&!/♭♭|x/.test(want)){const w=parse(want),bp=c.foreign!=null?null:mod(ms[0]),
        price=r=>{const b=bp==null?null:noteAt(r,c.toks.find(t=>deg(t).pc===mod(bp-c.rootPc))||DEF[mod(bp-c.rootPc)]);return sum(c.toks.map(t=>spellCost(noteAt(r,t))))+(b&&ODD.test(nm(b))?1:0)+(b&&Math.abs(b.a)>1?9:0)};
        if(price(w)<=price(c.root)+1.6){c.root=w;c.rname=want;if(c.h)c.h={...c.h,sp:want}}}}
    return finish(c,ms)});
  const seen=new Set(),list=cs.filter(c=>{const k=c.sym+(c.rootless?'*':'');if(seen.has(k))return false;seen.add(k);return true});
  const best=list[0];best.midis=ms;
  const lib=new Set(cs.filter(c=>c.type).map(c=>c.rootPc));
  const bp=mod(ms[0]),plainBest=best.type&&!best.type.solo&&best.foreign==null&&!best.title;
  best.also=list.slice(1).filter(c=>{
    if(c.scale||c.over)return c.cost<7.6;
    if(c.rootless)return c.cost<7;
    if(!c.type)return c.title?false:c.rootPc===bp&&!plainBest&&c.cost<8.3&&!list.some(x=>x!==c&&x.type&&!x.type.solo&&x.foreign==null&&x.rootPc===bp);
    if(pcsOf(ms).length===3&&c.omit?.length&&c.rootPc!==bp)return false;
    if(best.foreign!=null&&c.rootPc===best.rootPc)return false;
    if(c.foreign!=null&&(c.rootPc===best.rootPc||/^dim|^m7♭5/.test(c.type.sym)||c.type.sym==='aug'&&!(best.type?.sym==='m(maj7)'&&mod(c.rootPc-bp)===3)))return false;
    if(c.omit.length>1&&c.rootPc!==best.rootPc&&c.rootPc!==bp)return false;
    return c.cost<6.2||c.rootPc===best.rootPc&&c.cost<7.5}).slice(0,8);
  best.also.forEach(a=>{a.why=why(a,best,ms)});
  best.sure=sure(best,raw,ms);
  best.full=describe(best,ms);return best;
}
// How settled is the name? 0 one everyday name, 1 two good ones, 2 truly ambiguous, 3 no standard name.
const twins=/^(aug|dim7|7♭5)$/;
function sure(best,raw,ms){
  const r=raw[0];if(best.toks.length<3||best.scale||r.type?.fam==='Intervals')return{n:0,rivals:[]};
  if(!r.type&&!r.scale&&(!r.title||/^Spread/.test(r.title)))return{n:3,rivals:[]};
  const rivals=best.also.filter(a=>!(a.omit.length&&!best.omit?.length&&a.rootPc!==best.rootPc)&&!(pcsOf(ms).length===3&&a.omit.length)&&!a.rootless&&!a.scale&&!a.over&&a.type&&(a.type.fam[0]!=='F'||a.type.fam[1]==='o')&&(a.type.sym===best.type?.sym&&twins.test(a.type.sym)||a.cost<=r.cost+2.1||/Quart|Quint/.test(r.type?.sym||'')&&a.cost<=r.cost+2.1));
  return{n:Math.min(2,rivals.length>1?2:rivals.length?(twins.test(best.type?.sym||'')?2:1):0),rivals};
}
function why(a,b,ms){ // when would a musician hear it this way instead?
  const R=a.rname,up=nm(noteAt(a.root,'4')),bw=a.bassTok&&word(a.bassTok),s=a.type?.sym;
  if(a.twin)return`The same two keys, written ${a.sym}. On a piano they sound identical. The key you are in decides the spelling.`;
  if(a.type?.fam==='Intervals')return b.twin?'The everyday spelling of these two keys.':'The bare interval, without calling it a chord.';
  if(b.type?.fam==='Intervals')return s==='5'?(a.bassTok==='1'?'How rock and pop charts write a bare fifth.':'The same power chord with its 5th in the bass.'):`Two notes of ${a.rname}${a.suffix}, with the 5th left out. The ear often fills it in.`;
  if(a.rootless)return`If a bass player adds ${R} underneath, these notes become its ${a.notes.map(n=>word(n.t)).filter((x,i,l)=>l.indexOf(x)===i).join(', ')}.`;
  if(/(Italian|French|German) sixth/.test(s||'')){const six=a.notes.find(n=>n.t==='#6'),to=nm(noteAt(a.root,'7'));return`Choose this if ${R} falls to ${to} while ${six?.name} rises to ${to}. The same keys as ${/French/.test(s)?'a 7♭5 chord':'a 7th chord'}, doing a different job.`}
  if(/Tristan/.test(s||''))return'Same keys as a half-diminished 7th. The name fits when it resolves by half steps the way Wagner’s does.';
  if(/Chopin/.test(s||''))return'A 13th chord with this exact spacing, resolving to the chord a fifth below.';
  if(/Quart|Quint/.test(s||''))return'Heard as evenly stacked intervals, where no note is really the root.';
  if(a.type?.solo)return cap(a.type.name)+'.';
  if(a.scale)return'Heard as a scale with every note sounding, not as a chord.';
  if(a.over)return'Heard as two separate chords at once.';
  if(a.foreign!=null)return`The ${R}${a.suffix||''} chord with ${a.bassName} added below. Song charts often write it this way.`;
  if(a.rootPc===b.rootPc&&a.type&&b.type){
    const alt=t=>a.toks.includes(t),was=t=>b.toks.includes(t);
    if(alt('b13')&&was('#5'))return'Same keys. ♯5 says the 5th itself is raised. ♭13 says a normal 5th is implied and this note is a colour on top.';
    if(alt('#5')&&was('b13'))return'Same keys. ♯5 says the 5th itself is raised instead of adding a colour note.';
    if(alt('#11')&&was('b5'))return'Same keys. ♭5 says the 5th itself is lowered. ♯11 says a normal 5th is implied and this note is a colour on top.';
    if(alt('b5')&&was('#11'))return'Same keys. ♭5 says the 5th itself is lowered instead of adding a colour note.';
    return'The same root with a different label for the same notes.'}
  if(twins.test(s||'')&&b.type?.sym===s)return s==='7♭5'?`This chord repeats itself a tritone away, so ${R} is just as good a root. The chord that follows decides.`:`This chord divides the octave evenly, so ${R} is just as good a root. The chord that follows decides.`;
  if(s==='6')return`Choose this if ${R} feels like the home chord.`;
  if(s==='m6')return`Choose this if ${R} minor feels like home, or if it is a minor iv.`;
  if(s==='m7'&&/^6$/.test(b.type?.sym||''))return`Choose this if ${R} sounds like the root, for example moving on to ${up}7.`;
  if(s==='m7♭5'&&b.type?.sym==='m6')return`Choose this if ${R} sounds like the root, usually heading to ${up}7.`;
  if(s==='sus4')return`Choose this if ${nm(noteAt(a.root,'4'))} wants to fall to ${nm(noteAt(a.root,'3'))}, making ${R} major.`;
  if(s==='sus2')return`Choose this if ${nm(noteAt(a.root,'2'))} wants to rise to ${nm(noteAt(a.root,'3'))}, making ${R} major.`;
  if(s==='7sus4'||s==='9sus4'||s==='13sus4')return`Choose this if it acts as a dominant, leading to ${R}7 or to ${up}.`;
  return a.bassTok==='1'?`The same notes named from ${R}.`:`${R} heard as the root, with its ${bw} in the bass.`;
}
const FIG={3:{3:'6 (short for 6/3)',5:'6/4'},4:{3:'6/5',5:'4/3',7:'4/2'}};
function figure(c){ // classical figured bass, for plain triads and sevenths only
  if(!c.type||c.type.solo||c.foreign!=null||c.over||c.rootless||!/^(Triads|Sevenths)$/.test(c.type.fam)||c.type.sym==='5'||c.omit.length)return null;
  if(!c.toks.includes('3')&&!c.toks.includes('b3'))return null;
  return c.bassTok==='1'?(c.toks.length===3?'5/3 (root position)':'7 (root position)'):FIG[c.toks.length]?.[deg(c.bassTok).num]||null;
}
function describe(c,ms){
  const span=ms[ms.length-1]-ms[0];
  if(c.title)return cap(c.name);
  if(c.type?.fam==='Intervals'){const o=Math.floor((span-1)/12);return o>0?`${cap(c.name)} plus ${o===1?'an octave':o+' octaves'}`:cap(c.name)}
  if(c.name==='single note')return ms.length>1?'One note in octaves':'A single note';
  if(c.type?.solo)return cap(c.name);
  if(c.over)return `${c.over.rname} ${c.over.name} on top of ${c.rname} ${c.name}`;
  const twin=c.scale?uniq(SCALES.filter(x=>x.mask===c.scale.mask&&x.name!==c.scale.name).map(x=>lower(x.name))):[];
  let s=c.scale?`Every note of the ${c.rname} ${c.name}`+(twin.length?`. Also ${twin.slice(0,2).join(' or ')}`:''):`${c.rname} ${c.name}`;
  const om=c.omit.filter(x=>x!=='1');if(om.length)s+=`, no ${om.map(x=>ORD(deg(x).num)).join(' or ')}`;
  if(!c.type&&!c.scale&&c.cost>8)s='No standard name. Closest description: '+s;
  if(c.rootless)s+=', root left to the bass';
  else if(c.foreign!=null)s+=` over ${c.bassName} in the bass`;
  else if(c.bassTok!=='1'&&!c.scale){const d=deg(c.bassTok).num,o=/^b?3$|^b?b?7$|^[b#]?5$/.test(c.bassTok)&&!c.toks.some(t=>[2,4,6,9,11,13].includes(deg(t).num))&&INV[d];s+=o?`, ${o} inversion`:`, ${word(c.bassTok)} in the bass`}
  return s;
}
const cap=s=>s[0].toUpperCase()+s.slice(1);

// --- voicing and movement -----------------------------------------------------------------------
function voice(rootPc,type,alt=0){
  const s=type.v||type.alts[alt].map(x=>deg(x.t).semi),span=Math.max(...s)-Math.min(...s);
  const lo=span>28?36:span>12?45:55;let b=lo;while(mod(b)!==rootPc)b++;
  return s.map(x=>x+b).sort((a,z)=>a-z);
}
function lead(from,rootPc,type){ // next chord, moving as little as possible
  const ms=[...from].sort((a,b)=>a-b),toks=toksOf(type);let b=ms[0];
  let bass=b;while(mod(bass)!==rootPc)bass+=b>=55?-1:1;while(bass>84)bass-=12; // leave room above for the rest
  const up=ms.slice(1).length?ms.slice(1):[bass+7],out=[bass];
  for(const t of toks.slice(1)){const pc=mod(rootPc+deg(t).pc);let best=null,bd=1e9;
    for(let m=bass+1;m<=108;m++)if(mod(m)===pc){const d=Math.min(...up.map(u=>Math.abs(u-m)))+(out.includes(m)?99:0)+(m-bass<3?3:0);if(d<bd){bd=d;best=m}}
    out.push(best)}
  return uniq(out).sort((a,b)=>a-b);
}
function nudges(cur){
  const ms=cur.midis,res=[],seen=new Set([cur.sym]);
  if(ms.length<3||ms.length>7)return res;
  ms.forEach((m,i)=>{for(const d of[-1,1]){if(ms.includes(m+d)||m+d<21||m+d>108)continue;
    const next=ms.map((x,j)=>j===i?x+d:x);let c=identify(next);
    if(!c.type||c.type.fam==='Intervals'||c.type.solo||c.omit.length||c.rootless||c.cost>4.6||seen.has(c.sym))continue;
    if(c.rootPc===cur.rootPc&&c.rname!==cur.rname&&c.type)c=identify(next,{...c.h,sp:cur.rname});
    if(seen.has(c.sym))continue;seen.add(c.sym);res.push({c,midis:c.midis,from:cur.notes[i].name,to:c.notes.find(n=>n.midi===m+d).name,d})}});
  return res.sort((a,b)=>a.c.cost-b.c.cost).slice(0,10);
}
const has=(c,...t)=>t.every(x=>c.toks.includes(x));
function kind(c){
  if(!c||c.scale||c.title||c.over||c.type?.solo||c.toks.length<3)return'';
  if(has(c,'3','b7'))return'dom';if(has(c,'3','#5','7'))return'augmaj';if(has(c,'3','#5'))return'aug';if(has(c,'3'))return'maj';
  if(has(c,'b3','b5','b7'))return'hdim';if(has(c,'b3','b5'))return'dim';if(has(c,'b3'))return'min';
  if(has(c,'4'))return'sus';if(has(c,'2')&&has(c,'5'))return'sus2';return'';
}
function moves(c){
  const k=kind(c),tri=c.toks.length<4,M=tri?'':'maj7',m=tri?'m':'m7',L={
  dom:[[5,'maj7','Resolve home','V7 to I. The 3rd rises, the 7th falls.'],[5,'m7','Resolve to minor','V7 to i, darker landing.'],[11,'maj7','Slide down a half step','As a tritone substitute, ♭II7 to I.'],[2,'m7','Deceive the ear','V7 to vi instead of I.'],[2,'maj7','Backdoor','♭VII7 to I, softer than V7.']],
  maj:[[5,M,'Lift to IV','The next stop on the circle of fifths.'],[7,'7','Set up a return','I to V7.'],[9,m,'Relative minor','I to vi. The two chords share most of their notes.'],[2,m,'Step to ii','The start of a ii–V–I.'],[5,'m6','Borrow the minor iv','One note from the minor key. Instantly nostalgic.']],
  min:[[5,'7','ii to V7','The most common move in jazz.'],[5,m,'i to iv','Stays in the minor key.'],[7,'7♭9','i to V7♭9','Builds tension before coming home.'],[8,M,'i to VI','Opens up without leaving the key.'],[3,M,'Relative major','Same notes of the scale, brighter centre.']],
  hdim:[[5,'7♭9','iiø to V7♭9','The minor-key ii–V.'],[1,'maj7','viiø to I','Its root is the leading note.'],[8,'9','Slip a new bass under it','The same four notes over a root a major third lower: a dominant 9th.']],
  dim:[[1,'m','Up a half step to minor','vii° to i.'],[1,'','Up a half step to major','vii° to I.'],...(has(c,'bb7')?[[11,'7','Drop one note','Lower any single note a half step and a dominant 7th appears.']]:[])],
  aug:[[5,'','Resolve like a V','The ♯5 climbs a half step to the new 3rd.'],[0,'','Relax the ♯5','Back to plain major.'],[9,'m','Raise the ♯5','One more half step and it is the relative minor.']],
  augmaj:[[9,'m','Settle on the minor i','As ♭III of a minor key, whose home chord it nearly is.'],[5,'maj7','♭III to ♭VI','Down a fifth inside the same minor key.'],[0,'maj7','Relax the ♯5','Back to a plain major 7th.']],
  sus2:[[0,has(c,'7')?'maj7':has(c,'b7')?'7':'','Let the 2nd rise','The 2nd steps up and becomes the major 3rd.'],[0,has(c,'b7')?'m7':'m','Or rise only a half step','The same move into minor.']],
  sus:[[0,has(c,'7')?'maj7':tri?'':'7','Let the 4th fall','The classic release: sus to major on the same root.'],...(has(c,'7')?[]:[[5,tri?'':'maj7','Go straight home','Skip the release and resolve anyway.']])]}[k]||[];
  return L.map(([d,s,title,why])=>{const type=bySym(s),root=mod(c.rootPc+d);return{title,why,h:{k:'t',root,id:type.id},midis:lead(c.midis,root,type)}});
}

// --- keys and scales --------------------------------------------------------------------------
const TON=['C','D♭','C♯','D','E♭','E','F','F♯','G♭','G','A♭','G♯','A','B♭','B'].map(parse);
const MODES=[['major','1 2 3 4 5 6 7'],['minor','1 2 b3 4 5 b6 b7'],['minor','1 2 b3 4 5 b6 7']].map(([m,f])=>({m,toks:f.split(' ')}));
const ROM=['I','II','III','IV','V','VI','VII'];
function keys(c){
  if(!c||c.scale||c.title||c.type?.fam==='Intervals'||c.toks.length<3)return[];
  const plain=!!(c.over||c.rootless||c.type?.solo); // a name rather than a job, so no numeral
  const mask=maskOf(c.notes.map(n=>n.pc)),out=[];
  for(const mode of MODES)for(let t=0;t<12;t++){
    const sm=mode.toks.map(x=>mod(t+deg(x).pc));if(mask&~maskOf(sm))continue;
    const opts=TON.filter(x=>pcOf(x)===t).map(x=>{const names=mode.toks.map(k=>nm(noteAt(x,k)));return{x,hit:c.notes.filter(n=>names.includes(n.name)).length,cost:sum(mode.toks.map(k=>spellCost(noteAt(x,k))))}}).filter(o=>o.cost<9).sort((a,b)=>b.hit-a.hit||a.cost-b.cost);
    const name=nm(opts[0].x)+' '+mode.m;if(out.some(o=>o.name===name))continue;
    const i=sm.indexOf(c.rootPc);if(plain){out.push({name,num:name,plain,tonic:t,minor:mode.m==='minor',deg:i});continue}
    const low=c.toks.includes('b3');let s=c.suffix||'';
    if(low&&/^m(?!aj)/.test(s))s=s.slice(1);if(has(c,'b3','b5','b7'))s=s.replace(/^7♭5/,'ø7').replace(/^(9|11)♭5/,'ø$1');s=s.replace(/^dim/,'°').replace(/^aug/,'+').replace(/^6(?!\d)/,'add6'); // a bare 6 on a numeral would mean first inversion
    out.push({name,num:(low?ROM[i].toLowerCase():ROM[i])+s,tonic:t,minor:mode.m==='minor',deg:i});
  }
  return out;
}
function scales(c){
  if(!c||c.toks.length<3||c.title)return[];
  const rel=rot(maskOf(c.notes.map(n=>n.pc)),c.rootPc)|1;
  return SCALES.filter(s=>!s.twin&&!s.rare&&!(rel&~s.mask)).map(s=>({name:s.name,notes:s.toks.map(t=>{const n=noteAt(c.root,t);return{name:nm(n),pc:pcOf(n),in:!!(rel>>deg(t).pc&1)}})}));
}

// --- physics and set theory -------------------------------------------------------------------
const DY=[[1,1],[16,15],[9,8],[6,5],[5,4],[4,3],[7,5],[3,2],[8,5],[5,3],[9,5],[15,8]];
const gcd=(a,b)=>b?gcd(b,a%b):a;
function ratio(ms){ // simplest whole-number ratio within a sixth of a tone of the tempered chord
  const d=ms.map(m=>m-ms[0]);if(d.length===1)return[1];
  if(d.length===2){const o=Math.floor(d[1]/12),[p,q]=DY[d[1]%12];let a=p*2**o,g=gcd(a,q);return[q/g,a/g]}
  for(let b=1;;b++){const r=d.map(x=>Math.round(b*2**(x/12)));
    if(new Set(r).size===r.length&&r.every((v,i)=>Math.abs(1200*Math.log2(v/b)-100*d[i])<31.3))return r}
}
const hz=m=>440*2**((m-69)/12);
function rough(ms){ // Sethares' model of sensory roughness, six harmonics a note
  const P=[];for(const m of ms)for(let k=1;k<7;k++)P.push([hz(m)*k,.88**(k-1)]);P.sort((a,b)=>a[0]-b[0]);let d=0;
  for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){const s=.24/(.0207*P[i][0]+18.96),x=s*(P[j][0]-P[i][0]);if(x>1.4)break;d+=Math.min(P[i][1],P[j][1])*(Math.exp(-3.51*x)-Math.exp(-5.75*x))}
  return ms.length>1?d/ms.length:0;
}
const canon=m=>{let b=4096;const p=bits(m);for(const s of[1,-1])for(let t=0;t<12;t++)b=Math.min(b,maskOf(p.map(x=>mod(s*x+t))));return b};
const FORTE=[[1],
[3,5,9,17,33,65],
[7,11,19,35,67,21,37,69,133,73,137,273],
[15,23,27,39,71,135,51,99,195,45,43,77,75,141,83,163,153,147,275,291,85,149,165,277,325,297,293,585,139],
[31,47,55,79,143,103,199,93,87,91,157,107,279,167,327,155,283,179,203,355,307,403,173,171,301,309,299,333,331,339,587,595,341,597,661,151,313,295],
[63,95,111,119,207,231,455,189,175,187,183,215,219,315,311,371,407,423,411,819,349,343,365,347,363,427,603,619,717,715,691,693,685,683,1365,159,287,399,317,303,335,591,359,615,605,599,663,679,667,723],
[127,191,319,223,239,415,463,381,351,607,379,671,375,431,471,623,631,755,719,743,823,871,701,687,733,699,695,747,727,855,731,859,1367,1371,1387,367,443,439],
[255,383,639,447,479,495,831,927,975,765,703,763,735,759,863,943,891,879,887,951,1375,1391,1455,1399,1495,1467,1463,1755,751],
[511,767,895,959,991,1407,1471,1503,1519,1759,1775,1911],
[1023,1535,1791,1919,1983,2015],
[2047],
[4095]];
const ivec=m=>{const p=bits(m),v=[0,0,0,0,0,0];p.forEach((a,i)=>p.slice(i+1).forEach(b=>v[Math.min(b-a,12-b+a)-1]++));return v.join()};
function setInfo(mask){
  const c=canon(mask),p=bits(c),n=p.length,iv=[0,0,0,0,0,0];
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const d=p[j]-p[i];iv[Math.min(d,12-d)-1]++}
  const z=FORTE[n-1].some(o=>o!==c&&ivec(o)===iv.join());
  return{forte:n+'-'+(z?'Z':'')+(FORTE[n-1].indexOf(c)+1),prime:'['+p.map(x=>x===10?'T':x===11?'E':x).join('')+']',iv:'⟨'+iv.join(iv.some(x=>x>9)?' ':'')+'⟩',copies:new Set([...Array(12).keys()].map(t=>rot(mask,t))).size};
}
// All 351 shapes twelve notes can make, up to transposition, grouped by size and turned so the best root is bit 0.
const ATLAS=[[],[1],[3,5,9,17,33,65],[137,145,7,73,273,21,133,2065,1033,1041,11,13,2057,2113,193,81,517,25,49],[2193,1161,1169,585,1097,149,1185,2185,141,1297,1105,2069,1037,1045,2321,1043,1049,169,177,2129,225,2061,525,209,2121,2209,1553,1035,153,1545,773,2145,2097,71,89,113,201,2055,2059,1031,2067,2073,519],[2197,1165,1173,1171,1177,2257,661,2189,1233,653,1557,1681,1101,1301,1425,2581,1069,1305,1113,1555,1099,1077,1201,1561,1549,1225,2201,2093,1051,2217,2225,403,409,3217,1797,775,1287,2311,2119,2123,929,2131,2137,1825,2147,2465,2153,2849,2161,647,1159,2183,2187,1095,905,913,2211,1609,79,93,103,2063,2071,2075,2077,1039],[1685,2261,1197,1365,1237,1621,1683,1133,1427,1433,1205,1235,1581,1689,1677,819,1241,1745,2221,411,435,715,717,1257,3465,3213,3473,3221,3225,2451,2707,1799,2823,2127,2135,2139,2141,1953,2151,2155,2157,2977,2163,2165,1671,2169,2695,2191,2199,2203,1103,2215,2219,1111,2227,2233,1117,2327,2247,2251,1127,2259,2275,2277,1139,2281,1141,1145,1167,591,603,605,663,679,821,95,111,125,249,2079],[1717,1749,2777,1747,3251,3253,1739,3277,3481,3283,3285,2483,1435,2771,2143,2159,2167,2171,2173,2207,2223,2231,2235,2237,1119,2255,2263,2267,2269,1135,2279,2283,2285,1143,2291,2293,1147,2297,1149,2335,607,623,631,635,637,671,687,695,699,701,733,743,747,749,755,757,829,861,885,925,939,949,981,1367,127,253],[1755,2175,2239,2271,2287,2295,2299,2301,1151,639,703,735,751,759,763,765,831,863,879,887,891,893,927,943,951,955,957,975,983,987,989,1003,1005,1013,1375,1391,1399,1403,1455,1463,1467,1495,1499],[511,767,895,959,991,1007,1015,1019,1021,1407,1471,1503,1519,1527,1531,1759,1775,1783,1911],[1023,1535,1791,1919,1983,2015],[2047],[4095]];
function spread(mask){ // a playable voicing for any root-position set: thirds first, colours on top
  const p=bits(mask),n=p.length;if(n<4)return p.map(x=>x+60);
  const third=p.includes(4),low=p.filter(x=>x===0||x===4||(x===3&&!third)||x===7||x===10||x===11||(x===6&&!p.includes(7))||(x===8&&third&&!p.includes(7)&&!p.includes(6))||(x===9&&!p.includes(10)&&!p.includes(11))||(x===5&&!third&&!p.includes(3)));
  return p.map(x=>x+48+(low.includes(x)?0:12)).sort((a,b)=>a-b);
}
// --- songwriting: what could come next ---------------------------------------------------------
// Each line is one chord a key offers: name | degree | as a triad, 7th, 9th | group | job | what it does.
// Groups: d in the key, b borrowed, s points at another chord (>), t slides by a half step, p passing, u held or raised.
// Jobs: T rest, S leaving home, D pulling somewhere.
const OFFER={major:`
I|1|,maj7,maj9|d|T|Home. The ear can rest here.
ii|2|m,m7,m9|d|S|A soft step away from home. It likes to go on to V.
iii|3|m,m7,m7|d|T|A quiet cousin of home: close, but a little wistful.
IV|4|,maj7,maj9|d|S|Opens the song up without hurrying it.
V|5|,7,9|d|D|The classic pull back to home.
vi|6|m,m7,m9|d|T|The relative minor. Home seen from its sad side.
vii°|7|dim,m7♭5,m7♭5|d|D|Like V7 without its root. It wants to step up to home.
Vsus|5|sus4,7sus4,9sus4|u|D|V with its 3rd held back. The pull is there, but softer.
V+|5|aug,7♯5,9♯5|u|D|V with its 5th raised. That extra half step leans into home.
I+|1|aug,maj7♯5,maj9♯5|u|T|Home with its 5th raised. That note can climb on into IV or vi.
iv|4|m,m6,m6/9|b|S|Borrowed from the minor key. The bittersweet one.
♭VII|b7|,7,9|b|D|Borrowed from the minor key. Rock and pop use it as a gentler V.
♭VI|b6|,maj7,maj9|b|S|Borrowed from the minor key. Wide and cinematic.
♭III|b3|,maj7,maj9|b|T|Borrowed from the minor key. Bold, with a blues edge.
v|5|m,m7,m9|b|D|V turned minor. The pull fades and it sounds dreamier.
i|1|m,m7,m9|b|T|Home turned minor. The light goes out.
iiø|2|dim,m7♭5,m7♭5|b|S|Borrowed from the minor key. Sets up V with more ache.
♭II|b2|,maj7,maj9|b|S|A half step above home. Dramatic, and ready to fall.
V/ii|6|,7,7♭9|s|D>ii|
V/iii|7|,7,7♭9|s|D>iii|
V/IV|1|7,7,9|s|D>IV|
V/V|2|,7,9|s|D>V|
V/vi|3|,7,7♭9|s|D>vi|
♭II7|b2|7,7,9|t|D>I|Stands in for V, because the two share a tritone. It slides down a half step to home.
♭VI7|b6|7,7,9|t|D>V|Sounds like a 7th chord, but its outer notes push apart into V.
♯I°7|#1|dim7,dim7,dim7|p|D>ii|
♯II°7|#2|dim7,dim7,dim7|p|D>iii|
♯IV°7|#4|dim7,dim7,dim7|p|D>V|
♯ivø7|#4|m7♭5,m7♭5,m7♭5|p|S>IV|A half step above IV. It can slide down to IV or up to V.`,
minor:`
i|1|m,m7,m9|d|T|Home. Dark, but settled.
ii°|2|dim,m7♭5,m7♭5|d|S|Restless, and nearly always on its way to V.
III|b3|,maj7,maj9|d|T|The relative major. A window opens.
iv|4|m,m7,m9|d|S|A darker step away from home.
v|5|m,m7,m7|d|D|The soft V. It drifts home instead of pulling.
V|5|,7,7♭9|d|D|The strong pull home. Its 3rd sits a half step under the home note.
VI|b6|,maj7,maj9|d|S|Wide and warm, a break in the clouds.
VII|b7|,7,9|d|D|Strides up a whole step to home, or opens out into III.
vii°|7|dim,dim7,dim7|d|D|Tight and tense. It wants to close in on home.
Vsus|5|sus4,7sus4,7sus♭9|u|D|V with its 3rd held back. The pull is there, but softer.
V+|5|aug,7♯5,7♯5♯9|u|D|V with its 5th raised. Tense and smoky.
IV|4|,7,9|b|S|Borrowed from Dorian. One raised note lets some light in.
ii|2|m,m7,m9|b|S|Borrowed from Dorian. Smoother than ii°.
I|1|,maj7,maj9|b|T|Home turned major. Old pieces like to end this way.
♭II|b2|,maj7,maj9|b|S|A half step above home. Dramatic, with a Spanish shade.
V/iv|1|,7,7♭9|s|D>iv|
V/V|2|,7,7♭9|s|D>V|
V/VI|b3|7,7,9|s|D>VI|
♭II7|b2|7,7,9|t|D>i|Stands in for V, because the two share a tritone. It slides down a half step to home.
VI7|b6|7,7,9|t|D>V|Sounds like a 7th chord, but its outer notes push apart into V.
♯IV°7|#4|dim7,dim7,dim7|p|D>V|`};
// How often one chord follows another, from 1 to 10. A summary of the usual textbook charts, loosened for pop.
const NEXT={major:`I:IV9 V9 vi8 ii6 iii5 ♭VII3 iv3|ii:V10 Vsus7 ♭II7:5 vii°4 IV3 iii3 I3|iii:vi9 IV8 ii4 I2|IV:V10 I9 ii6 iv6 vi6 Vsus5 iii4 ♭VII4 vii°3|V:I10 vi7 IV5 iii3 ii2|vi:IV9 ii9 V7 iii4 I4|vii°:I10 iii5 vi4|Vsus:V9 I8 vi4|V+:I10 vi4|I+:IV8 vi8 ii4|iv:I10 ♭VII7 V5|♭VII:I8 IV8 ♭VI4 vi3|♭VI:♭VII9 V7 I6 IV3|♭III:IV7 ♭VI7 ♭VII6|v:IV7 V/IV:7 I5 ♭VII5|i:♭VI8 iv7 ♭VII7 V6 ♭III5|iiø:V10 ♭II7:5 I3|♭II:I8 V6 ♭II7:4|♯ivø7:IV9 V6 iv5`,
minor:`i:iv8 V8 VI8 VII8 v5 III5 ii°4 IV4|ii°:V10 v4 i3 vii°3 ♭II7:5|III:VI9 VII7 iv6 i5 ii°3|iv:V9 VII8 i7 ii°4 VI4|v:i8 VI7 iv5 VII3|V:i10 VI7 iv3|VI:VII9 III7 V7 iv6 ii°5 i5|VII:i9 III8 VI7 iv4 v3|vii°:i10 III3|Vsus:V9 i8|V+:i10|IV:i8 VII7 v5|ii:V9 v5 i4|I:iv8 VI4|♭II:V7 i7 VII3`};
const NX={},OFF={},LOOK={};
const kindOf=toks=>kind({toks,type:{}});
for(const m in OFFER){
  NX[m]=Object.fromEntries(NEXT[m].split('|').map(l=>{const i=l.indexOf(':');return[l.slice(0,i),Object.fromEntries(l.slice(i+1).split(' ').map(x=>{const[,id,n]=x.match(/^(.*?):?(\d+)$/)||[];return /:/.test(x)?x.split(':'):[id,n]}).map(([a,b])=>[a,+b/10]))]}));
  OFF[m]=OFFER[m].trim().split('\n').map(l=>{const[id,d,f,g,job,say]=l.split('|'),[fn,to]=job.split('>');return{id,d,forms:f.split(','),g,fn,to,say}});
  LOOK[m]={};for(const e of OFF[m])for(const f of e.forms){const k=kindOf(toksOf(bySym(f)));((LOOK[m][k]||={})[deg(e.d).pc])??=e.id}
}
const KEYS_=[];for(let t=0;t<12;t++)for(const m of['major','minor'])KEYS_.push({t,m});
const LINES={major:'1 2 3 4 5 6 7'.split(' '),minor:'1 2 b3 4 5 b6 b7'.split(' ')};
const tonics={};
function tonic(k){ // how the home note of a key is spelled
  if(k.sp)return parse(k.sp);return tonics[k.t+k.m]||=TON.filter(x=>pcOf(x)===k.t).map(x=>[x,sum(LINES[k.m].map(t=>spellCost(noteAt(x,t))))]).sort((a,b)=>a[1]-b[1])[0][0]}
const keyName=k=>nm(tonic(k))+' '+k.m;
const named=(k,L)=>{ // F♯ or G♭? Go with the spelling the chords already use
  const best=tonic({t:k.t,m:k.m}),far=TON.filter(x=>pcOf(x)===k.t&&nm(x)!==nm(best)&&sum(LINES[k.m].map(t=>spellCost(noteAt(x,t))))<=sum(LINES[k.m].map(t=>spellCost(noteAt(best,t))))+1),hits=x=>{const N=new Set(LINES[k.m].map(t=>nm(noteAt(x,t))));return sum(L.map(c=>c.notes.filter(n=>N.has(n.name)).length))};
  return{...k,sp:nm([best,...far].map(x=>[x,hits(x)]).sort((a,b)=>b[1]-a[1])[0][0])}};
const rootIn=(k,c)=>{const e=OFF[k.m].find(x=>x.id===seat(c,k));if(!e)return null;const n=noteAt(tonic(k),e.d);return ODD.test(nm(n))||c.toks.some(t=>Math.abs(noteAt(n,t).a)>1)?null:nm(n)};
const inKey=k=>maskOf(LINES[k.m].map(t=>mod(k.t+deg(t).pc)));
const outOf=(pcs,k,lead)=>{const m=inKey(k)|(k.m==='minor'&&lead?1<<mod(k.t+11):0);return pcs.filter(p=>!(m>>p&1)).length};
const plainChord=c=>!!c&&!c.scale&&!c.title&&!c.over&&!c.type?.solo&&c.type?.fam!=='Intervals'&&c.toks.length>2;
function seat(c,k){ // which of the key's chords this one is, if any
  if(c.scale||c.title||c.over)return null;const d=mod(c.rootPc-k.t),L=LOOK[k.m],q=plainChord(c)?kind(c)||'maj':'maj';
  for(const x of{dom:['dom','maj'],hdim:['hdim','dim'],dim:['dim','hdim'],augmaj:['augmaj','aug','maj'],aug:['aug','maj'],sus:['sus','maj','min'],sus2:['sus','maj','min'],maj:['maj'],min:['min']}[q])if(L[x]?.[d])return L[x][d];
  return null}
function guessKeys(list){ // best homes for a run of chords, best first
  const L=list.filter(Boolean);if(!L.length)return[];
  return KEYS_.map(k=>{let s=0;L.forEach((c,i)=>{
      const pcs=pcsOf(c.midis),q=plainChord(c)?kind(c):'',d=mod(c.rootPc-k.t),pull=q==='dom'||q==='dim'||q==='hdim'||q==='maj',home=d===0&&(k.m==='major'?q==='maj'||q==='augmaj'||q==='sus2':q==='min');
      s+=1-1.7*outOf(pcs,k,pull)/pcs.length;
      if(home)s+=.55+(i===0?.35:0)+(i===L.length-1?.1:0);
      else if(q==='dom'&&d===7)s+=k.m==='major'?.5:.45;
      else if(q==='dom')s-=.25;
      else if(q==='sus'&&d===7)s+=.35;
      const p=L[i-1];if(home&&p&&mod(p.rootPc-k.t)===7&&/dom|maj/.test(kind(p)))s+=.4;
      if(home&&k.m==='major'&&p&&i===L.length-1&&mod(p.rootPc-k.t)===10&&L[i-2]&&[5,8].includes(mod(L[i-2].rootPc-k.t)))s+=1.3}); // ♭VI ♭VII I and iv ♭VII I
    return{...k,score:s/L.length}}).sort((a,b)=>b.score-a.score||(a.m==='major'?-1:1)).slice(0,6).map(k=>named(k,L))}
const SEMI={major:['I','♭II','II','♭III','III','IV','♯IV','V','♭VI','VI','♭VII','VII'],minor:['I','♭II','II','III','♯III','IV','♯IV','V','VI','♯VI','VII','♯VII']};
function numeral(c,k,next){ // roman numeral with its colour, such as ii7 or V7/ii
  if(!plainChord(c))return'';const d=mod(c.rootPc-k.t),low=c.toks.includes('b3'),dim=has(c,'b3','b5');let n=SEMI[k.m][d],s=c.suffix||'';
  const e=OFF[k.m].find(x=>x.id===seat(c,k));const aims=!next||[0,1,2,5].includes(mod(next.rootPc-c.rootPc)); // it only counts as the V of something if it goes there, dodges it by a step, or stays put
  if(e?.g==='s'&&aims&&!low&&!c.toks.includes('7')&&/dom|maj/.test(kind(c)))return'V'+s.replace(/^6(?!\d|\/)/,'(add6)')+'/'+e.to;
  if(dim)n=(k.m==='major'?{1:'♯I',3:'♯II',6:'♯IV',8:'♯V'}:{1:'♯I',6:'♯IV',11:'VII'})[d]||n; // a diminished chord between two others climbs, so it takes a sharp
  if(low&&/^m(?!aj)/.test(s))s=s.slice(1);if(has(c,'b3','b5','b7'))s=s.replace(/^7♭5/,'ø7').replace(/^(9|11)♭5/,'ø$1');s=s.replace(/^dim/,'°').replace(/^aug/,'+').replace(/^6(?!\d|\/)/,'(add6)');
  return(low?n.toLowerCase():n)+s}

// Voice leading: lines never cross, every note goes somewhere, and the total distance is as small as it can be.
function threads(a,b){
  const n=a.length,m=b.length,D=[...Array(n)].map(()=>Array(m).fill(1e9)),B=[...Array(n)].map(()=>Array(m));
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const c=Math.abs(a[i]-b[j]);if(!i&&!j){D[0][0]=c;continue}
    let v=1e9,w=null;if(i&&j&&D[i-1][j-1]<v){v=D[i-1][j-1];w=[i-1,j-1]}if(i&&D[i-1][j]<v){v=D[i-1][j];w=[i-1,j]}if(j&&D[i][j-1]<v){v=D[i][j-1];w=[i,j-1]}D[i][j]=v+c;B[i][j]=w}
  const out=[];let p=[n-1,m-1];while(p){out.push([a[p[0]],b[p[1]]]);p=B[p[0]][p[1]]}
  return{pairs:out.reverse(),cost:D[n-1][m-1]}}
function smooth(from,root,toks,o={}){ // the voicing of a chord that moves least from the one before it
  const A=[...from].sort((x,y)=>x-y),pcs=uniq(toks.map(t=>mod(root+deg(t).pc))),bp=o.bass!=null?mod(o.bass):root;let b;
  if(o.bass!=null)b=o.bass;else{let w=1e9;for(let x=28;x<=64;x++)if(mod(x)===bp){const z=Math.abs(x-A[0])+.9*Math.max(0,45-x)+.5*Math.max(0,x-57);if(z<w){w=z;b=x}}} // near the last bass note, without drifting off the bottom
  let up=pcs.filter(p=>p!==bp);const want=Math.min(4,A.length-1);for(const p of[root,mod(root+7)])if(up.length<want&&pcs.includes(p))up=[...up,p];
  const U=A.slice(1).length?A.slice(1):[A[0]+7],mid=sum(U)/U.length,goal=Math.min(74,Math.max(60,mid)),lo=Math.max(b+3,Math.min(U[0],goal)-9),hi=Math.min(100,Math.max(lo+(up.length>3?23:13),Math.max(U[U.length-1],goal)+8));
  const spots=up.map(p=>{const r=[];for(let m=lo;m<=hi;m++)if(mod(m)===p)r.push(m);return r});let best=null,bc=1e9;
  const walk=(i,got)=>{if(i===spots.length){const v=[...got].sort((x,y)=>x-y);if(new Set(v).size<v.length)return;
      const t=threads(U,v);let c=t.cost+.25*Math.abs(sum(v)/v.length-goal);for(const[x,y]of t.pairs)if(Math.abs(x-y)>5)c+=2;
      const all=[b,...v];for(let j=1;j<all.length;j++){const g=all[j]-all[j-1];if(all[j-1]<48&&g<7)c+=g<5?5:1.5;else if(all[j-1]<55&&g<3)c+=3;else if(g===1)c+=.8;if(g>12&&j>1)c+=1.5}
      if(c<bc){bc=c;best=v}return}
    for(const m of spots[i])walk(i+1,[...got,m])};
  walk(0,[]);if(!best)return null;
  const midis=[b,...best],t=threads(A,midis),kept=midis.filter(m=>A.includes(m)).length,us=threads(U,best);
  return{midis,pairs:t.pairs,kept,near:Math.max(0,1-(us.cost+.3*Math.min(6,Math.abs(b-A[0])))/(U.length*2.6)),far:Math.max(...us.pairs.map(([x,y])=>Math.abs(x-y)))}}

// Chords described only by how they relate to the one that is sounding, whatever the key.
const M3=['','maj7','maj9'],m3=['m','m7','m9'],D7=['7','7','9'];
const KIN={maj:[[0,m3,'Same root, turned minor.','Only the 3rd moves.'],[4,m3,'A close minor relative.','Only the root moves, down a half step.'],[9,m3,'Its relative minor.','Only the 5th moves, up a whole step.'],[1,m3,'The slide. The 3rd stays put while the root and 5th climb a half step.',''],
    [8,m3,'As strange as a close move gets.','No note is shared, yet every voice moves only a half step.'],[5,m3,'A minor chord a 5th below. Tender and a little sad.','The root stays and the others lift a half step.'],
    [4,M3,'A 3rd away and still major. A sudden change of light.',''],[8,M3,'A 3rd below and still major. Big and heroic.',''],[3,M3,'A 3rd above and still major. Bold and bluesy.',''],[9,M3,'A 3rd below and still major. Warm and unexpected.',''],
    [2,M3,'The whole chord climbs a whole step. Bright and lifting.',''],[1,M3,'The whole chord climbs a half step. Like the last chorus going up.',''],[6,M3,'The far side of the circle of fifths. As far from here as you can go.','']],
  min:[[0,M3,'Same root, turned major.','Only the 3rd moves.'],[8,M3,'A close major relative.','Only the 5th moves, up a half step.'],[3,M3,'Its relative major.','Only the root moves, down a whole step.'],[11,M3,'The slide. The 3rd stays put while the root and 5th fall a half step.',''],
    [4,M3,'As strange as a close move gets.','No note is shared, yet every voice moves only a half step.'],[7,M3,'A major chord a 5th above. It turns straight back.','The 5th stays and the others fall a half step.'],
    [3,m3,'A 3rd above and still minor. The floor tilts.',''],[4,m3,'A 3rd above and still minor. Cold and distant.',''],[8,m3,'A 3rd below and still minor. Dark on dark.',''],[9,m3,'A 3rd below and still minor. Mysterious.',''],
    [2,m3,'The whole chord climbs a whole step. Restless.',''],[10,m3,'The whole chord drops a whole step. Sinking.',''],[6,m3,'The far side of the circle of fifths. As far from here as you can go.','']]};
KIN.dom=[[5,D7,'Another 7th chord a 5th below. You can keep falling like this for as long as you like.',''],[6,D7,'The tritone swap. The 3rd and 7th stay and trade jobs.',''],[3,D7,'Another 7th chord a 3rd above. Same family, new light.',''],[10,D7,'The same chord a whole step lower. Bluesy.','']];
KIN.sus=KIN.sus2=KIN.aug=KIN.augmaj=KIN.maj.filter(([d,f])=>f===M3&&[1,2,6].includes(d)).map(([d,f,a])=>[d,f,a.replace('The whole chord','The root'),'']);
const TINT={maj:['add9','6','6/9','maj7','maj9','maj7♯11','sus2','sus4','aug'],min:['m(add9)','m7','m9','m11','m6','m(maj7)','sus2'],dom:['9','13','7sus4','7♯9','7♭9','7♯5','7♯11','7♭9♭13'],hdim:['m9♭5','m11♭5','dim7','m7'],dim:['dim7','m7♭5','dim7(9)','m'],aug:['','7♯5','maj7♯5'],augmaj:['maj7','aug','maj9♯5'],sus:['','m','7sus4','9sus4','add9'],sus2:['','m','add9','maj9']};
const LANES=[['move','Keep moving','What the ear expects next.'],['settle','Settle','Somewhere to land and breathe.'],['tense','Build tension','Chords that lean hard towards another one.'],['dark','Go darker','Lower the light.'],['light','Go brighter','Let more light in.'],['turn','Surprise','Step outside the key for a moment.'],['bass','Walk the bass','The lowest note takes a step and the chord follows.'],['close','Barely move','The least movement your fingers can make.'],['stay','Stay and recolour','Same root, new colour.'],['back','Lead back','Chords that connect this one to the start of your progression.']];
const HUE={maj:0,dom:0,sus:-.4,sus2:0,aug:1,augmaj:1,min:-2.2,hdim:-2.8,dim:-3};
const fifthsAt=n=>[0,2,4,-1,1,3,5][n.l]+7*n.a;
const rand=s=>{let x=Math.imul(s^0x9e3779b9,0x85ebca6b);x^=x>>>13;x=Math.imul(x,0xc2b2ae35);return((x^x>>>16)>>>0)/4294967296};
function nearest(from,root,toks){let best=null;const A=[...from].sort((x,y)=>x-y);
  for(let d=-3;d<=3;d++){const b=A[0]+d;if(b<28||!toks.some(t=>mod(root+deg(t).pc)===mod(b)&&/^b?3$|^[b#]?5$|^b*7$|^1$|^4$|^6$/.test(t)))continue;const v=smooth(A,root,toks,{bass:b});if(!v)continue;const cost=sum(v.pairs.map(([x,y])=>Math.abs(x-y)))+(mod(b)===root?0:.6);if(!best||cost<best.cost)best={...v,cost}}
  return best}
const levelOf=c=>!plainChord(c)?0:c.toks.length>4||c.toks.some(t=>/^[b#]?(9|11|13)$/.test(t))&&c.toks.some(t=>/^b*7$/.test(t))?2:c.toks.length>3?1:0;
const flowOf=(k,a,b,da)=>{ // how naturally b follows a
  const e=OFF[k.m].find(x=>x.id===a);if(a&&NX[k.m][a]?.[b])return NX[k.m][a][b];
  if(e?.to){const sub={V:['Vsus','V+'],I:['vi','Vsus'],i:['VI']}[e.to]||[];return b===e.to?1:sub.includes(b)?.55:.15}
  return a&&NX[k.m][a]?.1:{5:.7,2:.45,10:.4,1:.4,11:.4,8:.4,9:.4,7:.45,4:.35,3:.35,6:.2,0:.2}[da]};
function chordIn(k,id,level,strict){ // one of the key's chords as something that can be played; strict keeps textbook spellings such as E♯dim and D♯7 with its double sharp, where the other tabs write what lead sheets do
  const raw=id.match(/^([b#]*\d):(.*)$/),e=raw?{id,d:raw[1],forms:[raw[2],raw[2],raw[2]],g:'x',fn:'T',say:''}:OFF[k.m].find(x=>x.id===id),type=bySym(e.forms[level]),T0=tonic(k),n=noteAt(T0,e.d),toks=toksOf(type);
  const fine=strict?Math.abs(n.a)<2:!ODD.test(nm(n))&&toks.every(t=>Math.abs(noteAt(n,t).a)<2),root=pcOf(n);return{e,type,root,n:fine?n:rootFor(root,toks),by:n,toks}}
const shortName=(k,id)=>{const{n,e}=chordIn(k,id,0);return nm(n)+(['','7'].includes(e.forms[0])?'':e.forms[0])};
function sayOf(k,e){
  if(e.say)return e.say;const t=shortName(k,e.to);
  return e.g==='s'?`It points straight at ${t}, as if ${t} were home for a moment.`:`A passing chord. Its notes squeeze up into ${t}.`}

// The classic moves talk about I and V. When the key says the chord has another job, describe the move without them.
function inThisKey(c,k,q,m){
  const d=mod(m.h.root-c.rootPc),low=/^m(?!aj)/.test(TYPES[m.h.id].sym),toks=toksOf(TYPES[m.h.id]),X=nm(rootFor(m.h.root,toks))+(low?'m':''),id=q+d+(low?'m':'');
  const home={dom2m:c.rootPc+5,hdim5:c.rootPc+10}[id]??m.h.root,Y=nm(rootFor(mod(c.rootPc+10),['1','b3','5']));
  const say={dom5:`Falls a 5th, the strongest way out of a 7th chord. ${X} feels like home for a moment.`,dom11:'Slides down a half step, as a tritone substitute does.',dom2m:'Dodges the chord the ear expected and steps up instead.',dom2:'Climbs a whole step, as a backdoor ending does.',
    dim1:`Up a half step. ${X} feels like home for a moment.`,hdim5:`The two together make a ii–V that aims at ${Y}m.`,sus5:'Skips the release and falls a 5th.',augmaj9:'Settles on the minor chord it almost contains.'};
  say.dom5m=say.dom5;say.dim1m=say.hdim1=say.dim1;say.augmaj9m=say.augmaj9;
  if(say[id]&&mod(home)!==k.t)return m.h.root===k.t?null:say[id]; // going home is described as going home
  return `${m.title}. ${m.why}`}
// c: the chord to go on from. o: key, level (size of chord), wild 0–2, seed, keep (a note to hold), first (start of the progression), want (one lane, or all), n per lane
function ideas(c,o){
  const k=o.key,L=o.level,wild=o.wild??1,seed=o.seed||0,from=c.midis,me=seat(c,k),q=plainChord(c)?kind(c)||'maj':'maj',pcs0=maskOf(pcsOf(from)),pool=[];
  const light=(n,toks)=>lightOf(k,n,toks),mine=light(c.root,c.toks);
  const add=(root,type,n,x)=>{
    const toks=toksOf(type),pcs=toks.map(t=>mod(root+deg(t).pc));if(maskOf(pcs)===pcs0)return;
    if(o.keep!=null&&!pcs.includes(mod(o.keep)))return;
    const old=pool.find(p=>p.root===root&&p.type===type);if(old){if(x.g==='l')Object.assign(old,{local:x.say,flow:Math.max(old.flow,x.flow)});else if(x.g==='r')old.kin=x.say;return}
    const v=smooth(from,root,toks);if(!v)return;
    n=n||rootFor(root,toks);const id=x.id||seat({rootPc:root,toks,type,suffix:type.sym},k);
    pool.push({root,type,toks,n,id,out:outOf(pcs,k,x.fn==='D'||id==='V'||id==='vii°'),glow:light(n,toks)-mine,...v,...x})};
  for(const e of OFF[k.m]){const x=chordIn(k,e.id,L);add(x.root,x.type,x.n,{id:e.id,g:e.g,fn:e.fn,to:e.to,say:sayOf(k,e),flow:flowOf(k,me,e.id,mod(x.root-c.rootPc))})}
  if(plainChord(c)&&!/^(maj|min)$/.test(q))for(const m of moves(c)){const s=TYPES[m.h.id].sym,f=[M3,m3].find(z=>z.includes(s)),dd=mod(m.h.root-c.rootPc),exact=dd===0||s==='9'||q==='dim'&&s==='7'||q==='aug'&&dd===9,sy=exact?s:f?f[L]:s==='7'?D7[L]:s,local=inThisKey(c,k,q,m);if(!local)continue;add(m.h.root,bySym(sy),null,{g:'l',fn:/home|Resolve|minor$|major$/.test(m.title)?'T':'S',say:local,flow:outOf(toksOf(bySym(sy)).map(t=>mod(m.h.root+deg(t).pc)),k,true)?.4:.85})}
  for(const[d,f,a,b]of KIN[q]||[])add(mod(c.rootPc+d),bySym(f[L]),null,{g:'r',fn:'S',say:a+(L===0&&b&&c.toks.length===3&&from.length===3?' '+b:''),flow:.3});
  const fee=p=>p.out*[.9,.22,.03][wild],calm=p=>wild>0||p.out===0||p.g==='l',noise=(p,i)=>seed?rand(seed*977+p.root*31+p.type.id*7+i*131)*.55:0;
  const home=k.m==='major'?'I':'i',first=o.first&&o.first.rootPc!=null?seat(o.first,k):null;
  const S={
    move:p=>calm(p)?p.flow*1.5+p.near*.3-fee(p):null,
    settle:p=>calm(p)&&(p.fn==='T')&&p.g!=='u'?1+(p.id===home?.6:0)+p.flow*.7+p.near*.2-fee(p):null,
    tense:p=>calm(p)&&(p.fn==='D'||/dom|dim|aug/.test(kindOf(p.toks)))?.8+p.flow*.6+(p.g==='s'?.25:0)+p.near*.2-fee(p)*.5:null,
    dark:p=>calm(p)&&p.glow<-1.1?.55*Math.min(4,-p.glow)/4+p.flow*.6+p.near*.35-fee(p)*.5:null,
    light:p=>calm(p)&&p.glow>1.1?.55*Math.min(4,p.glow)/4+p.flow*.6+p.near*.35-fee(p)*.5:null,
    turn:p=>p.out>0&&p.g!=='d'&&!(wild===0&&p.g!=='b')?.35*Math.min(3,p.out)/3+p.near*.6+(p.g==='r'?[0,.2,.5][wild]:0)+(p.g==='b'?[.5,.15,0][wild]:0)+(p.g==='s'?-.15:0):null,
    close:p=>{if(p.root===c.rootPc&&p.g!=='r'||!calm(p))return null;p.tight||=nearest(from,p.root,p.toks)||p;const z=p.tight.cost;return z==null?null:2-z*.22-fee(p)*.5+(p.g==='d'?.1:0)},
    back:p=>first&&calm(p)&&p.id&&p.id!==first&&!(p.root===o.first.rootPc)?p.flow*.7+flowOf(k,p.id,first,mod(o.first.rootPc-p.root))*1.2+p.near*.15-fee(p)*.6:null};
  const item=(p,say,bass)=>{const hint={k:'t',root:p.root,id:p.type.id,sp:nm(p.n)},x=finish(build(hint),p.midis);return{h:hint,midis:p.midis,pairs:p.pairs,sym:x.sym,num:numeral(x,k),say,kept:p.kept,far:p.far,notes:x.notes,id:p.id}};
  const used=new Set(),out=[],n=o.n||2,only=o.want&&o.want!=='all';
  const tell=(p,lane)=>lane==='turn'&&p.kin||(p.local&&/dom|dim|aug|sus|hdim/.test(q)?p.local:p.say);
  LANES.forEach(([id,title,about],li)=>{
    if(only&&o.want!==id||id==='back'&&(!first||me===first&&!only))return;let got=[];
    if(id==='stay'){
      const syms=(TINT[q]||[]).filter(s=>s!==c.type?.sym);got=syms.map((s,i)=>({s,w:seed?rand(seed*53+i):1-i*.05})).sort((a,b)=>b.w-a.w).map(({s})=>{const type=bySym(s),toks=toksOf(type);if(o.keep!=null&&!toks.some(t=>mod(c.rootPc+deg(t).pc)===mod(o.keep)))return null;const v=smooth(from,c.rootPc,toks);if(!v)return null;
        return item({root:c.rootPc,type,n:c.root,...v},type.blurb.split(/(?<=\.) /)[0])}).filter(Boolean)}
    else if(id==='bass'){
      const L2=pool.filter(p=>p.id&&calm(p)&&(wild===2||/[dbs]/.test(p.g)));
      for(const d of seed%2?[2,-1,1,-2,0]:[-1,-2,1,2,0]){const b=from[0]+d;if(b<24||b>64)continue;
        const L3=L2.filter(p=>p.toks.some(t=>mod(p.root+deg(t).pc)===mod(b)&&/^b?3$|^[b#]?5$|^b*7$|^1$/.test(t))&&!(d===0&&p.root===c.rootPc)).map((p,i)=>[p,p.flow+(mod(b)===p.root?.1:.2)-fee(p)+noise(p,i)-(got.some(g=>g.h.root===p.root)?.6:0)]).sort((a,z)=>z[1]-a[1]);
        for(const[p]of L3.slice(0,only?2:1)){const v=smooth(from,p.root,p.toks,{bass:b});if(v)got.push(item({...p,...v},(d?`The bass goes ${d<0?'down':'up'} a ${Math.abs(d)===1?'half':'whole'} step. `:'The bass holds while the chord above it changes. ')+p.say.split(/(?<=\.) /)[0]))}}}
    else{const f=S[id];got=pool.map((p,i)=>{const w=f(p);return w==null?null:[p,w+noise(p,li)]}).filter(Boolean).sort((a,b)=>b[1]-a[1]).filter(([p])=>only||id==='close'||id==='settle'&&p.id===home||!used.has(p.root+p.type.sym)).slice(0,only?8:n).map(([p])=>{used.add(p.root+p.type.sym);return item(id==='close'?{...p,...p.tight}:p,tell(p,id))})}
    got=got.slice(0,only?8:n);if(got.length)out.push({id,title,about,items:got})});
  return out}

// Free exploring: eight places to go from here, each with a direction. Up is brighter, down is darker, left is calmer and
// right is more restless. o: key, wild 0–2, seed, been (chords heard lately, newest last)
const ROAM=[ // which kind of idea fills each of the eight places, from close to far
  ['move','settle','close','stay','move','tense','light','dark','bass','close'],
  ['move','turn','tense','stay','light','dark','close','bass','settle','turn'],
  ['turn','dark','turn','light','tense','turn','close','bass','stay','turn']],
  MOODS={move:'Natural next',settle:'Restful',tense:'Tense',dark:'Darker',light:'Brighter',turn:'Surprise',bass:'Bass steps',close:'Barely moves',stay:'New colour'};
const lightOf=(k,n,toks)=>sum(toks.map(t=>fifthsAt(noteAt(n,t))))/toks.length-fifthsAt(tonic(k))-(k.m==='minor'?3:0)+(HUE[kindOf(toks)]||0);
const EDGE={maj:0,min:.1,sus2:.3,sus:.7,augmaj:1.6,dom:1.9,hdim:2.2,aug:2.5,dim:2.9};
function wander(c,o){
  const k=o.key,L=levelOf(c),s=(o.seed||0)*2+1,been=(o.been||[]).slice(-5),name=x=>x.rootPc+':'+maskOf(pcsOf(x.midis)),seen=new Set([name(c),...been.map(name)]),out=[];
  const other=[0,1,2].filter(x=>x!==L)[rand(s*61)<.5?0:1],sets=[L,other].map((lv,j)=>Object.fromEntries(ideas(c,{key:k,level:lv,wild:o.wild,seed:s+j,n:6}).map(l=>[l.id,l.items]))); // half the chords match the size of this one, half do not
  const take=(id,j)=>{for(const x of sets[j][id]||[]){const y={rootPc:x.h.root,midis:x.midis},n=name(y);if(seen.has(n)||out.filter(z=>z.h.root===x.h.root).length>1)continue;seen.add(n);out.push({...x,mood:MOODS[id],type:TYPES[x.h.id]});return true}return false};
  ROAM[o.wild].forEach((id,i)=>{if(out.length<8)take(id,i%2)||take(id,1-i%2)});
  for(const j of[0,1])for(const id in MOODS)while(out.length<8&&take(id,j));
  for(const x of out){const toks=toksOf(x.type),q=kindOf(toks),n=parse(x.h.sp),job=OFF[k.m].find(e=>e.id===x.id)?.fn;x.glow=lightOf(k,n,toks);x.edge=(EDGE[q]??1)+(job==='D'?.8:job==='T'?-.6:0)+.25*outOf(pcsOf(x.midis),k,job==='D');if(x.mood===MOODS.tense&&x.edge<1)x.mood='Soft pull'}
  // four pairs of seats, brightest pair on top, the calmer one of each pair on the left
  const by=[...out].sort((a,b)=>b.glow-a.glow),rows=[[],[],[],[]];by.forEach((x,i)=>rows[i>>1].push(x));
  return rows.flatMap((r,i)=>r.sort((a,b)=>a.edge-b.edge).map((x,j)=>({...x,place:i*2+j})))}

// Whole progressions to borrow. End: 1 means it is a way of finishing, otherwise it goes round and round.
const PATHS=`Four-chord loop|major|I V vi IV||Behind a huge number of pop songs.
50s progression|major|I vi IV V||The doo-wop changes, also known as the Stand by Me changes.
Royal road|major|IV V iii vi||A favourite in Japanese pop. It never quite lands on home.
Hopscotch|major|IV V vi I||Common in pop since about 2010.
Jazz landing|major|ii V I|1|ii–V–I, the most used ending in jazz.
Turnaround|major|I vi ii V||Two or four bars that spin you back to the start.
Falling fifths|major|iii vi ii V I|1|Every root drops a 5th.
Just the Two of Us|major|IV V/vi vi v V/IV||The changes of that song. In Japan they are named after Marunouchi Sadistic.
Plagal sigh|major|I IV iv I|1|IV turns minor on the way home. Bittersweet every time.
Creep changes|major|I V/vi IV iv||One note keeps climbing, then sinks back.
Heroic lift|major|♭VI ♭VII I|1|Two big steps up to home. Fans call it the Mario cadence.
Double plagal|major|♭VII IV I|1|A rock ending that arrives from the soft side.
Backdoor|major|iv ♭VII I|1|A jazz ending that slips home from a whole step below.
Tritone slide|major|ii ♭II7 I|1|The bass walks down by half steps.
Chromatic climb|major|I ♯I°7 ii V||The bass creeps up from home.
Lydian cadence|major|I V/V IV I|1|A bright major II that floats down through IV.
Canon|major|I V vi iii IV I IV V||The eight chords of Pachelbel’s Canon.
Coltrane changes|major|I b3:7 ♭VI V/iii 3:maj7 V||Three keys, each a major 3rd apart, in one lap.
Andalusian cadence|minor|i VII VI V||Four steps down. Flamenco lives on it.
Minor pop loop|minor|i VI III VII||The four-chord loop heard from its minor side.
Minor landing|minor|ii° V i|1|ii–V–i, the minor ending in jazz.
Falling fifths in minor|minor|iv VII III VI ii° V i|1|The long fall used in Autumn Leaves.
Dorian shuttle|minor|i IV||Two chords, back and forth. Cool and endless.
Aeolian shuttle|minor|i VII VI VII||Down two steps and back up.
Royal road in minor|minor|VI VII v i||The Japanese favourite, landing on the minor chord.
Romanesca|minor|III VII i V||A Renaissance bass that still sounds good.
La Folia|minor|i V i VII III VII i V||A tune that composers have varied for over 300 years.
Spanish step|minor|♭II i|1|Falls to home from a half step above.
Hotel changes|minor|i V VII IV VI III iv V||The verse of Hotel California, in any key.`.split('\n').map(l=>{const[name,m,ids,end,about]=l.split('|');return{name,m,ids:ids.split(' '),end:!!end,about}});
const lay=(c,k,ids,level,after)=>{let f=c.midis;return ids.map((id,i)=>{const to=ids[i+1]||after,nx=to&&{rootPc:chordIn(k,to,0).root};const x=chordIn(k,id,level),v=smooth(f,x.root,x.toks);f=v.midis;const h={k:'t',root:x.root,id:x.type.id,sp:nm(x.n)},y=finish(build(h),v.midis);return{h,midis:v.midis,sym:y.sym,num:numeral(y,k,nx),notes:y.notes}})};
function paths(c,o){
  const k=o.key,me=seat(c,k),seed=o.seed||0,out=[],alike={'V/vi':'V/vi',Vsus:'V','V+':'V','iiø':'ii','I+':'I'};
  if(me){ // one invented on the spot: a weighted walk that ends somewhere useful
    const E=OFF[k.m],ids=[];let at=me;const first=o.first&&seat(o.first,k)||(k.m==='major'?'I':'i');
    for(let i=0;i<3;i++){const L=E.filter(e=>e.id!==at&&e.id!==me&&!ids.includes(e.id)&&e.g!=='u').map((e,j)=>{const x=chordIn(k,e.id,0),om=outOf(x.toks.map(t=>mod(x.root+deg(t).pc)),k,e.fn==='D');return[e.id,flowOf(k,at,e.id,5)+(i===2?flowOf(k,e.id,first,5)*.9-(e.id===first?1:0):0)-om*[1,.18,-.05][o.wild??1]+rand((seed+1)*7919+i*389+j*41)*.75]}).sort((a,b)=>b[1]-a[1]);at=L[0][0];ids.push(at)}
    out.push({name:'Made up for you',about:`Three chords that lead ${o.first?'back to the start':'towards home'}. Press New ideas for another.`,chords:lay(c,k,ids,o.level,first)})}
  const fit=PATHS.filter(p=>p.m===k.m).map((p,i)=>{let j=p.ids.indexOf(me);if(j<0)j=p.ids.indexOf(alike[me]);if(j<0||p.end&&j===p.ids.length-1)return null;const rest=p.end?p.ids.slice(j+1):[...p.ids.slice(j+1),...p.ids.slice(0,j)];if(rest.length<2&&p.ids.length>2)return null;return{p,rest,w:(j===0?.5:0)-i*.02+(seed?rand(seed*131+i)*1.4:0)}}).filter(Boolean).sort((a,b)=>b.w-a.w).slice(0,o.n||4);
  for(const{p,rest}of fit)out.push({name:p.name,about:p.about,chords:lay(c,k,rest,o.level,p.end?null:me)});
  return out}

const book=(k,level)=>{const h=chordIn(k,k.m==='major'?'I':'i',0),c={midis:voice(h.root,h.type)};return PATHS.filter(p=>p.m===k.m).map(p=>({name:p.name,about:p.about,chords:lay(c,k,p.ids,level,p.end?null:p.ids[0])}))};
// Moving single notes.
const LIMIT=5.2;
const clear=(c,max)=>!!c&&!!c.type&&c.type.fam!=='Intervals'&&!c.type.solo&&!c.title&&!c.rootless&&c.cost<=max;
function near1(cur,ms){let c=identify(ms);if(c&&c.rootPc===cur.rootPc&&c.rname!==cur.rname&&c.type&&c.h)c=identify(ms,{...c.h,sp:cur.rname});return c}
function around(cur,k){ // what each note turns the chord into when it moves a half or whole step
  const ms=cur.midis;if(ms.length<3||ms.length>7)return[];const m=k?inKey(k):0;
  return ms.map((x,i)=>({note:cur.notes[i],cells:[-2,-1,1,2].map(d=>{const y=x+d;if(ms.includes(y)||y<21||y>108||ms.some(z=>z!==x&&(z-x)*(z-y)<0))return null;const c=near1(cur,ms.map(z=>z===x?y:z));
    return clear(c,LIMIT)?{d,h:c.h,midis:c.midis,sym:c.sym,name:c.full,to:c.notes.find(n=>n.midi===y).name,home:!pcsOf(c.midis).some(p=>!(m>>p&1)),notes:c.notes}:null})})).reverse()}
function walks(cur){ // one voice walks by half steps while the others hold still
  const ms=cur.midis,out=[];if(ms.length<3||ms.length>6)return out;
  ms.forEach((x,i)=>{for(const d of[-1,1]){const L=[];let w=0;for(let s=1;s<4;s++){const y=x+d*s;if(ms.some(z=>z!==x&&(z===y||(z-x)*(z-y)<0))||y<21||y>108)break;const c=near1(cur,ms.map(z=>z===x?y:z));if(!clear(c,LIMIT))break;w+=c.cost+(c.rootPc===cur.rootPc?0:1.4)+(c.omit.length?1:0);L.push({h:c.h,midis:c.midis,sym:c.sym,notes:c.notes})}
    if(L.length>1)out.push({w:w/L.length-L.length*.9,name:`${i===0?'The bass':i===ms.length-1?'The top note':cur.notes[i].name} walks ${d<0?'down':'up'}`,chords:L})}});
  return out.sort((a,b)=>a.w-b.w).slice(0,4)}
return{ideas,flow:flowOf,wander,paths,book,named,rootIn,around,walks,guessKeys,keyName,numeral,seat,smooth,threads,levelOf,plainChord,LANES,OFF,PATHS,chordIn,inKey,lower,TYPES,FAM,SCALES,MODAL,DEF,mod,uniq,sum,deg,show,word,nm,pcOf,parse,plain,noteAt,rootFor,pcsOf,maskOf,bits,rot,byName,bySym,toksOf,identify,candidates,finish,build,symbol,voice,lead,nudges,moves,keys,scales,ratio,rough,setInfo,ATLAS,spread,hz,kind,cap,figure};
})();
