UPDATE "assignment_groups"
SET "isActive" = false, "updatedAt" = CURRENT_TIMESTAMP
WHERE "name" NOT IN (
  'Change Advisory',
  'Server',
  'Network',
  'Database',
  'Backup',
  'Infrastructure',
  'Security',
  'Assert & Admin',
  'Service Desk'
);
