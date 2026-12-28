declare module '*/core/interop.js' {
  export function readSkeletonJson(json: unknown, name?: string): { skeleton: any; warnings?: string[] };
}
declare module '*/core/atlas.js' {
  export function parseAtlas(text: string): any;
}
declare module '*/core/pose.js' {
  export class Pose {
    constructor(sk: any);
    setToSetup(sk: any): void;
    quads(sk: any): Array<{ positions: Array<[number, number]> }>;
  }
}
declare module '*/core/state.js' {
  export class AnimationState {
    play(sk: any, name: string, looping: boolean, mix?: number): boolean;
    setAnimation(sk: any, track: number, name: string, looping: boolean, mix?: number): unknown;
    update(sk: any, dt: number): void;
    apply(sk: any, pose: any): void;
    stop(): void;
  }
}
declare module '*/webgl/renderer.js' {
  export class WebGLRenderer {
    constructor(gl: WebGLRenderingContext | WebGL2RenderingContext);
    atlasTextures(atlas: any, pages: Map<string, ImageBitmap>): any;
    begin(width: number, height: number, camera: { x: number; y: number; zoom: number }): void;
    drawSkeleton(sk: any, pose: any, textures: any): void;
    end(): void;
    dispose(): void;
  }
}
declare module '*.atlas?raw' {
  const text: string;
  export default text;
}
declare module '*.png' {
  const url: string;
  export default url;
}
