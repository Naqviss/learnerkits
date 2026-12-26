import { readFileSync, writeFileSync } from "node:fs";
import { Quaternion, Vector3 } from "three";

const [lipidFile, ...proteinFiles] = process.argv.slice(2);
if (!lipidFile || proteinFiles.length !== 3) {
  throw new Error("Pass 6QEX and the OPM-oriented 1J4N, 4PYP and 3WGV PDB files.");
}

function coordinates(line) {
  return new Vector3(...[30, 38, 46].map(start => Number(line.slice(start, start + 8))));
}

const round = vector => vector.toArray().map(x => Number(x.toFixed(2)));
const lipid = readFileSync(lipidFile, "utf8").split("\n")
  .filter(line => line.startsWith("HETATM") && line.slice(17, 26) === "3PE A1321")
  .map(line => ({ name: line.slice(12, 16).trim(), position: coordinates(line) }));
const phosphate = lipid.find(atom => atom.name === "P").position;
const tailTips = lipid.filter(atom => ["C2C", "C3C"].includes(atom.name));
if (tailTips.length !== 2) throw new Error("Expected both lipid tails in 6QEX residue A1321.");
const tailCenter = tailTips[0].position.clone().lerp(tailTips[1].position, .5);
const axis = phosphate.clone().sub(tailCenter).normalize();
const upright = new Quaternion().setFromUnitVectors(axis, new Vector3(0, 1, 0));
const head = new Set(["P", "N", "O11", "O12", "O13", "O14", "C11", "C12"]);
const phospholipid = lipid.map(({name,position}) => [
  ...round(position.sub(phosphate).applyQuaternion(upright)), head.has(name) ? 1 : 0,
]);

// OPM places the bilayer midplane at Z=0. Map that axis to scene Y.
const proteins = proteinFiles.map(file => {
  const chains = new Map();
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.startsWith("ATOM") || line.slice(12, 16).trim() !== "CA" || ![" ", "A"].includes(line[16])) continue;
    const chain = line[21];
    if (!chains.has(chain)) chains.set(chain, []);
    chains.get(chain).push(coordinates(line));
  }
  const points = [...chains.values()].flat();
  const center = points.reduce((sum,point) => sum.add(point),new Vector3()).divideScalar(points.length);
  return [...chains.values()].map(chain => chain.map(({ x,y,z }) => round(new Vector3(x-center.x,z,center.y-y))));
});

writeFileSync("lib/simulations/biologyLabs/membraneStructures.json", JSON.stringify({phospholipid,proteins}));
