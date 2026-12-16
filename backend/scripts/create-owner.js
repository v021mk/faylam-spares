require('dotenv').config();

const readline = require('readline');
const bcrypt = require('bcryptjs');
const pool = require('../db');

function ask(question) {
    return new Promise(resolve => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });

        rl.question(question, answer => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

function askHidden(question) {
    return new Promise((resolve, reject) => {
        const stdin = process.stdin;

        if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
            reject(new Error('Password input requires an interactive terminal.'));
            return;
        }

        process.stdout.write(question);
        stdin.setRawMode(true);
        stdin.resume();

        let password = '';

        function cleanup() {
            stdin.setRawMode(false);
            stdin.pause();
            stdin.removeListener('data', onData);
            process.stdout.write('\n');
        }

        function onData(chunk) {
            const input = chunk.toString();

            for (const key of input) {
                if (key === '\u0003') {
                    cleanup();
                    reject(new Error('Setup cancelled.'));
                    return;
                }

                if (key === '\r' || key === '\n') {
                    cleanup();
                    resolve(password);
                    return;
                }

                if (key === '\u007f' || key === '\b') {
                    password = password.slice(0, -1);
                } else if (key >= ' ' && key !== '\u007f') {
                    password += key;
                }
            }
        }

        stdin.on('data', onData);
    });
}

async function createOwner() {
    try {
        console.log('\n===== FAYLAM SPARES OWNER SETUP =====\n');

        const fullName = await ask('Owner full name: ');
        const username = await ask('Owner username: ');
        const phone = await ask('Owner phone number: ');
        const password = await askHidden('Create owner password: ');

        if (!fullName || !username || !phone || !password) {
            throw new Error('All fields are required.');
        }

        if (password.length < 12) {
            throw new Error('Password must contain at least 12 characters.');
        }

        const existingOwner = await pool.query(
            "SELECT id FROM users WHERE role = 'owner' LIMIT 1"
        );

        if (existingOwner.rows.length > 0) {
            throw new Error('An owner account already exists.');
        }

        const existingUser = await pool.query(
            'SELECT id FROM users WHERE username = $1 OR phone = $2',
            [username, phone]
        );

        if (existingUser.rows.length > 0) {
            throw new Error('Username or phone number is already registered.');
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await pool.query(
            `INSERT INTO users
             (full_name, username, phone, password_hash, role)
             VALUES ($1, $2, $3, $4, 'owner')`,
            [fullName, username, phone, passwordHash]
        );

        console.log('\nOWNER ACCOUNT CREATED SUCCESSFULLY.');

    } catch (error) {
        console.error('\nOWNER SETUP FAILED:', error.message);
        process.exitCode = 1;
    } finally {
        await pool.end();
    }
}

createOwner();
