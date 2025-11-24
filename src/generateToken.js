import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, '../.env') });

const secret = process.env.JWT_SECRET;
if (!secret) {
    console.error('JWT_SECRET not found in .env');
    process.exit(1);
}

// Generate a token for the admin user (id 2 usually, but let's assume it exists)
// We'll just create a token with admin role payload
const token = jwt.sign(
    { id: 2, email: 'admin@agenticmart.com', username: 'admin', role: 'admin' },
    secret,
    { expiresIn: '365d' } // Long expiration for the script
);

console.log('\nGenerated Admin Token (valid for 1 year):');
console.log(token);
console.log('\nAdd this to your .env file as ADMIN_TOKEN=...');
