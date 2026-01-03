export const MOCK_USERS = [
    { id: '9e7590ab-b448-4a14-8589-d6f59f9022ff', name: 'Joel Young', email: 'joel@example.com', role: 'CEO', branch: { name: 'Headquarters' } },
    { id: '2', name: 'Jane Smith', email: 'jane@example.com', role: 'ME_QC', branch: { name: 'Factory A' } },
    { id: '3', name: 'Bob Johnson', email: 'bob@example.com', role: 'ADMIN', branch: { name: 'Headquarters' } },
    { id: '4', name: 'Alice Williams', email: 'alice@example.com', role: 'STAFF', branch: { name: 'Branch B' } },
];

export const MOCK_TICKETS = [
    {
        id: '101',
        title: 'Dress Issues',
        description: 'You wore a jacket on company shirt',
        priority: 'high',
        severity: 10,
        status: 'Open',
        created_at: new Date().toISOString(),
        assignedTo: '9e7590ab-b448-4a14-8589-d6f59f9022ff'
    },
    {
        id: '102',
        title: 'System Maintenance',
        description: 'Routine check',
        priority: 'medium',
        severity: 5,
        status: 'In Progress',
        created_at: new Date(Date.now() - 86400000).toISOString()
    },
];
