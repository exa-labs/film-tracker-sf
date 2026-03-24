import { useState, useEffect, useCallback } from 'react'
import './App.css'

interface SearchResult {
  title: string
  url: string
  text?: string
  publishedDate?: string
  author?: string
  image?: string
}

interface ExaResponse {
  results: SearchResult[]
  resolvedSearchType?: string
  searchTime?: number
}

function extractVenue(url: string, title: string): string {
  if (url.includes('roxie.com') || title.toLowerCase().includes('roxie')) return 'Roxie Theater'
  if (url.includes('drafthouse') || title.toLowerCase().includes('alamo')) return 'Alamo Drafthouse'
  if (url.includes('rialto') || title.toLowerCase().includes('rialto')) return 'Rialto Cinemas'
  if (url.includes('dothebay')) return 'DoTheBay'
  if (url.includes('poorstuart')) return 'Poor Stuart'
  const domain = new URL(url).hostname.replace('www.', '')
  return domain
}

function extractSnippet(text: string | undefined, maxLen = 180): string {
  if (!text) return ''
  const cleaned = text.replace(/\n+/g, ' ').replace(/\s+/g, ' ').trim()
  if (cleaned.length <= maxLen) return cleaned
  return cleaned.slice(0, maxLen).replace(/\s\S*$/, '') + '...'
}

function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return ''
  try {
    const d = new Date(dateStr)
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  } catch {
    return ''
  }
}

const DEFAULT_QUERY = 'Art house movies coming up in San Francisco today'

function App() {
  const [results, setResults] = useState<SearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [query, setQuery] = useState(DEFAULT_QUERY)
  const [searchMeta, setSearchMeta] = useState<{ type?: string; time?: number } | null>(null)
  const [apiKey, setApiKey] = useState(() => {
    return localStorage.getItem('exa_api_key') || ''
  })
  const [showKeyInput, setShowKeyInput] = useState(false)
  const [hasSearched, setHasSearched] = useState(false)

  const doSearch = useCallback(async (q: string, key: string) => {
    if (!key) {
      setShowKeyInput(true)
      return
    }
    setLoading(true)
    setError(null)
    setHasSearched(true)
    try {
      const res = await fetch('https://api.exa.ai/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': key,
        },
        body: JSON.stringify({
          query: q,
          type: 'auto',
          numResults: 10,
          contents: { text: true },
        }),
      })
      if (!res.ok) {
        const errBody = await res.text()
        throw new Error(`API error ${res.status}: ${errBody}`)
      }
      const data: ExaResponse = await res.json()
      setResults(data.results || [])
      setSearchMeta({ type: data.resolvedSearchType, time: data.searchTime })
      localStorage.setItem('exa_api_key', key)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Search failed')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (apiKey) {
      doSearch(query, apiKey)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    doSearch(query, apiKey)
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 selection:bg-amber-200">
      {/* Header */}
      <header className="border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-6 py-8">
          <div className="flex items-baseline justify-between">
            <h1 className="font-mono text-xs tracking-widest uppercase text-stone-400">
              Exa Timeline
            </h1>
            <button
              onClick={() => setShowKeyInput(!showKeyInput)}
              className="font-mono text-xs text-stone-400 hover:text-stone-600 transition-colors"
            >
              {apiKey ? 'key set' : 'set api key'}
            </button>
          </div>
        </div>
      </header>

      {/* Key input */}
      {showKeyInput && (
        <div className="border-b border-stone-200 bg-stone-100/50">
          <div className="max-w-3xl mx-auto px-6 py-4">
            <form onSubmit={(e) => { e.preventDefault(); setShowKeyInput(false); doSearch(query, apiKey) }} className="flex gap-3 items-center">
              <label className="font-mono text-xs text-stone-500 shrink-0">API Key</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="your exa api key"
                className="flex-1 bg-transparent border-b border-stone-300 focus:border-stone-600 outline-none font-mono text-sm py-1 text-stone-700 placeholder:text-stone-300"
              />
              <button type="submit" className="font-mono text-xs text-stone-500 hover:text-stone-800 transition-colors">
                save
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Search */}
      <div className="border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-6 py-6">
          <form onSubmit={handleSubmit} className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="block font-mono text-xs text-stone-400 mb-2 tracking-wide">Search</label>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent border-b-2 border-stone-300 focus:border-stone-900 outline-none text-lg py-1 text-stone-800 placeholder:text-stone-300 transition-colors"
                placeholder="What are you looking for?"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="font-mono text-xs px-4 py-2 border border-stone-300 hover:border-stone-900 hover:bg-stone-900 hover:text-stone-50 transition-all disabled:opacity-40 tracking-wide"
            >
              {loading ? '...' : 'go'}
            </button>
          </form>
        </div>
      </div>

      {/* Results timeline */}
      <main className="max-w-3xl mx-auto px-6">
        {/* Meta */}
        {searchMeta && hasSearched && (
          <div className="py-4 border-b border-stone-100 flex gap-4 font-mono text-xs text-stone-400">
            {searchMeta.type && <span>{searchMeta.type}</span>}
            {searchMeta.time != null && <span>{searchMeta.time.toFixed(0)}ms</span>}
            <span>{results.length} results</span>
          </div>
        )}

        {/* Loading */}
        {loading && (
          <div className="py-20 text-center">
            <div className="inline-block font-mono text-sm text-stone-400 animate-pulse">
              searching...
            </div>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="py-8">
            <div className="font-mono text-sm text-red-600 bg-red-50 border border-red-200 px-4 py-3">
              {error}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && hasSearched && results.length === 0 && (
          <div className="py-20 text-center font-mono text-sm text-stone-400">
            no results
          </div>
        )}

        {/* Welcome state */}
        {!hasSearched && !apiKey && (
          <div className="py-20 text-center">
            <p className="font-mono text-sm text-stone-400">
              Set your Exa API key to begin
            </p>
          </div>
        )}

        {/* Timeline entries */}
        {results.map((result, i) => {
          const venue = extractVenue(result.url, result.title)
          const snippet = extractSnippet(result.text)
          const date = formatDate(result.publishedDate)

          return (
            <article
              key={result.url + i}
              className="group border-b border-stone-100 last:border-0"
            >
              <a
                href={result.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block py-6 hover:bg-stone-100/50 -mx-6 px-6 transition-colors"
              >
                <div className="flex gap-6 items-start">
                  {/* Index */}
                  <div className="font-mono text-xs text-stone-300 pt-1 w-6 shrink-0 text-right">
                    {String(i + 1).padStart(2, '0')}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-3 mb-1 flex-wrap">
                      <h2 className="text-base font-medium text-stone-800 group-hover:text-stone-950 transition-colors leading-snug">
                        {result.title}
                      </h2>
                    </div>

                    <div className="flex gap-3 items-center mb-2 flex-wrap">
                      <span className="font-mono text-xs text-stone-400">{venue}</span>
                      {date && (
                        <>
                          <span className="text-stone-200">|</span>
                          <span className="font-mono text-xs text-stone-400">{date}</span>
                        </>
                      )}
                    </div>

                    {snippet && (
                      <p className="text-sm text-stone-500 leading-relaxed">
                        {snippet}
                      </p>
                    )}

                    <div className="mt-2 font-mono text-xs text-stone-300 group-hover:text-stone-400 transition-colors truncate">
                      {result.url}
                    </div>
                  </div>

                  {/* Arrow */}
                  <div className="text-stone-300 group-hover:text-stone-500 transition-colors pt-1 shrink-0">
                    &#8599;
                  </div>
                </div>
              </a>
            </article>
          )
        })}
      </main>

      {/* Footer */}
      {hasSearched && (
        <footer className="border-t border-stone-200 mt-12">
          <div className="max-w-3xl mx-auto px-6 py-6 flex items-center justify-between">
            <span className="font-mono text-xs text-stone-300">
              powered by <a href="https://exa.ai" target="_blank" rel="noopener noreferrer" className="text-stone-400 hover:text-stone-600 transition-colors underline underline-offset-2">exa.ai</a>
            </span>
            <span className="font-mono text-xs text-stone-300">
              {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            </span>
          </div>
        </footer>
      )}
    </div>
  )
}

export default App
