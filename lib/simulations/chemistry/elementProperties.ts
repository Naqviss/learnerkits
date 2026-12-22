// Reference values for the Elements compare screen, one row per element:
//   symbol  electronegativity (Pauling)  first ionization energy (kJ/mol)  covalent radius (pm)  common oxidation states
// Electronegativity and ionization energy: standard reference tables. Radius: Cordero et al. 2008 covalent radii.
// A dash means the value has not been measured or is not defined (for example, the lighter noble gases have no
// Pauling electronegativity). Oxidation states list the usual ones, not every state the element can reach.
const table = `
H 2.20 1312.0 31 −1,+1
He - 2372.3 28 0
Li 0.98 520.2 128 +1
Be 1.57 899.5 96 +2
B 2.04 800.6 84 +3
C 2.55 1086.5 76 −4,+2,+4
N 3.04 1402.3 71 −3,+3,+5
O 3.44 1313.9 66 −2,−1
F 3.98 1681.0 57 −1
Ne - 2080.7 58 0
Na 0.93 495.8 166 +1
Mg 1.31 737.7 141 +2
Al 1.61 577.5 121 +3
Si 1.90 786.5 111 −4,+4
P 2.19 1011.8 107 −3,+3,+5
S 2.58 999.6 105 −2,+4,+6
Cl 3.16 1251.2 102 −1,+1,+3,+5,+7
Ar - 1520.6 106 0
K 0.82 418.8 203 +1
Ca 1.00 589.8 176 +2
Sc 1.36 633.1 170 +3
Ti 1.54 658.8 160 +2,+3,+4
V 1.63 650.9 153 +2,+3,+4,+5
Cr 1.66 652.9 139 +2,+3,+6
Mn 1.55 717.3 139 +2,+3,+4,+6,+7
Fe 1.83 762.5 132 +2,+3
Co 1.88 760.4 126 +2,+3
Ni 1.91 737.1 124 +2
Cu 1.90 745.5 132 +1,+2
Zn 1.65 906.4 122 +2
Ga 1.81 578.8 122 +3
Ge 2.01 762.0 120 +2,+4
As 2.18 947.0 119 −3,+3,+5
Se 2.55 941.0 120 −2,+4,+6
Br 2.96 1139.9 120 −1,+1,+3,+5
Kr 3.00 1350.8 116 0,+2
Rb 0.82 403.0 220 +1
Sr 0.95 549.5 195 +2
Y 1.22 600 190 +3
Zr 1.33 640.1 175 +4
Nb 1.6 652.1 164 +3,+5
Mo 2.16 684.3 154 +4,+6
Tc 1.9 702 147 +4,+7
Ru 2.2 710.2 146 +3,+4
Rh 2.28 719.7 142 +3
Pd 2.20 804.4 139 +2,+4
Ag 1.93 731.0 145 +1
Cd 1.69 867.8 144 +2
In 1.78 558.3 142 +3
Sn 1.96 708.6 139 +2,+4
Sb 2.05 834 139 −3,+3,+5
Te 2.1 869.3 138 −2,+4,+6
I 2.66 1008.4 139 −1,+1,+5,+7
Xe 2.6 1170.4 140 0,+2,+4,+6
Cs 0.79 375.7 244 +1
Ba 0.89 502.9 215 +2
La 1.10 538.1 207 +3
Ce 1.12 534.4 204 +3,+4
Pr 1.13 527 203 +3
Nd 1.14 533.1 201 +3
Pm 1.13 540 199 +3
Sm 1.17 544.5 198 +2,+3
Eu 1.2 547.1 198 +2,+3
Gd 1.2 593.4 196 +3
Tb 1.1 565.8 194 +3
Dy 1.22 573.0 192 +3
Ho 1.23 581.0 192 +3
Er 1.24 589.3 189 +3
Tm 1.25 596.7 190 +3
Yb 1.1 603.4 187 +2,+3
Lu 1.27 523.5 187 +3
Hf 1.3 658.5 175 +4
Ta 1.5 761 170 +5
W 2.36 770 162 +4,+6
Re 1.9 760 151 +4,+6,+7
Os 2.2 840 144 +4,+8
Ir 2.20 880 141 +3,+4
Pt 2.28 870 136 +2,+4
Au 2.54 890.1 136 +1,+3
Hg 2.00 1007.1 132 +1,+2
Tl 1.62 589.4 145 +1,+3
Pb 1.87 715.6 146 +2,+4
Bi 2.02 703 148 +3,+5
Po 2.0 812.1 140 +2,+4
At 2.2 899 150 −1,+1
Rn 2.2 1037 150 0
Fr 0.7 393 260 +1
Ra 0.9 509.3 221 +2
Ac 1.1 499 215 +3
Th 1.3 587 206 +4
Pa 1.5 568 200 +4,+5
U 1.38 597.6 196 +4,+6
Np 1.36 604.5 190 +5
Pu 1.28 581.4 187 +4
Am 1.3 578 180 +3
Cm 1.3 581 169 +3
Bk 1.3 601 - +3,+4
Cf 1.3 608 - +3
Es 1.3 619 - +3
Fm 1.3 627 - +3
Md 1.3 635 - +2,+3
No 1.3 642 - +2,+3
Lr 1.3 - - +3
`;

export type ElementProperties = { electronegativity: number | null; ionization: number | null; radius: number | null; oxidation: string[] };

const num = (text: string) => (text === "-" ? null : Number(text));
export const elementProperties: Record<string, ElementProperties> = Object.fromEntries(
  table.trim().split("\n").map((line) => {
    const [symbol, en, ie, r, ox] = line.trim().split(/\s+/);
    return [symbol, { electronegativity: num(en), ionization: num(ie), radius: num(r), oxidation: ox === "-" ? [] : ox.split(",") }];
  }),
);
