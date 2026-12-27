import { bank, hash, table } from "./make";

export function biology() {
  const { list, ask, num, pairs } = bank();
  // The standard genetic code, in the usual U, C, A, G order.
  const bases = "UCAG", code = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
  const amino: Record<string, string> = { F: "Phenylalanine", L: "Leucine", S: "Serine", Y: "Tyrosine", "*": "Stop", C: "Cysteine", W: "Tryptophan", P: "Proline", H: "Histidine", Q: "Glutamine", R: "Arginine", I: "Isoleucine", M: "Methionine", T: "Threonine", N: "Asparagine", K: "Lysine", V: "Valine", A: "Alanine", D: "Aspartic acid", E: "Glutamic acid", G: "Glycine" };
  let i = 0;
  for (const a of bases) for (const b of bases) for (const c of bases) ask(3, `In the standard genetic code, what does the mRNA codon ${a}${b}${c} mean?`, amino[code[i++]], Object.values(amino));
  const swap = (s: string, map: Record<string, string>) => [...s].map((x) => map[x]).join("");
  const dna = (seed: number, length: number) => Array.from({ length }, (_, k) => "ATCG"[hash(`${seed}:${k}`) % 4]).join("");
  for (let n = 0; n < 90; n++) {
    const strand = dna(n, 5 + (n % 3));
    const pair = swap(strand, { A: "T", T: "A", C: "G", G: "C" }), rna = swap(strand, { A: "U", T: "A", C: "G", G: "C" });
    const flip = (s: string) => [...s].reverse().join("");
    ask(1, `DNA base pairing: which strand pairs with ${strand}?`, pair, [strand, flip(pair), rna, flip(strand)], "A pairs with T, and C pairs with G.");
    ask(2, `Which mRNA is transcribed from the DNA template ${strand}?`, rna, [pair, strand, flip(rna), swap(strand, { A: "A", T: "U", C: "C", G: "G" })], "In RNA, A on the template pairs with U.");
  }
  const organelles = table("Nucleus|holds most of the cell's DNA;Mitochondrion|releases energy by aerobic respiration;Ribosome|builds proteins;Chloroplast|carries out photosynthesis;Cell membrane|controls what enters and leaves the cell;Golgi apparatus|modifies and packages proteins;Lysosome|digests worn-out cell parts;Cell wall|supports and protects a plant cell;Vacuole|stores cell sap and keeps plant cells firm;Rough endoplasmic reticulum|folds and transports newly made proteins");
  pairs(1, organelles, (o) => `What is the main job of the ${o.toLowerCase()}?`, (j) => `Which cell part ${j}?`);
  const organs = table("Heart|pumps blood around the body;Lungs|exchange oxygen and carbon dioxide;Kidneys|filter blood and make urine;Liver|makes bile and breaks down toxins;Stomach|churns food with acid and enzymes;Small intestine|absorbs most nutrients;Large intestine|absorbs water from waste;Pancreas|releases insulin and digestive enzymes;Brain|coordinates the body's responses;Skin|forms a protective outer barrier;Bladder|stores urine;Diaphragm|contracts to draw air into the lungs;Gall bladder|stores bile;Spinal cord|carries signals between brain and body;Trachea|carries air to the bronchi");
  pairs(1, organs, (o) => `What does the ${o.toLowerCase()} do?`, (j) => `Which part of the body ${j}?`);
  const groups = table("Frog|Amphibian;Newt|Amphibian;Shark|Fish;Salmon|Fish;Seahorse|Fish;Whale|Mammal;Bat|Mammal;Dolphin|Mammal;Platypus|Mammal;Penguin|Bird;Ostrich|Bird;Eagle|Bird;Turtle|Reptile;Crocodile|Reptile;Snake|Reptile;Spider|Arachnid;Scorpion|Arachnid;Butterfly|Insect;Ant|Insect;Beetle|Insect;Crab|Crustacean;Lobster|Crustacean;Octopus|Mollusc;Snail|Mollusc;Earthworm|Annelid;Starfish|Echinoderm;Jellyfish|Cnidarian;Mushroom|Fungus");
  pairs(1, groups, (a) => `Which group does the ${a.toLowerCase()} belong to?`);
  for (const image of [2, 4, 5, 8, 10, 12, 20]) for (const mag of [100, 200, 400, 1000]) num(3, `A cell looks ${image} mm wide at ×${mag}. What is its real width in micrometres?`, (image * 1000) / mag, "µm", "real size = image size ÷ magnification.");
  for (const energy of [1000, 5000, 10000, 20000, 50000, 80000]) for (const [level, factor] of [["primary consumers", 0.1], ["secondary consumers", 0.01]] as const) num(2, `Producers store ${energy} kJ. Using the 10% rule, how much reaches the ${level}?`, energy * factor, "kJ");
  for (const a of [12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38]) {
    num(2, `In a sample of double-stranded DNA, ${a}% of bases are adenine. What percentage is thymine?`, a, "%", "A pairs with T, so they are equal.");
    num(3, `In a sample of double-stranded DNA, ${a}% of bases are adenine. What percentage is guanine?`, 50 - a, "%", "A + G make up half of all bases.");
    num(3, `In a sample of double-stranded DNA, ${a}% of bases are cytosine. What percentage is A and T together?`, 100 - 2 * a, "%", "C equals G; the rest is A and T.");
  }
  for (const start of [1, 2, 3, 5, 10]) for (let n = 1; n <= 8; n++) num(2, `${start} cell(s) divide by mitosis ${n} time(s), with no deaths. How many cells are there?`, start * 2 ** n);
  for (const [organism, n] of [["human", 46], ["fruit fly", 8], ["dog", 78], ["cat", 38], ["pea plant", 14], ["onion", 16], ["rice plant", 24], ["horse", 64], ["mouse", 40], ["chimpanzee", 48]] as const) {
    num(2, `A ${organism} body cell has ${n} chromosomes. How many are in its gametes?`, n / 2, "", "Meiosis halves the chromosome number.");
    num(2, `A ${organism} body cell has ${n} chromosomes. How many does each daughter cell have after mitosis?`, n, "", "Mitosis keeps the number the same.");
    num(3, `A ${organism} gamete has ${n / 2} chromosomes. How many does the fertilised egg have?`, n);
  }
  for (const rate of [60, 65, 70, 75, 80, 90, 120, 150]) for (const stroke of [60, 70, 80, 100]) num(3, `Heart rate is ${rate} beats per minute and stroke volume is ${stroke} mL. What is the cardiac output?`, (rate * stroke) / 1000, "L/min", "cardiac output = heart rate × stroke volume.");
  for (const beats of [15, 17, 18, 20, 22, 25, 30, 35]) num(1, `You count ${beats} heartbeats in 15 seconds. What is the heart rate per minute?`, beats * 4, "bpm");
  for (const bubbles of [12, 18, 24, 30, 36, 48, 60, 72]) for (const min of [2, 3, 4, 6]) num(2, `Pondweed releases ${bubbles} bubbles in ${min} minutes. What is the rate per minute?`, bubbles / min, "bubbles/min");
  for (const a of [13, 15, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, 37]) num(3, `A DNA molecule has 1000 base pairs and ${a}% adenine. How many thymine bases does it have?`, a * 20, "", "2000 bases in total, and T equals A.");
  for (const codons of [20, 35, 50, 75, 100, 150, 200, 250, 300, 400, 500]) {
    num(2, `How many mRNA bases code for ${codons} amino acids (not counting the stop codon)?`, codons * 3, "", "Each amino acid needs 3 bases.");
    num(2, `An mRNA has ${codons * 3} coding bases before the stop codon. How many amino acids is that?`, codons, "", "Divide by 3.");
  }
  for (const rate of [12, 14, 15, 16, 18, 20, 24, 30]) for (const volume of [400, 500, 600, 800]) num(2, `Someone breathes ${rate} times a minute, ${volume} mL each breath. How much air is that per minute?`, (rate * volume) / 1000, "L");
  for (const length of [2, 4, 6, 8, 10]) for (const mag of [40, 100, 400, 600]) num(3, `A specimen ${length * 10} µm long is viewed at ×${mag}. How long does the image appear?`, (length * 10 * mag) / 1000, "mm", "image size = real size × magnification.");
  for (const start of [2, 4, 5, 8, 10]) for (const change of [-20, -10, 5, 10, 15, 30]) num(3, `In an osmosis experiment a potato chip goes from ${start} g to ${(start * (100 + change)) / 100} g. What is the percentage change in mass?`, change, "%", "change ÷ starting mass × 100.");
  return list;
}
