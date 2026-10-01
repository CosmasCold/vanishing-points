const fs = require('fs');

// We already know the FBX raw bounds and geometry from find_mesh_extents and inspect_fbx_in_meters.
// Let's compute the transformed coordinates for the right stringer (X ~ 0.70).
const scaleX = 1.40 / 1301.34566; // 0.001075809
const scaleY = 3.20 / 2708.81738; // 0.001181327
const scaleZ = 4.86 / 3282.5355;  // 0.001480563
const posX = 0.00;
const posY = 0.60;
const posZ = -1.63;

console.log("Transformed Stair Parameters:");
console.log("scaleX:", scaleX);
console.log("scaleY:", scaleY);
console.log("scaleZ:", scaleZ);
console.log("Bottom of stairs (Z = 0.80):");
console.log("  Raw Z = +1641.27 mm -> World Z =", posZ + 1641.2677 * scaleZ);
console.log("Top landing (Z = -4.06):");
console.log("  Raw Z = -1641.27 mm -> World Z =", posZ - 1641.2678 * scaleZ);
console.log("Top landing tread Y (Raw Y = 2708.82 mm):");
console.log("  World Y =", posY + 2708.8174 * scaleY);
console.log("Base Y (Raw Y = 0 mm):");
console.log("  World Y =", posY + 0 * scaleY);

