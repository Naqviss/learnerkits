import { addAtom, connect, fillHydrogens, type Structure } from './builder';

// 200 more molecules for the Builder: each one is a challenge target, a Library entry and a name the
// app recognises. They are written as SMILES-style strings (atoms, = and # bonds, ( ) branches and ring
// digits, rings in Kekulé form; hydrogens are left out and filled in), and every entry also states its
// molecular formula so the tests catch any slip. The kit shows which atoms are bonded, not handedness,
// so mirror-image forms (and cis/trans forms) are the same molecule here.

const token = /Cl|Br|Si|[BCNOPSFI]|[=#()]|\d/g;

/** Builds a structure from a SMILES-style string. Throws on anything it cannot read. */
export function fromSmiles(smiles: string): Structure {
  const parts = smiles.match(token);
  if (!parts || parts.join('') !== smiles) throw new Error(`Cannot read “${smiles}”.`);
  let s: Structure = { atoms: [], bonds: [] };
  const stack: number[] = [], rings = new Map<string, { id: number; order: 1 | 2 | 3 }>();
  let previous: number | null = null, order: 1 | 2 | 3 = 1;
  for (const t of parts) {
    if (t === '=') order = 2;
    else if (t === '#') order = 3;
    else if (t === '(') stack.push(previous!);
    else if (t === ')') previous = stack.pop()!;
    else if (/\d/.test(t)) {
      const open = rings.get(t);
      if (open) { s = connect(s, open.id, previous!, Math.max(open.order, order) as 1 | 2 | 3); rings.delete(t); }
      else rings.set(t, { id: previous!, order });
      order = 1;
    } else {
      s = addAtom(s, t, previous, order);
      previous = s.atoms.at(-1)!.id; order = 1;
    }
  }
  if (rings.size) throw new Error(`Unclosed ring in “${smiles}”.`);
  return fillHydrogens(s);
}

export type LibraryEntry = { name: string; smiles: string; formula: string; family: string; group: string; tip?: string };
type Row = [name: string, smiles: string, formula: string, tip?: string];
const make = (group: string, family: string, rows: Row[]): LibraryEntry[] => rows.map(([name, smiles, formula, tip]) => ({ name, smiles, formula, family, group, tip }));

export const libraryEntries: LibraryEntry[] = [
  ...make('Longer chains and branches', 'Alkane', [
    ['Pentane', 'CCCCC', 'C5H12'], ['Hexane', 'CCCCCC', 'C6H14'], ['Heptane', 'CCCCCCC', 'C7H16'], ['Octane', 'CCCCCCCC', 'C8H18'],
    ['Nonane', 'CCCCCCCCC', 'C9H20'], ['Decane', 'CCCCCCCCCC', 'C10H22'],
    ['2-Methylbutane', 'CC(C)CC', 'C5H12', 'A chain of four carbons with a CH₃ branch on the second carbon.'],
    ['2,2-Dimethylpropane', 'CC(C)(C)C', 'C5H12', 'One central carbon bonded to four other carbons.'],
    ['2-Methylpentane', 'CC(C)CCC', 'C6H14', 'A chain of five carbons with a CH₃ branch on the second carbon.'],
    ['3-Methylpentane', 'CCC(C)CC', 'C6H14', 'A chain of five carbons with a CH₃ branch on the middle carbon.'],
    ['2,2-Dimethylbutane', 'CC(C)(C)CC', 'C6H14', 'A chain of four carbons with two CH₃ branches on the second carbon.'],
    ['2,3-Dimethylbutane', 'CC(C)C(C)C', 'C6H14', 'A chain of four carbons with a CH₃ branch on each middle carbon.'],
  ]),
  ...make('Alkenes and alkynes', 'Alkene', [
    ['But-1-ene', 'C=CCC', 'C4H8', 'Four carbons in a row with the C=C at the end.'],
    ['But-2-ene', 'CC=CC', 'C4H8', 'Four carbons in a row with the C=C in the middle. (Its cis and trans forms look the same here.)'],
    ['2-Methylpropene', 'C=C(C)C', 'C4H8', 'A C=C where one carbon also carries two CH₃ groups.'],
    ['Pent-1-ene', 'C=CCCC', 'C5H10', 'Five carbons in a row with the C=C at the end.'],
    ['Pent-2-ene', 'CC=CCC', 'C5H10', 'Five carbons in a row with the C=C between carbons 2 and 3.'],
    ['Hex-1-ene', 'C=CCCCC', 'C6H12', 'Six carbons in a row with the C=C at the end.'],
    ['2-Methylbut-2-ene', 'CC=C(C)C', 'C5H10', 'A C=C where one carbon carries two CH₃ groups and the other carries one.'],
  ]),
  ...make('Alkenes and alkynes', 'Diene', [
    ['1,3-Butadiene', 'C=CC=C', 'C4H6', 'Four carbons in a row with a C=C at each end.'],
    ['Propadiene', 'C=C=C', 'C3H4', 'Three carbons joined by two double bonds in a row.'],
    ['Isoprene', 'C=C(C)C=C', 'C5H8', 'A 1,3-butadiene with a CH₃ on the second carbon.'],
  ]),
  ...make('Alkenes and alkynes', 'Alkyne', [
    ['But-1-yne', 'C#CCC', 'C4H6', 'Four carbons in a row with the C≡C at the end.'],
    ['But-2-yne', 'CC#CC', 'C4H6', 'Four carbons in a row with the C≡C in the middle.'],
    ['Pent-1-yne', 'C#CCCC', 'C5H8', 'Five carbons in a row with the C≡C at the end.'],
    ['Pent-2-yne', 'CC#CCC', 'C5H8', 'Five carbons in a row with the C≡C between carbons 2 and 3.'],
  ]),
  ...make('Rings', 'Cycloalkane', [
    ['Cyclobutane', 'C1CCC1', 'C4H8'], ['Cyclopentane', 'C1CCCC1', 'C5H10'], ['Cycloheptane', 'C1CCCCCC1', 'C7H14'],
    ['Methylcyclopentane', 'CC1CCCC1', 'C6H12', 'A ring of five carbons with a CH₃ attached.'],
    ['Methylcyclohexane', 'CC1CCCCC1', 'C7H14', 'A ring of six carbons with a CH₃ attached.'],
  ]),
  ...make('Rings', 'Cycloalkene', [
    ['Cyclopentene', 'C1=CCCC1', 'C5H8', 'A ring of five carbons with one C=C.'],
    ['Cyclohexene', 'C1=CCCCC1', 'C6H10', 'A ring of six carbons with one C=C.'],
    ['1,3-Cyclohexadiene', 'C1=CC=CCC1', 'C6H8', 'A ring of six carbons with two C=C bonds separated by one single bond.'],
  ]),
  ...make('Rings', 'Heterocycle', [
    ['Pyrrole', 'C1=CNC=C1', 'C4H5N', 'A five-membered ring of four carbons and one NH.'],
    ['Furan', 'C1=COC=C1', 'C4H4O', 'A five-membered ring of four carbons and one oxygen.'],
    ['Thiophene', 'C1=CSC=C1', 'C4H4S', 'A five-membered ring of four carbons and one sulfur.'],
    ['Imidazole', 'C1=CN=CN1', 'C3H4N2', 'A five-membered ring with two nitrogens separated by one carbon.'],
    ['Pyrazole', 'C1=CC=NN1', 'C3H4N2', 'A five-membered ring with two nitrogens bonded next to each other.'],
    ['Oxazole', 'C1=COC=N1', 'C3H3NO', 'A five-membered ring with an oxygen and a nitrogen separated by one carbon.'],
    ['Thiazole', 'C1=CSC=N1', 'C3H3NS', 'A five-membered ring with a sulfur and a nitrogen separated by one carbon.'],
    ['Indole', 'C1=CNC2=CC=CC=C12', 'C8H7N', 'A benzene ring fused to a five-membered ring that contains an NH.'],
    ['Quinoline', 'N1=CC=CC2=CC=CC=C12', 'C9H7N', 'A benzene ring fused to a six-membered ring with one nitrogen next to the shared carbon.'],
    ['Isoquinoline', 'C1=NC=CC2=CC=CC=C12', 'C9H7N', 'A benzene ring fused to a six-membered ring with one nitrogen, one carbon away from the shared carbon.'],
    ['Ethylene oxide', 'C1CO1', 'C2H4O', 'A ring of two carbons and one oxygen.'],
    ['Propylene oxide', 'CC1CO1', 'C3H6O', 'An ethylene oxide ring with a CH₃ on one carbon.'],
    ['Tetrahydrofuran', 'C1CCOC1', 'C4H8O', 'A ring of four carbons and one oxygen.'],
    ['Tetrahydropyran', 'C1CCOCC1', 'C5H10O', 'A ring of five carbons and one oxygen.'],
    ['1,4-Dioxane', 'C1COCCO1', 'C4H8O2', 'A ring of four carbons and two oxygens, opposite each other.'],
    ['Pyrrolidine', 'C1CCNC1', 'C4H9N', 'A ring of four carbons and one nitrogen.'],
    ['Piperidine', 'C1CCNCC1', 'C5H11N', 'A ring of five carbons and one nitrogen.'],
    ['Morpholine', 'C1COCCN1', 'C4H9NO', 'A ring of four carbons, one oxygen and one nitrogen, opposite each other.'],
  ]),
  ...make('Benzene compounds', 'Aromatic hydrocarbon', [
    ['Naphthalene', 'C1=CC=C2C=CC=CC2=C1', 'C10H8', 'Two benzene rings sharing one C–C bond: ten carbons, eight hydrogens.'],
  ]),
  ...make('Benzene compounds', 'Aromatic', [
    ['Ethylbenzene', 'CCC1=CC=CC=C1', 'C8H10', 'A benzene ring with a C–C chain attached.'],
    ['o-Xylene', 'CC1=CC=CC=C1C', 'C8H10', 'A benzene ring with two CH₃ groups on neighbouring ring carbons.'],
    ['m-Xylene', 'CC1=CC(C)=CC=C1', 'C8H10', 'A benzene ring with two CH₃ groups, one ring carbon apart.'],
    ['p-Xylene', 'CC1=CC=C(C)C=C1', 'C8H10', 'A benzene ring with two CH₃ groups on opposite ring carbons.'],
    ['Styrene', 'C=CC1=CC=CC=C1', 'C8H8', 'A benzene ring with a C=C group attached.'],
    ['Aniline', 'NC1=CC=CC=C1', 'C6H7N', 'A benzene ring with an NH₂ attached.'],
    ['Benzoic acid', 'OC(=O)C1=CC=CC=C1', 'C7H6O2', 'A benzene ring with a COOH group attached.'],
    ['Benzaldehyde', 'O=CC1=CC=CC=C1', 'C7H6O', 'A benzene ring with a CHO group attached.'],
    ['Chlorobenzene', 'ClC1=CC=CC=C1', 'C6H5Cl', 'A benzene ring with one Cl attached.'], ['Bromobenzene', 'BrC1=CC=CC=C1', 'C6H5Br', 'A benzene ring with one Br attached.'],
    ['Benzyl alcohol', 'OCC1=CC=CC=C1', 'C7H8O', 'A benzene ring with a CH₂OH group attached.'],
    ['Benzonitrile', 'N#CC1=CC=CC=C1', 'C7H5N', 'A benzene ring with a C≡N group attached.'],
    ['Anisole', 'COC1=CC=CC=C1', 'C7H8O', 'A benzene ring with an O–CH₃ group attached.'],
    ['o-Cresol', 'CC1=CC=CC=C1O', 'C7H8O', 'A benzene ring with a CH₃ and an OH on neighbouring ring carbons.'],
    ['Catechol', 'OC1=CC=CC=C1O', 'C6H6O2', 'A benzene ring with an OH on each of two neighbouring ring carbons.'],
    ['Hydroquinone', 'OC1=CC=C(O)C=C1', 'C6H6O2', 'A benzene ring with an OH on each of two opposite ring carbons.'],
    ['Pyridine', 'C1=CC=NC=C1', 'C5H5N', 'A benzene-like ring where one carbon is replaced by nitrogen.'],
    ['Benzamide', 'NC(=O)C1=CC=CC=C1', 'C7H7NO', 'A benzene ring with a CONH₂ group attached.'],
  ]),
  ...make('Halogenoalkanes', 'Halogenoalkane', [
    ['Fluoromethane', 'FC', 'CH3F', 'Methane with one H replaced by F.'], ['Difluoromethane', 'FCF', 'CH2F2', 'One carbon with two F and two H.'],
    ['Iodomethane', 'CI', 'CH3I', 'Methane with one H replaced by I.'], ['Bromoethane', 'CCBr', 'C2H5Br', 'A C–C chain with a Br on one carbon.'],
    ['Iodoethane', 'CCI', 'C2H5I', 'A C–C chain with an I on one carbon.'],
    ['1-Chloropropane', 'CCCCl', 'C3H7Cl', 'Three carbons in a row with Cl on an end carbon.'],
    ['2-Chloropropane', 'CC(C)Cl', 'C3H7Cl', 'Three carbons in a row with Cl on the middle carbon.'],
    ['1-Bromopropane', 'CCCBr', 'C3H7Br', 'Three carbons in a row with Br on an end carbon.'],
    ['2-Bromopropane', 'CC(C)Br', 'C3H7Br', 'Three carbons in a row with Br on the middle carbon.'],
    ['1,1-Dichloroethane', 'CC(Cl)Cl', 'C2H4Cl2', 'Both Cl atoms on the same carbon.'],
    ['1,2-Dichloroethane', 'ClCCCl', 'C2H4Cl2', 'One Cl on each carbon.'],
    ['Bromoform', 'BrC(Br)Br', 'CHBr3', 'One carbon with three Br and one H.'],
    ['2-Chloro-2-methylpropane', 'CC(C)(C)Cl', 'C4H9Cl', 'One central carbon bonded to three CH₃ groups and a Cl.'],
  ]),
  ...make('Halogenoalkanes', 'Halogenoalkene', [
    ['Chloroethene', 'C=CCl', 'C2H3Cl', 'A C=C with one Cl attached.'],
    ['Tetrafluoroethene', 'FC(F)=C(F)F', 'C2F4', 'A C=C with two F on each carbon, and no hydrogen.'],
    ['Trichloroethene', 'ClC=C(Cl)Cl', 'C2HCl3', 'A C=C with three Cl and one H.'],
  ]),
  ...make('Alcohols and ethers', 'Alcohol', [
    ['Butan-1-ol', 'CCCCO', 'C4H10O', 'Four carbons in a row with OH on an end carbon.'],
    ['Butan-2-ol', 'CCC(C)O', 'C4H10O', 'Four carbons in a row with OH on the second carbon.'],
    ['2-Methylpropan-1-ol', 'CC(C)CO', 'C4H10O', 'A branched three-carbon chain with the OH on the end carbon.'],
    ['2-Methylpropan-2-ol', 'CC(C)(C)O', 'C4H10O', 'One central carbon bonded to three CH₃ groups and an OH.'],
    ['Pentan-1-ol', 'CCCCCO', 'C5H12O', 'Five carbons in a row with OH on an end carbon.'],
    ['Pentan-2-ol', 'CCCC(C)O', 'C5H12O', 'Five carbons in a row with OH on the second carbon.'],
    ['Pentan-3-ol', 'CCC(O)CC', 'C5H12O', 'Five carbons in a row with OH on the middle carbon.'],
    ['Hexan-1-ol', 'CCCCCCO', 'C6H14O', 'Six carbons in a row with OH on an end carbon.'],
    ['Cyclopentanol', 'OC1CCCC1', 'C5H10O', 'A ring of five carbons with an OH attached.'],
    ['Cyclohexanol', 'OC1CCCCC1', 'C6H12O', 'A ring of six carbons with an OH attached.'],
    ['Propane-1,2-diol', 'CC(O)CO', 'C3H8O2', 'Three carbons in a row with OH on the first and second carbons.'],
    ['Propane-1,3-diol', 'OCCCO', 'C3H8O2', 'Three carbons in a row with OH on both end carbons.'],
    ['Butane-1,4-diol', 'OCCCCO', 'C4H10O2', 'Four carbons in a row with OH on both end carbons.'],
    ['Allyl alcohol', 'C=CCO', 'C3H6O', 'A C=C–C chain with OH on the end carbon.'],
  ]),
  ...make('Alcohols and ethers', 'Ether', [
    ['Methoxyethane', 'CCOC', 'C3H8O', 'An oxygen joining a CH₃ and a C₂H₅.'],
    ['Methoxypropane', 'CCCOC', 'C4H10O', 'An oxygen joining a CH₃ and a C₃H₇.'],
    ['Ethoxypropane', 'CCCOCC', 'C5H12O', 'An oxygen joining a C₂H₅ and a C₃H₇.'],
    ['2-Methoxypropane', 'CC(C)OC', 'C4H10O', 'An oxygen joining a CH₃ and the middle carbon of propane.'],
    ['Methyl tert-butyl ether', 'COC(C)(C)C', 'C5H12O', 'An oxygen joining a CH₃ and a carbon that carries three CH₃ groups.'],
    ['Dimethoxymethane', 'COCOC', 'C3H8O2', 'A CH₂ carbon with an O–CH₃ group on each side.'],
  ]),
  ...make('Aldehydes and ketones', 'Aldehyde', [
    ['Propanal', 'CCC=O', 'C3H6O'], ['Butanal', 'CCCC=O', 'C4H8O'], ['Pentanal', 'CCCCC=O', 'C5H10O'], ['Hexanal', 'CCCCCC=O', 'C6H12O'],
    ['2-Methylpropanal', 'CC(C)C=O', 'C4H8O', 'A branched chain ending in a CHO group.'],
    ['Acrolein', 'C=CC=O', 'C3H4O', 'A C=C next to a CHO group.'],
    ['Glyoxal', 'O=CC=O', 'C2H2O2', 'Two CHO groups bonded to each other.'],
  ]),
  ...make('Aldehydes and ketones', 'Ketone', [
    ['Hydroxyacetone', 'CC(=O)CO', 'C3H6O2', 'A three-carbon chain with a C=O in the middle and an OH on the end carbon.'],
    ['Butanone', 'CCC(C)=O', 'C4H8O', 'A C=O carbon with a CH₃ on one side and a C₂H₅ on the other.'],
    ['Pentan-2-one', 'CCCC(C)=O', 'C5H10O', 'A C=O on the second carbon of a five-carbon chain.'],
    ['Pentan-3-one', 'CCC(=O)CC', 'C5H10O', 'A C=O on the middle carbon of a five-carbon chain.'],
    ['Hexan-2-one', 'CCCCC(C)=O', 'C6H12O', 'A C=O on the second carbon of a six-carbon chain.'],
    ['Cyclopentanone', 'O=C1CCCC1', 'C5H8O', 'A ring of five carbons where one carries a C=O.'],
    ['Cyclohexanone', 'O=C1CCCCC1', 'C6H10O', 'A ring of six carbons where one carries a C=O.'],
    ['Butane-2,3-dione', 'CC(=O)C(C)=O', 'C4H6O2', 'Two C=O carbons bonded to each other, each with a CH₃.'],
  ]),
  ...make('Carboxylic acids', 'Carboxylic acid', [
    ['Malic acid', 'OC(C(=O)O)CC(=O)O', 'C4H6O5', 'A four-carbon chain with a COOH at each end and an OH on the second carbon.'],
    ['Tartaric acid', 'OC(C(=O)O)C(O)C(=O)O', 'C4H6O6', 'A four-carbon chain with a COOH at each end and an OH on each middle carbon.'],
    ['Salicylic acid', 'OC1=CC=CC=C1C(=O)O', 'C7H6O3', 'A benzene ring with an OH and a COOH on neighbouring carbons.'],
    ['Acetoacetic acid', 'CC(=O)CC(=O)O', 'C4H6O3', 'A four-carbon chain with a C=O on the second carbon and a COOH at the end.'],
    ['Propanoic acid', 'CCC(=O)O', 'C3H6O2'], ['Butanoic acid', 'CCCC(=O)O', 'C4H8O2'], ['Pentanoic acid', 'CCCCC(=O)O', 'C5H10O2'], ['Hexanoic acid', 'CCCCCC(=O)O', 'C6H12O2'],
    ['2-Methylpropanoic acid', 'CC(C)C(=O)O', 'C4H8O2', 'A branched chain ending in a COOH group.'],
    ['Acrylic acid', 'C=CC(=O)O', 'C3H4O2', 'A C=C next to a COOH group.'],
    ['Oxalic acid', 'OC(=O)C(=O)O', 'C2H2O4', 'Two COOH groups bonded to each other.'],
    ['Malonic acid', 'OC(=O)CC(=O)O', 'C3H4O4', 'Two COOH groups with one CH₂ between them.'],
    ['Succinic acid', 'OC(=O)CCC(=O)O', 'C4H6O4', 'Two COOH groups with two CH₂ groups between them.'],
    ['Glycolic acid', 'OCC(=O)O', 'C2H4O3', 'A COOH group with a CH₂OH next to it.'],
    ['Pyruvic acid', 'CC(=O)C(=O)O', 'C3H4O3', 'A COOH group, a C=O, and a CH₃ in a row.'],
    ['Trifluoroacetic acid', 'FC(F)(F)C(=O)O', 'C2HF3O2', 'Acetic acid with all three CH₃ hydrogens replaced by fluorine.'],
  ]),
  ...make('Esters and acid derivatives', 'Ester', [
    ['Methyl formate', 'O=COC', 'C2H4O2', 'A CHO–O–CH₃ chain.'],
    ['Ethyl formate', 'O=COCC', 'C3H6O2', 'A CHO–O–C₂H₅ chain.'],
    ['Methyl acetate', 'CC(=O)OC', 'C3H6O2', 'A CH₃–C(=O)–O–CH₃ chain.'],
    ['Ethyl acetate', 'CC(=O)OCC', 'C4H8O2', 'An acetate group (CH₃COO) bonded to a C₂H₅ chain.'],
    ['Propyl acetate', 'CC(=O)OCCC', 'C5H10O2', 'An acetate group (CH₃COO) bonded to a C₃H₇ chain.'],
    ['Butyl acetate', 'CC(=O)OCCCC', 'C6H12O2', 'An acetate group (CH₃COO) bonded to a C₄H₉ chain.'],
    ['Methyl propanoate', 'CCC(=O)OC', 'C4H8O2', 'A propanoate group (C₂H₅COO) bonded to a CH₃.'],
    ['Ethyl propanoate', 'CCC(=O)OCC', 'C5H10O2', 'A propanoate group (C₂H₅COO) bonded to a C₂H₅.'],
    ['Methyl butanoate', 'CCCC(=O)OC', 'C5H10O2', 'A butanoate group (C₃H₇COO) bonded to a CH₃.'],
    ['Isopropyl acetate', 'CC(=O)OC(C)C', 'C5H10O2', 'An acetate group bonded to the middle carbon of propane.'],
    ['Methyl acrylate', 'C=CC(=O)OC', 'C4H6O2', 'A C=C next to a COO–CH₃ group.'],
    ['Vinyl acetate', 'CC(=O)OC=C', 'C4H6O2', 'An acetate group bonded to a C=C.'],
    ['Dimethyl carbonate', 'COC(=O)OC', 'C3H6O3', 'A C=O carbon with an O–CH₃ group on each side.'],
  ]),
  ...make('Esters and acid derivatives', 'Acid derivative', [
    ['Acetic anhydride', 'CC(=O)OC(C)=O', 'C4H6O3', 'Two acetyl groups (CH₃C=O) joined through one oxygen.'],
    ['Acetyl chloride', 'CC(=O)Cl', 'C2H3ClO', 'A CH₃–C=O group with a Cl on the carbonyl carbon.'],
    ['Propanoyl chloride', 'CCC(=O)Cl', 'C3H5ClO', 'A C₂H₅–C=O group with a Cl on the carbonyl carbon.'],
  ]),
  ...make('Amines and amides', 'Amine', [
    ['Propylamine', 'CCCN', 'C3H9N', 'Three carbons in a row with NH₂ on an end carbon.'],
    ['Isopropylamine', 'CC(C)N', 'C3H9N', 'Three carbons in a row with NH₂ on the middle carbon.'],
    ['Butylamine', 'CCCCN', 'C4H11N', 'Four carbons in a row with NH₂ on an end carbon.'],
    ['Dimethylamine', 'CNC', 'C2H7N', 'A nitrogen joining two CH₃ groups.'],
    ['Diethylamine', 'CCNCC', 'C4H11N', 'A nitrogen joining two C₂H₅ groups.'],
    ['Trimethylamine', 'CN(C)C', 'C3H9N', 'A nitrogen bonded to three CH₃ groups.'],
    ['Ethylmethylamine', 'CCNC', 'C3H9N', 'A nitrogen joining a CH₃ and a C₂H₅.'],
    ['Ethylenediamine', 'NCCN', 'C2H8N2', 'A C–C chain with an NH₂ on each carbon.'],
    ['Ethanolamine', 'NCCO', 'C2H7NO', 'A C–C chain with an NH₂ on one carbon and an OH on the other.'],
    ['Cyclohexylamine', 'NC1CCCCC1', 'C6H13N', 'A cyclohexane ring with an NH₂ attached.'],
  ]),
  ...make('Amines and amides', 'Amide', [
    ['Formamide', 'NC=O', 'CH3NO', 'One carbon with a C=O, an NH₂ and an H.'],
    ['Propanamide', 'CCC(N)=O', 'C3H7NO', 'A C₂H₅ group bonded to a CONH₂ group.'],
    ['Butanamide', 'CCCC(N)=O', 'C4H9NO', 'A C₃H₇ group bonded to a CONH₂ group.'],
    ['N-Methylacetamide', 'CNC(C)=O', 'C3H7NO', 'An acetyl group (CH₃C=O) bonded to an N that also carries a CH₃.'],
    ['Dimethylformamide', 'CN(C)C=O', 'C3H7NO', 'A CHO group bonded to a nitrogen that carries two CH₃ groups.'],
  ]),
  ...make('Nitriles and sulfur compounds', 'Nitrile', [
    ['Propanenitrile', 'CCC#N', 'C3H5N'], ['Butanenitrile', 'CCCC#N', 'C4H7N'],
    ['Acrylonitrile', 'C=CC#N', 'C3H3N', 'A C=C next to a C≡N group.'],
    ['Cyanogen', 'N#CC#N', 'C2N2', 'Two C≡N groups bonded through their carbons.'],
  ]),
  ...make('Nitriles and sulfur compounds', 'Thiol', [
    ['Ethanethiol', 'CCS', 'C2H6S', 'A C–C chain with SH on the end carbon.'],
    ['Propane-1-thiol', 'CCCS', 'C3H8S', 'Three carbons in a row with SH on an end carbon.'],
    ['Propane-2-thiol', 'CC(C)S', 'C3H8S', 'Three carbons in a row with SH on the middle carbon.'],
  ]),
  ...make('Nitriles and sulfur compounds', 'Sulfur compound', [
    ['Dimethyl sulfide', 'CSC', 'C2H6S', 'A sulfur joining two CH₃ groups.'],
    ['Diethyl sulfide', 'CCSCC', 'C4H10S', 'A sulfur joining two C₂H₅ groups.'],
    ['Dimethyl disulfide', 'CSSC', 'C2H6S2', 'Two sulfurs bonded together, each with a CH₃.'],
    ['Dimethyl sulfoxide', 'CS(C)=O', 'C2H6OS', 'A sulfur with a C=O-like S=O bond and two CH₃ groups.'],
    ['Dimethyl sulfone', 'CS(C)(=O)=O', 'C2H6O2S', 'A sulfur with two S=O bonds and two CH₃ groups.'],
    ['Methanesulfonic acid', 'CS(=O)(=O)O', 'CH4O3S', 'A sulfur with two S=O bonds, one OH and one CH₃.'],
    ['Thiourea', 'NC(N)=S', 'CH4N2S', 'Urea with the oxygen replaced by sulfur.'],
    ['Carbon disulfide', 'S=C=S', 'CS2', 'A carbon double-bonded to two sulfurs.'],
  ]),
  ...make('Amino acids', 'Amino acid', [
    ['Arginine', 'NC(CCCNC(N)=N)C(=O)O', 'C6H14N4O2', 'A chain of three CH₂ ending in a guanidine group (three nitrogens on one carbon).'],
    ['Histidine', 'NC(CC1=CN=CN1)C(=O)O', 'C6H9N3O2', 'The amino-acid backbone with an imidazole ring on the side chain.'],
    ['Tyrosine', 'NC(CC1=CC=C(O)C=C1)C(=O)O', 'C9H11NO3', 'Phenylalanine with an OH on the opposite corner of the ring.'],
    ['Tryptophan', 'NC(CC1=CNC2=CC=CC=C12)C(=O)O', 'C11H12N2O2', 'The amino-acid backbone with an indole group on the side chain.'],
    ['Glutamine', 'NC(CCC(N)=O)C(=O)O', 'C5H10N2O3', 'Glutamic acid with its side-chain COOH replaced by CONH₂.'],
    ['Glycine', 'NCC(=O)O', 'C2H5NO2', 'An NH₂, a CH₂ and a COOH in a row.'],
    ['Alanine', 'CC(N)C(=O)O', 'C3H7NO2', 'A central carbon with an NH₂, a COOH, a CH₃ and an H.'],
    ['Serine', 'OCC(N)C(=O)O', 'C3H7NO3', 'Alanine with an OH on its CH₃ carbon.'],
    ['Cysteine', 'SCC(N)C(=O)O', 'C3H7NO2S', 'Alanine with an SH on its CH₃ carbon.'],
    ['Valine', 'CC(C)C(N)C(=O)O', 'C5H11NO2', 'A central carbon with an NH₂, a COOH and an isopropyl group.'],
    ['Leucine', 'CC(C)CC(N)C(=O)O', 'C6H13NO2', 'A central carbon with an NH₂, a COOH and an isobutyl group.'],
    ['Isoleucine', 'CCC(C)C(N)C(=O)O', 'C6H13NO2', 'A central carbon with an NH₂, a COOH and a sec-butyl group.'],
    ['Threonine', 'CC(O)C(N)C(=O)O', 'C4H9NO3', 'A central carbon with an NH₂, a COOH and a CH(OH)CH₃ group.'],
    ['Aspartic acid', 'NC(CC(=O)O)C(=O)O', 'C4H7NO4', 'A central carbon with an NH₂, a COOH and a CH₂COOH group.'],
    ['Glutamic acid', 'NC(CCC(=O)O)C(=O)O', 'C5H9NO4', 'A central carbon with an NH₂, a COOH and a CH₂CH₂COOH group.'],
    ['Asparagine', 'NC(=O)CC(N)C(=O)O', 'C4H8N2O3', 'Aspartic acid where the side-chain COOH is a CONH₂.'],
    ['Methionine', 'CSCCC(N)C(=O)O', 'C5H11NO2S', 'A central carbon with an NH₂, a COOH and a CH₂CH₂SCH₃ group.'],
    ['Lysine', 'NCCCCC(N)C(=O)O', 'C6H14N2O2', 'A central carbon with an NH₂, a COOH and a four-carbon chain ending in NH₂.'],
    ['Proline', 'OC(=O)C1CCCN1', 'C5H9NO2', 'A ring of four carbons and one nitrogen, with a COOH on the carbon next to N.'],
    ['Phenylalanine', 'NC(CC1=CC=CC=C1)C(=O)O', 'C9H11NO2', 'A central carbon with an NH₂, a COOH and a CH₂ joined to a benzene ring.'],
  ]),
  ...make('Oxides, acids and halides', 'Inorganic', [
    ['Hypochlorous acid', 'OCl', 'ClHO', 'An oxygen bonded to a Cl and an H.'], ['Dichlorine monoxide', 'ClOCl', 'Cl2O', 'An oxygen bonded to two chlorines.'],
    ['Oxygen difluoride', 'FOF', 'F2O', 'An oxygen bonded to two fluorines.'],
    ['Nitrogen trifluoride', 'FN(F)F', 'F3N', 'A nitrogen bonded to three fluorines.'], ['Nitrogen trichloride', 'ClN(Cl)Cl', 'Cl3N', 'A nitrogen bonded to three chlorines.'],
    ['Phosphorus trichloride', 'ClP(Cl)Cl', 'Cl3P', 'A phosphorus bonded to three chlorines.'], ['Phosphorus pentachloride', 'ClP(Cl)(Cl)(Cl)Cl', 'Cl5P', 'Phosphorus can form five bonds.'],
    ['Phosphorus pentafluoride', 'FP(F)(F)(F)F', 'F5P', 'Phosphorus can form five bonds.'],
    ['Phosphorous acid', 'O=P(O)O', 'H3O3P', 'A phosphorus with one P=O, two OH groups, and one H on phosphorus.'],
    ['Silicon tetrachloride', 'ClSi(Cl)(Cl)Cl', 'Cl4Si', 'A silicon bonded to four chlorines.'], ['Silicon dioxide', 'O=Si=O', 'O2Si', 'A silicon double-bonded to two oxygens.'],
    ['Orthosilicic acid', 'OSi(O)(O)O', 'H4O4Si', 'A silicon with four OH groups.'],
    ['Boron trifluoride', 'FB(F)F', 'BF3', 'A boron bonded to three fluorines.'], ['Boric acid', 'OB(O)O', 'BH3O3', 'A boron with three OH groups.'],
    ['Sulfur dichloride', 'ClSCl', 'Cl2S', 'A sulfur bonded to two chlorines.'],
    ['Sulfur tetrafluoride', 'FS(F)(F)F', 'F4S', 'Sulfur can form four bonds.'],
    ['Thionyl chloride', 'O=S(Cl)Cl', 'Cl2OS', 'A sulfur with one S=O and two chlorines.'],
    ['Sulfuryl chloride', 'O=S(=O)(Cl)Cl', 'Cl2O2S', 'A sulfur with two S=O bonds and two chlorines.'],
    ['Sulfurous acid', 'O=S(O)O', 'H2O3S', 'A sulfur with one S=O and two OH groups.'],
    ['Phosgene', 'O=C(Cl)Cl', 'CCl2O', 'A carbon with a C=O and two chlorines.'],
  ]),
  ...make('Medicines', 'Medicine', [
    ['Penicillin G', 'CC1(C)SC2C(NC(=O)CC3=CC=CC=C3)C(=O)N2C1C(=O)O', 'C16H18N2O4S', 'A four-membered ring of three carbons and a nitrogen with a C=O (the β-lactam), fused to a ring containing sulfur.'],
    ['Amoxicillin', 'CC1(C)SC2C(NC(=O)C(N)C3=CC=C(O)C=C3)C(=O)N2C1C(=O)O', 'C16H19N3O5S', 'The penicillin core with an extra NH₂ and an OH-benzene group on the side chain.'],
    ['Sulfanilamide', 'NC1=CC=C(C=C1)S(N)(=O)=O', 'C6H8N2O2S', 'A benzene ring with an NH₂ on one corner and an SO₂NH₂ group on the opposite corner.'],
    ['Metformin', 'CN(C)C(=N)NC(=N)N', 'C4H11N5', 'A short chain of two linked carbons, each with C=N and N groups, and a dimethylated end.'],
    ['Lidocaine', 'CCN(CC)CC(=O)NC1=C(C)C=CC=C1C', 'C14H22N2O', 'An amide joining a benzene ring (with CH₃ on both neighbouring corners) to a CH₂ and a diethylamino group.'],
    ['Diazepam', 'CN1C(=O)CN=C(C2=CC=CC=C2)C2=C1C=CC(Cl)=C2', 'C16H13ClN2O', 'A seven-membered ring with two nitrogens, fused to a chlorine-bearing benzene ring and carrying a second phenyl ring.'],
    ['Fluoxetine', 'CNCCC(OC1=CC=C(C=C1)C(F)(F)F)C2=CC=CC=C2', 'C17H18F3NO', 'Two benzene rings on one chain: one through an oxygen and carrying a CF₃, plus an NHCH₃ at the end.'],
    ['Propranolol', 'CC(C)NCC(O)COC1=CC=CC2=CC=CC=C12', 'C16H21NO2', 'A naphthalene ring joined through an oxygen to a short chain with an OH and an isopropylamine.'],
    ['Omeprazole', 'COC1=CC2=C(C=C1)N=C(N2)S(=O)CC3=NC=C(C)C(OC)=C3C', 'C17H19N3O3S', 'A benzimidazole ring and a pyridine ring joined by a CH₂–S(=O) bridge.'],
    ['Warfarin', 'CC(=O)CC(C1=CC=CC=C1)C2=C(O)C3=CC=CC=C3OC2=O', 'C19H16O4', 'A coumarin ring system (benzene fused to a lactone) with a side chain holding a phenyl ring and a CH₃C=O.'],
  ]),
  ...make('Plastics (short segments)', 'Polymer segment', [
    ['Polyethylene (PE) segment', 'CCCCCCCCCCCC', 'C12H26', 'A real polyethylene chain has thousands of CH₂ units; this is a 12-carbon piece with CH₃ ends.'],
    ['Polypropylene (PP) segment', 'CC(C)CC(C)CC(C)C', 'C10H22', 'Three propylene units joined: a carbon chain with a CH₃ on every second carbon.'],
    ['Polyvinyl chloride (PVC) segment', 'CC(Cl)CC(Cl)CC(Cl)C', 'C7H13Cl3', 'Three vinyl chloride units joined: a carbon chain with a Cl on every second carbon.'],
    ['Polystyrene (PS) segment', 'CC(C1=CC=CC=C1)CC(C2=CC=CC=C2)C', 'C17H20', 'Two styrene units joined: a carbon chain with a benzene ring on every second carbon.'],
    ['Polyethylene terephthalate (PET) segment', 'O=C(OCCO)C1=CC=C(C=C1)C(=O)OCCO', 'C12H14O6', 'The PET repeating link: a benzene ring with an ester group on opposite corners, each ending in an ethylene glycol piece.'],
    ['Nylon-6 segment', 'NCCCCCC(=O)NCCCCCC(=O)O', 'C12H24N2O3', 'Two six-carbon units joined by an amide link (C=O–NH).'],
    ['Nylon-6,6 segment', 'NCCCCCCNC(=O)CCCCC(=O)O', 'C12H24N2O3', 'A six-carbon diamine joined by an amide to a six-carbon diacid.'],
    ['Teflon (PTFE) segment', 'FC(F)(F)C(F)(F)C(F)(F)C(F)(F)F', 'C4F10', 'A four-carbon chain with every hydrogen replaced by fluorine.'],
    ['Bakelite segment', 'OC1=CC=CC=C1CC2=C(O)C=CC=C2', 'C13H12O2', 'Two phenol rings joined by a CH₂ bridge next to each OH, the link that builds Bakelite.'],
    ['Polyacrylonitrile (PAN) segment', 'N#CC(C)CC(C#N)C', 'C7H10N2', 'Two acrylonitrile units joined: a carbon chain with a C≡N on every second carbon.'],
  ]),
  ...make('Sugars and fats', 'Sugar', [
    ['Glucose (ring form)', 'OCC1OC(O)C(O)C(O)C1O', 'C6H12O6', 'A six-membered ring of five carbons and one oxygen, with an OH on four carbons and a CH₂OH.'],
    ['Fructose (open chain)', 'OCC(=O)C(O)C(O)C(O)CO', 'C6H12O6', 'A six-carbon chain with the C=O on the second carbon (a ketone) and OH groups on the rest.'],
    ['Ribose (open chain)', 'OCC(O)C(O)C(O)C=O', 'C5H10O5', 'A five-carbon chain with a C=O at one end and OH groups on every other carbon.'],
    ['Deoxyribose (open chain)', 'OCC(O)C(O)CC=O', 'C5H10O4', 'Ribose with one OH missing, next to the C=O.'],
    ['Maltose', 'OCC1OC(OC2C(CO)OC(O)C(O)C2O)C(O)C(O)C1O', 'C12H22O11', 'Two glucose rings joined through an oxygen. Lactose, cellobiose and the repeating link of starch, glycogen and cellulose are drawn the same way here, because the kit does not show 3D handedness.'],
    ['Sucrose', 'OCC1OC(OC2(CO)OC(CO)C(O)C2O)C(O)C(O)C1O', 'C12H22O11', 'A glucose ring joined through an oxygen to a five-membered fructose ring.'],
  ]),
  ...make('Sugars and fats', 'Fatty acid', [
    ['Palmitic acid', 'CCCCCCCCCCCCCCCC(=O)O', 'C16H32O2', 'A 16-carbon chain with no C=C bonds, ending in COOH.'],
    ['Stearic acid', 'CCCCCCCCCCCCCCCCCC(=O)O', 'C18H36O2', 'An 18-carbon chain with no C=C bonds, ending in COOH.'],
    ['Oleic acid', 'CCCCCCCCC=CCCCCCCCC(=O)O', 'C18H34O2', 'An 18-carbon chain with one C=C in the middle (between carbons 9 and 10), ending in COOH.'],
    ['Linoleic acid', 'CCCCCC=CCC=CCCCCCCCC(=O)O', 'C18H32O2', 'An 18-carbon chain with two C=C bonds separated by one CH₂, ending in COOH.'],
    ['Linolenic acid', 'CCC=CCC=CCC=CCCCCCCCC(=O)O', 'C18H30O2', 'An 18-carbon chain with three C=C bonds, each pair separated by one CH₂, ending in COOH.'],
    ['Triacetin', 'CC(=O)OCC(OC(C)=O)COC(C)=O', 'C9H14O6', 'The simplest triglyceride: glycerol with an acetate on each of its three OH groups. Real fats carry long fatty-acid chains instead.'],
    ['Cholesterol', 'CC(CCCC(C)C)C1CCC2C1(CCC3C2CC=C4C3(CCC(C4)O)C)C', 'C27H46O', 'Four fused rings (three of six carbons, one of five) with an OH at one end and a branched carbon tail at the other.'],
  ]),
  ...make('Vitamins and biomolecules', 'Vitamin', [
    ['Retinol (vitamin A)', 'CC1=C(C(CCC1)(C)C)C=CC(C)=CC=CC(C)=CCO', 'C20H30O', 'A six-carbon ring joined to a long chain of alternating double bonds that ends in CH₂OH.'],
    ['Niacin (vitamin B3)', 'OC(=O)C1=CN=CC=C1', 'C6H5NO2', 'A pyridine ring with a COOH group on the carbon next to the carbon beside the nitrogen.'],
    ['Pyridoxine (vitamin B6)', 'CC1=NC=C(CO)C(CO)=C1O', 'C8H11NO3', 'A pyridine ring carrying a CH₃, an OH and two CH₂OH groups.'],
    ['Riboflavin (vitamin B2)', 'CC1=CC2=C(C=C1C)N(CC(O)C(O)C(O)CO)C3=NC(=O)NC(=O)C3=N2', 'C17H20N4O6', 'Three fused rings with two CH₃ groups, carrying a sugar-alcohol chain (ribityl) on a nitrogen.'],
    ['Folic acid (vitamin B9)', 'NC1=NC2=NC=C(CNC3=CC=C(C=C3)C(=O)NC(CCC(O)=O)C(O)=O)N=C2C(=O)N1', 'C19H19N7O6', 'A two-ring pterin unit, a benzene ring, and a glutamic acid tail, joined in a row.'],
    ['Cholecalciferol (vitamin D3)', 'CC(CCCC(C)C)C1CCC2C1(CCCC2=CC=C3CC(O)CCC3=C)C', 'C27H44O', 'Cholesterol with one ring opened into a chain of alternating double bonds.'],
    ['Tocopherol (vitamin E)', 'CC1=C(C)C2=C(CCC(C)(CCCC(C)CCCC(C)CCCC(C)C)O2)C(C)=C1O', 'C29H50O2', 'A benzene ring with an OH fused to an oxygen ring, with a long branched carbon tail.'],
    ['Phylloquinone (vitamin K1)', 'CC1=C(CC=C(C)CCCC(C)CCCC(C)CCCC(C)C)C(=O)C2=CC=CC=C2C1=O', 'C31H46O2', 'A naphthoquinone (two C=O groups on a fused ring pair) with a long branched carbon tail.'],
  ]),
  ...make('Vitamins and biomolecules', 'Nucleobase', [
    ['Adenine', 'NC1=NC=NC2=C1N=CN2', 'C5H5N5', 'A six-membered ring fused to a five-membered ring, five nitrogens in total, one of them an NH₂.'],
    ['Guanine', 'NC1=NC2=C(N=CN2)C(=O)N1', 'C5H5N5O', 'Adenine-like fused rings with a C=O on the six-membered ring and an NH₂.'],
    ['Cytosine', 'NC1=NC(=O)NC=C1', 'C4H5N3O', 'A single six-membered ring with two nitrogens, a C=O and an NH₂.'],
    ['Thymine', 'CC1=CNC(=O)NC1=O', 'C5H6N2O2', 'A six-membered ring with two nitrogens, two C=O groups and a CH₃.'],
    ['Uracil', 'O=C1C=CNC(=O)N1', 'C4H4N2O2', 'Thymine without its CH₃ group.'],
  ]),
  ...make('Vitamins and biomolecules', 'Nucleoside', [
    ['Adenosine', 'NC1=NC=NC2=C1N=CN2C3OC(CO)C(O)C3O', 'C10H13N5O4', 'Adenine joined to a five-membered ribose ring.'],
    ['AMP', 'NC1=NC=NC2=C1N=CN2C3OC(COP(O)(O)=O)C(O)C3O', 'C10H14N5O7P', 'Adenosine with one phosphate group on the CH₂ of the ribose.'],
    ['ADP', 'NC1=NC=NC2=C1N=CN2C3OC(COP(O)(=O)OP(O)(O)=O)C(O)C3O', 'C10H15N5O10P2', 'Adenosine with two phosphate groups joined in a row.'],
    ['ATP', 'NC1=NC=NC2=C1N=CN2C3OC(COP(O)(=O)OP(O)(=O)OP(O)(O)=O)C(O)C3O', 'C10H16N5O13P3', 'Adenosine with three phosphate groups joined in a row.'],
  ]),
  ...make('Natural compounds', 'Natural product', [
    ['Morphine', 'CN1CCC23C4C1CC5=C2C(=C(C=C5)O)OC3C(C=C4)O', 'C17H19NO3', 'Five fused rings built around a benzene ring, with an N-methyl group, an OH on the benzene ring and an OH on the other side.'],
    ['Codeine', 'CN1CCC23C4C1CC5=C2C(=C(C=C5)OC)OC3C(C=C4)O', 'C18H21NO3', 'Morphine with the benzene-ring OH turned into an OCH₃.'],
    ['Quinine', 'COC1=CC2=C(C=C1)N=CC=C2C(O)C3CC4CCN3CC4C=C', 'C20H24N2O2', 'A methoxy-quinoline ring joined through a CH(OH) to a cage that holds a nitrogen and a vinyl group.'],
    ['Menthol', 'CC1CCC(C(C)C)C(O)C1', 'C10H20O', 'A cyclohexane ring with a CH₃, an OH and an isopropyl group.'],
    ['Camphor', 'CC1(C)C2CCC1(C)C(=O)C2', 'C10H16O', 'A bridged two-ring cage with a C=O and three CH₃ groups.'],
    ['Vanillin', 'COC1=C(O)C=CC(C=O)=C1', 'C8H8O3', 'A benzene ring with an aldehyde (CHO), an OH and an OCH₃.'],
    ['Eugenol', 'COC1=C(O)C=CC(CC=C)=C1', 'C10H12O2', 'A benzene ring with an OH, an OCH₃ and an allyl group (CH₂–CH=CH₂).'],
    ['Curcumin', 'COC1=C(O)C=CC(C=CC(=O)CC(=O)C=CC2=CC(OC)=C(O)C=C2)=C1', 'C21H20O6', 'Two OH/OCH₃ benzene rings joined by a seven-carbon chain with two C=C and two C=O groups.'],
    ['Resveratrol', 'OC1=CC=C(C=CC2=CC(O)=CC(O)=C2)C=C1', 'C14H12O3', 'Two benzene rings (with one and two OH groups) joined by a C=C.'],
    ['Capsaicin', 'COC1=C(O)C=CC(CNC(=O)CCCCC=CC(C)C)=C1', 'C18H27NO3', 'A benzene ring with OH and OCH₃, joined through CH₂ and an amide to a chain with a C=C.'],
    ['Limonene', 'CC1=CCC(CC1)C(C)=C', 'C10H16', 'A cyclohexene ring with a CH₃ and an isopropenyl group.'],
    ['Atropine', 'CN1C2CCC1CC(C2)OC(=O)C(CO)C3=CC=CC=C3', 'C17H23NO3', 'A bridged ring holding an N-methyl, joined through an ester to a phenyl-bearing chain with an OH.'],
    ['Paclitaxel (Taxol)', 'CC1=C2C(C(=O)C3(C(CC4C(C3C(C(C2(C)C)(CC1OC(=O)C(C(C5=CC=CC=C5)NC(=O)C6=CC=CC=C6)O)O)OC(=O)C7=CC=CC=C7)(CO4)OC(=O)C)O)C)OC(=O)C', 'C47H51NO14', 'A large ring system with three benzene rings and several ester groups. It has 113 atoms, so building it is a real test.'],
  ]),
];

/** Other names people search for; the search box matches these as well as the main name. */
export const molecularAliases: Record<string, string[]> = {
  'But-1-ene': ['1-butene'], 'But-2-ene': ['2-butene'], 'Pent-1-ene': ['1-pentene'], 'Pent-2-ene': ['2-pentene'],
  'But-1-yne': ['1-butyne'], 'But-2-yne': ['2-butyne'], 'Acetylene': ['ethyne'],
  'Propan-1-ol': ['propanol', '1-propanol'], 'Butan-1-ol': ['butanol', '1-butanol'], 'Propan-2-ol': ['isopropanol'],
  'Ethylene glycol': ['ethane-1,2-diol'], 'Glycerol': ['glycerine', 'propane-1,2,3-triol'],
  'Aspirin': ['acetylsalicylic acid'], 'Glucose (open chain)': ['glucose'], 'Glucose (ring form)': ['glucose'], 'Maltose': ['lactose', 'cellobiose', 'cellulose', 'starch', 'glycogen'],
  'Polyethylene (PE) segment': ['pe', 'polyethylene'], 'Teflon (PTFE) segment': ['ptfe'], 'Vitamin C': ['ascorbic acid'], 'Retinol (vitamin A)': ['vitamin a'], 'Niacin (vitamin B3)': ['vitamin b3'], 'Pyridoxine (vitamin B6)': ['vitamin b6'], 'Riboflavin (vitamin B2)': ['vitamin b2'], 'Folic acid (vitamin B9)': ['vitamin b9'], 'Cholecalciferol (vitamin D3)': ['vitamin d3'], 'Tocopherol (vitamin E)': ['vitamin e'], 'Phylloquinone (vitamin K1)': ['vitamin k1'], 'Triacetin': ['triglyceride', 'triglycerides'], 'Paclitaxel (Taxol)': ['taxol'], 'Penicillin G': ['penicillin'], 'Paracetamol': ['acetaminophen'], 'Ibuprofen': ['advil'], 'Propanoic acid': ['propionic acid'], 'Butanoic acid': ['butyric acid'],
  'o-Xylene': ['xylene'], 'm-Xylene': ['xylene'], 'p-Xylene': ['xylene'],
  'Ethene': ['ethylene'], 'Propene': ['propylene'], 'Phenol': ['hydroxybenzene'], 'Aniline': ['aminobenzene', 'phenylamine'],
};
