export const INITIAL_DEPARTMENTS = [
  { id: 'dept-1', name: 'Assembly Line 1', code: 'ASM-1', manager: 'Marcus Brody', employeeCount: 42, description: 'Chassis and mechanical main assembly operations' },
  { id: 'dept-2', name: 'Assembly Line 2', code: 'ASM-2', manager: 'Sophia Chen', employeeCount: 38, description: 'Electronics, sub-component harness, and testing' },
  { id: 'dept-3', name: 'Quality Assurance & Inspection', code: 'QA-INSP', manager: 'Elena Rostova', employeeCount: 18, description: 'Optical inspection, tolerance testing, and safety compliance' },
  { id: 'dept-4', name: 'Warehouse & Logistics', code: 'WHS-LOG', manager: 'Carlos Rivera', employeeCount: 35, description: 'Raw material intake, inventory storage, and dispatch' },
  { id: 'dept-5', name: 'Plant Maintenance & Tooling', code: 'MAINT', manager: 'Tariq Al-Mansoor', employeeCount: 16, description: 'CNC tooling, hydraulic maintenance, and electrical repair' },
  { id: 'dept-6', name: 'Human Resources & Safety', code: 'HR-SAFE', manager: 'Sarah Miller', employeeCount: 12, description: 'Plant safety compliance, payroll, and workforce scheduling' },
  { id: 'dept-7', name: 'Packaging & Dispatch', code: 'PKG-DISP', manager: 'David Kim', employeeCount: 24, description: 'Cartoning, palletizing, and shipping freight logistics' },
  { id: 'dept-8', name: 'Robotics & Automation', code: 'ROBOT', manager: 'Zara Novak', employeeCount: 14, description: 'Robotic arm programming, PLC diagnostics, and IoT telemetry' },
  { id: 'dept-9', name: 'Fabrication & Welding', code: 'FAB-WELD', manager: 'Liam O’Connor', employeeCount: 29, description: 'Laser cutting, stamping presses, and MIG/TIG welding cells' },
  { id: 'dept-10', name: 'Paint & Surface Treatment', code: 'PAINT', manager: 'Emma Watson', employeeCount: 20, description: 'Electrostatic powder coating and anti-corrosion dipping' },
];

export const INITIAL_EMPLOYEES = [
  { id: 'emp-101', name: 'Amara Vance', email: 'amara.vance@factory.internal', department: 'Assembly Line 1', role: 'Line Lead Technician', status: 'ACTIVE', phone: '+1 555-0142', joinDate: '2023-04-15' },
  { id: 'emp-102', name: 'Liam O’Connor', email: 'liam.oc@factory.internal', department: 'Fabrication & Welding', role: 'Master Welder', status: 'ACTIVE', phone: '+1 555-0187', joinDate: '2022-09-01' },
  { id: 'emp-103', name: 'Sarah Miller', email: 'sarah.hr@factory.internal', department: 'Human Resources & Safety', role: 'HR & People Operations Manager', status: 'ACTIVE', phone: '+1 555-0129', joinDate: '2021-03-10' },
  { id: 'emp-104', name: 'Alex Johnson', email: 'alex.admin@factory.internal', department: 'Plant Maintenance & Tooling', role: 'Super Admin & Plant Engineer', status: 'ACTIVE', phone: '+1 555-0199', joinDate: '2020-01-12' },
  { id: 'emp-105', name: 'Elena Rostova', email: 'elena.r@factory.internal', department: 'Quality Assurance & Inspection', role: 'Lead QA Inspector', status: 'ACTIVE', phone: '+1 555-0174', joinDate: '2023-01-20' },
  { id: 'emp-106', name: 'Marcus Brody', email: 'marcus.b@factory.internal', department: 'Assembly Line 1', role: 'Operations Superintendent', status: 'ACTIVE', phone: '+1 555-0111', joinDate: '2019-11-05' },
  { id: 'emp-107', name: 'Chloe Dubois', email: 'chloe.d@factory.internal', department: 'Packaging & Dispatch', role: 'Dispatch Lead', status: 'ACTIVE', phone: '+1 555-0163', joinDate: '2024-02-01' },
  { id: 'emp-108', name: 'Tariq Al-Mansoor', email: 'tariq.m@factory.internal', department: 'Warehouse & Logistics', role: 'Warehouse Supervisor', status: 'ON_LEAVE', phone: '+1 555-0138', joinDate: '2022-06-18' },
  { id: 'emp-109', name: 'Priya Sharma', email: 'priya.s@factory.internal', department: 'Assembly Line 2', role: 'Robotics Integration Specialist', status: 'ACTIVE', phone: '+1 555-0155', joinDate: '2023-08-11' },
  { id: 'emp-110', name: 'Devon Hayes', email: 'devon.h@factory.internal', department: 'Packaging & Dispatch', role: 'Material Handler', status: 'TERMINATED', phone: '+1 555-0182', joinDate: '2021-07-22' },
  { id: 'emp-111', name: 'Zara Novak', email: 'zara.n@factory.internal', department: 'Robotics & Automation', role: 'Automation Specialist', status: 'ACTIVE', phone: '+1 555-0193', joinDate: '2024-05-10' },
  { id: 'emp-112', name: 'Kai Tanaka', email: 'kai.t@factory.internal', department: 'Paint & Surface Treatment', role: 'Coating Line Operator', status: 'ACTIVE', phone: '+1 555-0125', joinDate: '2023-10-30' },
];

export const INITIAL_SHIFTS = [
  { id: 'sh-1', title: 'Shift A - Morning Production', department: 'Assembly Line 1', startTime: '06:00', endTime: '14:30', date: '2026-10-20', capacity: 30, assignees: ['emp-101', 'emp-106'] },
  { id: 'sh-2', title: 'Shift B - Afternoon Production', department: 'Assembly Line 2', startTime: '14:30', endTime: '23:00', date: '2026-10-20', capacity: 25, assignees: ['emp-109'] },
  { id: 'sh-3', title: 'Shift C - Night Maintenance Watch', department: 'Plant Maintenance & Tooling', startTime: '23:00', endTime: '07:00', date: '2026-10-20', capacity: 8, assignees: ['emp-104'] },
  { id: 'sh-4', title: 'Quality Intake Inspection Batch', department: 'Quality Assurance & Inspection', startTime: '08:00', endTime: '16:30', date: '2026-10-21', capacity: 10, assignees: ['emp-105'] },
  { id: 'sh-5', title: 'Warehouse Material Receiving', department: 'Warehouse & Logistics', startTime: '07:00', endTime: '15:30', date: '2026-10-21', capacity: 15, assignees: ['emp-108'] },
  { id: 'sh-6', title: 'Welding & Heavy Stamping Shift 1', department: 'Fabrication & Welding', startTime: '06:00', endTime: '14:30', date: '2026-10-21', capacity: 18, assignees: ['emp-102'] },
  { id: 'sh-7', title: 'Robotics Calibration & Testing', department: 'Robotics & Automation', startTime: '09:00', endTime: '17:30', date: '2026-10-22', capacity: 6, assignees: ['emp-111'] },
  { id: 'sh-8', title: 'Paint Line Batch Application', department: 'Paint & Surface Treatment', startTime: '08:00', endTime: '16:30', date: '2026-10-22', capacity: 12, assignees: ['emp-112'] },
  { id: 'sh-9', title: 'Afternoon Freight & Logistics Outbound', department: 'Packaging & Dispatch', startTime: '13:00', endTime: '21:30', date: '2026-10-22', capacity: 14, assignees: ['emp-107'] },
  { id: 'sh-10', title: 'Safety Audit & Training Crew', department: 'Human Resources & Safety', startTime: '09:00', endTime: '14:00', date: '2026-10-23', capacity: 10, assignees: ['emp-103'] },
];
