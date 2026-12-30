const STORAGE_KEY = 'ipl_lite_pro_pwa_v1';

const TEAM_SLOGANS = {
  CSK: 'Whistle Podu!', RCB: 'Ee Sala Cup Namde!', KKR: 'Korbo Lorbo Jeetbo!',
  MI: 'Duniya Hila Denge!', RR: 'Halla Bol!', GT: 'Aava De!',
  PBKS: 'Sadda Punjab!', SRH: 'Orange Army!', DC: 'Roar Macha!', LSG: 'Ab Apni Baari Hai!'
};

const TEAMS_SEED = [
  { id: 'GT', name: 'Gujarat Kings', short: 'GT', color: '#1b2133', players: ['S Gill (C)','J Buttler (wk)','S Sudharshan','G Philips','W Sundar','R Khan','R Tewatia','H Patel','K Rabada','M Siraj','P Krishna','J Holder','RS Kishore'] },
  { id: 'DC', name: 'Delhi Captains', short: 'DC', color: '#004c93', players: ['KL Rahul (C)','P Shaw','R Pant (wk)','T Stubbs','D Miller','Ashutosh S','A Patel','V Nigam','M Kumar','S Baker','K Jamieson','S Rizwi','A Nabi'] },
  { id: 'MI', name: 'Mumbai Indians', short: 'MI', color: '#004ba0', players: ['R Sharma (C)','Q De Kock (wk)','SK Yadav','T Varma','N Dhir','W Jacks','M Santner','S Thakur','A Singh','J Bumrah','M Pathirana','R Rickleton'] },
  { id: 'SRH', name: 'Sun Risers Hyderabad', short: 'SRH', color: '#f26522', players: ['A Sharma','I Kishan (wk)','S Hetmyer','Klaasen (wk)','NK Reddy','P Cummins (C)','H Dubey','S Hussain','E Malinga','P Hinge','T Natarajan','S Hope','Khaleel Ahmed'] },
  { id: 'RCB', name: 'Royal Challengers Bangalore', short: 'RCB', color: '#d50000', players: ['V Kohli','D Padikkal','P Salt (wk)','R Patidar (C)','J Sharma (wk)','T David','K Pandya','R Shepherd','B Kumar','J Hazlewood','Suyash S','V Iyer'] },
  { id: 'PBKS', name: 'Punjab Kings', short: 'PBKS', color: '#dd1f2d', players: ['P Arya','P Singh (wk)','S Iyer (C)','H Pandya','Shashank S','M Stoinis','A Omarzai','T Boult','A Deep','Y Chahal','V Vijaykumar','C Connoly','M Jansen'] },
  { id: 'CSK', name: 'Chennai Super Kings', short: 'CSK', color: '#d4a600', players: ['R Gaikwad (C)','S Samson (wk)','A Mhatre','N Rana','D Brevis','S Dube','J Overtone','A Hosein','N Ahmed','Avesh Khan','T Deshpande','Urvil Patel'] },
  { id: 'RR', name: 'Rajasthan Royals', short: 'RR', color: '#ea1a85', players: ['Y Jaiswal','V Suryavanshi','D Jurel (wk)','R Parag (C)','R Jadeja','D Ferraria','J Archer','R Bishnoi','M Shami','Sandeep S','Nahid Rana','Shubham Dubey'] },
  { id: 'LSG', name: 'Lucknow Super Giants', short: 'LSG', color: '#0057e2', players: ['M Marsh','A Markram','N Pooran (wk)','A Badoni','S Curran','A Samad','S Ahmed','Kuldeep Y','Mayank Y','Prince Y','D Chahar','J Inglis','Mohsin K'] },
  { id: 'KKR', name: 'Kolkata Knight Riders', short: 'KKR', color: '#512da8', players: ['Finn Allen (wk)','A Raghuvanshi','S Narine','C Green','Rinku S','Ramandeep S','B Stokes (C)','H Rana','Varun C','V Arora','K Tyagi','N Wadhera'] }
];

const ROUNDS_1_9 = [
  ['RR','PBKS'], ['MI','SRH'], ['DC','LSG'], ['RCB','KKR'], ['GT','CSK'],
  ['SRH','RR'], ['LSG','PBKS'], ['KKR','MI'], ['CSK','DC'], ['GT','RCB'],
  ['RR','LSG'], ['SRH','KKR'], ['PBKS','CSK'], ['MI','GT'], ['DC','RCB'],
  ['KKR','RR'], ['CSK','LSG'], ['GT','SRH'], ['RCB','PBKS'], ['DC','MI'],
  ['RR','CSK'], ['KKR','GT'], ['LSG','RCB'], ['SRH','DC'], ['PBKS','MI'],
  ['GT','RR'], ['RCB','CSK'], ['DC','KKR'], ['MI','LSG'], ['PBKS','SRH'],
  ['RR','RCB'], ['GT','DC'], ['CSK','MI'], ['KKR','PBKS'], ['LSG','SRH'],
  ['DC','RR'], ['MI','RCB'], ['PBKS','GT'], ['SRH','CSK'], ['LSG','KKR'],
  ['RR','MI'], ['DC','PBKS'], ['RCB','SRH'], ['GT','LSG'], ['CSK','KKR']
];

const AGGRESSIVE_LIST = ['A Sharma','Finn Allen','P Salt','T David','Klaasen','N Pooran','R Pant','SK Yadav','H Pandya','Shashank S','Ashutosh S','D Brevis','S Dube','Y Jaiswal','V Suryavanshi','N Dhir','J Buttler','G Philips','Rinku S','P Singh','M Marsh','S Hetmyer','A Samad','P Arya','A Mhatre','Urvil Patel'];
const CALM_LIST = ['KL Rahul','S Gill','R Gaikwad','S Sudharshan','V Kohli','A Markram','W Sundar','R Jadeja','M Santner','P Cummins','B Kumar','J Hazlewood','S Iyer','D Padikkal','T Varma'];
const AR_LIST = ['G Philips','W Sundar','R Khan','R Tewatia','J Holder','A Patel','V Nigam','N Dhir','W Jacks','M Santner','S Thakur','A Sharma','NK Reddy','H Dubey','K Pandya','R Shepherd','V Iyer','H Pandya','M Stoinis','A Omarzai','C Connoly','M Jansen','S Dube','J Overtone','R Parag','R Jadeja','M Marsh','A Markram','S Curran','S Ahmed','S Narine','C Green','Ramandeep S','B Stokes'];
const BOWLER_LIST = ['R Khan','H Patel','K Rabada','M Siraj','P Krishna','RS Kishore','M Kumar','S Baker','K Jamieson','A Nabi','A Singh','J Bumrah','M Pathirana','P Cummins','S Hussain','E Malinga','P Hinge','T Natarajan','Khaleel Ahmed','B Kumar','J Hazlewood','Suyash S','T Boult','A Deep','Y Chahal','V Vijaykumar','A Hosein','N Ahmed','Avesh Khan','T Deshpande','J Archer','R Bishnoi','M Shami','Sandeep S','Nahid Rana','Kuldeep Y','Mayank Y','Prince Y','D Chahar','Mohsin K','H Rana','Varun C','V Arora','K Tyagi'];
const BOWL_CAP = ['P Cummins (C)'];
const AR_CAP = ['B Stokes (C)'];

/* Natural Spoken Name Dictionary (no more robotic initials in commentary!) */
const PLAYER_NAMES = {
  'S Gill':['Shubman Gill','Gill','Shubman'], 'J Buttler':['Jos Buttler','Buttler','Jos'], 'S Sudharshan':['Sai Sudharsan','Sudharsan'], 'G Philips':['Glenn Phillips','Phillips'],
  'W Sundar':['Washington Sundar','Sundar'], 'R Khan':['Rashid Khan','Rashid'], 'R Tewatia':['Rahul Tewatia','Tewatia'], 'H Patel':['Harshal Patel','Harshal'],
  'K Rabada':['Kagiso Rabada','Rabada'], 'M Siraj':['Mohammed Siraj','Siraj'], 'P Krishna':['Prasidh Krishna','Prasidh'], 'J Holder':['Jason Holder','Holder'], 'RS Kishore':['Sai Kishore','Kishore'],
  'KL Rahul':['KL Rahul','Rahul'], 'P Shaw':['Prithvi Shaw','Shaw'], 'R Pant':['Rishabh Pant','Pant'], 'T Stubbs':['Tristan Stubbs','Stubbs'],
  'D Miller':['David Miller','Miller'], 'Ashutosh S':['Ashutosh Sharma','Ashutosh'], 'A Patel':['Axar Patel','Axar'], 'V Nigam':['Vipraj Nigam','Nigam'],
  'M Kumar':['Mukesh Kumar','Mukesh'], 'S Baker':['Sonny Baker','Baker'], 'K Jamieson':['Kyle Jamieson','Jamieson'], 'S Rizwi':['Sameer Rizvi','Rizvi'], 'A Nabi':['Auqib Nabi','Nabi'],
  'R Sharma':['Rohit Sharma','Rohit'], 'Q De Kock':['Quinton de Kock','de Kock'], 'SK Yadav':['Suryakumar Yadav','Surya'], 'T Varma':['Tilak Varma','Tilak'],
  'N Dhir':['Naman Dhir','Naman'], 'W Jacks':['Will Jacks','Jacks'], 'M Santner':['Mitchell Santner','Santner'], 'S Thakur':['Shardul Thakur','Shardul'],
  'A Singh':['Arshdeep Singh','Arshdeep'], 'J Bumrah':['Jasprit Bumrah','Bumrah'], 'M Pathirana':['Matheesha Pathirana','Pathirana'], 'R Rickleton':['Ryan Rickelton','Rickelton'],
  'A Sharma':['Abhishek Sharma','Abhishek'], 'I Kishan':['Ishan Kishan','Ishan'], 'S Hetmyer':['Shimron Hetmyer','Hetmyer'], 'Klaasen':['Heinrich Klaasen','Klaasen'],
  'NK Reddy':['Nitish Reddy','Nitish'], 'P Cummins':['Pat Cummins','Cummins'], 'H Dubey':['Harsh Dubey','Harsh'], 'S Hussain':['Sakib Hussain','Sakib'],
  'E Malinga':['Eshan Malinga','Malinga'], 'P Hinge':['Praful Hinge','Hinge'], 'T Natarajan':['Natarajan','Nattu'], 'S Hope':['Shai Hope','Hope'], 'Khaleel Ahmed':['Khaleel Ahmed','Khaleel'],
  'V Kohli':['Virat Kohli','Kohli','Virat'], 'D Padikkal':['Devdutt Padikkal','Padikkal'], 'P Salt':['Phil Salt','Salt'], 'R Patidar':['Rajat Patidar','Patidar'],
  'J Sharma':['Jitesh Sharma','Jitesh'], 'T David':['Tim David','David'], 'K Pandya':['Krunal Pandya','Krunal'], 'R Shepherd':['Romario Shepherd','Shepherd'],
  'B Kumar':['Bhuvneshwar Kumar','Bhuvi'], 'J Hazlewood':['Josh Hazlewood','Hazlewood'], 'Suyash S':['Suyash Sharma','Suyash'], 'V Iyer':['Venkatesh Iyer','Venkatesh'],
  'P Arya':['Priyansh Arya','Priyansh'], 'P Singh':['Prabhsimran Singh','Prabhsimran'], 'S Iyer':['Shreyas Iyer','Shreyas'], 'H Pandya':['Hardik Pandya','Hardik'],
  'Shashank S':['Shashank Singh','Shashank'], 'M Stoinis':['Marcus Stoinis','Stoinis'], 'A Omarzai':['Azmatullah Omarzai','Omarzai'], 'T Boult':['Trent Boult','Boult'],
  'A Deep':['Akash Deep','Akash'], 'Y Chahal':['Yuzvendra Chahal','Chahal'], 'V Vijaykumar':['Vijaykumar Vyshak','Vyshak'], 'C Connoly':['Cooper Connolly','Connolly'], 'M Jansen':['Marco Jansen','Jansen'],
  'R Gaikwad':['Ruturaj Gaikwad','Gaikwad','Ruturaj'], 'S Samson':['Sanju Samson','Samson','Sanju'], 'A Mhatre':['Ayush Mhatre','Mhatre'], 'N Rana':['Nitish Rana','Rana'],
  'D Brevis':['Dewald Brevis','Brevis'], 'S Dube':['Shivam Dube','Dube'], 'J Overtone':['Jamie Overton','Overton'], 'A Hosein':['Akeal Hosein','Hosein'],
  'N Ahmed':['Noor Ahmad','Noor'], 'Avesh Khan':['Avesh Khan','Avesh'], 'T Deshpande':['Tushar Deshpande','Deshpande'], 'Urvil Patel':['Urvil Patel','Urvil'],
  'Y Jaiswal':['Yashasvi Jaiswal','Jaiswal'], 'V Suryavanshi':['Vaibhav Suryavanshi','Vaibhav'], 'D Jurel':['Dhruv Jurel','Jurel'], 'R Parag':['Riyan Parag','Parag'],
  'R Jadeja':['Ravindra Jadeja','Jadeja'], 'D Ferraria':['Donovan Ferreira','Ferreira'], 'J Archer':['Jofra Archer','Archer'], 'R Bishnoi':['Ravi Bishnoi','Bishnoi'],
  'M Shami':['Mohammed Shami','Shami'], 'Sandeep S':['Sandeep Sharma','Sandeep'], 'Nahid Rana':['Nahid Rana','Nahid'], 'Shubham Dubey':['Shubham Dubey','Dubey'],
  'M Marsh':['Mitchell Marsh','Marsh'], 'A Markram':['Aiden Markram','Markram'], 'N Pooran':['Nicholas Pooran','Pooran'], 'A Badoni':['Ayush Badoni','Badoni'],
  'S Curran':['Sam Curran','Curran'], 'A Samad':['Abdul Samad','Samad'], 'S Ahmed':['Shahbaz Ahmed','Shahbaz'], 'Kuldeep Y':['Kuldeep Yadav','Kuldeep'],
  'Mayank Y':['Mayank Yadav','Mayank'], 'Prince Y':['Prince Yadav','Prince'], 'D Chahar':['Deepak Chahar','Chahar'], 'J Inglis':['Josh Inglis','Inglis'], 'Mohsin K':['Mohsin Khan','Mohsin'],
  'Finn Allen':['Finn Allen','Allen'], 'A Raghuvanshi':['Angkrish Raghuvanshi','Raghuvanshi'], 'S Narine':['Sunil Narine','Narine'], 'C Green':['Cameron Green','Green'],
  'Rinku S':['Rinku Singh','Rinku'], 'Ramandeep S':['Ramandeep Singh','Ramandeep'], 'B Stokes':['Ben Stokes','Stokes','Ben'], 'H Rana':['Harshit Rana','Harshit'],
  'Varun C':['Varun Chakravarthy','Varun'], 'V Arora':['Vaibhav Arora','Arora'], 'K Tyagi':['Kartik Tyagi','Tyagi'], 'N Wadhera':['Nehal Wadhera','Wadhera']
};

/* Role- & Situation-Aware Direction-Free Commentary Library */
const COMM = {
  dot: {
    agg: [
      "Swing and a miss! {bw} beats the big heave from {st}—gold dust in T20 cricket!",
      "No run! {st} tried to launch that into orbit, but {bw} outsmarted him completely.",
      "Rare dot ball to {st}! {bw} keeps his nerve and denies the boundary."
    ],
    calm: [
      "Solidly defended by {st}. Respecting a good delivery from {bw}.",
      "No run! {st} is happy to wait for the loose one—classic composure.",
      "Tight line from {bw}, {st} plays it with soft hands for a dot."
    ],
    tail: [
      "Just surviving out there! {st} somehow keeps {bw} out—dot ball.",
      "Beaten! {bw} is all over {st} right now—tough work for the lower order.",
      "Dot ball! {st} is just trying to hang in there and protect his wicket."
    ],
    gen: [
      "Dot ball! Tight pressure from {bw}, {st} can't get it away.",
      "No run! {bw} wins that mini-battle and keeps {st} quiet.",
      "Zero off that delivery—{bw} is making {st} work for every single run."
    ]
  },
  one: {
    tailToMain: [
      "Smart cricket from {st}! Takes the single immediately to give the main batter {ns} the strike.",
      "Exactly what the team needed—{st} steals a quick single and hands the wheel back to {ns}!",
      "Clever single! {st} knows his job—get off strike and let {ns} do the damage."
    ],
    agg: [
      "Just a single this time—{st} checks his shot and rotates strike smartly.",
      "Quick one! Even {st} knows keeping the scoreboard ticking matters here."
    ],
    calm: [
      "Effortless single from {st}, milking the bowling with zero risk.",
      "Classic strike rotation from {st}—calm, composed, and always busy at the crease."
    ],
    gen: [
      "Smart single from {st}, rotating the strike and keeping the scoreboard ticking.",
      "Quick one! {st} nudges it away and gets off strike immediately.",
      "Easy single taken—{st} is happy to give the strike over to {ns}."
    ]
  },
  two: [
    "Hard running between the wickets! {st} pushes hard and comes back for two.",
    "Superb hustle! Turning ones into twos—{st} and {ns} are flying out there!",
    "Two more to the total! Great awareness from {st} to steal the second.",
    "Placed nicely into the open space, comfortable couple of runs for {st}."
  ],
  three: [
    "Three runs! Fantastic running—{st} and {ns} are sprinting like sprinters!",
    "Hard chase in the outfield, and {st} pockets a super valuable three!"
  ],
  four: {
    agg: [
      "BRUTAL! {st} bludgeons {bw}—that ball crossed the rope like a missile! FOUR!",
      "SMASHED! Pure power from {st}—didn't even give the fielder a sniff! FOUR!",
      "CRACKED! {st} is in destructive mode—four runs all day long!"
    ],
    calm: [
      "PURE CLASS! {st} didn't even have to muscle it—timed to perfection for FOUR!",
      "SILKY TIMING! {st} strokes that effortlessly across the turf—four runs!",
      "MASTERCLASS! All timing, zero slog from {st}—raced away to the fence!"
    ],
    tail: [
      "OH! What a bonus boundary! {st} swings hard and gets four precious runs!",
      "Crucial runs from the tail! {st} surprises {bw} and finds the rope for FOUR!"
    ],
    gen: [
      "FOUR! Pure timing from {st}, that raced across the turf like a bullet!",
      "BOOM! {st} gets hold of that one and rockets it to the boundary!",
      "Crunched! The sound off {st}'s bat told the whole story—four runs!"
    ]
  },
  six: {
    agg: [
      "MONSTER SIX! {st} has hit that into another zip code—the crowd goes berserk!",
      "ABSOLUTE CARNAGE! {st} unleashes a thunderbolt—sails miles over the rope!",
      "OUTTA HERE! {st} is seeing it like a beach ball—HUGE MAXIMUM!"
    ],
    calm: [
      "EFFORTLESS! {st} barely swung and it STILL flew into the stands—SIX!",
      "CLASSY MAXIMUM! Pure bat speed and balance from {st}—straight over the fence!",
      "HIGH AND HANDSOME! {st} picks the moment and deposits {bw} for six!"
    ],
    tail: [
      "UNBELIEVABLE! Even {st} is hitting sixes now—the dugout can't believe it!",
      "WHAT A BLOW FROM THE TAIL! {st} connects cleanly and sends it into the stands!"
    ],
    gen: [
      "MASSIVE SIX! {st} has launched that miles into the night sky!",
      "BOOM! SIX RUNS! {st} sends {bw} straight into the crowd!",
      "INTO THE SECOND TIER! {bw} can only watch as {st} deposits that for six!"
    ]
  },
  wicket: [
    "OUT! HUGE BREAKTHROUGH! {bw} strikes and {st} has to walk back!",
    "GONE! The stadium erupts! {bw} gets the big fish—{st} is outta here!",
    "GOT HIM! What a moment in this match—{st} departs and the fielding side goes wild!",
    "WICKET! Pressure finally tells and {bw} delivers a massive blow!",
    "BIG WICKET! {st} is stunned—that could be the turning point of this contest!"
  ],
  hattrick: [
    "HAT-TRICK!! UNBELIEVABLE scenes! Three wickets in three balls—{bwFull} writes his name in gold tonight! The entire stadium is on its feet!",
    "TAKE A BOW, {bw}! A sensational HAT-TRICK! Ice-cold bowling under pressure—the batting camp is stunned into silence!",
    "HISTORY! Three in a row from {bwFull}! What an unforgettable spell—he's just flipped this entire match upside down!"
  ],
  wide: [
    "Wide called! {bw} loses the radar slightly—bonus run for the batting side.",
    "Too wide! Free run gifted to the total and {bw} has to reload."
  ],
  nb: [
    "NO BALL! {bw} oversteps—extra run and a FREE HIT coming right up!",
    "Siren goes off! No ball from {bw}, huge mistake—FREE HIT next ball!"
  ],
  hypePP: ["Powerplay fireworks in full swing!", "Making full use of the field restrictions!", "Electric start inside the first six!"],
  hypeDeath: ["Death-over drama at its absolute peak!", "Every single ball is worth its weight in gold right now!", "The stadium is on its feet in these final overs!"],
  hypeRRR: ["The required rate is climbing past 12—boundaries needed ASAP!", "Equation getting super tight—nerves of steel required!"],
  hypeChaseClose: ["We are heading for a last-over thriller!", "Pin-drop tension—this could go down to the very last ball!"]
};

/* Preloaded Over Logs for Matches 1-7 */
const PRELOAD_OVERS = {
  0: [
    [[1,'M Shami','P Arya & P Singh',5,['0','1','0','0','4','0']],[2,'J Archer','P Arya & P Singh',5,['2','1','0','0','1','1']],[3,'M Shami','P Arya & P Singh',7,['0','4','0','1','2','0']],[4,'J Archer','P Arya & P Singh',10,['0wd','0','0','0wd','0','6','1','1']],[5,'Sandeep S','P Singh & S Iyer & P Arya',7,['4','W','1','0','1','1']],[6,'R Bishnoi','S Iyer & P Arya',6,['1','0','1','0','0','4']],[7,'Sandeep S','P Arya & S Iyer',11,['4','0','0','1','0','6']],[8,'Nahid Rana','P Arya & S Iyer',8,['0','1','4','0','2','1']],[9,'Sandeep S','S Iyer & H Pandya & P Arya',4,['W','1','1','1','1','0']],[10,'R Bishnoi','P Arya & H Pandya',14,['4','0','6','1','2','1']],[11,'Nahid Rana','H Pandya & P Arya',9,['1','1','2','1','0','4']],[12,'R Jadeja','H Pandya & P Arya',11,['1','0','4','4','0','2']],[13,'R Bishnoi','H Pandya & P Arya',13,['4','1','0','6','2','0']],[14,'J Archer','H Pandya & P Arya & Shashank S',7,['1','0','6','W','0','0']],[15,'Nahid Rana','H Pandya & Shashank S',15,['1','0','6','0','4','4']],[16,'Sandeep S','H Pandya & Shashank S',9,['4','1','0','0','4','0']],[17,'R Jadeja','H Pandya & Shashank S & M Stoinis',3,['0','1','1','0wd','0','W','0']],[18,'M Shami','Shashank S',23,['4','6','6','0','6','1']],[19,'R Jadeja','Shashank S & A Omarzai & M Stoinis',12,['4','6','W','1','1','0']],[20,'J Archer','M Stoinis & T Boult & A Deep',4,['0','4','W','0','W','0']]],
    [[1,'V Vijaykumar','Y Jaiswal & V Suryavanshi',13,['1','0','0','4','4','4']],[2,'Y Chahal','Y Jaiswal & V Suryavanshi',11,['1','1','0','2','1','6']],[3,'T Boult','Y Jaiswal & V Suryavanshi',5,['0','0','4','1','0','0']],[4,'A Deep','Y Jaiswal & V Suryavanshi',11,['2','1','0','4','0','4']],[5,'V Vijaykumar','Y Jaiswal & V Suryavanshi & D Jurel',8,['1','0','6','W','0','1']],[6,'T Boult','D Jurel & Y Jaiswal',5,['0','1','1','2','1','0']],[7,'H Pandya','D Jurel & Y Jaiswal',6,['0','4','0','1','0','1']],[8,'V Vijaykumar','Y Jaiswal & D Jurel',7,['1','1','1','0','4','0']],[9,'H Pandya','Y Jaiswal & D Jurel',7,['0','1','0','6','0','W']],[10,'A Deep','Y Jaiswal & R Parag',8,['1','0','2','1','0','4']],[11,'Y Chahal','R Parag & Y Jaiswal',5,['1','1','1','1','1','0']],[12,'H Pandya','R Parag & Y Jaiswal',8,['4','0','1','0','2','1']],[13,'A Deep','Y Jaiswal',20,['0','4','0','6','6','4']],[14,'Y Chahal','R Parag & Y Jaiswal',12,['4','1','6','0','1','0']],[15,'V Vijaykumar','Y Jaiswal & R Parag',12,['4','1','0','1','6','W']],[16,'A Omarzai','R Parag & Shubham Dubey',10,['1','1','1','6','0','1']],[17,'T Boult','Shubham Dubey & R Jadeja',4,['0','0','4','W','0','W']],[18,'H Pandya','R Parag & D Ferraria',8,['0','0','1','6','0','1']],[19,'Y Chahal','D Ferraria & R Parag',14,['4','0','4','4','1','0wd','0']],[20,'T Boult','D Ferraria & J Archer',6,['4','0','2','0','W','0']]]
  ],
  1: [
    [[1,'J Bumrah','A Sharma & S Hope & I Kishan',4,['1','1','1','1','W','0']],[2,'S Thakur','S Hope & I Kishan',6,['0','4','0','1','1','0']],[3,'J Bumrah','I Kishan & S Hope & NK Reddy',7,['1','4','0','2','W','0']],[4,'A Singh','I Kishan & NK Reddy',13,['1','4','1','0wd','0wd','4','1','0']],[5,'S Thakur','I Kishan & NK Reddy',8,['1','0','4','1','1','1']],[6,'M Pathirana','NK Reddy & I Kishan',9,['0wd','0','1','0','4','2','1']],[7,'M Santner','I Kishan & NK Reddy',11,['1','0','4','0','6','0']],[8,'A Singh','I Kishan & NK Reddy',6,['1','1','1','2','1','0']],[9,'M Pathirana','NK Reddy & I Kishan',9,['0','4','0','4','1','0']],[10,'M Santner','NK Reddy & I Kishan',8,['6','0','0','1','0','1']],[11,'W Jacks','I Kishan',16,['4','0','4','4','4','0']],[12,'M Pathirana','NK Reddy & I Kishan',8,['1','1','0','0wd','1','0','4']],[13,'A Singh','NK Reddy & I Kishan',10,['1','4','4','0','1','0']],[14,'S Thakur','I Kishan & NK Reddy',4,['2','0','1','0','0','1']],[15,'M Santner','NK Reddy & S Hetmyer & I Kishan',7,['W','1','0','2','4','0']],[16,'M Pathirana','S Hetmyer & I Kishan & Klaasen',13,['1','6','0','6','W','0']],[17,'J Bumrah','S Hetmyer & P Cummins & Klaasen',6,['W','1','0','1','0','4']],[18,'M Santner','P Cummins & Klaasen',15,['1','0','6','0','4','4']],[19,'S Thakur','P Cummins & Klaasen',18,['1','0','4','6','6','0wd','W']],[20,'J Bumrah','P Cummins & S Hussain',8,['4','0','2','1','0','1']]],
    [[1,'P Cummins','R Sharma & R Rickleton',5,['0','1','1','1','1','1']],[2,'T Natarajan','R Sharma & Q De Kock & R Rickleton',5,['W','0','4','0','1','0']],[3,'P Cummins','Q De Kock & R Rickleton',7,['0','2','1','0','0','4']],[4,'P Hinge','Q De Kock',9,['2','0','0','6','0','1']],[5,'S Hussain','Q De Kock & R Rickleton',9,['0','4','0','1','4','0']],[6,'T Natarajan','Q De Kock & R Rickleton',4,['1','1','1','1','0','W']],[7,'S Hussain','R Rickleton & SK Yadav',10,['1','0','1','1','1','6']],[8,'P Hinge','SK Yadav & R Rickleton',10,['4','0','1','0','1','4']],[9,'E Malinga','R Rickleton & SK Yadav',8,['0','1','1','0','2','4']],[10,'P Cummins','SK Yadav & R Rickleton & T Varma',5,['1','W','1','1','1','1']],[11,'E Malinga','SK Yadav & T Varma',3,['1','0','0','0','1','0','0']],[12,'P Hinge','T Varma & SK Yadav',8,['0','4','1','1','2','W']],[13,'S Hussain','SK Yadav & N Dhir',12,['1','4','0','6','1','0']],[14,'E Malinga','N Dhir & SK Yadav',13,['4','6','0','2','1','0']],[15,'S Hussain','N Dhir',24,['4','4','0','4','6','6']],[16,'P Hinge','SK Yadav & N Dhir',17,['1','4','0','4','4','4']],[17,'T Natarajan','SK Yadav & N Dhir',15,['4','1','0','6','0','4']],[18,'P Cummins','SK Yadav & W Jacks & N Dhir',6,['0','4','W','0','1','1']],[19,'E Malinga','N Dhir & W Jacks & M Santner',12,['4','6','0','0wd','1','W','0']],[20,'T Natarajan','N Dhir',5,['4','0','0','1']]]
  ],
  2: [
    [[1,'S Baker','M Marsh & J Inglis',8,['0','1','4','2','0','1']],[2,'M Kumar','J Inglis & M Marsh',4,['2','0','1','0','1','0']],[3,'K Jamieson','M Marsh & J Inglis & A Markram',7,['4','1','2','0','W','0']],[4,'S Baker','M Marsh & N Pooran & A Markram',9,['2','4','W','0','1','2']],[5,'V Nigam','N Pooran & A Badoni & A Markram',16,['4','6','4','W','1','1']],[6,'A Patel','A Markram & A Badoni & S Curran & A Samad',2,['1','1','0','W','W','0']],[7,'M Kumar','A Badoni & A Samad',11,['4','1','0','4','1','1']],[8,'V Nigam','A Badoni & A Samad',15,['4','4','6','0','1','0']],[9,'K Jamieson','A Badoni & A Samad',7,['0','1','2','0','4','0']],[10,'A Patel','A Badoni & A Samad',8,['2','1','4','0','1','0']],[11,'K Jamieson','A Samad',10,['0','0','2','4','0','4']],[12,'M Kumar','A Badoni',8,['4','0','0','0','0wd','2','1']],[13,'S Baker','A Badoni & A Samad',5,['0','1','0','4','0','W']],[14,'V Nigam','A Badoni & S Ahmed & Mayank Y & Kuldeep Y',5,['1','4','0','W','W','0']],[15,'A Patel','A Badoni',10,['0','2','0','2','0','6']],[16,'K Jamieson','Kuldeep Y & A Badoni',13,['1','4','0nb','2','0','4','1']],[17,'S Baker','A Badoni & Kuldeep Y & Prince Y',8,['0','6','1','W','0','0wd','0']],[18,'A Patel','A Badoni',19,['4','6','0','4','4','1']],[19,'M Kumar','A Badoni',2,['0','0','2','0','W']]],
    [[1,'Kuldeep Y','KL Rahul & P Shaw & R Pant',15,['1','6','4','W','4','0']],[2,'Prince Y','KL Rahul & R Pant',10,['0wd','2','1','2','0','4','0']],[3,'Mayank Y','KL Rahul',6,['0','6','0','0','0','0']],[4,'D Chahar','R Pant & T Stubbs & KL Rahul',11,['0','W','6','4','1','0']],[5,'Kuldeep Y','T Stubbs & D Miller & KL Rahul',7,['W','0','6','0','1','0']],[6,'S Ahmed','D Miller & KL Rahul',8,['1','1','0','1','4','1']],[7,'Prince Y','KL Rahul & D Miller',8,['1','0','4','2','0','1']],[8,'Kuldeep Y','D Miller & KL Rahul',7,['4','0','1','0wd','0','1','0']],[9,'S Ahmed','KL Rahul & S Rizwi & D Miller',7,['4','W','2','0','1','0']],[10,'D Chahar','S Rizwi & D Miller & Ashutosh S',2,['0','0','1','1','W','0']],[11,'Mayank Y','D Miller & Ashutosh S',7,['0','4','0','1','1','1']],[12,'Kuldeep Y','D Miller & Ashutosh S',12,['4','0','0','1','6','1']],[13,'Prince Y','Ashutosh S',23,['4','0','4','6','0wd','4','4']],[14,'S Ahmed','D Miller & Ashutosh S',27,['6','6','4','1','6','4']],[15,'Mayank Y','D Miller & A Patel & V Nigam & M Kumar & Ashutosh S',8,['0','W','W','W','1','0wd','6']],[16,'D Chahar','M Kumar & Ashutosh S',15,['1','0','4','4','0','6']]]
  ],
  3: [
    [[1,'J Hazlewood','Finn Allen & A Raghuvanshi',6,['1','1','1','1','1','1']],[2,'B Kumar','A Raghuvanshi & Finn Allen',8,['1','4','1','2','0','W']],[3,'J Hazlewood','Finn Allen & S Narine',5,['0','1','1','1','1','1']],[4,'B Kumar','Finn Allen & S Narine',6,['1','1','1','1','1','1']],[5,'J Hazlewood','S Narine & Finn Allen & N Wadhera',7,['1','0','1','0wd','2','0wd','W','1']],[6,'R Shepherd','N Wadhera & Finn Allen',11,['1','0','1','1','4','4']],[7,'Suyash S','N Wadhera & Finn Allen',11,['4','0','1','0','6','0']],[8,'R Shepherd','N Wadhera & Finn Allen',12,['4','1','4','0','2','1']],[9,'Suyash S','Finn Allen',15,['0','4','0','6','4','1']],[10,'K Pandya','Finn Allen & N Wadhera',7,['1','1','0','4','1','0']],[11,'R Shepherd','Finn Allen',22,['4','0','6','6','0','6']],[12,'Suyash S','N Wadhera & Rinku S',3,['0','0wd','0','W','2','0','0']],[13,'K Pandya','Finn Allen & Rinku S',11,['6','1','0','2','2','0']],[14,'B Kumar','Finn Allen & Rinku S & Ramandeep S',10,['1','0','4','4','W','1']],[15,'R Shepherd','Ramandeep S & Finn Allen',21,['1','0','4','6','6','4']],[16,'K Pandya','Ramandeep S & Finn Allen',10,['1','4','0','4','1','0']],[17,'J Hazlewood','Finn Allen & Ramandeep S & B Stokes',10,['0','1','1','0','W','0wd','6']],[18,'Suyash S','Ramandeep S & B Stokes',11,['4','0','1','4','2','0']],[19,'K Pandya','Ramandeep S & H Rana & Varun C & B Stokes',6,['W','0','W','1','4','1']],[20,'B Kumar','B Stokes & Varun C',11,['0','6','4','1','0','0']]],
    [[1,'H Rana','V Kohli & D Padikkal',15,['4','1','2','0','2','6']],[2,'V Arora','V Kohli & P Salt & R Patidar & J Sharma',0,['0','W','W','W','0','0']],[3,'K Tyagi','D Padikkal',12,['0','4','0','6','2','0']],[4,'H Rana','J Sharma & K Pandya',5,['0','0','0','4','W','1']],[5,'V Arora','K Pandya & D Padikkal',10,['1','4','4','0','0','1']],[6,'B Stokes','D Padikkal & K Pandya',8,['4','0','0','1','1','2']],[7,'K Tyagi','K Pandya & D Padikkal',9,['0','1','1','2','4','1']],[8,'Varun C','K Pandya & V Iyer',8,['0','6','0','2','W','0']],[9,'S Narine','D Padikkal & V Iyer',10,['0','2','6','0','1','1']],[10,'Varun C','V Iyer & D Padikkal',7,['1','1','4','0','1','0']],[11,'S Narine','V Iyer & D Padikkal',8,['6','0','0','1','1','0']],[12,'B Stokes','D Padikkal & V Iyer',7,['1','0','1','1','0','4']],[13,'K Tyagi','D Padikkal & V Iyer',11,['4','0','1','1','0nb','0','4']],[14,'H Rana','V Iyer & D Padikkal',13,['1','4','0','6','1','0wd','0']],[15,'V Arora','D Padikkal & T David',14,['W','0','0','4','6','4']],[16,'Varun C','V Iyer & T David',7,['0','4','1','1','0','1']],[17,'B Stokes','V Iyer & R Shepherd',6,['4','0','0','2','W','0']],[18,'H Rana','T David',29,['6','2','0wd','2','6','6','6']],[19,'Varun C','R Shepherd & B Kumar & T David',9,['W','1','4','0','4','W']],[20,'V Arora','B Kumar',0,['W']]]
  ],
  4: [
    [[1,'Avesh Khan','S Gill & J Buttler',6,['4','0','0','0','1','1']],[2,'N Ahmed','J Buttler & S Gill',8,['0','4','0','1','1','0wd','1']],[3,'Avesh Khan','J Buttler & S Gill',12,['6','0','1','4','0','1']],[4,'T Deshpande','S Gill & J Buttler',10,['4','0','0','1','4','0wd','0']],[5,'A Hosein','S Gill & J Buttler',17,['1','4','6','0','6','0']],[6,'T Deshpande','S Gill & J Buttler',9,['1','0','4','2','1','1']],[7,'J Overtone','S Gill',17,['4','0','6','6','0','1']],[8,'N Ahmed','S Gill & J Buttler',9,['0','4','2','2','1','W']],[9,'S Dube','S Gill & S Sudharshan',7,['1','0','1','1','4','0']],[10,'A Hosein','S Gill & S Sudharshan',16,['4','0','6','4','1','1']],[11,'S Dube','S Sudharshan & S Gill',11,['1','1','4','0','4','1']],[12,'T Deshpande','S Sudharshan & G Philips & S Gill',11,['0','4','6','W','1','0']],[13,'S Dube','G Philips',9,['0','4','2','0','2','0wd','0b']],[14,'N Ahmed','S Gill & G Philips',11,['4','4','0','2','1','0']],[15,'J Overtone','S Gill & G Philips',11,['1','1','4','1','0','4']],[16,'Avesh Khan','S Gill & W Sundar & G Philips',8,['6','W','1','0','1','0']],[17,'T Deshpande','G Philips & W Sundar',8,['1','0','1','4','1','1']],[18,'S Dube','W Sundar & G Philips',7,['1','4','1','1','0','W']],[19,'N Ahmed','W Sundar & J Holder',11,['1','1','1','4','1','0wd','2']],[20,'Avesh Khan','J Holder & W Sundar & R Khan',6,['1','0','4','W','0','0wd','0']]],
    [[1,'M Siraj','R Gaikwad & Urvil Patel',5,['1','1','1','1','0','1']],[2,'K Rabada','R Gaikwad & Urvil Patel',7,['0','4','1','0','1','1']],[3,'M Siraj','R Gaikwad & Urvil Patel',6,['1','1','0','1','2','1']],[4,'P Krishna','Urvil Patel & R Gaikwad',9,['0','0wd','1','1','4','1','1']],[5,'K Rabada','R Gaikwad & Urvil Patel',8,['1','4','0','1','1','1']],[6,'H Patel','Urvil Patel & R Gaikwad',12,['0','6','1','1','0','4']],[7,'R Tewatia','R Gaikwad & Urvil Patel',14,['0','1','4','4','4','1']],[8,'R Khan','Urvil Patel & R Gaikwad & S Samson',6,['1','0','4','W','1','0']],[9,'H Patel','S Samson & Urvil Patel',19,['4','1','4','4','6','0']],[10,'P Krishna','S Samson & Urvil Patel',17,['4','4','0','1','6','2']],[11,'R Khan','S Samson & Urvil Patel & A Mhatre',8,['4','2','0','1','W','1']],[12,'R Tewatia','A Mhatre',19,['4','6','0','4','4','1']],[13,'P Krishna','A Mhatre & S Samson & N Rana',7,['1','2','W','4','0','0']],[14,'R Khan','A Mhatre & D Brevis & N Rana',6,['W','1','0','1','4','0']],[15,'K Rabada','N Rana & D Brevis',6,['1','0','4','0','1','W']],[16,'P Krishna','D Brevis & S Dube',21,['4','1','6','6','4','0']],[17,'M Siraj','D Brevis & J Overtone & S Dube',4,['0','2','0','W','1','1']],[18,'K Rabada','S Dube & A Hosein & J Overtone',4,['2','0','W','1','1','W']],[19,'R Khan','J Overtone & N Ahmed',5,['1','1','0','1','1','1']],[20,'M Siraj','J Overtone & Avesh Khan & N Ahmed',9,['W','4','2','2','1','W']]]
  ],
  5: [
    [[1,'M Shami','A Sharma & S Hope',16,['0','4','0wd','0','4','1','6']],[2,'J Archer','A Sharma',34,['6','6','4','6','6','6']],[3,'R Bishnoi','S Hope & A Sharma',19,['1','2','6','4','2','4']],[4,'Sandeep S','S Hope',24,['6','4','6','4','4','0']],[5,'J Archer','A Sharma & I Kishan',15,['4','6','4','W','0','1']],[6,'Nahid Rana','I Kishan',22,['4','6','6','2','4','0']],[7,'Sandeep S','S Hope & S Hetmyer',9,['0','4','4','0','W','1']],[8,'R Bishnoi','S Hetmyer',16,['6','0','4','0','4','2']],[9,'Nahid Rana','I Kishan & S Hetmyer',7,['0','1','1','4','1','0']],[10,'R Bishnoi','I Kishan & S Hetmyer',8,['0','1','0','2','4','1']],[11,'R Jadeja','S Hetmyer',13,['6','0','2','0','4','1']],[12,'M Shami','S Hetmyer & I Kishan & Klaasen',10,['1','1','6','W','1','1']],[13,'R Jadeja','I Kishan & Klaasen & NK Reddy',10,['1','6','W','1','1','1']],[14,'Sandeep S','NK Reddy & I Kishan',9,['4','1','1','2','0','1']],[15,'J Archer','NK Reddy & I Kishan',11,['0','4','1','4','0','0wd','1']],[16,'R Jadeja','I Kishan & NK Reddy',9,['2','4','0','1','1','1']],[17,'M Shami','I Kishan & NK Reddy',13,['6','2','1','4','0','W']],[18,'Nahid Rana','I Kishan & S Hussain & P Cummins',4,['W','1','1','1','1','0']],[19,'R Jadeja','P Cummins & S Hussain',7,['2','0','4','0','1','0']],[20,'M Shami','P Cummins & S Hussain & E Malinga',4,['0b','0wd','0','1','W','1','1']]],
    [[1,'P Cummins','Y Jaiswal & V Suryavanshi',8,['0','4','2','1','1','0']],[2,'P Hinge','V Suryavanshi & D Jurel & Y Jaiswal',15,['6','W','6','1','1','1']],[3,'S Hussain','D Jurel & R Parag & Y Jaiswal',9,['2','4','W','1','1','1']],[4,'T Natarajan','R Parag & Y Jaiswal',9,['2','2','0','4','1','0']],[5,'NK Reddy','R Parag & Y Jaiswal',16,['6','0','4','1','4','1']],[6,'P Hinge','Y Jaiswal & R Parag',10,['4','2','0','2','1','1']],[7,'S Hussain','R Parag & Y Jaiswal',17,['4','0','6','1','0','6']],[8,'T Natarajan','R Parag & Y Jaiswal',11,['4','4','0','1','2','0']],[9,'E Malinga','R Parag & Shubham Dubey & Y Jaiswal',5,['W','1','1','1','1','1']],[10,'P Cummins','Shubham Dubey & Y Jaiswal',8,['4','0','2','1','1','W']],[11,'E Malinga','Y Jaiswal & R Jadeja',8,['2','4','0','1','1','0']],[12,'S Hussain','R Jadeja',16,['4','0','4','4','0','4']],[13,'P Cummins','Y Jaiswal & R Jadeja',10,['6','1','0','2','0','1']],[14,'P Hinge','R Jadeja & Y Jaiswal',15,['4','6','4','0','1','0']],[15,'A Sharma','R Jadeja',14,['2','0','4','4','0wd','2','1']],[16,'T Natarajan','R Jadeja & Y Jaiswal',5,['4','0','0','1','0','W']],[17,'E Malinga','R Jadeja & J Archer & D Ferraria',4,['W','0','2','1','0','1']],[18,'P Cummins','D Ferraria & J Archer',5,['1','1','1','0','1','1']],[19,'T Natarajan','D Ferraria & J Archer & R Bishnoi',4,['1','0','W','2','1','0']],[20,'E Malinga','R Bishnoi & M Shami & Sandeep S & D Ferraria',5,['W','W','0','1','4']]]
  ],
  6: [
    [[1,'V Vijaykumar','M Marsh & A Markram & J Inglis',9,['W','1','1','2','4','1']],[2,'T Boult','A Markram & N Pooran & J Inglis',2,['0','W','1','1','0','0']],[3,'V Vijaykumar','J Inglis & N Pooran',6,['1','1','2','0','1','1']],[4,'Y Chahal','N Pooran & A Badoni & J Inglis',4,['W','0','1','1','1','1']],[5,'H Pandya','J Inglis & A Badoni & S Curran',7,['1','0','W','1','4','1']],[6,'T Boult','J Inglis',18,['6','0','4','4','4','0']],[7,'A Deep','S Curran & J Inglis',10,['4','4','0','0','1','1']],[8,'Y Chahal','J Inglis & S Curran',7,['4','0','1','1','1','0']],[9,'A Deep','J Inglis & S Curran',11,['4','4','1','1','0','1']],[10,'A Omarzai','J Inglis & S Curran',5,['1','1','1','1','0','1']],[11,'H Pandya','J Inglis & S Curran',9,['4','0','2','1','1','1']],[12,'A Omarzai','J Inglis & A Samad & S Curran',13,['W','1','1','0wd','4','6','0']],[13,'V Vijaykumar','S Curran & S Ahmed & A Samad',8,['4','W','1','1','1','1']],[14,'H Pandya','A Samad & S Ahmed',8,['1','1','4','0','1','1']],[15,'A Deep','S Ahmed & A Samad',17,['4','0','6','1','0','6']],[16,'Y Chahal','S Ahmed & A Samad',10,['4','0','1','4','1','0']],[17,'T Boult','A Samad & Kuldeep Y & S Ahmed',8,['6','W','0','1','1','0']],[18,'Y Chahal','S Ahmed & Kuldeep Y',7,['1','1','1','1','2','1']],[19,'V Vijaykumar','S Ahmed & Mayank Y',6,['4','0','2','0','W','0']],[20,'T Boult','Kuldeep Y & Mayank Y',5,['1','1','1','0','1','1']]],
    [[1,'Kuldeep Y','P Arya & P Singh',8,['1','1','1','1','4','0']],[2,'Mayank Y','P Singh & P Arya',13,['6','1','1','4','1','0']],[3,'Prince Y','P Singh',26,['4','4','0','6','6','6']],[4,'D Chahar','P Arya & P Singh',9,['4','0','1','4','0','0']],[5,'Kuldeep Y','P Arya & P Singh',13,['6','1','0','4','0','2']],[6,'Mayank Y','P Arya & P Singh & S Iyer',5,['1','1','1','W','1','1']],[7,'S Ahmed','P Arya',22,['4','0','4','4','4','6']],[8,'D Chahar','S Iyer & P Arya & H Pandya',6,['1','1','4','0','W','0']],[9,'Prince Y','P Arya & H Pandya',5,['1','0','2','0','2','0']],[10,'Mayank Y','P Arya & H Pandya & C Connoly',4,['1','W','1','1','1','0']],[11,'S Ahmed','C Connoly & P Arya',9,['4','0','1','1','2','1']],[12,'D Chahar','C Connoly',16,['6','0','4','4','0wd','0','1']],[13,'Kuldeep Y','C Connoly & P Arya',14,['1','6','0','4','2','1']],[14,'Mayank Y','P Arya & C Connoly & Shashank S',3,['1','W','1','1','0','W']],[15,'Kuldeep Y','P Arya & M Stoinis & A Omarzai',3,['1','1','1','W','0','0']],[16,'S Ahmed','P Arya',15,['6','4','4','0','1']]]
  ]
};
