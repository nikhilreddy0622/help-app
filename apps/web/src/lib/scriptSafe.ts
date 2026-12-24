/** Makes JSON safe inside a <script> tag. The backslash is doubled on purpose: '\u003c' in source is just "<" again. */
export const scriptSafe = (json: string) => json.replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
