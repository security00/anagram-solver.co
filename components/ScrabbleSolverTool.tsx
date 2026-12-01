'use client';

import { useState } from 'react';
import { calculateRackScore, describeRackPlay } from '@/lib/anagramSolver';
import { trackSolverEvent } from '@/lib/phraseAnalytics';
import { runWordSolverQuery } from '@/lib/solverClient';
import type { DictionaryType } from '@/lib/dictionaryData';
import { getRackPlacement } from '@/lib/solverEngine';

const RESULT_LIMIT = 500;
const PAGE_SIZE = 100;

export default function ScrabbleSolverTool() {
  const [tiles, setTiles] = useState('');
  const [prefix, setPrefix] = useState('');
  const [suffix, setSuffix] = useState('');
  const [contains, setContains] = useState('');
  const [minLength, setMinLength] = useState(2);
  const [dictionaryType, setDictionaryType] = useState<DictionaryType>('common');
  const [results, setResults] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState({ rack: '', prefix: '', suffix: '' });

  const handleSolve = async () => {
    const rack = tiles.trim();
    if (!rack || loading) return;

    setLoading(true);
    setSearched(true);
    setError('');
    setSubmitted({ rack, prefix, suffix });
    try {
      const outcome = await runWordSolverQuery({
        dictionaryType,
        kind: 'words',
        request: {
          input: rack,
          limit: RESULT_LIMIT,
          minLength,
          operation: 'scrabble',
          prefix,
          contains,
          sortBy: 'score',
          suffix,
        },
      });
      setResults(outcome.words);
      setTotal(outcome.total);
      setVisibleCount(PAGE_SIZE);
      trackSolverEvent(outcome.total ? 'rack_results_found' : 'rack_no_results');
    } catch (searchError) {
      setResults([]);
      setTotal(0);
      trackSolverEvent('rack_search_error');
      setError(searchError instanceof Error ? searchError.message : 'Unable to search the dictionary.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tool-shell">
      <form onSubmit={(event) => { event.preventDefault(); void handleSolve(); }}>
        <fieldset disabled={loading}>
          <div className="tool-primary-band">
            <label htmlFor="tiles" className="tool-label tool-label-on-dark">
              Rack or available letters
              <div className="relative mt-1">
                <input
                  type="text"
                  id="tiles"
                  value={tiles}
                  onChange={(event) => setTiles(event.target.value)}
                  placeholder="e.g., ABCDEFG or C?T"
                  className="tool-input tool-input-on-dark"
                  maxLength={15}
                />
                {tiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setTiles('');
                      setResults([]);
                      setTotal(0);
                      setError('');
                      setSearched(false);
                    }}
                    className="tool-clear-button"
                    aria-label="Clear tiles"
                  >
                    ✕
                  </button>
                )}
              </div>
              <span className="tool-help tool-help-on-dark">
                A standard rack has seven tiles. Use ? or * for a blank tile; blanks score zero points.
              </span>
            </label>
          </div>

          <div className="tool-body">
            <details className="mb-4">
              <summary className="cursor-pointer font-bold">Board letters, length &amp; dictionary</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <label className="tool-label">
                  Dictionary
                  <select value={dictionaryType} onChange={(event) => setDictionaryType(event.target.value as DictionaryType)} className="tool-select">
                    <option value="common">Common English</option>
                    <option value="full">Extended English</option>
                  </select>
                </label>
                <label className="tool-label">
                  Fixed board prefix
                  <input value={prefix} onChange={(event) => setPrefix(event.target.value)} placeholder="optional" className="tool-input" maxLength={8} />
                </label>
                <label className="tool-label">
                  Fixed board suffix
                  <input value={suffix} onChange={(event) => setSuffix(event.target.value)} placeholder="optional" className="tool-input" maxLength={8} />
                </label>
                <label className="tool-label">
                  Contains
                  <input value={contains} onChange={(event) => setContains(event.target.value)} placeholder="optional" className="tool-input" maxLength={12} />
                </label>
                <label className="tool-label">
                  Minimum length
                  <select value={minLength} onChange={(event) => setMinLength(Number(event.target.value))} className="tool-select">
                    {[2, 3, 4, 5, 6, 7].map((length) => <option key={length} value={length}>{length} letters</option>)}
                  </select>
                </label>
              </div>

              <p className="text-sm text-[#52657d]">
                Prefix and suffix are tiles already on the board. Contains matches a sequence anywhere in the word.
              </p>
            </details>
            <button
              type="submit"
              disabled={!tiles.trim() || loading}
              className="tool-primary-button"
            >
              {loading ? 'Searching in the background…' : 'Find Rack Words'}
            </button>
          </div>
        </fieldset>
      </form>
      <div className="tool-body pt-0">
        <div className="space-y-6">
          <p className="tool-status tool-status-warning">
            Points follow common Scrabble letter values for sorting. This is not an official Scrabble® dictionary or tournament word list.
          </p>

          <div aria-live="polite">
            {error && <p className="tool-status tool-status-error">{error}</p>}
            {!error && searched && !loading && total === 0 && (
              <div className="empty-results">
                <h2>No words found for that rack</h2>
                <p>Check your rack, relax the board filters, or try the Extended English dictionary.</p>
              </div>
            )}
            {!loading && results.length > 0 && (
              <div className="mt-6">
                <h3 className="tool-results-heading">
                  {total} {total === 1 ? 'word' : 'words'} for {submitted.rack.toUpperCase()}{total > results.length ? ` — top ${results.length}` : ''}
                </h3>
                <div className="grid max-h-96 grid-cols-1 gap-3 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
                  {results.slice(0, visibleCount).map((word) => {
                    const placed = getRackPlacement(word, submitted.prefix, submitted.suffix) ?? word;
                    const play = describeRackPlay(placed, submitted.rack);
                    return (
                      <details key={word} className="tool-result-card" onToggle={(event) => {
                        if (event.currentTarget.open) trackSolverEvent('rack_tile_detail');
                      }}>
                        <summary className="cursor-pointer">
                          <span className="tool-result-word text-lg">{word.toUpperCase()}</span>
                          <span className="tool-result-meta mt-1 block">{word.length} letters · {calculateRackScore(placed, submitted.rack)} rack points</span>
                        </summary>
                        <p className="tool-result-meta mt-2">Tiles left: {play?.remaining || 'none'}</p>
                        {play?.blanks && <p className="tool-result-meta">Blank stands for: {play.blanks}</p>}
                      </details>
                    );
                  })}
                </div>
                {visibleCount < results.length && (
                  <button type="button" onClick={() => setVisibleCount((count) => count + PAGE_SIZE)} className="tool-secondary-button mt-4 w-full">
                    Show more
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
