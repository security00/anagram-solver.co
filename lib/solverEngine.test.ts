import { describe, expect, it } from 'vitest';

import { runWordSearch } from './solverEngine';
import { describeRackPlay } from './anagramSolver';

it('uses matching tiles before blanks and preserves unplayed tiles', () => {
  expect(describeRackPlay('eel', '*eLt')).toEqual({ remaining: 'T', blanks: 'E' });
  expect(describeRackPlay('el', '*eLt')).toEqual({ remaining: '?T', blanks: '' });
});

const dictionary = new Set([
  'a',
  'as',
  'games',
  'mages',
  'same',
  'cat',
  'cot',
  'cut',
]);

describe('runWordSearch', () => {
  it('applies a contained-letter constraint before limiting rack results', () => {
    const result = runWordSearch(new Set(['axe', 'ax', 'at']), {
      input: 'axet', operation: 'scrabble', contains: 'T', sortBy: 'score', limit: 1,
    });
    expect(result).toEqual({ words: ['at'], total: 1, truncated: false });
  });

  it('keeps exact anagrams distinct from words made from available letters', () => {
    expect(
      runWordSearch(dictionary, {
        input: 'games',
        limit: 100,
        operation: 'anagrams',
        sortBy: 'alphabetical',
      }).words
    ).toEqual(['games', 'mages']);

    expect(
      runWordSearch(dictionary, {
        input: 'games',
        limit: 100,
        operation: 'words',
        sortBy: 'length',
      }).words
    ).toEqual(['games', 'mages', 'same', 'as', 'a']);
  });

  it('caps transferred results while preserving the full match count', () => {
    const outcome = runWordSearch(dictionary, {
      input: 'c?t',
      limit: 2,
      operation: 'pattern',
      sortBy: 'alphabetical',
    });

    expect(outcome.words).toEqual(['cat', 'cot']);
    expect(outcome.total).toBe(3);
    expect(outcome.truncated).toBe(true);
  });

  it('sorts Words With Friends-style face values apart from Scrabble-style values', () => {
    const request = {
      input: 'cabhay',
      limit: 10,
      minLength: 3,
      operation: 'words' as const,
    };
    expect(
      runWordSearch(new Set(['cab', 'hay']), { ...request, sortBy: 'wwf' }).words[0],
    ).toBe('cab');
    expect(
      runWordSearch(new Set(['cab', 'hay']), { ...request, sortBy: 'score' }).words[0],
    ).toBe('hay');
  });

  it('sorts blank-tile Scrabble results by their actual rack score', () => {
    const outcome = runWordSearch(new Set(['za', 'ba']), {
      input: '?a',
      limit: 100,
      operation: 'scrabble',
      sortBy: 'score',
    });

    expect(outcome.words).toEqual(['ba', 'za']);
  });

  it('treats fixed board prefixes and suffixes as letters outside the rack', () => {
    const outcome = runWordSearch(new Set(['cat', 'cats', 'cater']), {
      input: 'ers',
      limit: 100,
      operation: 'scrabble',
      prefix: 'cat',
      sortBy: 'score',
    });

    expect(outcome.words).toEqual(['cater', 'cats']);

    const suffixOutcome = runWordSearch(new Set(['cat', 'scat']), {
      input: 's',
      limit: 100,
      operation: 'scrabble',
      sortBy: 'score',
      suffix: 'cat',
    });

    expect(suffixOutcome.words).toEqual(['scat']);
  });
});
