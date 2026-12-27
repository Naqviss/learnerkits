import * as THREE from "three";
import { phospholipid, proteins } from "@/lib/simulations/biologyLabs/membraneStructures.json";

export function createMembraneModel() {
  const model = new THREE.Group();
  const atom = new THREE.SphereGeometry(1, 8, 6);
  const heads = new THREE.MeshStandardMaterial({color:0x4cb9d5,roughness:.45});
  const tails = new THREE.MeshStandardMaterial({color:0xb6a687,roughness:.7});
  const byRegion = [[], []] as THREE.Matrix4[][];
  const transform = new THREE.Object3D();
  for (const side of [-1,1]) {
    for (let row = -3; row <= 3; row++) {
      for (let column = -8; column <= 8; column++) {
        const x = (column + (row % 2) * .35) * .62;
        const z = row * .60;
        if (Math.hypot(x,z) < 1.7) continue;
        const angle = (row * 19 + column * 11 + side) * .8;
        for (const [ax,ay,az,head] of phospholipid) {
          transform.position.set(
            x+(ax*Math.cos(angle)-az*Math.sin(angle))*.053,
            side*(1.04+ay*.053),
            z+(ax*Math.sin(angle)+az*Math.cos(angle))*.053,
          );
          transform.scale.setScalar(head?.10:.076);
          transform.updateMatrix();
          byRegion[head].push(transform.matrix.clone());
        }
      }
    }
  }
  byRegion.forEach((matrices,region)=>{
    const atoms = new THREE.InstancedMesh(atom,region?heads:tails,matrices.length);
    matrices.forEach((matrix,i)=>atoms.setMatrixAt(i,matrix));
    model.add(atoms);
  });

  const colors=[0x8c69d7,0x5d77db,0xc16cbe,0x9385e2];
  const proteinModels=proteins.map(chains=>{
    const protein=new THREE.Group();
    chains.forEach((chain,i)=>{
      const material=new THREE.MeshStandardMaterial({color:colors[i%colors.length],roughness:.55});
      let segment:THREE.Vector3[]=[];
      function addSegment() {
        if(segment.length<2)return;
        const backbone=new THREE.CatmullRomCurve3(segment);
        protein.add(new THREE.Mesh(new THREE.TubeGeometry(backbone,segment.length*2,.095,6),material));
      }
      for(const coordinates of chain){
        const point=new THREE.Vector3().fromArray(coordinates).multiplyScalar(.054);
        if(segment.length && point.distanceTo(segment[segment.length-1])>.34){
          addSegment();
          segment=[];
        }
        segment.push(point);
      }
      addSegment();
    });
    model.add(protein);
    return protein;
  });
  return {model,proteinModels};
}
