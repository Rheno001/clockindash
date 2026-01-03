const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjIxMThmMDAxLWNiNDMtNDg5ZS1hOTUzLTBlYmM3MWQ3YTg3OCIsImlhdCI6MTc2MzU2Mjg3NSwiZXhwIjoxNzY2MTU0ODc1fQ.gaLz75g7bAvqY4lOJ7yV8A1xd5a0BNTByqFlTGIFujg";

function makeRequest(path) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'urni-project-backend.onrender.com',
            path: path,
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        };

        const req = https.request(options, (res) => {
            let data = '';
            res.on('data', (chunk) => {
                data += chunk;
            });
            res.on('end', () => {
                resolve({ status: res.statusCode, data: data });
            });
        });

        req.on('error', (e) => {
            reject(e);
        });

        req.end();
    });
}

async function run() {
    console.log("--- Testing Role-Based Ticket Access ---");

    try {
        // 1. Try to fetch ALL tickets (Admin access)
        // This would show tickets generated for any role if the user is an admin
        console.log("\n1. Fetching ALL Tickets (/api/tickets)...");
        const allTicketsRes = await makeRequest('/api/tickets');
        console.log(`Status: ${allTicketsRes.status}`);

        if (allTicketsRes.status === 200) {
            const data = JSON.parse(allTicketsRes.data);
            const tickets = Array.isArray(data) ? data : (data.data || []);
            console.log(`\nFound ${tickets.length} total tickets.`);

            // Filter for role-based titles
            const roleTitles = [
                "Strategic Planning Review", "Board Meeting Preparation", "Executive Team Sync", // CEO
                "Quality Control Inspection", "Equipment Calibration", "QC Report Submission", // ME_QC
                "System Maintenance Check", "User Access Review", "Data Backup Verification" // ADMIN
            ];

            const roleTickets = tickets.filter(t => roleTitles.includes(t.title));
            console.log(`\nFound ${roleTickets.length} tickets matching role templates.`);

            roleTickets.forEach(t => {
                console.log(`- [${t.status}] ${t.title} (Assigned to: ${t.assignedTo || 'Unassigned'})`);
            });

        } else {
            console.log(`Failed. Body: ${allTicketsRes.data.substring(0, 200)}...`);
        }

        // 2. Try to fetch MY tickets (Personal access)
        console.log("\n2. Fetching MY Tickets (/api/tickets/my-tickets)...");
        const myTicketsRes = await makeRequest('/api/tickets/my-tickets');
        console.log(`Status: ${myTicketsRes.status}`);
        if (myTicketsRes.status !== 200) {
            console.log(`Failed. Body: ${myTicketsRes.data.substring(0, 200)}...`);
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
