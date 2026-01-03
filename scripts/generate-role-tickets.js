const https = require('https');

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpZCI6IjJjNDJjNmYzLTE2OTMtNDEyMi04NGMzLWYwZDQyNzc5NzcwNiIsImlhdCI6MTc2NDUzNjY5MywiZXhwIjoxNzY3MTI4NjkzfQ.tEIrN-6ykXnz4tqyVahz-td2NTrzFCTsLVFOVw3XdFI";
const userId = "2c42c6f3-1693-4122-84c3-f0d427797706"; // Extracted from token

const ROLE_TICKET_TEMPLATES = {
    ADMIN: [
        { title: "System Maintenance Check", description: "Perform routine system health checks and updates", priority: "medium", category: "IT" },
        { title: "User Access Review", description: "Review and update user access permissions", priority: "high", category: "Security" },
        { title: "Data Backup Verification", description: "Verify successful completion of automated backups", priority: "high", category: "Operations" },
    ],
};

function makeRequest(path, method = 'GET', body = null) {
    return new Promise((resolve, reject) => {
        const options = {
            hostname: 'urni-project-backend.onrender.com',
            path: path,
            method: method,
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

        if (body) {
            req.write(JSON.stringify(body));
        }
        req.end();
    });
}

async function run() {
    console.log("--- Generating Role-Based Tickets (ADMIN) ---");

    try {
        // 1. Generate Tickets
        console.log("\n1. Creating Tickets...");
        const templates = ROLE_TICKET_TEMPLATES.ADMIN;

        for (const template of templates) {
            console.log(`Creating: ${template.title}...`);
            // Try sending both assignedTo and target_user_id to cover bases
            const payload = {
                ...template,
                assignedTo: userId,
                target_user_id: userId,
                severity: template.priority === 'high' ? 10 : 5 // Map priority to severity just in case
            };

            const res = await makeRequest('/api/tickets', 'POST', payload);
            if (res.status === 201 || res.status === 200) {
                console.log("✅ Success");
            } else {
                console.log(`❌ Failed (${res.status}): ${res.data}`);
            }
        }

        // 2. Fetch Tickets to Verify (Try root endpoint)
        console.log("\n2. Fetching Tickets (/api/tickets)...");
        const listRes = await makeRequest('/api/tickets');
        console.log(`Status: ${listRes.status}`);

        if (listRes.status === 200) {
            const data = JSON.parse(listRes.data);
            const tickets = Array.isArray(data) ? data : (data.data || []);
            console.log(`\nFound ${tickets.length} tickets:`);
            tickets.forEach(t => {
                console.log(`- [${t.priority || t.severity}] ${t.title}`);
            });
        } else {
            console.log(`Failed to list tickets: ${listRes.data}`);
        }

    } catch (error) {
        console.error("Error:", error);
    }
}

run();
