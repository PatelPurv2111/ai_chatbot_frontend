import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { AnswerText, parseBlocks } from "@/components/assistant/answer-text"
import {
  AssistantWorkspace,
  applyStreamEvent,
} from "@/components/assistant/assistant-workspace"
import {
  WORKING_PHRASES,
  WorkingIndicator,
} from "@/components/assistant/working-indicator"
import { DocumentPreviewProvider } from "@/components/knowledge/document-preview"
import { TooltipProvider } from "@/components/ui/tooltip"
import { apiClient } from "@/lib/api/client"
import { signOut } from "@/lib/auth/session"
import type { ChatCitation, ChatStreamEvent, SendMessageResponse } from "@/lib/api/types"

const navigation = vi.hoisted(() => ({
  params: new URLSearchParams(),
  push: vi.fn(),
  replace: vi.fn(),
}))

afterEach(() => vi.useRealTimers())

vi.mock("next/navigation", () => ({
  usePathname: () => "/assistant",
  useSearchParams: () => navigation.params,
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
}))

const citation: ChatCitation = {
  source: 1,
  document_id: "d1",
  title: "Network Troubleshooting Runbook - North Site",
  version: 1,
  page: 2,
  section: "3 Diagnosis",
  snippet: "Alarm LNK-DOWN-17 means the primary fibre uplink is down.",
  classification: "internal",
  cited: true,
}

const reply: SendMessageResponse = {
  session: {
    id: "s1",
    title: "LNK-DOWN-17?",
    created_at: "2026-09-28T09:00:00Z",
    updated_at: "2026-09-28T09:00:00Z",
  },
  user_message: {
    id: "m1",
    role: "user",
    content: "LNK-DOWN-17?",
    tool_calls: [],
    citations: [],
    model: null,
    created_at: "2026-09-28T09:00:00Z",
  },
  assistant_message: {
    id: "m2",
    role: "assistant",
    content: "Check the uplink first [1]. Related: INC-1042.",
    tool_calls: [
      {
        id: "c1",
        name: "search_knowledge",
        arguments: { query: "LNK-DOWN-17" },
        status: "ok",
        summary: "Found 1 passage",
        duration_ms: 840,
        ticket_ids: [],
      },
      {
        id: "c2",
        name: "find_tickets",
        arguments: { query: "uplink" },
        status: "ok",
        summary: "Found 1 ticket",
        duration_ms: 12,
        ticket_ids: ["INC-1042"],
      },
    ],
    citations: [citation],
    model: "qwen2.5:3b",
    created_at: "2026-09-28T09:00:40Z",
  },
}

function renderWithProviders(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <DocumentPreviewProvider>{ui}</DocumentPreviewProvider>
      </TooltipProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  navigation.params = new URLSearchParams()
  navigation.push.mockReset()
  navigation.replace.mockReset()
  vi.spyOn(apiClient, "getChatSessions").mockResolvedValue({ items: [] })
  vi.spyOn(apiClient, "getChatTools").mockResolvedValue({
    model: "qwen2.5:3b",
    local: true,
    items: [{ name: "find_tickets", label: "Search tickets", description: "" }],
  })
})

describe("parseBlocks", () => {
  it("groups paragraphs, headings and lists", () => {
    const blocks = parseBlocks(
      "Intro line\ncontinues.\n\n### Steps\n1. First\n2. Second\n- a\n- b",
    )

    expect(blocks).toEqual([
      { kind: "paragraph", text: "Intro line continues." },
      { kind: "heading", text: "Steps" },
      { kind: "list", ordered: true, items: ["First", "Second"] },
      { kind: "list", ordered: false, items: ["a", "b"] },
    ])
  })

  it("keeps fenced commands as code blocks and step numbers counting", () => {
    const blocks = parseBlocks(
      [
        "1. Enter the interface:",
        "```shell",
        "Device# configure terminal",
        "Device(config)# interface gigabitethernet1/0/3",
        "```",
        "2. Set the speed: ```shell Device(config-if)# speed 100 Device(config-if)# duplex full```",
      ].join("\n"),
    )

    expect(blocks).toEqual([
      { kind: "list", ordered: true, items: ["Enter the interface:"] },
      {
        kind: "code",
        language: "shell",
        lines: [
          "Device# configure terminal",
          "Device(config)# interface gigabitethernet1/0/3",
        ],
      },
      { kind: "list", ordered: true, items: ["Set the speed:"], start: 2 },
      {
        kind: "code",
        language: "shell",
        lines: ["Device(config-if)# speed 100", "Device(config-if)# duplex full"],
      },
    ])
  })

  it("keeps counting steps across bullet points, but not across paragraphs", () => {
    const steps = parseBlocks(
      "1. **Enable LLDP**\n- Run it globally.\n\n2. **Per interface**\n- Use the interface.",
    )
    expect(steps[2]).toEqual({
      kind: "list",
      ordered: true,
      items: ["**Per interface**"],
      start: 2,
    })

    const separate = parseBlocks("1. First list\n\nA new topic.\n\n1. Second list")
    expect(separate[2]).toEqual({ kind: "list", ordered: true, items: ["Second list"] })
  })
})

describe("AnswerText", () => {
  it("links only citations and tickets the backend returned", () => {
    renderWithProviders(
      <AnswerText
        content="Use the runbook [1] not [7]. See INC-1042, not INC-9999. **Escalate** via `NOC`."
        citations={new Map([[1, citation]])}
        tickets={new Set(["INC-1042"])}
        onCite={() => {}}
        onOpenTicket={() => {}}
      />,
    )

    expect(screen.getByRole("button", { name: /source 1/i })).toBeInTheDocument()
    expect(screen.queryByText("[7]")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "INC-1042" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "INC-9999" })).not.toBeInTheDocument()
    expect(screen.getByText("INC-9999")).toBeInTheDocument()
    expect(screen.getByText("Escalate").tagName).toBe("STRONG")
  })

  it("shows CLI commands in a block and copies them without prompts", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })
    renderWithProviders(
      <AnswerText
        content={
          "1. Set the speed:\n```shell\nDevice(config)# interface gi1/0/3\nDevice(config-if)# speed 100\n```"
        }
        citations={new Map()}
        tickets={new Set()}
        onCite={() => {}}
        onOpenTicket={() => {}}
      />,
    )

    expect(screen.getByText("speed 100").closest("pre")).not.toBeNull()
    // fireEvent, not userEvent: userEvent swaps in its own clipboard.
    fireEvent.click(
      screen.getByRole("button", { name: /copy commands without prompts/i }),
    )
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("interface gi1/0/3\nspeed 100"),
    )
  })

  it("never renders HTML from the model", () => {
    const { container } = renderWithProviders(
      <AnswerText
        content={'<img src=x onerror="alert(1)"> hello'}
        citations={new Map()}
        tickets={new Set()}
        onCite={() => {}}
        onOpenTicket={() => {}}
      />,
    )

    expect(container.querySelector("img")).toBeNull()
    expect(container).toHaveTextContent('<img src=x onerror="alert(1)"> hello')
  })
})

describe("WorkingIndicator", () => {
  it("rotates project phrases and counts elapsed time", () => {
    vi.useFakeTimers()
    const started = Date.now()
    render(<WorkingIndicator startedAt={started} />)

    expect(screen.getByText(WORKING_PHRASES[0])).toBeInTheDocument()
    expect(screen.getByText("0:00")).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(3000))
    expect(screen.queryByText(WORKING_PHRASES[0])).not.toBeInTheDocument()
    expect(screen.getByText("0:03")).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(25_000))
    expect(screen.getByText(/runs on a local model/i)).toBeInTheDocument()
    vi.useRealTimers()
  })

  it("announces one steady line instead of every tick", () => {
    vi.useFakeTimers()
    render(<WorkingIndicator startedAt={Date.now()} />)

    const announced = screen.getByRole("status").textContent
    act(() => vi.advanceTimersByTime(6000))

    // The phrase and the timer are hidden from assistive tech: announcing them
    // every second or two would talk over the person continuously.
    expect(announced).toMatch(/working on your answer/i)
    expect(screen.getByRole("status").textContent).toBe(announced)
    vi.useRealTimers()
  })
})

describe("AssistantWorkspace", () => {
  it("opens conversation history away from the left navigation and closes it", async () => {
    const user = userEvent.setup()
    renderWithProviders(<AssistantWorkspace />)
    await user.click(screen.getByRole("button", { name: "History" }))
    const drawer = await screen.findByRole("dialog", { name: "Conversations" })
    expect(drawer).toHaveAttribute("data-side", "right")
    await user.click(within(drawer).getByRole("button", { name: "Close" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.getByRole("button", { name: "History" })).toHaveFocus()
  })

  it("streams lookups and text, then shows the stored answer", async () => {
    const user = userEvent.setup()
    let emit!: (event: ChatStreamEvent) => void
    let finish!: (value: SendMessageResponse) => void
    const send = vi
      .spyOn(apiClient, "streamChatMessage")
      .mockImplementation((_content, _session, onEvent) => {
        emit = (event) => act(() => onEvent(event))
        return new Promise((done) => (finish = done))
      })
    renderWithProviders(<AssistantWorkspace />)

    expect(await screen.findByText(/what are you working on/i)).toBeInTheDocument()
    await user.type(screen.getByLabelText("Message the assistant"), "LNK-DOWN-17?{Enter}")

    expect(send).toHaveBeenCalledWith(
      "LNK-DOWN-17?",
      null,
      expect.any(Function),
      expect.any(AbortSignal),
    )
    expect(screen.getByText(WORKING_PHRASES[0])).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /stop/i })).toBeInTheDocument()

    emit({
      type: "tool_started",
      id: "c1",
      name: "search_knowledge",
      arguments: { query: "LNK-DOWN-17" },
    })
    expect(screen.getByText("Searching documents for")).toBeInTheDocument()

    emit({
      type: "tool_finished",
      call: reply.assistant_message.tool_calls[0],
      citations: [citation],
    })
    expect(screen.getByText("Found 1 passage")).toBeInTheDocument()

    emit({ type: "delta", text: "Check the uplink" })
    emit({ type: "delta", text: " first [1]." })
    await act(async () => finish(reply))
    expect(screen.queryByText(/check the uplink first/i)).not.toBeInTheDocument()
    await user.click(await screen.findByRole("button", { name: /show full answer/i }))

    expect(await screen.findByText("Checked 2 sources")).toBeInTheDocument()
    const sources = screen.getByText("Sources").parentElement!
    expect(within(sources).getByText(citation.title)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "INC-1042" })).toBeInTheDocument()
    expect(navigation.replace).toHaveBeenCalledWith("/assistant?c=s1", { scroll: false })
  })

  it("shows the error and lets the user retry", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "streamChatMessage")
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce(reply)
    renderWithProviders(<AssistantWorkspace />)

    await user.click(await screen.findByRole("button", { name: /INC-1035/ }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /could not reach the assistant/i,
    )
    await user.click(screen.getByRole("button", { name: /try again/i }))
    await user.click(await screen.findByRole("button", { name: /show full answer/i }))
    expect(await screen.findByText(/check the uplink first/i)).toBeInTheDocument()
  })

  it("stopping gives the question back for editing", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "streamChatMessage").mockImplementation(
      (_content, _session, _onEvent, signal) =>
        new Promise((_, reject) =>
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          ),
        ),
    )
    renderWithProviders(<AssistantWorkspace />)

    const input = await screen.findByLabelText("Message the assistant")
    await user.type(input, "Which tickets are open?{Enter}")
    await user.click(screen.getByRole("button", { name: /stop/i }))

    expect(input).toHaveValue("Which tickets are open?")
    expect(screen.queryByText(/working on your answer/i)).not.toBeInTheDocument()
  })

  it("keeps an immediately completed answer pending until its reveal finishes", async () => {
    vi.spyOn(apiClient, "streamChatMessage").mockResolvedValue(reply)
    renderWithProviders(<AssistantWorkspace />)
    const input = await screen.findByLabelText("Message the assistant")
    vi.useFakeTimers()
    fireEvent.change(input, { target: { value: "What is my name?" } })
    fireEvent.keyDown(input, { key: "Enter" })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole("button", { name: /show full answer/i })).toBeInTheDocument()
    expect(navigation.replace).not.toHaveBeenCalled()
    expect(screen.queryByText("Answer ready.")).not.toBeInTheDocument()
    expect(screen.queryByText("Sending")).not.toBeInTheDocument()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4100)
    })
    expect(navigation.replace).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByRole("button", { name: /show full answer/i }),
    ).not.toBeInTheDocument()
    expect(screen.getAllByText(/check the uplink first/i)).toHaveLength(1)
    expect(screen.getByText("Answer ready.")).toBeInTheDocument()
    vi.useRealTimers()
  })

  it("cancels the presentation when switching to a new conversation", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "streamChatMessage").mockResolvedValue(reply)
    renderWithProviders(<AssistantWorkspace />)
    await user.type(
      await screen.findByLabelText("Message the assistant"),
      "Hello account{Enter}",
    )
    await screen.findByRole("button", { name: /show full answer/i })
    await user.click(screen.getByRole("button", { name: "New" }))
    vi.useFakeTimers()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(navigation.replace).not.toHaveBeenCalled()
    expect(screen.queryByText(/check the uplink first/i)).not.toBeInTheDocument()
    vi.useRealTimers()
  })

  it("flushes a finished answer before sending the next request to its saved session", async () => {
    const user = userEvent.setup()
    const stream = vi
      .spyOn(apiClient, "streamChatMessage")
      .mockResolvedValueOnce(reply)
      .mockImplementationOnce(() => new Promise(() => {}))
    renderWithProviders(<AssistantWorkspace />)
    const input = await screen.findByLabelText("Message the assistant")
    await user.type(input, "First question{Enter}")
    await screen.findByRole("button", { name: /show full answer/i })
    await user.type(input, "Second question{Enter}")
    expect(stream.mock.calls[1][1]).toBe("s1")
    expect(screen.getAllByText(/check the uplink first/i)).toHaveLength(1)
    expect(screen.getByRole("button", { name: /stop/i })).toBeInTheDocument()
  })

  it("displays completed text immediately for reduced motion", async () => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    vi.spyOn(window, "matchMedia").mockReturnValue({ ...media, matches: true })
    const user = userEvent.setup()
    vi.spyOn(apiClient, "streamChatMessage").mockResolvedValue(reply)
    renderWithProviders(<AssistantWorkspace />)
    await user.type(
      await screen.findByLabelText("Message the assistant"),
      "Profile{Enter}",
    )
    expect(await screen.findByText(/check the uplink first/i)).toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /show full answer/i }),
    ).not.toBeInTheDocument()
    expect(navigation.replace).toHaveBeenCalledTimes(1)
  })

  it("clears a queued draft on reset and stops revealing immediately on error", async () => {
    const user = userEvent.setup()
    let emit!: (event: ChatStreamEvent) => void
    let reject!: (error: Error) => void
    vi.spyOn(apiClient, "streamChatMessage").mockImplementation((_q, _s, onEvent) => {
      emit = onEvent
      return new Promise((_resolve, fail) => {
        reject = fail
      })
    })
    renderWithProviders(<AssistantWorkspace />)
    await user.type(
      await screen.findByLabelText("Message the assistant"),
      "Question{Enter}",
    )
    vi.useFakeTimers()
    act(() => emit({ type: "delta", text: "Discard this preliminary draft entirely." }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500)
    })
    act(() => emit({ type: "reset" }))
    expect(screen.queryByText(/Discard this/i)).not.toBeInTheDocument()
    act(() => emit({ type: "delta", text: "New response in progress." }))
    await act(async () => {
      reject(new Error("offline"))
      await vi.advanceTimersByTimeAsync(0)
    })
    expect(screen.getByRole("alert")).toHaveTextContent(/could not reach/i)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(screen.queryByText(/New response/i)).not.toBeInTheDocument()
    expect(navigation.replace).not.toHaveBeenCalled()
  })

  it("cancels queued presentation on logout", async () => {
    const user = userEvent.setup()
    vi.spyOn(apiClient, "streamChatMessage").mockResolvedValue(reply)
    renderWithProviders(<AssistantWorkspace />)
    await user.type(
      await screen.findByLabelText("Message the assistant"),
      "Profile{Enter}",
    )
    await screen.findByRole("button", { name: /show full answer/i })
    act(() => signOut())
    vi.useFakeTimers()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000)
    })
    expect(navigation.replace).not.toHaveBeenCalled()
    expect(
      screen.queryByRole("button", { name: /show full answer/i }),
    ).not.toBeInTheDocument()
    expect(screen.queryByText(/check the uplink first/i)).not.toBeInTheDocument()
  })
})

describe("applyStreamEvent", () => {
  const empty = { question: "q", startedAt: 0, calls: [], text: "", citations: [] }

  it("drops streamed text on reset", () => {
    const withText = applyStreamEvent(empty, { type: "delta", text: "Let me check" })
    expect(applyStreamEvent(withText, { type: "reset" }).text).toBe("")
  })
})
