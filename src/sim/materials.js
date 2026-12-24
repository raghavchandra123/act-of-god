const solid = { skull: Infinity, density: 700, breakEnergy: Infinity, ignite: Infinity, burnTime: 0, melt: Infinity, conducts: 0, absorbs: 0, loud: 0.4, ricochet: 0, pierce: 1, slip: 0 };
const m = props => ({ ...solid, ...props });

export const MATERIALS = {
  wood: m({ skull: 30, density: 650, breakEnergy: 900, ignite: 300, burnTime: 90, absorbs: 0.2, loud: 0.5 }),
  glass: m({ skull: 26, density: 2500, breakEnergy: 12, loud: 0.9, shards: true }),
  crystal: m({ density: 2900, breakEnergy: 10, loud: 1, shards: true }),
  ceramic: m({ density: 2300, breakEnergy: 18, loud: 0.8, shards: true }),
  stone: m({ skull: 20, density: 2600, breakEnergy: 6000, loud: 0.6, ricochet: 0.5, pierce: 0 }),
  steel: m({ skull: 20, density: 7800, conducts: 1, loud: 1, ricochet: 0.8, pierce: 0 }),
  brass: m({ skull: 20, density: 8500, conducts: 1, loud: 1, ricochet: 0.6, pierce: 0 }),
  wire: m({ density: 7800, breakEnergy: 60, conducts: 1, loud: 0.3 }),
  rope: m({ density: 900, breakEnergy: 40, ignite: 230, burnTime: 12, absorbs: 0.6, loud: 0.1 }),
  fabric: m({ density: 300, breakEnergy: 200, ignite: 220, burnTime: 25, absorbs: 1, loud: 0.05 }),
  leather: m({ density: 860, breakEnergy: 700, ignite: 280, burnTime: 60, absorbs: 0.3, loud: 0.15 }),
  fur: m({ density: 200, breakEnergy: 400, ignite: 200, burnTime: 20, absorbs: 0.8, loud: 0.05 }),
  paper: m({ density: 250, breakEnergy: 5, ignite: 180, burnTime: 8, absorbs: 0.9, loud: 0.05 }),
  wax: m({ density: 900, breakEnergy: 15, ignite: 200, burnTime: 240, melt: 60, loud: 0.1 }),
  ice: m({ density: 917, breakEnergy: 60, melt: 0, loud: 0.7, slip: 0.9, shards: true, becomes: 'water' }),
  snow: m({ density: 250, breakEnergy: 4, melt: 0, loud: 0.02, slip: 0.3, becomes: 'water' }),
  plant: m({ density: 400, breakEnergy: 80, ignite: 320, burnTime: 30, absorbs: 0.3, loud: 0.1 }),
  food: m({ density: 800, breakEnergy: 10, ignite: 260, burnTime: 40, absorbs: 0.4, loud: 0.05, slip: 0.4 }),
  plastic: m({ skull: 40, density: 1100, breakEnergy: 70, ignite: 350, burnTime: 45, melt: 180, loud: 0.3 }),
  rubber: m({ density: 1200, breakEnergy: 500, ignite: 330, burnTime: 60, loud: 0.1 }),
  flesh: m({ density: 1000, breakEnergy: 80, conducts: 0.6, absorbs: 0.1, loud: 0.1 })
};

const EDGES = {
  stone: 'marble_bust plinth fireplace tiled_stove sauna_stove', brass: 'signal_cannon', glass: 'aquarium', plastic: 'sun_bed snowmobile', fabric: 'flour_sacks',
  steel: 'gas_hob stand_mixer steel_worktop dishwasher balcony_railing barbell fire_pit generator steam_press boiler snow_cannon',
  wood: 'grand_piano banquet_table bar_counter billiard_table writing_desk firewood_stack whisky_cask grandfather_clock bookcase secret_bookcase wardrobe log_stack spruce_log trick_guillotine'
};
export const RIMS = Object.fromEntries(Object.entries(EDGES).flatMap(([material, things]) => things.split(' ').map(k => [k, material])));

const fluid = props => ({ conducts: 0, slip: 0, ignite: Infinity, burnTime: 0, freeze: -Infinity, boil: 100, puts_out: false, ...props });

export const FLUIDS = {
  water: fluid({ conducts: 0.8, slip: 0.5, freeze: 0, puts_out: true }),
  champagne: fluid({ conducts: 0.7, slip: 0.5, freeze: -5, puts_out: true }),
  wine: fluid({ conducts: 0.7, slip: 0.5, freeze: -6, puts_out: true, stains: true }),
  spirits: fluid({ conducts: 0.2, slip: 0.4, ignite: 26, burnTime: 14, freeze: -27, boil: 78 }),
  oil: fluid({ slip: 0.95, ignite: 330, burnTime: 40, freeze: -10, boil: 300, erupts_with: 'water' }),
  fuel: fluid({ slip: 0.6, ignite: 40, burnTime: 25, freeze: -40, boil: 150, smells: true }),
  cheese: fluid({ slip: 0.7, ignite: 280, burnTime: 20, freeze: 30, boil: 100, sticky: true }),
  gas: fluid({ airborne: true, ignite: 20, burnTime: 0.2, explodes: true, smells: true }),
  flour: fluid({ airborne: true, ignite: 380, burnTime: 0.2, explodes: true, slip: 0.3 }),
  powder: fluid({ airborne: true, puts_out: true, blinds: true, slip: 0.3 }),
  steam: fluid({ airborne: true, blinds: true, scalds: true }),
  beeswax: fluid({ slip: 0.85, ignite: 60, burnTime: 16, freeze: -10, boil: 140, smells: true }),
  nitrogen: fluid({ slip: 0.4, chills: -196 }),
  monoxide: fluid({ airborne: true, unnoticed: true }),
  bleach: fluid({ conducts: 0.7, slip: 0.4, freeze: -8, puts_out: true, reacts: { with: 'acid', gives: 'fumes' } }),
  acid: fluid({ conducts: 0.9, slip: 0.4, freeze: -20, eats: true }),
  fumes: fluid({ airborne: true, chokes: true }),
  mud: fluid({ conducts: 0.6, slip: 0.7, freeze: -2, puts_out: true, clings: true }),
  cream: fluid({ slip: 0.6, freeze: -1, puts_out: true }),
  cocoa: fluid({ conducts: 0.6, slip: 0.5, freeze: -1, puts_out: true }),
  lather: fluid({ conducts: 0.6, slip: 0.95, freeze: -2, puts_out: true, clings: true }),
  lacquer: fluid({ slip: 0.5, ignite: 30, burnTime: 10, freeze: -60, boil: 78, clings: true }),
  polish: fluid({ slip: 0.95, ignite: 45, burnTime: 18, freeze: -20, boil: 150, clings: true })
};

export const ROLLS = { grip: 0.004, drag: 0.05 };
