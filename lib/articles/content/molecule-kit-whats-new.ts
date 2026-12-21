export const moleculeKitWhatsNew = `
The Molecule Kit started as two small labs: a builder where students attach atoms, and a shapes explorer for VSEPR. This month it grew into something closer to a full molecule workbench. There is now a searchable library of 474 molecules, ions and crystals, a rebuilt Molecule Builder that tells you what you have made, and a page for each molecule that explains what it is, not only what it looks like.

This article walks through what changed, why we changed it, and how a student or teacher can use each part. Everything described here is free and runs in the browser.

## One library for every molecule

Before this update, the Molecular Geometry 3D Explorer opened on a long drop-down list. Finding caffeine meant scrolling past dozens of unrelated names. The page now opens on a library: a grid of cards, each showing a small 3D picture of the molecule, its formula and its name.

You can search by name, by formula or by a common alternative name, so “C3H8”, “isopropanol” and “ascorbic acid” all find the molecule you mean. Chips under the search box narrow the grid to a family such as Hydrocarbons, Amino acids, Medicines or Solids and crystals. In total the library holds 474 entries: 365 molecules you can also build yourself, the molecules and ions from the VSEPR shapes chart that are not among them, and 14 crystal structures such as sodium chloride and diamond.

Formulas are now written the way chemists write them, with real subscripts, so propane reads C₃H₈ rather than C3H8.

## A page for each molecule

Tapping a card opens that molecule in 3D. For the 117 VSEPR molecules and ions, the page keeps the shape readout: the molecular shape, the bond angle, the bond length and the number of lone pairs. For everything else, it shows the formula, molar mass, atom count and bond count, and the family it belongs to.

The Show more button opens a sheet written for that molecule. For the library molecules it gives a short, hand-written fact: what the substance is used for, where it occurs, and what state it is in at room temperature. Below that, the sheet works out some details directly from the molecule’s bonds: how much of its mass each element contributes, which functional groups it contains, how many rings it has, and its degrees of unsaturation. It also lists isomers, other molecules in the library that share the formula but join their atoms differently. Ethanol and dimethyl ether are the classic pair; the sheet for either one names the other.

From any molecule, Edit in Builder opens an editable copy, so a student can change it and watch the formula change.

## A Builder that checks your work

The Molecule Builder was rearranged around the way people actually build. It now has five tabs: Build, Atoms, Check, Challenges and Saved.

Build is for choosing an element and attaching it. Atoms lists every atom in the structure with its bond count and a plain statement of whether it is complete, so a carbon with three bonds is flagged at once. A Fill H button adds hydrogens wherever a bond is missing, which makes it quick to turn a skeleton into a finished molecule.

Check is the new part most teachers have asked about. When a structure is complete, Check compares it with the 365 molecules in the kit and names the one it matches, then shows the same fact and structure details as the library. A student who builds ethanol is told it is ethanol, and is also told that dimethyl ether has the same formula. That small moment, where two different structures turn out to share one formula, is where isomers stop being a vocabulary word.

## Challenges that push you to build

The Challenges tab turns the library into a set of 347 targets. Each challenge names a molecule and gives a checklist of what the finished structure needs: how many atoms of each element, how many double or triple bonds, that every atom has its usual number of bonds, and that everything is joined in one molecule. The list ticks off as you build, and a solved challenge is remembered on your device. A daily build also picks one target each day.

Two rules keep challenges honest. A molecule opened from the library does not count as a solution, and neither does an imported file, because the point is to build the structure yourself. And structures are matched by their bonds, not by where the atoms sit on screen, so a correct molecule built in any orientation is recognised.

## Compare and react

The Molecule page has two more tabs beside the library. Compare puts any two molecules side by side and highlights what differs in formula, mass, atom count and bond count. It works well for pairs such as methane and ammonia, or ethanol and ethanoic acid.

Reactions plays 110 reactions as short animations in which atoms rearrange, with a table underneath that counts atoms on each side so students can see that nothing is lost. Each reaction has an Open in Builder button, so a product such as carbon dioxide can be examined and edited.

## Where to start

If you teach, open the library, search “ammonia”, and ask the class to predict its shape from a Lewis structure before you show it. Then open caffeine and ask what is different: it has no single central atom, so VSEPR does not describe it with one shape, and the Show more sheet explains its rings instead. For a deeper lesson plan, see [how to teach molecules with a 3D molecule kit](/en/articles/how-to-teach-molecules-with-a-3d-molecule-kit).

If you are a student, try the Builder first: make water, press Check, and see what it says. Then open the [Molecular Geometry 3D Explorer](/en/simulations/molecular-geometry-3d) and compare your water with the 104.5° bond angle the model reports. [OpenStax Chemistry 2e](https://openstax.org/books/chemistry-2e/pages/7-6-molecular-structure-and-polarity) explains the theory behind that number if you want to read further.

## What the kit does not do

The models are teaching tools. Bond lengths and angles in the larger molecules are tidied for viewing rather than measured, mirror-image forms look identical, and the Builder does not predict whether a structure is stable or how it would react. The facts and structure details are written to be accurate and checked against the molecule’s bonds, but they are a starting point for study, not a substitute for a textbook. Try the [Molecule Builder 3D](/en/simulations/molecule-builder-3d) and tell us what you would like it to do next.
`;
