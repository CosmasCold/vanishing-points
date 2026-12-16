const THREE = require('three');
const { GLTFLoader } = require('three/examples/jsm/loaders/GLTFLoader.js');
const loader = new GLTFLoader();
loader.load('C:/Users/gfrei/OneDrive/Desktop/vanishing-points/public/objects/investigator/investigator-surveyor.glb', function (gltf) {
  const scene = gltf.scene;
  console.log('=== GLB Scene Analysis ===');
  console.log('Total objects:', scene.children.length);
  
  // Collect all meshes
  const meshes = [];
  scene.traverse((object) => {
    if (object.isMesh) {
      const mesh = object;
      const name = object.name || 'unnamed';
      const geometry = mesh.geometry;
      const material = mesh.material;
      let triCount = 0;
      if (geometry && geometry.index) {
        triCount = geometry.index.count / 3;
      } else if (geometry && geometry.attributes.position) {
        triCount = geometry.attributes.position.count / 3;
      }
      meshes.push({ name, vertices: geometry?.attributes.position?.count || 0, tris: triCount });
      console.log(`Mesh: ${name}, Vertices: ${geometry?.attributes.position?.count || 0}, Tris: ${triCount}`);
      if (material) {
        console.log(`  Material: ${material.name}`);
        if (material.map) console.log(`  Map: ${material.map.width}x${material.map.height}`);
        if (material.normalMap) console.log(`  NormalMap: ${material.normalMap?.width || 'no width'}`);
        if (material.roughnessMap) console.log(`  RoughnessMap: ${material.roughnessMap?.width || 'no width'}`);
        if (material.metalnessMap) console.log(`  MetalnessMap: ${material.metalnessMap?.width || 'no width'}`);
      }
    }
  });
  
  console.log('\n=== Checking head-only meshes ===');
  const headOnly = ['Investigator_Hair', 'Investigator_Beard', 'Investigator_Glasses', 'Investigator_Eyes', 'Investigator_Eyebrows', 'Investigator_Eyelashes', 'Investigator_HeadSkin', 'Investigator_NeckSkin', 'Investigator_JacketCollar', 'Investigator_ShirtCollar'];
  headOnly.forEach(name => {
    const mesh = scene.getObjectByName(name);
    if (mesh) {
      console.log(`Found: ${mesh.name}, Meshes: ${mesh.isMesh}, Vertices: ${mesh.geometry?.attributes.position?.count || 0}`);
    } else {
      console.log(`Not found: ${name}`);
    }
  });
}, function (xhr) { console.log((xhr.loaded / xhr.total * 100) + '% loaded'); }, function (error) { console.error('Error loading GLB:', error); });
