import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";


class NodeFileReader {
  result = null;
  onloadend = null;

  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = result;
      this.onloadend?.({ target: this });
    });
  }

  readAsDataURL(blob) {
    blob.arrayBuffer().then((result) => {
      this.result = `data:${blob.type};base64,${Buffer.from(result).toString("base64")}`;
      this.onloadend?.({ target: this });
    });
  }
}

globalThis.FileReader ??= NodeFileReader;


const archive = path.resolve(process.argv[2]);
const range = (first,last) => Array.from({length:last-first+1},(_,i)=>first+i);
const groups = {
  outline:[2810],
  skeleton:range(3152,3395),
  brain:range(1732,1842),
  airways:[...range(2441,2459),2539,2540,2541],
  diaphragm:[3131],
  heart:[2422,2423,2438,2439,3411,3413,2966,3645],
  liver:[2816,...range(2818,2824)],
  gallbladder:[2817],
  pancreas:[2629],
  stomach:[2563,2564],
  intestines:[2565,2566,2567,2571,2572,...range(2573,2628)],
  kidneys:[3145,3147],
  bladder:[3144,3146,3149],
};
const files = new Set(execFileSync("unzip",["-Z1",archive],{encoding:"utf8"}).split("\n"));
await MeshoptSimplifier.ready;
const body = new THREE.Group();
for(const [name,ids] of Object.entries(groups)){
  const positions=[],indices=[];
  for(const id of ids){
    const entry="partof_BP3D_4.0_obj_99/FJ"+id+".obj";
    if(!files.has(entry))continue;
    const data=execFileSync("unzip",["-p",archive,entry],{encoding:"utf8",maxBuffer:64000000});
    const offset=positions.length/3-1;
    for(const line of data.split("\n")){
      if(line.startsWith("v ")){
        const [,x,y,z]=line.split(/\s+/).map(Number);
        positions.push(x,z-780,-y-100);
      }
      if(line.startsWith("f ")){
        const face=line.trim().split(/\s+/).slice(1).map(v=>parseInt(v,10)+offset);
        for(let i=2;i<face.length;i++)indices.push(face[0],face[i-1],face[i]);
      }
    }
  }
  const vertices=new Float32Array(positions);
  const target=name==="skeleton"?180000:72000;
  const [faces]=MeshoptSimplifier.simplify(new Uint32Array(indices),vertices,3,Math.min(indices.length,target),.002);
  const [remap,count]=MeshoptSimplifier.compactMesh(faces);
  const compact=new Float32Array(count*3);
  remap.forEach((index,i)=>{if(index<count)compact.set(vertices.subarray(i*3,i*3+3),index*3);});
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.BufferAttribute(compact,3));
  geometry.setIndex(Array.from(faces));
  geometry.computeVertexNormals();
  const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial());
  mesh.name=name;
  body.add(mesh);
  console.log(name,count,faces.length/3);
}
const file=await new GLTFExporter().parseAsync(body,{binary:true});
fs.writeFileSync("public/models/biology/body-atlas.glb",Buffer.from(file));
