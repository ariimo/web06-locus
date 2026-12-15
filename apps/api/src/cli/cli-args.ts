/** `--name=값`의 값을 1 이상의 정수로 읽는다. */
export const readPositiveInt = (name: string, raw: string): number => {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`--${name}은 1 이상의 정수여야 합니다: ${raw}`);
  }
  return value;
};
