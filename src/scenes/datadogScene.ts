import { AmbientLight, DirectionalLight, ExtrudeGeometry, Group, PointLight, Shape, Vector2, Vector3 } from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import purple from '../assets/brands/datadog.svg?raw';
import white from '../assets/brands/datadog-white.svg?raw';
import { createStage, type CreateScene } from './stage';

/*
 * The official Datadog logo, cut out of the same glossy material as the server. It never moves, so the site
 * doesn't load this scene: tools/render-pictures.html draws it once per theme into assets/brands/datadog-3d-*.webp.
 */

/** The logo's own versions: a white dog on dark, and a white dog in purple on light. Only the cut edge is a shade of its own. */
const LOOK = {
  dark: { svg: white, face: '#f4f0ff', edge: '#8a63ee', fill: undefined },
  light: { svg: purple, face: '#7436c4', edge: '#53229a', fill: '#ffffff' },
};

/**
 * The white behind the purple logo, in the SVG's units: just inside its outline, and round the paw at the
 * bottom, where the outline is open. It lies a little deeper, so the dog is set into the purple.
 */
const PLATE = [
  [8, 90], [697, 9], [742, 415], [762, 430], [792, 738], [345, 812], [312, 838], [262, 846], [212, 822], [168, 766], [92, 776],
] as const;

/** Height of the logo, in the units of the other scenes. */
const HEIGHT = 2;
const DEPTH = 0.26;
const BEVEL = 0.005;

export const datadogScene =
  (theme: keyof typeof LOOK): CreateScene =>
  (...canvas) => {
    const { scene, keep, gloss, add, run } = createStage(...canvas);
    const { svg, face, edge, fill } = LOOK[theme];
    const shapes = new SVGLoader().parse(svg).paths.flatMap((path) => SVGLoader.createShapes(path));
    const [, , boxWidth, boxHeight] = /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number);
    const scale = HEIGHT / boxHeight;

    const logo = new Group();
    const cut = (parts: Shape[], depth: number) => {
      const geometry = keep(
        new ExtrudeGeometry(parts, {
          depth: depth / scale,
          bevelSize: BEVEL / scale,
          bevelOffset: -BEVEL / scale,
          bevelThickness: BEVEL / scale,
          bevelSegments: 3,
          curveSegments: 10,
        }),
      );
      // SVG's y points down: turned over, so the logo reads the right way round, with its front at z = 0
      geometry.translate(-boxWidth / 2, -boxHeight / 2, 0);
      geometry.rotateX(Math.PI);
      geometry.scale(scale, scale, scale);
      return geometry;
    };
    add(logo, cut(shapes, DEPTH), [gloss(face), gloss(edge)]);
    if (fill) add(logo, cut([new Shape(PLATE.map(([x, y]) => new Vector2(x, y)))], DEPTH * 0.8), gloss(fill)).position.z = -DEPTH * 0.2;
    logo.rotation.set(0.1, 0.42, 0);
    scene.add(logo);

    const key = new DirectionalLight('#ffffff', 1.7);
    key.position.set(1.5, 3, 6);
    const rim = new PointLight('#ff3fc0', 5, 8);
    rim.position.set(-2.4, 1.2, 1);
    scene.add(key, rim, new AmbientLight('#e9e4ff', 0.9));

    const stage = run(
      { width: 2.1, height: 2.2, center: new Vector3(), direction: new Vector3(0, 0, 1), distance: 12 },
      () => false,
    );
    return { ...stage, point: () => false, leave() {} };
  };
