// Auto Processor for pending AgenticAIs
// This script fetches pending agents and automatically approves or rejects them
// based on simple criteria (price > 0). In a real system you could integrate an
// AI model to evaluate the agent description, demo video, etc.

import fetch from 'node-fetch'; // Node >=18 has global fetch, but keep for compatibility
import dotenv from 'dotenv';

dotenv.config();

const API_URL = process.env.API_URL || 'http://localhost:3000/api';
// Admin token – you should set ADMIN_TOKEN in .env for a real admin user
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';

if (!ADMIN_TOKEN) {
    console.error('❌ ADMIN_TOKEN not set in .env – aborting');
    process.exit(1);
}

const authHeaders = {
    Authorization: `Bearer ${ADMIN_TOKEN}`,
    'Content-Type': 'application/json',
};

async function fetchPendingAgents() {
    const res = await fetch(`${API_URL}/admin/agents/pending`, { headers: authHeaders });
    if (!res.ok) throw new Error(`Failed to fetch pending agents: ${res.status}`);
    const data = await res.json();
    return data.agents || [];
}

async function approveAgent(id) {
    const res = await fetch(`${API_URL}/admin/agents/${id}/approve`, {
        method: 'POST',
        headers: authHeaders,
    });
    const data = await res.json();
    console.log(`✅ Approved agent ${id}:`, data);
}

async function rejectAgent(id, reason = 'Automated rejection') {
    const res = await fetch(`${API_URL}/admin/agents/${id}/reject`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ reason }),
    });
    const data = await res.json();
    console.log(`❌ Rejected agent ${id}:`, data);
}

async function processAgents() {
    try {
        const agents = await fetchPendingAgents();
        console.log(`📋 Found ${agents.length} pending agents`);
        for (const agent of agents) {
            // Simple rule: approve if price >= 0 (placeholder). Replace with real logic.
            if (agent.price >= 0) {
                await approveAgent(agent.id);
            } else {
                await rejectAgent(agent.id, 'Price too low');
            }
        }
        console.log('✅ Processing complete');
    } catch (err) {
        console.error('🚨 Error processing agents:', err);
        process.exit(1);
    }
}

processAgents();
