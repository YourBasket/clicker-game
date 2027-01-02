/* =====================================================================
   THEME SONGS: one for each form of Dawn, plus Temu Dawn's fight song.
   They are original tunes that the game plays by itself, so there are no
   music files. The song changes when Dawn changes form.

   Each line of notes is one bar of 8 steps. A note is a letter, an optional
   # or b, and an octave number (C5 is the C above middle C).
   "." = silence, "-" = keep holding the note before it.
   Drums: k = kick, s = snare, h = hi-hat, . = nothing.
   Sounds for "lead" and "bass": "square", "triangle", "sine" or "sawtooth".

   To use a music file instead, put it in a "music" folder and add
   file: "music/my-song.mp3" to that song. Only use music you're allowed to share.
   ===================================================================== */
GAME.songs = {
  "Normal Dawn": {
    tempo: 112, lead: "square", bass: "triangle",
    notes: [
      "C5 . E5 G5 . E5 D5 C5", "D5 - . E5 F5 - E5 D5", "E5 . G5 C6 . B5 A5 G5", "A5 - - G5 - - . .",
      "F5 . A5 C6 . A5 G5 F5", "E5 - . G5 E5 - D5 C5", "D5 . F5 A5 . G5 F5 D5", "C5 - - - . . G4 .",
    ],
    bassNotes: [
      "C3 . C3 . G2 . G2 .", "G2 . G2 . D3 . D3 .", "A2 . A2 . E3 . E3 .", "F2 . F2 . C3 . C3 .",
      "F2 . F2 . C3 . C3 .", "C3 . C3 . G2 . G2 .", "G2 . G2 . D3 . D3 .", "C3 . C3 . G2 . C3 .",
    ],
    drums: ["khshkhsh"],
  },

  "Kid Dawn": {
    tempo: 150, lead: "triangle", bass: "square",
    notes: [
      "G5 G5 A5 B5 . G5 B5 .", "D6 . B5 . G5 . . .", "C6 C6 B5 A5 . B5 A5 .", "G5 . E5 . D5 . . .",
      "E5 E5 F#5 G5 . A5 B5 .", "C6 . A5 . F#5 . . .", "G5 A5 B5 C6 D6 . B5 .", "G5 . . . . . . .",
    ],
    bassNotes: [
      "G2 . D3 . G2 . D3 .", "G2 . D3 . G2 . B2 .", "C3 . G2 . C3 . G2 .", "G2 . D3 . G2 . . .",
      "C3 . G2 . C3 . E3 .", "D3 . A2 . D3 . D3 .", "G2 . D3 . G2 . D3 .", "G2 . D3 . G2 . . .",
    ],
    drums: ["k.hsk.hs"],
  },

  "Old Dawn": {
    tempo: 76, lead: "sine", bass: "sine",
    notes: [
      "A4 - - C5 - - A4 -", "G4 - - - F4 - - -", "A4 - - C5 - - F5 -", "E5 - - - - - . .",
      "D5 - - C5 - - Bb4 -", "A4 - - G4 - - F4 -", "G4 - - A4 - - G4 -", "F4 - - - - - . .",
    ],
    bassNotes: [
      "F2 - - - C3 - - -", "C3 - - - G2 - - -", "F2 - - - A2 - - -", "C3 - - - G2 - - -",
      "Bb2 - - - F2 - - -", "F2 - - - C3 - - -", "C3 - - - G2 - - -", "F2 - - - - - - -",
    ],
    drums: ["h...h..."],
  },

  "Man Dawn": {
    tempo: 124, lead: "sawtooth", bass: "square",
    notes: [
      "E4 . E4 G4 . A4 . B4", ". B4 A4 G4 E4 - . .", "D4 . D4 F#4 . G4 . A4", ". A4 G4 F#4 D4 - . .",
      "E4 . G4 B4 . D5 . B4", "C5 - B4 A4 G4 - . .", "F#4 . A4 B4 . A4 G4 F#4", "E4 - - - . . . .",
    ],
    bassNotes: [
      "E2 E2 . E2 E2 . E2 .", "E2 E2 . E2 G2 . G2 .", "D2 D2 . D2 D2 . D2 .", "D2 D2 . D2 F#2 . F#2 .",
      "E2 E2 . E2 E2 . E2 .", "C2 C2 . C2 C2 . C2 .", "D2 D2 . D2 D2 . D2 .", "E2 E2 . E2 B1 . B1 .",
    ],
    drums: ["khskkhsh"],
  },

  "Dawnsenberg": {
    tempo: 92, lead: "triangle", bass: "sawtooth",
    notes: [
      "D4 . . F4 . . A4 .", "G4 - F4 E4 - . . .", "D4 . . F4 . . C5 .", "A4 - - - . . . .",
      "Bb4 . . A4 . . G4 .", "F4 - E4 F4 - . . .", "E4 . . D4 . . C#4 .", "D4 - - - . . . .",
    ],
    bassNotes: [
      "D2 . . D2 . A1 . .", "D2 . . D2 . A1 . .", "D2 . . D2 . C2 . .", "F2 . . F2 . A1 . .",
      "Bb1 . . Bb1 . F2 . .", "D2 . . D2 . A1 . .", "A1 . . A1 . E2 . .", "D2 . . D2 . A1 . .",
    ],
    drums: ["k..hs..h"],
  },

  "Dawnku": {
    tempo: 144, lead: "sawtooth", bass: "square",
    notes: [
      "B4 . B4 D5 . F#5 . E5", "D5 - C#5 - B4 . A4 .", "B4 . B4 D5 . F#5 . A5", "G5 - - - F#5 . . .",
      "E5 . E5 G5 . B5 . A5", "G5 - F#5 - E5 . D5 .", "C#5 . D5 E5 . F#5 . A5", "B5 - - - B4 . . .",
    ],
    bassNotes: [
      "B1 B2 B1 B2 B1 B2 B1 B2", "G1 G2 G1 G2 G1 G2 G1 G2", "B1 B2 B1 B2 B1 B2 B1 B2", "D2 D3 D2 D3 D2 D3 D2 D3",
      "E2 E3 E2 E3 E2 E3 E2 E3", "G1 G2 G1 G2 G1 G2 G1 G2", "F#1 F#2 F#1 F#2 F#1 F#2 F#1 F#2", "B1 B2 B1 B2 B1 . . .",
    ],
    drums: ["khskkhsk"],
  },

  "Dawnos": {
    tempo: 96, lead: "sawtooth", bass: "square",
    notes: [
      "D4 - - F4 E4 - D4 -", "C#4 - - - A3 - - -", "D4 - - F4 G4 - A4 -", "Bb4 - A4 - G4 - - -",
      "F4 - - G4 A4 - D5 -", "C5 - Bb4 - A4 - - -", "G4 - F4 - E4 - C#4 -", "D4 - - - - - . .",
    ],
    bassNotes: [
      "D2 . D2 . D2 . D2 .", "A1 . A1 . A1 . A1 .", "Bb1 . Bb1 . Bb1 . Bb1 .", "G1 . G1 . A1 . A1 .",
      "D2 . D2 . D2 . D2 .", "F1 . F1 . F1 . F1 .", "G1 . G1 . A1 . A1 .", "D2 . D2 . D2 . . .",
    ],
    drums: ["k..sk.s.", "k..sk.ss"],
  },

  // Dawnos rises from the dust: slow, heavy and huge.
  "Dawnos Rises": {
    tempo: 80, lead: "sawtooth", bass: "sawtooth",
    notes: [
      "D3 - - - - - A3 -", "Bb3 - - - A3 - G3 -", "F3 - - - E3 - - -", "D3 - - - - - . .",
      "D4 - - - F4 - E4 -", "D4 - C#4 - D4 - E4 -", "F4 - - - G4 - A4 -", "D4 - - - - - . .",
    ],
    bassNotes: [
      "D2 . . . D2 . D2 .", "Bb1 . . . Bb1 . Bb1 .", "G1 . . . A1 . A1 .", "D2 . . . D2 . . .",
      "D2 . . . D2 . D2 .", "Bb1 . . . Bb1 . Bb1 .", "G1 . . . A1 . A1 .", "D2 . . . D2 . . .",
    ],
    drums: ["k...k.s.", "k.k.k.s.", "k...k.s.", "k.kkskss"],
  },

  // ---- DAWNOS RETURNS (Verse 2, the end of The Adawngers) ----
  // Her fight: an epic, driving D minor march with a chord pad and a running arpeggio under the melody.
  "Dawnos Returns": {
    tempo: 150, lead: "sawtooth", bass: "square", arpWave: "triangle",
    notes: [
      "D5 - - A4 D5 F5 E5 D5", "F5 - - E5 D5 - C5 -", "D5 - Bb4 - G4 - A4 Bb4", "A4 - - - C#5 - E5 -",
      "D5 - - A4 D5 F5 G5 A5", "Bb5 - A5 - G5 - F5 -", "E5 - G5 - C6 - Bb5 A5", "A5 - - - - - . .",
      "D6 - C6 - A5 - F5 -", "Bb5 - A5 G5 F5 - D5 -", "G5 - F5 - E5 - D5 E5", "C#5 - E5 - A5 - G5 E5",
      "F5 - E5 F5 G5 - A5 -", "Bb5 - - A5 G5 - F5 G5", "A5 - G5 F5 E5 - C#5 E5", "D5 - - - D4 - . .",
    ],
    bassNotes: [
      "D2 D3 D2 D3 D2 D3 D2 D3", "Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2", "G1 G2 G1 G2 G1 G2 G1 G2", "A1 A2 A1 A2 A1 A2 C#2 E2",
      "D2 D3 D2 D3 D2 D3 D2 D3", "Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2", "C2 C3 C2 C3 C2 C3 C2 C3", "A1 A2 A1 A2 A1 A2 A1 A2",
      "D2 D3 D2 D3 D2 D3 D2 D3", "Bb1 Bb2 Bb1 Bb2 Bb1 Bb2 Bb1 Bb2", "G1 G2 G1 G2 C2 C3 C2 C3", "A1 A2 A1 A2 A1 A2 A1 A2",
      "D2 D3 D2 D3 F2 F3 F2 F3", "G1 G2 G1 G2 G1 G2 G1 G2", "A1 A2 A1 A2 A1 A2 C#2 E2", "D2 D3 D2 D3 D2 . . .",
    ],
    arp: [
      "D4 F4 A4 D5 A4 F4 D4 F4", "Bb3 D4 F4 Bb4 F4 D4 Bb3 D4", "G3 Bb3 D4 G4 D4 Bb3 G3 Bb3", "A3 C#4 E4 A4 E4 C#4 A3 C#4",
      "D4 F4 A4 D5 A4 F4 D4 F4", "Bb3 D4 F4 Bb4 F4 D4 Bb3 D4", "C4 E4 G4 C5 G4 E4 C4 E4", "A3 C#4 E4 A4 E4 C#4 A3 C#4",
      "D4 F4 A4 D5 A4 F4 D4 F4", "Bb3 D4 F4 Bb4 F4 D4 Bb3 D4", "G3 Bb3 D4 G4 C4 E4 G4 C5", "A3 C#4 E4 A4 E4 C#4 A3 C#4",
      "D4 F4 A4 D5 F4 A4 C5 F5", "G3 Bb3 D4 G4 D4 Bb3 G3 Bb3", "A3 C#4 E4 A4 E4 C#4 A3 C#4", "D4 F4 A4 D5 . . . .",
    ],
    pad: ["D3 F3 A3", "Bb2 D3 F3", "G2 Bb2 D3", "A2 C#3 E3", "D3 F3 A3", "Bb2 D3 F3", "C3 E3 G3", "A2 C#3 E3",
          "D3 F3 A3", "Bb2 D3 F3", "G2 Bb2 D3", "A2 C#3 E3", "F2 A2 C3", "G2 Bb2 D3", "A2 C#3 E3", "D3 F3 A3"],
    drums: ["c.hsk.hs", "kkhsk.hs", "k.hskkhs", "kkhsktts", "k.hsk.hs", "kkhsk.hs", "k.hskkhs", "kssskttc"],
  },
  // When she's below 30% and the Dawnverse is breaking: faster, higher and darker (a flat second for menace), toms everywhere.
  "Dawnos Unleashed": {
    tempo: 170, lead: "sawtooth", bass: "sawtooth", arpWave: "square",
    notes: [
      "A5 - D6 - C6 A5 G5 A5", "Bb5 - - G5 Eb5 - D5 -", "F5 - A5 - D6 - E6 F6", "E6 - D6 C6 G5 - E5 -",
      "F5 - Bb5 - D6 - C6 Bb5", "A5 - - C#6 E6 - A5 -", "G5 - Bb5 D6 G6 - F6 E6", "C#6 - - - A5 - E5 -",
      "D6 D6 C6 A5 D6 D6 F6 E6", "Eb6 - D6 - Bb5 - G5 -", "A5 A5 G5 F5 A5 A5 C6 Bb5", "G5 - E5 - C5 - E5 G5",
      "Bb5 - A5 - F5 - D5 F5", "E5 - A5 - C#6 - E6 -", "D6 C6 Bb5 A5 G5 F5 E5 C#5", "D5 - - - D6 - . .",
    ],
    bassNotes: [
      "D2 D2 D3 D2 D2 D3 D2 D3", "Eb2 Eb2 Eb3 Eb2 Eb2 Eb3 Eb2 Eb3", "D2 D2 D3 D2 D2 D3 D2 D3", "C2 C2 C3 C2 C2 C3 C2 C3",
      "Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2", "A1 A1 A2 A1 A1 A2 A1 A2", "G1 G1 G2 G1 G1 G2 G1 G2", "A1 A1 A2 A1 A1 A2 C#2 E2",
      "D2 D2 D3 D2 D2 D3 D2 D3", "Eb2 Eb2 Eb3 Eb2 Eb2 Eb3 Eb2 Eb3", "F2 F2 F3 F2 F2 F3 F2 F3", "C2 C2 C3 C2 C2 C3 C2 C3",
      "Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2", "A1 A1 A2 A1 A1 A2 A1 A2", "G1 G1 G2 G1 A1 A1 A2 A1", "D2 D2 D3 D2 D2 . . .",
    ],
    arp: [
      "D5 A4 F4 A4 D5 A4 F4 A4", "Eb5 Bb4 G4 Bb4 Eb5 Bb4 G4 Bb4", "D5 A4 F4 A4 D5 A4 F4 A4", "C5 G4 E4 G4 C5 G4 E4 G4",
      "Bb4 F4 D4 F4 Bb4 F4 D4 F4", "A4 E4 C#4 E4 A4 E4 C#4 E4", "G4 D4 Bb3 D4 G4 D4 Bb3 D4", "A4 E4 C#4 E4 A4 E4 C#4 E4",
      "D5 A4 F4 A4 D5 A4 F4 A4", "Eb5 Bb4 G4 Bb4 Eb5 Bb4 G4 Bb4", "F5 C5 A4 C5 F5 C5 A4 C5", "C5 G4 E4 G4 C5 G4 E4 G4",
      "Bb4 F4 D4 F4 Bb4 F4 D4 F4", "A4 E4 C#4 E4 A4 E4 C#4 E4", "G4 D4 Bb3 D4 A4 E4 C#4 E4", "D5 A4 F4 A4 D5 . . .",
    ],
    pad: ["D3 F3 A3", "Eb3 G3 Bb3", "D3 F3 A3", "C3 E3 G3", "Bb2 D3 F3", "A2 C#3 E3", "G2 Bb2 D3", "A2 C#3 E3",
          "D3 F3 A3", "Eb3 G3 Bb3", "F3 A3 C4", "C3 E3 G3", "Bb2 D3 F3", "A2 C#3 E3", "G2 Bb2 D3", "D3 F3 A3"],
    drums: ["chskkhsk", "khskkhst", "khskkhsk", "khsktttt", "chskkhsk", "khskkhst", "khskkhsk", "kssstttc"],
  },

  // ---- David Store soundtracks ----
  // David's Theme: bright and heroic.
  "David's Theme": {
    tempo: 120, lead: "sawtooth", bass: "triangle",
    notes: [
      "C4 - E4 - G4 - C5 -", "B4 - A4 - G4 - - -", "A4 - F4 - A4 - C5 -", "D5 - - - C5 - B4 -",
      "C5 - B4 - A4 - G4 -", "F4 - E4 - D4 - E4 -", "F4 - A4 - G4 - B4 -", "C5 - - - . . . .",
    ],
    bassNotes: [
      "C2 . C2 . G1 . G1 .", "G1 . G1 . D2 . D2 .", "F1 . F1 . C2 . C2 .", "G1 . G1 . G1 . B1 .",
      "A1 . A1 . E2 . E2 .", "F1 . F1 . C2 . C2 .", "F1 . F1 . G1 . G1 .", "C2 . G1 . C2 . . .",
    ],
    drums: ["k.h.s.h.", "k.h.s.hk", "k.h.s.h.", "k.kss.ss"],
  },
  // Multiverse Groove: funky and bouncy.
  "Multiverse Groove": {
    tempo: 116, lead: "square", bass: "sawtooth",
    notes: [
      "A4 . C5 A4 . G4 . E4", "G4 - A4 . . . . .", "A4 . C5 A4 . D5 . C5", "E5 - D5 . C5 . A4 .",
      "F4 . A4 F4 . G4 . A4", "G4 - E4 . . . . .", "A4 . E5 . D5 C5 . A4", "C5 - A4 - . . . .",
    ],
    bassNotes: [
      "A1 . A2 . A1 A1 . G1", "G1 . G2 . E1 . G1 .", "A1 . A2 . A1 A1 . C2", "C2 . E2 . D2 . E2 .",
      "F1 . F2 . F1 F1 . G1", "G1 . G2 . E1 . G1 .", "A1 . A2 . A1 . C2 .", "E1 . E2 . A1 . . .",
    ],
    drums: ["k.hsh.kh", "k.hsh.sh", "k.hskhkh", "kkhsh.ss"],
  },
  // Dust Storm: fast and driving.
  "Dust Storm": {
    tempo: 168, lead: "sawtooth", bass: "square",
    notes: [
      "E4 E4 G4 E4 B4 E4 A4 G4", "F#4 E4 D4 E4 F#4 - G4 -", "E4 E4 G4 E4 B4 E4 C5 B4", "A4 G4 F#4 G4 A4 - B4 -",
      "C5 B4 A4 B4 C5 - E5 -", "D5 C5 B4 C5 D5 - B4 -", "E5 D5 C5 B4 A4 G4 F#4 G4", "E4 - B3 - E4 - . .",
    ],
    bassNotes: [
      "E2 . E2 . E2 . D2 .", "D2 . D2 . D2 . B1 .", "E2 . E2 . E2 . C2 .", "D2 . D2 . D2 . B1 .",
      "C2 . C2 . C2 . D2 .", "D2 . D2 . G1 . G1 .", "C2 . C2 . D2 . B1 .", "E2 . B1 . E2 . . .",
    ],
    drums: ["kshskshs", "kshskhss", "kshskshs", "kkskskss"],
  },

  // The Dawnos battle: fast and intense, with a driving bass and a pounding beat.
  "Dawnos Battle": {
    tempo: 176, lead: "square", bass: "sawtooth",
    notes: [
      "D5 D5 . D5 F5 . E5 D5", "C#5 . A4 . C#5 D5 E5 .", "D5 D5 . D5 F5 . G5 A5", "Bb5 . A5 . G5 . F5 E5",
      "F5 F5 . F5 A5 . G5 F5", "E5 . C#5 . E5 F5 G5 .", "A5 . G5 F5 E5 . C#5 .", "D5 - - - D4 . A4 .",
    ],
    bassNotes: [
      "D2 D2 D3 D2 D2 D3 D2 D3", "A1 A1 A2 A1 A1 A2 A1 A2", "Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2", "G1 G1 G2 G1 A1 A1 A2 A1",
      "F1 F1 F2 F1 F1 F2 F1 F2", "A1 A1 A2 A1 A1 A2 A1 A2", "Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1", "D2 D2 D3 D2 D2 D3 D2 D3",
    ],
    drums: ["kkshkksh", "kkshkkss"],
  },

  "Soldier Dawn": {
    tempo: 184, lead: "sawtooth", bass: "square",
    notes: [
      "E5 . E5 G5 . E5 B5 .", "A5 G5 F#5 . E5 . D5 E5", "E5 . E5 G5 . A5 B5 .", "C6 . B5 A5 B5 - - .",
      "G5 . G5 A5 . G5 F#5 .", "E5 . D5 E5 F#5 . B4 .", "E5 G5 B5 E6 D6 B5 A5 F#5", "E5 - - - E4 . B4 .",
    ],
    bassNotes: [
      "E2 E2 E3 E2 E2 E3 E2 E3", "D2 D2 D3 D2 D2 D3 D2 D3", "C2 C2 C3 C2 C2 C3 C2 C3", "B1 B1 B2 B1 B1 B2 B1 B2",
      "E2 E2 E3 E2 E2 E3 E2 E3", "C2 C2 C3 C2 D2 D2 D3 D2", "C2 C2 C3 C2 B1 B1 B2 B1", "E2 E2 E3 E2 E2 E3 E2 E3",
    ],
    drums: ["kkskkhsk", "kkskksss"],
  },

  // Dawncraft (Verse 2, stage 1): slow, soft and dreamy, like a quiet morning in a blocky world
  "Dawncraft": {
    tempo: 76, lead: "sine", bass: "triangle",
    notes: [
      "E5 . . G5 . . D5 .", "C5 - - - . . . .", "A4 . C5 . E5 . D5 .", "B4 - - - . . G4 .",
      "C5 . E5 . G5 . A5 .", "G5 - . E5 . . D5 .", "E5 . D5 . C5 . B4 .", "C5 - - - . . . .",
      "A5 . . G5 . . E5 .", "F5 - - - . . . .", "D5 . F5 . A5 . G5 .", "E5 - - - . . C5 .",
      "F5 . E5 . D5 . C5 .", "D5 - . G4 . . B4 .", "C5 . . E5 . . G5 .", "C6 - - - . . . .",
    ],
    bassNotes: [
      "C3 . G3 . C4 . G3 .", "A2 . E3 . A3 . E3 .", "F2 . C3 . F3 . C3 .", "G2 . D3 . G3 . D3 .",
      "C3 . G3 . C4 . G3 .", "E2 . B2 . E3 . B2 .", "F2 . C3 . G2 . D3 .", "C3 . G3 . C4 . . .",
      "F2 . C3 . F3 . C3 .", "D2 . A2 . D3 . A2 .", "G2 . D3 . G3 . D3 .", "C3 . G3 . C4 . G3 .",
      "F2 . C3 . F3 . C3 .", "G2 . D3 . G3 . D3 .", "A2 . E3 . F2 . C3 .", "C3 . G3 . C3 . . .",
    ],
    drums: ["........"],
  },
  // the Ender Dragdawn's fight: fast, dark and big
  "Ender Dragdawn": {
    tempo: 176, lead: "sawtooth", bass: "square",
    notes: [
      "D5 . D5 F5 . D5 A5 .", "G5 F5 E5 . D5 . C5 D5", "D5 . D5 F5 . G5 A5 .", "Bb5 . A5 G5 A5 - - .",
      "F5 . F5 G5 . F5 E5 .", "D5 . C5 D5 E5 . A4 .", "D5 F5 A5 D6 C6 A5 G5 E5", "D5 - - - D4 . A4 .",
      "A5 . A5 Bb5 . A5 G5 .", "F5 . E5 F5 G5 . E5 .", "D5 . F5 . A5 . D6 .", "C#6 - - - A5 - - .",
      "Bb5 A5 G5 F5 E5 F5 G5 A5", "Bb5 . A5 . G5 . F5 .", "E5 F5 G5 A5 Bb5 A5 G5 E5", "D5 - - - . . . .",
    ],
    bassNotes: [
      "D2 D2 D3 D2 D2 D3 D2 D3", "C2 C2 C3 C2 C2 C3 C2 C3", "Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2", "A1 A1 A2 A1 A1 A2 A1 A2",
      "D2 D2 D3 D2 D2 D3 D2 D3", "Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2", "Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1", "D2 D2 D3 D2 D2 D3 D2 D3",
      "F2 F2 F3 F2 F2 F3 F2 F3", "C2 C2 C3 C2 C2 C3 C2 C3", "D2 D2 D3 D2 D2 D3 D2 D3", "A1 A1 A2 A1 A1 A2 A1 A2",
      "G1 G1 G2 G1 G1 G2 G1 G2", "Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb2", "A1 A1 A2 A1 A1 A2 A1 A2", "D2 D2 D3 D2 D2 D3 D2 D3",
    ],
    drums: ["kkskkhsk", "kkskksss", "kkskkhsk", "kskskkss"],
  },

  // The Dawnhogs (Verse 2, stage 2): bright, bouncy and fast, like running through green hills
  "Dawn Hill Zone": {
    tempo: 152, lead: "square", bass: "triangle",
    notes: [
      "G5 . E5 G5 . C6 . B5", "A5 - G5 . E5 . D5 .", "E5 . C5 E5 . G5 . A5", "G5 - - - . . . .",
      "F5 . A5 C6 . A5 . G5", "E5 . G5 E5 . C5 . D5", "E5 F5 G5 A5 . G5 . E5", "D5 - - - . . G4 .",
      "G5 . E5 G5 . C6 . D6", "E6 - D6 . C6 . A5 .", "B5 . G5 B5 . D6 . C6", "B5 - A5 - G5 - . .",
      "A5 . C6 A5 . F5 . A5", "G5 . E5 G5 . C5 . E5", "D5 E5 F5 G5 A5 B5 C6 D6", "C6 - - - . . . .",
    ],
    bassNotes: [
      "C3 . C4 . C3 . C4 .", "F2 . F3 . F2 . F3 .", "A2 . A3 . A2 . A3 .", "G2 . G3 . G2 . G3 .",
      "F2 . F3 . F2 . F3 .", "C3 . C4 . C3 . C4 .", "A2 . A3 . F2 . F3 .", "G2 . G3 . G2 . B2 .",
      "C3 . C4 . C3 . C4 .", "A2 . A3 . A2 . A3 .", "G2 . G3 . G2 . G3 .", "E2 . E3 . E2 . E3 .",
      "F2 . F3 . F2 . F3 .", "C3 . C4 . C3 . C4 .", "G2 . G3 . G2 . G3 .", "C3 . G2 . C3 . . .",
    ],
    drums: ["k.hsk.hs", "k.hskkhs"],
  },
  // Dr. Egg Dawn: a big, villainous march
  "Dr. Egg Dawn": {
    tempo: 164, lead: "sawtooth", bass: "square",
    notes: [
      "C5 . C5 Eb5 . C5 G5 .", "F5 . Eb5 . D5 . Eb5 .", "C5 . C5 Eb5 . G5 Ab5 .", "G5 - - - F5 - Eb5 -",
      "Ab5 . Ab5 G5 . F5 Eb5 .", "D5 . Eb5 F5 . G5 . .", "C5 Eb5 G5 C6 B5 G5 F5 D5", "C5 - - - G4 . B4 .",
      "Eb5 . Eb5 F5 . Eb5 D5 .", "C5 . D5 Eb5 F5 . D5 .", "G5 . G5 Ab5 . G5 F5 .", "Eb5 - - - D5 - - .",
      "Ab5 G5 F5 Eb5 D5 Eb5 F5 G5", "Ab5 . G5 . F5 . Eb5 .", "D5 Eb5 F5 G5 Ab5 G5 F5 D5", "C5 - - - . . . .",
    ],
    bassNotes: [
      "C2 C3 C2 C3 C2 C3 C2 C3", "Ab1 Ab2 Ab1 Ab2 Ab1 Ab2 Ab1 Ab2", "C2 C3 C2 C3 C2 C3 C2 C3", "G1 G2 G1 G2 G1 G2 B1 B2",
      "Ab1 Ab2 Ab1 Ab2 F1 F2 F1 F2", "G1 G2 G1 G2 G1 G2 G1 G2", "C2 C3 C2 C3 Ab1 Ab2 G1 G2", "C2 C3 C2 C3 G1 G2 B1 B2",
      "Eb2 Eb3 Eb2 Eb3 Eb2 Eb3 Eb2 Eb3", "Ab1 Ab2 Ab1 Ab2 Bb1 Bb2 Bb1 Bb2", "Eb2 Eb3 Eb2 Eb3 C2 C3 C2 C3", "G1 G2 G1 G2 G1 G2 G1 G2",
      "Ab1 Ab2 Ab1 Ab2 Ab1 Ab2 Ab1 Ab2", "F1 F2 F1 F2 F1 F2 F1 F2", "G1 G2 G1 G2 G1 G2 G1 G2", "C2 C3 C2 C3 C2 . . .",
    ],
    drums: ["k.skk.s.", "k.skk.sh"],
  },

  "Temu Dawn": {
    tempo: 168, lead: "square", bass: "sawtooth",
    notes: [
      "A4 C5 E5 A5 G5 E5 C5 E5", "F5 E5 D5 C5 B4 C5 D5 B4", "A4 C5 E5 A5 B5 A5 G5 E5", "F5 - E5 - D5 - E5 -",
      "A5 . A5 G5 . G5 F5 .", "E5 . E5 D5 . D5 C5 .", "B4 C5 D5 E5 F5 G5 G#5 B5", "A5 - - - A4 . . .",
    ],
    bassNotes: [
      "A2 A3 A2 A3 A2 A3 A2 A3", "F2 F3 F2 F3 F2 F3 F2 F3", "A2 A3 A2 A3 A2 A3 A2 A3", "F2 F3 F2 F3 E2 E3 E2 E3",
      "A2 A3 A2 A3 A2 A3 A2 A3", "C3 C4 C3 C4 C3 C4 C3 C4", "E2 E3 E2 E3 E2 E3 E2 E3", "A2 A3 A2 A3 A2 . . .",
    ],
    drums: ["khskkhsk"],
  },

  // New Dawnyears: an old New Year's tune (public domain), played gently
  "Auld Lang Dawn": {
    tempo: 92, lead: "triangle", bass: "sine",
    notes: [
      "C5 - - C5 C5 - E5 -", "D5 - - C5 D5 - E5 D5", "C5 - - C5 E5 - G5 -", "A5 - - - - - A5 -",
      "G5 - - E5 E5 - C5 -", "D5 - - C5 D5 - E5 D5", "C5 - - A4 A4 - G4 -", "C5 - - - - - G4 -",
    ],
    bassNotes: [
      "C3 . . . G2 . . .", "G2 . . . G2 . . .", "C3 . . . E3 . . .", "F2 . . . F2 . . .",
      "C3 . . . A2 . . .", "G2 . . . G2 . . .", "F2 . . . G2 . . .", "C3 . . . G2 . . .",
    ],
    drums: ["k...h...", "k...h.h."],
  },
  // Doomsdawn (Verse 2, Stage 4): marching, minor and heavy, something big coming
  "Doomsdawn": {
    tempo: 104, lead: "sawtooth", bass: "square",
    notes: [
      "D5 . D5 F5 . E5 D5 .", "C5 - . D5 A4 - - .", "D5 . F5 A5 . G5 F5 E5", "F5 - - E5 - - . .",
      "Bb4 . D5 F5 . E5 D5 C5", "A4 - . C5 E5 - D5 .", "D5 . F5 A5 . C6 Bb5 A5", "D6 - - - . . A4 .",
    ],
    bassNotes: [
      "D3 D3 . D3 D3 . D3 .", "C3 C3 . C3 A2 . A2 .", "D3 D3 . D3 F3 . F3 .", "C3 C3 . C3 A2 . C3 .",
      "Bb2 Bb2 . Bb2 Bb2 . Bb2 .", "A2 A2 . A2 A2 . C3 .", "D3 D3 . D3 F3 . G3 .", "A2 A2 . A2 D3 . D3 .",
    ],
    drums: ["k.sk.ksh", "k.skkks."],
  },
};
