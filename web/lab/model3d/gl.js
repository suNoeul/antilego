// 본문 치수 모형을 그리는 가장 작은 WebGL1 그리개. 라이브러리를 쓰지 않는다.
// 장면이 축에 나란한 상자와 면, 선, 납작한 실루엣뿐이라 투영은 view.js가 계산해서 넘기고,
// 여기서는 클립 공간의 삼각형을 겹(layer) 순서대로 그리기만 한다.
// 꼭짓점 하나는 실수 7개다: x, y, z(클립 공간), r, g, b, a.
const STRIDE = 7;
const VS = `attribute vec3 a_pos; attribute vec4 a_col; varying vec4 v_col;
void main() { v_col = a_col; gl_Position = vec4(a_pos, 1.0); }`;
const FS = `precision mediump float; varying vec4 v_col;
void main() { gl_FragColor = v_col; }`;

// WebGL을 쓸 수 없으면 null을 돌려준다(그러면 view.js가 치수 표로 바꾼다).
export function createRenderer(canvas, { onLost, onRestored } = {}) {
  const opts = { alpha: false, antialias: true, depth: true, stencil: false, powerPreference: 'low-power' };
  let gl = null;
  try { gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts); } catch { gl = null; }
  if (!gl) return null;

  let program = null, buffer = null, aPos = -1, aCol = -1, lost = false;
  function setup() {
    const compile = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) || 'shader');
      return shader;
    };
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VS));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) || 'link');
    aPos = gl.getAttribLocation(program, 'a_pos');
    aCol = gl.getAttribLocation(program, 'a_col');
    buffer = gl.createBuffer();
  }
  try { setup(); } catch { return null; }

  const lostHandler = e => { e.preventDefault(); lost = true; onLost?.(); };
  const restoredHandler = () => { try { setup(); lost = false; onRestored?.(); } catch { lost = true; } };
  canvas.addEventListener('webglcontextlost', lostHandler);
  canvas.addEventListener('webglcontextrestored', restoredHandler);

  return {
    get lost() { return lost || gl.isContextLost(); },
    // clear: 바탕색 [r, g, b]. layers: [{ data: number[], depthTest, depthWrite, blend, offset }]
    //   offset — 면을 살짝 뒤로 물린다. 같은 자리에 놓인 모서리 선이 면에 묻히지 않게 하려는 것이다.
    draw(clear, layers) {
      if (this.lost) return false;
      let total = 0;
      for (const layer of layers) total += layer.data.length;
      const all = new Float32Array(total);
      let at = 0;
      for (const layer of layers) { all.set(layer.data, at); layer.first = at / STRIDE; at += layer.data.length; }
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.depthMask(true);
      gl.clearColor(clear[0], clear[1], clear[2], 1);
      gl.clearDepth(1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, all, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, STRIDE * 4, 0);
      gl.enableVertexAttribArray(aCol);
      gl.vertexAttribPointer(aCol, 4, gl.FLOAT, false, STRIDE * 4, 12);
      gl.depthFunc(gl.LEQUAL);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.polygonOffset(1, 1);
      for (const layer of layers) {
        if (!layer.data.length) continue;
        if (layer.depthTest) gl.enable(gl.DEPTH_TEST); else gl.disable(gl.DEPTH_TEST);
        gl.depthMask(!!layer.depthWrite);
        if (layer.blend) gl.enable(gl.BLEND); else gl.disable(gl.BLEND);
        if (layer.offset) gl.enable(gl.POLYGON_OFFSET_FILL); else gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.drawArrays(gl.TRIANGLES, layer.first, layer.data.length / STRIDE);
      }
      return true;
    },
    // 방금 그린 화면의 픽셀(RGBA, 아래에서 위로). 검사에서 실제로 그려졌는지 확인할 때 쓴다.
    read() {
      const w = canvas.width, h = canvas.height, out = new Uint8Array(w * h * 4);
      if (!this.lost && w && h) gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
      return { w, h, data: out };
    },
    dispose() {
      canvas.removeEventListener('webglcontextlost', lostHandler);
      canvas.removeEventListener('webglcontextrestored', restoredHandler);
      try { gl.deleteBuffer(buffer); gl.deleteProgram(program); } catch { /* 이미 잃은 문맥 */ }
    },
  };
}
