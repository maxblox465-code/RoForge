import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { ModelPart, ModelSpec } from '../lib/types';

export interface Viewer3DProps {
  spec: ModelSpec | null;
  showGrid?: boolean;
  showAxes?: boolean;
  className?: string;
}

function geometryFor(part: ModelPart): THREE.BufferGeometry {
  const [x, y, z] = part.size;
  if (part.shape === 'cylinder') return new THREE.CylinderGeometry(Math.max(x, z) / 2, Math.max(x, z) / 2, y, 24);
  if (part.shape === 'sphere') return new THREE.SphereGeometry(Math.max(x, y, z) / 2, 24, 16);
  if (part.shape === 'wedge') {
    const shape = new THREE.Shape();
    shape.moveTo(-x / 2, -y / 2);
    shape.lineTo(x / 2, -y / 2);
    shape.lineTo(-x / 2, y / 2);
    shape.lineTo(-x / 2, -y / 2);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: z, bevelEnabled: false });
    geometry.translate(0, 0, -z / 2);
    return geometry;
  }
  return new THREE.BoxGeometry(x, y, z);
}

/** Renders a RoForge ModelSpec with three.js and reports basic scene stats via data attributes. */
export function Viewer3D({ spec, showGrid = true, showAxes = false, className }: Viewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    group: THREE.Group;
    grid: THREE.GridHelper;
    axes: THREE.AxesHelper;
    frame: number;
    observer?: ResizeObserver;
  } | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050a18');

    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 5000);
    camera.position.set(9, 7, 12);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    } catch {
      mount.innerHTML = '<div class="viewer-fallback">WebGL is unavailable in this browser, so the 3D preview cannot render. Exports still work.</div>';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x0a1024, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(8, 14, 10);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x4d8dff, 1.1);
    rim.position.set(-10, 6, -8);
    scene.add(rim);

    const grid = new THREE.GridHelper(40, 40, 0x2c5cad, 0x152540);
    grid.position.y = 0;
    scene.add(grid);
    const axes = new THREE.AxesHelper(4);
    axes.visible = false;
    scene.add(axes);

    const group = new THREE.Group();
    scene.add(group);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2;
    controls.maxDistance = 220;

    const resize = () => {
      const width = mount.clientWidth || 640;
      const height = mount.clientHeight || 380;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    let frame = 0;
    const loop = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(loop);
    };
    loop();

    stateRef.current = { renderer, scene, camera, controls, group, grid, axes, frame, observer };

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      group.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(material)) material.forEach((m) => m.dispose());
        else material?.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentElement === mount) mount.removeChild(renderer.domElement);
      stateRef.current = null;
    };
  }, []);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    state.grid.visible = showGrid;
    state.axes.visible = showAxes;
  }, [showGrid, showAxes]);

  useEffect(() => {
    const state = stateRef.current;
    if (!state) return;
    const { group, camera, controls } = state;
    for (const child of [...group.children]) {
      group.remove(child);
      const mesh = child as THREE.Mesh;
      mesh.geometry?.dispose();
      const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(material)) material.forEach((m) => m.dispose());
      else material?.dispose();
    }
    if (!spec?.parts?.length) {
      group.userData.partCount = 0;
      return;
    }
    const box = new THREE.Box3();
    for (const part of spec.parts) {
      const geometry = geometryFor(part);
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(part.color || spec.primaryColor || '#5b8cff'),
        roughness: part.material === 'Neon' ? 0.35 : 0.65,
        metalness: part.material === 'Metal' ? 0.75 : 0.18,
        emissive: new THREE.Color(part.material === 'Neon' ? part.color || '#5b8cff' : '#000000'),
        emissiveIntensity: part.material === 'Neon' ? 0.55 : 0,
        flatShading: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(part.position[0], part.position[1], part.position[2]);
      mesh.rotation.set(
        THREE.MathUtils.degToRad(part.rotation[0]),
        THREE.MathUtils.degToRad(part.rotation[1]),
        THREE.MathUtils.degToRad(part.rotation[2]),
      );
      mesh.name = part.name;
      group.add(mesh);
      box.expandByObject(mesh);
    }
    group.userData.partCount = spec.parts.length;
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    group.position.set(-center.x, -center.y, -center.z);
    const radius = Math.max(size.x, size.y, size.z) || 6;
    camera.position.set(radius * 1.3, radius * 1.1, radius * 1.9);
    controls.target.set(0, 0, 0);
    camera.near = Math.max(radius / 400, 0.05);
    camera.far = radius * 60;
    camera.updateProjectionMatrix();
    controls.update();
  }, [spec]);

  return (
    <div className={`viewer3d ${className || ''}`}>
      <div className="viewer-canvas" ref={mountRef} data-parts={spec?.parts?.length ?? 0} />
      <div className="viewer-hint tiny">Drag to orbit · scroll to zoom · right-drag to pan</div>
    </div>
  );
}
