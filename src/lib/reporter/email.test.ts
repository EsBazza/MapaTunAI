import { describe, expect, it } from 'vitest';
import { isDisposableDomain, maskEmail, normalizeEmail } from './email';
import { hmacEmail, hmacPhone } from './hmac';
import { buildCodeEmail, describeMailError } from './mailer';

const SECRET = 'x'.repeat(40);

describe('normalizeEmail', () => {
  it.each([
    ['  Juan@Example.PH ', 'juan@example.ph', 'juan@example.ph'],
    ['juan+reports@yahoo.com', 'juan+reports@yahoo.com', 'juan@yahoo.com'],
    ['Juan.Dela.Cruz@gmail.com', 'juan.dela.cruz@gmail.com', 'juandelacruz@gmail.com'],
    ['j.uan+x@googlemail.com', 'j.uan+x@googlemail.com', 'juan@gmail.com'],
    ['maria.santos@up.edu.ph', 'maria.santos@up.edu.ph', 'maria.santos@up.edu.ph'],
  ])('%s → sends to %s, identified as %s', (input, address, canonical) => {
    expect(normalizeEmail(input)).toMatchObject({ address, canonical });
  });

  it.each([
    '',
    'juan',
    'juan@',
    '@gmail.com',
    'juan@gmail',
    'juan@@gmail.com',
    'ju an@gmail.com',
    'juan@gmail.com\nBcc: x@y.com',
    '"juan"@gmail.com',
    'juan<x>@gmail.com',
    'juan,maria@gmail.com',
    '.juan@gmail.com',
    'ju..an@gmail.com',
    'juan@-gmail.com',
    'juan@gmail.c0m',
    '+tag@gmail.com',
    `${'a'.repeat(65)}@gmail.com`,
    `juan@${'a'.repeat(250)}.com`,
    12345,
    null,
  ])('rejects %j', (input) => {
    expect(normalizeEmail(input)).toBeNull();
  });

  it('gives one hash per inbox, whatever the dots and +tags', () => {
    const a = normalizeEmail('juan.delacruz+1@gmail.com')!;
    const b = normalizeEmail('JUANDELACRUZ@googlemail.com')!;
    expect(hmacEmail(a.canonical, SECRET)).toBe(hmacEmail(b.canonical, SECRET));
  });

  it('never collides with a phone hash', () => {
    expect(hmacEmail('+639171234567', SECRET)).not.toBe(hmacPhone('+639171234567', SECRET));
  });
});

describe('isDisposableDomain', () => {
  it('blocks throwaway inboxes and their subdomains', () => {
    expect(isDisposableDomain('mailinator.com')).toBe(true);
    expect(isDisposableDomain('eu.mailinator.com')).toBe(true);
    expect(isDisposableDomain('YOPMAIL.com')).toBe(true);
  });
  it('allows ordinary providers', () => {
    expect(isDisposableDomain('gmail.com')).toBe(false);
    expect(isDisposableDomain('yahoo.com.ph')).toBe(false);
    expect(isDisposableDomain('notmailinator.com')).toBe(false);
  });
});

describe('maskEmail', () => {
  it('shows only the first letter and the domain', () => {
    expect(maskEmail('juan.dela.cruz@gmail.com')).toBe('j•••@gmail.com');
  });
});

describe('buildCodeEmail', () => {
  it('puts the code in the subject and both bodies, in the chosen language', () => {
    const en = buildCodeEmail('042917', 5, 'en');
    expect(en.subject).toBe('042917 is your MapaTunAI code');
    expect(en.text).toContain('042917');
    expect(en.text).toContain('5 minutes');
    expect(en.html).toContain('042917');

    const fil = buildCodeEmail('042917', 5, 'fil');
    expect(fil.subject).toBe('042917 ang code mo sa MapaTunAI');
    expect(fil.text).toContain('5 minuto');
  });
});

describe('describeMailError', () => {
  it('keeps the SMTP code and drops the message, which can echo the address', () => {
    const err = Object.assign(new Error('Invalid login: 535 juan@gmail.com rejected'), {
      code: 'EAUTH',
      responseCode: 535,
      command: 'AUTH PLAIN',
    });
    expect(describeMailError(err)).toBe('EAUTH 535 AUTH PLAIN');
    expect(describeMailError('boom')).toBe('unknown error');
  });
});
