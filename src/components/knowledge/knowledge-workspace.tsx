"use client"

import { keepPreviousData, useQuery } from "@tanstack/react-query"
import {
  AlertCircleIcon,
  BookOpenIcon,
  FileTextIcon,
  LayersIcon,
  LockIcon,
  SearchIcon,
  SearchXIcon,
  SparklesIcon,
} from "lucide-react"
import { type FormEvent, useState } from "react"

import { CitationCard } from "@/components/knowledge/citation-card"
import { KnowledgeDocuments } from "@/components/knowledge/knowledge-documents"
import { PageHeader } from "@/components/page-header"
import { StatCard } from "@/components/stat-card"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { apiClient } from "@/lib/api/client"
import { cn } from "@/lib/utils"

const examples = [
  "What to do when the fibre link goes down",
  "Users cannot connect to VPN",
  "Who approves firewall changes",
]

export function KnowledgeWorkspace() {
  const [draft, setDraft] = useState("")
  // Search runs on submit, not per keystroke: each query costs an embedding.
  const [submitted, setSubmitted] = useState("")

  const search = useQuery({
    queryKey: ["knowledge", "search", submitted],
    queryFn: ({ signal }) => apiClient.searchKnowledge(submitted, 8, signal),
    enabled: submitted.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 5 * 60_000,
  })
  // Same query key as the documents table, so it is fetched once.
  const documents = useQuery({
    queryKey: ["knowledge", "documents"],
    queryFn: ({ signal }) => apiClient.getKnowledgeDocuments(signal),
  })
  const ready = documents.data?.items.filter((doc) => doc.status === "ready")

  function run(query: string) {
    const trimmed = query.trim()
    setDraft(trimmed)
    if (trimmed.length >= 2) setSubmitted(trimmed)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    run(draft)
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <PageHeader
        icon={BookOpenIcon}
        title="Knowledge"
        description="Search approved documents. Every result cites its source page."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Documents" icon={FileTextIcon} value={ready?.length} />
        <StatCard
          label="Pages indexed"
          icon={LayersIcon}
          tone="sky"
          value={ready?.reduce((sum, doc) => sum + doc.page_count, 0)}
        />
        <StatCard
          label="Restricted documents"
          icon={LockIcon}
          tone="rose"
          value={ready?.filter((doc) => doc.classification === "restricted").length}
        />
      </div>

      <Card className="gap-4 bg-gradient-to-br from-primary/[0.06] via-card to-card p-5 sm:p-6">
        <div className="flex items-center gap-2 text-sm font-medium">
          <SparklesIcon className="size-4 text-primary" />
          Ask the knowledge base
        </div>
        <form
          role="search"
          onSubmit={onSubmit}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <div className="relative flex-1">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search knowledge"
              className="h-11 bg-card pl-9 text-base shadow-xs md:text-sm"
              maxLength={500}
              placeholder="Ask about a procedure, error code or policy"
              type="search"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </div>
          <Button type="submit" className="h-11 px-5" disabled={draft.trim().length < 2}>
            <SearchIcon data-icon="inline-start" />
            Search
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          Try:
          {examples.map((example) => (
            <Button
              key={example}
              variant="outline"
              size="sm"
              className="rounded-full bg-card"
              onClick={() => run(example)}
            >
              {example}
            </Button>
          ))}
        </div>
      </Card>

      {submitted && (
        <section
          aria-label="Search results"
          aria-busy={search.isFetching}
          className="space-y-3"
        >
          {search.isPending ? (
            Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="h-32 w-full rounded-xl" />
            ))
          ) : search.isError ? (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive"
            >
              <AlertCircleIcon className="size-4 shrink-0" />
              {search.error.message}
            </div>
          ) : search.data.results.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center">
              <SearchXIcon className="size-6 text-muted-foreground" />
              <p className="font-medium">No matching passages</p>
              <p className="text-sm text-muted-foreground">
                Nothing you can access answers this. Try other words.
              </p>
            </div>
          ) : (
            <>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {search.data.results.length} passages for “{search.data.query}”
              </p>
              <div
                className={cn(
                  "grid gap-3 lg:grid-cols-2",
                  search.isPlaceholderData && "opacity-60 transition-opacity",
                )}
              >
                {search.data.results.map((result, index) => (
                  <CitationCard
                    key={`${result.citation.document_id}-${result.citation.page}-${index}`}
                    rank={index + 1}
                    result={result}
                    terms={search.data.terms}
                  />
                ))}
              </div>
            </>
          )}
        </section>
      )}

      <KnowledgeDocuments />
    </div>
  )
}
