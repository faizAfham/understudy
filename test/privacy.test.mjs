// Run: node test/privacy.test.mjs
import assert from 'node:assert/strict';
import { hideByRules, restore } from '../src/privacy.js';

const src = 'Refund to account 50100234567891 failed. PAN ABCDE1234F, phone +91 9876543210, card 4111 1111 1111 1111, mail ravi@example.com, IFSC HDFC0001234, Aadhaar 2345 6789 0123, OTP is 482913.';
const { text, map } = hideByRules(src);
for (const v of ['50100234567891', 'ABCDE1234F', '9876543210', '4111 1111 1111 1111', 'ravi@example.com', 'HDFC0001234', '2345 6789 0123', '482913']) {
  assert.ok(!text.includes(v), `leaked ${v} -> ${text}`);
}
assert.ok(text.includes('[PAN_1]') && text.includes('[CARD_1]'));
assert.equal(restore(text, map), src);
assert.equal(hideByRules('Order 1234 costs 499').text, 'Order 1234 costs 499'); // short numbers stay
console.log('privacy ok:', text);
