// Reisinhoud: dagen, stops en varianten. Bronnen: data/route-advice.json, data/practical.json.
const T = {
  names:{tbs:'Tbilisi Airport',tbilisi1:'Tbilisi, Sololaki',chronicle:'Chronicle of Georgia',oldtbilisi:'Oud-Tbilisi',jvari:'Jvari-klooster',svetitskhoveli:'Svetitskhoveli-kathedraal',ananuri:'Fort Ananuri',gudauri:'Vriendschapsmonument',stepantsminda:'Stepantsminda',gergeti:'Drie-eenheidskerk van Gergeti',dariali:'Gveleti-waterval en Darialikloof',sno:'Stenen hoofden van Sno',uplistsikhe:'Rotsstad Uplistsikhe',borjomi:'Borjomi en de bosbaden',rabati:'Kasteel Rabati',khertvisi:'Fort Khertvisi',vardzia:'Rotsklooster Vardzia',paravani:'Paravani-meer',dashbashi:'Dashbashi-kloof',tbilisi2:'Tbilisi, laatste avond',gareja:'David Gareja',rainbow:'Regenboogheuvels',sighnaghi:'Sighnaghi'},
  stops:{
    chronicle:{t:'Zestien zuilen van zo’n 35 meter hoog, vol koningen en heiligen, boven de Zee van Tbilisi.',m:45,fee:'Gratis'},
    oldtbilisi:{t:'Smalle straten met houten balkons, het fort Narikala erboven en onderweg overal bakkers.',m:150,fee:'Gratis'},
    jvari:{t:'Vanaf deze heuvelkerk zie je twee rivieren samenkomen bij de oude hoofdstad Mtskheta.',m:30,fee:null},
    svetitskhoveli:{t:'Elfde-eeuwse kathedraal waar Georgische koningen begraven liggen.',m:45,fee:null},
    ananuri:{t:'Ommuurd fort aan een stuwmeer. Klim de toren in voor het uitzicht.',m:40,fee:'Gratis, parkeren 3 GEL'},
    gudauri:{t:'Een halfrond mozaïek uit 1983 op de rand van de Duivelsvallei, met de Kaukasus rondom.',m:25,fee:null},
    gergeti:{t:'Het kerkje hoog in de bergen: circa 2170 meter, recht tegenover de Kazbek van 5054 meter.',m:90,fee:'Gratis'},
    dariali:{t:'Een korte wandeling naar een waterval die in de lente op volle kracht komt, vlak bij de Russische grens.',m:120,fee:'Gratis'},
    sno:{t:'Reusachtige stenen dichtershoofden in een veld tussen de bergen.',m:25,fee:'Donatie 5 GEL'},
    uplistsikhe:{t:'Een complete stad uit de rotsen gehakt, met zalen, tunnels en uitzicht over de rivier.',m:90,fee:'15 GEL'},
    borjomi:{t:'Kuurpark in het bos, met het beroemde bronwater.',m:75,fee:'Park 5 GEL'},
    rabati:{t:'Kasteel, moskee en kerk binnen één muur. Dagelijks open; alleen het museum is op maandag dicht.',m:90,fee:'20 GEL'},
    khertvisi:{t:'Middeleeuws fort op een rotspunt, precies waar de weg zich splitst.',m:30,fee:null},
    vardzia:{t:'Een klooster van honderden kamers in een steile rotswand. Ongeveer de helft is dicht na een steenval in 2026.',m:120,fee:'15 GEL'},
    paravani:{t:'Het grootste meer van Georgië, op 2072 meter in een lege hoogvlakte.',m:40,fee:'Gratis'},
    dashbashi:{t:'Een glazen brug dwars over een groene kloof bij Tsalka.',m:90,fee:'Brug circa 79 GEL'},
    gareja:{t:'Monniken wonen nog in dit rotsklooster in de halfwoestijn. April is er de beste maand voor.',m:105,fee:'Gratis'},
    rainbow:{t:'Rood, wit en oker gestreepte heuvels bij een stuwmeer. Onverhard, dus alleen lopend of met een lokale chauffeur, en alleen als het droog is.',m:90,fee:null},
    sighnaghi:{t:'Ommuurd wijnstadje met uitzicht over de Alazani-vallei en de Kaukasus.',m:120,fee:'Gratis'}
  },
  days:{
    a:{t:'Tbilisi te voet',r:'r1',stops:['oldtbilisi'],bed:'tbilisi1b',start:'09:00',h:0},
    b:{t:'De legendarische militaire weg',r:'r2',stops:['chronicle','jvari','svetitskhoveli','ananuri','gudauri'],bed:'stepantsminda',start:'08:00',h:4.25},
    c:{t:'Het kerkje onder de Kazbek',r:'r3',stops:['gergeti','dariali','sno'],bed:'gudauri',start:'08:30',h:1.75},
    d:{t:'Van bergpas naar rotsstad',r:'r4',stops:['uplistsikhe','borjomi'],bed:'borjomi',start:'08:30',h:5.5},
    e:{t:'Kastelen en een stad in de klif',r:'r5',stops:['khertvisi','vardzia','rabati'],bed:'vardzia',start:'08:30',h:3.25},
    f:{t:'Over de hoogvlakte naar de glazen brug',r:'r6',stops:['paravani','dashbashi'],bed:'tbilisi2',start:'08:30',h:6},
    e5:{t:'Rotsklooster en hoogvlakte in één dag',r:'d7',stops:['rabati','vardzia','paravani'],bed:'tbilisi2',start:'08:00',h:6.2},
    g:{t:'Woestijnklooster David Gareja',r:'r7',stops:['gareja','rainbow'],bed:'airport',start:'08:30',h:4.25},
    gs:{t:'Woestijn en wijn',r:'r7s',stops:['gareja','sighnaghi'],bed:'sighnaghi',start:'08:30',h:4},
    h:{t:'Wijnland Kakheti',r:'r8s',stops:['sighnaghi'],bed:'airport',start:'09:00',h:2}
  },
  variants:{5:['a','b','c','d','e5'],6:['a','b','c','d','e','f'],7:['a','b','c','d','e','f','g'],8:['a','b','c','d','e','f','gs','h']},
  bedName:{tbilisi1:'Tbilisi, oude stad',tbilisi1b:'Tbilisi, tweede nacht',stepantsminda:'Stepantsminda',gudauri:'Gudauri',borjomi:'Borjomi',vardzia:'Akhaltsikhe',tbilisi2:'Tbilisi, richting luchthaven',airport:'Bij de luchthaven',sighnaghi:'Sighnaghi'},
  airports:{AMS:['Amsterdam',25],BRU:['Brussel',20],DUS:['Düsseldorf',45],CRL:['Charleroi',45],RTM:['Rotterdam',10]},
  // Tot op de boekingspagina gecontroleerd op 28-12-2026.
  checked:{
    'AMS|2027-04-15|2027-04-21|d':{fare:369,by:'Air Serbia, overstap in Belgrado',out:'10:00 – 18:20',back:'14:20 – 19:50'},
    'AMS|2027-04-14|2027-04-21|d':{fare:373,by:'KLM / Georgian Airways, rechtstreeks',out:'11:40 – 18:10',back:'07:00 – 10:00'},
    'BRU|2027-04-14|2027-04-22|n':{fare:252,by:'Austrian, overstap in Wenen',out:'19:55 – 03:55',back:'04:50 – 09:05'},
    'DUS|2027-05-10|2027-05-16|d':{fare:306,by:'Air Serbia, overstap in Belgrado',out:'09:30 – 18:20',back:'14:20 – 19:40'}
  },
  extraActs:[
    {id:'dashbashi-x',stop:'Tsalka',name:'Glazen brug over de Dashbashi-kloof',price:28.5,priceUnit:'per persoon',description:'De Diamond Bridge hangt dwars over de kloof, met een bar in het midden.',season:'Bronnen noemen 48 tot 79 GEL, prijspeil 2025. We rekenen met het hoogste bedrag.',url:'https://www.expedia.com/things-to-do/diamond-bridge-and-dashbashi-canyon-day-trip-from-tbilisi.a49341098.activity-details',photo:'dashbashi'},
    {id:'rabati-x',stop:'Akhaltsikhe',name:'Kasteel Rabati',price:7.2,priceUnit:'per persoon',description:'Het betaalde bovendeel is het historische hart van het complex.',season:'20 GEL voor buitenlandse bezoekers.',url:'https://rabati.ge',photo:'rabati'}
  ],
  skipActs:['martvili','prometheus','ushguli-driver','chalaadi','becho','chronicle','david-gareja'],
  onActs:null,
  actPhoto:{'walking-tour':'oldtbilisi','sulphur-bath':'baths',supra:'supra','uplistsikhe-guide':'uplistsikhe',paragliding:'gudauri',gergeti:'gergeti','borjomi-pools':'borjomi',vardzia:'vardzia','kakheti-wine':'wine'},
  skipKnow:/Zugdidi|Ushguli|Zekari|Hatsvali|Truso|nachttijden|oordeel|Beste periode|Auto of openbaar|Pegasus|Transavia|Wizz|AJet|Edelweiss|SWISS|Brussels Airlines$/
};
