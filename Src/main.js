
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import RAPIER from '@dimforge/rapier3d-compat';

const status = document.getElementById('status');

function setStatus(message) {
  if (status) status.textContent = message;
}

async function start() {
  setStatus('Loading physics engine...');

  await RAPIER.init();

  const world = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0
  });

  // Scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x87ceeb);

  const camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );

  camera.position.set(0, 1.7, 5);

  const renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;

  document.body.appendChild(renderer.domElement);
  document.body.appendChild(
    VRButton.createButton(renderer)
  );

  // Lighting
  scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 2));

  const sunlight = new THREE.DirectionalLight(0xffffff, 2);
  sunlight.position.set(5, 10, 5);
  scene.add(sunlight);

  // Ground
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(40, 0.5, 40),
    new THREE.MeshStandardMaterial({ color: 0x397b3c })
  );

  ground.position.y = -0.25;
  scene.add(ground);

  const groundBody = world.createRigidBody(
    RAPIER.RigidBodyDesc.fixed()
      .setTranslation(0, -0.25, 0)
  );

  world.createCollider(
    RAPIER.ColliderDesc.cuboid(20, 0.25, 20),
    groundBody
  );

  // Physics objects
  const objects = [];

  function createBox(x, y, z, size = 0.5) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size, size, size),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color().setHSL(
          Math.random(),
          0.65,
          0.5
        )
      })
    );

    mesh.position.set(x, y, z);
    scene.add(mesh);

    const body = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinearDamping(0.3)
        .setAngularDamping(0.4)
    );

    world.createCollider(
      RAPIER.ColliderDesc.cuboid(
        size / 2,
        size / 2,
        size / 2
      ).setRestitution(0.25),
      body
    );

    objects.push({ mesh, body });
    return { mesh, body };
  }

  // Spawn some objects
  for (let i = 0; i < 12; i++) {
    createBox(
      (Math.random() - 0.5) * 5,
      2 + Math.random() * 4,
      (Math.random() - 0.5) * 5
    );
  }

  // Simple articulated ragdoll
  function createRagdoll(x, y, z) {
    const parts = [];

    function addPart(
      name,
      offset,
      dimensions,
      color = 0xd6a477
    ) {
      const [sx, sy, sz] = dimensions;

      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(sx * 2, sy * 2, sz * 2),
        new THREE.MeshStandardMaterial({ color })
      );

      mesh.position.set(
        x + offset[0],
        y + offset[1],
        z + offset[2]
      );

      scene.add(mesh);

      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(
            mesh.position.x,
            mesh.position.y,
            mesh.position.z
          )
          .setLinearDamping(0.4)
          .setAngularDamping(0.7)
      );

      world.createCollider(
        RAPIER.ColliderDesc.cuboid(sx, sy, sz),
        body
      );

      parts.push({ mesh, body, name });
      return body;
    }

    const torso = addPart(
      'torso',
      [0, 0.8, 0],
      [0.25, 0.4, 0.15],
      0x315b9b
    );

    const head = addPart(
      'head',
      [0, 1.35, 0],
      [0.16, 0.16, 0.16]
    );

    const leftArm = addPart(
      'leftArm',
      [-0.4, 0.8, 0],
      [0.12, 0.3, 0.12],
      0x315b9b
    );

    const rightArm = addPart(
      'rightArm',
      [0.4, 0.8, 0],
      [0.12, 0.3, 0.12],
      0x315b9b
    );

    const leftLeg = addPart(
      'leftLeg',
      [-0.13, 0.1, 0],
      [0.13, 0.35, 0.13],
      0x333333
    );

    const rightLeg = addPart(
      'rightLeg',
      [0.13, 0.1, 0],
      [0.13, 0.35, 0.13],
      0x333333
    );

    function connect(a, b, anchorA, anchorB) {
      const joint = RAPIER.JointData.revolute(
        anchorA,
        anchorB,
        { x: 0, y: 0, z: 1 }
      );

      world.createImpulseJoint(joint, a, b, true);
    }

    connect(
      torso,
      head,
      { x: 0, y: 0.4, z: 0 },
      { x: 0, y: -0.16, z: 0 }
    );

    connect(
      torso,
      leftArm,
      { x: -0.25, y: 0.25, z: 0 },
      { x: 0, y: 0.3, z: 0 }
    );

    connect(
      torso,
      rightArm,
      { x: 0.25, y: 0.25, z: 0 },
      { x: 0, y: 0.3, z: 0 }
    );

    connect(
      torso,
      leftLeg,
      { x: -0.13, y: -0.4, z: 0 },
      { x: 0, y: 0.35, z: 0 }
    );

    connect(
      torso,
      rightLeg,
      { x: 0.13, y: -0.4, z: 0 },
      { x: 0, y: 0.35, z: 0 }
    );

    objects.push(...parts);
  }

  createRagdoll(0, 1, -2);

  // VR controller grabbing
  const raycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();

  const controllers = [];

  for (let i = 0; i < 2; i++) {
    const controller = renderer.xr.getController(i);
    scene.add(controller);

    const ray = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, -1)
      ]),
      new THREE.LineBasicMaterial({ color: 0xffffff })
    );

    controller.add(ray);

    controllers.push({
      controller,
      grabbed: null
    });

    controller.addEventListener('selectstart', () => {
      const entry = controllers[i];

      tempMatrix.identity().extractRotation(
        controller.matrixWorld
      );

      raycaster.ray.origin.setFromMatrixPosition(
        controller.matrixWorld
      );

      raycaster.ray.direction
        .set(0, 0, -1)
        .applyMatrix4(tempMatrix);

      const hits = raycaster.intersectObjects(
        objects.map(object => object.mesh),
        false
      );

      if (hits.length > 0) {
        const selected = objects.find(
          object => object.mesh === hits[0].object
        );

        if (selected) {
          entry.grabbed = selected;
          selected.body.setBodyType(
            RAPIER.RigidBodyType.kinematicPositionBased,
            true
          );
        }
      }
    });

    controller.addEventListener('selectend', () => {
      const entry = controllers[i];

      if (entry.grabbed) {
        entry.grabbed.body.setBodyType(
          RAPIER.RigidBodyType.dynamic,
          true
        );

        entry.grabbed = null;
      }
    });
  }

  // Resize handling
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(
      window.innerWidth,
      window.innerHeight
    );
  });

  // Main loop
  const clock = new THREE.Clock();

  function animate() {
    const delta = Math.min(clock.getDelta(), 0.033);

    world.timestep = delta;
    world.step();

    for (const object of objects) {
      if (
        object.body.bodyType() ===
        RAPIER.RigidBodyType.kinematicPositionBased
      ) {
        continue;
      }

      const position = object.body.translation();
      const rotation = object.body.rotation();

      object.mesh.position.set(
        position.x,
        position.y,
        position.z
      );

      object.mesh.quaternion.set(
        rotation.x,
        rotation.y,
        rotation.z,
        rotation.w
      );
    }

    for (const entry of controllers) {
      if (entry.grabbed) {
        const position = new THREE.Vector3();
        entry.controller.getWorldPosition(position);

        entry.grabbed.body.setNextKinematicTranslation({
          x: position.x,
          y: position.y,
          z: position.z
        });
      }
    }

    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(animate);
  setStatus('Ready. Enter VR to play.');
}

start().catch(error => {
  console.error(error);
  setStatus('Error loading game: ' + error.message);
});
