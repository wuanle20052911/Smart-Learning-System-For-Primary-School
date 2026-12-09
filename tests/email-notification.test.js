const test = require('node:test');
const assert = require('node:assert/strict');
const { getMailConfig, escapeHtml } = require('../services/emailNotification');

test('email notification escapes HTML and removes spaces from app password', () => {
  const original = {
    GMAIL_USER: process.env.GMAIL_USER,
    GMAIL_APP_PASSWORD: process.env.GMAIL_APP_PASSWORD,
    GMAIL_NOTIFICATION_TO: process.env.GMAIL_NOTIFICATION_TO
  };

  process.env.GMAIL_USER = 'sender@gmail.com';
  process.env.GMAIL_APP_PASSWORD = 'abcd efgh ijkl mnop';
  process.env.GMAIL_NOTIFICATION_TO = 'owner@gmail.com';

  assert.equal(getMailConfig().appPassword, 'abcdefghijklmnop');
  assert.equal(escapeHtml('<b>x & y</b>'), '&lt;b&gt;x &amp; y&lt;/b&gt;');

  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});
