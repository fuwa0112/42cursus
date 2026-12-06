export const nickOK = (value) => typeof value === 'string' && /^[\p{L}\p{N}ー・_-]{1,8}$/u.test(value);
export const emailOK = (value) =>
  typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/u.test(value);
export const passwordOK = (value) =>
  typeof value === 'string' && value.length >= 10 && value.length <= 128;
export const roomOK = (value) => typeof value === 'string' && /^[A-HJ-NP-Z2-9]{5}$/.test(value);
