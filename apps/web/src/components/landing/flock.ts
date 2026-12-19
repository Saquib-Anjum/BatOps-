import { Group, PerspectiveCamera, Vector3 } from "three";

// Each wing rotates at the shoulder and folds again at the wrist.
const arm = [
  [0, 0.09],
  [0.43, 0.26],
  [0.52, 0.04],
  [0.43, -0.14],
  [0.24, -0.08],
  [0.1, -0.23],
  [0, -0.16],
];
const tips = [
  [0, 0],
  [0.31, 0.02],
  [0.65, -0.06],
  [0.42, -0.15],
  [0.31, -0.32],
  [0.19, -0.24],
  [0, -0.4],
  [-0.06, -0.2],
];
const torso = [
  [-0.12, 0.24],
  [0, 0.14],
  [0.12, 0.24],
  [0.1, -0.1],
  [0, -0.34],
  [-0.1, -0.1],
];
export function createFlock() {
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.z = 8;
  camera.updateMatrixWorld();
  const point = new Vector3();
  const bats = Array.from({ length: 9 }, (_, i) => {
    const body = new Group();
    const wings = [-1, 1].map((side) => {
      const shoulder = new Group();
      shoulder.scale.x = side;
      const wrist = new Group();
      wrist.position.set(0.43, 0.26, 0);
      shoulder.add(wrist);
      body.add(shoulder);
      return { shoulder, wrist, side };
    });
    return { body, wings, phase: i * 2.4 };
  });
  let elapsed = 0;
  return (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    step: number,
    x: number,
    y: number,
  ) => {
    if (!width || !height) return;
    elapsed += step * 0.001;
    const mobile = width <= 700;
    const size = mobile ? 350 : height;
    const cx = mobile
      ? width / 2
      : width / 2 + Math.min(width * (width <= 900 ? 0.31 : 0.25), 360);
    const cy = mobile ? height - 185 : height * 0.44;
    function polygon(part: Group, points: number[][]) {
      ctx.beginPath();
      for (const [u, v] of points) {
        point.set(u, v, 0).applyMatrix4(part.matrixWorld).project(camera);
        ctx.lineTo(point.x * size * 0.5, -point.y * size * 0.5);
      }
      ctx.closePath();
      ctx.fill();
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = "#15110e";
    for (const { body, wings, phase } of bats) {
      const angle = elapsed * 0.43 + phase;
      const flap = elapsed * (10 + Math.sin(phase) * 2) + phase;
      const depth = Math.cos(angle);
      body.position.set(
        Math.sin(angle) * (1.8 + 0.66 * Math.sin(phase)) + x * 0.24,
        0.52 +
          Math.cos(angle * 2 + phase) * 0.68 +
          Math.sin(flap) * 0.038 -
          y * 0.24,
        depth * 2.5,
      );
      body.rotation.set(
        0.56 + 0.15 * Math.sin(angle),
        -0.45 * Math.sin(angle),
        0.42 * Math.cos(angle * 2 + phase),
      );
      body.scale.setScalar(0.15 + 0.05 * Math.cos(phase));
      for (const { shoulder, wrist, side } of wings) {
        shoulder.rotation.y = side * 0.86 * Math.sin(flap);
        wrist.rotation.y = 0.62 * Math.sin(flap - 0.9);
      }
      body.updateMatrixWorld();
      ctx.globalAlpha = 0.84 + 0.16 * depth;
      for (const { shoulder, wrist } of wings) {
        polygon(shoulder, arm);
        polygon(wrist, tips);
      }
      polygon(body, torso);
    }
    ctx.restore();
  };
}
