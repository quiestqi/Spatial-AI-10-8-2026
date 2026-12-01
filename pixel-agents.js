/* Low-resolution side profiles for the actors in the 3D town. */
(function (root) {
'use strict';

const frames = new Map();
const sizes = {
  dog: { pixels: [26, 23], height: 1.22, step: 112 },
  rat: { pixels: [27, 20], height: 1.32, step: 92 },
  person: { pixels: [15, 24], height: 1.43, step: 155 },
};
const outfits = [
  { hair: '#30282c', skin: '#efb991', cheek: '#ce8d73', shirt: '#4872a0', lit: '#6995c0', pants: '#293d56', detail: '#cbe2e8' },
  { hair: '#40302b', skin: '#bf865d', cheek: '#9a6045', shirt: '#3c8374', lit: '#70ad96', pants: '#30444a', detail: '#f7dbac' },
  { hair: '#6d4536', skin: '#f3bf9d', cheek: '#d89779', shirt: '#a6584e', lit: '#cc8070', pants: '#3b3337', detail: '#eed6b3' },
  { hair: '#28313c', skin: '#d79e76', cheek: '#b97658', shirt: '#b18245', lit: '#d9a960', pants: '#354655', detail: '#edf0ed' },
];

function rect(ctx, color, x, y, width, height) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}
function drawCourierDinosaur(ctx, step, carrying) {
  const outline = '#242630', skin = '#484d58', shade = '#383b46', light = '#626976';
  const stride = step === 0 ? 0 : step === 1 ? 2 : -2;
  rect(ctx, shade, 10, 15, 3, 3);
  rect(ctx, shade, 10 - stride, 17, 3, 3);
  rect(ctx, shade, 10 - stride, 19, 5, 1);

  // Swept-back tail, narrow neck and a stepped head in a custom bipedal silhouette.
  rect(ctx, outline, 1, 9, 3, 2);
  rect(ctx, outline, 3, 10, 4, 3);
  rect(ctx, outline, 5, 12, 6, 3);
  rect(ctx, skin, 4, 11, 3, 1);
  rect(ctx, skin, 7, 12, 4, 2);
  rect(ctx, outline, 9, 10, 8, 8);
  rect(ctx, outline, 12, 8, 6, 9);
  rect(ctx, skin, 10, 11, 6, 5);
  rect(ctx, skin, 13, 9, 4, 7);
  rect(ctx, light, 16, 9, 1, 4);
  rect(ctx, shade, 10, 15, 5, 2);
  rect(ctx, outline, 16, 11, 5, 2);
  rect(ctx, outline, 19, 13, 2, 2);
  rect(ctx, light, 18, 12, 2, 1);

  rect(ctx, outline, 14, 2, 8, 2);
  rect(ctx, outline, 12, 4, 13, 5);
  rect(ctx, outline, 13, 9, 9, 2);
  rect(ctx, skin, 14, 4, 9, 5);
  rect(ctx, skin, 13, 5, 4, 4);
  rect(ctx, skin, 16, 9, 5, 1);
  rect(ctx, light, 22, 5, 2, 2);
  rect(ctx, outline, 19, 8, 6, 1);
  rect(ctx, '#dce1e7', 18, 5, 2, 2);
  rect(ctx, outline, 19, 5, 1, 2);

  rect(ctx, outline, 14, 16, 3, 3);
  rect(ctx, outline, 14 + stride, 18, 3, 3);
  rect(ctx, outline, 14 + stride, 20, 5, 1);
  rect(ctx, light, 15, 17, 1, 1);

  if (carrying) {
    rect(ctx, '#513c2c', 7, 7, 7, 5);
    rect(ctx, '#edac42', 8, 8, 5, 3);
    rect(ctx, '#ffe9a0', 8, 8, 5, 1);
    rect(ctx, '#fff6c8', 10, 8, 1, 3);
    rect(ctx, '#d08131', 12, 9, 1, 2);
  }
}

function drawRat(ctx, step) {
  const edge = '#333542', fur = '#797d8b', light = '#a1a5ae', pink = '#d19d97';
  const foot = step === 2 ? 1 : 0;
  rect(ctx, '#947179', 1, 14 - foot, 6, 2);
  rect(ctx, pink, 2, 14 - foot, 4, 1);
  rect(ctx, '#947179', 6, 12, 4, 3);
  rect(ctx, edge, 8, 10, 5, 6);
  rect(ctx, edge, 10, 9, 13, 8);
  rect(ctx, fur, 9, 11, 13, 4);
  rect(ctx, light, 11, 10, 6, 2);
  rect(ctx, edge, 15, 8, 5, 2);
  rect(ctx, fur, 18, 8, 4, 7);
  rect(ctx, edge, 22, 10, 3, 4);
  rect(ctx, light, 21, 11, 4, 2);
  rect(ctx, pink, 25, 11, 2, 2);
  rect(ctx, edge, 22, 10, 1, 1);
  rect(ctx, edge, 16, 7, 4, 4);
  rect(ctx, pink, 17, 8, 2, 2);
  rect(ctx, pink, 10 + foot, 16, 4, 2);
  rect(ctx, pink, 19 - foot, 16, 4, 2);

  // Dark rim, tall white band and stepped lobes for the small chef's hat.
  rect(ctx, edge, 18, 4, 7, 4);
  rect(ctx, edge, 17, 3, 9, 3);
  rect(ctx, edge, 19, 1, 5, 3);
  rect(ctx, '#fbf9f1', 20, 2, 3, 4);
  rect(ctx, '#fbf9f1', 18, 4, 7, 2);
  rect(ctx, '#bac8d7', 19, 6, 5, 1);
  rect(ctx, '#ffffff', 19, 5, 5, 1);
}

function drawPerson(ctx, step, variant) {
  const colors = outfits[variant], shoes = '#252735';
  const stride = step === 0 ? 0 : step === 1 ? 1 : -1;
  rect(ctx, colors.pants, 5 - stride, 16, 2, 5);
  rect(ctx, colors.pants, 8 + stride, 16, 2, 5);
  rect(ctx, shoes, 5 - stride, 21, 3, 1);
  rect(ctx, shoes, 8 + stride, 21, 3, 1);
  rect(ctx, colors.shirt, 4, 8, 6, 8);
  rect(ctx, colors.lit, 5, 8, 4, 2);
  rect(ctx, colors.detail, 7, 9, 1, 5);
  rect(ctx, colors.shirt, 9, 9, 2, 5);
  rect(ctx, colors.skin, 10 + stride, 14, 2, 2);
  rect(ctx, colors.shirt, 3, 9, 2, 4);
  rect(ctx, colors.skin, 3 - stride, 13, 2, 2);
  rect(ctx, colors.skin, 5, 3, 5, 5);
  rect(ctx, colors.skin, 9, 5, 2, 2);
  rect(ctx, colors.cheek, 8, 6, 2, 1);
  rect(ctx, '#343039', 9, 4, 1, 1);
  rect(ctx, colors.hair, 4, 1, 6, 2);
  rect(ctx, colors.hair, 4, 3, 2, variant === 2 ? 5 : 3);
  rect(ctx, colors.hair, 7, 1, 3, 1);
  if (variant === 1) {
    rect(ctx, '#375f59', 4, 1, 7, 2);
    rect(ctx, '#6caf96', 7, 0, 3, 2);
  }
}

function texture(T, kind, variant, direction, step, carrying) {
  const key = [kind, variant, direction, step, carrying].join(':');
  if (!frames.has(key)) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = sizes[kind].pixels;
    const ctx = canvas.getContext('2d');
    if (direction < 0) { ctx.translate(canvas.width, 0); ctx.scale(-1, 1); }
    if (kind === 'dog') drawCourierDinosaur(ctx, step, carrying);
    else if (kind === 'rat') drawRat(ctx, step);
    else drawPerson(ctx, step, variant);
    const map = new T.CanvasTexture(canvas);
    map.magFilter = map.minFilter = T.NearestFilter;
    map.generateMipmaps = false;
    map.colorSpace = T.SRGBColorSpace;
    frames.set(key, map);
  }
  return frames.get(key);
}

function attach(T, model, kind, variant = 0) {
  // Keep the existing articulated geometry as the actor's selection volume.
  model.traverse(part => { if (part.isMesh || part.isLine) part.visible = false; });
  const {pixels: [width, height], height: worldHeight} = sizes[kind];
  // Only solid sprite pixels write depth; glass can blend in front where it actually overlaps.
  const material = new T.SpriteMaterial({
    map: texture(T, kind, variant, 1, 0, false),
    depthWrite: true, alphaTest: .5, transparent: false, toneMapped: false,
  });
  const billboard = new T.Sprite(material);
  billboard.userData.pixelActor = {kind, variant};
  billboard.center.set(.5, 2 / height);
  billboard.position.y = .015;
  billboard.scale.set(worldHeight * width / height, worldHeight, 1);
  model.add(billboard);
  return billboard;
}

function update(T, billboard, camera, heading, now, moving, carrying = false) {
  const {kind, variant} = billboard.userData.pixelActor;
  const cameraRight = camera.matrixWorld.elements;
  const facing = -Math.sin(heading) * cameraRight[0] - Math.cos(heading) * cameraRight[2];
  if (Math.abs(facing) > .08) billboard.userData.direction = facing > 0 ? 1 : -1;
  const direction = billboard.userData.direction ?? 1;
  const step = moving ? 1 + Math.floor(now / sizes[kind].step) % 2 : 0;
  billboard.material.map = texture(T, kind, variant, direction, step, kind === 'dog' && !!carrying);
}

// Panel icons: the same pixel drawings as the actors in the town, as image URLs.
const icons = new Map();
function icon(kind, variant = 0, step = 0, carrying = false) {
  const key = [kind, variant, step, carrying].join(':');
  if (!icons.has(key)) {
    const canvas = document.createElement('canvas'); [canvas.width, canvas.height] = sizes[kind].pixels;
    const ctx = canvas.getContext('2d');
    if (kind === 'dog') drawCourierDinosaur(ctx, step, carrying); else if (kind === 'rat') drawRat(ctx, step); else drawPerson(ctx, step, variant);
    icons.set(key, canvas.toDataURL());
  }
  return icons.get(key);
}
root.BluehavenPixels = {attach, update, icon};
})(window);
