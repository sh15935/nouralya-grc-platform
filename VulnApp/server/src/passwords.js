import { createHash } from 'node:crypto';

// VULN-04 (A.8.24) : MD5 sans sel. Deux mots de passe identiques donnent la même empreinte.
export const hashPassword = (password) => createHash('md5').update(String(password)).digest('hex');
export const checkPassword = (password, hash) => hashPassword(password) === hash;
