import { ref } from 'vue';
import { skillOf, type SkillId } from '../gameplay/skills.ts';
import { keysOf, type Device } from './keys.ts';

/** Skills that were just learned. The game shows how to use them when the tree is closed. */
export const tips = ref<SkillId[]>([]);

/** The help of a skill in pieces. Names of actions in braces become keys. */
export const helpOf = (id: SkillId, device: Device): { text: string; key: boolean }[] =>
  (skillOf(id).use ?? '')
    .split(/[{}]/u)
    .map((text, i) =>
      i % 2 === 1 ? { text: keysOf(device, text)[0]!, key: true } : { text, key: false },
    )
    .filter(({ text }) => text !== '');
