// Shared by the original shader and the Canvas renderer. The seed and the
// 256 nearest-neighbour path samples are part of the published composition.
export const tilt = -.3;
export const fov = 48;
export const cameraDistance = aspect => aspect < 1 ? 15 : 9;
export function starfieldModel(compact) {
  const samples = 256, data = new Float32Array(samples * 4);
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1) * Math.PI * 2;
    data[i*4] = Math.cos(t) * 3.6;
    data[i*4+1] = Math.sin(t) * 1.6;
    data[i*4+2] = Math.sin(t * 2) * .6;
    data[i*4+3] = 1;
  }
  const count = compact ? 4000 : 12000;
  const seeds = new Float32Array(count * 4);
  let seed = 1729;
  for (let i = 0; i < seeds.length; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    seeds[i] = seed / 4294967296;
  }
  return {count, seeds, samples, data};
}

// Move the camera rather than scaling the output. A logarithmic target makes
// opposite wheel strokes reversible and preserves depth between nearby stars.
export function createView(host, hero, signal) {
  const pointers = new Map();
  const active = () => hero.classList.contains('star-interacting');
  const on = (name, handler, opts) => host.addEventListener(name, handler, {signal, ...opts});
  let target = 0, current = 0;
  const adjust = delta => {
    target = Math.max(Math.log(.58), Math.min(Math.log(2.4), target + delta));
  };
  function reset() {
    pointers.clear();
    view.yaw = view.pitch = target = 0;
  }
  const view = {
    yaw:0, pitch:0, zoom:1,
    tick(dt, exploring) {
      if (!exploring && (target || pointers.size || view.yaw || view.pitch)) reset();
      if (current === target) return;
      current += (target - current) * (1 - Math.exp(-dt * 10));
      if (Math.abs(target - current) < .0001) current = target;
      view.zoom = Math.exp(current);
      host.dataset.zoom = view.zoom.toFixed(3);
    }
  };
  host.dataset.zoom = '1.000';
  on('wheel', e => {
    if (!active() || e.ctrlKey || e.metaKey || !e.deltaY) return;
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? host.clientHeight : 1;
    e.preventDefault();
    adjust(Math.max(-600, Math.min(600, e.deltaY * unit)) * .0014);
  }, {passive:false});
  on('pointerdown', e => {
    if (!active() || pointers.size >= 2) return;
    host.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, e);
  });
  on('pointermove', e => {
    const last = pointers.get(e.pointerId);
    if (!active() || !last) return;
    if (pointers.size === 2) {
      const other = [...pointers.values()].find(p => p.pointerId !== e.pointerId);
      const span = p => Math.max(8, Math.hypot(p.clientX-other.clientX,p.clientY-other.clientY));
      adjust(Math.log(span(e)/span(last)));
    } else {
      view.yaw += (e.clientX - last.clientX) * .008;
      view.pitch += (e.clientY - last.clientY) * .008;
    }
    pointers.set(e.pointerId, e);
  });
  for (const name of ['pointerup','pointercancel','lostpointercapture']) {
    on(name, e => pointers.delete(e.pointerId));
  }
  on('dblclick', () => { if (active()) reset(); });
  on('keydown', e => {
    if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft': view.yaw -= .15; break;
      case 'ArrowRight': view.yaw += .15; break;
      case 'ArrowUp': view.pitch -= .15; break;
      case 'ArrowDown': view.pitch += .15; break;
      case '+': case '=': adjust(.18); break;
      case '-': adjust(-.18); break;
      case '0': reset(); break;
      default: return;
    }
    e.preventDefault();
  });
  return view;
}
