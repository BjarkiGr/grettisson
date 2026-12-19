/** Browser monitor presentation. Virtual GPU output stays independent of this layer. */

export async function createPresenter(canvas) {
  if (navigator.gpu) {
    try {
      return await createWebGpuPresenter(canvas);
    } catch {
      // Fall through to WebGL or Canvas2D.
    }
  }
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: false });
  if (gl) return createWebGlPresenter(canvas, gl);
  return createCanvasPresenter(canvas);
}

function createCanvasPresenter(canvas) {
  const ctx = canvas.getContext('2d');
  let image = null;
  return {
    backend: 'Canvas2D',
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      image = ctx.createImageData(width, height);
    },
    present(pixels, width, height, dirty) {
      if (canvas.width !== width || canvas.height !== height || !image) this.resize(width, height);
      image.data.set(pixels);
      ctx.putImageData(image, 0, 0);
    }
  };
}

function createWebGlPresenter(canvas, gl) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, 'attribute vec2 p;varying vec2 v;void main(){v=p*0.5+0.5;v.y=1.0-v.y;gl_Position=vec4(p,0.0,1.0);}');
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, 'precision mediump float;varying vec2 v;uniform sampler2D t;void main(){gl_FragColor=texture2D(t,v);}');
  gl.compileShader(fs);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return {
    backend: 'WebGL',
    resize(width, height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    },
    present(pixels, width, height, dirty) {
      if (canvas.width !== width || canvas.height !== height) this.resize(width, height);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (dirty && dirty.w > 0 && dirty.h > 0 && dirty.w * dirty.h < width * height) {
        const packed = new Uint8Array(dirty.w * dirty.h * 4);
        for (let row = 0; row < dirty.h; row += 1) {
          const src = ((dirty.y + row) * width + dirty.x) * 4;
          packed.set(pixels.subarray(src, src + dirty.w * 4), row * dirty.w * 4);
        }
        gl.texSubImage2D(gl.TEXTURE_2D, 0, dirty.x, dirty.y, dirty.w, dirty.h, gl.RGBA, gl.UNSIGNED_BYTE, packed);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      }
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
}

async function createWebGpuPresenter(canvas) {
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('no adapter');
  const device = await adapter.requestDevice();
  const context = canvas.getContext('webgpu');
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  const shader = device.createShaderModule({
    code: `
      struct VSOut { @builtin(position) pos: vec4f, @location(0) uv: vec2f }
      @vertex fn vs(@builtin(vertex_index) i: u32) -> VSOut {
        var p = array<vec2f, 3>(vec2f(-1.0, -1.0), vec2f(3.0, -1.0), vec2f(-1.0, 3.0));
        var out: VSOut;
        out.pos = vec4f(p[i], 0.0, 1.0);
        out.uv = vec2f((p[i].x + 1.0) * 0.5, (1.0 - p[i].y) * 0.5);
        return out;
      }
      @group(0) @binding(0) var samp: sampler;
      @group(0) @binding(1) var tex: texture_2d<f32>;
      @fragment fn fs(in: VSOut) -> @location(0) vec4f {
        return textureSample(tex, samp, in.uv);
      }
    `
  });
  const pipeline = device.createRenderPipeline({
    layout: 'auto',
    vertex: { module: shader, entryPoint: 'vs' },
    fragment: { module: shader, entryPoint: 'fs', targets: [{ format }] }
  });
  const sampler = device.createSampler({ magFilter: 'nearest', minFilter: 'nearest' });
  let texture = null;
  let bindGroup = null;
  let texW = 0;
  let texH = 0;
  function ensure(width, height) {
    if (texture && texW === width && texH === height) return;
    texture = device.createTexture({
      size: [width, height],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    bindGroup = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: sampler },
        { binding: 1, resource: texture.createView() }
      ]
    });
    texW = width;
    texH = height;
    canvas.width = width;
    canvas.height = height;
  }
  return {
    backend: 'WebGPU',
    resize: ensure,
    present(pixels, width, height, dirty) {
      ensure(width, height);
      if (dirty && dirty.w > 0 && dirty.h > 0 && dirty.w * dirty.h < width * height) {
        device.queue.writeTexture(
          { texture, origin: { x: dirty.x, y: dirty.y } },
          pixels,
          { bytesPerRow: width * 4, offset: (dirty.y * width + dirty.x) * 4 },
          [dirty.w, dirty.h]
        );
      } else {
        device.queue.writeTexture({ texture }, pixels, { bytesPerRow: width * 4 }, [width, height]);
      }
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{
          view: context.getCurrentTexture().createView(),
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: { r: 0, g: 0, b: 0, a: 1 }
        }]
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindGroup);
      pass.draw(3);
      pass.end();
      device.queue.submit([encoder.finish()]);
    }
  };
}
