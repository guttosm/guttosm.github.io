import {
  AmbientLight,
  CanvasTexture,
  CatmullRomCurve3,
  ConeGeometry,
  CurvePath,
  DirectionalLight,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  LineCurve3,
  type Material,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  PointLight,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import {
  BROKER_SIZE, BROKERS, CABLES, DECK, FRAME, NODE_SIZE, NODES, PODS, SPOTS, TOPIC_SIZE, TOPICS, VPC, type Vector,
} from '../data/architecture';
import { createStage, type CreateScene } from './stage';

/*
 * The architecture picture of the About page, modelled in 3D with the material and light of the hero's
 * server: every object keeps its own shape and colour. It never moves, so the site doesn't load this
 * scene: tools/render-architecture.html draws it once per theme into public/architecture-*.webp.
 */

const PURPLE = '#a78bfa';
const LILAC = '#ddd0ff';
const CYAN = '#1fb6d0';
const ICE = '#d5f6fb';
const PINK = '#ec5fa8';
const BLUSH = '#ffd9ec';
const GREEN = '#46c25c';
const LEAF = '#a8ecb2';
const LINK = '#4ade80';
const INK = '#0f1533';

/** What differs between the themes: the ground everything stands on. */
const GROUND = {
  dark: { vpc: '#25265a', vpcSide: '#5b4bb0', line: PURPLE, cluster: '#17617f', clusterSide: CYAN, plinth: '#1f2350', cloud: '#5d50a6' },
  light: { vpc: '#cbbdf3', vpcSide: '#b39cf0', line: '#7c3aed', cluster: '#84c8d5', clusterSide: '#3fb3c8', plinth: '#d9cff6', cloud: '#c3b0f8' },
};

/** Brings the picture to the size of the server, so the same lights suit it. */
const SCALE = 0.36;

const SHIELD = 'M0 -1.65Q.35 -1.4 .72 -1.38V-.8Q.68 -.25 0 0Q-.68 -.25 -.72 -.8V-1.38Q-.35 -1.4 0 -1.65Z';
const CLOUD = 'M-38 14a15 15 0 0 1-2-30a21 21 0 0 1 38-11a17 17 0 0 1 29 11a15 15 0 0 1 9 30Z';
const SPLIT = 'M3 12H9M9 12L16.5 4.5M9 12H20M9 12L16.5 19.5M12.5 4.5H16.5V8.5M17.5 9.5L20 12L17.5 14.5M12.5 19.5H16.5V15.5';
const KAFKA =
  'M9 10a2 2 0 1 0 0 4a2 2 0 0 0 0-4M9 3a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3M9 18a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3M16.5 6.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3M16.5 14.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3M9 6v4M9 14v4M10.8 11l4.4-2.2M10.8 13l4.4 2.2';
const WHEEL = `M12 6a6 6 0 1 0 0 12a6 6 0 0 0 0-12M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 0 0 0-3${Array.from({ length: 7 }, (_, i) => {
  const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
  const [x, y] = [Math.cos(angle), Math.sin(angle)];
  return `M${12 + x * 1.6} ${12 + y * 1.6}L${12 + x * 8.3} ${12 + y * 8.3}`;
}).join('')}`;

type Draw = (context: CanvasRenderingContext2D) => void;
type Side = 'top' | 'front' | 'right';

export const architectureScene =
  (theme: keyof typeof GROUND): CreateScene =>
  (...canvas) => {
    const { scene, keep, gloss, flat, slab, add, run } = createStage(...canvas);
    const ground = GROUND[theme];
    const model = new Group();
    model.scale.setScalar(SCALE);
    scene.add(model);

    const paints = new Map<string, Material>();
    const paint = (color: string) => {
      if (!paints.has(color)) paints.set(color, gloss(color));
      return paints.get(color)!;
    };
    const lit = new Map<string, Material>();
    const light = (color: string) => {
      if (!lit.has(color)) lit.set(color, flat(color));
      return lit.get(color)!;
    };
    const metal = keep(new MeshPhysicalMaterial({ color: '#d5dcea', metalness: 0.5, roughness: 0.3 }));

    /** A rounded box, given its corner at the back. */
    const box = ([x, y, z]: Vector, [w, h, d]: Vector, side: string, top = side, radius = 0.12, material = paint) => {
      const mesh = add(model, slab(w, d, h, radius, Math.min(0.06, h / 3)), [material(top), material(side)]);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x + w / 2, y, z + d / 2);
      return mesh;
    };

    /** A platform with a line of light round its top edge, like the server's. */
    const platform = ([x, y, z]: Vector, [w, h, d]: Vector, radius: number, side: string, top: string, line: string) => {
      box([x, y, z], [w, h, d], side, side, radius);
      box([x + 0.06, y + h - 0.04, z + 0.06], [w - 0.12, 0.06, d - 0.12], line, line, radius - 0.06, light);
      box([x + 0.13, y + h - 0.04, z + 0.13], [w - 0.26, 0.08, d - 0.26], top, top, radius - 0.13);
    };

    /** Something round, turned from a profile with softened edges. */
    const turned = ([x, y, z]: Vector, bottom: number, height: number, color: string, top = bottom, face = color) => {
      const soft = Math.min(0.06, height / 3);
      const profile = [
        [0, 0], [bottom - soft, 0], [bottom - soft * 0.3, soft * 0.3], [bottom, soft],
        [top, height - soft], [top - soft * 0.3, height - soft * 0.3], [top - soft, height],
      ].map(([r, h]) => new Vector2(r, h));
      add(model, keep(new LatheGeometry(profile, 64)), paint(color)).position.set(x, y, z);
      const cap = add(model, keep(new LatheGeometry([new Vector2(top - soft, 0), new Vector2(0, 0)], 64)), paint(face));
      cap.position.set(x, y + height, z);
    };

    const ball = ([x, y, z]: Vector, radius: number, color: string, material = paint) =>
      add(model, keep(new SphereGeometry(radius, 48, 32)), material(color)).position.set(x, y, z);

    const extruded = (shape: Shape, depth: number, front: string, side: string, bevel: number) => {
      const geometry = keep(
        new ExtrudeGeometry(shape, {
          depth: depth - bevel * 2, bevelSize: bevel, bevelOffset: -bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 20,
        }),
      );
      geometry.translate(0, 0, bevel);
      return add(model, geometry, [paint(front), paint(side)]);
    };

    /** A prism standing up, one flat side towards the visitor. */
    const prism = ([x, y, z]: Vector, radius: number, height: number, sides: number, side: string, top = side) => {
      const corners = Array.from({ length: sides }, (_, i) => {
        const angle = ((i + 0.5) / sides) * Math.PI * 2 - Math.PI / 2;
        return new Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius);
      });
      const mesh = extruded(new Shape(corners), height, top, side, Math.min(0.05, height / 3));
      mesh.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      mesh.position.set(x, y, z);
    };

    /** An SVG outline as a shape; SVG's y points down. */
    const outline = (d: string, scale: number) => {
      const [path] = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths;
      return new Shape(SVGLoader.createShapes(path)[0].getPoints(20).map(({ x, y }) => new Vector2(x * scale, -y * scale)));
    };

    /** Artwork on a face. It is drawn in units from the middle of the face, with y down. */
    const art = ([x, y, z]: Vector, side: Side, [w, h]: readonly [number, number], draw: Draw, turn = 0) => {
      const image = document.createElement('canvas');
      const px = Math.min(256, 4096 / Math.max(w, h));
      image.width = Math.round(w * px);
      image.height = Math.round(h * px);
      const context = image.getContext('2d');
      if (context) {
        context.scale(px, px);
        context.translate(w / 2, h / 2);
        context.lineCap = context.lineJoin = 'round';
        draw(context);
      }
      const map = keep(new CanvasTexture(image));
      map.colorSpace = SRGBColorSpace;
      map.anisotropy = 16;
      const mesh = add(model, keep(new PlaneGeometry(w, h)), keep(new MeshBasicMaterial({ map, transparent: true, depthWrite: false })), false);
      if (side === 'top') mesh.rotation.set(-Math.PI / 2, 0, turn);
      if (side === 'right') mesh.rotation.y = Math.PI / 2;
      mesh.position.set(x, y, z);
    };
    /** Line art made for a 24 by 24 grid. */
    const icon = (d: string, size: number, color: string, width = 1.8): Draw => (context) => {
      context.scale(size / 24, size / 24);
      context.translate(-12, -12);
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke(new Path2D(d));
    };
    const lines = (d: string, color: string, width: number, dash: number[] = []): Draw => (context) => {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.setLineDash(dash);
      context.stroke(new Path2D(d));
    };
    const READING = Math.PI / 4; // lies flat and reads left to right on the screen

    const tube = (points: readonly Vector[], radius: number, material: Material, round = false) => {
      const at = points.map((point) => new Vector3(...point));
      const path = new CurvePath<Vector3>();
      at.slice(1).forEach((to, index) => path.add(new LineCurve3(at[index], to)));
      return add(model, keep(new TubeGeometry(round ? new CatmullRomCurve3(at) : (path as never), 60, radius, 12)), material, false);
    };

    /** Dark drive bays with green lights, on the front of a server. */
    const bays = (at: Vector, [w, h]: readonly [number, number], columns: number, rows: number) =>
      art(at, 'front', [w, h], (context) => {
        const [cw, ch] = [w / columns, h / rows];
        for (let column = 0; column < columns; column++) {
          for (let row = 0; row < rows; row++) {
            const [x, y] = [-w / 2 + column * cw, -h / 2 + row * ch];
            context.fillStyle = 'rgb(20 16 60 / 78%)';
            context.beginPath();
            context.roundRect(x + 0.05, y + 0.04, cw - 0.1, ch - 0.08, 0.05);
            context.fill();
            context.fillStyle = LINK;
            [0.17, 0.32].forEach((back) => {
              context.beginPath();
              context.arc(x + cw - back, y + ch / 2, 0.045, 0, Math.PI * 2);
              context.fill();
            });
            context.fillStyle = 'rgb(255 255 255 / 45%)';
            context.fillRect(x + 0.14, y + ch / 2 - 0.02, cw * 0.35, 0.04);
          }
        }
      });

    // The VPC with its subnets, and the cluster on it
    platform([0, 0, 0], [16, VPC, 10], 0.7, ground.vpcSide, ground.vpc, ground.line);
    art([8, VPC + 0.045, 5], 'top', [16, 10], (context) => {
      context.globalAlpha = 0.16;
      const grid = [
        ...Array.from({ length: 15 }, (_, x) => `M${x - 7} -4.8V4.8`),
        ...Array.from({ length: 9 }, (_, y) => `M-7.8 ${y - 4}H7.8`),
      ];
      lines(grid.join(''), ground.line, 0.03)(context);
      context.globalAlpha = 0.85;
      lines('M-7.7 -2.1H-5.5V2.1H-7.7ZM3.35 -4.65H7.65V4.65H3.35Z', ground.line, 0.06, [0.22, 0.16])(context);
    });
    platform([2.9, VPC, 0.6], [8.2, DECK - VPC, 8.8], 0.5, ground.clusterSide, ground.cluster, '#67e8f9');

    /** The platform of an AWS service outside the VPC, in the service's own colour. */
    const plinth = ([x, y, z]: Vector, color: string) =>
      platform([x - 1.3, 0, z - 1.3], [2.6, y, 2.6], 0.35, color, ground.plinth, color);

    // Route 53: a globe on its stand
    {
      const [x, y, z] = SPOTS.route53;
      plinth(SPOTS.route53, '#8c4fff');
      turned([x, y, z], 0.5, 0.36, '#8c4fff', 0.26);
      const middle: Vector = [x, y + 1.12, z];
      ball(middle, 0.84, '#8c4fff');
      const ring = (radius: number, height: number) => {
        const mesh = add(model, keep(new TorusGeometry(radius, 0.022, 10, 80)), light('#efe6ff'), false);
        mesh.position.set(middle[0], middle[1] + height, middle[2]);
        return mesh;
      };
      [0, 1, 2, 3].forEach((step) => (ring(0.85, 0).rotation.y = (step / 4) * Math.PI + 0.35));
      [-0.42, 0, 0.42].forEach((height) => (ring(Math.sqrt(0.85 ** 2 - height ** 2), height).rotation.x = Math.PI / 2));
    }

    // IAM: a shield with a keyhole
    {
      const [x, y, z] = SPOTS.iam;
      plinth(SPOTS.iam, '#dd344c');
      extruded(outline(SHIELD, 1.12), 0.5, '#f0566c', '#c9253e', 0.08).position.set(x, y + 0.04, z - 0.25);
      art([x, y + 0.96, z + 0.256], 'front', [1.7, 1.9], (context) => {
        lines('M0 -.72Q.34 -.5 .62 -.48V.02Q.58 .5 0 .72Q-.58 .5 -.62 .02V-.48Q-.34 -.5 0 -.72Z', '#ffe1e5', 0.055)(context);
        context.fillStyle = '#ffffff';
        context.fill(new Path2D('M0 -.34a.2 .2 0 0 1 .09 .38L.16 .36H-.16L-.09 .04A.2 .2 0 0 1 0 -.34Z'));
      });
    }

    // ECR: images are shipping containers in a stack
    {
      const [x, y, z] = SPOTS.ecr;
      plinth(SPOTS.ecr, '#ed7100');
      const container = (cy: number, cz: number) => {
        const [w, h, d] = [1.75, 0.66, 0.76];
        box([x - w / 2, cy, cz], [w, h, d], '#f07d12', '#ff9a3d', 0.04);
        Array.from({ length: 9 }, (_, i) => {
          box([x - w / 2 + 0.1 + i * 0.18, cy + 0.07, cz + d - 0.02], [0.09, h - 0.14, 0.05], '#d96300', '#d96300', 0.02);
          box([x - w / 2 + 0.1 + i * 0.18, cy + h - 0.01, cz + 0.06], [0.09, 0.03, d - 0.12], '#ffb066', '#ffb066', 0.02);
        });
        art([x + w / 2 + 0.006, cy + h / 2, cz + d / 2], 'right', [d, h], lines('M0 -.25V.25M-.14 -.22V.22M.14 -.22V.22M-.24 .04h.1M.14 .04h.1', '#ffe3c4', 0.035));
      };
      container(y + 0.04, z - 0.82);
      container(y + 0.04, z + 0.06);
      container(y + 0.71, z - 0.38);
    }

    // S3: a bucket with objects in it
    {
      const [x, y, z] = SPOTS.s3;
      plinth(SPOTS.s3, '#7aa116');
      const wall = [[0, 0.03], [0.52, 0.03], [0.58, 0.08], [0.86, 1.14], [0.92, 1.16], [0.92, 1.25], [0.8, 1.25], [0.76, 1.14], [0.7, 0.85], [0, 0.85]];
      const inside = keep(new MeshPhysicalMaterial({ color: '#8fbb1e', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25, side: DoubleSide }));
      add(model, keep(new LatheGeometry(wall.map(([r, h]) => new Vector2(r, h)), 72)), inside).position.set(x, y, z);
      ball([x - 0.28, y + 1.2, z + 0.12], 0.3, '#e4f5b4');
      prism([x + 0.3, y + 0.95, z - 0.2], 0.3, 0.55, 6, '#c3e06a', '#eefac9');
      // The handle hangs down in front, from one side of the rim to the other
      const drop = Array.from({ length: 13 }, (_, i): Vector => {
        const angle = (i / 12) * Math.PI;
        const [along, front] = [-Math.cos(angle) * 0.92, Math.sin(angle) * 0.86];
        return [x + (along + front) / Math.SQRT2, y + 1.2 - Math.sin(angle) * 0.62, z + (front - along) / Math.SQRT2];
      });
      tube(drop, 0.045, metal, true);
    }

    // SQS: messages waiting in line
    {
      const [x, y, z] = SPOTS.sqs;
      plinth(SPOTS.sqs, '#e7157b');
      [-0.85, -0.2, 0.45].forEach((back) => {
        const letter = add(model, slab(1.8, 1.15, 0.26, 0.1, 0.05), [paint('#f4519f'), paint('#c90f68')]);
        letter.position.set(x, y + 0.63, z + back);
        art([x, y + 0.63, z + back + 0.266], 'front', [1.8, 1.15], lines('M-.78 -.45L0 .1L.78 -.45M-.78 .45L-.2 -.02M.78 .45L.2 -.02', '#ffe3f0', 0.055));
      });
    }

    // ALB: an appliance that splits the traffic
    {
      const [x, y, z] = SPOTS.alb;
      box([x - 0.85, y, z - 1.2], [1.7, 0.16, 2.4], '#7c5ce0', '#7c5ce0');
      box([x - 0.75, y + 0.16, z - 1.1], [1.5, 0.86, 2.2], PURPLE);
      box([x - 0.81, y + 1, z - 1.16], [1.62, 0.16, 2.32], '#cdbcff', LILAC);
      art([x, y + 1.166, z], 'top', [1.5, 1.5], icon(SPLIT, 1.5, '#5b21b6', 1.4), READING);
      art([x + 0.756, y + 0.58, z], 'right', [2.2, 0.8], (context) => {
        context.fillStyle = INK;
        [-0.84, -0.4, 0.04, 0.48].forEach((left) => context.fillRect(left, -0.24, 0.34, 0.26));
        context.fillStyle = LINK;
        [-0.67, -0.23, 0.21, 0.65].forEach((left) => {
          context.beginPath();
          context.arc(left, 0.2, 0.055, 0, Math.PI * 2);
          context.fill();
        });
      });
      art([x, y + 0.58, z + 1.106], 'front', [1.5, 0.8], lines('M-.55 -.2H.1M-.55 -.05H.1M-.55 .1H.1M-.55 .25H.1', '#4c1d95', 0.05));
    }

    // The EKS control plane: a seven-sided tower with the Kubernetes wheel on top
    {
      const [x, y, z] = SPOTS.controlPlane;
      prism([x, y, z], 1.25, 0.18, 7, CYAN);
      prism([x, y + 0.18, z], 1.05, 0.42, 7, CYAN);
      prism([x, y + 0.6, z], 1.12, 0.12, 7, '#c9fbff');
      prism([x, y + 0.72, z], 1.05, 0.42, 7, CYAN);
      prism([x, y + 1.14, z], 1.14, 0.14, 7, '#8adbe8', '#eafcff');
      art([x, y + 1.29, z], 'top', [1.7, 1.7], (context) => {
        context.beginPath();
        for (let i = 0; i < 7; i++) {
          const angle = (i / 7) * Math.PI * 2 - Math.PI / 2;
          context.lineTo(Math.cos(angle) * 0.66, Math.sin(angle) * 0.66);
        }
        context.closePath();
        context.fillStyle = context.strokeStyle = '#326ce5';
        context.lineWidth = 0.2;
        context.fill();
        context.stroke();
        icon(WHEEL, 1.35, '#ffffff', 1.3)(context);
      }, READING);
    }

    // Ingress: the gate every request comes through
    {
      const [x, y, z] = SPOTS.ingress;
      box([x - 0.42, y, z - 1], [0.84, 0.1, 2], CYAN);
      [-0.9, 0.5].forEach((side) => box([x - 0.3, y + 0.1, z + side], [0.6, 1, 0.4], CYAN));
      box([x - 0.36, y + 1.08, z - 0.98], [0.72, 0.34, 1.96], '#7fdcea', ICE);
      const beam = add(model, keep(new PlaneGeometry(1, 0.98)), keep(new MeshBasicMaterial({ color: LINK, transparent: true, opacity: 0.4, side: DoubleSide })), false);
      beam.rotation.y = Math.PI / 2;
      beam.position.set(x + 0.1, y + 0.59, z);
      art([x + 0.366, y + 1.25, z], 'right', [1.9, 0.34], lines('M-.35 0H.35M.2 -.1L.35 0L.2 .1', '#0e5a70', 0.06));
    }

    // Service: one address in front of many pods
    {
      const [x, y, z] = SPOTS.service;
      turned([x, y, z], 0.86, 0.16, CYAN);
      turned([x, y + 0.16, z], 0.72, 0.24, '#5fd3e4', 0.72, ICE);
      ball([x - 0.12, y + 0.55, z], 0.25, CYAN);
      [[0.4, -0.42], [0.52, 0], [0.4, 0.42]].forEach(([dx, dz]) => {
        tube([[x - 0.12, y + 0.44, z], [x + dx, y + 0.44, z + dz]], 0.03, paint('#0e7490'));
        ball([x + dx, y + 0.5, z + dz], 0.14, GREEN);
      });
    }

    // Secrets: a padlock
    {
      const [x, y, z] = SPOTS.secrets;
      turned([x, y, z], 0.86, 0.14, CYAN);
      const body = add(model, slab(1.1, 0.82, 0.5, 0.14, 0.06), [paint('#5fd3e4'), paint(CYAN)]);
      body.position.set(x, y + 0.55, z - 0.25);
      const shackle = Array.from({ length: 13 }, (_, i): Vector => {
        const angle = (i / 12) * Math.PI;
        return [x - Math.cos(angle) * 0.32, y + 1.12 + Math.sin(angle) * 0.34, z];
      });
      tube([[x - 0.32, y + 0.85, z], ...shackle, [x + 0.32, y + 0.85, z]], 0.085, metal, true);
      art([x, y + 0.55, z + 0.256], 'front', [0.7, 0.7], (context) => {
        context.fillStyle = '#ffffff';
        context.fill(new Path2D('M0 -.24a.15 .15 0 0 1 .07 .28L.12 .26H-.12L-.07 .04A.15 .15 0 0 1 0 -.24Z'));
      });
    }

    // HPA: more replicas as the load climbs
    {
      const [x, y, z] = SPOTS.hpa;
      box([x - 0.85, y, z - 0.55], [1.7, 0.14, 1.2], CYAN);
      [0.34, 0.66, 1.02].forEach((height, i) =>
        i === 2
          ? turned([x + 0.53, y + 0.14, z - 0.15], 0.21, height, GREEN, 0.21, LEAF)
          : turned([x - 0.53 + i * 0.53, y + 0.14, z - 0.15], 0.21, height, '#5fd3e4', 0.21, ICE),
      );
      const climb: Vector[] = [[x - 0.7, y + 0.5, z + 0.32], [x - 0.2, y + 0.82, z + 0.32], [x + 0.08, y + 0.76, z + 0.32], [x + 0.5, y + 1.28, z + 0.32]];
      tube(climb, 0.045, light(LINK));
      const head = add(model, keep(new ConeGeometry(0.12, 0.24, 24)), light(LINK), false);
      head.position.set(x + 0.56, y + 1.36, z + 0.32);
      head.rotation.z = -0.68;
    }

    // Nodes: rack servers, each with its pods
    NODES.forEach(([x, y, z]) => {
      const [w, h, d] = NODE_SIZE;
      box([x, y, z], [w, h, d], '#8a68ee', '#b9a2fb');
      bays([x + w / 2, y + h / 2, z + d + 0.006], [w - 0.2, h - 0.2], 4, 1);
      art([x + w + 0.006, y + h / 2, z + d / 2], 'right', [d, h], lines('M-.75 -.15H.4M-.75 0H.4M-.75 .15H.4', '#4c1d95', 0.05));
      PODS.forEach(([dx, dz]) => {
        prism([x + dx, y + h, z + dz], 0.46, 0.52, 6, GREEN, LEAF);
        prism([x + dx, y + h + 0.52, z + dz], 0.28, 0.16, 6, GREEN, LEAF);
      });
    });

    // RDS: a stack of disks
    {
      const [x, y, z] = SPOTS.rds;
      [0, 0.64, 1.28].forEach((level) => {
        turned([x, y + level, z], 1.12, 0.14, '#8f2c66');
        turned([x, y + level + 0.14, z], 1.28, 0.5, PINK, 1.28, '#f78fc4');
        [0.52, 0.66, 0.8].forEach((angle) =>
          ball([x + Math.sin(angle) * 1.28, y + level + 0.4, z + Math.cos(angle) * 1.28], 0.055, LINK, light),
        );
      });
      turned([x, y + 1.92, z], 0.82, 0.07, '#f9b3d6', 0.82, BLUSH);
    }

    // Kafka brokers: servers at the head of their topics
    BROKERS.forEach(([x, y, z]) => {
      const [w, h, d] = BROKER_SIZE;
      box([x, y, z], [w, h, d], PINK, BLUSH, 0.08);
      bays([x + w / 2, y + h / 2, z + d + 0.006], [w - 0.12, h - 0.2], 1, 4);
      art([x + w + 0.006, y + h / 2, z + d / 2], 'right', [d, h], lines([-6, -4, -2, 0, 2, 4, 6].map((row) => `M-.32 ${row / 10}H.32`).join(''), '#a32c70', 0.045));
      art([x + w / 2, y + h + 0.006, z + d / 2], 'top', [0.95, 0.95], icon(KAFKA, 0.95, INK, 2), READING);
    });

    // Kafka topics: tracks cut into partitions, with messages in envelopes
    TOPICS.forEach(([x, y, z]) => {
      const [w, h, d] = TOPIC_SIZE;
      box([x, y, z], [w, h, d], '#b8357f', '#7c2358', 0.05);
      [0, w - 0.13].forEach((side) => box([x + side, y, z], [0.13, h + 0.14, d], PINK, '#f78fc4', 0.04));
      [1, 2].forEach((part) => box([x + 0.13, y + h - 0.01, z + (part * d) / 3 - 0.02], [w - 0.26, 0.04, 0.04], PINK, PINK, 0.01));
      [0.32, 1.62, 2.92].forEach((step) => {
        box([x + 0.2, y + h + 0.02, z + step], [w - 0.4, 0.2, 0.68], '#ffc2de', '#fff1f8', 0.05);
        art([x + w / 2, y + h + 0.226, z + step + 0.34], 'top', [w - 0.4, 0.68], lines('M-.27 -.29L.02 0L-.27 .29', '#d13f8b', 0.05));
      });
    });

    // The request on its way, and the event it causes
    const halo = keep(new MeshBasicMaterial({ color: LINK, transparent: true, opacity: 0.16, depthWrite: false }));
    CABLES.forEach(({ points }) => {
      tube(points, 0.065, light(LINK));
      tube(points, 0.15, halo);
    });

    // The AWS cloud over its services, facing the visitor
    const cloud = extruded(outline(CLOUD, 0.05), 0.9, ground.cloud, '#7c5ce0', 0.16);
    cloud.rotation.y = Math.PI / 4;
    cloud.position.set(...SPOTS.cloud);

    const center = new Vector3(...FRAME.center).multiplyScalar(SCALE);
    const key = new DirectionalLight('#ffffff', 2.2);
    key.position.set(-1.2, 8, 3.4).add(center);
    key.target.position.copy(center);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    key.shadow.radius = 4;
    key.shadow.normalBias = 0.02;
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 18 });
    const fill = new DirectionalLight('#dcd4ff', 0.7);
    fill.position.set(6, 3, 4).add(center);
    fill.target.position.copy(center);
    const pinkRim = new PointLight('#ff3fc0', 6, 9);
    pinkRim.position.set(3.6, 2.4, -1.6).add(center);
    scene.add(key, key.target, fill, fill.target, new AmbientLight('#e9e4ff', 0.9), pinkRim);

    const stage = run(
      {
        width: FRAME.width * SCALE,
        height: FRAME.height * SCALE,
        center,
        direction: new Vector3(1, 1, 1).normalize(),
        distance: FRAME.distance * SCALE,
      },
      () => false,
    );
    return { ...stage, point: () => false, leave() {} };
  };
