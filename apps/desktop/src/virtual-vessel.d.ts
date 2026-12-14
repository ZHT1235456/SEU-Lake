declare module "virtual:seu-field" {
  const files: Record<string, string> | null;
  export default files;
}
declare module "virtual:seu-vessel" {
  const source: null | {
    url: string;
    revision: string;
    deck: number;
    level: {
      sha256: string;
      parts: import("../../../packages/vessel/rig").PartSpec[];
    };
    upgrade?: {
      sha256: string;
      parts: import("../../../packages/vessel/rig").PartSpec[];
      bytes: number;
      chunks: string[];
    };
  };
  export default source;
}
