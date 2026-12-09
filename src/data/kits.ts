import type { ToolCategory, ToolProfile, ToolThickness, WrenchPosition } from '../types';

export interface KitTool {
  name: string;
  profile: ToolProfile;
  category: ToolCategory;
  thickness: ToolThickness;
  position: WrenchPosition;
}

export interface Kit {
  id: string;
  /** stored on every tool of the kit */
  name: string;
  brand: string;
  desc: string;
  tip: string;
  tools: KitTool[];
}

const pick = (name: string, profile: ToolProfile, category: ToolCategory = 'pick'): KitTool => ({ name, profile, category, thickness: '0.025', position: 'n/a' });

export const KITS: Kit[] = [
  {
    id: 'hh-folding',
    name: 'Skládací sada H&H',
    brand: 'H&H',
    desc: 'Kapesní „nožík“ se 6 výklopnými planžetami a napínákem do tvaru L.',
    tip: 'Vždy vyklop jen jednu planžetu a ostatní nech schované v rukojeti. Rukojeť je delší než u běžné planžety, takže na hrot tlač jemněji.',
    tools: [
      pick('Short Hook', 'short-hook'),
      pick('Medium Hook', 'medium-hook'),
      pick('Snake (vlnka)', 'snake', 'rake'),
      pick('Deep Hook', 'deep-hook'),
      pick('City Rake (zoubky)', 'city-rake', 'rake'),
      pick('Half-Diamond', 'half-diamond'),
      { name: 'Napínák L', profile: 'bok-wrench', category: 'tension', thickness: '0.040', position: 'BOK' },
    ],
  },
];

/** Tools that come with a fresh install as an example. */
export const SAMPLE_TOOL_IDS = ['tool-shorthook', 'tool-deephook', 'tool-halfdiamond', 'tool-cityrake', 'tool-tok', 'tool-bok'];
