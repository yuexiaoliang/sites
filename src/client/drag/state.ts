// Pointer coordinates change at frame rate and never participate in Vue rendering.
interface PointerDrag {
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  x: number;
  y: number;
  hasMoved: boolean;
  ghost: HTMLDivElement;
  frame: number;
}
export interface LinkDrag extends PointerDrag {
  ids: string[];
  moved: boolean;
  target: { sectionId: string; before: string | null } | null;
}
export interface SectionDrag extends PointerDrag {
  id: string;
  handle: HTMLButtonElement;
  scrollY: number;
  order: string[];
  active: boolean;
  ending: boolean;
  originX: number;
  originY: number;
  rowHeight: number;
  shield: HTMLDivElement;
  popup: HTMLDivElement;
  rows: Map<string, HTMLDivElement>;
}
export const pointer: { drag: LinkDrag | null; sectionDrag: SectionDrag | null } = {
  drag: null,
  sectionDrag: null,
};
