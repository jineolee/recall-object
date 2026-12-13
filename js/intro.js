'use strict';

// World poses extracted from gallery.glb. Only the camera data is needed at runtime.
const parcelViews = [
    { y: 1.60, z: 8, q: [-.03742119,0,0,.99929958], width: 1.94 },
    { y: 2.04, z: 1.8, q: [-.25897387,0,0,.96588433], width: .96 },
    { y: 2.50, z: .10, q: [-.68318409,0,0,.73024619], width: .99 }
];

function parcelFraming(T, camera) {
    const poses = parcelViews.map(view => ({
        rotation: new T.Quaternion(...view.q).normalize(),
        distance: Math.hypot(view.y - 1.207, view.z),
        width: view.width
    }));
    const axis = new T.Vector3(), tilt = new T.Quaternion();
    return (aspect, step, horizontal = 0, vertical = 0) => {
        const i = Math.min(1, Math.floor(step));
        const a = poses[i], b = poses[i + 1];
        const mix = (x,y) => T.MathUtils.lerp(x,y,step-i);
        const distance = mix(a.distance,b.distance);
        const width = mix(a.width,b.width);
        const fit = 2 * Math.atan(width / (2 * aspect * distance));
        camera.aspect = aspect;
        camera.fov = T.MathUtils.clamp(T.MathUtils.radToDeg(fit),28.409272,65);
        const depth = Math.max(distance,width / (2 * aspect * Math.tan(T.MathUtils.degToRad(camera.fov / 2))));
        camera.quaternion.slerpQuaternions(a.rotation,b.rotation,step-i);
        // Orbit around the parcel in screen space, without a pole flip at the top.
        const angle = step === 2 ? Math.hypot(horizontal,vertical) : 0;
        if (angle) {
            axis.set(-vertical,horizontal,0).normalize();
            camera.quaternion.multiply(tilt.setFromAxisAngle(axis,angle));
        }
        // Leave space for the raised flaps at oblique angles.
        camera.position.set(0,0,depth + .58*Math.sin(angle)).applyQuaternion(camera.quaternion);
        camera.position.y += 1.207;
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
    };
}

// Sample the original 30 fps clips directly, without looping at their final frame.
function poseAtFrame(T, asset) {
    const mixer = new T.AnimationMixer(asset.scene);
    const clip = asset.animations[0];
    const action = mixer.clipAction(clip).play();
    action.paused = true;
    return frame => {
        action.time = Math.min(frame / 30, clip.duration);
        mixer.update(0);
    };
}

// The inner and outer cardboard share one skinned mesh and one texture.
// Shade after lighting so even specular highlights fade toward the bottom.
function shadeParcelInterior(root) {
    root.traverse(mesh => {
        if (!mesh.isMesh) return;
        mesh.material.onBeforeCompile = shader => {
            shader.vertexShader = 'varying vec3 vParcelPoint;\n' + shader.vertexShader.replace(
                '#include <project_vertex>',
                `#include <project_vertex>
                vParcelPoint = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
            shader.fragmentShader = 'varying vec3 vParcelPoint;\n' + shader.fragmentShader.replace(
                '#include <opaque_fragment>',
                `// Inner wall planes: x = ±.303, z = ±.203; exterior starts at .306/.206.
                vec3 p = vParcelPoint;
                float inside = (1.0 - smoothstep(.3035, .3055, abs(p.x)))
                             * (1.0 - smoothstep(.2035, .2055, abs(p.z)))
                             * smoothstep(1.0005, 1.003, p.y)
                             * (1.0 - smoothstep(1.408, 1.410, p.y));
                float height = smoothstep(1.015, 1.408, p.y);
                vec3 shade = mix(vec3(.002, .001, .0006), vec3(.19, .115, .075), height * height);
                outgoingLight *= mix(vec3(1.0), shade, inside);
                #include <opaque_fragment>`);
        };
    });
}

function loadIntroEngine() {
    if (window.Intro3D) return Promise.resolve(window.Intro3D);
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'vendor/three-intro.js';
        script.onload = () => resolve(window.Intro3D);
        script.onerror = reject;
        document.head.append(script);
    });
}

export async function playParcelIntro(panel, done) {
    const canvas = panel.querySelector('canvas');
    const status = panel.querySelector('span');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const events = new AbortController();
    const on = (node, type, fn) => node.addEventListener(type, fn, {signal: events.signal});
    let frame, renderer, scene, observer, drag, ended = false;
    let view = 0, progress = 0, transition = null;
    function state(step, label) {
        panel.dataset.step = step;
        panel.setAttribute('aria-label', label);
    }
    state('loading','Loading parcel');
    status.textContent = 'Loading…';
    status.hidden = false;
    canvas.hidden = true;
    async function finish() {
        if (ended) return;
        ended = true;
        clearTimeout(timeout);
        events.abort();
        cancelAnimationFrame(frame);
        observer?.disconnect();
        // Keep the final frame behind the rising memory sheet.
        await done();
        scene?.traverse(obj => {
            obj.geometry?.dispose();
            if (!obj.material) return;
            for (const value of Object.values(obj.material)) {
                if (value?.isTexture) { value.dispose(); value.image?.close?.(); }
            }
            obj.material.dispose();
        });
        renderer?.dispose();
    }
    function unavailable() {
        if (ended || panel.dataset.step === 'error') return;
        clearTimeout(timeout);
        cancelAnimationFrame(frame);
        observer?.disconnect();
        state('error','3D unavailable. Continue to memories');
        canvas.hidden = true;
        status.hidden = false;
        status.textContent = '3D unavailable. Continue →';
        on(panel,'click',finish);
    }
    const timeout = setTimeout(unavailable,30000);
    on(canvas,'webglcontextlost',unavailable);
    try {
        const T = await loadIntroEngine();
        const loader = new T.GLTFLoader();
        const [box,tape] = await Promise.all(['box','tape'].map(name =>
            loader.loadAsync('assets/models/' + name + '.glb')));
        if (ended || panel.dataset.step === 'error') return;
        clearTimeout(timeout);
        scene = new T.Scene();
        scene.add(box.scene,tape.scene);
        shadeParcelInterior(box.scene);
        const setBox = poseAtFrame(T,box), setTape = poseAtFrame(T,tape);
        setBox(60);
        setTape(0);
        const key = new T.DirectionalLight(0xfff7ed,3.4);
        key.position.set(-3.5,6.5,4.5);
        key.target.position.set(0,.8,0);
        scene.add(key,key.target,new T.AmbientLight(0xffffff,1.15));
        const camera = new T.PerspectiveCamera(30,1,.01,100);
        const compose = parcelFraming(T,camera);
        renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true});
        renderer.setClearColor(0,0);
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.setPixelRatio(Math.min(devicePixelRatio,2));
        const limit = T.MathUtils.degToRad(35);
        let aspect, idleStart = reduced ? null : performance.now();
        let horizontal = 0, vertical = 0, returning = null;
        function draw() {
            compose(aspect,view,horizontal,vertical);
            renderer.render(scene,camera);
        }
        function resize() {
            if (!panel.clientHeight || ended) return;
            aspect = panel.clientWidth / panel.clientHeight;
            renderer.setSize(panel.clientWidth,panel.clientHeight,false);
            draw();
        }
        resize();
        observer = new ResizeObserver(resize);
        observer.observe(panel);
        canvas.hidden = false;
        status.hidden = true;
        state('start','Tap to move closer to the parcel');

        function tick(now) {
            if (ended || panel.dataset.step === 'error') return;
            const step = panel.dataset.step;
            if (returning) {
                const t = T.MathUtils.clamp((now-returning.start)/420,0,1);
                const remaining = (1-t)**3;
                horizontal = returning.horizontal*remaining;
                vertical = returning.vertical*remaining;
                if (t === 1) returning = null;
            }
            if (idleStart !== null) setTape((Math.max(0,now-idleStart)%1000)*.03);
            if (step === 'moving') {
                const {from,start,duration} = transition;
                const t = T.MathUtils.clamp((now-start)/duration,0,1);
                view = from + t*t*(3-2*t);
                if (t === 1) {
                    if (view === 1) state('close','Tap to view the top of the parcel');
                    else state('tape','Drag to rotate. Drag tape left or press Left Arrow to peel.');
                }

            } else if (step === 'opening') {
                const elapsed = now-transition.start;
                setBox(60 + Math.max(0,elapsed)*.03);
                // Hold on the fully opened parcel before fading to the first memory.
                const openDuration = 40 / 30 * 1000;
                if (elapsed >= openDuration + 600) {
                    draw();
                    return finish();
                }
            }
            draw();
            if (returning || ['moving','opening'].includes(panel.dataset.step) ||
                idleStart !== null) {
                frame = requestAnimationFrame(tick);
            }
        }
        if (idleStart !== null) frame = requestAnimationFrame(tick);
        on(panel,'click',() => {
            if (!['start','close'].includes(panel.dataset.step)) return;
            transition = {from:view,start:performance.now(),duration:reduced ? 1 : view === 0 ? 1800 : 1200};
            state('moving','Moving camera');
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(tick);
        });

        function peel(value) {
            cancelAnimationFrame(frame);
            idleStart = null;
            if (returning) frame = requestAnimationFrame(tick);
            progress = T.MathUtils.clamp(value,0,1);
            setTape(30 + progress*30);
            if (progress >= .9999) {
                drag = null;
                tape.scene.visible = false;
                cancelAnimationFrame(frame);
                state('opening','Opening parcel');
                transition = {start:performance.now()};
                frame = requestAnimationFrame(tick);
            }
            draw();
        }
        // Project the deformed tape, not its original full-length mesh, after each release.
        on(panel,'pointerdown',e => {
            if (panel.dataset.step !== 'tape' || drag || !e.isPrimary || e.button !== 0) return;
            const rect = canvas.getBoundingClientRect();
            const bounds = new T.Box3().setFromObject(tape.scene,true);
            const center = bounds.getCenter(new T.Vector3());
            const project = (x,z) => {
                const point = new T.Vector3(x,center.y,z).project(camera);
                return {x:(point.x+1)*rect.width/2,y:(1-point.y)*rect.height/2};
            };
            // Follow the slanted strip rather than treating its entire bounding rectangle as tape.
            const left = project(bounds.min.x,center.z), right = project(bounds.max.x,center.z);
            const dx = right.x-left.x, dy = right.y-left.y;
            const length = Math.hypot(dx,dy) || 1;
            const x = e.clientX-rect.left, y = e.clientY-rect.top;
            const t = T.MathUtils.clamp(((x-left.x)*dx+(y-left.y)*dy)/(length*length),0,1);
            const edge = project(bounds.min.x+t*(bounds.max.x-bounds.min.x),bounds.max.z);
            const cx = left.x+t*dx, cy = left.y+t*dy;
            const radius = Math.max(22,Math.hypot(edge.x-cx,edge.y-cy)+12);
            const onTape = Math.hypot(x-cx,y-cy) <= radius;
            e.preventDefault();
            if (!onTape) returning = null;
            panel.setPointerCapture(e.pointerId);
            drag = {id:e.pointerId,x:e.clientX,y:e.clientY,onTape,
                horizontal,vertical,scale:limit/(rect.width*.42),
                ux:dx/length,uy:dy/length,base:progress,
                distance:Math.max(12,Math.min(rect.width*.56*(1-progress),x-10))};
        });
        on(panel,'pointermove',e => {
            if (!drag || drag.id !== e.pointerId) return;
            const dx = drag.x-e.clientX, dy = drag.y-e.clientY;
            if (!drag.onTape) {
                horizontal = drag.horizontal + dx*drag.scale;
                vertical = drag.vertical - dy*drag.scale;
                const factor = Math.max(1,Math.hypot(horizontal,vertical)/limit);
                horizontal /= factor;
                vertical /= factor;
                draw();
                return;
            }
            const pull = dx*drag.ux + dy*drag.uy;
            if (pull < 3 && progress === drag.base) return;
            peel(drag.base + (1-drag.base)*Math.max(0,pull)/drag.distance);
        });
        for (const type of ['pointerup','pointercancel','lostpointercapture']) {
            on(panel,type,e => {
                if (drag?.id !== e.pointerId) return;
                const orbit = !drag.onTape;
                drag = null;
                if (!orbit || (!horizontal && !vertical)) return;
                if (reduced) {
                    horizontal = vertical = 0;
                    draw();
                    return;
                }
                returning = {horizontal,vertical,start:performance.now()};
                cancelAnimationFrame(frame);
                frame = requestAnimationFrame(tick);
            });
        }
        on(panel,'keydown',e => {
            if (panel.dataset.step === 'tape' && e.key === 'ArrowLeft' && !drag) {
                e.preventDefault();
                peel(progress+.1);
            }
        });
    } catch (error) {
        console.warn('Parcel intro unavailable:',error);
        unavailable();
    }
}
