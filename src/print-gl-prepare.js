// Compile a scene's shaders before the scene is there. Asked for in the
// context that draws with them, a program a machine has never met holds the
// page for up to half a second, while the reader scrolls towards the scene.
// Here they are only started, in a context of their own, and looked at now and
// then (KHR_parallel_shader_compile); the scene's own context then finds them
// ready. Without the extension the scene compiles them itself, as before.
export function prepareShaders(pairs, attributes = []) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1
  const gl = canvas.getContext("webgl2")
  const compiler = gl?.getExtension("KHR_parallel_shader_compile")
  const release = () => gl?.getExtension("WEBGL_lose_context")?.loseContext()
  if (!compiler) { release(); return Promise.resolve() }
  const programs = pairs.map(([vertex, fragment]) => {
    const program = gl.createProgram()
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type)
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    attributes.forEach((name, index) => gl.bindAttribLocation(program, index, name))
    gl.linkProgram(program)
    return program
  })
  return new Promise((resolve) => {
    // Metal is done in a moment, Direct3D (Windows) may take ten seconds and more. The
    // context is given up only when the compiler is through with it: before that, giving it
    // up waits for the compiler, and the page stands still for as long.
    const until = performance.now() + 30000
    const look = () => {
      const done = gl.isContextLost() ||
        programs.every((program) => gl.getProgramParameter(program, compiler.COMPLETION_STATUS_KHR))
      if (done) release()
      const late = performance.now() > until
      if (done || late) resolve()
      if (!done) setTimeout(look, late ? 1000 : 40)
    }
    setTimeout(look, 40)
  })
}
