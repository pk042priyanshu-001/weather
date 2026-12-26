import { FRAGMENT, VERTEX } from "./shader.js";

const COLOURS = ["zenith", "horizon", "lit", "shade", "glow", "air"];
const SCALARS = ["cloud", "rain", "snow", "fog", "haze", "night", "phase", "wind"];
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

// Draws one frame of a scene. Used by the page background and the share card.
export function createRenderer(canvas) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
  if (!gl) throw new Error("WebGL is not available");
  const program = compile(gl);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "a");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = {};
  const loc = (name) => (at[name] ??= gl.getUniformLocation(program, name));

  return {
    draw(scene, { time, travel, ground, flash = 0, bolt = [0, 0], wide }) {
      const place = ([p, height, visible]) => [
        wide ? 0.64 + p * 0.3 : 0.5 + p * 0.42,
        ground + 0.03 + height * (0.86 - ground - 0.03),
        visible,
      ];
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(loc("uRes"), canvas.width, canvas.height);
      gl.uniform1f(loc("uT"), time);
      gl.uniform1f(loc("uTravel"), travel);
      gl.uniform1f(loc("uGround"), ground);
      gl.uniform1f(loc("uFlash"), flash);
      gl.uniform2f(loc("uBolt"), ...bolt);
      for (const key of COLOURS) gl.uniform3f(loc(`u${cap(key)}`), ...scene[key]);
      for (const key of SCALARS) gl.uniform1f(loc(`u${cap(key)}`), scene[key][0]);
      gl.uniform3f(loc("uSun"), ...place(scene.sun));
      gl.uniform3f(loc("uMoon"), ...place(scene.moon));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}
