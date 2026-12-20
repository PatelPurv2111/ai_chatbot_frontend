"use client"

import { useQuery } from "@tanstack/react-query"
import { AlertCircleIcon, ExternalLinkIcon, FileTextIcon } from "lucide-react"
import { createContext, type ReactNode, use, useEffect, useState } from "react"

import { ClassificationBadge } from "@/components/knowledge/classification-badge"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { ApiError, apiClient } from "@/lib/api/client"
import type { Citation } from "@/lib/api/types"

export type PreviewTarget = Citation & { classification?: string; snippet?: string }

const PreviewContext = createContext<((target: PreviewTarget) => void) | null>(null)

/** Opens the source preview; available anywhere inside ``DocumentPreviewProvider``. */
export function useDocumentPreview() {
  const open = use(PreviewContext)
  if (!open) throw new Error("useDocumentPreview needs DocumentPreviewProvider")
  return open
}

/** The PDF as an object URL, fetched with the user's credentials. */
function usePdfUrl(documentId: string) {
  const file = useQuery({
    queryKey: ["knowledge", "file", documentId],
    queryFn: async ({ signal }) =>
      URL.createObjectURL(await apiClient.getDocumentFile(documentId, signal)),
    // The file is served no-store; keep it only while the preview is open.
    gcTime: 0,
    retry: false,
  })
  const url = file.data ?? null
  // Free the PDF's memory when the preview closes or switches document.
  useEffect(() => {
    if (!url) return
    return () => URL.revokeObjectURL(url)
  }, [url])
  return { url, error: file.error, isPending: file.isPending }
}

function previewError(error: unknown) {
  if (error instanceof ApiError && error.status === 404) {
    return "This document is no longer available to you. It may have been replaced by a newer version."
  }
  if (error instanceof ApiError) return error.message
  return "The document could not be loaded."
}

function Preview({ target }: { target: PreviewTarget }) {
  const { url, error, isPending } = usePdfUrl(target.document_id)
  // Browsers' PDF viewers open at a page given in the fragment.
  const src = url ? `${url}#page=${target.page}&view=FitH` : null

  return (
    <>
      <SheetHeader className="border-b pb-4">
        <div className="flex items-start gap-3 pr-8">
          <FileTextIcon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
          <div className="min-w-0 space-y-1">
            <SheetTitle className="leading-snug">{target.title}</SheetTitle>
            <SheetDescription>
              Page {target.page}
              {target.section && <> · {target.section}</>} · version {target.version}
            </SheetDescription>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {target.classification && (
            <ClassificationBadge classification={target.classification} />
          )}
          {src && (
            <Button
              size="sm"
              variant="outline"
              className="ml-auto"
              nativeButton={false}
              render={<a href={src} target="_blank" rel="noopener noreferrer" />}
            >
              <ExternalLinkIcon data-icon="inline-start" />
              Open in new tab
            </Button>
          )}
        </div>
        {target.snippet && (
          <blockquote className="mt-1 border-l-2 border-primary/40 pl-3 text-sm leading-relaxed text-muted-foreground">
            {target.snippet}
          </blockquote>
        )}
      </SheetHeader>

      <div className="min-h-0 flex-1 bg-muted/40 p-3">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            <AlertCircleIcon className="mt-0.5 size-4 shrink-0" />
            {previewError(error)}
          </div>
        ) : isPending || !src ? (
          <Skeleton className="h-full w-full rounded-lg" />
        ) : (
          <iframe
            key={src}
            src={src}
            title={`${target.title}, page ${target.page}`}
            className="h-full w-full rounded-lg border bg-card"
          />
        )}
      </div>
    </>
  )
}

export function DocumentPreviewProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<PreviewTarget | null>(null)

  return (
    <PreviewContext value={setTarget}>
      {children}
      <Sheet open={target !== null} onOpenChange={(open) => !open && setTarget(null)}>
        <SheetContent
          className="flex flex-col gap-0 p-0"
          style={{ width: "100%", maxWidth: "48rem" }}
        >
          {target && <Preview target={target} />}
        </SheetContent>
      </Sheet>
    </PreviewContext>
  )
}
