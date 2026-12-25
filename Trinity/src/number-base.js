import {z} from 'zod';

// Limits raw input and intermediate magnitude before expensive BigInt conversions.
export const MAX_BASE_INPUT_LENGTH = 8196;
export const MAX_BASE_BITS = 4096;
const MAX_MAGNITUDE = (1n << BigInt(MAX_BASE_BITS)) - 1n;
const DIGITS = '0123456789abcdefghijklmnopqrstuvwxyz';
const PREFIX_BASES = {b:2,o:8,x:16};

export const convertNumberBaseSchema = z.object({
  value: z.string().min(1).max(MAX_BASE_INPUT_LENGTH),
  from_base: z.number().int().min(2).max(36),
  to_base: z.number().int().min(2).max(36),
  bit_width: z.number().int().min(1).max(MAX_BASE_BITS).nullable().optional(),
  twos_complement: z.boolean().default(false),
  uppercase: z.boolean().default(false)
}).strict();

export function convertNumberBase(raw) {
  const {value,from_base,to_base,bit_width,twos_complement,uppercase} = convertNumberBaseSchema.parse(raw);
  let body = value.trim(), sign = 1n;
  if (body[0] === '+' || body[0] === '-') {
    if (body[0] === '-') sign = -1n;
    body = body.slice(1);
  }
  // Recognized prefixes are reserved; a mismatched prefix is never silently treated as a digit.
  const prefix = /^0([box])/i.exec(body);
  if (prefix) {
    if (PREFIX_BASES[prefix[1].toLowerCase()] !== from_base) throw new Error('BASE_INVALID: prefix does not match from_base');
    body = body.slice(2);
  }
  // Underscores only between digits, no internal whitespace, decimal points, Unicode digits or exponents.
  if (!/^[0-9A-Za-z]+(?:_[0-9A-Za-z]+)*$/.test(body)) throw new Error('BASE_INVALID: expected integer digits with optional internal underscores');
  const digits=body.replace(/_/g,'').toLowerCase();
  if (digits.length > MAX_BASE_BITS) throw new Error('BASE_LIMIT: too many digits');
  const radix = BigInt(from_base);
  let magnitude=0n;
  for (const digit of digits) {
    const parsed=DIGITS.indexOf(digit);
    if (parsed<0 || parsed>=from_base) throw new Error('BASE_INVALID: digit is invalid for from_base');
    magnitude=magnitude*radix+BigInt(parsed);
    if (magnitude>MAX_MAGNITUDE) throw new Error('BASE_LIMIT: magnitude exceeds 4096 bits');
  }
  const integer=sign*magnitude;
  let result;
  if (twos_complement) {
    if (to_base!==2 || bit_width==null) throw new Error('BASE_INVALID: twos_complement requires to_base=2 and bit_width');
    const width=BigInt(bit_width), half=1n<<(width-1n);
    if (integer < -half || integer >= half) throw new Error('BASE_OVERFLOW: signed value does not fit twos_complement width');
    const encoded=integer<0n?(1n<<width)+integer:integer;
    result=encoded.toString(2).padStart(bit_width,'0');
  } else {
    let encoded=magnitude.toString(to_base);
    if (bit_width!=null) {
      if (encoded.length>bit_width) throw new Error('BASE_OVERFLOW: output exceeds digit width');
      encoded=encoded.padStart(bit_width,'0');
    }
    result=(integer<0n?'-':'')+encoded;
  }
  if (uppercase) result=result.toUpperCase();
  return {decimal_exact:integer.toString(10),result,from_base,to_base,bit_width:bit_width??null,twos_complement,uppercase};
}
