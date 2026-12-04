export const PRIZE_GOAL = 4;

// 4-Step Workshop Challenge (~2 minutes) -> Show Completion Screen at Booth for Treat
export const LINEAR_STEPS = [
  {
    id: 'centerpiece',
    stepNum: 1,
    shortLabel: '1. CAD Lab',
    title: 'Step 1: CAD Engine, UR5e Robot & Ion Thruster',
    prompt: 'Follow the floor arrows to the 3D Showcase Bench and inspect the Engine, UR5e Robot, or Thruster.',
    badge: 'STEP 1 OF 4 · WHAT MEs BUILD',
    color: '#38bdf8',
    pos: { x: 0.4, z: -5.4 },
    jumpPos: { x: 0.4, y: 1.65, z: -2.2 },
    jumpYaw: 0,
    jumpPitch: -0.08,
    hook: 'Orbit in 3D, open the Glass-Case CAD Engine exploded view, articulate the 6-Axis UR5e Robot, or adjust Ion Thruster output.',
    spotlightTitle: 'Why Mechanical Engineering: Robotics, EVs & Aerospace',
    spotlightText:
      'Mechanical Engineers design electric drivetrains, industrial 6-axis robots, and propulsion turbines. In UPHSD BSME, you model and test these systems hands-on.'
  },
  {
    id: 'thermo',
    stepNum: 2,
    shortLabel: '2. Boiler',
    title: 'Step 2: Industrial Steam Boiler',
    prompt: 'Follow the floor arrows to the corner Boiler and hold pressure inside the 5.5-8.0 bar range.',
    badge: 'STEP 2 OF 4 · ENERGY & POWER',
    color: '#f97316',
    pos: { x: -4.8, z: -5.6 },
    jumpPos: { x: -4.8, y: 1.65, z: -2.9 },
    jumpYaw: 0,
    jumpPitch: -0.05,
    hook: 'Balance Furnace Heat and Steam Valve controls to hold Boiler pressure between 5.5 and 8.0 bar for 2 seconds.',
    spotlightTitle: 'Why Mechanical Engineering: Energy & HVAC Systems',
    spotlightText:
      'From geothermal power plants to commercial HVAC and industrial refrigeration, Mechanical Engineers manage heat transfer and power generation.'
  },
  {
    id: 'lathe',
    stepNum: 3,
    shortLabel: '3. Lathe',
    title: 'Step 3: 3D Wood Lathe Turning',
    prompt: 'Enter the Machine Shop through the glass doorway and turn a chess pawn on the Wood Lathe.',
    badge: 'STEP 3 OF 4 · PRECISION MANUFACTURING',
    color: '#e5ad28',
    pos: { x: 11.4, z: 2.3 },
    jumpPos: { x: 11.4, y: 1.65, z: 3.9 },
    jumpYaw: 0,
    jumpPitch: -0.1,
    hook: 'Drag along the spinning stock to cut a chess pawn matching the cyan profile guide.',
    spotlightTitle: 'Why Mechanical Engineering: Precision Manufacturing',
    spotlightText:
      'Turbine nozzles, medical implants, and drive shafts rely on lathe turning, CNC milling, and CAD/CAM toolpaths.'
  },
  {
    id: 'gears',
    stepNum: 4,
    shortLabel: '4. Gears',
    title: 'Final Step: Spur Gear Train Assembly',
    prompt: 'Move to the Gear Bench inside the Machine Shop and place 2 idler gears to complete the train.',
    badge: 'STEP 4 OF 4 · MACHINE DESIGN',
    color: '#22c55e',
    pos: { x: 11.4, z: -1.1 },
    jumpPos: { x: 11.4, y: 1.65, z: 0.3 },
    jumpYaw: 0,
    jumpPitch: -0.12,
    hook: 'Place 2 gold gears onto the 2 cyan mounting shafts so the Green output gear turns counter-clockwise.',
    spotlightTitle: 'Why Mechanical Engineering: Powertrain & Machine Elements',
    spotlightText:
      'Gear trains control speed reduction and torque transmission in vehicle drivetrains, robotics actuators, and wind turbines.'
  }
];

// Bonus stations available in Free Explore Mode after finishing or toggling Explore
export const BONUS_STATIONS = [
  {
    id: 'cnc',
    shortLabel: 'CNC Center',
    title: '3D Smart CNC Machining Center',
    badge: 'BONUS STATION · AUTOMATION',
    color: '#0ea5e9',
    pos: { x: 5.7, z: -5.8 },
    jumpPos: { x: 5.9, y: 1.65, z: -2.6 },
    jumpYaw: 0.08,
    jumpPitch: -0.06,
    hook: 'Select G-Code blocks in sequence to turn a stepped shaft on the CNC lathe.',
    spotlightTitle: 'Career Track: Mechatronics & Industrial Automation',
    spotlightText: 'Modern Mechanical Engineers pair machine design with G-Code, PLC logic, and automated manufacturing cells.'
  },
  {
    id: 'tools_caliper',
    shortLabel: 'Caliper',
    title: 'Tools Storage: Vernier Caliper Check',
    badge: 'BONUS STATION · METROLOGY',
    color: '#06b6d4',
    pos: { x: -11.7, z: 1.3 },
    jumpPos: { x: -11.7, y: 1.65, z: 3.3 },
    jumpYaw: 0,
    jumpPitch: -0.1,
    hook: 'Adjust the caliper jaw to measure the machined piston pin diameter.',
    spotlightTitle: 'Career Track: Quality & Precision Metrology',
    spotlightText: 'Engineering tolerances are verified with Vernier calipers, micrometers, and coordinate measuring machines.'
  },
  {
    id: 'bender',
    shortLabel: 'Bender',
    title: 'Milling & Bending: Hydraulic Sheet Press',
    badge: 'BONUS STATION · SHEET FORMING',
    color: '#3b82f6',
    pos: { x: 12.1, z: -5.8 },
    jumpPos: { x: 12.1, y: 1.65, z: -3.4 },
    jumpYaw: 0,
    jumpPitch: -0.06,
    hook: 'Control the hydraulic press stroke to form brushed steel into a 90-degree bracket.',
    spotlightTitle: 'Career Track: Fabrication & Structural Design',
    spotlightText: 'Mechanical Engineers compute forming loads and bend allowances for chassis brackets and battery enclosures.'
  }
];

export const STATIONS = [...LINEAR_STEPS, ...BONUS_STATIONS];

export const QUICK_EXTRAS = [
  { id: 'myths', shortLabel: 'ME FAQ', jumpPos: { x: 1.8, y: 1.65, z: -1.0 }, jumpYaw: -Math.PI / 2, jumpPitch: -0.02 },
  { id: 'officers', shortLabel: 'ME Officers', jumpPos: { x: -1.6, y: 1.65, z: 3.4 }, jumpYaw: 0.25, jumpPitch: -0.04 },
  { id: 'boss', shortLabel: 'Barricade', jumpPos: { x: 13.8, y: 1.65, z: 0.4 }, jumpYaw: -1.1, jumpPitch: -0.05 }
];

export const MYTH_BUSTERS = [
  {
    id: 'myth_cars',
    myth: '"Is Mechanical Engineering only about fixing cars?"',
    realityTitle: 'REALITY: Automotive is only one branch of ME',
    realityText: 'Mechanical Engineers design robotics, industrial machinery, power plant turbines, HVAC systems, aerospace assemblies, and medical hardware.'
  },
  {
    id: 'myth_gender',
    myth: '"Is Mechanical Engineering only for men?"',
    realityTitle: 'REALITY: Women engineers lead across ME fields',
    realityText: 'Women Mechanical Engineers lead plant operations, robotics teams, HVAC engineering firms, and our own UPHSD ME Society leadership.'
  },
  {
    id: 'myth_math',
    myth: '"Do I need to be a math prodigy before college?"',
    realityTitle: 'REALITY: Fundamentals are taught step by step',
    realityText: 'If you are curious about how machines work, UPHSD faculty build your calculus, mechanics, and CAD skills systematically from first year onward.'
  },
  {
    id: 'myth_jobs',
    myth: '"Are Mechanical Engineering graduates in demand?"',
    realityTitle: 'REALITY: Broad demand in PH and overseas',
    realityText: 'Licensed Mechanical Engineers work across manufacturing, power generation, semiconductor plants, maritime, construction HVAC, and automotive R&D.'
  }
];

export const POSTERS = [
  { id: 'poster_main', title: 'UPHSD Mechanical Engineering Lab', src: './assets/orientation/poster.jpg', caption: 'UPHSD BSME laboratories, machine shop equipment, and student projects.' },
  { id: 'poster_1', title: 'Perpetualite Engineering Excellence', src: './assets/orientation/poster1.jpg', caption: 'Hands-on workshops, CAD training, and industry-ready skills.' },
  { id: 'poster_2', title: 'ME Career Pathways & Student Life', src: './assets/orientation/poster2.jpg', caption: 'Join a supportive community of builders, innovators, and future engineers.' }
];

// All 16 Unique 3D UPHSD ME People: 6 ME Faculties + All 10 ME Officers (Blender 5.3 + MPFB2)
export const NPCS = [
  {
    id: 'npc_sena',
    kind: 'faculty',
    model: 'char_sena.glb',
    height: 1.74,
    pose: 'wave',
    accessories: ['lanyard'],
    name: 'Engr. Seña',
    role: 'UPHSD ME Faculty · Guide',
    image: './assets/orientation/b.png',
    pos: { x: -3.65, z: 2.65 },
    ry: 0.45,
    accent: '#38bdf8',
    quote: 'Welcome to UPHSD Mechanical Engineering! Follow the floor arrows through 4 quick steps, then show the completion screen at our booth for your treat.',
    action: null
  },
  {
    id: 'npc_amparo',
    kind: 'faculty',
    model: 'char_amparo.glb',
    height: 1.63,
    pose: 'present',
    hardhat: '#facc15',
    accessories: ['glasses', 'lanyard'],
    name: 'Engr. Amparo',
    role: 'ME Faculty · Machine Shop',
    image: './assets/orientation/e.png',
    pos: { x: 7.0, z: 2.1 },
    ry: 1.15,
    accent: '#f59e0b',
    quote: 'Welcome to the Machine Shop! Turn a chess pawn on the Wood Lathe, then assemble the Gear Train right beside it.',
    action: null
  },
  {
    id: 'npc_ephraim',
    kind: 'officer',
    model: 'char_ephraim.glb',
    height: 1.77,
    pose: 'crossed',
    accessories: ['lanyard'],
    name: 'Ephraim Rick Bengco',
    role: 'ME Society President',
    image: './assets/orientation/1.png',
    pos: { x: -4.2, z: 5.9 },
    ry: 0.25,
    accent: '#e5ad28',
    quote: 'Aim beyond the passing mark — build mastery with your team! Look right through the corridor windows into our ME labs.',
    action: { type: 'officers', label: 'Meet All 10 ME Officers' }
  },
  {
    id: 'npc_dmd',
    kind: 'officer',
    model: 'char_dmd.glb',
    height: 1.75,
    pose: 'relaxed',
    hardhat: '#f8fafc',
    accessories: ['shades', 'lanyard'],
    name: 'VP DMD',
    role: 'ME Society Vice President',
    image: './assets/orientation/2.png',
    pos: { x: 15.65, z: -0.4 },
    ry: -1.1,
    accent: '#22c55e',
    quote: 'Almost done. Place 2 gold gears on the Gear Bench to unlock your booth treat, or play Barricade while you are here.',
    action: { type: 'barricade', label: 'Play Barricade' }
  },
  {
    id: 'npc_ryu',
    kind: 'officer',
    model: 'char_ryu.glb',
    height: 1.72,
    pose: 'clipboard',
    accessories: ['glasses', 'lanyard', 'clipboard'],
    name: 'Ryu Emanuel Argañosa',
    role: 'ME Society Secretary',
    image: './assets/orientation/3.png',
    pos: { x: -10.2, z: -2.4 },
    ry: -1.35,
    accent: '#38bdf8',
    quote: 'Every blueprint starts with hope and discipline. Check out the 3D Reciprocating Saw CAD assembly here in Tools Storage.',
    action: null
  },
  {
    id: 'npc_vanna',
    kind: 'officer',
    model: 'char_vanna.glb',
    height: 1.60,
    pose: 'wave',
    accessories: ['lanyard'],
    name: 'Vanna Jenille Alvarez',
    role: 'ME Society Treasurer',
    image: './assets/orientation/4.png',
    pos: { x: -11.7, z: -0.4 },
    ry: 0.1,
    accent: '#e5ad28',
    quote: 'Carpe diem — seize your future in engineering! Try our Vernier Caliper check in Free Explore after finishing the 4 steps.',
    action: null
  },
  {
    id: 'npc_gabbielle',
    kind: 'officer',
    model: 'char_gabbielle.glb',
    height: 1.62,
    pose: 'present',
    accessories: ['lanyard'],
    name: 'Gabbielle Nero',
    role: 'ME Society P.R.O.',
    image: './assets/orientation/6.png',
    pos: { x: -3.0, z: -3.1 },
    ry: 0.35,
    accent: '#e5ad28',
    quote: 'You are designed for a purpose, and with a purpose! Check out the CAD Engine and Industrial Boiler right here.',
    action: { type: 'officers', label: 'Meet All 10 ME Officers' }
  },
  {
    id: 'npc_prince',
    kind: 'officer',
    model: 'char_prince.glb',
    height: 1.73,
    pose: 'wave',
    hardhat: '#facc15',
    accessories: ['lanyard'],
    name: 'Prince Andel Merabe',
    role: '3rd Year Representative',
    image: './assets/orientation/9.png',
    pos: { x: 15.75, z: -4.1 },
    ry: -1.25,
    accent: '#f59e0b',
    quote: 'Engineering life is tough, but the squad makes it unforgettable! Test our 3D Hydraulic Press Bender right here.',
    action: null
  },
  {
    id: 'npc_lance',
    kind: 'officer',
    model: 'char_lance.glb',
    height: 1.74,
    pose: 'crossed',
    accessories: ['lanyard'],
    name: 'Gabrielle Lance Estrellado',
    role: 'ME Society Auditor',
    image: './assets/orientation/5.png',
    pos: { x: 3.15, z: -3.4 },
    ry: -0.65,
    accent: '#38bdf8',
    quote: 'Figure out the next step, not the whole trip. Watch the live glass-case Boxer Engine, 6-Axis UR5e Robot, and Ion Thruster right here.',
    action: null
  },
  {
    id: 'npc_ej',
    kind: 'officer',
    model: 'char_ej.glb',
    height: 1.71,
    pose: 'crossed',
    accessories: ['lanyard'],
    name: 'Edmel John "EJ" Opinio',
    role: 'ME Business Manager',
    image: './assets/orientation/7.png',
    pos: { x: 2.45, z: 2.75 },
    ry: -0.75,
    accent: '#38bdf8',
    quote: 'Dream big, stay humble. Check out the ME FAQ boards on the wall to learn where Mechanical Engineering can take you.',
    action: null
  },
  {
    id: 'npc_james',
    kind: 'officer',
    model: 'char_james.glb',
    height: 1.76,
    pose: 'clipboard',
    hardhat: '#2563eb',
    accessories: ['lanyard', 'clipboard'],
    name: 'James Immanuel De Torres',
    role: '4th Year Representative',
    image: './assets/orientation/8.png',
    pos: { x: 7.35, z: -4.0 },
    ry: 0.55,
    accent: '#0ea5e9',
    quote: 'Coffee is the fuel, deadlines are the engine. Watch the CNC machining bay and CAD Gearbox assembly right here.',
    action: null
  },
  {
    id: 'npc_john',
    kind: 'officer',
    model: 'char_john.glb',
    height: 1.70,
    pose: 'wave',
    accessories: ['lanyard'],
    name: 'John Lenrick Prado',
    role: '2nd Year Representative',
    image: './assets/orientation/10.png',
    pos: { x: 4.1, z: 5.9 },
    ry: -0.2,
    accent: '#22c55e',
    quote: 'Failure is not the opposite of success; it is a stepping stone. Head into the Machine Shop right ahead for Steps 3 & 4.',
    action: null
  },
  {
    id: 'npc_delacruz',
    kind: 'faculty',
    model: 'char_delacruz.glb',
    height: 1.73,
    pose: 'present',
    accessories: ['lanyard'],
    name: 'Engr. Dela Cruz',
    role: 'ME Faculty · Core Values',
    image: './assets/orientation/a.png',
    pos: { x: -9.5, z: 5.9 },
    ry: 0.35,
    accent: '#f59e0b',
    quote: 'Love of God, Excellence, Integrity & Service — those are the Perpetualite Core Values every UPHSD Mechanical Engineer carries.',
    action: null
  },
  {
    id: 'npc_deguia',
    kind: 'faculty',
    model: 'char_deguia.glb',
    height: 1.74,
    pose: 'relaxed',
    accessories: ['lanyard'],
    name: 'Engr. De Guia',
    role: 'ME Faculty · Perpetualite',
    image: './assets/orientation/c.png',
    pos: { x: 10.5, z: 5.9 },
    ry: -0.35,
    accent: '#38bdf8',
    quote: 'Perpetual Help thy fount of truth! Walk through our glass-walled Machine Shop and claim your prize at the booth.',
    action: null
  },
  {
    id: 'npc_hermano',
    kind: 'faculty',
    model: 'char_hermano.glb',
    height: 1.75,
    pose: 'clipboard',
    accessories: ['glasses', 'lanyard', 'clipboard'],
    name: 'Engr. Hermano',
    role: 'ME Faculty · Lab Safety',
    image: './assets/orientation/d.png',
    pos: { x: -10.4, z: 2.3 },
    ry: -0.6,
    accent: '#0ea5e9',
    quote: 'Safety first! Know every protocol, wear proper PPE, and handle shop and metrology tools with precision and care.',
    action: null
  },
  {
    id: 'npc_herbosa',
    kind: 'faculty',
    model: 'char_herbosa.glb',
    height: 1.74,
    pose: 'wave',
    accessories: ['lanyard'],
    name: 'Engr. Herbosa',
    role: 'ME Faculty · Heat & Power',
    image: './assets/orientation/f.png',
    pos: { x: -6.3, z: -1.6 },
    ry: 1.15,
    accent: '#22c55e',
    quote: 'Welcome inside the Mechanical Engineering Lab! Inspect our Industrial Steam Boiler and Thermodynamics stations.',
    action: null
  }
];

export const OFFICERS = [
  { name: 'Ephraim Rick Bengco', role: 'President', img: './assets/orientation/1.png', quote: 'Aim beyond the passing mark — build mastery with your team!' },
  { name: 'DMD', role: 'Vice President', img: './assets/orientation/2.png', quote: 'Sometimes you win, sometimes you learn!' },
  { name: 'Ryu Emanuel Argañosa', role: 'Secretary', img: './assets/orientation/3.png', quote: 'Every blueprint starts with hope and discipline.' },
  { name: 'Vanna Jenille Alvarez', role: 'Treasurer', img: './assets/orientation/4.png', quote: 'Carpe diem — seize your future in engineering!' },
  { name: 'Gabrielle Lance Estrellado', role: 'Auditor', img: './assets/orientation/5.png', quote: 'Figure out the next step, not the whole trip.' },
  { name: 'Gabbielle Nero', role: 'P.R.O.', img: './assets/orientation/6.png', quote: 'You are designed for a purpose, and with a purpose!' },
  { name: 'Edmel John "EJ" Opinio', role: 'Business Manager', img: './assets/orientation/7.png', quote: 'Dream big, stay humble.' },
  { name: 'James Immanuel De Torres', role: '4th Year Rep', img: './assets/orientation/8.png', quote: 'Coffee is the fuel, deadlines are the engine.' },
  { name: 'Prince Andel Merabe', role: '3rd Year Rep', img: './assets/orientation/9.png', quote: 'Engineering life is tough, but the squad makes it unforgettable!' },
  { name: 'John Lenrick Prado', role: '2nd Year Rep', img: './assets/orientation/10.png', quote: 'Failure is not the opposite of success; it is a stepping stone.' }
];

export const CAREER_TRACKS = {
  robotics: { id: 'robotics', title: 'Robotics & Mechatronics', color: '#38bdf8', tagline: 'Builds autonomous machines, smart factories, and robotic arms.', roles: 'Robotics Engineer · Automation Specialist · Mechatronics Designer', subjects: 'Kinematics, Machine Design, CNC & Control Systems' },
  automotive: { id: 'automotive', title: 'Motorsports & EV Mobility', color: '#f59e0b', tagline: 'Engineers high-efficiency engines, gearboxes, and electric vehicles.', roles: 'Powertrain Engineer · Chassis Designer · EV Thermal Engineer', subjects: 'Internal Combustion Engines, Machine Elements & Dynamics' },
  aerospace: { id: 'aerospace', title: 'Aerospace & Precision Tech', color: '#3b82f6', tagline: 'Crafts aerodynamic turbines, drones, and precision components.', roles: 'Propulsion Engineer · CAD/CAM Specialist · Flight Systems ME', subjects: 'Fluid Mechanics, CAD/CAM Machining & Materials Science' },
  energy: { id: 'energy', title: 'Clean Energy & HVAC', color: '#22c55e', tagline: 'Powers sustainable plants, refrigeration systems, and building cooling.', roles: 'Power Plant Engineer · Renewable Energy ME · HVAC Systems Lead', subjects: 'Thermodynamics, Heat Transfer & Refrigeration Engineering' }
};
