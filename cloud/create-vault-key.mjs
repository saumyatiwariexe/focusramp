import {randomBytes} from 'node:crypto';
import {vaultHash} from './api.mjs';
const key=randomBytes(32).toString('base64url');
console.log(`Vault key (save privately; enter in each FocusRamp tool): ${key}`);
console.log(`VaultKeyHash CloudFormation parameter (safe to enter in AWS): ${vaultHash(key)}`);
