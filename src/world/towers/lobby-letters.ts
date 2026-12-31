type Line = (readonly [x: number, y: number])[];

/**
 * Letters as a sign maker would bend them from one piece of brass. Each pair of digits is a point:
 * x from 0 to 2 and y from 0 to 4, and a space lifts the pen.
 */
const SHAPES: Record<string, string> = {
  A: '0003142320 0222',
  B: '000414231202 12211000',
  C: '241403011020',
  D: '00041423211000',
  E: '24040020 0212',
  F: '240400 0212',
  G: '2414030110202212',
  H: '0004 2024 0222',
  I: '1014',
  J: '24211001',
  K: '0004 240220',
  L: '040020',
  M: '0004122420',
  N: '00042024',
  O: '10010314232110',
  P: '000414231202',
  Q: '10010314232110 1120',
  R: '000414231202 1220',
  S: '24140312211000',
  T: '0424 1410',
  U: '0401102124',
  V: '041024',
  W: '0400122024',
  X: '0024 0420',
  Y: '041224 1210',
  Z: '04240020',
  '0': '10010314232110',
  '1': '031410',
  '2': '0314230020',
  '3': '04142312211000',
  '4': '10140121',
  '5': '24040212211000',
  '6': '2414030110211202',
  '7': '042410',
  '8': '122314031221100112',
  '9': '0010212314031222',
};

const ADVANCE = 0.82;

/** Width of a word whose letters are `size` high. */
export const widthOf = (text: string, size: number): number =>
  (text.length * ADVANCE - 0.32) * size;

/** Lines for `strokes`: the text starts at x, and stands on y. */
export function letters(text: string, x: number, y: number, size: number): Line[] {
  return [...text].flatMap((letter, i) =>
    (SHAPES[letter] ?? '')
      .split(' ')
      .filter(Boolean)
      .map((points) =>
        Array.from(
          { length: points.length / 2 },
          (_, k) =>
            [
              x + (i * ADVANCE + Number(points[k * 2]) * 0.25) * size,
              y + (Number(points[k * 2 + 1]) / 4) * size,
            ] as const,
        ),
      ),
  );
}
