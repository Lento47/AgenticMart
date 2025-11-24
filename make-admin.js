import { db } from './db/schema.js';
import readline from 'readline';

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function question(prompt) {
    return new Promise((resolve) => {
        rl.question(prompt, resolve);
    });
}

async function main() {
    console.log('\n=== Make User Admin ===\n');
    
    // Show all users
    const users = db.prepare('SELECT id, username, email, role FROM users').all();
    console.log('Current users:');
    users.forEach((u, i) => {
        console.log(`${i + 1}. ${u.username} (${u.email}) - Role: ${u.role || 'creator'}`);
    });
    
    const username = await question('\nEnter username to make admin (or email): ');
    
    if (!username) {
        console.log('No username provided. Exiting.');
        rl.close();
        process.exit(0);
    }
    
    // Find user by username or email
    const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
    
    if (!user) {
        console.log(`User "${username}" not found.`);
        rl.close();
        process.exit(1);
    }
    
    console.log(`\nFound user: ${user.username} (${user.email})`);
    console.log(`Current role: ${user.role || 'creator'}`);
    
    const confirm = await question(`\nMake ${user.username} an admin? (yes/no): `);
    
    if (confirm.toLowerCase() !== 'yes' && confirm.toLowerCase() !== 'y') {
        console.log('Cancelled.');
        rl.close();
        process.exit(0);
    }
    
    // Update user role to admin
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run('admin', user.id);
    
    console.log(`\n✅ ${user.username} is now an admin!`);
    console.log(`\nYou can now log in as ${user.username} and access the admin page.`);
    
    rl.close();
    process.exit(0);
}

main().catch(e => {
    console.error('Error:', e);
    rl.close();
    process.exit(1);
});

