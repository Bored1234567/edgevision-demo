// EdgeVision built-in channels.
// Every video below was checked on Dec 27, 2026: YouTube oEmbed returned the title and
// channel, and the watch page reported playabilityStatus OK and playableInEmbed true.
// Durations are the lengthSeconds reported by YouTube. Videos are played only through
// YouTube's embedded player; nothing is downloaded or rehosted.
// streamSafe marks channels built from government, science, or public-domain sources.
window.EDGEVISION_CHANNELS = [
  { id: "b02", num: 2, call: "TOON", name: "Saturday Morning", desc: "Classic cartoons from Warner Bros. and WB Kids", items: [
    { yt: "Fg_KxhW8-PY", dur: 3622, title: "Looney Tunes | 1 Hour of Classic Cartoon Icons", by: "Warner Bros. Classics" },
    { yt: "wH5eg73iE48", dur: 3928, title: "Classic Cartoon MARATHON Vol. 6 | Tom & Jerry, Looney Tunes, Scooby-Doo!", by: "WB Kids" },
    { yt: "mVc8NMldpls", dur: 2185, title: "Looney Tunes | Bugs Bunny 1950's Full Episode Compilation", by: "Warner Bros. Classics" },
    { yt: "7fVDbAPnBAg", dur: 2705, title: "Looney Tunes | Classic Daffy Duck Mega Compilation", by: "Warner Bros. Classics" },
    { yt: "LUdRaHhXnBg", dur: 696, title: "That's a Wrap: FULL EPISODE | The Marvelous Misadventures of Flapjack", by: "Cartoon Cartoons" }
  ]},
  { id: "b03", num: 3, call: "DISN", name: "Disney Classics", desc: "Official clips and shorts from Disney and Disney Kids", items: [
    { yt: "O_PFsjkfuYg", dur: 156, title: "Tea Party | Alice in Wonderland Official Clip", by: "Disney" },
    { yt: "QBGPt6MVJOI", dur: 420, title: "Corn Chips | Mickey Mouse and Friends: Classic Shorts", by: "Disney Kids" },
    { yt: "wlpswslcxoo", dur: 277, title: "Christmas Day Surprise | Lady and The Tramp | Official Clip", by: "Disney" },
    { yt: "eIXwnEthPmM", dur: 711, title: "Princesses First Time Meeting Villains | Disney Princess", by: "Disney Kids" }
  ]},
  { id: "b04", num: 4, call: "FLIX", name: "Coming Attractions", desc: "Official 90s movie trailers", items: [
    { yt: "QWBKEmWWL38", dur: 76, title: "Jurassic Park Official Trailer #1 (1993)", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "v-PjgYDrg70", dur: 88, title: "Toy Story (1995) Trailer #1", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "eHcZlPpNt0Q", dur: 82, title: "The Lion King (1994) Trailer #1", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "cXcH0f2B2vA", dur: 121, title: "Ace Ventura: Pet Detective (1994) Official Trailer", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "8piqd2BWeGI", dur: 168, title: "Speed (1994) Trailer #1", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "vKQi3bBA1y8", dur: 140, title: "The Matrix (1999) Official Trailer #1", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "xNWSGRD5CzU", dur: 134, title: "Toy Story 2 (1999) Trailer #1", by: "Rotten Tomatoes Classic Trailers" }
  ]},
  { id: "b05", num: 5, call: "NASA", name: "Space Station", desc: "Official NASA mission footage", streamSafe: true, items: [
    { yt: "nOcDftgR5UQ", dur: 157, title: "Apollo 11: Landing on the Moon", by: "NASA" },
    { yt: "zsJpUCWfyPE", dur: 692, title: "STS-129 HD Launch", by: "NASA" },
    { yt: "MdvoA-sjs0A", dur: 420, title: "Apollo 13: 'Houston, We've Had a Problem'", by: "NASA" },
    { yt: "1Mqsd0ru_pc", dur: 308, title: "Apollo 15: \"Never Been on a Ride like this Before\"", by: "NASA" },
    { yt: "7_SNFrTr_oo", dur: 1708, title: "NASA's Final Space Shuttle Launch 10th Anniversary Replay", by: "NASA" }
  ]},
  { id: "b06", num: 6, call: "WILD", name: "Wild Earth", desc: "Nature films from BBC Earth", items: [
    { yt: "Hx5d07OQXcE", dur: 209, title: "This Spiky Animal Blows Snot Bubbles", by: "BBC Earth" },
    { yt: "ZiPoqQn63L0", dur: 207, title: "Baby Flying Squirrel Takes Flight for the First Time", by: "BBC Earth" },
    { yt: "BG_zMQtYB_E", dur: 202, title: "Adorable Seal Pup Starts to Explore | Frozen Planet II", by: "BBC Earth" },
    { yt: "l9GMrP-2-Wc", dur: 260, title: "Fox Dives Head First in to Snow | Planet Earth II", by: "BBC Earth" },
    { yt: "7xRxpicxeFQ", dur: 236, title: "The World's Longest Beak | Planet Earth II", by: "BBC Earth" },
    { yt: "elCIWoa_2vM", dur: 246, title: "A Race Against Time | Africa", by: "BBC Earth" }
  ]},
  { id: "b07", num: 7, call: "PLAY", name: "Game Ads", desc: "Official PlayStation adverts from the 90s and early 2000s", items: [
    { yt: "HbwvnaNJVZ4", dur: 61, title: "PlayStation advert: S.A.P.S | 1995", by: "PlayStation Europe" },
    { yt: "YWmbUMStlGI", dur: 42, title: "PlayStation advert: Mental Wealth | 1999", by: "PlayStation Europe" },
    { yt: "QIW4HMl81hw", dur: 61, title: "PlayStation advert: Double Life", by: "PlayStation Europe" },
    { yt: "Laf9vpJMDjA", dur: 61, title: "PlayStation 2 advert: Welcome To The Third Space | 2000", by: "PlayStation Europe" },
    { yt: "se21W6fJdIM", dur: 61, title: "PlayStation 2 advert: Bambi | 2001", by: "PlayStation Europe" },
    { yt: "wZkMdi3XBhw", dur: 201, title: "For The Players Since 1995", by: "PlayStation Access" }
  ]},
  { id: "b08", num: 8, call: "KIDS", name: "Kids Club", desc: "Clips from the official Sesame Street channel", items: [
    { yt: "Mh85R-S-dh8", dur: 142, title: "Sesame Street: Ernie and his Rubber Duckie", by: "Sesame Street" },
    { yt: "dKCdV20zLMs", dur: 608, title: "Sesame Street: Meet Julia (Full Clip)", by: "Sesame Street" },
    { yt: "yjiX4Q6q6rA", dur: 221, title: "Sesame Street: Abby and Elmo Figure Out What a Straw Can Do", by: "Sesame Street" },
    { yt: "ewhwY5-EP38", dur: 92, title: "Sesame Street: Sharing Song!", by: "Sesame Street" }
  ]},
  { id: "b09", num: 9, call: "LOLZ", name: "Comedy Hour", desc: "Sketches from Saturday Night Live", items: [
    { yt: "Lug5Tj1iGiE", dur: 233, title: "Woodstock - SNL", by: "Saturday Night Live" },
    { yt: "w5WFb7osRN4", dur: 263, title: "Seat Buddy - SNL", by: "Saturday Night Live" },
    { yt: "Bl0gjyqDnqY", dur: 209, title: "Target Lady: New Trainee - SNL", by: "Saturday Night Live" },
    { yt: "7JxF235L5iE", dur: 315, title: "Reindeer - SNL", by: "Saturday Night Live" },
    { yt: "nqZ-pNZkQFs", dur: 189, title: "The Understudy - SNL", by: "Saturday Night Live" }
  ]},
  { id: "b10", num: 10, call: "HITS", name: "90s Music Videos", desc: "Official 90s music videos from the artists' channels", items: [
    { yt: "hTWKbfoikeg", dur: 278, title: "Nirvana - Smells Like Teen Spirit (Official Music Video)", by: "NirvanaVEVO" },
    { yt: "NUTGr5t3MoY", dur: 194, title: "Green Day - Basket Case [Official Music Video] (4K Upgrade)", by: "Green Day" },
    { yt: "kemivUKb4f4", dur: 241, title: "Weezer - Buddy Holly (Official Music Video)", by: "WeezerVEVO" },
    { yt: "z5rRZdiu1UE", dur: 183, title: "Beastie Boys - Sabotage (Official Music Video)", by: "BeastieBoysVEVO" },
    { yt: "4JkIs37a2JE", dur: 235, title: "Jamiroquai - Virtual Insanity (Official Video)", by: "JamiroquaiVEVO" },
    { yt: "TR3Vdo5etCQ", dur: 301, title: "No Doubt - Don't Speak (Official 4K Music Video)", by: "NoDoubtVEVO" },
    { yt: "L_jWHffIx5E", dur: 237, title: "Smash Mouth - All Star", by: "SmashMouthVEVO" },
    { yt: "K7l5ZeVVoCA", dur: 146, title: "blink-182 - What's My Age Again? (Official Music Video)", by: "blink182VEVO" },
    { yt: "GLvohMXgcBo", dur: 267, title: "Red Hot Chili Peppers - Under The Bridge (Official Music Video)", by: "Red Hot Chili Peppers" }
  ]},
  { id: "b11", num: 11, call: "RTRX", name: "80s Rewind", desc: "Official 80s music videos", items: [
    { yt: "djV11Xbc914", dur: 244, title: "a-ha - Take On Me (Official Video) [4K]", by: "a-ha" },
    { yt: "nKhN1t_7PEY", dur: 289, title: "Mr. Mister - Broken Wings (Official Video)", by: "MrMisterVEVO" },
    { yt: "K1b8AhIsSYQ", dur: 298, title: "Starship - We Built This City (Official Music Video) [HD]", by: "RHINO" },
    { yt: "E0Kv6vxZwL8", dur: 253, title: "The Cars - Magic (Official Music Video)", by: "RHINO" },
    { yt: "41P8UxneDJE", dur: 228, title: "Heart - These Dreams (Official Music Video)", by: "HeartVEVO" },
    { yt: "3wxyN3z9PL4", dur: 268, title: "Starship - Nothing's Gonna Stop Us Now (Official Music Video) [HD]", by: "RHINO" },
    { yt: "l9ml3nyww80", dur: 212, title: "Bananarama - Cruel Summer (Official Video)", by: "London Records" }
  ]},
  { id: "b12", num: 12, call: "GRNG", name: "Alt & Brit Rock", desc: "Official videos from Nirvana, Green Day, Weezer, Oasis, Blur and No Doubt", items: [
    { yt: "vabnZ9-ex7o", dur: 224, title: "Nirvana - Come As You Are (Official Music Video)", by: "NirvanaVEVO" },
    { yt: "PbgKEjNBHqM", dur: 298, title: "Nirvana - In Bloom (Official Music Video)", by: "NirvanaVEVO" },
    { yt: "42BBdzzgPNM", dur: 228, title: "Green Day - Longview [Official Music Video] (4K Upgrade)", by: "Green Day" },
    { yt: "LHQqqM5sr7g", dur: 254, title: "Weezer - Undone - The Sweater Song (Official Music Video)", by: "WeezerVEVO" },
    { yt: "cmpRLQZkTb8", dur: 288, title: "Oasis - Don’t Look Back In Anger", by: "OasisVEVO" },
    { yt: "SSbBvKaM6sk", dur: 123, title: "Blur - Song 2 (Official Music Video)", by: "Blur" },
    { yt: "6hzrDeceEKc", dur: 279, title: "Oasis - Wonderwall (Official Video)", by: "Oasis" },
    { yt: "WDswiT87oo8", dur: 253, title: "Blur - Girls And Boys (Official Music Video)", by: "Blur" },
    { yt: "PHzOOQfhPFg", dur: 207, title: "No Doubt - Just A Girl", by: "NoDoubtVEVO" }
  ]},
  { id: "b13", num: 13, call: "SOUL", name: "R&B, Pop & Hip-Hop", desc: "Official videos from TLC, Backstreet Boys, Coolio, Will Smith, Salt-N-Pepa and the Red Hot Chili Peppers", items: [
    { yt: "XmH4_pr6mH0", dur: 257, title: "TLC - Ain't 2 Proud 2 Beg (Official Video)", by: "TLCVEVO" },
    { yt: "dP2t9LBeAwo", dur: 271, title: "TLC - Red Light Special (Official HD Video)", by: "TLCVEVO" },
    { yt: "4fndeDfaWCg", dur: 219, title: "Backstreet Boys - I Want It That Way (Official HD Video)", by: "BackstreetBoysVEVO" },
    { yt: "6M6samPEMpM", dur: 362, title: "Backstreet Boys - Everybody (Backstreet's Back) (Official HD Video)", by: "BackstreetBoysVEVO" },
    { yt: "SQCSxqScSVQ", dur: 255, title: "Coolio - Gangsta's Paradise (feat. L.V.) [Official 4K Music Video]", by: "CoolioVEVO" },
    { yt: "fiBLgEx6svA", dur: 232, title: "Will Smith - Men In Black (Official Video)", by: "WillSmithVEVO" },
    { yt: "3JcmQONgXJM", dur: 230, title: "Will Smith - Gettin' Jiggy Wit It", by: "WillSmithVEVO" },
    { yt: "vCadcBR95oU", dur: 265, title: "Salt-N-Pepa - Push It (Official Music Video)", by: "SaltNPepaVEVO" },
    { yt: "YlUKcNNmywk", dur: 321, title: "Red Hot Chili Peppers - Californication (Official Music Video) [HD]", by: "Red Hot Chili Peppers" },
    { yt: "qORYO0atB6g", dur: 275, title: "Beastie Boys - Intergalactic", by: "BeastieBoysVEVO" },
    { yt: "9Ht5RZpzPqw", dur: 171, title: "blink-182 - All The Small Things (Official Music Video)", by: "blink182VEVO" },
    { yt: "LQj--Kjn0z8", dur: 206, title: "Smash Mouth - Walkin' On The Sun", by: "SmashMouthVEVO" }
  ]},
  { id: "b14", num: 14, call: "JAZZ", name: "Jazz Club", desc: "Official jazz videos from Miles Davis, Duke Ellington and John Coltrane", items: [
    { yt: "zqNTltOGh5c", dur: 547, title: "Miles Davis - So What (Official Video)", by: "MilesDavisVEVO" },
    { yt: "wTFPV1pk654", dur: 200, title: "Duke Ellington - Satin Doll (1962) [official video]", by: "StoryvilleRecords" },
    { yt: "D6mFGy4g_n8", dur: 172, title: "Duke Ellington and his Orchestra - Take The A Train (1962) [Official Video]", by: "StoryvilleRecords" },
    { yt: "pOePGV9Utrk", dur: 171, title: "Duke Ellington - Things Ain't What They Used To Be (1962) [official video]", by: "StoryvilleRecords" },
    { yt: "bPAC6zt_1ZM", dur: 265, title: "John Coltrane - Naima (2020 Remaster) [Official Audio]", by: "John Coltrane" }
  ]},
  { id: "b15", num: 15, call: "HOOP", name: "Hardwood Classics", desc: "Official NBA highlights from the 90s and beyond", items: [
    { yt: "vRf6WqCL-rY", dur: 323, title: "MJ's HIGHLIGHTS From 1997-98 Season | The Jordan Vault", by: "NBA" },
    { yt: "cuLprHh_BRg", dur: 353, title: "Best of Michael Jordan’s Playoff Games | The Jordan Vault", by: "NBA" },
    { yt: "ytyncBOjAAE", dur: 1045, title: "Michael Jordan's CAREER-HIGH 69-PT Performance | 35th Anniversary", by: "NBA" },
    { yt: "TrB20BZ454Y", dur: 185, title: "Top 10 Playoff Plays From the Bulls in the 90's", by: "NBA" },
    { yt: "meDNQFSQsA8", dur: 179, title: "Top 10 Plays of the 1992 Finals", by: "NBA" },
    { yt: "1fjhIWJSxfw", dur: 655, title: "Kobe Bryant's TOP 40 Plays of His NBA Career!", by: "NBA" },
    { yt: "D8eqg-tGb3A", dur: 170, title: "Kobe Bryant's Top 10 Plays of 2002-2003 NBA Season", by: "NBA" }
  ]},
  { id: "b16", num: 16, call: "GRID", name: "Football Classics", desc: "Official NFL Throwback highlights", items: [
    { yt: "dPagNJfANIM", dur: 1832, title: "EVERY Play with a Nickname!", by: "NFL Throwback" },
    { yt: "f3nqtM8KQ5g", dur: 1310, title: "Barry Sanders Mini-Movie: Untouchable with the Ball!", by: "NFL Throwback" },
    { yt: "p_7KuFfPc8k", dur: 2516, title: "The Most DISRESPECTFUL NFL Moments", by: "NFL Throwback" },
    { yt: "gYsg8grFajI", dur: 2850, title: "Best \"OMG\" Runs in NFL History!", by: "NFL Throwback" }
  ]},
  { id: "b17", num: 17, call: "ICE", name: "Hockey Night", desc: "Official NHL highlights", items: [
    { yt: "p4lM0MHKTrE", dur: 395, title: "Best Goal from Every Winter Classic | 2008-2023", by: "NHL" },
    { yt: "AtxmRWKGBDQ", dur: 2057, title: "NHL All-Star Moments of the Quarter-Century", by: "NHL" },
    { yt: "jhfpbTnypyk", dur: 1268, title: "Best of the Breakaway Challenge | NHL All-Star Skills Competition", by: "NHL" },
    { yt: "HSUdZ9sOQRU", dur: 599, title: "Great NHL Goals of the Decade | 2010-2019", by: "NHL" },
    { yt: "EEP-RRUaqWc", dur: 1110, title: "Greatest NHL Goals of the Quarter-Century Part 1: 2000-2009", by: "NHL" }
  ]},
  { id: "b18", num: 18, call: "DIAM", name: "Baseball Vault", desc: "Official MLB and MLB Vault highlights", items: [
    { yt: "C3CaJasnK0Y", dur: 3582, title: "1 hour of the BEST World Series moments since 2000!", by: "MLB" },
    { yt: "HJ8Mn7yBW7w", dur: 260, title: "10 times Ken Griffey Jr. ANNIHILATED a baseball!", by: "MLB Vault" },
    { yt: "abA497ZNmkM", dur: 400, title: "Ken Griffey Jr. ULTIMATE defensive highlights reel!", by: "MLB Vault" }
  ]},
  { id: "b19", num: 19, call: "OLYM", name: "Olympic Classics", desc: "Classic highlights from the official Olympic Games channel", items: [
    { yt: "QdHJEDsBzew", dur: 179, title: "Amazing Classic Highlights - Los Angeles 1984 Olympics", by: "Olympic Games" },
    { yt: "lfjoV3Tx7UM", dur: 144, title: "Montreal 1976 Olympic Games Highlights", by: "Olympic Games" },
    { yt: "r6JwgDW_l4o", dur: 324, title: "30 iconic Winter Olympic Moments! | Top Moments", by: "Olympic Games" }
  ]},
  { id: "b20", num: 20, call: "XTRM", name: "Extreme Sports", desc: "Official skateboarding and action sports clips from Thrasher and X Games", items: [
    { yt: "olv1tqGmDdo", dur: 278, title: "Classics: Rodney Mullen \"Virtual Reality\"", by: "ThrasherMagazine" },
    { yt: "_UNonK9ztcs", dur: 286, title: "Classics: Harold Hunter \"Zoo York Mixtape\"", by: "ThrasherMagazine" },
    { yt: "4YYTNkAdDD8", dur: 124, title: "Tony Hawk Lands FIRST-EVER 900 | World of X Games", by: "X Games" }
  ]},
  { id: "b21", num: 21, call: "ROSS", name: "The Joy of Painting", desc: "Full episodes from the official Bob Ross channel", items: [
    { yt: "1s58rW0_LN4", dur: 1683, title: "Bob Ross - Towering Peaks (Season 10 Episode 1)", by: "Bob Ross" },
    { yt: "LiKCzeqn-kg", dur: 1586, title: "Bob Ross - Bubbling Brook (Season 5 Episode 7)", by: "Bob Ross" },
    { yt: "8ysFkNYwhAE", dur: 1609, title: "Bob Ross - Winter Night (Season 3 Episode 4)", by: "Bob Ross" },
    { yt: "4KYxkqlzyqM", dur: 1655, title: "Bob Ross - Dock Scene (Season 7 Episode 12)", by: "Bob Ross" },
    { yt: "UQ-RTZCOQn0", dur: 1592, title: "Bob Ross - Arctic Beauty (Season 6 Episode 7)", by: "Bob Ross" }
  ]},
  { id: "b22", num: 22, call: "NOVA", name: "Science Hour", desc: "Science films from NOVA PBS Official", streamSafe: true, items: [
    { yt: "F6_jk6EcSdI", dur: 570, title: "These Are the Oldest Footprints Known to Science | NOVA | PBS", by: "NOVA PBS Official" },
    { yt: "QDKYQCz6k6w", dur: 671, title: "Hunting Asteroids with the Vera C. Rubin Observatory | NOVA | PBS", by: "NOVA PBS Official" },
    { yt: "J3OYZdd5JvQ", dur: 349, title: "What Makes Ice So Slippery? | What the Physics?!", by: "NOVA PBS Official" },
    { yt: "FX2CdKsZk2s", dur: 702, title: "Why Is This Massive Glacier Moving So Fast? | NOVA | PBS", by: "NOVA PBS Official" },
    { yt: "pTJ3DWTKSRU", dur: 530, title: "Why Did Dolphins Evolve to Live in Water? | NOVA | PBS", by: "NOVA PBS Official" }
  ]},
  { id: "b23", num: 23, call: "DEEP", name: "Deep Ocean", desc: "Deep-sea footage from Schmidt Ocean Institute and NOAA Ocean Exploration", streamSafe: true, items: [
    { yt: "lzPoG9H8Hlo", dur: 94, title: "Colossal Squid, 1st Live Observation | Searching for New Species in the South Sandwich Islands", by: "Schmidt Ocean Institute" },
    { yt: "L3T1ltrrUAg", dur: 136, title: "Underwater Oases of the Mar Del Plata Canyon | 4K ROV Highlights", by: "Schmidt Ocean Institute" },
    { yt: "rh8RtuuFhsY", dur: 229, title: "Seamounts of the Southeast Pacific | 4K ROV Highlights", by: "Schmidt Ocean Institute" },
    { yt: "KdJ77nVM6MA", dur: 166, title: "Life at the Romanche Fracture Zone | 4K ROV Highlights", by: "Schmidt Ocean Institute" },
    { yt: "V025el4fmKU", dur: 139, title: "Canyons, Vents, and Seeps of the Chile Margin | 4K ROV Highlights", by: "Schmidt Ocean Institute" },
    { yt: "G6krlmxdWRQ", dur: 238, title: "Deep Wonders of Trinidad and Tobago | 4K ROV Highlights", by: "Schmidt Ocean Institute" },
    { yt: "6Z7REEnwKOQ", dur: 353, title: "NOAA Titanic Expedition 2004: Breathtaking Wreck Footage", by: "NOAA Ocean Exploration" },
    { yt: "qoXVNyy73tc", dur: 205, title: "A Washing Machine in the Deep Ocean", by: "NOAA Ocean Exploration" },
    { yt: "g4BL-dfl3d4", dur: 191, title: "Deepwater Exploration: 2016 Deepwater Exploration of the Marianas", by: "NOAA Ocean Exploration" }
  ]},
  { id: "b24", num: 24, call: "MARS", name: "Red Planet", desc: "Official NASA and JPL Mars mission videos", streamSafe: true, items: [
    { yt: "4czjS9h4Fpg", dur: 205, title: "Perseverance Rover’s Descent and Touchdown on Mars (Official NASA Video)", by: "NASA" },
    { yt: "Ki_Af_o9Q9s", dur: 308, title: "7 Minutes of Terror: The Challenges of Getting to Mars", by: "NASA Jet Propulsion Laboratory" },
    { yt: "Q_P0swqaZDk", dur: 113, title: "Two Rovers, Billions of Years of Martian History – NASA’s Perseverance and Curiosity Rovers", by: "NASA Jet Propulsion Laboratory" },
    { yt: "P4boyXQuUIw", dur: 680, title: "Mars Science Laboratory Curiosity Rover Animation", by: "NASA Jet Propulsion Laboratory" },
    { yt: "sKPrwY0Ycno", dur: 112, title: "NASA | Mars Evolution", by: "NASA Goddard" }
  ]},
  { id: "b25", num: 25, call: "ORB", name: "Earth from Orbit", desc: "Official NASA and ESA views of Earth from space", streamSafe: true, items: [
    { yt: "dcsiIoQody4", dur: 201, title: "Earth Views from the International Space Station", by: "NASA Johnson" },
    { yt: "iTHUUjTA-LI", dur: 83, title: "Seeing Earth as Only NASA Can", by: "NASA" },
    { yt: "Wfoy_OvNDvw", dur: 91, title: "Action Cam Footage From October 2017 Spacewalk", by: "NASA" },
    { yt: "kXQuXk9XPwo", dur: 458, title: "Earth from Space: Special edition", by: "European Space Agency, ESA" },
    { yt: "FHXEiizRb08", dur: 686, title: "Earth from Space: special edition", by: "European Space Agency, ESA" },
    { yt: "s3hHEuz2BBs", dur: 546, title: "Earth from Space: special edition", by: "European Space Agency, ESA" },
    { yt: "D6m1IkA7Uyc", dur: 423, title: "Earth from Space: Special edition", by: "European Space Agency, ESA" }
  ]},
  { id: "b26", num: 26, call: "WEBB", name: "Telescope TV", desc: "Official Hubble and James Webb Space Telescope videos", streamSafe: true, items: [
    { yt: "iMKX07okcaQ", dur: 380, title: "Hubble: Our Cosmic Time Machine", by: "NASA Goddard" },
    { yt: "403-XMKwqk4", dur: 210, title: "Hubble’s 30th Anniversary Image", by: "NASA Goddard" },
    { yt: "2X0Hghl3SYk", dur: 316, title: "Hubble’s Servicing Mission 1", by: "NASA Goddard" },
    { yt: "XZ_WeTGCU9o", dur: 176, title: "The Hubble Space Telescope 360° Tour", by: "NASA Goddard" },
    { yt: "Zpgw_BN9pCY", dur: 379, title: "Hubble’s Highlights from its 36th Year in Orbit", by: "NASA Goddard" },
    { yt: "6VqG3Jazrfs", dur: 224, title: "An Introduction to the James Webb Space Telescope Mission", by: "NASA Goddard" },
    { yt: "QNY6DPZNZII", dur: 215, title: "James Webb Space Telescope Mission Overview (2023)", by: "James Webb Space Telescope (JWST)" },
    { yt: "O7VqM_Adn0A", dur: 324, title: "Webb’s Biggest Discoveries: Four Years of Science", by: "James Webb Space Telescope (JWST)" }
  ]},
  { id: "b27", num: 27, call: "ARCH", name: "Archive Reel", desc: "Public domain and archival films from Prelinger Archives Official and the US National Archives", streamSafe: true, items: [
    { yt: "m9KI0BUzr70", dur: 1043, title: "The Winter Soldier Investigation (Reel 1) (sound)", by: "Prelinger Archives Official" },
    { yt: "HXFM-DX818s", dur: 1818, title: "Art in San Francisco (circa 1942, sound)", by: "Prelinger Archives Official" },
    { yt: "CMbxXHZLcSA", dur: 735, title: "The Experimental Psychology of Vision (1941, silent)", by: "Prelinger Archives Official" },
    { yt: "QIVZglMMOwc", dur: 600, title: "Date Etiquette (1952, sound)", by: "Prelinger Archives Official" },
    { yt: "FTH55BFwF5Y", dur: 538, title: "The Memory Chain (sound)", by: "Prelinger Archives Official" },
    { yt: "zamcq8xa1Y0", dur: 649, title: "Our Foster Mother, The Cow (1943 (revised 1947), sound)", by: "Prelinger Archives Official" },
    { yt: "x6PiNEW9iEQ", dur: 906, title: "Work of Rivers (circa 1944, silent)", by: "Prelinger Archives Official" },
    { yt: "vGAqYNFQdZ4", dur: 1369, title: "Don't Be a Sucker", by: "US National Archives" },
    { yt: "0fvQnDj4aqw", dur: 1999, title: "D-Day to D plus 3", by: "US National Archives" },
    { yt: "47mTZZv3i5I", dur: 1009, title: "MSC (PTL) - Apollo 11 TV Transmission at GET 109:22 to 114:25 - Moon Walk: Part 1 of 9", by: "US National Archives" }
  ]},
  { id: "b28", num: 28, call: "VINT", name: "Vintage Toons", desc: "Public domain cartoons from the 1930s", streamSafe: true, items: [
    { yt: "_zDA_xDuWuo", dur: 535, title: "Hawaiian Birds (1936) [With Original Audio] | Public Domain Classic Cartoon", by: "Classic Cartoon Clubhouse TV" },
    { yt: "yG7QgpPgHjk", dur: 406, title: "Balloon Land (1935) [With Original Audio] | Public Domain Classic Cartoon", by: "Classic Cartoon Clubhouse TV" },
    { yt: "7ZqvTHKFZI4", dur: 527, title: "Happy Days (1936) [With Original Audio] | Public Domain Classic Cartoon", by: "Classic Cartoon Clubhouse TV" }
  ]},
  { id: "b29", num: 29, call: "HAHA", name: "Comedy Trailers", desc: "Official trailers for 90s comedies", items: [
    { yt: "jEDaVHmw7r4", dur: 134, title: "Home Alone (1990) Trailer #1 | Movieclips Classic Trailers", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "9btKFrFhq28", dur: 148, title: "Tommy Boy (1995) Official Trailer #1 - Chris Farley, David Spade Comedy HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "Mgjwq1ZzdPQ", dur: 147, title: "Clueless (1995) Trailer #1 | Movieclips Classic Trailers", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "eTjDsENDZ6s", dur: 171, title: "Jumanji (1995) Trailer #1 | Movieclips Classic Trailers", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "5vsANcS4Ml8", dur: 141, title: "Austin Powers: International Man of Mystery (1997) Official Trailer - Mike Myers Comedy HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "JQaeUz7K83w", dur: 113, title: "Uncle Buck Official Trailer #1 - John Candy, Macaulay Culkin Movie (1989) HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "dSDm62Hmbf4", dur: 143, title: "Pleasantville (1998) Official Trailer - Tobey Maguire, Reese Witherspoon Comedy Movie HD", by: "Rotten Tomatoes Classic Trailers" }
  ]},
  { id: "b30", num: 30, call: "SCFI", name: "Sci-Fi Trailers", desc: "Official trailers for classic science fiction films", items: [
    { yt: "hzUlXEyvJeA", dur: 220, title: "Dune (1984) Official Trailer #1 - Science Fiction Movie HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "eogpIG53Cis", dur: 217, title: "Blade Runner (1982) Official Trailer - Ridley Scott, Harrison Ford Movie", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "85xpN_Ohwqs", dur: 76, title: "It Came From Outer Space (1953) Official Trailer Movie HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "DqtjHWlM4lQ", dur: 136, title: "Mars Attacks! (1996) Official Trailer #1 - Jack Nicholson, Pierce Brosnan Sci-Fi Comedy", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "zPYuV_jGk7M", dur: 114, title: "STARSHIP TROOPERS [1997]– Official Trailer (HD) | Get the 25th Anniversary 4K Ultra HD SteelBook Now", by: "Sony Pictures Entertainment" },
    { yt: "mYc2GQyrAlw", dur: 171, title: "Outland (1981) Official Trailer - Sean Connery, Peter Boyle Sci-Fi Movie HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "NIIZ2P-fiyI", dur: 147, title: "GATTACA [1997] – Official Trailer (HD) | Now on 4K Ultra HD, Blu-ray and Digital", by: "Sony Pictures Entertainment" },
    { yt: "bD7bpG-zDJQ", dur: 133, title: "Star Wars Episode I: The Phantom Menace - Trailer", by: "Star Wars" },
    { yt: "vZ734NWnAHA", dur: 68, title: "Star Wars Episode IV: A New Hope - Trailer", by: "Star Wars" }
  ]},
  { id: "b31", num: 31, call: "ACTN", name: "Action & Horror Trailers", desc: "Official trailers for classic action and horror films", items: [
    { yt: "6tC_5mp3udE", dur: 99, title: "RoboCop (1987) Official Trailer - Cyborg Police Sci-Fi Movie HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "bKeW-MGu-qQ", dur: 87, title: "Lethal Weapon (1987) Official Trailer - Mel Gibson, Danny Glover Action Movie HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "k64P4l2Wmeg", dur: 119, title: "The Terminator (1984) Official Trailer - Arnold Schwarzenegge Movie", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "SxEqB--5ToI", dur: 122, title: "The Craft (1996) - Official Trailer (HD)", by: "ScreamFactoryTV" },
    { yt: "Tlzvh0cR9q4", dur: 116, title: "Tremors Official Trailer #1 - Kevin Bacon Monster Movie (1990) HD", by: "Rotten Tomatoes Classic Trailers" },
    { yt: "XHQ9CPRfDsw", dur: 152, title: "Misery (1990) - Official Trailer", by: "ScreamFactoryTV" }
  ]},
  { id: "b32", num: 32, call: "COOK", name: "The Cooking Channel", desc: "Official recipes from America's Test Kitchen and Gordon Ramsay", items: [
    { yt: "RCqjne1B5Vc", dur: 818, title: "The Simple Technique for Tender, Juicy Meat Every Time | Techniquely with Lan Lam", by: "America's Test Kitchen" },
    { yt: "NPy4TEJHY80", dur: 587, title: "This Separates A Good Eggroll Recipe from a Bad one | America's Test Kitchen", by: "America's Test Kitchen" },
    { yt: "R_WU9yhVw3Y", dur: 491, title: "How to Make the Best Greek Chicken", by: "America's Test Kitchen" },
    { yt: "HlVUODx-bp0", dur: 173, title: "How to Pan Sear Scallops with Christie Morrison | ATK Cooking School", by: "America's Test Kitchen" },
    { yt: "mhDJNfV7hjk", dur: 788, title: "Quick & Easy Recipes With Gordon Ramsay", by: "Gordon Ramsay" }
  ]},
  { id: "b33", num: 33, call: "RIDE", name: "Theme Park Rides", desc: "Official ride POVs from Universal Orlando Resort and Disney Parks", items: [
    { yt: "FJe42WzToFE", dur: 91, title: "Jurassic World VelociCoaster | Official Ride POV", by: "Universal Orlando Resort" },
    { yt: "3lJ-hBUtuXA", dur: 72, title: "The Incredible Hulk Coaster | Official Ride POV", by: "Universal Orlando Resort" },
    { yt: "TdGbsggU2dg", dur: 213, title: "Hagrid's Magical Creatures Motorbike Adventure™ | Official Ride POV", by: "Universal Orlando Resort" },
    { yt: "muJHWtAM9Ns", dur: 124, title: "Hollywood Rip Ride Rockit | Official Ride POV", by: "Universal Orlando Resort" },
    { yt: "Bzq01XaGNtw", dur: 122, title: "Jurassic World VelociCoaster | Official Nighttime Ride POV", by: "Universal Orlando Resort" },
    { yt: "2WfQWVa-kU0", dur: 51, title: "POV: TRON Lightcycle / Run at Magic Kingdom Park | Walt Disney World", by: "Disney Parks" },
    { yt: "R5ZxZmd-k-o", dur: 194, title: "Full Ride POV: Indiana Jones Adventure, A Thrilling Virtual Journey | Disneyland Resort", by: "Disney Parks" }
  ]},
  { id: "b34", num: 34, call: "CHIL", name: "Chill Beats", desc: "Long lofi mixes from Lofi Girl and Chillhop Music", items: [
    { yt: "n61ULEU7CO0", dur: 22258, title: "Best of lofi hip hop 2021 ✨ [beats to relax/study to]", by: "Lofi Girl" },
    { yt: "inmtIsvuLQ0", dur: 3947, title: "cozy winter music ❄️ lofi beats to study / relax to", by: "Lofi Girl" },
    { yt: "L0d8SMP4lQ0", dur: 7336, title: "Chillhop Yearmix 2026 🍻 [lo-fi & jazz hiphop beats]", by: "Chillhop Music" }
  ]},
  { id: "e02", num: 2, call: "TOON", name: "Saturday Morning", desc: "Official 1980s cartoon episodes", decade: "80s", items: [
    {"yt": "Y1ujpoDlgRU", "dur": 1374, "title": "More Than Meets the Eye, Part 1 | Transformers: Generation 1 | Season 1 | E01 | Hasbro Pulse", "by": "Hasbro Pulse"},
    {"yt": "CdeazdZCDfg", "dur": 1364, "title": "Starscream's Brigade | Transformers: Generation 1 | Season 2 | E46 | Hasbro Pulse", "by": "Hasbro Pulse"},
    {"yt": "MBaZHONIWOM", "dur": 1366, "title": "The Cobra Strikes | G.I. Joe: A Real American Hero | Mini Series | S01 | E01 | Full Episode", "by": "Hasbro"},
    {"yt": "_B8_J6ldl0Q", "dur": 1339, "title": "Excalibur | G.I. Joe: A Real American Hero | S01 | E35 | Full Episode", "by": "Hasbro"},
    {"yt": "7zTXTYMLsE8", "dur": 1338, "title": "Satellite Down | G.I. Joe: A Real American Hero | S01 | E08 | Full Episode", "by": "Hasbro"},
    {"yt": "roV4dIuhSNk", "dur": 1328, "title": "TMNT (1987) FULL EPISODE: \"Usagi Yojimbo\" 🐰 | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"},
    {"yt": "CJDBuCBCh_A", "dur": 1322, "title": "TMNT (1987) FULL EPISODE: \"Return of the Technodrome\" 🌎 | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"},
    {"yt": "y7U8cvAXERY", "dur": 1327, "title": "TMNT (1987) FULL EPISODE: \"Back to the Egg\" | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"}
  ]},
  { id: "e03", num: 3, call: "CARE", name: "Care Bears & Friends", desc: "Classic Care Bears and the 1987 TMNT theme", decade: "80s", items: [
    {"yt": "8mH-stCeanM", "dur": 1404, "title": "Classic Care Bears | FULL EPISODE! Thanksgiving Showdown! Grams Bears Vs. Sour Sam!", "by": "Care Bears"},
    {"yt": "44-Ufd2oiKE", "dur": 178, "title": "The Care Bears Movie | Care Bear Stare Together!", "by": "Care Bears"},
    {"yt": "2lpeFfAA2LQ", "dur": 74, "title": "Care Bears | Care Bears Countdown – Classic Care Bears Theme Song", "by": "Care Bears"},
    {"yt": "MvJwbbsQeuU", "dur": 59, "title": "Teenage Mutant Ninja Turtles (1987) - Opening Theme Song 🎶 | TMNT", "by": "Teenage Mutant Ninja Turtles"},
    {"yt": "v6a0WyI6bsc", "dur": 308, "title": "The Turtles Meet The Shredder For the First Time! | TMNT (1987)", "by": "Teenage Mutant Ninja Turtles"}
  ]},
  { id: "e04", num: 4, call: "POP8", name: "80s Pop Videos", desc: "Official 1980s pop music videos", decade: "80s", items: [
    {"yt": "sOnqjkJTMaA", "dur": 822, "title": "Michael Jackson - Thriller (Official 4K Video)", "by": "michaeljacksonVEVO"},
    {"yt": "PIb6AZdTr-A", "dur": 267, "title": "Cyndi Lauper - Girls Just Want To Have Fun (Official Video)", "by": "CyndiLauperVEVO"},
    {"yt": "VdQY7BusJNU", "dur": 297, "title": "Cyndi Lauper - Time After Time (Official HD Video)", "by": "CyndiLauperVEVO"},
    {"yt": "lDK9QqIzhwk", "dur": 249, "title": "Bon Jovi - Livin' On A Prayer", "by": "BonJoviVEVO"},
    {"yt": "KrZHPOeOxQQ", "dur": 231, "title": "Bon Jovi - You Give Love A Bad Name", "by": "BonJoviVEVO"},
    {"yt": "SRvCvsRp5ho", "dur": 250, "title": "Bon Jovi - Wanted Dead Or Alive (Official Music Video)", "by": "BonJoviVEVO"},
    {"yt": "pIgZ7gMze7A", "dur": 233, "title": "Wham! - Wake Me Up Before You Go-Go (Official Video)", "by": "WhamVEVO"},
    {"yt": "WYX0sjP6Za8", "dur": 266, "title": "Wham! - Club Tropicana (Official Video)", "by": "WhamVEVO"},
    {"yt": "JmcA9LIIXWw", "dur": 238, "title": "Culture Club - Karma Chameleon (Official Music Video)", "by": "CultureClubVEVO"},
    {"yt": "mHONNcZbwDY", "dur": 326, "title": "Lionel Richie - Hello (Official Music Video)", "by": "LionelRichieVEVO"}
  ]},
  { id: "e05", num: 5, call: "WAVE", name: "New Wave & Synth", desc: "Official new wave and synth-pop videos from the 1980s", decade: "80s", items: [
    {"yt": "oJL-lCzEXgI", "dur": 222, "title": "Duran Duran - Hungry like the Wolf (Official Music Video)", "by": "DuranDuranVEVO"},
    {"yt": "J5ebkj9x5Ko", "dur": 271, "title": "Duran Duran - The Reflex (Official Music Video)", "by": "DuranDuranVEVO"},
    {"yt": "nTizYn3-QN0", "dur": 305, "title": "Duran Duran - Rio (Official Music Video)", "by": "DuranDuranVEVO"},
    {"yt": "p3j2NYZ8FKs", "dur": 234, "title": "Pet Shop Boys - West End Girls (Official Video) [HD REMASTERED]", "by": "PetShopBoys Parlophone"},
    {"yt": "dRHetRTOD1Q", "dur": 301, "title": "Pet Shop Boys - It's A Sin (Official Video) [HD REMASTERED]", "by": "PetShopBoys Parlophone"},
    {"yt": "_6FBfAQ-NDE", "dur": 218, "title": "Depeche Mode - Just Can't Get Enough (Official Video)", "by": "DepecheModeVEVO"},
    {"yt": "MzGnX-MbYE4", "dur": 220, "title": "Depeche Mode - People Are People (Official Video)", "by": "DepecheModeVEVO"},
    {"yt": "1t-gK-9EIq4", "dur": 239, "title": "Depeche Mode - Everything Counts (Official Video)", "by": "DepecheModeVEVO"},
    {"yt": "qeMFqkcPYcg", "dur": 214, "title": "Eurythmics, Annie Lennox, Dave Stewart - Sweet Dreams (Are Made Of This) (Official Video)", "by": "EurythmicsVEVO"},
    {"yt": "aGCdLKXNF3w", "dur": 291, "title": "Tears For Fears - Everybody Wants To Rule The World (Official Music Video)", "by": "TearsForFearsVEVO"},
    {"yt": "Ye7FKc1JQe4", "dur": 360, "title": "Tears For Fears - Shout (Official Music Video)", "by": "TearsForFearsVEVO"},
    {"yt": "dQw4w9WgXcQ", "dur": 213, "title": "Rick Astley - Never Gonna Give You Up (Official Video) (4K Remaster)", "by": "Rick Astley"}
  ]},
  { id: "e06", num: 6, call: "ROCK", name: "Arena Rock", desc: "Official 1980s rock music videos", decade: "80s", items: [
    {"yt": "LatorN4P9aA", "dur": 266, "title": "Journey - Separate Ways (Worlds Apart) (Official HD Video)", "by": "journeyVEVO"},
    {"yt": "OMD8hBsA-RI", "dur": 267, "title": "Journey - Faithfully (Official HD Video)", "by": "journeyVEVO"},
    {"yt": "FTQbiNvZqaY", "dur": 271, "title": "Toto - Africa (Official HD Video)", "by": "TotoVEVO"},
    {"yt": "qmOLtTGvsbM", "dur": 332, "title": "Toto - Rosanna (Official HD Video)", "by": "TotoVEVO"},
    {"yt": "129kuDCQtHs", "dur": 238, "title": "Bruce Springsteen - Dancing In the Dark (Official Video)", "by": "BruceSpringsteenVEVO"},
    {"yt": "EPhWR4d3FJQ", "dur": 283, "title": "Bruce Springsteen - Born in the U.S.A. (Official Video)", "by": "BruceSpringsteenVEVO"},
    {"yt": "6vQpW9XRiyM", "dur": 342, "title": "Bruce Springsteen - Glory Days (Official Video)", "by": "BruceSpringsteenVEVO"},
    {"yt": "yRYFKcMa_Ek", "dur": 265, "title": "Daryl Hall & John Oates - Maneater (Official Video)", "by": "hallandoatesVEVO"},
    {"yt": "EErSKhC0CZs", "dur": 183, "title": "Daryl Hall & John Oates - You Make My Dreams (Official HD Video)", "by": "hallandoatesVEVO"},
    {"yt": "D00M2KZH1J0", "dur": 274, "title": "Daryl Hall & John Oates - Out Of Touch (Official HD Video)", "by": "hallandoatesVEVO"}
  ]},
  { id: "e07", num: 7, call: "FLIX", name: "80s Movie Trailers", desc: "Official trailers for 1980s movies", decade: "80s", items: [
    {"yt": "qvsgGtivCgs", "dur": 103, "title": "Back To The Future (1985) Theatrical Trailer - Michael J. Fox Movie HD", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "DSx8Jobx-Gs", "dur": 94, "title": "E.T.: The Extra-Terrestrial Official Trailer #1 - Steven Spielberg Movie (1982) HD", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "6hDkhw5Wkas", "dur": 138, "title": "Ghostbusters (1984) Trailer #1 | Movieclips Classic Trailers", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "Rh_BJXG1-44", "dur": 143, "title": "Raiders of the Lost Ark (1981) Trailer #1 | Movieclips Classic Trailers", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "xa_z57UatDY", "dur": 89, "title": "Top Gun (1986) Official Trailer - Tom Cruise Movie", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "jaJuwKCmJbY", "dur": 154, "title": "Die Hard (1988) Trailer #1 | Movieclips Classic Trailers", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "dgC9Q0uhX70", "dur": 108, "title": "Batman (1989) Official Trailer #1 - Tim Burton Superhero Movie", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "hJ2j4oWdQtU", "dur": 151, "title": "The Goonies (1985) Official Trailer - Sean Astin, Josh Brolin Adventure Movie HD", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "nPE0f-MB_bQ", "dur": 128, "title": "The Little Mermaid (1989) Trailer #1 | Movieclips Classic Trailers", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "O2yd4em1I6M", "dur": 85, "title": "Labyrinth (1986) Official Trailer - David Bowie, Jennifer Connelly Movie HD", "by": "Rotten Tomatoes Classic Trailers"}
  ]},
  { id: "e08", num: 8, call: "LOL8", name: "80s Comedy Trailers", desc: "Official trailers for 1980s comedies", decade: "80s", items: [
    {"yt": "BSXBvor47Zs", "dur": 86, "title": "The Breakfast Club Official Trailer #1 - Paul Gleason Movie (1985) HD", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "D6gABQFR94U", "dur": 84, "title": "Ferris Bueller's Day Off (1986) Official Trailer - Matthew Broderick Movie", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "ickbVzajrk0", "dur": 96, "title": "Beetlejuice (1988) Trailer #1 | Movieclips Classic Trailers", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "FHThGmVfE3A", "dur": 78, "title": "National Lampoon's Vacation (1983) Official Trailer - Chevy Chase Comedy Movie HD", "by": "Rotten Tomatoes Classic Trailers"},
    {"yt": "dCVh4lBfW-c", "dur": 114, "title": "A Nightmare on Elm Street (1984) Official Trailer - Wes Craven, Johnny Depp Horror Movie HD", "by": "Rotten Tomatoes Classic Trailers"}
  ]},
  { id: "e09", num: 9, call: "ADS8", name: "80s Commercials", desc: "Television commercials from the 1980s", decade: "80s", items: [
    {"yt": "JOptQ0Ye1NU", "dur": 29, "title": "Mr. T Cereal commercial 1984", "by": "MrClassicAds1980s"},
    {"yt": "7jQkBiU_2rg", "dur": 30, "title": "Pac-Man cereal commercial (early 80's)", "by": "divishion"},
    {"yt": "aKkSsrQiGmA", "dur": 31, "title": "McDonald's Hamburglar commercial 1986", "by": "Kevin Noonan"},
    {"yt": "_KjbL0cnQPE", "dur": 30, "title": "Toys R Us \"I'm a Toys R Us Kid\" Ad (1983)", "by": "Remember These Ads?"},
    {"yt": "_Rx6erWaQp4", "dur": 30, "title": "1984 G.I. Joe Hovercraft Toy Commercial", "by": "Retropolis Channel"},
    {"yt": "fqegLgyg_Co", "dur": 30, "title": "ad - Nintendo Entertainment System (NES) - First Commercial (1985-12) [60FPS]", "by": "RetroCCN"},
    {"yt": "ct_I2C_9Kf8", "dur": 30, "title": "Atari Space Invaders 1980 TV commercial", "by": "robatsea2009"}
  ]},
  { id: "e10", num: 10, call: "ARCD", name: "Arcade Classics", desc: "1980s arcade gameplay", decade: "80s", items: [
    {"yt": "01qo6LRxBNM", "dur": 3582, "title": "PAC-MAN Game Plays | PAC-MAN Arcade", "by": "PAC-MAN Official"},
    {"yt": "dScq4P5gn4A", "dur": 1664, "title": "Arcade Game: Pac-Man (1980 Namco (Midway License for US release))", "by": "Old Classic Retro Gaming"},
    {"yt": "AMto2HJJSSA", "dur": 245, "title": "1981 Atari Tempest Arcade Video Gameplay HD", "by": "EC"},
    {"yt": "HKIbhaQfs-A", "dur": 4261, "title": "Arcade Game: Q*bert (1982 Gottlieb)", "by": "Old Classic Retro Gaming"}
  ]},
  { id: "e11", num: 11, call: "KIDS", name: "Kids TV", desc: "Mister Rogers Neighborhood full episodes", decade: "80s", items: [
    {"yt": "T1-ni3UbFVU", "dur": 1690, "title": "Snow Day | Full Episode | Mister Rogers' Neighborhood", "by": "Mister Rogers’ Neighborhood"},
    {"yt": "W0gUGfYRYtQ", "dur": 1714, "title": "Where Toys Come From | Full Episode | Mister Rogers' Neighborhood", "by": "Mister Rogers’ Neighborhood"},
    {"yt": "E7poXzF9G1Y", "dur": 1719, "title": "Spiders and Spiderwebs | Full Episode | Mister Rogers' Neighborhood", "by": "Mister Rogers’ Neighborhood"}
  ]},
  { id: "e12", num: 12, call: "MUPT", name: "Muppet Music", desc: "Official Muppet music videos", decade: "80s", items: [
    {"yt": "tgbNymZ7vqY", "dur": 286, "title": "Bohemian Rhapsody | Muppet Music Video | The Muppets", "by": "The Muppets"},
    {"yt": "6_01zRwJOPw", "dur": 261, "title": "Kodachrome | Muppets Music Video | The Muppets", "by": "The Muppets"},
    {"yt": "h4Bq69HfR0Y", "dur": 189, "title": "Jungle Boogie | Muppets Music Video | The Muppets", "by": "The Muppets"}
  ]},
  { id: "e13", num: 13, call: "SPRT", name: "80s Sports", desc: "Official NBA, NFL and wrestling from the 1980s", decade: "80s", items: [
    {"yt": "o_pp7ah2goU", "dur": 1367, "title": "NBA80'S: VOLUME 1 (FULL EPISODE)", "by": "NBA"},
    {"yt": "PyGZ-OqLHb8", "dur": 6835, "title": "NB80's Greatest Hits (Full Episode Compilation)", "by": "NBA"},
    {"yt": "3j3td5tmPQE", "dur": 150, "title": "1980 NFC Divisional Round: Cowboys vs. Falcons highlights", "by": "NFL"},
    {"yt": "h2ai8Fr7BWw", "dur": 2278, "title": "Walter Payton: \"Sweetness\" Career Highlights | NFL Legends", "by": "NFL Throwback"},
    {"yt": "KMP0y5jXWkY", "dur": 7978, "title": "FULL EVENT: WWE at Boston Garden, March 8, 1986 | Hogan & JYD vs. The Funks AND MORE!", "by": "WWE Vault"}
  ]},
  { id: "e14", num: 14, call: "OLYM", name: "Los Angeles 1984", desc: "Official highlights from the 1984 Olympics", decade: "80s", items: [
    {"yt": "QcWF96wSjGM", "dur": 97, "title": "Opening Ceremony Highlights - Los Angeles 1984 Olympic Games", "by": "Olympic Games"},
    {"yt": "QdHJEDsBzew", "dur": 179, "title": "Amazing Classic Highlights - Los Angeles 1984 Olympics", "by": "Olympic Games"},
    {"yt": "FHTcYxpzhR0", "dur": 173, "title": "When Michael Jordan scored 20 points at L.A. 1984 🏀 I Olympic Flashbacks", "by": "Olympic Games"},
    {"yt": "WGRGRuFTFQc", "dur": 198, "title": "Athletics - Women's Marathon - Los Angeles 1984 Summer Olympic Games", "by": "Olympic Games"}
  ]},
  { id: "e15", num: 15, call: "NASA", name: "Space Shuttle", desc: "Official NASA footage of the first Space Shuttle mission, 1981", decade: "80s", items: [
    {"yt": "9zu6gReRV98", "dur": 163, "title": "STS-1: The First Space Shuttle Mission, April 12-14, 1981", "by": "NASA Armstrong Flight Research Center"}
  ]},
  { id: "t02", num: 2, call: "POP1", name: "Late 2010s Pop", desc: "Official pop videos published 2014-2019", decade: "10s", items: [
    {"yt": "JGwWNGJdvx8", "dur": 263, "title": "Ed Sheeran - Shape of You (Official Music Video)", "by": "Ed Sheeran"},
    {"yt": "nfWlot6h_JM", "dur": 242, "title": "Taylor Swift - Shake It Off", "by": "Taylor Swift"},
    {"yt": "e-ORhEE9VVg", "dur": 272, "title": "Taylor Swift - Blank Space", "by": "Taylor Swift"},
    {"yt": "OPf0YbXqDm0", "dur": 270, "title": "Mark Ronson - Uptown Funk (Official Video) ft. Bruno Mars", "by": "MarkRonsonVEVO"},
    {"yt": "09R8_2nJtjg", "dur": 301, "title": "Maroon 5 - Sugar (Official Music Video)", "by": "Maroon5VEVO"},
    {"yt": "KEI4qSrkPAs", "dur": 218, "title": "The Weeknd - Can't Feel My Face (Official Video)", "by": "TheWeekndVEVO"}
  ]},
  { id: "t03", num: 3, call: "CHRT", name: "Chart Toppers", desc: "Official hits published 2014-2019", decade: "10s", items: [
    {"yt": "kJQP7kiw5Fk", "dur": 282, "title": "Luis Fonsi - Despacito ft. Daddy Yankee", "by": "LuisFonsiVEVO"},
    {"yt": "DyDfgMOUjCI", "dur": 206, "title": "Billie Eilish - bad guy", "by": "BillieEilishVEVO"},
    {"yt": "gl1aHhXnN1k", "dur": 331, "title": "Ariana Grande - thank u, next (Official Video)", "by": "ArianaGrandeVevo"},
    {"yt": "7wtfhZwyrcc", "dur": 217, "title": "Imagine Dragons - Believer (Official Music Video)", "by": "ImagineDragonsVEVO"},
    {"yt": "uxpDa-c-4Mc", "dur": 296, "title": "Drake - Hotline Bling", "by": "DrakeVEVO"},
    {"yt": "UqyT8IEBkvY", "dur": 227, "title": "Bruno Mars - 24K Magic (Official Music Video)", "by": "Bruno Mars"}
  ]},
  { id: "t04", num: 4, call: "HITS", name: "More 2010s Hits", desc: "Official music videos published 2014-2019", decade: "10s", items: [
    {"yt": "2Vv-BfVoq4g", "dur": 282, "title": "Ed Sheeran - Perfect (Official Music Video)", "by": "Ed Sheeran"},
    {"yt": "lp-EO5I60KA", "dur": 289, "title": "Ed Sheeran - Thinking Out Loud (Official Music Video)", "by": "Ed Sheeran"},
    {"yt": "-CmadmM5cOk", "dur": 243, "title": "Taylor Swift - Style", "by": "Taylor Swift"},
    {"yt": "IdneKLhsWOQ", "dur": 235, "title": "Taylor Swift - Wildest Dreams", "by": "Taylor Swift"},
    {"yt": "34Na4j8AVgA", "dur": 273, "title": "The Weeknd - Starboy ft. Daft Punk (Official Video)", "by": "TheWeekndVEVO"},
    {"yt": "yzTuBuRdAyA", "dur": 234, "title": "The Weeknd - The Hills (Official Video)", "by": "TheWeekndVEVO"},
    {"yt": "PMivT7MJ41M", "dur": 211, "title": "Bruno Mars - That’s What I Like [Official Music Video]", "by": "Bruno Mars"}
  ]},
  { id: "t05", num: 5, call: "NEON", name: "Pop & Dance", desc: "Official pop and dance videos published 2015-2019", decade: "10s", items: [
    {"yt": "3tmd-ClpJxA", "dur": 256, "title": "Taylor Swift - Look What You Made Me Do", "by": "Taylor Swift"},
    {"yt": "ffxKSjUwKdU", "dur": 238, "title": "Ariana Grande - no tears left to cry (Official Video)", "by": "ArianaGrandeVevo"},
    {"yt": "fKopy74weus", "dur": 204, "title": "Imagine Dragons - Thunder", "by": "ImagineDragonsVEVO"},
    {"yt": "HUHC9tYz8ik", "dur": 212, "title": "Billie Eilish - bury a friend", "by": "BillieEilishVEVO"},
    {"yt": "pbMwTqkKSps", "dur": 193, "title": "Billie Eilish - when the party's over", "by": "BillieEilishVEVO"},
    {"yt": "ALZHF5UqnU4", "dur": 200, "title": "Marshmello - Alone (Official Music Video)", "by": "Marshmello"},
    {"yt": "m7Bc3pLyij0", "dur": 233, "title": "Marshmello ft. Bastille - Happier (Official Music Video)", "by": "Marshmello"},
    {"yt": "Mgfe5tIwOj0", "dur": 231, "title": "Dua Lipa - IDGAF (Official Music Video)", "by": "Dua Lipa"},
    {"yt": "-rey3m8SWQI", "dur": 204, "title": "Dua Lipa - Be The One (Official Music Video)", "by": "Dua Lipa"},
    {"yt": "K0ibBPhiaG0", "dur": 288, "title": "Ed Sheeran - Castle On The Hill [Official Music Video]", "by": "Ed Sheeran"}
  ]},
  { id: "t06", num: 6, call: "GAME", name: "Game Trailers", desc: "Official game trailers published 2015-2017", decade: "10s", items: [
    {"yt": "NcQnHvvnehY", "dur": 195, "title": "Fortnite - Launch Cinematic Trailer", "by": "Fortnite"},
    {"yt": "gZWg4iXp_lE", "dur": 266, "title": "Fortnite - E3 2017 Gameplay Trailer", "by": "Fortnite"},
    {"yt": "2sj2iQyBTQs", "dur": 185, "title": "Discover Pokémon in the Real World with Pokémon GO!", "by": "The Official Pokémon YouTube channel"},
    {"yt": "SWtDeeXtMZM", "dur": 115, "title": "Pokémon GO - Get Up and Go!", "by": "Pokémon GO"},
    {"yt": "1rPxiXXxftE", "dur": 199, "title": "The Legend of Zelda: Breath of the Wild - Official Game Trailer - Nintendo E3 2016", "by": "Nintendo of America"},
    {"yt": "wGQHQc_3ycE", "dur": 152, "title": "Super Mario Odyssey - Game Trailer - Nintendo E3 2017", "by": "Nintendo of America"},
    {"yt": "5kcdRBHM7kM", "dur": 163, "title": "Super Mario Odyssey - Nintendo Switch Presentation 2017 Trailer", "by": "Nintendo of America"}
  ]},
  { id: "t07", num: 7, call: "FLIX", name: "Movie Trailers", desc: "Official movie trailers published 2015-2019", decade: "10s", items: [
    {"yt": "TcMBFSGVi1c", "dur": 146, "title": "Marvel Studios' Avengers: Endgame - Official Trailer", "by": "Marvel Entertainment"},
    {"yt": "xjDjIWPwcPU", "dur": 138, "title": "Marvel Studios' Black Panther - Official Trailer", "by": "Marvel Entertainment"},
    {"yt": "sGbxmsDFVnE", "dur": 155, "title": "Star Wars: The Force Awakens Trailer (Official)", "by": "Star Wars"},
    {"yt": "Q0CbN8sfihY", "dur": 154, "title": "Star Wars: The Last Jedi Trailer (Official)", "by": "Star Wars"},
    {"yt": "6ZfuNTqbHE8", "dur": 144, "title": "Marvel Studios' Avengers: Infinity War Official Trailer", "by": "Marvel Entertainment"}
  ]},
  { id: "t08", num: 8, call: "ANIM", name: "Animation", desc: "Official animation trailers published 2015-2019", decade: "10s", items: [
    {"yt": "g4Hbz2jLxvQ", "dur": 160, "title": "SPIDER-MAN: INTO THE SPIDER-VERSE - Official Trailer (HD)", "by": "Sony Pictures Entertainment"},
    {"yt": "tg52up16eq0", "dur": 163, "title": "SPIDER-MAN: INTO THE SPIDER-VERSE - Official Trailer #2 (HD)", "by": "Sony Pictures Entertainment"},
    {"yt": "Rvr68u6k5sI", "dur": 130, "title": "Coco Official Final Trailer", "by": "Pixar"},
    {"yt": "xlnPHQ3TLX8", "dur": 88, "title": "Coco - Official US Trailer", "by": "Pixar"},
    {"yt": "Zi4LMpSDccc", "dur": 113, "title": "Frozen 2 Official Trailer", "by": "Walt Disney Animation Studios"},
    {"yt": "WNhH00OIPP0", "dur": 154, "title": "\"Rick and Morty\" Season 1 Promos", "by": "Starburns Industries"}
  ]},
  { id: "t09", num: 9, call: "TV10", name: "TV Trailers", desc: "Official TV trailers published 2016-2018", decade: "10s", items: [
    {"yt": "b9EkMc79ZSU", "dur": 131, "title": "Stranger Things | Official Final Trailer | Netflix", "by": "Netflix"},
    {"yt": "R1ZXOOLMJ8s", "dur": 168, "title": "Stranger Things 2 | Official Final Trailer | Netflix", "by": "Netflix"},
    {"yt": "mnd7sFt5c3A", "dur": 157, "title": "Stranger Things Season 1 Trailer 1 | Rotten Tomatoes TV", "by": "Rotten Tomatoes TV"},
    {"yt": "giYeaKsXnsI", "dur": 109, "title": "Game of Thrones Season 7: Official Trailer (HBO)", "by": "GameofThrones"}
  ]},
  { id: "t10", num: 10, call: "NET", name: "Internet Videos", desc: "Official internet videos published 2014-2018", decade: "10s", items: [
    {"yt": "LWGJA9i18Co", "dur": 202, "title": "OK Go - Upside Down & Inside Out", "by": "OKGoVEVO"},
    {"yt": "u1ZB_rGFyeU", "dur": 321, "title": "OK Go - I Won't Let You Down - Official Video", "by": "OK Go"},
    {"yt": "QvW61K2s0tA", "dur": 252, "title": "OK Go – The One Moment – Official Video", "by": "OK Go"},
    {"yt": "NfuiB52K7X8", "dur": 69, "title": "PIKOTARO - PPAP (Pen Pineapple Apple Pen) [Official Video]", "by": "Ultra Records"},
    {"yt": "Ct6BUPvE2sM", "dur": 154, "title": "PIKOTARO - PPAP (Pen Pineapple Apple Pen) (Long Version) (Official Video) [Ultra Records]", "by": "Ultra Records"},
    {"yt": "FzG4uDgje3M", "dur": 152, "title": "El Chombo, Dancing Green Alien - Dame Tu Cosita feat. Cutty Ranks (Official Video)", "by": "Ultra Records"}
  ]},
  { id: "t11", num: 11, call: "TOON", name: "Animated Stories", desc: "Storytime animation published in 2017", decade: "10s", items: [
    {"yt": "6fFJLaSo-_Q", "dur": 403, "title": "My Teachers", "by": "TheOdd1sOut"},
    {"yt": "THO_t-Dhaa0", "dur": 348, "title": "Getting Recognized", "by": "TheOdd1sOut"},
    {"yt": "0R7MQwmbiQc", "dur": 458, "title": "My Childhood Stories", "by": "JaidenAnimations"}
  ]},
  { id: "t12", num: 12, call: "SCI", name: "Science & Space", desc: "Kurzgesagt and NASA videos published 2015-2017", decade: "10s", items: [
    {"yt": "MBRqu0YOH14", "dur": 446, "title": "Optimistic Nihilism", "by": "Kurzgesagt – In a Nutshell"},
    {"yt": "sNhhvQGsMEc", "dur": 380, "title": "The Fermi Paradox — Where Are All The Aliens? (1/2)", "by": "Kurzgesagt – In a Nutshell"},
    {"yt": "4nC3FeWiH_8", "dur": 107, "title": "NASA 2016 Look Ahead", "by": "NASA"}
  ]},
  { id: "t13", num: 13, call: "TRIK", name: "Trick Shots", desc: "Dude Perfect trick shots published in 2019", decade: "10s", items: [
    {"yt": "qlzVPauUgw8", "dur": 199, "title": "Real Life Trick Shots 3", "by": "Dude Perfect"}
  ]}
];

window.EDGEVISION_ROOMS = [
  { id: "store", name: "90s Video Store", img: "assets/room-video-store.webp", paid: false, decade: "90s",
    alt: "A 1990s video rental store with a CRT television on the counter",
    screen: { x: 469, y: 193, w: 347, h: 253 }, radius: 0.035 },
  { id: "basement", name: "90s Basement", img: "assets/room-basement.webp", paid: true, decade: "90s",
    alt: "A 1990s basement rec room with a CRT television on a wooden stand",
    screen: { x: 491, y: 81, w: 308, h: 205 }, radius: 0.03 },
  { id: "living80s", name: "80s Living Room", img: "assets/room-1980s-living.webp", paid: false, decade: "80s",
    alt: "A wood-paneled 1980s family living room with a CRT television on a wooden console",
    screen: { x: 618, y: 163, w: 234, h: 174 }, radius: 0.045 },
  { id: "living10s", name: "Late 2010s Living Room", img: "assets/room-2010s-living.webp", paid: false, decade: "10s",
    alt: "A late-2010s living room with a flat-screen television on a light wood console",
    screen: { x: 474, y: 152, w: 351, h: 217 }, radius: 0.012 }
];

window.EDGEVISION_DECADES = [
  { id: "80s", label: "1980s", defaultRoom: "living80s", defaultChannel: "e02" },
  { id: "90s", label: "1990s", defaultRoom: "store", defaultChannel: "b02" },
  { id: "10s", label: "2014–2019", defaultRoom: "living10s", defaultChannel: "t02" }
];

