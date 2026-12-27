// ─── Constants — static data only, no imports ─────────────────────────────────

// Two-letter code, state, capital.
const US_STATES = [
  ['AL','Alabama','Montgomery'],['AK','Alaska','Juneau'],['AZ','Arizona','Phoenix'],
  ['AR','Arkansas','Little Rock'],['CA','California','Sacramento'],['CO','Colorado','Denver'],
  ['CT','Connecticut','Hartford'],['DE','Delaware','Dover'],['FL','Florida','Tallahassee'],
  ['GA','Georgia','Atlanta'],['HI','Hawaii','Honolulu'],['ID','Idaho','Boise'],
  ['IL','Illinois','Springfield'],['IN','Indiana','Indianapolis'],['IA','Iowa','Des Moines'],
  ['KS','Kansas','Topeka'],['KY','Kentucky','Frankfort'],['LA','Louisiana','Baton Rouge'],
  ['ME','Maine','Augusta'],['MD','Maryland','Annapolis'],['MA','Massachusetts','Boston'],
  ['MI','Michigan','Lansing'],['MN','Minnesota','Saint Paul'],['MS','Mississippi','Jackson'],
  ['MO','Missouri','Jefferson City'],['MT','Montana','Helena'],['NE','Nebraska','Lincoln'],
  ['NV','Nevada','Carson City'],['NH','New Hampshire','Concord'],['NJ','New Jersey','Trenton'],
  ['NM','New Mexico','Santa Fe'],['NY','New York','Albany'],['NC','North Carolina','Raleigh'],
  ['ND','North Dakota','Bismarck'],['OH','Ohio','Columbus'],['OK','Oklahoma','Oklahoma City'],
  ['OR','Oregon','Salem'],['PA','Pennsylvania','Harrisburg'],['RI','Rhode Island','Providence'],
  ['SC','South Carolina','Columbia'],['SD','South Dakota','Pierre'],['TN','Tennessee','Nashville'],
  ['TX','Texas','Austin'],['UT','Utah','Salt Lake City'],['VT','Vermont','Montpelier'],
  ['VA','Virginia','Richmond'],['WA','Washington','Olympia'],['WV','West Virginia','Charleston'],
  ['WI','Wisconsin','Madison'],['WY','Wyoming','Cheyenne']
];

export const BUILTIN_DECKS = [
  { id: 'b-capitals', name: 'World Capitals', pairs: [
    {k:'France',v:'Paris'},{k:'Japan',v:'Tokyo'},{k:'Germany',v:'Berlin'},
    {k:'Brazil',v:'Brasilia'},{k:'Australia',v:'Canberra'},{k:'Canada',v:'Ottawa'},
    {k:'Italy',v:'Rome'},{k:'Spain',v:'Madrid'},{k:'China',v:'Beijing'},
    {k:'India',v:'New Delhi'},{k:'Mexico',v:'Mexico City'},{k:'Egypt',v:'Cairo'},
    {k:'Russia',v:'Moscow'},{k:'UK',v:'London'},{k:'Greece',v:'Athens'},
    {k:'Norway',v:'Oslo'},{k:'Poland',v:'Warsaw'},{k:'Thailand',v:'Bangkok'},
    {k:'Kenya',v:'Nairobi'},{k:'Argentina',v:'Buenos Aires'}
  ]},
  { id: 'b-easy-math', name: 'Easy Math', pairs: [
    {k:'2 + 3',v:'5'},{k:'4 + 5',v:'9'},{k:'6 + 3',v:'9'},{k:'7 + 2',v:'9'},
    {k:'5 + 5',v:'10'},{k:'8 + 4',v:'12'},{k:'6 + 7',v:'13'},{k:'9 + 5',v:'14'},
    {k:'8 + 8',v:'16'},{k:'9 + 7',v:'16'},{k:'10 + 6',v:'16'},{k:'12 + 5',v:'17'},
    {k:'5 − 2',v:'3'},{k:'8 − 3',v:'5'},{k:'9 − 4',v:'5'},{k:'10 − 7',v:'3'},
    {k:'11 − 5',v:'6'},{k:'12 − 8',v:'4'},{k:'13 − 6',v:'7'},{k:'14 − 9',v:'5'},
    {k:'15 − 7',v:'8'},{k:'16 − 8',v:'8'},{k:'18 − 9',v:'9'},{k:'20 − 6',v:'14'}
  ]},
  { id: 'b-math', name: 'Multiplication', pairs: [
    {k:'3 × 3',v:'9'},{k:'3 × 4',v:'12'},{k:'4 × 4',v:'16'},{k:'4 × 6',v:'24'},
    {k:'6 × 6',v:'36'},{k:'6 × 7',v:'42'},{k:'7 × 7',v:'49'},{k:'7 × 8',v:'56'},
    {k:'8 × 8',v:'64'},{k:'8 × 9',v:'72'},{k:'9 × 9',v:'81'},{k:'6 × 8',v:'48'}
  ]},
  { id: 'b-elements', name: 'Elements', pairs: [
    {k:'H',v:'Hydrogen'},{k:'He',v:'Helium'},{k:'Li',v:'Lithium'},{k:'C',v:'Carbon'},
    {k:'N',v:'Nitrogen'},{k:'O',v:'Oxygen'},{k:'Na',v:'Sodium'},{k:'Fe',v:'Iron'},
    {k:'Au',v:'Gold'},{k:'Ag',v:'Silver'},{k:'Cu',v:'Copper'},{k:'K',v:'Potassium'},
    {k:'Ca',v:'Calcium'},{k:'Mg',v:'Magnesium'},{k:'Al',v:'Aluminium'},{k:'Zn',v:'Zinc'}
  ]},
  { id: 'b-state-codes', name: 'US State Abbreviations', pairs: US_STATES.flatMap(([code, name]) => [
    {k: name + ' in two letters', v: code},
    {k: 'Which state is ' + code + '?', v: name}
  ])},
  { id: 'b-state-capitals', name: 'US State Capitals', pairs: US_STATES.map(([, name, capital]) => (
    {k: 'Capital of ' + name, v: capital}
  ))}
];

// On until the player chooses. The US state decks wait to be picked: they are
// long enough to crowd out everything else.
export const DEFAULT_DECK_IDS = ['b-capitals', 'b-easy-math', 'b-math', 'b-elements'];

export const T9_MAP = {
  '2':['a','b','c'],'3':['d','e','f'],'4':['g','h','i'],
  '5':['j','k','l'],'6':['m','n','o'],'7':['p','q','r','s'],
  '8':['t','u','v'],'9':['w','x','y','z']
};

export const T9_KEYS = [
  {n:'1',l:'',id:'t9-key-next'},{n:'2',l:'ABC'},{n:'3',l:'DEF'},
  {n:'4',l:'GHI'},{n:'5',l:'JKL'},{n:'6',l:'MNO'},
  {n:'7',l:'PQRS'},{n:'8',l:'TUV'},{n:'9',l:'WXYZ'},
  {n:'⌫',l:'',a:'back'},{n:'0',l:''},{n:'✓',l:'',a:'ok'}
];

export const TTYPES = [
  {name:'Basic', color:'#a58bff',side:'#5b3fa8',range:95, dmg:14,rate:1.4, streak:0},
  {name:'Rapid', color:'#ff8570',side:'#9c2850',range:62, dmg:7, rate:0.45,streak:3},
  {name:'Sniper',color:'#ffd166',side:'#c97a3a',range:165,dmg:38,rate:2.4, streak:5},
  {name:'Splash',color:'#6ff5d0',side:'#1f7a78',range:82, dmg:18,rate:1.6, streak:8, splash:true}
];

export const TR = 14;
export const ER_X = 11, ER_Y = 8, PR = 4;
export const RING_ANGLES = 12;
export const RINGS = [1.22, 1.46];
