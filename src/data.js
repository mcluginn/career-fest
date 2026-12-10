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

export const POWER_PLANTS = [
  {
    id: 'hydro',
    shortLabel: 'Hydro Plant',
    title: 'Hydroelectric Power Plant Diorama',
    badge: 'POWER PLANT LAB · HYDRAULIC TURBOMACHINERY',
    color: '#0ea5e9',
    modelFile: 'diorama_hydro.glb',
    pos: { x: -5.2, z: 0.6 },
    jumpPos: { x: -5.2, y: 1.65, z: 2.35 },
    jumpYaw: 0,
    jumpPitch: -0.24,
    hook: 'Inspect each hydraulic component or adjust head and gate flow to power the village.',
    spotlightTitle: 'BSME Focus: Fluid Mechanics & Hydraulic Turbines',
    spotlightText: 'Hydraulic power scales with head and flow rate (P = rho * g * Q * H * eta). Mechanical Engineers size penstocks, runners, and draft tubes.',
    tableSigns: [
      { text: 'DAM & RESERVOIR', pos: [0.24, 0.34, -0.44] },
      { text: 'PENSTOCK & TURBINE', pos: [-0.31, 0.24, 0.04] },
      { text: 'VILLAGE', pos: [0.30, 0.18, 0.72] }
    ],
    parts: [
      {
        id: 'dam',
        num: 1,
        name: 'Concrete Gravity Dam & Reservoir',
        stage: 'Potential Energy Storage',
        shortTag: 'Dam',
        pos: [0.0, 0.25, -0.30],
        camPos: [0.62, 0.62, 0.28],
        desc: 'Impounds river water upstream to maintain elevation head (H), while radial spillway gates safely bypass excess floodwater down the foam apron.'
      },
      {
        id: 'penstock',
        num: 2,
        name: 'Steel Penstock & Intake Gate Valve',
        stage: 'Fluid Conveyance',
        shortTag: 'Penstock',
        pos: [-0.19, 0.22, -0.18],
        camPos: [-0.64, 0.48, 0.16],
        desc: 'Pressurized steel pipe accelerates water downslope into kinetic energy while the red gate valve meters mass flow rate (Q) to match grid demand.'
      },
      {
        id: 'turbine',
        num: 3,
        name: 'Hydraulic Runner & Powerhouse',
        stage: 'Shaft Torque Conversion',
        shortTag: 'Turbine',
        pos: [-0.20, 0.15, 0.04],
        camPos: [-0.66, 0.42, 0.36],
        desc: 'High-velocity water strikes the brass turbine buckets to spin the main shaft, driving a synchronous AC generator inside the powerhouse.'
      },
      {
        id: 'grid',
        num: 4,
        name: 'Step-Up Transformer & Pylon',
        stage: 'High-Voltage Transmission',
        shortTag: 'Pylon',
        pos: [-0.28, 0.26, 0.26],
        camPos: [-0.74, 0.50, 0.56],
        desc: 'Steps generator voltage upward to cut resistive I^2*R line losses across the overhead transmission span to the downstream community.'
      },
      {
        id: 'village',
        num: 5,
        name: 'Downstream Village Microgrid',
        stage: 'Electrical End Load',
        shortTag: 'Village',
        pos: [0.22, 0.14, 0.62],
        camPos: [0.72, 0.44, 0.98],
        desc: 'Residential streetlights and cottages reflect live generation balance: steady gate flow lights the neighborhood cleanly without brownouts.'
      }
    ],
    scenarios: [
      { label: 'Design Rated', patch: { head: 78, gate: 80 }, note: 'Balanced head and gate flow near peak turbine efficiency.' },
      { label: 'Dry Season', patch: { head: 34, gate: 48 }, note: 'Low reservoir elevation cuts static head and village voltage.' },
      { label: 'Monsoon Peak', patch: { head: 98, gate: 96 }, note: 'Full spillway discharge and maximum megawatt delivery.' },
      { label: 'Gate Closed', patch: { head: 75, gate: 0 }, note: 'Zero penstock flow halts turbine rotation and darkens village.' }
    ]
  },
  {
    id: 'geothermal',
    shortLabel: 'Geothermal',
    title: 'Geothermal Steam Plant Diorama',
    badge: 'POWER PLANT LAB · APPLIED THERMODYNAMICS',
    color: '#f97316',
    modelFile: 'diorama_geothermal.glb',
    pos: { x: -3.2, z: 0.6 },
    jumpPos: { x: -3.2, y: 1.65, z: 2.35 },
    jumpYaw: 0,
    jumpPitch: -0.24,
    hook: 'Inspect the geothermal cycle parts or balance steam pressure and condenser fan airflow.',
    spotlightTitle: 'BSME Focus: Rankine Cycle & Heat Transfer',
    spotlightText: 'The Philippines ranks among the global leaders in geothermal energy. ME engineers design separators, steam turbines, and cooling towers.',
    tableSigns: [
      { text: 'MAGMA CUTAWAY', pos: [0.40, 0.20, -0.42] },
      { text: 'FLASH SEPARATOR', pos: [-0.30, 0.35, -0.34] },
      { text: 'STEAM TURBINE', pos: [-0.18, 0.25, 0.04] },
      { text: 'VILLAGE', pos: [0.26, 0.18, 0.72] }
    ],
    parts: [
      {
        id: 'magma',
        num: 1,
        name: 'Magma Chamber & Hot Aquifer Cutaway',
        stage: 'Subsurface Thermal Reservoir',
        shortTag: 'Magma',
        pos: [0.42, 0.12, -0.42],
        camPos: [0.96, 0.40, -0.06],
        desc: 'Deep volcanic heat conducts into permeable caprock and aquifer strata, heating pressurized geothermal brine far above 200 C underground.'
      },
      {
        id: 'separator',
        num: 2,
        name: 'Production Well & Flash Separator',
        stage: 'Two-Phase Steam Separation',
        shortTag: 'Separator',
        pos: [-0.18, 0.28, -0.34],
        camPos: [-0.68, 0.56, 0.02],
        desc: 'Hot brine flashes inside the vertical cyclone tank, stripping corrosive mineral droplets so clean saturated dry steam flows through the red header.'
      },
      {
        id: 'turbine',
        num: 3,
        name: 'Multi-Stage Cutaway Steam Turbine',
        stage: 'Rankine Expansion Work',
        shortTag: 'Turbine',
        pos: [-0.04, 0.18, 0.02],
        camPos: [-0.56, 0.46, 0.38],
        desc: 'Expanding steam accelerates through stationary nozzles onto multi-stage nickel-alloy rotor blades, spinning the alternator to produce baseload power.'
      },
      {
        id: 'cooling',
        num: 4,
        name: 'Cooling Tower & Re-Injection Well',
        stage: 'Condenser Heat Rejection',
        shortTag: 'Cooling',
        pos: [0.23, 0.34, -0.25],
        camPos: [0.76, 0.62, 0.14],
        desc: 'Induced-draft fan airflow maintains condenser vacuum to boost cycle efficiency, while cooled water returns through the blue well to recharge the reservoir.'
      },
      {
        id: 'village',
        num: 5,
        name: 'Baseload Community Grid',
        stage: '24/7 Clean Delivery',
        shortTag: 'Village',
        pos: [0.10, 0.15, 0.65],
        camPos: [0.60, 0.44, 0.98],
        desc: 'Geothermal energy delivers uninterrupted baseload power day and night, keeping cottages illuminated independent of clouds or drought.'
      }
    ],
    scenarios: [
      { label: 'Baseload Nominal', patch: { pressure: 80, fan: 75 }, note: 'Optimal Rankine cycle condenser vacuum and steady output.' },
      { label: 'Condenser Fault', patch: { pressure: 92, fan: 18 }, note: 'Low cooling tower airflow raises backpressure and triggers high temp.' },
      { label: 'Well Throttled', patch: { pressure: 36, fan: 60 }, note: 'Reduced wellhead pressure lowers steam mass flow rate.' },
      { label: 'Well Shut-In', patch: { pressure: 0, fan: 25 }, note: 'Isolation valve shut: turbine coasts down and cottages dim.' }
    ]
  },
  {
    id: 'wind_solar',
    shortLabel: 'Wind & Solar',
    title: 'Hybrid Wind & Solar Microgrid Diorama',
    badge: 'POWER PLANT LAB · RENEWABLE ENERGY',
    color: '#22c55e',
    modelFile: 'diorama_wind_solar.glb',
    pos: { x: -1.2, z: 0.6 },
    jumpPos: { x: -1.2, y: 1.65, z: 2.35 },
    jumpYaw: 0,
    jumpPitch: -0.24,
    hook: 'Step through the wind-solar hybrid hardware or tune wind speed and solar irradiance.',
    spotlightTitle: 'BSME Focus: Aerodynamics & Renewable Systems',
    spotlightText: 'Wind rotors harvest kinetic energy within the 59.3% Betz limit while Mechanical Engineers engineer composite blades, yaw drives, and PV mounts.',
    tableSigns: [
      { text: 'WIND RIDGE', pos: [0.0, 0.34, -0.62] },
      { text: 'SOLAR PV ARRAY', pos: [0.34, 0.18, 0.02] },
      { text: 'SUBSTATION', pos: [-0.30, 0.22, 0.56] }
    ],
    parts: [
      {
        id: 'wind',
        num: 1,
        name: 'Horizontal-Axis Wind Turbines & Mast',
        stage: 'Aerodynamic Torque Capture',
        shortTag: 'Wind',
        pos: [0.0, 0.48, -0.58],
        camPos: [0.70, 0.74, -0.10],
        desc: 'Airfoil blades extract kinetic energy from wind measured by the weather anemometer, turning an internal planetary gearbox and nacelle generator.'
      },
      {
        id: 'solar',
        num: 2,
        name: 'Tilted 8-Panel Monocrystalline PV Array',
        stage: 'Photovoltaic DC Generation',
        shortTag: 'Solar PV',
        pos: [0.0, 0.14, 0.0],
        camPos: [0.68, 0.48, 0.40],
        desc: 'Dual aluminum A-frame racks angle monocrystalline silicon modules at 30 degrees to maximize solar irradiance capture across noon hours.'
      },
      {
        id: 'inverter',
        num: 3,
        name: 'DC Combiner & Grid-Tie Inverter',
        stage: 'Power Conditioning',
        shortTag: 'Inverter',
        pos: [-0.02, 0.12, 0.34],
        camPos: [0.46, 0.38, 0.64],
        desc: 'Consolidates variable PV DC bus voltage and synchronizes pure 60 Hz AC waveforms in phase with the wind turbine feeders.'
      },
      {
        id: 'substation',
        num: 4,
        name: 'Brick Substation & Transformer',
        stage: 'Protection & Step-Up',
        shortTag: 'Substation',
        pos: [-0.20, 0.17, 0.56],
        camPos: [-0.66, 0.46, 0.88],
        desc: 'Circuit switchgear and ceramic-bushing transformers regulate microgrid voltage through cloud shadows, wind gusts, and storm feathering.'
      },
      {
        id: 'village',
        num: 5,
        name: 'Hybrid Microgrid Village',
        stage: 'Balanced Renewable Load',
        shortTag: 'Village',
        pos: [0.16, 0.15, 0.74],
        camPos: [0.62, 0.42, 1.02],
        desc: 'Pairing daytime solar PV with evening wind generation smooths net microgrid power so cottages stay bright across shifting weather.'
      }
    ],
    scenarios: [
      { label: 'Breezy Noon', patch: { wind: 68, solar: 85 }, note: 'Strong trade winds and clear sky produce peak hybrid output.' },
      { label: 'Noon Calm', patch: { wind: 8, solar: 96 }, note: 'Calm wind stops rotors while solar PV carries daytime load.' },
      { label: 'Night Breeze', patch: { wind: 76, solar: 0 }, note: 'Zero solar irradiance after sunset; wind turbines sustain homes.' },
      { label: 'Typhoon Cut-Out', patch: { wind: 98, solar: 20 }, note: 'Above 22 m/s safety cut-out feathers turbine blades to prevent damage.' }
    ]
  },
  {
    id: 'nuclear',
    shortLabel: 'Nuclear Plant',
    title: 'Nuclear PWR Power Plant Diorama',
    badge: 'POWER PLANT LAB · POWER PLANT ENGINEERING',
    color: '#38bdf8',
    modelFile: 'diorama_nuclear.glb',
    pos: { x: 0.8, z: 0.6 },
    jumpPos: { x: 0.8, y: 1.65, z: 2.35 },
    jumpYaw: 0,
    jumpPitch: -0.24,
    hook: 'Inspect every PWR safety subsystem or tune control rods and primary coolant flow.',
    spotlightTitle: 'BSME Focus: Nuclear Thermal-Hydraulics & Safety',
    spotlightText: 'Pressurized Water Reactors transfer core thermal energy through ASME pressure vessels, steam generators, and hyperboloid cooling towers.',
    tableSigns: [
      { text: 'CONTAINMENT CORE', pos: [-0.34, 0.32, -0.44] },
      { text: 'COOLING TOWERS', pos: [0.24, 0.42, -0.50] },
      { text: 'VILLAGE', pos: [0.28, 0.18, 0.74] }
    ],
    parts: [
      {
        id: 'containment',
        num: 1,
        name: 'PWR Containment Dome & Status Ring',
        stage: 'Fission Core & Primary Loop',
        shortTag: 'Reactor',
        pos: [-0.32, 0.25, -0.34],
        camPos: [-0.76, 0.52, 0.04],
        desc: 'Reinforced concrete dome encloses the fission core and boron control rods; pressurized primary water circulates heat without boiling.'
      },
      {
        id: 'turbine_hall',
        num: 2,
        name: 'Steam Generator & Turbine Hall',
        stage: 'Isolated Secondary Steam',
        shortTag: 'Turbines',
        pos: [-0.14, 0.16, -0.34],
        camPos: [-0.54, 0.46, 0.14],
        desc: 'Heat exchangers boil isolated secondary water into clean steam that drives large multi-casing HP/LP turbines to generate 1,100+ MW.'
      },
      {
        id: 'towers',
        num: 3,
        name: 'Twin Hyperboloid Cooling Towers',
        stage: 'Natural-Draft Condensation',
        shortTag: 'Towers',
        pos: [0.10, 0.38, -0.36],
        camPos: [0.68, 0.66, 0.14],
        desc: 'Buoyant chimney airflow cools condenser water and releases pure non-radioactive water vapor plumes into the upper atmosphere.'
      },
      {
        id: 'cooling_bay',
        num: 4,
        name: 'Cooling Bay Intake & Switchyard',
        stage: 'Heat Sink & Dispatch',
        shortTag: 'Switchyard',
        pos: [0.24, 0.14, -0.18],
        camPos: [0.68, 0.42, 0.26],
        desc: 'Shoreline pump house circulates cooling bay water to the condensers while step-up transformers energize long-distance pylons.'
      },
      {
        id: 'village',
        num: 5,
        name: 'Grid City & SCRAM Safety System',
        stage: 'High-Density Baseload',
        shortTag: 'Village',
        pos: [0.16, 0.15, 0.72],
        camPos: [0.64, 0.42, 1.02],
        desc: 'Zero-carbon nuclear power supports dense urban demand, while redundant SCRAM latches drop control rods immediately during faults.'
      }
    ],
    scenarios: [
      { label: 'Rated Baseload', patch: { rods: 70, coolant: 82, scram: false }, note: 'Nominal fission reactivity balanced by primary coolant mass flow.' },
      { label: 'Peak Dispatch', patch: { rods: 90, coolant: 96, scram: false }, note: 'High control rod withdrawal matched with maximum coolant pump flow.' },
      { label: 'Coolant Pump Drop', patch: { rods: 86, coolant: 22, scram: false }, note: 'Low coolant flow pushes core temperature above 350 C warning threshold.' },
      { label: 'SCRAM Trip', patch: { rods: 70, coolant: 82, scram: true }, note: 'Control rods drop in milliseconds: zero fission MW, decay heat cooled.' }
    ]
  }
];

export const RAC_TRAINER = {
  id: 'rac_trainer',
  shortLabel: 'RAC Trainer',
  title: 'Refrigeration & Air-Conditioning Trainer',
  badge: 'HVAC LAB · VAPOR-COMPRESSION CYCLE',
  color: '#06b6d4',
  pos: { x: -8.2, z: -2.6 },
  jumpPos: { x: -6.35, y: 1.65, z: -2.6 },
  jumpYaw: Math.PI / 2,
  jumpPitch: -0.08,
  hook: 'Inspect all 4 vapor-compression stages and tune the trainer to cool the ME Lab cleanly.',
  spotlightTitle: 'BSME Focus: Refrigeration, Air-Conditioning & HVAC',
  spotlightText: 'HVAC and Industrial Refrigeration are core Philippine ME Board Exam topics. Engineers balance suction superheat, condensing subcooling, and COP.',
  parts: [
    {
      id: 'compressor',
      num: 1,
      name: 'Hermetic Reciprocating Compressor',
      stage: '1 -> 2 Isentropic Compression',
      shortTag: 'Compressor',
      pos: [-0.42, 0.98, 0.06],
      camPos: [-0.88, 1.24, 0.86],
      desc: 'Draws cool low-pressure refrigerant vapor from the suction line and compresses it into hot high-pressure discharge gas bound for the condenser.'
    },
    {
      id: 'condenser',
      num: 2,
      name: 'Finned-Tube Condenser & Axial Fan',
      stage: '2 -> 3 Isobaric Heat Rejection',
      shortTag: 'Condenser',
      pos: [0.06, 1.24, -0.16],
      camPos: [0.08, 1.44, 0.94],
      desc: 'Ambient air driven across copper condenser loops carries away heat of compression and latent heat until the refrigerant turns into warm liquid.'
    },
    {
      id: 'txv',
      num: 3,
      name: 'Thermostatic Expansion Valve (TXV)',
      stage: '3 -> 4 Adiabatic Throttling',
      shortTag: 'Exp. Valve',
      pos: [0.30, 0.98, -0.08],
      camPos: [0.60, 1.22, 0.78],
      desc: 'Forces high-pressure liquid through a calibrated orifice, flashing pressure and boiling temperature sharply downward into a cold liquid-vapor mist.'
    },
    {
      id: 'evaporator',
      num: 4,
      name: 'Evaporator Coil & Lab Air Blower',
      stage: '4 -> 1 Constant-Pressure Evaporation',
      shortTag: 'Evaporator',
      pos: [0.48, 1.02, 0.08],
      camPos: [0.92, 1.26, 0.84],
      desc: 'Sub-zero boiling refrigerant absorbs heat from warm workshop air blown over the frosted fins, cooling the room before returning to the compressor.'
    }
  ]
};

export const STATIONS = [...LINEAR_STEPS, ...BONUS_STATIONS, ...POWER_PLANTS, RAC_TRAINER];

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
