export const STATS = [
  ['pow', 'Schlagkraft'],
  ['spd', 'Schnelligkeit'],
  ['sta', 'Ausdauer'],
  ['chin', 'Kinn'],
  ['def', 'Defensive'],
  ['ref', 'Reflexe'],
  ['iq', 'Boxverstand'],
  ['heart', 'Herz'],
];

export const WEIGHTS = [
  { n: 'Fliegengewicht', kg: 50.8, pow: -8, spd: 8, chin: -4, money: 0.6 },
  { n: 'Bantamgewicht', kg: 53.5, pow: -6, spd: 7, chin: -3, money: 0.65 },
  { n: 'Federgewicht', kg: 57.2, pow: -5, spd: 6, chin: -2, money: 0.75 },
  { n: 'Leichtgewicht', kg: 61.2, pow: -3, spd: 4, chin: -1, money: 0.9 },
  { n: 'Weltergewicht', kg: 66.7, pow: 0, spd: 2, chin: 0, money: 1.1 },
  { n: 'Mittelgewicht', kg: 72.6, pow: 2, spd: 0, chin: 1, money: 1.1 },
  { n: 'Supermittelgewicht', kg: 76.2, pow: 3, spd: -1, chin: 2, money: 1.15 },
  { n: 'Halbschwergewicht', kg: 79.4, pow: 4, spd: -2, chin: 2, money: 1.0 },
  { n: 'Cruisergewicht', kg: 90.7, pow: 6, spd: -4, chin: 3, money: 0.9 },
  { n: 'Schwergewicht', kg: 0, pow: 9, spd: -6, chin: 4, money: 1.6 },
];

export const STYLES = {
  allround: {
    n: 'Allrounder',
    d: 'Ausgewogen – kein Schwachpunkt, keine Superwaffe.',
    bonus: { pow: 2, spd: 2, sta: 2, chin: 2, def: 2, ref: 2, iq: 2, heart: 2 },
    range: 1.38, aggr: 0.72, body: 0.3, counter: 0.4,
    combos: [['jab', 'cross'], ['jab', 'cross', 'hook'], ['jab'], ['bjab', 'hook'], ['hook', 'upper'], ['cross', 'bhook']],
    defense: 'mix',
  },
  outboxer: {
    n: 'Outboxer',
    d: 'Technischer Distanzboxer: Jab, Beinarbeit, wenig Risiko.',
    bonus: { spd: 5, def: 5, iq: 4, pow: -4, chin: -2 },
    range: 1.58, aggr: 0.55, body: 0.15, counter: 0.35,
    combos: [['jab'], ['jab', 'jab'], ['jab', 'cross'], ['jab', 'cross', 'hook'], ['jab', 'bjab'], ['jab', 'jab', 'cross']],
    defense: 'back',
  },
  slugger: {
    n: 'Puncher',
    d: 'Schwere Hände, gutes Kinn – aber langsam und offen.',
    bonus: { pow: 10, chin: 5, spd: -5, def: -3, iq: -1, heart: 2 },
    range: 1.24, aggr: 0.78, body: 0.25, counter: 0.3,
    combos: [['jab', 'cross'], ['hook'], ['jab', 'cross', 'hook'], ['cross', 'hook'], ['hook', 'upper'], ['bhook', 'hook'], ['jab', 'bcross', 'hook']],
    defense: 'block',
  },
  swarmer: {
    n: 'Druckmacher',
    d: 'Geht ständig nach vorn, bearbeitet den Körper, riesige Ausdauer.',
    bonus: { sta: 6, heart: 4, chin: 2, pow: 1, spd: -3, def: -7 },
    range: 1.12, aggr: 0.68, body: 0.33, counter: 0.15,
    combos: [['hook', 'hook'], ['bhook', 'hook'], ['bjab', 'bcross', 'hook'], ['upper', 'hook'], ['jab', 'cross', 'bhook'], ['bupper', 'hook']],
    defense: 'duck',
  },
  counter: {
    n: 'Konterboxer',
    d: 'Wartet auf Fehler und bestraft sie eiskalt.',
    bonus: { ref: 7, iq: 4, def: 2, sta: -3, pow: -2 },
    range: 1.44, aggr: 0.38, body: 0.2, counter: 0.85,
    combos: [['cross'], ['jab', 'cross'], ['hook'], ['cross', 'hook'], ['jab']],
    defense: 'slip',
  },
};

export const FIRST = ['Jonas', 'Deniz', 'Marek', 'Luca', 'Kofi', 'Rafael', 'Taras', 'Kenji', 'Marcus', 'Emre', 'Bastian', 'Nico', 'Andrés', 'Dmitri', 'Samuel', 'Yusuf', 'Tyrone', 'Miguel', 'Oskar', 'Arman', 'Leon', 'Malik', 'Pavel', 'Diego', 'Hamza', 'Viktor', 'Jamal', 'Tomasz', 'Ilias', 'Bruno', 'Carlos', 'Erik', 'Kwame', 'Sergio', 'Aleksandr', 'Felix', 'Joel', 'Ramón', 'Hakan', 'Nate', 'Mateo', 'Ivo', 'Abel', 'Ryo', 'Goran', 'Lamar', 'Benedikt', 'Anton', 'Elias', 'Omar', 'Sami', 'Jakub', 'Florin', 'Darius', 'Kai', 'Liam', 'Tariq', 'Zoran', 'Henrik', 'Eduardo', 'Kemal', 'Andrei', 'Gabriel', 'Mohamed', 'Aurelio', 'Desmond', 'Haruto', 'Nikola', 'Stefan', 'Ousmane', 'Rico', 'Vince', 'Adem', 'Mikkel', 'Jeremiah'];
export const LAST = ['Becker', 'Yılmaz', 'Kowalski', 'Moretti', 'Mensah', 'Ortega', 'Kovalenko', 'Tanaka', 'Johnson', 'Demir', 'Hoffmann', 'Petrović', 'Castillo', 'Volkov', 'Okafor', 'Aydın', 'Brooks', 'Herrera', 'Lindqvist', 'Sarkissian', 'Wagner', 'Haddad', 'Novak', 'Rojas', 'Benali', 'Morozov', 'Carter', 'Zieliński', 'Papadakis', 'Silva', 'Mendoza', 'Schmidt', 'Boateng', 'Ruiz', 'Ivanov', 'Krüger', 'Walker', 'Vargas', 'Şahin', 'Doyle', 'Abe', 'Nkosi', 'Wolff', 'Kaya', 'Marino', 'Asante', 'Jovanović', 'Rinaldi', 'Fischer', 'Öztürk', 'Popescu', 'Andersen', 'Diallo', 'Lewandowski', 'Vogel', 'Hashemi', 'Bianchi', 'Esposito', 'Mbeki', 'Kraus', 'Delgado', 'Nowak', 'Huber', 'Coleman', 'Sato', 'Celik', 'Baptiste', 'Richter', 'Kuznetsov', 'Brandt', 'Owusu', 'Navarro'];
export const NICKS = ['Der Hammer', 'Eisenfaust', 'Der Sturm', 'Kobra', 'Bulldozer', 'Der Professor', 'Dynamit', 'Der Schatten', 'Wirbelwind', 'Der Bär', 'Stahlkinn', 'Mamba', 'Kanonier', 'Der Henker', 'Blitz', 'Rasierklinge', 'Der Fels', 'Panther', 'Tornado', 'Der Metzger', 'Geist', 'Der Löwe', 'Viper', 'Granit', 'Die Spinne', 'Der Bulle', 'Teufelchen', 'Rakete', 'Wolf', 'Der Schmied', 'Abrissbirne', 'Der Doktor', 'Kaltblut', 'Hurrikan', 'Der Zahnarzt', 'Feuerwerk', 'Nachtschicht', 'Der Pirat', 'Skorpion', 'Der Mönch', 'Vulkan', 'Kaiser', 'Der Gentleman', 'Gewitter', 'Der Kranführer', 'Dampfhammer', 'Schneemann', 'Der Postbote', 'Bombe', 'Leise Hand', 'Der Architekt', 'Pitbull', 'Eiszeit', 'Lawine', 'Der Bäcker', 'Diamant'];
export const COUNTRIES = [
  ['GER', 'Deutschland'], ['AUT', 'Österreich'], ['SUI', 'Schweiz'], ['TUR', 'Türkei'], ['POL', 'Polen'],
  ['UKR', 'Ukraine'], ['USA', 'USA'], ['MEX', 'Mexiko'], ['GBR', 'Großbritannien'], ['CUB', 'Kuba'],
  ['GHA', 'Ghana'], ['PHI', 'Philippinen'], ['JPN', 'Japan'], ['KAZ', 'Kasachstan'], ['PUR', 'Puerto Rico'],
  ['BRA', 'Brasilien'], ['NGR', 'Nigeria'], ['FRA', 'Frankreich'], ['ITA', 'Italien'], ['ARM', 'Armenien'],
];

export const SKINS = ['#f3cfb1', '#e2ad86', '#c98d66', '#a96f48', '#7f4c2f', '#57331f'];
export const HAIRS = [
  ['kurz', 'Kurz'], ['glatze', 'Glatze'], ['locken', 'Locken'], ['iro', 'Irokese'], ['zopf', 'Dutt'], ['afro', 'Afro'], ['undercut', 'Undercut'], ['dreads', 'Dreads'],
];
export const HAIRCOLS = ['#1b1512', '#4a2e1c', '#8a5a2b', '#d6b25e', '#b03a1e', '#e8e4dc'];
export const KITCOLS = ['#c8102e', '#1f5fbf', '#f2c230', '#111111', '#f4f1ea', '#1b8a4f', '#7a3fb0', '#ff7a1a', '#0fb5c9', '#e94d8f'];

export const ORGS = [
  { id: 'WBF', n: 'Weltbox-Föderation', c: '#2e9b5f' },
  { id: 'IBR', n: 'Internationaler Boxrat', c: '#d4243c' },
  { id: 'WBV', n: 'Welt-Box-Verband', c: '#2f6fd6' },
  { id: 'GBO', n: 'Global Boxing Organisation', c: '#8b4fc4' },
];

export const MANAGERS = [
  { id: 'none', n: 'Kein Manager', d: 'Du verhandelst selbst. Wenige, schlechte Angebote.', cut: 0, q: 0, fame: 0, sign: 0 },
  { id: 'kalle', n: 'Onkel Kalle', d: 'Familienfreund. Kaum Kontakte, aber ehrlich.', cut: 0.1, q: 1, fame: 0, sign: 0 },
  { id: 'mira', n: 'Mira Stein', d: 'Junge Agentin mit Social-Media-Gespür. Bessere Sponsoren.', cut: 0.15, q: 2, fame: 8, sign: 1500, spons: 1.35 },
  { id: 'brandt', n: 'Viktor Brandt', d: 'Alter Fuchs. Holt deutlich bessere Gagen raus.', cut: 0.2, q: 3, fame: 25, sign: 8000 },
  { id: 'castellano', n: 'Don Castellano', d: 'Kennt jeden Promoter. Teuer – und manchmal skrupellos.', cut: 0.3, q: 5, fame: 50, sign: 40000, spons: 1.2 },
];

export const TRAINERS = [
  { id: 'jupp', n: 'Papa Jupp', d: 'Urgestein im Hinterhof-Boxclub. Gibt alles, weiß aber nicht alles.', cut: 0.05, wk: 0, mult: 1.0, fame: 0, focus: [] },
  { id: 'elif', n: 'Elif Kaya', d: 'Technikerin: Defensive, Reflexe, Boxverstand.', cut: 0.1, wk: 150, mult: 1.2, fame: 10, focus: ['def', 'iq', 'ref'] },
  { id: 'ray', n: 'Big Ray Okoro', d: 'Kraft- und Konditionsfanatiker.', cut: 0.1, wk: 150, mult: 1.2, fame: 10, focus: ['pow', 'sta', 'heart'] },
  { id: 'orlov', n: 'Mikhail Orlov', d: 'Ex-Olympiatrainer. Alles auf hohem Niveau.', cut: 0.12, wk: 600, mult: 1.45, fame: 35, focus: [] },
  { id: 'freeman', n: '„Doc“ Freeman', d: 'Hat fünf Weltmeister geformt. Die Spitze.', cut: 0.18, wk: 2500, mult: 1.75, fame: 65, focus: [] },
];

// how each trainer looks in your corner (seen from behind); jacket = your shorts colour
export const COACH_LOOKS = {
  jupp: { skin: '#e2ad86', hair: '#b9b4ac', style: 'fringe', build: 'big', name: 'JUPP' },
  elif: { skin: '#c98d66', hair: '#1b1512', style: 'ponytail', build: 'slim', name: 'KAYA' },
  ray: { skin: '#57331f', hair: '#1b1512', style: 'headband', build: 'huge', name: 'BIG RAY' },
  orlov: { skin: '#f3cfb1', hair: '#9a9a9a', style: 'flatcap', build: 'normal', name: 'ORLOV' },
  freeman: { skin: '#7f4c2f', hair: '#ece8e0', style: 'hat', build: 'slim', name: 'DOC' },
  none: { skin: '#e2ad86', hair: '#4a2e1c', style: 'hood', build: 'normal', name: 'BRO' },
};
export const CUTMEN = [
  { id: 'none', n: 'Kein Cutman', d: 'Der Trainer klebt notdürftig.', cut: 0, skill: 0.35, fame: 0 },
  { id: 'benny', n: 'Benny Kraus', d: 'Solide Vaseline- und Eisen-Arbeit.', cut: 0.02, skill: 0.8, fame: 5 },
  { id: 'moretti', n: 'Al Moretti', d: 'Legende am Ringrand – stoppt fast jede Blutung.', cut: 0.03, skill: 1.4, fame: 35 },
];

export const PROMOTERS = [
  { id: 'loewe', n: 'Löwenherz Promotions', d: 'Lokale Hallen-Kampfabende.', fame: 3, purse: 1.1, exp: 1, fights: 4, bonus: 1000 },
  { id: 'gold', n: 'Goldener Gürtel Sports', d: 'Kampfabende im Regionalfernsehen.', fame: 20, purse: 1.3, exp: 2, fights: 4, bonus: 10000 },
  { id: 'titan', n: 'Titan Boxing Group', d: 'Internationale Events mit Streaming-Deal.', fame: 45, purse: 1.55, exp: 3, fights: 5, bonus: 60000 },
  { id: 'royal', n: 'Royal Ring Entertainment', d: 'Megafights, Pay-per-View, große Arenen.', fame: 70, purse: 1.9, exp: 5, fights: 4, bonus: 400000 },
];

// sponsors by tier; c = contact person who writes to you
export const SPONSORS = [
  { id: 'baecker', n: 'Kiezbäckerei Brandl', fame: 4, pay: 120, wk: 26, c: 'Frau Brandl', cat: 'Bäckerei' },
  { id: 'doener', n: 'Döner Palast Yıldız', fame: 3, pay: 100, wk: 20, c: 'Mehmet Yıldız', cat: 'Imbiss' },
  { id: 'werkstatt', n: 'Kfz-Werkstatt Kowalczyk', fame: 5, pay: 150, wk: 26, c: 'Jurek Kowalczyk', cat: 'Werkstatt' },
  { id: 'fahrschule', n: 'Fahrschule Rapid', fame: 6, pay: 170, wk: 26, c: 'Sabine Rapp', cat: 'Fahrschule' },
  { id: 'gym', n: 'Eisenwerk Fitness', fame: 12, pay: 350, wk: 26, c: 'Ralf vom Eisenwerk', cat: 'Fitnessstudio' },
  { id: 'protein', n: 'ProteinKönig', fame: 10, pay: 320, wk: 26, c: 'Team ProteinKönig', cat: 'Supplements' },
  { id: 'barber', n: 'Barbershop „Klinge“', fame: 9, pay: 260, wk: 26, c: 'Ali von der Klinge', cat: 'Friseur' },
  { id: 'blitz', n: 'Blitzbrause', fame: 15, pay: 520, wk: 26, c: 'Blitzbrause Marketing', cat: 'Energydrink', clause: 'street' },
  { id: 'iron', n: 'IronFuel Energy', fame: 25, pay: 1200, wk: 39, clause: 'street', c: 'IronFuel Partnerteam', cat: 'Energydrink' },
  { id: 'nordwind', n: 'Nordwind Mobilfunk', fame: 22, pay: 1000, wk: 39, c: 'Nordwind Sponsoring', cat: 'Mobilfunk' },
  { id: 'asphalt', n: 'Asphalt Sneakers', fame: 28, pay: 1500, wk: 39, c: 'Asphalt Brand Team', cat: 'Sneaker' },
  { id: 'kraft', n: 'Kraftwerk Sportswear', fame: 42, pay: 4000, wk: 52, c: 'Kraftwerk Athletes', cat: 'Sportswear' },
  { id: 'velox', n: 'Velox Automobile', fame: 48, pay: 5200, wk: 52, c: 'Velox Brand Office', cat: 'Autos', clause: 'ko' },
  { id: 'hydra', n: 'Hydra Mineralwasser', fame: 38, pay: 3200, wk: 52, c: 'Hydra Marketing', cat: 'Getränke' },
  { id: 'chrono', n: 'Chronos Uhren', fame: 62, pay: 15000, wk: 52, clause: 'ko', c: 'Chronos Genf', cat: 'Uhren' },
  { id: 'aurum', n: 'Aurum Privatbank', fame: 66, pay: 17000, wk: 52, clause: 'street', c: 'Dr. Lenz, Aurum', cat: 'Bank' },
  { id: 'titanbeats', n: 'Titanbeats Kopfhörer', fame: 58, pay: 12000, wk: 52, c: 'Titanbeats Artists', cat: 'Kopfhörer' },
  { id: 'flux', n: 'Flux Streaming', fame: 80, pay: 45000, wk: 52, clause: 'street', c: 'Flux Originals', cat: 'Streaming' },
  { id: 'meridian', n: 'Meridian Airlines', fame: 85, pay: 52000, wk: 52, c: 'Meridian Partnerships', cat: 'Airline' },
  // exclusive: only through certain managers (mgr), paid better than comparable brands
  { id: 'pixelpost', n: 'Pixelpost Social', fame: 7, pay: 380, wk: 26, c: 'Pixelpost Creator-Team', cat: 'Social-Media-App', mgr: ['mira'] },
  { id: 'glow', n: 'Glow Grooming', fame: 20, pay: 1400, wk: 39, c: 'Glow Brand Partnerships', cat: 'Pflegeprodukte', mgr: ['mira'] },
  { id: 'hanse', n: 'Hanse Versicherungen', fame: 30, pay: 2800, wk: 52, c: 'Hanse Sportmarketing', cat: 'Versicherung', mgr: ['brandt', 'castellano'], clause: 'street' },
  { id: 'riviera', n: 'Casino Riviera', fame: 44, pay: 7800, wk: 52, c: 'Riviera VIP-Relations', cat: 'Casino', mgr: ['castellano'], clause: 'ko' },
  { id: 'tenuta', n: 'Tenuta Castellano', fame: 55, pay: 14000, wk: 52, c: 'Famiglia Castellano', cat: 'Weingut', mgr: ['castellano'] },
];
// fictional newspapers and outlets for the News app
export const OUTLETS = [
  { id: 'ring', n: 'Das Ringblatt', tag: 'Boxsport seit 1952', c: '#1f3a6e', f: 'serif', kinds: ['good', 'big', 'world', ''] },
  { id: 'kiez', n: 'KIEZ-KURIER', tag: 'Die Zeitung der Straße', c: '#d4202c', f: 'tab', kinds: ['bad', 'big', 'team', 'street'] },
  { id: 'echo', n: 'Sport-Echo', tag: 'Täglich. Schnell. Sport.', c: '#1b8a4f', f: 'sans', kinds: ['good', 'team', 'world', ''] },
  { id: 'boxwelt', n: 'BOXWELT', tag: 'Das internationale Magazin', c: '#b8860b', f: 'mag', kinds: ['world', 'big'] },
  { id: 'anzeiger', n: 'Stadtanzeiger', tag: 'Lokales aus Ihrer Stadt', c: '#5a5f66', f: 'serif', kinds: ['', 'team', 'good', 'bad'] },
  { id: 'faust', n: 'FAUST!', tag: 'Online. Laut. Zuerst.', c: '#e0481b', f: 'tab', kinds: ['bad', 'big', 'street', 'world'] },
];
// former champions who drop by the gym
export const LEGENDS = ['„Eiserner“ Erwin Kowalski', 'Hector „El Martillo“ Ruiz', 'Big Moe Carter', 'Sergej „Der Zar“ Antonow', 'Kenji „Sturmwind“ Abe', 'Achim „Granit“ Vogel', 'Lennox „Lightning“ Boateng'];
// best friend names (the "Bro" contact)
export const BRO_NAMES = ['Timo', 'Kevin', 'Murat', 'Dennis', 'Luka', 'Marvin', 'Ilyas', 'Jannik', 'Can', 'Robin'];

export const TRAINING = [
  { id: 'kraft', n: 'Krafttraining', d: 'Langhantel, Medizinball, schwerer Sack.', g: { pow: 1, chin: 0.25 }, en: 30, kg: 0.1 },
  { id: 'speed', n: 'Schnelligkeit', d: 'Pratzen, Speedball, Reaktionsdrills.', g: { spd: 1, ref: 0.4 }, en: 27, kg: -0.2 },
  { id: 'cardio', n: 'Ausdauer & Roadwork', d: 'Laufen, Seilspringen, Intervalle. Bester Weg, Gewicht zu machen.', g: { sta: 1, heart: 0.3 }, en: 32, kg: -0.9 },
  { id: 'defense', n: 'Defensive', d: 'Schulterrolle, Pendeln, Meidbewegungen.', g: { def: 1, ref: 0.4 }, en: 25, kg: -0.2 },
  { id: 'technik', n: 'Technik & Taktik', d: 'Videoanalyse, Schattenboxen, Kombinationen.', g: { iq: 1, def: 0.3, spd: 0.2 }, en: 19, kg: -0.1 },
  { id: 'sparring', n: 'Sparring', d: 'Echte Runden: größter Lerneffekt – aber jeder Treffer zählt.', g: { iq: 0.6, chin: 0.3, ref: 0.4, heart: 0.4, def: 0.3, pow: 0.2 }, en: 40, risk: true, kg: -0.4 },
];

export const PROMOS = [
  { id: 'social', n: 'Social-Media-Clip', d: 'Trainingsvideo posten. Kann viral gehen.', en: 4 },
  { id: 'trash', n: 'Trash Talk', d: 'Den nächsten Gegner öffentlich provozieren. Bringt Hype – und Risiko.', en: 6, needFight: true },
  { id: 'press', n: 'Pressekonferenz', d: 'Face-off vor der Presse. Steigert Hype und Gage.', en: 8, needFight: true, maxWeeks: 4 },
  { id: 'podcast', n: 'Podcast-Interview', d: 'Deine Geschichte erzählen. Fans und Moral.', en: 5 },
  { id: 'charity', n: 'Charity-Training', d: 'Kids im Viertel trainieren. Kostet Geld, bringt Respekt.', en: 8, cost: 500 },
  { id: 'party', n: 'Nachtleben', d: 'VIP-Abend im Club. Gut für die Moral, schlecht für die Form.', en: 25 },
];

export const STREET_LOCS = ['Parkhaus, Ebene −3', 'Hinterhof Kiezstraße', 'Alte Lagerhalle am Hafen', 'Brache unter der Brücke', 'Hinterzimmer einer Shisha-Bar', 'Schrottplatz am Kanal'];
export const STREET_TYPES = [
  { n: 'Türsteher', style: 'slugger' },
  { n: 'Ex-Kickboxer', style: 'allround' },
  { n: 'Straßenschläger', style: 'swarmer' },
  { n: 'MMA-Amateur', style: 'counter' },
  { n: 'Ex-Profi', style: 'outboxer' },
];

export const AMATEUR_TITLES = [
  { w: 4, n: 'Stadtmeister', fame: 2 },
  { w: 8, n: 'Landesmeister', fame: 4 },
  { w: 13, n: 'Deutscher Meister', fame: 6 },
  { w: 19, n: 'EM-Medaille', fame: 9 },
  { w: 26, n: 'Olympia-Teilnehmer', fame: 14 },
];

export const INJURIES = {
  cut: { n: 'Platzwunde an der Augenbraue', wk: [3, 5] },
  hand: { n: 'Boxerfraktur (Mittelhandknochen)', wk: [6, 9] },
  nose: { n: 'Nasenbeinbruch', wk: [4, 6] },
  orbital: { n: 'Orbitafraktur', wk: [8, 12] },
  rib: { n: 'Rippenprellung', wk: [2, 4] },
  ribfx: { n: 'Rippenbruch', wk: [5, 8] },
  jaw: { n: 'Kieferbruch', wk: [8, 12] },
  concussion: { n: 'Gehirnerschütterung', wk: [4, 8] },
  skull: { n: 'Schädelfraktur', wk: [20, 30] },
  strain: { n: 'Muskelzerrung', wk: [1, 3] },
  shoulder: { n: 'Schulterverletzung (Rotatorenmanschette)', wk: [4, 8] },
  wrist: { n: 'Verstauchtes Handgelenk', wk: [2, 4] },
};

// weight change in kg per week from nutrition
export const DIETS = [
  { id: 'cut', n: 'Cut', kg: -0.6, food: 0.85, energy: -6, morale: -1, d: 'Kaloriendefizit. Weniger Erholung (Energie −6 pro Woche), etwas schlechtere Laune.' },
  { id: 'hold', n: 'Halten', kg: 0.1, food: 1, energy: 0, morale: 0, d: 'Normal essen. Das Gewicht bleibt fast gleich.' },
  { id: 'bulk', n: 'Bulk', kg: 0.6, food: 1.35, energy: 0, morale: 0.5, d: 'Kalorienüberschuss. Kraft und Kinn wachsen im Training 15 % schneller, Schnelligkeit 10 % langsamer. Essen kostet 35 % mehr.' },
];

// gyms: weekly fee + share of every fight purse, better gyms give more per training unit
export const GYMS = [
  { id: 'verein', n: 'Boxclub Eintracht', d: 'Vereinsgym mit alten Säcken und viel Herz.', fee: 10, cut: 0, mult: 1, inj: 1, rec: 0, fame: 0, pro: false },
  { id: 'kiez', n: 'Iron Kiez Gym', d: 'Profigym im Hinterhof. Harte Sparringspartner.', fee: 40, cut: 0.05, mult: 1.15, inj: 1, rec: 0, fame: 5, pro: true },
  { id: 'nordstern', n: 'Nordstern Boxing Academy', d: 'Sportwissenschaft und Leistungsdiagnostik. Weniger Trainingsverletzungen.', fee: 120, cut: 0.08, mult: 1.3, inj: 0.7, rec: 2, fame: 20, pro: true },
  { id: 'elite', n: 'Elite Performance Center', d: 'Physiotherapie, Kältekammer, Ernährungsberater. Bessere Erholung.', fee: 400, cut: 0.1, mult: 1.5, inj: 0.5, rec: 5, fame: 45, pro: true },
  { id: 'champ', n: 'Champions’ Camp in den Bergen', d: 'Höhentrainingslager, in dem Weltmeister gemacht werden. Ausdauer wächst 25 % schneller.', fee: 1500, cut: 0.12, mult: 1.75, inj: 0.5, rec: 6, fame: 65, pro: true, sta: 1.25 },
];

// luxury: one-time price, weekly upkeep, resale share when sold; fame only counts up to what your record justifies
export const LUXURY = [
  { id: 'kette', n: 'Goldkette', d: 'Für die Fotos beim Wiegen.', price: 3000, upkeep: 0, fame: 0.5, mood: 0, resale: 0.6 },
  { id: 'garderobe', n: 'Designer-Garderobe', d: 'Maßanzug für Pressekonferenzen.', price: 8000, upkeep: 0, fame: 1, mood: 0, resale: 0.1 },
  { id: 'uhr', n: 'Luxusuhr', d: 'Schweizer Automatik. Hält ihren Wert.', price: 25000, upkeep: 0, fame: 1.5, mood: 0.1, resale: 0.85 },
  { id: 'bike', n: 'Superbike', d: 'Macht Spaß – und jede Woche ein kleines Unfallrisiko.', price: 28000, upkeep: 60, fame: 0.5, mood: 0.3, resale: 0.6, crash: 0.008 },
  { id: 'auto', n: 'Sportwagen', d: 'V8, mattschwarz, Sponsorenlogo auf der Tür.', price: 140000, upkeep: 350, fame: 3, mood: 0.3, resale: 0.6 },
  { id: 'entourage', n: 'Entourage', d: 'Freunde, Fahrer, Fotograf. Gute Laune, teuer.', price: 0, upkeep: 3000, fame: 1, mood: 1.2, resale: 0 },
  { id: 'mutter', n: 'Haus für deine Mutter', d: 'Der Moment, für den du angefangen hast. Moral +20.', price: 380000, upkeep: 150, fame: 3, mood: 0, resale: 0.9, once: 20 },
  { id: 'jet', n: 'Privatjet-Anteil', d: 'Ausgeruht zu jedem Kampf: Energie +4 pro Woche.', price: 2000000, upkeep: 5000, fame: 4, mood: 0.4, resale: 0.6, energy: 4 },
  { id: 'hyper', n: 'Hypercar', d: '1.500 PS, Garage mit Glasfront.', price: 1800000, upkeep: 2500, fame: 6, mood: 0.6, resale: 0.7 },
  { id: 'yacht', n: 'Yacht', d: '45 Meter. Liegegebühren und Crew kosten ein Vermögen.', price: 4500000, upkeep: 9000, fame: 8, mood: 1, resale: 0.55 },
];

// liquid investments: expected yearly return (mu) and volatility (sigma); fee on each buy/sell
export const INVEST = [
  { id: 'tagesgeld', n: 'Tagesgeld', d: 'Sicher, kaum Ertrag.', mu: 0.025, sigma: 0, fee: 0 },
  { id: 'anleihen', n: 'Staatsanleihen', d: 'Ruhig, kleine Schwankungen.', mu: 0.04, sigma: 0.05, fee: 0.005 },
  { id: 'etf', n: 'Welt-ETF', d: 'Breit gestreut. Langfristig solide, kurzfristig rauf und runter.', mu: 0.07, sigma: 0.16, fee: 0.005 },
  { id: 'tech', n: 'Tech-Aktien', d: 'Mehr Chance, mehr Absturzgefahr.', mu: 0.1, sigma: 0.35, fee: 0.01 },
  { id: 'krypto', n: 'Krypto', d: 'Kann sich verdoppeln. Oder halbieren. In einer Woche.', mu: 0.15, sigma: 0.85, fee: 0.015 },
];

// real assets: bought whole, weekly income, value growth per year, selling fee
export const ASSETS = [
  { id: 'wohnung', n: 'Vermietete Eigentumswohnung', d: 'Miete fließt jede Woche, Wert steigt langsam.', price: 280000, income: 210, growth: 0.02, fee: 0.06 },
  { id: 'bar', n: 'Lounge-Bar mit einem Kumpel', d: 'Sein Konzept, dein Geld. Viele Promi-Bars schließen im ersten Jahr.', price: 90000, income: 450, growth: 0, fee: 0.3, fail: 0.4 },
  { id: 'marke', n: 'Eigene Supplement-Marke', d: 'Ertrag hängt an deiner Bekanntheit.', price: 120000, income: 0, perFame: 22, growth: 0, fee: 0.4, fail: 0.25, fame: 30 },
  { id: 'gym', n: 'Eigenes Boxgym', d: 'Dein Name über der Tür. Ertrag wächst mit deiner Bekanntheit, Moral +0,3 pro Woche.', price: 220000, income: 150, perFame: 12, growth: 0.01, fee: 0.15, fame: 35, mood: 0.3 },
  { id: 'haus', n: 'Mehrfamilienhaus', d: 'Acht Parteien, solide Rendite.', price: 1400000, income: 1150, growth: 0.02, fee: 0.06 },
];

// fictional underworld groups
export const GANGS = [
  { id: 'eisen', n: 'Eisenreiter MC', dat: 'den Eisenreitern', d: 'Rockerclub. Kontrolliert Türen, Clubs und das Viertel am Bahnhof.' },
  { id: 'hafen', n: 'Hafen-Syndikat', dat: 'dem Hafen-Syndikat', d: 'Wetten, Glücksspiel, Geldwäsche – und ein Faible fürs Boxen.' },
  { id: 'graf', n: '„Der Graf“', dat: 'dem Grafen', d: 'Strippenzieher mit Freunden bei Promotern und Verbänden.' },
];

// ---------- stance & signature punches ----------
export const STANCES = {
  orth: { n: 'Normalausleger', d: 'Rechtshänder: Führhand links, Schlaghand rechts' },
  south: { n: 'Rechtsausleger', d: 'Linkshänder: Führhand rechts, Schlaghand links' },
};
export function handWords(stance) {
  return stance === 'south'
    ? { rear: 'Linke', rearM: 'Linker', lead: 'Rechte', leadM: 'Rechter' }
    : { rear: 'Rechte', rearM: 'Rechter', lead: 'Linke', leadM: 'Linker' };
}
// p = punch type it boosts, body = only to the body, head = only to the head, counter = only as counter
export const SIGS = {
  cross: { n: (h) => `${h.rear} Gerade`, d: '+25 % Schaden mit der Schlaghand', p: 'cross', mul: 1.25 },
  hook: { n: (h) => `${h.leadM} Haken`, d: '+22 % Schaden zum Kopf, gefährlichster K.o.-Schlag', p: 'hook', head: true, mul: 1.22 },
  upper: { n: (h) => `${h.rearM} Aufwärtshaken`, d: '+25 % Schaden, durchbricht die Deckung', p: 'upper', mul: 1.25 },
  liver: { n: () => 'Leberhaken', d: '+30 % Körperschaden, Leber-Treffer viel wahrscheinlicher', p: 'hook', body: true, mul: 1.3 },
  jab: { n: () => 'Harter Jab', d: '+35 % Schaden mit der Führhand', p: 'jab', mul: 1.35 },
  counter: { n: (h) => `Konter-${h.rear}`, d: '+30 % auf Konter mit der Schlaghand', p: 'cross', counter: true, mul: 1.3 },
};
export const STYLE_SIGS = {
  allround: ['cross', 'hook', 'jab', 'liver', 'upper', 'counter'],
  outboxer: ['jab', 'cross', 'counter'],
  slugger: ['cross', 'hook', 'upper'],
  swarmer: ['liver', 'hook', 'upper'],
  counter: ['counter', 'cross', 'hook'],
};
export function sigName(key, stance) {
  return SIGS[key] ? SIGS[key].n(handWords(stance)) : '';
}

// ---------- side jobs (Jobs app) ----------
// pay per week; longer contracts pay more per week (factor), en = energy per week
export const JOBS = [
  { id: 'kellner', n: 'Kellnern', d: 'Abends im Restaurant, Trinkgeld inklusive. Leicht, aber wenig.', pay: 360, en: 9, kg: 0.1, mood: -1 },
  { id: 'liefer', n: 'Lieferfahrer', d: 'Pakete, Treppen, Zeitdruck. Hält die Beine in Bewegung.', pay: 420, en: 13, kg: -0.2, mood: -2 },
  { id: 'lager', n: 'Lagerhalle', d: 'Nachtschicht, Kisten schleppen. Solides Geld.', pay: 470, en: 16, kg: -0.1, mood: -3 },
  { id: 'bau', n: 'Baustelle', d: 'Knochenarbeit, gut bezahlt. Kleines Verletzungsrisiko.', pay: 580, en: 22, kg: -0.3, mood: -4, inj: 0.03 },
  { id: 'gym', n: 'Gym-Aushilfe', d: 'Theke, Putzen, Probetrainings. Du schnappst nebenbei Taktik auf.', pay: 330, en: 8, kg: 0, mood: 1, stat: 'iq', req: { fame: 3 } },
  { id: 'tuer', n: 'Türsteher', d: 'Wochenenden vor dem Club. Gutes Geld, aber es knallt manchmal.', pay: 660, en: 14, kg: 0, mood: -2, inj: 0.05, req: { rep: 12 } },
  { id: 'sparring', n: 'Sparringspartner', d: 'Ein Profi bezahlt dich fürs Hinhalten. Lehrreich, aber du kassierst.', pay: 720, en: 28, kg: -0.4, mood: 0, stat: 'def', inj: 0.07, req: { overall: 45 } },
];
export const CONTRACTS = [
  [1, 1, 'Eine Woche'],
  [2, 1.06, '2 Wochen · +6 %'],
  [4, 1.12, '4 Wochen · +12 %'],
  [8, 1.2, '8 Wochen · +20 %'],
];

// street perk tree ("Straßenschule"): dirty little tricks learned in backyards.
// Small nodes give about 1 %, big nodes add a special effect. Within a branch you unlock top to bottom; costs climb.
// eff keys: dmg (all punches), hook (hook+upper), stunX (s longer wobble after a big hit), finisher (dmg vs a wobbling man),
// chin (less head damage), getup (faster get-up), cutRes (fewer/slower cuts), secondWind (stamina regen when hurt),
// sta (stamina per punch), spd (recovery after a punch), ctr (s longer counter window), dodgeCd (dodge cooldown),
// stake (more money from street wins), heat (less police risk)
export const PERK_TREE = [
  {
    id: 'faust', n: 'Pflasterstein-Fäuste', h: 'Stein&shy;fäuste', c: '#e0493a', nodes: [
      { id: 'zem1', n: 'Zement im Handschuh I', d: '+1 % Schaden', eff: { dmg: 0.01 }, cost: 1 },
      { id: 'zem2', n: 'Zement im Handschuh II', d: '+1 % Schaden', eff: { dmg: 0.01 }, cost: 1 },
      { id: 'zem3', n: 'Zement im Handschuh III', d: '+1 % Schaden', eff: { dmg: 0.01 }, cost: 2 },
      { id: 'ring', n: 'Schlagring', d: '+1 % Schaden, Gegner taumeln nach harten Treffern 0,3 s länger', eff: { dmg: 0.01, stunX: 0.3 }, cost: 4, big: true, ic: '◆' },
      { id: 'hof1', n: 'Hinterhof-Haken I', d: '+1 % Haken & Aufwärtshaken', eff: { hook: 0.01 }, cost: 3 },
      { id: 'hof2', n: 'Hinterhof-Haken II', d: '+1 % Haken & Aufwärtshaken', eff: { hook: 0.01 }, cost: 3 },
      { id: 'hof3', n: 'Hinterhof-Haken III', d: '+1 % Haken & Aufwärtshaken', eff: { hook: 0.01 }, cost: 4 },
      { id: 'nach', n: 'Nachtreten', d: '+4 % Schaden gegen einen taumelnden Gegner', eff: { finisher: 0.04 }, cost: 6, big: true, ic: '✖' },
    ],
  },
  {
    id: 'schaedel', n: 'Betonschädel', h: 'Beton&shy;schädel', c: '#8f9aa8', nodes: [
      { id: 'bet1', n: 'Betonschädel I', d: '−1 % Kopfschaden', eff: { chin: 0.01 }, cost: 1 },
      { id: 'bet2', n: 'Betonschädel II', d: '−1 % Kopfschaden', eff: { chin: 0.01 }, cost: 1 },
      { id: 'bet3', n: 'Betonschädel III', d: '−1 % Kopfschaden', eff: { chin: 0.01 }, cost: 2 },
      { id: 'zaehne', n: 'Zähne zusammenbeißen', d: '−1 % Kopfschaden, nach Niederschlägen 10 % schneller auf den Beinen', eff: { chin: 0.01, getup: 0.1 }, cost: 4, big: true, ic: '▲' },
      { id: 'narb1', n: 'Narbengewebe I', d: 'Cuts reißen 4 % seltener auf und bluten weniger', eff: { cutRes: 0.04 }, cost: 3 },
      { id: 'narb2', n: 'Narbengewebe II', d: 'Cuts reißen 4 % seltener auf und bluten weniger', eff: { cutRes: 0.04 }, cost: 3 },
      { id: 'narb3', n: 'Narbengewebe III', d: 'Cuts reißen 4 % seltener auf und bluten weniger', eff: { cutRes: 0.04 }, cost: 4 },
      { id: 'luft', n: 'Zweite Luft', d: 'Unter 25 % Kopf erholt sich deine Ausdauer 15 % schneller', eff: { secondWind: 0.15 }, cost: 6, big: true, ic: '❖' },
    ],
  },
  {
    id: 'tricks', n: 'Schmutzige Tricks', h: 'Dreckige Tricks', c: '#3fb27f', nodes: [
      { id: 'lunge1', n: 'Treppenhaus-Lunge I', d: '−1 % Ausdauer pro Schlag', eff: { sta: 0.01 }, cost: 1 },
      { id: 'lunge2', n: 'Treppenhaus-Lunge II', d: '−1 % Ausdauer pro Schlag', eff: { sta: 0.01 }, cost: 1 },
      { id: 'lunge3', n: 'Treppenhaus-Lunge III', d: '−1 % Ausdauer pro Schlag', eff: { sta: 0.01 }, cost: 2 },
      { id: 'sand', n: 'Sand in die Augen', d: 'Konter-Fenster nach dem Ausweichen 0,15 s länger', eff: { ctr: 0.15 }, cost: 4, big: true, ic: '◉' },
      { id: 'mess1', n: 'Messerschnell I', d: '−1 % Erholung nach jedem Schlag', eff: { spd: 0.01 }, cost: 3 },
      { id: 'mess2', n: 'Messerschnell II', d: '−1 % Erholung nach jedem Schlag', eff: { spd: 0.01 }, cost: 3 },
      { id: 'mess3', n: 'Messerschnell III', d: '−1 % Erholung nach jedem Schlag', eff: { spd: 0.01 }, cost: 4 },
      { id: 'kiez', n: 'Kiez-Reflexe', d: 'Ausweichen 10 % schneller wieder bereit', eff: { dodgeCd: 0.1 }, cost: 6, big: true, ic: '✦' },
    ],
  },
  {
    id: 'ruf', n: 'Ruf der Straße', h: 'Straßen&shy;ruf', c: '#d9a520', nodes: [
      { id: 'schutz1', n: 'Schutzgeld I', d: '+5 % Gewinn bei Straßensiegen', eff: { stake: 0.05 }, cost: 1 },
      { id: 'schutz2', n: 'Schutzgeld II', d: '+5 % Gewinn bei Straßensiegen', eff: { stake: 0.05 }, cost: 2 },
      { id: 'kodex', n: 'Ehrenkodex', d: 'Polizei-Risiko bei Straßenkämpfen −20 %', eff: { heat: 0.2 }, cost: 4, big: true, ic: '★' },
      { id: 'schutz3', n: 'Schutzgeld III', d: '+5 % Gewinn bei Straßensiegen', eff: { stake: 0.05 }, cost: 3 },
      { id: 'koenig', n: 'Hinterhof-Legende', d: '+10 % Gewinn bei Straßensiegen, Straßenruf wächst schneller', eff: { stake: 0.1, rep: 0.25 }, cost: 6, big: true, ic: '♛' },
    ],
  },
];
