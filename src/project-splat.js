/*!
 * <project-splat> — Gaussian splat scene for the web, by Alessio Lavigna (https://alessiolavigna.com)
 * MIT License. If you use it, please credit the creator in your legal pages
 * (Privacy or Impressum) with a link to https://alessiolavigna.com
 *
 * Usage: <project-splat src="scenes/my-scene.sog" mobile-src="scenes/my-scene-mobile.sog"></project-splat>
 * Mouse parallax, gradual fisheye lens that turns into a
 * tele lens with dolly-zoom compensation on hover. Needs three and @sparkjsdev/spark.
 */
import * as THREE from 'three';
import { SparkRenderer } from '@sparkjsdev/spark';

class ProjectSplat extends HTMLElement {
  connectedCallback() {
    this.controller = new AbortController();
    this.start(this.controller.signal).catch(error => {
      if (error.name !== 'AbortError') {
        console.error('Impossibile visualizzare la copertina 3D', error);
        this.stop();
      }
    });
  }

  async start(signal) {
    const content = await loadGaussianSplat({ asset: { url: this.getAttribute('src'), mobileUrl: this.getAttribute('mobile-src'), name: this.getAttribute('name') }, mobile: matchMedia('(max-width:700px)').matches, signal });
    if (signal.aborted) { content.dispose(); return; }
    this.content = content;
    const renderer = this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.append(renderer.domElement);
    const scene = new THREE.Scene();
    // Vertical field of view from the 3000 px capture and its 2941.74 px focal length.
    const camera = new THREE.PerspectiveCamera(2 * THREE.MathUtils.radToDeg(Math.atan(1500 / 2941.74)), 1, .02, 12);
    let dirty = true;
    const spark = this.spark = new SparkRenderer({ renderer, onDirty: () => { dirty = true; } });
    scene.add(spark, content.object);
    const portrait = this.portrait = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType, depthBuffer: false,
    });
    const lensMaterial = this.lensMaterial = new THREE.ShaderMaterial({
      uniforms: { portrait: { value: portrait.texture }, lens: { value: 0 } },
      depthTest: false, depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0., 1.);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D portrait;
        uniform float lens; // 0 = grandangolo (fish eye), 1 = tele (nessuna distorsione)
        void main() {
          vec2 offset = vUv - .5;
          float radius = 2. * max(abs(offset.x), abs(offset.y));
          // Fish eye graduale dal centro; ai bordi l'ingrandimento radiale resta 1.40.
          // Distorsione graduale: parte dal centro e cresce fino ai bordi (stessa intensità finale di prima).
          float inset = .5 * (1. - 1. / 1.40) * .55 * radius * radius * (1. - lens);
          vec2 sampleUv = vUv - offset * (inset / max(radius, .0001));
          gl_FragColor = texture2D(portrait, sampleUv);
          #include <colorspace_fragment>
        }`,
    });
    const lensScene = new THREE.Scene();
    const lensCamera = new THREE.Camera();
    this.lensGeometry = new THREE.PlaneGeometry(2, 2);
    lensScene.add(new THREE.Mesh(this.lensGeometry, lensMaterial));
    const target = new THREE.Vector2();
    // Cambio di lente: grandangolo a riposo, tele (più zoom, niente fish eye) col cursore sopra il riquadro.
    let lensTarget = 0, lensAmount = 0, baseZoom = 1;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    window.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') {
        const box = this.getBoundingClientRect();
        lensTarget = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom ? 1 : 0;
      }
      if (reduced.matches || event.pointerType === 'touch') return;
      target.set(
        (event.clientX / window.innerWidth - .5) * .0995328,
        (.5 - event.clientY / window.innerHeight) * .0684288
      );
    }, { signal, passive: true });
    const recenter = () => { target.set(0, 0); lensTarget = 0; };
    document.documentElement.addEventListener('pointerleave', recenter, { signal });
    window.addEventListener('blur', recenter, { signal });
    const resize = () => {
      const {width,height} = this.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width,height,false);
      portrait.setSize(renderer.domElement.width, renderer.domElement.height);
      camera.aspect = width/height;
      baseZoom = this.hasAttribute('expanded') ? Math.max(1, camera.aspect / .75) : 1;
      camera.zoom = baseZoom * (1 + .8 * lensMaterial.uniforms.lens.value);
      camera.updateProjectionMatrix();
      dirty = true;
    };
    this.observer = new ResizeObserver(resize);
    this.observer.observe(this);
    resize();
    let previous = performance.now();
    const draw = time => {
      if (signal.aborted) return;
      this.frame = requestAnimationFrame(draw);
      const smoothing = 1 - Math.exp(-Math.min(time-previous,100)*.012);
      previous = time;
      if (document.hidden) return;
      if (reduced.matches) target.set(0,0);
      if (Math.abs(lensTarget - lensAmount) > .001) {
        lensAmount += (lensTarget - lensAmount) * (reduced.matches ? 1 : smoothing * .7);
        if (Math.abs(lensTarget - lensAmount) < .001) lensAmount = lensTarget;
        const eased = lensAmount * lensAmount * (3 - 2 * lensAmount);
        lensMaterial.uniforms.lens.value = eased;
        // Dolly zoom: la focale si allunga (x1,8) e la camera arretra della stessa proporzione,
        // così il soggetto (a 0,78 m) resta della stessa grandezza e lo sfondo si comprime come con un tele.
        camera.zoom = baseZoom * (1 + .8 * eased);
        camera.position.z = .78 * .8 * eased;
        camera.updateProjectionMatrix();
        dirty = true;
      }
      const moving = Math.abs(camera.position.x-target.x)+Math.abs(camera.position.y-target.y)>.00001;
      if (!dirty && !moving && this.hasAttribute('ready')) return;
      dirty = false;
      camera.position.x += (target.x-camera.position.x)*smoothing;
      camera.position.y += (target.y-camera.position.y)*smoothing;
      camera.lookAt(0,0,-.78);
      renderer.setRenderTarget(portrait);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      renderer.render(lensScene, lensCamera);
      if (spark.activeSplats > 0) this.setAttribute('ready','');
    };
    this.frame = requestAnimationFrame(draw);
  }

  disconnectedCallback() { this.stop(); }

  stop() {
    this.controller?.abort();
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.content?.dispose();
    this.spark?.dispose();
    this.portrait?.dispose();
    this.lensGeometry?.dispose();
    this.lensMaterial?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
    this.renderer?.domElement.remove();
    this.content = this.spark = this.renderer = null;
    this.removeAttribute('ready');
  }
}

customElements.define('project-splat', ProjectSplat);


/** Load only real Gaussian Splat assets. Never synthesize replacement geometry. */
async function loadGaussianSplat({ asset, mobile, signal, onProgress }) {
  if (!asset) throw new Error('No Gaussian Splat asset configured');
  const { SplatMesh } = await import('@sparkjsdev/spark');
  const url = mobile && asset.mobileUrl ? asset.mobileUrl : asset.url;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Splat request failed: ${response.status}`);
  const total = Number(response.headers.get('content-length'));
  const reader = response.body?.getReader();
  let fileBytes;
  if (reader) {
    const chunks = []; let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); received += value.length;
      onProgress?.(total ? Math.min(99, Math.round(received / total * 100)) : null);
    }
    fileBytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) { fileBytes.set(chunk, offset); offset += chunk.length; }
  } else fileBytes = new Uint8Array(await response.arrayBuffer());
  signal.throwIfAborted();
  const object = new SplatMesh({ fileBytes, fileName: asset.name || url, raycastable: false });
  try { await object.initialized; signal.throwIfAborted(); }
  catch (error) { object.dispose(); throw error; }
  // This source uses OpenCV camera coordinates: +Y down, +Z forward.
  object.rotation.x = Math.PI;
  return { object, dispose() { object.dispose(); } };
}
