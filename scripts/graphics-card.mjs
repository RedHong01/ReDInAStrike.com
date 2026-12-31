// The switches with which a headless Chromium draws on the graphics card: through Metal on a Mac, through Direct3D 11 on
// Windows. Asked for one the system does not have, Chromium says nothing and draws in software, many times slower, and
// whatever is measured or photographed then is not what a reader sees.
export const graphicsCard = ["--enable-gpu", "--ignore-gpu-blocklist", `--use-angle=${process.platform === "win32" ? "d3d11" : "metal"}`]
