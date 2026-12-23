export const WOMEN = new Set(['Ottoline', 'Beatrix', 'Priya', 'Ingrid', 'Mei', 'Zadie', 'Noor', 'Cordelia', 'Yuki', 'Delphine', 'Saoirse', 'Hester']);
export const isWoman = name => WOMEN.has(name.split(' ')[0]);
