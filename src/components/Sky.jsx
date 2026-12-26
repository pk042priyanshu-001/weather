import { useEffect, useRef, useState } from "react";
import { FRAGMENT, VERTEX } from "../lib/shader.js";

const COLOURS = ["zenith", "horizon", "lit", "shade", "glow", "air"];
const SCALARS = ["cloud", "rain", "snow", "fog", "haze", "night", "phase", "wind"];
const MAX_PIXELS = 1_500_000;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

function compile(gl) {
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  return program;
}

const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(" ")})`;

export default function Sky({ scene, moving }) {
  const canvasRef = useRef(null);
  const engine = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
    if (!gl) return setFailed(true);
    let program;
    try {
      program = compile(gl);
    } catch (error) {
      console.error(error);
      return setFailed(true);
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(program, 0, "a");
    gl.vertexAttribPointer(gl.getAttribLocation(program, "a"), 2, gl.FLOAT, false, 0, 0);
    const at = {};
    const loc = (name) => (at[name] ??= gl.getUniformLocation(program, name));

    let frame = 0;
    let last = 0;
    let time = 20;
    let travel = 3;
    let quality = 1;
    let slow = 0;
    let nextStrike = 0;
    let strike = -10;
    let bolt = [0.7, 1];
    let live = null;
    let dock = 0;
    const state = { target: null, moving: true };

    const resize = () => {
      dock = document.querySelector(".dock")?.offsetHeight ?? 0;
      const { innerWidth: w, innerHeight: h } = window;
      const scale = Math.min(window.devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (w * h))) * quality;
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = (now) => {
      frame = 0;
      const gap = now - last;
      const dt = Math.min(gap / 1000, 0.05);
      last = now;
      if (!state.target) return;
      if (!live) live = structuredClone(state.target);

      // Ease every part of the scene towards the chosen hour.
      let settling = false;
      const ease = state.moving ? 1 - Math.exp(-dt * 4.5) : 1;
      for (const key in live) {
        live[key].forEach((v, i) => {
          const diff = state.target[key][i] - v;
          live[key][i] = v + diff * ease;
          if (Math.abs(diff) > 0.002) settling = true;
        });
      }

      if (state.moving) {
        time += dt;
        travel += dt * (0.006 + live.wind[0] * 0.09);
        // Lower the resolution if this device cannot keep up.
        slow = gap > 26 && gap < 200 ? slow + 1 : Math.max(0, slow - 0.5);
        if (slow > 40 && quality > 0.5) {
          quality -= 0.2;
          slow = 0;
          resize();
        }
        if (live.storm[0] > 0.5 && time > nextStrike) {
          strike = time;
          nextStrike = time + 5 + Math.random() * 8;
          bolt = [0.45 + Math.random() * 0.5, Math.random() * 50];
        }
      }

      const scrolled = Math.min(window.scrollY / window.innerHeight, 1);
      const ground = dock / window.innerHeight - scrolled * 0.12;
      const wide = window.innerWidth > 760;
      const place = ([p, height, visible]) => [
        wide ? 0.64 + p * 0.3 : 0.5 + p * 0.42,
        ground + 0.03 + height * (0.86 - ground - 0.03),
        visible,
      ];

      gl.uniform2f(loc("uRes"), canvas.width, canvas.height);
      gl.uniform1f(loc("uT"), time);
      gl.uniform1f(loc("uTravel"), travel);
      gl.uniform1f(loc("uGround"), ground);
      gl.uniform1f(loc("uFlash"), state.moving ? Math.exp(-(time - strike) * 4) * live.storm[0] * 0.8 : 0);
      gl.uniform2f(loc("uBolt"), ...bolt);
      for (const key of COLOURS) gl.uniform3f(loc(`u${cap(key)}`), ...live[key]);
      for (const key of SCALARS) gl.uniform1f(loc(`u${cap(key)}`), live[key][0]);
      gl.uniform3f(loc("uSun"), ...place(live.sun));
      gl.uniform3f(loc("uMoon"), ...place(live.moon));
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      if ((state.moving || (settling && ease < 1)) && !document.hidden) queue();
    };
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    const onResize = () => {
      resize();
      queue();
    };
    const onLost = (event) => {
      event.preventDefault();
      setFailed(true);
    };

    resize();
    engine.current = { state, queue, measure: () => { dock = document.querySelector(".dock")?.offsetHeight ?? 0; } };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", queue, { passive: true });
    document.addEventListener("visibilitychange", queue);
    canvas.addEventListener("webglcontextlost", onLost);
    return () => {
      cancelAnimationFrame(frame);
      engine.current = null;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", queue);
      document.removeEventListener("visibilitychange", queue);
      canvas.removeEventListener("webglcontextlost", onLost);
    };
  }, []);

  useEffect(() => {
    if (!engine.current) return;
    engine.current.state.target = scene;
    engine.current.state.moving = moving;
    engine.current.measure();
    engine.current.queue();
  }, [scene, moving]);

  const fallback = scene && failed
    ? { background: `linear-gradient(${css(scene.zenith)}, ${css(scene.horizon)})` }
    : undefined;

  return (
    <div className="sky" style={fallback} aria-hidden="true">
      {!failed && <canvas ref={canvasRef} />}
    </div>
  );
}
