// Opening book. Each opening has the moves that define it (base) and a set of
// lines. w = how often the bot picks the line: 3 = main line, 2 = common, 1 = rare.
// s = 1 marks a sharp line: a gambit, sacrifice or early trade.
window.OPENINGS = [
  { id: 'italian', name: 'Italian Game', eco: 'C50', base: 'e4 e5 Nf3 Nc6 Bc4', lines: [
    { name: 'Giuoco Pianissimo', w: 3, m: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 a4 Ba7 h3 h6 Nbd2 Re8' },
    { name: 'Giuoco Piano, main line', w: 2, m: 'e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2 d5 exd5 Nxd5 Qb3 Nce7 O-O O-O' },
    { name: 'Two Knights, Ng5 line', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5+ c6 dxc6 bxc6 Be2 h6 Nf3 e4 Ne5 Bd6' },
    { name: 'Two Knights, quiet d3', w: 2, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Be7 O-O O-O Re1 d6 a4 Na5 Ba2 c5 c3 Nc6' },
    { name: 'Evans Gambit', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 d6 Qb3 Qd7 dxe5 Bb6 Nbd2 Na5 Qc2 Nxc4 Nxc4' },
    { name: 'Hungarian Defense', w: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Be7 d4 d6 d5 Nb8 Bd3 Nf6 c4 O-O Nc3' },
    { name: 'Fried Liver Attack', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3+ Ke6 Nc3 Nb4 a3 Nxc2+ Kd1 Nxa1 Nxd5 Qh4 Nxc7+ Kd7 Qf7+ Qe7 Nxa8 Qxf7 Bxf7' },
    { name: 'Traxler Counterattack', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 Bc5 Nxf7 Bxf2+ Kxf2 Nxe4+ Kg1 Qh4 g3 Nxg3 hxg3 Qxg3+ Kf1 Rf8 Qe2 Nd4' },
    { name: 'Max Lange Attack', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bc4 Nf6 d4 exd4 O-O Bc5 e5 d5 exf6 dxc4 Re1+ Be6 Ng5 Qd5 Nc3 Qf5 Nce4 O-O-O g4 Qe5' }
  ]},
  { id: 'ruy', name: 'Ruy Lopez', eco: 'C60', base: 'e4 e5 Nf3 Nc6 Bb5', lines: [
    { name: 'Closed, Chigorin', w: 3, m: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3 Na5 Bc2 c5 d4 Qc7' },
    { name: 'Berlin Defense', w: 2, m: 'e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5 Qxd8+ Kxd8 Nc3 Ke8' },
    { name: 'Exchange Variation', w: 1, m: 'e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5 Nb3 Qxd1 Rxd1' },
    { name: 'Marshall Attack', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5 exd5 Nxd5 Nxe5 Nxe5 Rxe5 c6 d4 Bd6 Re1 Qh4 g3 Qh3' },
    { name: 'Steinitz Defense', w: 1, m: 'e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 Nf6 O-O Be7 Re1 exd4 Nxd4 O-O' },
    { name: 'Schliemann Gambit', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bb5 f5 Nc3 fxe4 Nxe4 d5 Nxe5 dxe4 Nxc6 Qg5 Qe2 Nf6 f4 Qxf4 Ne5+ c6 d4 Qh4+ g3 Qh3 Bc4 Be6 Bg5' },
    { name: 'Open Ruy, Dilworth Attack', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Nxe4 d4 b5 Bb3 d5 dxe5 Be6 c3 Bc5 Nbd2 O-O Bc2 Nxf2 Rxf2 f6 exf6 Bxf2+ Kxf2 Qxf6' }
  ]},
  { id: 'sicilian', name: 'Sicilian Defense', eco: 'B20', base: 'e4 c5', lines: [
    { name: 'Najdorf, English Attack', w: 3, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 Be7 Qd2 O-O O-O-O Nbd7 g4 b5' },
    { name: 'Najdorf, Bg5', w: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Be7 Qf3 Qc7 O-O-O Nbd7' },
    { name: 'Dragon, Yugoslav Attack', w: 2, s: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 Bc4 Bd7 O-O-O Rc8 Bb3 Ne5' },
    { name: 'Sveshnikov', w: 2, s: 1, m: 'e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6 Bg5 a6 Na3 b5 Bxf6 gxf6 Nd5 f5' },
    { name: 'Alapin', w: 2, m: 'e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6 Bb5 dxe5 Nxe5 Bd7' },
    { name: 'Smith-Morra Gambit', w: 2, s: 1, m: 'e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 d6 Bc4 e6 O-O Nf6 Qe2 Be7 Rd1 e5' },
    { name: 'Closed Sicilian', w: 1, m: 'e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 f4 e6 Nf3 Nge7 O-O O-O' },
    { name: 'Najdorf, Poisoned Pawn', w: 2, s: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Bg5 e6 f4 Qb6 Qd2 Qxb2 Rb1 Qa3 f5 Nc6 fxe6 fxe6 Nxc6 bxc6 e5 dxe5 Bxf6 gxf6 Ne4' },
    { name: 'Dragon, 9...d5 gambit', w: 2, s: 1, m: 'e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6 O-O-O d5 exd5 Nxd5 Nxc6 bxc6 Bd4 e5 Bc5 Be6' },
    { name: 'Wing Gambit', w: 2, s: 1, m: 'e4 c5 b4 cxb4 a3 d5 exd5 Qxd5 Nf3 e5 axb4 Bxb4 c3 Be7 d4 Nc6' },
    { name: 'Grand Prix Attack', w: 2, s: 1, m: 'e4 c5 Nc3 Nc6 f4 g6 Nf3 Bg7 Bc4 e6 f5 Nge7 fxe6 fxe6 d3 d5 Bb3' }
  ]},
  { id: 'french', name: 'French Defense', eco: 'C00', base: 'e4 e6', lines: [
    { name: 'Advance Variation', w: 3, m: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 a3 c4 Nbd2 Na5 Rb1 Bd7 Be2 Ne7' },
    { name: 'Winawer, Poisoned Pawn', w: 2, s: 1, m: 'e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3+ bxc3 Ne7 Qg4 Qc7 Qxg7 Rg8 Qxh7 cxd4 Ne2 Nbc6 f4 dxc3' },
    { name: 'Classical, Steinitz', w: 1, m: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 Bxe7 Qxe7 f4 O-O Nf3 c5 Qd2 Nc6 O-O-O' },
    { name: 'Tarrasch', w: 2, m: 'e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6 Ne2 cxd4 cxd4 f6 exf6 Nxf6' },
    { name: 'Exchange Variation', w: 1, m: 'e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4 Nbd2 Nbd7' },
    { name: 'Milner-Barry Gambit', w: 2, s: 1, m: 'e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6 Bd3 cxd4 cxd4 Bd7 O-O Nxd4 Nxd4 Qxd4 Nc3 Qxe5 Re1 Qb8 Nxd5 Bd6 Qg4' },
    { name: 'Alekhine-Chatard Attack', w: 2, s: 1, m: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7 h4 Bxg5 hxg5 Qxg5 Nh3 Qe7 Nf4 Nc6 Qg4' },
    { name: 'McCutcheon', w: 2, s: 1, m: 'e4 e6 d4 d5 Nc3 Nf6 Bg5 Bb4 e5 h6 Bd2 Bxc3 bxc3 Ne4 Qg4 g6 Bd3 Nxd2 Kxd2 c5' }
  ]},
  { id: 'caro', name: 'Caro-Kann Defense', eco: 'B10', base: 'e4 c6', lines: [
    { name: 'Advance, Short Variation', w: 3, m: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 Nd7 O-O Ne7 c4 dxc4 Na3 Nd5 Nxc4' },
    { name: 'Classical', w: 2, m: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bd2 Ngf6 O-O-O Be7' },
    { name: 'Exchange Variation', w: 2, m: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6 Ngf3 Bd6' },
    { name: 'Panov Attack', w: 2, s: 1, m: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Be7 cxd5 Nxd5 Bd3 Nc6 O-O O-O' },
    { name: 'Two Knights', w: 1, m: 'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6 Bd3 dxe4 Nxe4 Qxd4 c3 Qd8' },
    { name: 'Fantasy Variation', w: 2, s: 1, m: 'e4 c6 d4 d5 f3 dxe4 fxe4 e5 Nf3 exd4 Bc4 Bc5 O-O Nf6 e5 d3+ Kh1 dxc2 Qxc2' },
    { name: 'Advance, 4.Nc3 and g4', w: 2, s: 1, m: 'e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 Bg6 Nge2 c5 h4 h5 Nf4 Bh7 Nxh5 cxd4 Qxd4 Nc6 Bb5' }
  ]},
  { id: 'scandi', name: 'Scandinavian Defense', eco: 'B01', base: 'e4 d5', lines: [
    { name: 'Main line, 3...Qa5', w: 3, m: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6 Qe2 Bb4 O-O-O Nbd7' },
    { name: 'Modern, 3...Qd6', w: 2, m: 'e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 Bc4 b5 Bb3 Bb7 O-O e6' },
    { name: 'Modern, 2...Nf6', w: 2, m: 'e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 c4 Nb6 Nc3 Bg7 h3 O-O Be3 Nc6' },
    { name: 'Icelandic-Palme Gambit', w: 2, s: 1, m: 'e4 d5 exd5 Nf6 c4 e6 dxe6 Bxe6 Nf3 Nc6 d4 Bb4+ Bd2 Qe7 Be2 O-O-O' },
    { name: 'Anderssen Counterattack', w: 2, s: 1, m: 'e4 d5 exd5 Qxd5 Nc3 Qa5 d4 e5 dxe5 Bb4 Bd2 Nc6 Nf3 Bg4 a3' }
  ]},
  { id: 'pirc', name: 'Pirc Defense', eco: 'B07', base: 'e4 d6 d4 Nf6 Nc3 g6', lines: [
    { name: 'Classical', w: 2, m: 'e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6 a4 Nbd7' },
    { name: '150 Attack', w: 2, m: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 c6 f3 b5 g4 Nbd7 Nge2' },
    { name: 'Austrian Attack', w: 1, m: 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5 d5' },
    { name: 'Austrian, 6...c5', w: 2, s: 1, m: 'e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 c5 dxc5 Qa5 Bd3 Qxc5 Qe2 O-O Be3 Qa5 O-O' },
    { name: '150 Attack, Bh6 trade', w: 2, s: 1, m: 'e4 d6 d4 Nf6 Nc3 g6 Be3 Bg7 Qd2 O-O Bh6 e5 Bxg7 Kxg7 dxe5 dxe5 Qxd8 Rxd8' }
  ]},
  { id: 'vienna', name: 'Vienna Game', eco: 'C25', base: 'e4 e5 Nc3', lines: [
    { name: 'Vienna Gambit', w: 2, s: 1, m: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 d4 O-O Bd3 f5 exf6 Bxf6 O-O Nc6' },
    { name: 'Bc4, quiet line', w: 2, m: 'e4 e5 Nc3 Nf6 Bc4 Nc6 d3 Bb4 Nf3 d6 O-O Bxc3 bxc3 O-O' },
    { name: 'Frankenstein-Dracula', w: 2, s: 1, m: 'e4 e5 Nc3 Nf6 Bc4 Nxe4 Qh5 Nd6 Bb3 Nc6 Nb5 g6 Qf3 f5 Qd5 Qe7 Nxc7+ Kd8 Nxa8 b6' },
    { name: 'Copycat', w: 2, s: 1, m: 'e4 e5 Nc3 Nc6 Bc4 Bc5 Qg4 Qf6 Nd5 Qxf2+ Kd1 Kf8 Nh3 Qd4 d3 d6' },
    { name: 'Fianchetto, 3.g3', w: 1, m: 'e4 e5 Nc3 Nc6 g3 Nf6 Bg2 Bc5 Nge2 d6 d3 O-O O-O a6 h3 Be6' },
    { name: '2...Bc5', w: 1, m: 'e4 e5 Nc3 Bc5 Nf3 d6 d4 exd4 Nxd4 Nf6 Be2 O-O O-O Re8' },
    { name: 'Vienna Gambit, Paulsen Attack', w: 2, s: 1, m: 'e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Qf3 Nc6 Bb5 Nxc3 bxc3 Qh4+ g3 Qe4+ Qxe4 dxe4' },
    { name: 'Vienna Gambit Accepted', w: 2, s: 1, m: 'e4 e5 Nc3 Nf6 f4 exf4 e5 Ng8 Nf3 d6 d4 dxe5 Qe2 Be7 Qxe5 Nf6 Bxf4' }
  ]},
  { id: 'scotch', name: 'Scotch Game', eco: 'C45', base: 'e4 e5 Nf3 Nc6 d4', lines: [
    { name: 'Mieses Variation', w: 3, m: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5 c4 Ba6 b3 g6' },
    { name: 'Classical, 4...Bc5', w: 2, m: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 Ne5 Be2 Qg6 O-O d6' },
    { name: 'Scotch Gambit', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 Ne4 Nxd4 Bd7 Bxc6 bxc6 O-O Bc5' },
    { name: 'Göring Gambit, 4...d5', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 d4 exd4 c3 d5 exd5 Qxd5 cxd4 Bg4 Be2 Bb4+ Nc3 Bxf3 Bxf3 Qc4 Bxc6+ bxc6 Qe2+ Qxe2+ Kxe2' },
    { name: 'Steinitz, 4...Qh4', w: 2, s: 1, m: 'e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Qh4 Nb5 Bb4+ Bd2 Qxe4+ Be2 Kd8 O-O Bxd2 Nxd2 Qg6' }
  ]},
  { id: 'petrov', name: 'Petrov\'s Defense', eco: 'C42', base: 'e4 e5 Nf3 Nf6', lines: [
    { name: 'Classical', w: 3, m: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7 c4 Nb4 Be2 O-O' },
    { name: 'Steinitz, 3.d4', w: 2, m: 'e4 e5 Nf3 Nf6 d4 Nxe4 Bd3 d5 Nxe5 Nd7 Nxd7 Bxd7 O-O Bd6' },
    { name: 'Three Knights', w: 1, m: 'e4 e5 Nf3 Nf6 Nc3 Nc6 Bb5 Bb4 O-O O-O d3 d6' },
    { name: 'Cochrane Gambit', w: 2, s: 1, m: 'e4 e5 Nf3 Nf6 Nxe5 d6 Nxf7 Kxf7 Nc3 c5 Bc4+ Be6 Bxe6+ Kxe6 d4' },
    { name: 'Stafford Gambit', w: 2, s: 1, m: 'e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Be2 h5 Nc3 Ng4 Bxg4 hxg4' },
    { name: 'Steinitz, 3...exd4', w: 2, s: 1, m: 'e4 e5 Nf3 Nf6 d4 exd4 e5 Ne4 Qxd4 d5 exd6 Nxd6 Bd3 Nc6 Qf4 g6 O-O Bg7' }
  ]},
  { id: 'kg', name: 'King\'s Gambit', eco: 'C30', base: 'e4 e5 f4', lines: [
    { name: 'Accepted, Kieseritzky', w: 2, s: 1, m: 'e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6 d4 Nh5' },
    { name: 'Accepted, Fischer Defense', w: 2, s: 1, m: 'e4 e5 f4 exf4 Nf3 d6 d4 g5 h4 g4 Ng1 Nf6 Nc3' },
    { name: 'Declined, Classical', w: 2, m: 'e4 e5 f4 Bc5 Nf3 d6 c3 Nf6 fxe5 dxe5 d4 exd4 cxd4 Bb4+ Bd2 Bxd2+ Nbxd2' },
    { name: 'Falkbeer Countergambit', w: 2, s: 1, m: 'e4 e5 f4 d5 exd5 exf4 Nf3 Nf6 c4 c6 d4 Bb4+ Nc3' },
    { name: 'Muzio Gambit', w: 2, s: 1, m: 'e4 e5 f4 exf4 Nf3 g5 Bc4 g4 O-O gxf3 Qxf3 Qf6 e5 Qxe5 d3 Bh6 Nc3 Ne7 Bd2 Nbc6' },
    { name: 'Bishop\'s Gambit', w: 2, s: 1, m: 'e4 e5 f4 exf4 Bc4 Nf6 Nc3 c6 Bb3 d5 exd5 cxd5 d4 Bd6 Nge2 O-O O-O g5' }
  ]},
  { id: 'qg', name: 'Queen\'s Gambit', eco: 'D06', base: 'd4 d5 c4', lines: [
    { name: 'Declined, Orthodox', w: 3, m: 'd4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 Nbd7 Rc1 c6 Bd3 dxc4 Bxc4 Nd5 Bxe7 Qxe7 O-O Nxc3 Rxc3 e5' },
    { name: 'Declined, Exchange', w: 1, m: 'd4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 Be7 e3 c6 Bd3 Nbd7 Qc2 O-O Nge2 Re8' },
    { name: 'Accepted', w: 2, m: 'd4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5 Qxd1 Rxd1 Bxc5' },
    { name: 'Slav Defense', w: 2, m: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4 O-O O-O Qe2 Nbd7' },
    { name: 'Semi-Slav, Meran', w: 1, m: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 e3 Nbd7 Bd3 dxc4 Bxc4 b5 Bd3 Bb7 O-O a6' },
    { name: 'Albin Countergambit', w: 2, s: 1, m: 'd4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Bg4 Bg2 Qd7 O-O O-O-O' },
    { name: 'Accepted, Central 3.e4', w: 2, s: 1, m: 'd4 d5 c4 dxc4 e4 e5 Nf3 exd4 Bxc4 Bb4+ Nbd2 Nc6 O-O Nf6 e5 Nd5 Nb3' },
    { name: 'Semi-Slav, Marshall Gambit', w: 2, s: 1, m: 'd4 d5 c4 c6 Nc3 e6 e4 dxe4 Nxe4 Bb4+ Bd2 Qxd4 Bxb4 Qxe4+ Be2 Na6 Bd6 b6 Nf3' },
    { name: 'Semi-Slav, Botvinnik', w: 2, s: 1, m: 'd4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 dxc4 e4 b5 e5 h6 Bh4 g5 Nxg5 hxg5 Bxg5 Nbd7 exf6 Bb7 g3 c5 d5' },
    { name: 'Tarrasch Defense', w: 2, s: 1, m: 'd4 d5 c4 e6 Nc3 c5 cxd5 exd5 Nf3 Nc6 g3 Nf6 Bg2 Be7 O-O O-O Bg5 cxd4 Nxd4 h6 Be3 Re8' }
  ]},
  { id: 'london', name: 'London System', eco: 'D02', base: 'd4', whiteOnly: true, lines: [
    { name: 'vs 1...d5, 2...Nf6', w: 3, m: 'd4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 e6 Ngf3 Bd6 Bg3 O-O Bd3 b6 Ne5 Bb7' },
    { name: 'vs King’s Indian setup', w: 2, m: 'd4 Nf6 Bf4 g6 e3 Bg7 Nf3 O-O Be2 d6 h3 c5 c3 b6 O-O Bb7' },
    { name: 'vs 1...Nf6 2...e6', w: 2, m: 'd4 Nf6 Bf4 e6 e3 c5 Nd2 Nc6 c3 d5 Ngf3 Bd6 Bg3 O-O Bd3' },
    { name: 'vs early ...Qb6', w: 1, m: 'd4 d5 Bf4 c5 e3 Nc6 c3 Qb6 Qb3 c4 Qc2 Bf5 Qc1 e6 Nd2 Nf6 Ngf3' },
    { name: 'vs 2...c5 3...Qb6, Nc3 gambit', w: 2, s: 1, m: 'd4 d5 Bf4 c5 e3 Qb6 Nc3 Qxb2 Nb5 Na6 Rb1 Qxa2 Nf3 cxd4 exd4 Nf6 Bd3' },
    { name: 'Ne5 kingside setup', w: 2, s: 1, m: 'd4 d5 Bf4 Nf6 e3 e6 Nd2 c5 c3 Nc6 Ngf3 Bd6 Bg3 O-O Bd3 b6 Ne5 Bb7' }
  ]},
  { id: 'kid', name: 'King\'s Indian Defense', eco: 'E60', base: 'd4 Nf6 c4 g6', lines: [
    { name: 'Classical, Mar del Plata', w: 3, s: 1, m: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 Ne1 Nd7 Be3 f5 f3 f4 Bf2 g5' },
    { name: 'Fianchetto Variation', w: 2, m: 'd4 Nf6 c4 g6 Nf3 Bg7 g3 O-O Bg2 d6 O-O Nbd7 Nc3 e5 e4 c6 h3 Qb6' },
    { name: 'Sämisch', w: 1, m: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f3 O-O Be3 c5 Nge2 Nc6 d5 Ne5 Ng3 e6 Be2 exd5 cxd5 a6' },
    { name: 'Four Pawns Attack', w: 2, s: 1, m: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 f4 O-O Nf3 c5 d5 e6 Be2 exd5 cxd5 Bg4 O-O Nbd7' },
    { name: 'Bayonet Attack', w: 2, s: 1, m: 'd4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6 d5 Ne7 b4 Nh5 Re1 f5 Ng5 Nf6 Bf3 c6' }
  ]},
  { id: 'nimzo', name: 'Nimzo-Indian Defense', eco: 'E20', base: 'd4 Nf6 c4 e6 Nc3 Bb4', lines: [
    { name: 'Rubinstein, 4.e3', w: 3, m: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6 a3 Bxc3 bxc3 dxc4 Bxc4 Qc7' },
    { name: 'Classical, 4.Qc2', w: 2, m: 'd4 Nf6 c4 e6 Nc3 Bb4 Qc2 O-O a3 Bxc3+ Qxc3 b6 Bg5 Bb7 f3 h6 Bh4 d5 e3 Nbd7' },
    { name: 'Sämisch, 4.a3', w: 1, m: 'd4 Nf6 c4 e6 Nc3 Bb4 a3 Bxc3+ bxc3 c5 f3 d5 cxd5 Nxd5 dxc5 f5' },
    { name: 'Leningrad, 4.Bg5', w: 2, s: 1, m: 'd4 Nf6 c4 e6 Nc3 Bb4 Bg5 h6 Bh4 c5 d5 d6 e3 Bxc3+ bxc3 e5' },
    { name: 'Hübner Variation', w: 2, s: 1, m: 'd4 Nf6 c4 e6 Nc3 Bb4 e3 c5 Bd3 Nc6 Nf3 Bxc3+ bxc3 d6 e4 e5 d5 Ne7 Nh4 h6 f4 Ng6' }
  ]},
  { id: 'grunfeld', name: 'Grünfeld Defense', eco: 'D80', base: 'd4 Nf6 c4 g6 Nc3 d5', lines: [
    { name: 'Exchange, Rb1', w: 2, s: 1, m: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Nf3 c5 Rb1 O-O Be2 cxd4 cxd4 Qa5+ Bd2 Qxa2 O-O' },
    { name: 'Exchange, Bc4', w: 2, m: 'd4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 c5 Ne2 Nc6 Be3 O-O O-O cxd4 cxd4 Bg4 f3 Na5' },
    { name: 'Russian System', w: 1, m: 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Qb3 dxc4 Qxc4 O-O e4 Bg4 Be3 Nfd7' },
    { name: '5.Bf4, ...c5 gambit', w: 2, s: 1, m: 'd4 Nf6 c4 g6 Nc3 d5 Bf4 Bg7 e3 c5 dxc5 Qa5 Rc1 dxc4 Bxc4 O-O Nf3 Qxc5 Bb3 Nc6 O-O Qa5' },
    { name: 'Three Knights, 5.Bg5', w: 2, s: 1, m: 'd4 Nf6 c4 g6 Nc3 d5 Nf3 Bg7 Bg5 Ne4 cxd5 Nxg5 Nxg5 e6 Nf3 exd5' }
  ]},
  { id: 'dutch', name: 'Dutch Defense', eco: 'A80', base: 'd4 f5', lines: [
    { name: 'Classical', w: 2, m: 'd4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6 Nc3 Qe8' },
    { name: 'Leningrad', w: 2, m: 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8 d5 Na6' },
    { name: 'Staunton Gambit', w: 2, s: 1, m: 'd4 f5 e4 fxe4 Nc3 Nf6 Bg5 Nc6 d5 Ne5 Qd4 Nf7' },
    { name: 'Leningrad, ...e5 break', w: 2, s: 1, m: 'd4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 Qe8 d5 e5 dxe6 Bxe6 Qd3 Na6' },
    { name: '2.Bg5 attack', w: 2, s: 1, m: 'd4 f5 Bg5 h6 Bh4 g5 e3 Nf6 Bg3 d6 h4 g4 Ne2' }
  ]},
  { id: 'english', name: 'English Opening', eco: 'A10', base: 'c4', lines: [
    { name: 'Reversed Sicilian', w: 3, m: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O a3 Be6' },
    { name: 'Symmetrical', w: 2, m: 'c4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 Nf3 e6 O-O Nge7 d3 O-O Bd2 d5' },
    { name: 'vs King’s Indian setup', w: 2, m: 'c4 Nf6 Nc3 g6 g3 Bg7 Bg2 O-O e4 d6 Nge2 e5 O-O c6 d3' },
    { name: 'Mikenas-Carls', w: 2, s: 1, m: 'c4 Nf6 Nc3 e6 e4 d5 e5 d4 exf6 dxc3 bxc3 Qxf6 d4 c5 Nf3 h6' },
    { name: 'Nimzo-English, 4.e4', w: 2, s: 1, m: 'c4 e5 Nc3 Nf6 Nf3 Nc6 e4 Bb4 d3 d6 g3 Bg4 Bg2 Nd4' },
    { name: 'Bremen, ...Bb4 and ...d5', w: 2, s: 1, m: 'c4 e5 Nc3 Nf6 g3 Bb4 Bg2 O-O e4 Bxc3 bxc3 c6 Ne2 d5 cxd5 cxd5 exd5 Nxd5 O-O Nc6' }
  ]}
];
