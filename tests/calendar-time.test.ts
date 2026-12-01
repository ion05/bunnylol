/**
 * The calendar blur leaves text readable only when `isTimeText` says it is a
 * time. A false yes shows an event title in a screenshot someone is about to
 * share, which is the one thing the feature exists to prevent.
 */

import { describe, expect, it } from 'vitest';
import { isTimeText } from '../src/lib/calendar-time';

describe('isTimeText', () => {
  it('keeps the time shapes Google Calendar draws on a chip', () => {
    for (const text of [
      '10am',
      '10 – 11am',
      '10:30am – 12:15pm',
      ', 10am',
      '10 AM – 11 AM',
      '14:00 – 15:30',
      '9am to 5pm',
      '12 noon',
      ' – ',
    ]) {
      expect(isTimeText(text), text).toBe(true);
    }
  });

  it('blurs titles, locations and names, even ones made of numbers', () => {
    for (const text of [
      'Standup',
      '1:1 with Sam',
      '(No title)',
      'Room 10',
      '2026',
      '10',
      '3 - 4',
      'Lunch at 12pm',
      'Aayan Agarwal',
    ]) {
      expect(isTimeText(text), text).toBe(false);
    }
  });
});
