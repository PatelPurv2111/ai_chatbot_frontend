import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { highlight } from "@/components/knowledge/citation-card"
import { KnowledgeWorkspace } from "@/components/knowledge/knowledge-workspace"
import { DocumentPreviewProvider } from "@/components/knowledge/document-preview"
import { TooltipProvider } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api/client"

function renderWorkspace() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <DocumentPreviewProvider>
          <KnowledgeWorkspace />
        </DocumentPreviewProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

const documents = {
  items: [
    {
      id: "d1",
      title: "Network Troubleshooting Runbook",
      file_name: "network/runbook.pdf",
      version: 1,
      status: "ready",
      classification: "internal",
      customer_id: "customer-alpha",
      site_id: "alpha-north",
      owner: "NOC",
      page_count: 2,
      chunk_count: 4,
      updated_at: "2026-09-28T08:00:00Z",
      error: null,
    },
  ],
}

describe("KnowledgeWorkspace", () => {
  it("searches on submit and shows cited passages", async () => {
    vi.spyOn(apiClient, "getKnowledgeDocuments").mockResolvedValue(documents)
    const searchKnowledge = vi.spyOn(apiClient, "searchKnowledge").mockResolvedValue({
      query: "fibre link down",
      terms: ["fibre", "link", "down"],
      results: [
        {
          citation: {
            document_id: "d1",
            title: "Network Troubleshooting Runbook",
            version: 1,
            page: 2,
            section: "3 Diagnosis",
          },
          snippet: "Alarm LNK-DOWN-17 means the primary fibre uplink is down.",
          score: 0.03,
          classification: "internal",
        },
      ],
    })
    renderWorkspace()

    await userEvent.type(screen.getByLabelText("Search knowledge"), "fibre link down")
    expect(searchKnowledge).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole("button", { name: "Search" }))

    const results = await screen.findByRole("region", { name: "Search results" })
    expect(within(results).getByText(/Page 2/)).toHaveTextContent("3 Diagnosis")
    expect(within(results).getAllByText("fibre", { selector: "mark" })).toHaveLength(1)
    expect(searchKnowledge).toHaveBeenCalledTimes(1)
  })

  it("explains when nothing matches", async () => {
    vi.spyOn(apiClient, "getKnowledgeDocuments").mockResolvedValue({ items: [] })
    vi.spyOn(apiClient, "searchKnowledge").mockResolvedValue({
      query: "cake",
      terms: ["cake"],
      results: [],
    })
    renderWorkspace()

    await userEvent.type(screen.getByLabelText("Search knowledge"), "cake{Enter}")

    expect(await screen.findByText("No matching passages")).toBeInTheDocument()
    expect(screen.getByText("No documents are available to you yet.")).toBeInTheDocument()
  })

  it("lists accessible documents", async () => {
    vi.spyOn(apiClient, "getKnowledgeDocuments").mockResolvedValue(documents)
    renderWorkspace()

    expect(await screen.findByText("Network Troubleshooting Runbook")).toBeInTheDocument()
    expect(screen.getByText("customer-alpha · alpha-north")).toBeInTheDocument()
  })
})

describe("highlight", () => {
  it("marks terms case-insensitively and escapes regex characters", () => {
    const { container } = render(
      <p>{highlight("Error VPN-809 (vpn)", ["vpn-809", "(vpn"])}</p>,
    )

    expect(container.querySelectorAll("mark")).toHaveLength(2)
  })

  it("opens the cited page of the source document", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "getKnowledgeDocuments").mockResolvedValue(documents)
    vi.spyOn(apiClient, "searchKnowledge").mockResolvedValue({
      query: "fibre",
      terms: ["fibre"],
      results: [
        {
          citation: {
            document_id: "d1",
            title: "Network Troubleshooting Runbook",
            version: 1,
            page: 2,
            section: "3 Diagnosis",
          },
          snippet: "Alarm LNK-DOWN-17 means the primary fibre uplink is down.",
          score: 0.03,
          classification: "internal",
        },
      ],
    })
    const getFile = vi
      .spyOn(apiClient, "getDocumentFile")
      .mockResolvedValue(new Blob(["%PDF-1.7"], { type: "application/pdf" }))
    URL.createObjectURL = vi.fn(() => "blob:preview")
    URL.revokeObjectURL = vi.fn()
    renderWorkspace()

    await user.type(screen.getByLabelText("Search knowledge"), "fibre{Enter}")
    await user.click(await screen.findByRole("button", { name: /open page 2/i }))

    const frame = await screen.findByTitle("Network Troubleshooting Runbook, page 2")
    expect(frame).toHaveAttribute("src", "blob:preview#page=2&view=FitH")
    expect(getFile).toHaveBeenCalledWith("d1", expect.any(AbortSignal))
  })
})
