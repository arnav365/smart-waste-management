/**
 * DESIGN-ONLY PREVIEW DATA
 * Notice: This data is used exclusively to demonstrate Week 2 UI/UX component layouts.
 * It does not reflect real database records.
 */

export const IS_DEMO_DATA = true;

export const DEMO_ENVIRONMENTAL_IMPACT = {
  co2OffsetTons: 18.4,
  landfillDiversionRate: '42.6%',
  plasticRecycledKg: 28450,
  organicCompostKg: 64200,
  cleanFuelSavedLitres: 3820,
  treesEquivalentSaved: 312
};

export const DEMO_USER_STATS = {
  registeredCitizens: 14820,
  activeSanitationWorkers: 34,
  smartBinsDeployed: 142,
  resolutionRatePercent: 96.8,
  avgResolutionHours: 3.4
};

export const DEMO_METRICS = {
  totalReports: 184,
  pendingComplaints: 14,
  completedCollections: 1420,
  recycledWasteRate: '38.5%',
  activeBins: 142,
  criticalBins: 8,
  resolvedToday: 29,
  collectionEfficiency: '94.2%',
  fleetOnRoute: 7
};

export const DEMO_RECENT_ACTIVITIES = [
  {
    id: 'ACT-01',
    user: 'Anita Sharma',
    avatar: 'AS',
    action: 'Reported Waste Overflow',
    target: 'Metro Station West Gate (BIN-101)',
    category: 'Overflow',
    timestamp: '12 minutes ago',
    status: 'In Progress',
    type: 'report'
  },
  {
    id: 'ACT-02',
    user: 'Unit Alpha (Ramesh)',
    avatar: 'UA',
    action: 'Completed Bin Clearance',
    target: 'Commercial Plaza Sector 4',
    category: 'Collection',
    timestamp: '35 minutes ago',
    status: 'Completed',
    type: 'collection'
  },
  {
    id: 'ACT-03',
    user: 'David Chen',
    avatar: 'DC',
    action: 'Reported Damaged Receptacle',
    target: 'Main Market Square (BIN-102)',
    category: 'Damage',
    timestamp: '1 hour ago',
    status: 'Pending',
    type: 'report'
  },
  {
    id: 'ACT-04',
    user: 'Unit Gamma (Mohan)',
    avatar: 'UG',
    action: 'Emptied Recyclables Depot',
    target: 'Central Recycling Hub East',
    category: 'Recyclables',
    timestamp: '2 hours ago',
    status: 'Completed',
    type: 'collection'
  },
  {
    id: 'ACT-05',
    user: 'Municipal Dispatcher',
    avatar: 'MD',
    action: 'Automated Route Optimization',
    target: 'Sector 7 Residential Morning Run',
    category: 'System',
    timestamp: '3 hours ago',
    status: 'Completed',
    type: 'system'
  }
];

export const DEMO_NOTIFICATIONS = [
  {
    id: 'NOTIF-1',
    title: 'Critical Fill Detected (&ge; 88%)',
    message: 'Smart Bin BIN-101 (Metro Station West) triggered a priority clearance threshold.',
    timestamp: '10m ago',
    type: 'alert',
    read: false
  },
  {
    id: 'NOTIF-2',
    title: 'Grievance Assigned to Unit Alpha',
    message: 'Complaint CMP-2026-081 assigned for immediate collection dispatch.',
    timestamp: '45m ago',
    type: 'task',
    read: false
  },
  {
    id: 'NOTIF-3',
    title: 'Collection Run Completed',
    message: 'Driver Ramesh marked route Morning Commercial Strip Clearance as 100% complete.',
    timestamp: '2h ago',
    type: 'info',
    read: true
  },
  {
    id: 'NOTIF-4',
    title: 'Citizen Satisfaction Feedback',
    message: 'Resident Kavita Rao submitted a 5-star rating for resolution of ticket CMP-2026-080.',
    timestamp: '1d ago',
    type: 'info',
    read: true
  }
];

export const DEMO_BINS = [
  {
    id: 'BIN-101',
    name: 'Metro Station West Gate',
    category: 'General Waste',
    fillLevel: 88,
    status: 'critical',
    lat: 12.9716,
    lng: 77.5946,
    lastEmptied: '2 hours ago',
    battery: '92%',
    type: 'bin'
  },
  {
    id: 'BIN-102',
    name: 'City Council Plaza',
    category: 'Recyclables',
    fillLevel: 45,
    status: 'normal',
    lat: 12.9750,
    lng: 77.5990,
    lastEmptied: '5 hours ago',
    battery: '88%',
    type: 'bin'
  },
  {
    id: 'BIN-103',
    name: 'Green Market Arcade',
    category: 'Organic',
    fillLevel: 94,
    status: 'critical',
    lat: 12.9680,
    lng: 77.5910,
    lastEmptied: '45 mins ago',
    battery: '79%',
    type: 'bin'
  },
  {
    id: 'BIN-104',
    name: 'Tech Park Blvd North',
    category: 'E-Waste',
    fillLevel: 32,
    status: 'normal',
    lat: 12.9785,
    lng: 77.6030,
    lastEmptied: 'Yesterday',
    battery: '96%',
    type: 'bin'
  },
  {
    id: 'BIN-105',
    name: 'Hospital Zone East',
    category: 'Hazardous',
    fillLevel: 62,
    status: 'warning',
    lat: 12.9640,
    lng: 77.6015,
    lastEmptied: '3 hours ago',
    battery: '85%',
    type: 'bin'
  }
];

export const DEMO_COLLECTION_CENTERS = [
  {
    id: 'DEPOT-01',
    name: 'Central Municipal Waste Depot & Weighbridge',
    category: 'Municipal Transfer Station',
    capacity: '85 Tons / Day',
    status: 'operational',
    lat: 12.9820,
    lng: 77.5890,
    operatingHours: '06:00 - 22:00',
    type: 'center'
  },
  {
    id: 'DEPOT-02',
    name: 'Indiranagar Community Recycling Depot',
    category: 'Material Recovery Facility',
    capacity: '20 Tons / Day',
    status: 'operational',
    lat: 12.9695,
    lng: 77.6080,
    operatingHours: '07:00 - 19:00',
    type: 'center'
  }
];

export const DEMO_COMPLAINTS = [
  {
    id: 'CMP-2026-081',
    title: 'Overflowing dumpster behind community hall',
    category: 'Overflow',
    priority: 'High',
    status: 'In Progress',
    reportedBy: 'Anita Sharma',
    address: '4th Cross, Indiranagar',
    createdAt: '2026-10-29 08:30',
    assignedTeam: 'Route Unit Alpha',
    description: 'Waste has spilled onto the pedestrian sidewalk and attracting stray animals.',
    lat: 12.9725,
    lng: 77.5960,
    hasImage: true
  },
  {
    id: 'CMP-2026-082',
    title: 'Damaged lid on organic smart bin',
    category: 'Damage',
    priority: 'Medium',
    status: 'Pending',
    reportedBy: 'David Chen',
    address: 'Main Market Square',
    createdAt: '2026-10-29 09:15',
    assignedTeam: 'Unassigned',
    description: 'Sensor hinge is detached, sensor reading stuck at 0%.',
    lat: 12.9760,
    lng: 77.5975,
    hasImage: false
  },
  {
    id: 'CMP-2026-080',
    title: 'Missed scheduled residential pickup',
    category: 'Missed Pickup',
    priority: 'Low',
    status: 'Resolved',
    reportedBy: 'Kavita Rao',
    address: 'Block B, Sunset Apartments',
    createdAt: '2026-10-28 17:40',
    assignedTeam: 'Route Unit Gamma',
    description: 'Scheduled Thursday morning dry waste collection vehicle did not arrive.',
    lat: 12.9660,
    lng: 77.5930,
    hasImage: false
  },
  {
    id: 'CMP-2026-079',
    title: 'Illegal dumping near storm drain',
    category: 'Illegal Dumping',
    priority: 'High',
    status: 'Resolved',
    reportedBy: 'Marcus Vance',
    address: 'Lakeview Ring Road',
    createdAt: '2026-10-28 14:10',
    assignedTeam: 'Route Unit Beta',
    description: 'Construction debris dumped overnight blocking drain entry.',
    lat: 12.9800,
    lng: 77.6050,
    hasImage: true
  }
];

export const DEMO_TASKS = [
  {
    id: 'TSK-401',
    title: 'Morning Commercial Strip Clearance',
    zone: 'Sector 4 - Commercial',
    binsCount: 16,
    priority: 'High',
    status: 'In Progress',
    estimatedTime: '2 hrs 15 mins',
    assignedTruck: 'Truck #04 (EV-Compactor)',
    completedBins: 10,
    notes: 'Prioritize food court bins before 11:00 AM.'
  },
  {
    id: 'TSK-402',
    title: 'Residential Dry Waste Route 3B',
    zone: 'Sector 7 - Residential',
    binsCount: 24,
    priority: 'Medium',
    status: 'Pending',
    estimatedTime: '3 hrs 30 mins',
    assignedTruck: 'Truck #09',
    completedBins: 0,
    notes: 'Access gate opens at 10:30 AM.'
  },
  {
    id: 'TSK-403',
    title: 'Hospital Biowaste Transfer',
    zone: 'Sector 2 - Medical Hub',
    binsCount: 6,
    priority: 'Critical',
    status: 'Completed',
    estimatedTime: '1 hr 10 mins',
    assignedTruck: 'Specialist Van #02',
    completedBins: 6,
    notes: 'Hazmat protocols strictly followed.'
  }
];

export const DEMO_COLLECTIONS_HISTORY = [
  {
    id: 'COL-901',
    date: '2026-10-28',
    route: 'Route Alpha (Central)',
    tonsCollected: '3.8 T',
    binsEmptied: 28,
    fuelEfficiency: '92%',
    status: 'Completed'
  },
  {
    id: 'COL-902',
    date: '2026-10-27',
    route: 'Route Beta (Tech Corridor)',
    tonsCollected: '4.5 T',
    binsEmptied: 34,
    fuelEfficiency: '89%',
    status: 'Completed'
  },
  {
    id: 'COL-903',
    date: '2026-10-26',
    route: 'Route Gamma (Suburbs)',
    tonsCollected: '2.9 T',
    binsEmptied: 22,
    fuelEfficiency: '95%',
    status: 'Completed'
  }
];

export const DEMO_TEAMS = [
  {
    id: 'TM-01',
    name: 'Unit Alpha — Central Core',
    lead: 'Ramesh Patel',
    crewSize: 3,
    activeVehicle: 'Compactor-04',
    currentZone: 'Sector 1 & 2',
    status: 'On Route',
    shift: '06:00 - 14:00'
  },
  {
    id: 'TM-02',
    name: 'Unit Beta — Commercial South',
    lead: 'Sarah Jenkins',
    crewSize: 4,
    activeVehicle: 'EV-Truck-08',
    currentZone: 'Sector 4',
    status: 'On Route',
    shift: '07:00 - 15:00'
  },
  {
    id: 'TM-03',
    name: 'Unit Gamma — Residential North',
    lead: 'Mohan Kumar',
    crewSize: 3,
    activeVehicle: 'Compactor-11',
    currentZone: 'Sector 7',
    status: 'Break',
    shift: '08:00 - 16:00'
  },
  {
    id: 'TM-04',
    name: 'Specialist Hazmat Squad',
    lead: 'Dr. Evelyn Reed',
    crewSize: 2,
    activeVehicle: 'Hazmat-Van-02',
    currentZone: 'Medical District',
    status: 'Standby',
    shift: '24/7 On-Call'
  }
];
