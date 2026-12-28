// EdgeVision built-in channels.
// Every video below was checked on Dec 27, 2026: YouTube oEmbed returned the title and
// channel, and the watch page reported playabilityStatus OK and playableInEmbed true.
// Durations are the lengthSeconds reported by YouTube. Videos are played only through
// YouTube's embedded player; nothing is downloaded or rehosted.
// streamSafe marks channels built from government, science, or public-domain sources.
window.EDGEVISION_CHANNELS = [
  { id: "b02", num: 2, call: "TOON", name: "Saturday Morning", desc: "Classic cartoons from Warner Bros. and WB Kids", items: [
    {"yt": "Fg_KxhW8-PY", "dur": 3622, "title": "Looney Tunes | 1 Hour of Classic Cartoon Icons", "by": "Warner Bros. Classics"},
    {"yt": "wH5eg73iE48", "dur": 3928, "title": "Classic Cartoon MARATHON Vol. 6 | Tom & Jerry, Looney Tunes, Scooby-Doo!", "by": "WB Kids"},
    {"yt": "mVc8NMldpls", "dur": 2185, "title": "Looney Tunes | Bugs Bunny 1950's Full Episode Compilation", "by": "Warner Bros. Classics"},
    {"yt": "7fVDbAPnBAg", "dur": 2705, "title": "Looney Tunes | Classic Daffy Duck Mega Compilation", "by": "Warner Bros. Classics"}
  ]},
  { id: "b03", num: 3, call: "DISN", name: "Disney Classics", desc: "Full-episode compilations from Disney Channel Animation", items: [
    {"yt": "S6vTpKRvm2w", "dur": 35153, "title": "Phineas and Ferb Season 1 Full Episodes Compilation! ☀️🎢 | 10 Hours | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "Iv59e3QopC4", "dur": 33558, "title": "DuckTales Season 1 FULL Episodes Compilation! 🦆✨ | 9 Hours |  Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "G2GhANSw9QY", "dur": 8202, "title": "Classic Cartoon MARATHON 📺 | Tom & Jerry, Looney Tunes, and Scooby-Doo! MEGA COMP ⭐️ | @wbkids", "by": "WB Kids"}
  ]},
  { id: "b04", num: 4, call: "SITC", name: "90s Comedy Nights", desc: "Full episodes and long comedy compilations", items: [
    {"yt": "ST2y17euBlc", "dur": 1615, "title": "Pilot - FULL EPISODE 1 | Joey", "by": "Friends"},
    {"yt": "6nVAQaiLNkY", "dur": 2216, "title": "The Ones with the Whole Gang from Season 3 | Friends", "by": "Friends"},
    {"yt": "QdQ58BbGRsA", "dur": 2687, "title": "The Ones with the Whole Gang from Season 1 | Friends", "by": "Friends"},
    {"yt": "Vm_hhD9QQbg", "dur": 3441, "title": "Memorable Weekend Update Moments | Season 48 | Saturday Night Live", "by": "Saturday Night Live"}
  ]},
  { id: "b05", num: 5, call: "NASA", name: "Space Station", desc: "Full NASA documentaries", streamSafe: true, items: [
    {"yt": "Lbnb_HZP9io", "dur": 3767, "title": "The Europa Concept (Full Documentary)", "by": "NASA"},
    {"yt": "uSMGENDH_QI", "dur": 5805, "title": "Cosmic Dawn (NASA+ Original Documentary)", "by": "NASA"},
    {"yt": "jOb2DQWvDvc", "dur": 4503, "title": "Planetary Defenders (NASA+ Original Documentary)", "by": "NASA"},
    {"yt": "SvaG0xDdP8g", "dur": 4843, "title": "The Space Shuttle (Narrated by William Shatner)", "by": "NASA"}
  ]},
  { id: "b06", num: 6, call: "WILD", name: "Wild Earth", desc: "Long nature films from BBC Earth", items: [
    {"yt": "asaBsrIJ25c", "dur": 14322, "title": "4 Hours Of Remarkable Wildlife Narrated By David Attenborough | 4K UHD | BBC Earth", "by": "BBC Earth"},
    {"yt": "EF8C4v7JIbA", "dur": 4042, "title": "Travel to the Depths of Our Mysterious Oceans | 4K UHD | Blue Planet II | BBC Earth", "by": "BBC Earth"},
    {"yt": "GXnfBYPsAuE", "dur": 7897, "title": "A Winter Wildlife Wonderland | BBC Earth", "by": "BBC Earth"}
  ]},
  { id: "b07", num: 7, call: "PLAY", name: "PlayStation Longplays", desc: "Full-game PlayStation longplays", items: [
    {"yt": "HanEBMeas28", "dur": 13378, "title": "PSX Longplay [037] Resident Evil 3: Nemesis", "by": "World-of-Longplays"},
    {"yt": "ECVAdDHDssk", "dur": 26592, "title": "Tomb Raider [PS1] 100% SECRETS Walkthrough Playthrough Longplay Full Game (HD, 60FPS)", "by": "Kawaii Games"}
  ]},
  { id: "b08", num: 8, call: "KIDS", name: "Kids Club", desc: "Full episodes from the official Sesame Street channel", items: [
    {"yt": "H1Grdy-o1x8", "dur": 3089, "title": "Elmo's Rainbow and Bubbles! | TWO Sesame Street Full Episodes", "by": "Sesame Street"},
    {"yt": "kGuO6H98nFI", "dur": 1559, "title": "Elmo and Friends Fix the Gingerbread House! 🏠| Sesame Street Full Episode", "by": "Sesame Street"},
    {"yt": "VkkRcI4LfCc", "dur": 6132, "title": "Celebrating with Friends and Family 🎉 🎂 | FOUR Sesame Street Full Episodes", "by": "Sesame Street"}
  ]},
  { id: "b09", num: 9, call: "LOLZ", name: "Comedy Hour", desc: "Long sketch compilations from Saturday Night Live", items: [
    {"yt": "Vm_hhD9QQbg", "dur": 3441, "title": "Memorable Weekend Update Moments | Season 48 | Saturday Night Live", "by": "Saturday Night Live"},
    {"yt": "4eCv1gvlh0o", "dur": 1594, "title": "Top 5 Most-Watched Live Sketches | Season 51 | Saturday Night Live", "by": "Saturday Night Live"},
    {"yt": "jvuwKc0ep8k", "dur": 2058, "title": "Saturday Night Live Duos - SNL", "by": "Saturday Night Live"},
    {"yt": "q32FNwGWcFk", "dur": 2863, "title": "Top 5 Most-Watched Cold Open Sketches | Season 50 | Saturday Night Live", "by": "Saturday Night Live"}
  ]},
  { id: "b10", num: 10, call: "HITS", name: "90s Concerts", desc: "Full concerts from the 1990s", items: [
    {"yt": "XOlrUi3BSVg", "dur": 5677, "title": "Mark Knopfler - A Night In London, 1996 (FULL CONCERT)", "by": "Mark Knopfler"},
    {"yt": "TZikJzHwkUw", "dur": 6139, "title": "Simply Red - A Starry Night 1992 (Full Concert)", "by": "Simply Red"},
    {"yt": "_DcZZfOhOp4", "dur": 5823, "title": "Simply Red 'Extravaganza' - Live at Old Trafford 1996 (Remastered)", "by": "Simply Red"}
  ]},
  { id: "b11", num: 11, call: "RTRX", name: "80s Rewind", desc: "Full concerts from the 1980s", items: [
    {"yt": "IfPF4qtJyaw", "dur": 3311, "title": "Dire Straits - FULL CONCERT (Rockpop In Concert, 1980)", "by": "Dire Straits"},
    {"yt": "3KBjOJaS_6g", "dur": 5073, "title": "Talking Heads - Stop Making Sense (1983)", "by": "Retro Channel"},
    {"yt": "BlOeIujTEAc", "dur": 9532, "title": "Bruce Springsteen - Live In Tempe 1980 - Full Concert (1080p Blu-Ray)", "by": "The Boss Content Clarence & Jake Channel 2"}
  ]},
  { id: "b12", num: 12, call: "GRNG", name: "Alt & Rock Concerts", desc: "Full rock concerts", items: [
    {"yt": "k_JhHxVYIIE", "dur": 5508, "title": "Red Hot Chili Peppers - Full Concert [HD] | Live at Pinkpop 2016", "by": "Pinkpop Archive"},
    {"yt": "3KBjOJaS_6g", "dur": 5073, "title": "Talking Heads - Stop Making Sense (1983)", "by": "Retro Channel"},
    {"yt": "BlOeIujTEAc", "dur": 9532, "title": "Bruce Springsteen - Live In Tempe 1980 - Full Concert (1080p Blu-Ray)", "by": "The Boss Content Clarence & Jake Channel 2"}
  ]},
  { id: "b13", num: 13, call: "SOUL", name: "Soul & Pop Concerts", desc: "Full concerts from Simply Red, Santana, and Tony Bennett", items: [
    {"yt": "pPdLH_CtpJU", "dur": 6023, "title": "Simply Red - Live In Concert At Sydney Opera House (Full Concert)", "by": "Simply Red"},
    {"yt": "d_3u9tZMXgM", "dur": 5269, "title": "Cuba! Starring Simply Red - Recorded Live at El Gran Teatro, Havana", "by": "Simply Red"},
    {"yt": "UOwvmgjbwDo", "dur": 4617, "title": "Santana - Full Concert [HD] | Live at North Sea Jazz Festival 2004", "by": "North Sea Jazz Archive"},
    {"yt": "4mnGrW1DiTU", "dur": 5260, "title": "Tony Bennett - Full Concert [HD] | Live at North Sea Jazz Festival 2000", "by": "North Sea Jazz Archive"}
  ]},
  { id: "b14", num: 14, call: "JAZZ", name: "Jazz Club", desc: "Full jazz concerts", items: [
    {"yt": "PesGwOhsruc", "dur": 4442, "title": "Dave Brubeck - Full Concert [HD] | Live at North Sea Jazz Festival 2004", "by": "North Sea Jazz Archive"},
    {"yt": "E41aJtQbzis", "dur": 4768, "title": "Esperanza Spalding - Full Concert [HD] | Live at North Sea Jazz Festival 2012", "by": "North Sea Jazz Archive"},
    {"yt": "gqdZxWn3IsQ", "dur": 3230, "title": "UNTAMED ELEGANCE (Full Concert) - Jazz at Lincoln Center Orchestra with Wynton Marsalis", "by": "Jazz at Lincoln Center"},
    {"yt": "7gLqyToSgGc", "dur": 4936, "title": "Spyro Gyra - Full Concert [HD] | Live at the North Sea Jazz Festival 2003", "by": "North Sea Jazz Archive"}
  ]},
  { id: "b15", num: 15, call: "HOOP", name: "Hardwood Classics", desc: "Full games and long classics from the official NBA channel", items: [
    {"yt": "3KDpurMFx08", "dur": 5303, "title": "1996 NBA All-Star Game:  MJ's Return | 30th Anniversary | NBA Classic", "by": "NBA"}
  ]},
  { id: "b16", num: 16, call: "GRID", name: "Football Classics", desc: "Official NFL Throwback highlights", items: [
    {"yt": "dPagNJfANIM", "dur": 1832, "title": "EVERY Play with a Nickname!", "by": "NFL Throwback"},
    {"yt": "f3nqtM8KQ5g", "dur": 1310, "title": "Barry Sanders Mini-Movie: Untouchable with the Ball!", "by": "NFL Throwback"},
    {"yt": "p_7KuFfPc8k", "dur": 2516, "title": "The Most DISRESPECTFUL NFL Moments", "by": "NFL Throwback"},
    {"yt": "gYsg8grFajI", "dur": 2850, "title": "Best \"OMG\" Runs in NFL History!", "by": "NFL Throwback"}
  ]},
  { id: "b17", num: 17, call: "ICE", name: "Hockey Night", desc: "Official NHL highlights", items: [
    {"yt": "AtxmRWKGBDQ", "dur": 2057, "title": "NHL All-Star Moments of the Quarter-Century", "by": "NHL"},
    {"yt": "jhfpbTnypyk", "dur": 1268, "title": "Best of the Breakaway Challenge | NHL All-Star Skills Competition", "by": "NHL"}
  ]},
  { id: "b18", num: 18, call: "DIAM", name: "Baseball Vault", desc: "Official MLB and MLB Vault highlights", items: [
    {"yt": "C3CaJasnK0Y", "dur": 3582, "title": "1 hour of the BEST World Series moments since 2000!", "by": "MLB"}
  ]},
  { id: "b19", num: 19, call: "OLYM", name: "Olympic Classics", desc: "Full-event replays from the official Olympic Games channel", items: [
    {"yt": "dRGQDubSAqw", "dur": 4443, "title": "Artistic Swimming - Full Team Event from Rio 2016 | Throwback Thursday", "by": "Olympic Games"},
    {"yt": "VZvoufQy8qc", "dur": 2409, "title": "Beam Final - Women's Artistic Gymnastics | London 2012 Replays", "by": "Olympic Games"},
    {"yt": "aZ9HQJoMPWc", "dur": 11554, "title": "Men's Marathon Final | Full Replay | Paris Replays", "by": "Olympic Games"}
  ]},
  { id: "b20", num: 20, call: "XTRM", name: "Extreme Sports", desc: "Full competitions from X Games and Thrasher", items: [
    {"yt": "ag6pzCmNlfM", "dur": 3631, "title": "Men’s Snowboard Slopestyle: FULL COMPETITION | X Games Aspen 2025", "by": "X Games"},
    {"yt": "3EBN82zEMcU", "dur": 3267, "title": "Monster Men's BMX Street: FULL COMPETITION | MoonPay X Games League Championship 2026", "by": "X Games"},
    {"yt": "P4hdwRleEIk", "dur": 2102, "title": "Thrasher x Spitfire Present: SAN FRANCISCO BURNING", "by": "ThrasherMagazine"}
  ]},
  { id: "b21", num: 21, call: "ROSS", name: "The Joy of Painting", desc: "Full episodes from the official Bob Ross channel", items: [
    {"yt": "1s58rW0_LN4", "dur": 1683, "title": "Bob Ross - Towering Peaks (Season 10 Episode 1)", "by": "Bob Ross"},
    {"yt": "LiKCzeqn-kg", "dur": 1586, "title": "Bob Ross - Bubbling Brook (Season 5 Episode 7)", "by": "Bob Ross"},
    {"yt": "8ysFkNYwhAE", "dur": 1609, "title": "Bob Ross - Winter Night (Season 3 Episode 4)", "by": "Bob Ross"},
    {"yt": "4KYxkqlzyqM", "dur": 1655, "title": "Bob Ross - Dock Scene (Season 7 Episode 12)", "by": "Bob Ross"},
    {"yt": "UQ-RTZCOQn0", "dur": 1592, "title": "Bob Ross - Arctic Beauty (Season 6 Episode 7)", "by": "Bob Ross"}
  ]},
  { id: "b22", num: 22, call: "NOVA", name: "Science Hour", desc: "Full documentaries from NOVA PBS Official", streamSafe: true, items: [
    {"yt": "eFAPAK3qhhw", "dur": 3251, "title": "Space Wars | Full Documentary | NOVA | PBS", "by": "NOVA PBS Official"},
    {"yt": "4XVgg8bJjiU", "dur": 3261, "title": "Pluto is Stranger Than We Ever Imagined | Full Documentary | NOVA | PBS", "by": "NOVA PBS Official"},
    {"yt": "5BNPeFHU7QQ", "dur": 3235, "title": "Decoding the Universe: Cosmos | Full Documentary | NOVA | PBS", "by": "NOVA PBS Official"}
  ]},
  { id: "b23", num: 23, call: "DEEP", name: "Deep Ocean", desc: "Long deep-sea expedition highlights", streamSafe: true, items: [
    {"yt": "OQpCcQhNfxM", "dur": 2671, "title": "2023 Expedition Season Highlights: Deep Sea Science and Collaboration | Nautilus Live", "by": "EVNautilus"},
    {"yt": "EF8C4v7JIbA", "dur": 4042, "title": "Travel to the Depths of Our Mysterious Oceans | 4K UHD | Blue Planet II | BBC Earth", "by": "BBC Earth"}
  ]},
  { id: "b24", num: 24, call: "MARS", name: "Red Planet", desc: "Full NASA space documentaries", streamSafe: true, items: [
    {"yt": "jOb2DQWvDvc", "dur": 4503, "title": "Planetary Defenders (NASA+ Original Documentary)", "by": "NASA"},
    {"yt": "uSMGENDH_QI", "dur": 5805, "title": "Cosmic Dawn (NASA+ Original Documentary)", "by": "NASA"},
    {"yt": "4XVgg8bJjiU", "dur": 3261, "title": "Pluto is Stranger Than We Ever Imagined | Full Documentary | NOVA | PBS", "by": "NOVA PBS Official"}
  ]},
  { id: "b25", num: 25, call: "ORB", name: "Earth from Orbit", desc: "Full ESA documentaries", streamSafe: true, items: [
    {"yt": "G0aJU3BLbWw", "dur": 3053, "title": "Finding Our Way: Inside the Galileo Project (ESA documentary)", "by": "European Space Agency, ESA"},
    {"yt": "Go_rve555TQ", "dur": 2764, "title": "Seas of the Sun: The story of Cluster (Full documentary)", "by": "European Space Agency, ESA"}
  ]},
  { id: "b26", num: 26, call: "WEBB", name: "Telescope TV", desc: "Full Hubble documentaries from NASA", streamSafe: true, items: [
    {"yt": "Lo43Gq_Xe1M", "dur": 3076, "title": "NASA’s Incredible Discovery Machine: The Story of the Hubble Space Telescope", "by": "NASA Goddard"},
    {"yt": "uOVXCdZHApI", "dur": 1921, "title": "NASA's Documentary Film: Hubble25", "by": "NASA"},
    {"yt": "5BNPeFHU7QQ", "dur": 3235, "title": "Decoding the Universe: Cosmos | Full Documentary | NOVA | PBS", "by": "NOVA PBS Official"}
  ]},
  { id: "b27", num: 27, call: "ARCH", name: "Archive Reel", desc: "Public domain and archival films from Prelinger Archives Official and the US National Archives", streamSafe: true, items: [
    {"yt": "HXFM-DX818s", "dur": 1818, "title": "Art in San Francisco (circa 1942, sound)", "by": "Prelinger Archives Official"},
    {"yt": "vGAqYNFQdZ4", "dur": 1369, "title": "Don't Be a Sucker", "by": "US National Archives"},
    {"yt": "0fvQnDj4aqw", "dur": 1999, "title": "D-Day to D plus 3", "by": "US National Archives"}
  ]},
  { id: "b28", num: 28, call: "VINT", name: "Vintage Toons", desc: "Public domain cartoons from the 1930s", streamSafe: true, items: [
    {"yt": "_zDA_xDuWuo", "dur": 535, "title": "Hawaiian Birds (1936) [With Original Audio] | Public Domain Classic Cartoon", "by": "Classic Cartoon Clubhouse TV"},
    {"yt": "yG7QgpPgHjk", "dur": 406, "title": "Balloon Land (1935) [With Original Audio] | Public Domain Classic Cartoon", "by": "Classic Cartoon Clubhouse TV"},
    {"yt": "7ZqvTHKFZI4", "dur": 527, "title": "Happy Days (1936) [With Original Audio] | Public Domain Classic Cartoon", "by": "Classic Cartoon Clubhouse TV"}
  ]},
  { id: "b29", num: 29, call: "HAHA", name: "Sitcom Hour", desc: "Full Friends episodes from the official Friends channel", items: [
    {"yt": "ST2y17euBlc", "dur": 1615, "title": "Pilot - FULL EPISODE 1 | Joey", "by": "Friends"},
    {"yt": "QdQ58BbGRsA", "dur": 2687, "title": "The Ones with the Whole Gang from Season 1 | Friends", "by": "Friends"},
    {"yt": "6nVAQaiLNkY", "dur": 2216, "title": "The Ones with the Whole Gang from Season 3 | Friends", "by": "Friends"}
  ]},
  { id: "b30", num: 30, call: "SCFI", name: "Sci-Fi Comedy", desc: "Full Mystery Science Theater 3000 episodes", items: [
    {"yt": "caKO-BZAWaE", "dur": 5523, "title": "MST3K 813: Jack Frost", "by": "MYSTERY SCIENCE THEATER 3000"},
    {"yt": "1PE74J7SMHI", "dur": 5529, "title": "MST3K 603: The Dead Talk Back", "by": "MYSTERY SCIENCE THEATER 3000"},
    {"yt": "2hBEh1JJ1E0", "dur": 5518, "title": "MST3K 822: Overdrawn at the Memory Bank (FULL MOVIE)", "by": "MYSTERY SCIENCE THEATER 3000"}
  ]},
  { id: "b31", num: 31, call: "ACTN", name: "Action Longplays", desc: "Full-game action longplays", items: [
    {"yt": "HanEBMeas28", "dur": 13378, "title": "PSX Longplay [037] Resident Evil 3: Nemesis", "by": "World-of-Longplays"},
    {"yt": "ECVAdDHDssk", "dur": 26592, "title": "Tomb Raider [PS1] 100% SECRETS Walkthrough Playthrough Longplay Full Game (HD, 60FPS)", "by": "Kawaii Games"},
    {"yt": "HSwGH710EgA", "dur": 11568, "title": "Minecraft Survival - FULL GAME Walkthrough - No commentary", "by": "Danvacraft"}
  ]},
  { id: "b32", num: 32, call: "COOK", name: "The Cooking Channel", desc: "Full episodes from America's Test Kitchen and Gordon Ramsay", items: [
    {"yt": "4HXpwbDrb4A", "dur": 1442, "title": "Why You Should Cook Your Pasta in Béchamel | Full Episode | America's Test Kitchen (S21 E11)", "by": "ATK Full Episodes"},
    {"yt": "Jnq-XGnHr1M", "dur": 1426, "title": "If Breakfast is Your Favorite Meal, Watch This | Full Episode | America’s Test Kitchen (S20 E6)", "by": "ATK Full Episodes"},
    {"yt": "exOpMHB2RRk", "dur": 1456, "title": "Impress Dinner Guests with This Sous-Vide Menu | Full Episode | America's Test Kitchen (S20 E13)", "by": "ATK Full Episodes"},
    {"yt": "TWP0YpfvGvM", "dur": 2437, "title": "Gordon Ramsay Served A Sandwich With Powdered Sugar On Top | Kitchen Nightmares FULL EPISODE", "by": "Gordon Ramsay"},
    {"yt": "VPMxB7N2Znc", "dur": 2440, "title": "Gordon Ramsay Can't Stop Laughing At His Food | Kitchen Nightmares FULL EPISODE", "by": "Gordon Ramsay"}
  ]},
  { id: "b33", num: 33, call: "RIDE", name: "Theme Park Rides", desc: "Long ride POV compilations", items: [
    {"yt": "O8eQKuLgSMo", "dur": 3541, "title": "Every Ride at Hollywood Studios - Walt Disney World Ride Compilation [4K POV]", "by": "DocumentDisney"},
    {"yt": "QooW1USwjw0", "dur": 6517, "title": "Every Ride at Disney California Adventure Park - 2026 POVs at the Disneyland Resort [4K]", "by": "DocumentDisney"},
    {"yt": "YcpjKnhZYeA", "dur": 21601, "title": "Every Ride at Disneyland Resort", "by": "DocumentDisney"}
  ]},
  { id: "b34", num: 34, call: "CHIL", name: "Chill Beats", desc: "Long lofi mixes from Lofi Girl and Chillhop Music", items: [
    {"yt": "n61ULEU7CO0", "dur": 22258, "title": "Best of lofi hip hop 2021 ✨ [beats to relax/study to]", "by": "Lofi Girl"},
    {"yt": "inmtIsvuLQ0", "dur": 3947, "title": "cozy winter music ❄️ lofi beats to study / relax to", "by": "Lofi Girl"},
    {"yt": "L0d8SMP4lQ0", "dur": 7336, "title": "Chillhop Yearmix 2026 🍻 [lo-fi & jazz hiphop beats]", "by": "Chillhop Music"}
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
  { id: "e03", num: 3, call: "CARE", name: "Care Bears & Friends", desc: "Long Care Bears and 1987 TMNT compilations", decade: "80s", items: [
    {"yt": "Dfbz1QY4J3g", "dur": 3654, "title": "​@carebears - 1 Hour of Classic Moments! 🐻❤️ | Classic Care Bears | Compilation | TV Shows for Kids", "by": "Care Bears"},
    {"yt": "cA5yaZ4f8jI", "dur": 6384, "title": "Season 1 - FULL EPISODE MARATHON 🐢 | TMNT (1987) | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"},
    {"yt": "dY-wyqewJJE", "dur": 3799, "title": "Season 3 - FULL EPISODE MARATHON 🐢 | TMNT (1987) | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"}
  ]},
  { id: "e04", num: 4, call: "POP8", name: "80s Pop Concerts", desc: "Full concerts from the 1980s", decade: "80s", items: [
    {"yt": "IfPF4qtJyaw", "dur": 3311, "title": "Dire Straits - FULL CONCERT (Rockpop In Concert, 1980)", "by": "Dire Straits"},
    {"yt": "BlOeIujTEAc", "dur": 9532, "title": "Bruce Springsteen - Live In Tempe 1980 - Full Concert (1080p Blu-Ray)", "by": "The Boss Content Clarence & Jake Channel 2"}
  ]},
  { id: "e05", num: 5, call: "WAVE", name: "New Wave & Synth", desc: "Full 1980s concert: Talking Heads, Stop Making Sense", decade: "80s", items: [
    {"yt": "3KBjOJaS_6g", "dur": 5073, "title": "Talking Heads - Stop Making Sense (1983)", "by": "Retro Channel"},
    {"yt": "IfPF4qtJyaw", "dur": 3311, "title": "Dire Straits - FULL CONCERT (Rockpop In Concert, 1980)", "by": "Dire Straits"}
  ]},
  { id: "e06", num: 6, call: "ROCK", name: "Arena Rock", desc: "Full 1980s rock concerts", decade: "80s", items: [
    {"yt": "BlOeIujTEAc", "dur": 9532, "title": "Bruce Springsteen - Live In Tempe 1980 - Full Concert (1080p Blu-Ray)", "by": "The Boss Content Clarence & Jake Channel 2"},
    {"yt": "IfPF4qtJyaw", "dur": 3311, "title": "Dire Straits - FULL CONCERT (Rockpop In Concert, 1980)", "by": "Dire Straits"},
    {"yt": "3KBjOJaS_6g", "dur": 5073, "title": "Talking Heads - Stop Making Sense (1983)", "by": "Retro Channel"}
  ]},
  { id: "e07", num: 7, call: "FLIX", name: "80s Cartoon Marathon", desc: "Long official 1980s cartoon seasons and compilations", decade: "80s", items: [
    {"yt": "7dGl6zzFlzI", "dur": 22146, "title": "Transformers Generation 1: The Complete First Season | Hasbro Pulse", "by": "Hasbro Pulse"},
    {"yt": "8shTjaRxvoE", "dur": 5181, "title": "Episodes 1 to 4 Omnibus Edition | Transformers: Generation 1 | Season 1 | Hasbro Pulse", "by": "Hasbro Pulse"},
    {"yt": "cA5yaZ4f8jI", "dur": 6384, "title": "Season 1 - FULL EPISODE MARATHON 🐢 | TMNT (1987) | Teenage Mutant Ninja Turtles", "by": "Teenage Mutant Ninja Turtles"}
  ]},
  { id: "e08", num: 8, call: "LOL8", name: "80s Comedy", desc: "Full episodes and long comedy, including Mystery Science Theater 3000", decade: "80s", items: [
    {"yt": "caKO-BZAWaE", "dur": 5523, "title": "MST3K 813: Jack Frost", "by": "MYSTERY SCIENCE THEATER 3000"},
    {"yt": "2hBEh1JJ1E0", "dur": 5518, "title": "MST3K 822: Overdrawn at the Memory Bank (FULL MOVIE)", "by": "MYSTERY SCIENCE THEATER 3000"},
    {"yt": "Vm_hhD9QQbg", "dur": 3441, "title": "Memorable Weekend Update Moments | Season 48 | Saturday Night Live", "by": "Saturday Night Live"}
  ]},
  { id: "e09", num: 9, call: "ADS8", name: "80s Commercials", desc: "Hour-long compilations of 1980s television commercials", decade: "80s", items: [
    {"yt": "tgoUa2wWvAQ", "dur": 3478, "title": "One Hour of 1980s TV Commercials - 80s Commercial Compilation #1", "by": "arwuns"},
    {"yt": "Rxm13DpWGf8", "dur": 4581, "title": "Saturday Morning Commercials from 1980-1989", "by": "Stephen Payne"},
    {"yt": "sSdhJSa0QwA", "dur": 3378, "title": "1 Hour of 80s Commercials from the VHS Vault | 1984 & 1987 + Local Spots 📺📼 (HDR 4K) V595", "by": "Dave's Archives"}
  ]},
  { id: "e10", num: 10, call: "ARCD", name: "Arcade Classics", desc: "1980s arcade gameplay", decade: "80s", items: [
    {"yt": "01qo6LRxBNM", "dur": 3582, "title": "PAC-MAN Game Plays | PAC-MAN Arcade", "by": "PAC-MAN Official"},
    {"yt": "dScq4P5gn4A", "dur": 1664, "title": "Arcade Game: Pac-Man (1980 Namco (Midway License for US release))", "by": "Old Classic Retro Gaming"},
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
    {"yt": "h2ai8Fr7BWw", "dur": 2278, "title": "Walter Payton: \"Sweetness\" Career Highlights | NFL Legends", "by": "NFL Throwback"},
    {"yt": "KMP0y5jXWkY", "dur": 7978, "title": "FULL EVENT: WWE at Boston Garden, March 8, 1986 | Hogan & JYD vs. The Funks AND MORE!", "by": "WWE Vault"}
  ]},
  { id: "e14", num: 14, call: "OLYM", name: "Olympic Replays", desc: "Full Olympic event replays", decade: "80s", items: [
    {"yt": "dRGQDubSAqw", "dur": 4443, "title": "Artistic Swimming - Full Team Event from Rio 2016 | Throwback Thursday", "by": "Olympic Games"},
    {"yt": "VZvoufQy8qc", "dur": 2409, "title": "Beam Final - Women's Artistic Gymnastics | London 2012 Replays", "by": "Olympic Games"},
    {"yt": "aZ9HQJoMPWc", "dur": 11554, "title": "Men's Marathon Final | Full Replay | Paris Replays", "by": "Olympic Games"}
  ]},
  { id: "e15", num: 15, call: "NASA", name: "Space Shuttle", desc: "Full NASA documentary about the Space Shuttle", decade: "80s", items: [
    {"yt": "SvaG0xDdP8g", "dur": 4843, "title": "The Space Shuttle (Narrated by William Shatner)", "by": "NASA"},
    {"yt": "3TrNN_eTau0", "dur": 5230, "title": "Armstrong Hosts NASA 50th Anniversary Documentary", "by": "NASA"}
  ]},
  { id: "t02", num: 2, call: "POP1", name: "Late 2010s Concerts", desc: "Full concerts and long mixes from the late 2010s", decade: "10s", items: [
    {"yt": "k_JhHxVYIIE", "dur": 5508, "title": "Red Hot Chili Peppers - Full Concert [HD] | Live at Pinkpop 2016", "by": "Pinkpop Archive"},
    {"yt": "yKTjJVFXd2g", "dur": 5914, "title": "Robbie Williams - Full Concert [HD] | Live at Pinkpop 2015", "by": "Pinkpop Archive"},
    {"yt": "-FlxM_0S2lA", "dur": 6817, "title": "Best of lofi 2018 🎶 beats to chill/study to", "by": "Lofi Girl"}
  ]},
  { id: "t03", num: 3, call: "CHRT", name: "Chart Concerts", desc: "Full concerts from 2015-2016", decade: "10s", items: [
    {"yt": "bSDeAdSi31A", "dur": 5534, "title": "Scorpions - Live At Hellfest 2015 (Full Concert)", "by": "Scorpions"},
    {"yt": "A2aN7wAusPw", "dur": 3900, "title": "Eagles Of Death Metal - Full Concert [HD] | Live at Pinkpop 2015", "by": "Pinkpop Archive"},
    {"yt": "yKTjJVFXd2g", "dur": 5914, "title": "Robbie Williams - Full Concert [HD] | Live at Pinkpop 2015", "by": "Pinkpop Archive"}
  ]},
  { id: "t04", num: 4, call: "HITS", name: "2010s Live Music", desc: "Full concerts and jazz sets from the 2010s", decade: "10s", items: [
    {"yt": "7TGgM8HVwUg", "dur": 4334, "title": "Norah Jones - Full Concert [HD] | Live at the North Sea Jazz Festival 2010", "by": "North Sea Jazz Archive"},
    {"yt": "nOndQVYx7n0", "dur": 3742, "title": "D'Angelo & the Vanguard - Full Concert [HD] | Live at North Sea Jazz Festival 2015", "by": "North Sea Jazz Archive"},
    {"yt": "k_JhHxVYIIE", "dur": 5508, "title": "Red Hot Chili Peppers - Full Concert [HD] | Live at Pinkpop 2016", "by": "Pinkpop Archive"}
  ]},
  { id: "t05", num: 5, call: "NEON", name: "Pop & Dance Mixes", desc: "Long chill and lofi mixes from 2016-2019", decade: "10s", items: [
    {"yt": "riGtbrlCdxs", "dur": 7368, "title": "Joseph Jacobs ' Jazz · Instrumental · Hip Hop ' Best Of Mix [2016]", "by": "Chillhop Music"},
    {"yt": "A9sOb_r6Hy0", "dur": 7240, "title": "Chillhop Yearmix ☕️ chillhop & lofi hip hop [2018]", "by": "Chillhop Music"},
    {"yt": "Rfa3h99J8TM", "dur": 8965, "title": "Chillhop Yearmix 2019 ☕️ jazz beats & lofi hip hop", "by": "Chillhop Records"},
    {"yt": "CFGLoQIhmow", "dur": 10240, "title": "lofi hip hop mix 📚 beats to relax/study to (Part 1)", "by": "Lofi Girl"}
  ]},
  { id: "t06", num: 6, call: "GAME", name: "Gameplay", desc: "Long gameplay sessions and full matches", decade: "10s", items: [
    {"yt": "HSwGH710EgA", "dur": 11568, "title": "Minecraft Survival - FULL GAME Walkthrough - No commentary", "by": "Danvacraft"},
    {"yt": "Q19apeXtGXE", "dur": 1316, "title": "Fortnite Battle Royale: Full Match Gameplay (1080p 60fps)", "by": "IGN"}
  ]},
  { id: "t07", num: 7, call: "FLIX", name: "Full Episodes", desc: "Full episodes and season marathons", decade: "10s", items: [
    {"yt": "PNWu3Gct3Ps", "dur": 26525, "title": "Every Gravity Falls Season 1 FULL Episode! 🏕️ | Marathon | Gravity Falls | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "X6vVgVeW8vs", "dur": 6244, "title": "Every Episode of Season 2 | 4k Marathon | Steven Universe | Cartoon Network", "by": "Steven Universe"},
    {"yt": "ST2y17euBlc", "dur": 1615, "title": "Pilot - FULL EPISODE 1 | Joey", "by": "Friends"}
  ]},
  { id: "t08", num: 8, call: "ANIM", name: "Animation", desc: "Full animated episodes and season marathons", decade: "10s", items: [
    {"yt": "o2E2wLm_LlY", "dur": 1263, "title": "Gravity Falls First Episode! | Tourist Trapped | S1 E1 | Full Episode | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "ZWDASfJxOMk", "dur": 1226, "title": "Gravity Falls Full Episode | S1 E5 | The Inconveniencing | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "PNWu3Gct3Ps", "dur": 26525, "title": "Every Gravity Falls Season 1 FULL Episode! 🏕️ | Marathon | Gravity Falls | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "X6vVgVeW8vs", "dur": 6244, "title": "Every Episode of Season 2 | 4k Marathon | Steven Universe | Cartoon Network", "by": "Steven Universe"}
  ]},
  { id: "t09", num: 9, call: "TV10", name: "TV Marathons", desc: "Full episodes and long comedy", decade: "10s", items: [
    {"yt": "ZWDASfJxOMk", "dur": 1226, "title": "Gravity Falls Full Episode | S1 E5 | The Inconveniencing | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "o2E2wLm_LlY", "dur": 1263, "title": "Gravity Falls First Episode! | Tourist Trapped | S1 E1 | Full Episode | Disney Channel", "by": "Disney Channel Animation"},
    {"yt": "6nVAQaiLNkY", "dur": 2216, "title": "The Ones with the Whole Gang from Season 3 | Friends", "by": "Friends"}
  ]},
  { id: "t10", num: 10, call: "NET", name: "Internet Videos", desc: "Long Internet Historian documentaries", decade: "10s", items: [
    {"yt": "kjyeCdd-dl8", "dur": 1582, "title": "The Fall of 76", "by": "Internet Historian"},
    {"yt": "Qh9KBwqGxTI", "dur": 2808, "title": "The Cost of Concordia", "by": "Internet Historian"},
    {"yt": "WReusTs0Vbo", "dur": 5298, "title": "Ever Given, Ever Taken Away", "by": "Internet Historian"}
  ]},
  { id: "t11", num: 11, call: "TOON", name: "Animated Stories", desc: "Storytime animation published in 2017", decade: "10s", items: [
    {"yt": "6fFJLaSo-_Q", "dur": 403, "title": "My Teachers", "by": "TheOdd1sOut"},
    {"yt": "THO_t-Dhaa0", "dur": 348, "title": "Getting Recognized", "by": "TheOdd1sOut"},
    {"yt": "0R7MQwmbiQc", "dur": 458, "title": "My Childhood Stories", "by": "JaidenAnimations"}
  ]},
  { id: "t12", num: 12, call: "SCI", name: "Science & Space", desc: "Hour-long science films from Kurzgesagt and NASA", decade: "10s", items: [
    {"yt": "S7TUe5w6RHo", "dur": 3811, "title": "4.5 Billion Years in 1 Hour", "by": "Kurzgesagt – In a Nutshell"},
    {"yt": "KNwMiydCYA4", "dur": 3802, "title": "All Of Human History In One Hour", "by": "Kurzgesagt – In a Nutshell"},
    {"yt": "3TrNN_eTau0", "dur": 5230, "title": "Armstrong Hosts NASA 50th Anniversary Documentary", "by": "NASA"}
  ]},
  { id: "t13", num: 13, call: "TRIK", name: "Trick Shots", desc: "Long Dude Perfect compilations", decade: "10s", items: [
    {"yt": "b2g41tBaa5s", "dur": 4131, "title": "Top Ten (All Episodes)", "by": "Dude Perfect Plus"}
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

