import { elements } from "@/lib/simulations/chemistry/elements";
import { atomicMass } from "@/lib/simulations/chemistry/kit";
import { bank, table } from "./make";

export function chemistry() {
  const { list, ask, num, pairs } = bank();
  const names = elements.map((e) => e.name), symbols = elements.map((e) => e.symbol);
  for (const e of elements) {
    const level = e.number <= 20 ? 1 : e.number <= 56 ? 2 : 3;
    ask(level, `Which element has the symbol ${e.symbol}?`, e.name, names, `${e.symbol} is ${e.name}.`);
    ask(level, `What is the symbol for ${e.name}?`, e.symbol, symbols, `${e.name} is ${e.symbol}.`);
    ask(level, `What is the atomic number of ${e.name}?`, e.number, [e.number - 2, e.number - 1, e.number + 1, e.number + 2, e.number + 10].filter((n) => n > 0));
    ask(level, `How many protons are in one atom of ${e.name}?`, e.number, [e.number - 1, e.number + 1, e.number + 2, e.number * 2], `The atomic number of ${e.name} is ${e.number}.`);
    ask(level, `In which period of the periodic table is ${e.name}?`, e.period, [1, 2, 3, 4, 5, 6, 7]);
  }
  const formulas = table("Water|H₂O;Carbon dioxide|CO₂;Methane|CH₄;Ammonia|NH₃;Table salt|NaCl;Sulfuric acid|H₂SO₄;Hydrochloric acid|HCl;Nitric acid|HNO₃;Sodium hydroxide|NaOH;Calcium carbonate|CaCO₃;Glucose|C₆H₁₂O₆;Ethanol|C₂H₅OH;Ozone|O₃;Hydrogen peroxide|H₂O₂;Carbon monoxide|CO;Sulfur dioxide|SO₂;Calcium hydroxide|Ca(OH)₂;Magnesium oxide|MgO;Sodium hydrogencarbonate|NaHCO₃;Potassium permanganate|KMnO₄;Silicon dioxide|SiO₂;Ethanoic acid|CH₃COOH;Propane|C₃H₈;Ethane|C₂H₆;Benzene|C₆H₆;Aluminium oxide|Al₂O₃;Calcium oxide|CaO;Copper(II) sulfate|CuSO₄;Ammonium chloride|NH₄Cl;Silver nitrate|AgNO₃");
  pairs(1, formulas, (n) => `What is the formula of ${n.toLowerCase()}?`, (f) => `Which substance has the formula ${f}?`);
  const molar = table("H₂O|H2 O1;CO₂|C1 O2;CH₄|C1 H4;NH₃|N1 H3;NaCl|Na1 Cl1;H₂SO₄|H2 S1 O4;HCl|H1 Cl1;NaOH|Na1 O1 H1;CaCO₃|Ca1 C1 O3;C₆H₁₂O₆|C6 H12 O6;MgO|Mg1 O1;SO₂|S1 O2;CaO|Ca1 O1;Al₂O₃|Al2 O3;CO|C1 O1;O₃|O3;C₃H₈|C3 H8;C₂H₆|C2 H6;N₂|N2;O₂|O2");
  for (const [formula, parts] of molar) {
    const mass = parts.split(" ").reduce((sum, p) => { const [, s, n] = /([A-Za-z]+)(\d+)/.exec(p)!; return sum + atomicMass[s] * Number(n); }, 0);
    const rounded = Math.round(mass);
    num(2, `What is the approximate molar mass of ${formula}?`, rounded, "g/mol");
    for (const moles of [2, 3, 5, 0.5]) num(3, `About what mass is ${moles} mol of ${formula}? (M = ${rounded} g/mol)`, moles * rounded, "g", `mass = moles × M = ${moles} × ${rounded}.`);
  }
  const ideas = table("A substance with pH below 7|Acid;A substance with pH above 7|Base;Loss of electrons|Oxidation;Gain of electrons|Reduction;A bond made by sharing electrons|Covalent bond;A bond between oppositely charged ions|Ionic bond;Atoms of one element with different neutron numbers|Isotopes;A positively charged ion|Cation;A negatively charged ion|Anion;A solid changing directly into a gas|Sublimation;A substance that speeds a reaction without being used up|Catalyst;A reaction that releases heat|Exothermic;A reaction that absorbs heat|Endothermic;The substance that does the dissolving|Solvent;The substance that is dissolved|Solute");
  pairs(1, ideas, (d) => `${d} is called…`);
  return list;
}
