'use strict';
// Built-in shapes for the items the game draws in code (chests, banners, shields, heads, beds ...).
// Newer jars (26.x) carry readable model classes and the app reads these shapes straight from them
// (see classvm.js). Older jars are obfuscated, so these stand-ins are used instead. They are plain box
// sizes and texture offsets in the same format classvm.js produces; the pictures still come from the
// player's own jar.

const HALF_PI = Math.PI / 2;
const rotX = (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const rotZX = (z, x) => { // Mojang PartPose rotation order: Z * Y * X (Y = 0 here)
  const cz = Math.cos(z), sz = Math.sin(z), cx = Math.cos(x), sx = Math.sin(x);
  return [cz, -sz * cx, sz * sx, sz, cz * cx, -cz * sx, 0, sx, cx];
};

const BOXES = {
  shulker: [
    { uv: [0, 0], box: [-8, -16, -8, 16, 12, 16], pos: [0, 24, 0], path: '/root/lid' },
    { uv: [0, 28], box: [-8, -8, -8, 16, 8, 16], pos: [0, 24, 0], path: '/root/base' },
  ],
  banner: [
    { uv: [44, 0], box: [-1, -42, -1, 2, 42, 2], pos: [0, 0, 0], path: '/root/pole' },
    { uv: [0, 42], box: [-10, -44, -1, 20, 2, 2], pos: [0, 0, 0], path: '/root/bar' },
  ],
  bannerflag: [
    { uv: [0, 0], box: [-10, 0, -2, 20, 40, 1], pos: [0, -44, 0], path: '/root/flag' },
  ],
  chest: [
    { uv: [0, 19], box: [1, 0, 1, 14, 10, 14], pos: [0, 0, 0], path: '/root/bottom' },
    { uv: [0, 0], box: [1, 0, 0, 14, 5, 14], pos: [0, 9, 1], path: '/root/lid' },
    { uv: [0, 0], box: [7, -2, 14, 2, 4, 1], pos: [0, 9, 1], path: '/root/lock' },
  ],
  shield: [
    { uv: [0, 0], box: [-6, -11, -2, 12, 22, 1], pos: [0, 0, 0], path: '/root/plate' },
    { uv: [26, 0], box: [-1, -3, -1, 2, 6, 6], pos: [0, 0, 0], path: '/root/handle' },
  ],
  conduit: [
    { uv: [0, 0], box: [-3, -3, -3, 6, 6, 6], pos: [0, 0, 0], path: '/root/shell' },
  ],
  pot_base: [
    { uv: [0, 0], box: [4, 17, 4, 8, 3, 8], pos: [0, 37, 16], grow: -0.1, M: [1, 0, 0, 0, -1, 0, 0, 0, -1], path: '/root/neck' },
    { uv: [0, 5], box: [5, 20, 5, 6, 1, 6], pos: [0, 37, 16], grow: 0.2, M: [1, 0, 0, 0, -1, 0, 0, 0, -1], path: '/root/neck' },
    { uv: [-14, 13], box: [0, 0, 0, 14, 0, 14], pos: [1, 16, 1], path: '/root/top' },
    { uv: [-14, 13], box: [0, 0, 0, 14, 0, 14], pos: [1, 0, 1], path: '/root/bottom' },
  ],
  pot_side: [
    { uv: [1, 0], box: [0, 0, 0, 14, 16, 0], pos: [15, 16, 1], M: [-1, 0, 0, 0, -1, 0, 0, 0, 1], path: '/root/back' },
    { uv: [1, 0], box: [0, 0, 0, 14, 16, 0], pos: [1, 16, 1], M: [0, 0, 1, 0, -1, 0, 1, 0, 0], path: '/root/left' },
    { uv: [1, 0], box: [0, 0, 0, 14, 16, 0], pos: [15, 16, 15], M: [0, 0, -1, 0, -1, 0, -1, 0, 0], path: '/root/right' },
    { uv: [1, 0], box: [0, 0, 0, 14, 16, 0], pos: [1, 16, 15], M: [1, 0, 0, 0, -1, 0, 0, 0, -1], path: '/root/front' },
  ],
  skull_m: [
    { uv: [0, 0], box: [-4, -8, -4, 8, 8, 8], pos: [0, 0, 0], path: '/root/head' },
  ],
  skull_h: [
    { uv: [0, 0], box: [-4, -8, -4, 8, 8, 8], pos: [0, 0, 0], path: '/root/head' },
    { uv: [32, 0], box: [-4, -8, -4, 8, 8, 8], pos: [0, 0, 0], grow: 0.25, path: '/root/head/hat' },
  ],
  dragon: [
    { uv: [176, 44], box: [-6, -1, -24, 12, 5, 16], pos: [0, -7.98667, 0], path: '/root/head' },
    { uv: [112, 30], box: [-8, -8, -10, 16, 16, 16], pos: [0, -7.98667, 0], path: '/root/head' },
    { uv: [0, 0], box: [-5, -12, -4, 2, 4, 6], pos: [0, -7.98667, 0], mirror: true, path: '/root/head' },
    { uv: [112, 0], box: [-5, -3, -22, 2, 2, 4], pos: [0, -7.98667, 0], mirror: true, path: '/root/head' },
    { uv: [0, 0], box: [3, -12, -4, 2, 4, 6], pos: [0, -7.98667, 0], path: '/root/head' },
    { uv: [112, 0], box: [3, -3, -22, 2, 2, 4], pos: [0, -7.98667, 0], path: '/root/head' },
    { uv: [176, 65], box: [-6, 0, -16, 12, 4, 16], pos: [0, -3.98667, -8], path: '/root/head/jaw' },
  ],
  piglin: [
    { uv: [0, 0], box: [-5, -8, -4, 10, 8, 8], pos: [0, 0, 0], path: '/root/head' },
    { uv: [31, 1], box: [-2, -4, -5, 4, 4, 1], pos: [0, 0, 0], path: '/root/head' },
    { uv: [2, 4], box: [2, -2, -5, 1, 2, 1], pos: [0, 0, 0], path: '/root/head' },
    { uv: [2, 0], box: [-3, -2, -5, 1, 2, 1], pos: [0, 0, 0], path: '/root/head' },
    { uv: [51, 6], box: [0, 0, -2, 1, 5, 4], pos: [4.5, -6, 0], M: [0.866025, 0.5, 0, -0.5, 0.866025, 0, 0, 0, 1], path: '/root/head/left_ear' },
    { uv: [39, 6], box: [-1, 0, -2, 1, 5, 4], pos: [-4.5, -6, 0], M: [0.866025, -0.5, 0, 0.5, 0.866025, 0, 0, 0, 1], path: '/root/head/right_ear' },
  ],  // Copper golem statues (1.21.9 and newer), one per pose
  golem_createBodyLayer: [
    { uv: [0, 15], box: [-4, -6, -3, 8, 6, 6], pos: [0, -5, 0], path: '/root/body' },
    { uv: [0, 0], box: [-4, -5, -5, 8, 5, 10], pos: [0, -11, 0], grow: 0.015, path: '/root/body/head' },
    { uv: [56, 0], box: [-1, -2, -6, 2, 3, 2], pos: [0, -11, 0], path: '/root/body/head' },
    { uv: [37, 8], box: [-1, -9, -1, 2, 4, 2], pos: [0, -11, 0], grow: -0.015, path: '/root/body/head' },
    { uv: [37, 0], box: [-2, -13, -2, 4, 4, 4], pos: [0, -11, 0], grow: -0.015, path: '/root/body/head' },
    { uv: [36, 16], box: [-3, -1, -2, 3, 10, 4], pos: [-4, -11, 0], path: '/root/body/right_arm' },
    { uv: [50, 16], box: [0, -1, -2, 3, 10, 4], pos: [4, -11, 0], path: '/root/body/left_arm' },
    { uv: [0, 27], box: [-4, 0, -2, 4, 5, 4], pos: [0, -5, 0], path: '/root/right_leg' },
    { uv: [16, 27], box: [0, 0, -2, 4, 5, 4], pos: [0, -5, 0], path: '/root/left_leg' },
  ],
  golem_createSittingPoseBodyLayer: [
    { uv: [3, 19], box: [-3, -4, -4.525, 6, 1, 6], pos: [0, -3, 2.325], path: '/root/body' },
    { uv: [0, 15], box: [-4, -3, -3.525, 8, 6, 6], pos: [0, -3, 2.325], path: '/root/body' },
    { uv: [3, 18], box: [-4, -3, -2.2, 8, 6, 3], pos: [0, -4, -2], M: [-1, -0.000007, 0, 0.000007, -1, 0, 0, 0, 1], path: '/root/body/body_r1' },
    { uv: [37, 8], box: [-1, -7, -3.3, 2, 4, 2], pos: [0, -9, 2.125], grow: -0.015, path: '/root/body/head' },
    { uv: [37, 0], box: [-2, -11, -4.3, 4, 4, 4], pos: [0, -9, 2.125], grow: -0.015, path: '/root/body/head' },
    { uv: [0, 0], box: [-4, -3, -7.325, 8, 5, 10], pos: [0, -9, 2.125], path: '/root/body/head' },
    { uv: [56, 0], box: [-1, 0, -8.325, 2, 3, 2], pos: [0, -9, 2.125], path: '/root/body/head' },
    { uv: [36, 16], box: [-3.075, -0.9733, -1.9966, 3, 10, 4], pos: [-4, -8.569692, 0.671315], M: [1, 0, 0, 0, 0.819132, 0.573605, 0, -0.573605, 0.819132], path: '/root/body/right_arm/right_arm_r1' },
    { uv: [50, 16], box: [0.075, -1.0443, -1.8997, 3, 10, 4], pos: [4, -8.567214, 0.551135], M: [1, 0, 0, 0, 0.819132, 0.573605, 0, -0.573605, 0.819132], path: '/root/body/left_arm/left_arm_r1' },
    { uv: [0, 27], box: [-2, 0.975, 0, 4, 5, 4], pos: [-2.05, -4, -1], M: [1, 0, 0, 0, -0.000004, 1, 0, -1, -0.000004], path: '/root/right_leg/right_leg_r1' },
    { uv: [16, 27], box: [-2, 0.975, 0, 4, 5, 4], pos: [2.05, -4, -1], M: [1, 0, 0, 0, -0.000004, 1, 0, -1, -0.000004], path: '/root/left_leg/left_leg_r1' },
  ],
  golem_createRunningPoseBodyLayer: [
    { uv: [0, 15], box: [-4.02, -6.116, -3.5, 8, 6, 6], pos: [0.036, -4.9, 0.7], M: [0.996947, 0.076491, -0.015681, -0.07782, 0.98981, -0.119251, 0.0064, 0.120107, 0.99274], path: '/root/body/body_r1' },
    { uv: [0, 0], box: [-4, -5.1, -5, 8, 5, 10], pos: [-0.364, -10.6, -1.8], path: '/root/body/head' },
    { uv: [56, 0], box: [-1.02, -2.1, -6, 2, 3, 2], pos: [-0.364, -10.6, -1.8], path: '/root/body/head' },
    { uv: [37, 8], box: [-1.02, -9.1, -1, 2, 4, 2], pos: [-0.364, -10.6, -1.8], grow: -0.015, path: '/root/body/head' },
    { uv: [37, 0], box: [-2, -13.1, -2, 4, 4, 4], pos: [-0.364, -10.6, -1.8], grow: -0.015, path: '/root/body/head' },
    { uv: [36, 16], box: [-3.052, -1.11, -2.036, 3, 10, 4], pos: [-4.364, -11.248, -1.62], M: [1, 0, 0, 0, 0.53727, -0.843411, 0, 0.843411, 0.53727], path: '/root/body/right_arm/right_arm_r1' },
    { uv: [50, 16], box: [0.032, -1.1, -2, 3, 10, 4], pos: [3.668, -11, 0], M: [0.997563, 0.069774, -0.000036, -0.044821, 0.641194, 0.766069, 0.053474, -0.7642, 0.642758], path: '/root/body/left_arm/left_arm_r1' },
    { uv: [0, 27], box: [-1.856, -0.1, -1.09, 4, 5, 4], pos: [-2.016, -5, -0.9], M: [1, 0, 0, 0, 0.642761, 0.766067, 0, -0.766067, 0.642761], path: '/root/right_leg/right_leg_r1' },
    { uv: [16, 27], box: [-2.088, -0.1, -2, 4, 5, 4], pos: [1.936, -5, 0], M: [1, 0, 0, 0, 0.707106, -0.707108, 0, 0.707108, 0.707106], path: '/root/left_leg/left_leg_r1' },
  ],
  golem_createStarPoseBodyLayer: [
    { uv: [0, 15], box: [-4, -6, -3, 8, 6, 6], pos: [0, -5, 0], path: '/root/body' },
    { uv: [0, 0], box: [-4, -5, -5, 8, 5, 10], pos: [0, -11, 0], path: '/root/body/head' },
    { uv: [56, 0], box: [-1, -2, -6, 2, 3, 2], pos: [0, -11, 0], path: '/root/body/head' },
    { uv: [37, 8], box: [-1, -9, -1, 2, 4, 2], pos: [0, -11, 0], grow: -0.015, path: '/root/body/head' },
    { uv: [37, 0], box: [-2, -13, -2, 4, 4, 4], pos: [0, -11, 0], grow: -0.015, path: '/root/body/head' },
    { uv: [36, 16], box: [-1.5, -5, -2, 3, 10, 4], pos: [-3, -10, 0], M: [-0.342056, -0.93968, 0, 0.93968, -0.342056, 0, 0, 0, 1], path: '/root/body/right_arm/right_arm_r1' },
    { uv: [50, 16], box: [-1.5, -5, -2, 3, 10, 4], pos: [3, -10, 0], M: [-0.342056, 0.93968, 0, -0.93968, -0.342056, 0, 0, 0, 1], path: '/root/body/left_arm/left_arm_r1' },
    { uv: [0, 27], box: [-2, -2.5, -2, 4, 5, 4], pos: [-2.65, -3, 0.01], M: [0.965926, -0.25882, 0, 0.25882, 0.965926, 0, 0, 0, 1], path: '/root/right_leg/right_leg_r1' },
    { uv: [16, 27], box: [-2, -2.5, -2, 4, 5, 4], pos: [2.65, -3, 0], M: [0.965926, 0.25882, 0, -0.25882, 0.965926, 0, 0, 0, 1], path: '/root/left_leg/left_leg_r1' },
  ],

  // Chests in 1.13 and 1.14 (their textures fit the old chest model, drawn upside down and flipped back)
  chest_old: [
    { uv: [0, 19], box: [0, 0, 0, 14, 10, 14], pos: [1, 6, 1], path: '/below' },
    { uv: [0, 0], box: [0, -5, -14, 14, 5, 14], pos: [1, 7, 15], path: '/lid' },
    { uv: [0, 0], box: [-1, -2, -15, 2, 4, 1], pos: [8, 7, 15], path: '/knob' },
  ],
  // Beds (1.13 to 1.21.4 draw them from entity/bed/<colour>.png)
  bed_head: [
    { uv: [0, 0], box: [0, 0, 0, 16, 16, 6], pos: [0, 0, 0], path: '/root/main' },
    { uv: [50, 6], box: [0, 6, 0, 3, 3, 3], pos: [0, 0, 0], M: rotZX(HALF_PI, HALF_PI), path: '/root/left_leg' },
    { uv: [50, 18], box: [-16, 6, 0, 3, 3, 3], pos: [0, 0, 0], M: rotZX(Math.PI, HALF_PI), path: '/root/right_leg' },
  ],
  bed_foot: [
    { uv: [0, 22], box: [0, 0, 0, 16, 16, 6], pos: [0, 0, 0], path: '/root/main' },
    { uv: [50, 0], box: [0, 6, -16, 3, 3, 3], pos: [0, 0, 0], M: rotX(HALF_PI), path: '/root/left_leg' },
    { uv: [50, 12], box: [-16, 6, -16, 3, 3, 3], pos: [0, 0, 0], M: rotZX(3 * HALF_PI, HALF_PI), path: '/root/right_leg' },
  ],
};

// How each code-drawn item is placed in its block space. Newer jars put this in the item definition
// ("transformation"); 1.21.4 and older did it in code, so these are used when a definition has none.
const DEFAULT_XF = {
  shulker_box: { left_rotation: [1, 0, 0, 0], scale: [0.9995, 0.9995, 0.9995], translation: [0.5, 1.4995, 0.5] },
  banner: { scale: [0.6666667, -0.6666667, -0.6666667], translation: [0.5, 0, 0.5] },
  shield: { scale: [1, -1, -1] },
  conduit: { translation: [0.5, 0.5, 0.5] },
  copper_golem_statue: { scale: [1, -1, -1], translation: [0.5, 1.5, 0.5] },
  head: { left_rotation: [1, 0, 0, 0], translation: [0.5, 0, 0.5] },
  player_head: { left_rotation: [1, 0, 0, 0], translation: [0.5, 0, 0.5] },
};

module.exports = { BOXES, DEFAULT_XF };
