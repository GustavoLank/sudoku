/*
 *  Retorna um número inteiro entre min (inclusive) e max (exclusivo)
 */
export function randomInteger(min: number, max: number) {
    return Math.floor(Math.random() * (max - min)) + min;
}
